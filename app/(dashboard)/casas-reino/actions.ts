"use server"

import { revalidatePath } from "next/cache"
import { getCurrentUserProfile } from "@/lib/auth/get-user"
import { getSupabaseAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import {
  limpiarAvisosVisitaPersona,
  limpiarRecordatoriosVisita,
} from "@/lib/data/visitas-recordatorios"
import { fechaClaveBogota } from "@/lib/utils/agrupar-por-dia"
import {
  PLAZO_LIDER_DIAS_HABILES,
  PLAZO_VISITA_DIAS,
  sumarDiasCalendarioBogota,
  sumarDiasHabiles,
} from "@/lib/utils/dias-habiles"
import type {
  CausaNoVisita,
  ReporteCuidadoPastoral,
  VisitaCasaReino,
} from "@/types/database"

type ReporteCuidadoInput = {
  logros: string[]
  asistioDomingo: boolean
  asistioJuevesEspecial: boolean
  asistioCasaReino: boolean
  resumenSemana: string
  situacionEspecial: string
  casoEspecial: boolean
  casoEspecialMotivo: string
  casoEspecialNecesita: "lider" | "ayuda_pastoral" | null
  fechaInicioRutaCrecimiento: string
}

type ReporteVisitaInput = {
  estado: "realizada" | "no_realizada"
  visitadoAt: string
  duracionMinutos: number | null
  quienVisito: string
  queSeLlevo: string
  queOcurrio: string
  motivoNoVisita: string
  causaNoVisita: CausaNoVisita | null
}

function isValidUUID(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  )
}

function isDateOnly(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T12:00:00-05:00`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function isBogotaDateTime(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return false
  if (!isDateOnly(value.slice(0, 10))) return false
  const [hours, minutes] = value.slice(11).split(":").map(Number)
  return (
    hours >= 0 &&
    hours < 24 &&
    minutes >= 0 &&
    minutes < 60 &&
    !Number.isNaN(new Date(`${value}:00-05:00`).getTime())
  )
}

async function getAuthorizedUserForCasa(casaReinoId: string) {
  const currentUser = await getCurrentUserProfile()
  if (!currentUser) {
    throw new Error("Debes iniciar sesión para gestionar Casa del Reino.")
  }

  const esAdmin = currentUser.profile.roles.includes("admin")
  if (!esAdmin && !currentUser.profile.roles.includes("lider_casa_reino")) {
    throw new Error("Solo el líder de Casa del Reino o un administrador puede realizar esta acción.")
  }

  const supabase = await createClient()
  const { data: casa, error } = await supabase
    .from("casas_reino")
    .select("id, lider_responsable_id")
    .eq("id", casaReinoId)
    .maybeSingle()

  if (error) {
    console.error("Error validando acceso a Casa del Reino:", error)
    throw new Error("No se pudo validar el acceso a la Casa del Reino.")
  }
  if (!casa) {
    throw new Error("No se encontró la Casa del Reino.")
  }
  if (
    !esAdmin &&
    casa.lider_responsable_id !== currentUser.profile.id
  ) {
    throw new Error("Solo el líder responsable puede gestionar esta Casa del Reino.")
  }

  return
}

async function getVisitaPendiente(
  visitId: string,
  permitirReintentoLider = false
) {
  if (!isValidUUID(visitId)) {
    throw new Error("No se pudo identificar la visita.")
  }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from("visitas_casa_reino")
    .select(
      "id, persona_id, casa_reino_id, lider_id, fecha_limite, programada_para, plazo_extendido, estado, visitado_at, duracion_minutos, quien_visito, que_se_llevo, que_ocurrio, motivo_no_visita, nota_aplazamiento, causa_no_visita, dias_extra_lider_hasta, created_at"
    )
    .eq("id", visitId)
    .maybeSingle()

  if (error) {
    console.error("Error consultando visita de Casa del Reino:", error)
    throw new Error("No se pudo consultar la visita.")
  }
  if (!data) {
    throw new Error("No se encontró la visita.")
  }
  const { data: persona, error: personaError } = await supabase
    .from("personas")
    .select("afirmada_at")
    .eq("id", data.persona_id)
    .maybeSingle()

  if (personaError) {
    console.error("Error verificando estado de persona para visita:", personaError)
    throw new Error("No se pudo verificar el estado de la persona.")
  }
  if (!persona) {
    throw new Error("No se encontró la persona de la visita.")
  }
  if (persona.afirmada_at) {
    throw new Error("La persona quedó afirmada y ya no admite cambios de visita.")
  }
  if (
    data.estado !== "pendiente" &&
    !(
      permitirReintentoLider &&
      data.estado === "no_realizada" &&
      data.causa_no_visita === "lider"
    )
  ) {
    throw new Error("La visita ya fue reportada.")
  }

  return { supabase, visita: data as VisitaCasaReino }
}

async function getReporteAbierto(reportId: string) {
  if (!isValidUUID(reportId)) {
    throw new Error("No se pudo identificar el reporte.")
  }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from("reportes_cuidado_pastoral")
    .select(
      "id, persona_id, casa_reino_id, semana_inicio, estado, cerrado_at, cierre_automatico, logros, asistio_domingo, asistio_jueves_especial, asistio_casa_reino, resumen_semana, situacion_especial, caso_especial, caso_especial_motivo, caso_especial_necesita, fecha_inicio_ruta_crecimiento, created_by, created_at"
    )
    .eq("id", reportId)
    .maybeSingle()

  if (error) {
    console.error("Error consultando reporte de cuidado pastoral:", error)
    throw new Error("No se pudo consultar el reporte de cuidado pastoral.")
  }
  if (!data) {
    throw new Error("No se encontró el reporte de cuidado pastoral.")
  }
  if (data.estado !== "abierto") {
    throw new Error("El reporte ya está cerrado y no se puede modificar.")
  }

  return { supabase, reporte: data as ReporteCuidadoPastoral }
}

function revalidarCasa(personaId?: string) {
  revalidatePath("/casas-reino/visitas")
  revalidatePath("/personas/nuevos")
  revalidatePath("/personas")
  if (personaId) revalidatePath(`/personas/${personaId}`)
}

export async function aplazarVisitaCasaReinoAction(
  visitId: string,
  notaIngresada: string
) {
  const { visita, supabase } = await getVisitaPendiente(visitId)
  await getAuthorizedUserForCasa(visita.casa_reino_id)

  if (typeof notaIngresada !== "string") {
    throw new Error("Escribe una nota para el aplazamiento.")
  }
  const nota = notaIngresada.trim()
  if (nota.replace(/\s/g, "").length < 5 || nota.length > 2000) {
    throw new Error(
      "La nota debe tener al menos 5 caracteres sin espacios y no superar 2000 caracteres."
    )
  }
  if (visita.plazo_extendido) {
    throw new Error("La visita ya recibió su única extensión de plazo.")
  }

  const hoy = fechaClaveBogota(new Date())
  const fechaLimiteVigente =
    visita.estado === "no_realizada" &&
    visita.causa_no_visita === "lider" &&
    visita.dias_extra_lider_hasta
      ? visita.dias_extra_lider_hasta
      : visita.fecha_limite
  const fechaInicioExtension =
    fechaLimiteVigente > hoy ? fechaLimiteVigente : hoy
  const nuevaFechaLimite = sumarDiasCalendarioBogota(
    fechaInicioExtension,
    PLAZO_VISITA_DIAS
  )
  const { data: updated, error } = await supabase
    .from("visitas_casa_reino")
    .update({
      fecha_limite: nuevaFechaLimite,
      plazo_extendido: true,
      programada_para: null,
      nota_aplazamiento: nota,
    })
    .eq("id", visita.id)
    .eq("estado", "pendiente")
    .eq("plazo_extendido", false)
    .select("id")
    .maybeSingle()

  if (error) {
    console.error("Error aplazando visita de Casa del Reino:", error)
    throw new Error("No se pudo aplazar la visita.")
  }
  if (!updated) {
    throw new Error("La visita ya fue aplazada o reportada.")
  }

  await limpiarRecordatoriosVisita(visita.id)
  revalidarCasa(visita.persona_id)
  return nuevaFechaLimite
}

export async function agendarVisitaCasaReinoAction(
  visitId: string,
  programadaPara: string
) {
  const { visita, supabase } = await getVisitaPendiente(visitId, true)
  await getAuthorizedUserForCasa(visita.casa_reino_id)

  if (
    typeof programadaPara !== "string" ||
    !isBogotaDateTime(programadaPara)
  ) {
    throw new Error("Selecciona una fecha y hora válidas para la visita.")
  }

  const fechaProgramada = programadaPara.slice(0, 10)
  const fechaLimiteVigente =
    visita.estado === "no_realizada" &&
    visita.causa_no_visita === "lider" &&
    visita.dias_extra_lider_hasta
      ? visita.dias_extra_lider_hasta
      : visita.fecha_limite
  const instanteProgramado = new Date(`${programadaPara}:00-05:00`)

  if (
    fechaProgramada > fechaLimiteVigente ||
    instanteProgramado.getTime() <= Date.now()
  ) {
    throw new Error(
      `La visita debe agendarse en una fecha futura y hasta el ${fechaLimiteVigente}.`
    )
  }

  const { data: updated, error } = await supabase
    .from("visitas_casa_reino")
    .update({ programada_para: instanteProgramado.toISOString() })
    .eq("id", visita.id)
    .eq("estado", visita.estado)
    .select("id")
    .maybeSingle()

  if (error) {
    console.error("Error agendando visita de Casa del Reino:", error)
    throw new Error("No se pudo agendar la visita.")
  }
  if (!updated) {
    throw new Error("La visita cambió de estado y ya no se puede agendar.")
  }

  revalidarCasa(visita.persona_id)
}

export async function registrarVisitaCasaReinoAction(
  visitId: string,
  input: ReporteVisitaInput
) {
  const { visita, supabase } = await getVisitaPendiente(visitId, true)
  await getAuthorizedUserForCasa(visita.casa_reino_id)

  if (
    !input ||
    (input.estado !== "realizada" && input.estado !== "no_realizada") ||
    typeof input.visitadoAt !== "string" ||
    typeof input.quienVisito !== "string" ||
    typeof input.queSeLlevo !== "string" ||
    typeof input.queOcurrio !== "string" ||
    typeof input.motivoNoVisita !== "string" ||
    (input.duracionMinutos !== null &&
      typeof input.duracionMinutos !== "number")
  ) {
    throw new Error("Selecciona si la visita se realizó.")
  }

  const quienVisito = input.quienVisito.trim()
  const queSeLlevo = input.queSeLlevo.trim()
  const queOcurrio = input.queOcurrio.trim()
  const motivoNoVisita = input.motivoNoVisita.trim()

  if (visita.estado === "no_realizada" && input.estado !== "realizada") {
    throw new Error("Debes completar la visita para levantar el bloqueo del líder.")
  }

  if (
    quienVisito.length > 200 ||
    queSeLlevo.length > 1000 ||
    queOcurrio.length > 5000 ||
    motivoNoVisita.length > 2000
  ) {
    throw new Error("El reporte excede la longitud permitida.")
  }

  if (input.estado === "realizada") {
    if (!isBogotaDateTime(input.visitadoAt) || !quienVisito) {
      throw new Error("Indica quién visitó y la fecha y hora de la visita.")
    }
    if (
      input.duracionMinutos === null ||
      !Number.isInteger(input.duracionMinutos) ||
      input.duracionMinutos < 0 ||
      input.duracionMinutos > 1440
    ) {
      throw new Error("La duración debe ser un número de minutos entre 0 y 1440.")
    }
  } else if (
    !motivoNoVisita ||
    (input.causaNoVisita !== "persona" && input.causaNoVisita !== "lider")
  ) {
    throw new Error("Indica el motivo y la causa por la que no se realizó la visita.")
  }

  const causaNoVisita = input.estado === "no_realizada"
    ? input.causaNoVisita
    : null
  const diasExtra =
    causaNoVisita === "lider"
      ? sumarDiasHabiles(
          fechaClaveBogota(new Date()),
          PLAZO_LIDER_DIAS_HABILES
        )
      : null
  const { data: updated, error } = await supabase
    .from("visitas_casa_reino")
    .update({
      estado: input.estado,
      visitado_at:
        input.estado === "realizada"
          ? new Date(`${input.visitadoAt}:00-05:00`).toISOString()
          : null,
      duracion_minutos:
        input.estado === "realizada" ? input.duracionMinutos : null,
      quien_visito: quienVisito || null,
      que_se_llevo: queSeLlevo || null,
      que_ocurrio: queOcurrio || null,
      motivo_no_visita:
        input.estado === "no_realizada" ? motivoNoVisita : null,
      causa_no_visita: causaNoVisita,
      dias_extra_lider_hasta: diasExtra,
      programada_para:
        input.estado === "no_realizada" ? null : visita.programada_para,
    })
    .eq("id", visita.id)
    .eq("estado", visita.estado)
    .select("id")
    .maybeSingle()

  if (error) {
    console.error("Error guardando reporte de visita:", error)
    throw new Error("No se pudo guardar el reporte de la visita.")
  }
  if (!updated) {
    throw new Error("La visita ya fue reportada.")
  }

  if (input.estado === "realizada") {
    await limpiarAvisosVisitaPersona(visita.persona_id)
  } else {
    await limpiarRecordatoriosVisita(visita.id)
  }
  revalidarCasa(visita.persona_id)
}

export async function guardarReporteCuidadoPastoralAction(
  reportId: string,
  input: ReporteCuidadoInput
) {
  const { reporte, supabase } = await getReporteAbierto(reportId)
  await getAuthorizedUserForCasa(reporte.casa_reino_id)

  if (
    !input ||
    !Array.isArray(input.logros) ||
    typeof input.asistioDomingo !== "boolean" ||
    typeof input.asistioJuevesEspecial !== "boolean" ||
    typeof input.asistioCasaReino !== "boolean" ||
    typeof input.casoEspecial !== "boolean" ||
    typeof input.casoEspecialMotivo !== "string"
  ) {
    throw new Error("Completa los datos del reporte semanal.")
  }

  const logros = input.logros
    .map((logro) => String(logro).trim())
    .filter(Boolean)

  if (
    logros.length > 20 ||
    logros.some((logro) => logro.length > 300)
  ) {
    throw new Error("Registra hasta 20 logros de máximo 300 caracteres cada uno.")
  }

  const resumenSemana = String(input.resumenSemana ?? "").trim()
  const situacionEspecial = String(input.situacionEspecial ?? "").trim()
  const fechaRuta = String(input.fechaInicioRutaCrecimiento ?? "").trim()
  const casoEspecialMotivo = String(input.casoEspecialMotivo ?? "").trim()
  const casoEspecialNecesita = input.casoEspecialNecesita

  if (
    casoEspecialNecesita !== null &&
    casoEspecialNecesita !== "lider" &&
    casoEspecialNecesita !== "ayuda_pastoral"
  ) {
    throw new Error("Selecciona qué necesita la persona.")
  }
  if (
    input.casoEspecial &&
    (casoEspecialMotivo.replace(/\s/g, "").length < 5 ||
      !casoEspecialNecesita)
  ) {
    throw new Error(
      "Para marcar un caso especial, registra un motivo de al menos 5 caracteres sin espacios y selecciona qué necesita."
    )
  }

  if (
    resumenSemana.length > 5000 ||
    situacionEspecial.length > 3000 ||
    casoEspecialMotivo.length > 3000 ||
    (fechaRuta && !isDateOnly(fechaRuta))
  ) {
    throw new Error("El resumen, la situación especial o la fecha no son válidos.")
  }

  const { data: updated, error } = await supabase
    .from("reportes_cuidado_pastoral")
    .update({
      logros,
      asistio_domingo: input.asistioDomingo,
      asistio_jueves_especial: input.asistioJuevesEspecial,
      asistio_casa_reino: input.asistioCasaReino,
      resumen_semana: resumenSemana || null,
      situacion_especial: situacionEspecial || null,
      caso_especial: input.casoEspecial,
      caso_especial_motivo: input.casoEspecial
        ? casoEspecialMotivo
        : null,
      caso_especial_necesita: input.casoEspecial
        ? casoEspecialNecesita
        : null,
      fecha_inicio_ruta_crecimiento: fechaRuta || null,
    })
    .eq("id", reporte.id)
    .eq("estado", "abierto")
    .select("id")
    .maybeSingle()

  if (error) {
    console.error("Error guardando reporte de cuidado pastoral:", error)
    throw new Error("No se pudo guardar el reporte de cuidado pastoral.")
  }
  if (!updated) {
    throw new Error("El reporte ya está cerrado y no se puede modificar.")
  }

  if (input.casoEspecial) {
    await notificarCasoEspecial(
      reporte.id,
      reporte.persona_id,
      casoEspecialMotivo,
      casoEspecialNecesita
    )
  } else {
    await limpiarNotificacionCasoEspecial(reporte.id, reporte.persona_id)
  }

  revalidatePath(`/personas/${reporte.persona_id}`)
  revalidatePath("/admin/personas")
}

async function limpiarNotificacionCasoEspecial(
  reporteId: string,
  personaId: string
) {
  const supabaseAdmin = getSupabaseAdminClient()
  const { error } = await supabaseAdmin
    .from("notificaciones")
    .update({ leida_at: new Date().toISOString() })
    .eq("tipo", "caso_especial_cuidado_pastoral")
    .eq("href", `/personas/${personaId}?reporte=${reporteId}#cuidado-pastoral`)
    .is("leida_at", null)

  if (error) {
    console.error("Error cerrando aviso de caso especial:", error)
    throw new Error("No se pudo cerrar el aviso del caso especial.")
  }
}

async function notificarCasoEspecial(
  reporteId: string,
  personaId: string,
  motivo: string,
  necesita: "lider" | "ayuda_pastoral" | null
) {
  if (!necesita) {
    throw new Error("Selecciona qué necesita la persona.")
  }

  const supabaseAdmin = getSupabaseAdminClient()
  const [personaResult, adminsResult] = await Promise.all([
    supabaseAdmin
      .from("personas")
      .select("nombre_completo")
      .eq("id", personaId)
      .maybeSingle(),
    supabaseAdmin
      .from("usuarios")
      .select("id")
      .or("rol.eq.admin,roles.cs.{admin}"),
  ])

  if (personaResult.error) {
    console.error("Error consultando persona para caso especial:", personaResult.error)
    throw new Error("No se pudo notificar el caso especial.")
  }
  if (adminsResult.error) {
    console.error("Error consultando administradores para caso especial:", adminsResult.error)
    throw new Error("No se pudo notificar el caso especial.")
  }
  if (!personaResult.data) {
    throw new Error("No se encontró la persona del caso especial.")
  }

  const tipo = "caso_especial_cuidado_pastoral"
  const href = `/personas/${personaId}?reporte=${reporteId}#cuidado-pastoral`
  const necesitaLabel = necesita === "lider" ? "líder" : "ayuda pastoral"
  const mensaje = `Caso especial: ${personaResult.data.nombre_completo}. Necesita: ${necesitaLabel}. Motivo: ${motivo.replace(/\s+/g, " ")}`

  for (const administrador of adminsResult.data ?? []) {
    const { data: existente, error: consultaError } = await supabaseAdmin
      .from("notificaciones")
      .select("id")
      .eq("usuario_id", administrador.id)
      .eq("tipo", tipo)
      .eq("href", href)
      .limit(1)
      .maybeSingle()

    if (consultaError) {
      console.error("Error verificando notificación de caso especial:", consultaError)
      throw new Error("No se pudo verificar la notificación del caso especial.")
    }
    if (existente) continue

    const { error: notificacionError } = await supabaseAdmin
      .from("notificaciones")
      .insert({
        usuario_id: administrador.id,
        tipo,
        titulo: "Caso especial",
        mensaje,
        href,
        persona_id: personaId,
      })

    if (notificacionError && notificacionError.code !== "23505") {
      console.error("Error creando notificación de caso especial:", notificacionError)
      throw new Error("No se pudo notificar el caso especial.")
    }
  }
}

export async function cerrarReporteCuidadoPastoralAction(reportId: string) {
  const { reporte, supabase } = await getReporteAbierto(reportId)
  await getAuthorizedUserForCasa(reporte.casa_reino_id)

  const { data: updated, error } = await supabase
    .from("reportes_cuidado_pastoral")
    .update({
      estado: "cerrado",
      cerrado_at: new Date().toISOString(),
      cierre_automatico: false,
    })
    .eq("id", reporte.id)
    .eq("estado", "abierto")
    .select("id")
    .maybeSingle()

  if (error) {
    console.error("Error cerrando reporte de cuidado pastoral:", error)
    throw new Error("No se pudo cerrar el reporte de cuidado pastoral.")
  }
  if (!updated) {
    throw new Error("El reporte ya está cerrado.")
  }

  revalidatePath(`/personas/${reporte.persona_id}`)
}
