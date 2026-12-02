import "server-only"

import { createClient } from "@/lib/supabase/server"
import { getSupabaseAdminClient } from "@/lib/supabase/admin"
import { fechaClaveBogota } from "@/lib/utils/agrupar-por-dia"
import { sumarDiasHabiles } from "@/lib/utils/dias-habiles"
import type {
  ReporteCuidadoPastoral,
  VisitaCasaReino,
} from "@/types/database"

type PersonaCasa = {
  id: string
  casa_reino_id: string | null
}

function sumarDiasCalendario(fecha: string, dias: number) {
  const date = new Date(`${fecha}T12:00:00-05:00`)
  date.setUTCDate(date.getUTCDate() + dias)
  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, "0"),
    String(date.getUTCDate()).padStart(2, "0"),
  ].join("-")
}

export function semanaInicioBogota(value: string | Date = new Date()) {
  const fecha = fechaClaveBogota(value)
  const date = new Date(`${fecha}T12:00:00-05:00`)
  const weekday = date.getUTCDay()
  date.setUTCDate(date.getUTCDate() - (weekday === 0 ? 6 : weekday - 1))

  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, "0"),
    String(date.getUTCDate()).padStart(2, "0"),
  ].join("-")
}

export async function asegurarReportesCuidadoPastoral(
  personas: PersonaCasa[],
  createdBy: string
) {
  const personasConCasa = personas.filter(
    (persona): persona is { id: string; casa_reino_id: string } =>
      Boolean(persona.casa_reino_id)
  )

  if (personasConCasa.length === 0) return

  const supabaseAdmin = getSupabaseAdminClient()
  const personaIds = personasConCasa.map((persona) => persona.id)
  const semanaActual = semanaInicioBogota()
  const { data: vencidos, error: vencidosError } = await supabaseAdmin
    .from("reportes_cuidado_pastoral")
    .select("id, semana_inicio")
    .in("persona_id", personaIds)
    .eq("estado", "abierto")
    .lt("semana_inicio", semanaActual)

  if (vencidosError) {
    console.error("Error buscando reportes pastorales vencidos:", vencidosError)
    throw new Error("No se pudieron cerrar los reportes pastorales vencidos.")
  }

  for (const reporte of vencidos ?? []) {
    const domingo = sumarDiasCalendario(reporte.semana_inicio, 6)
    const cerradoAt = `${domingo}T23:59:00-05:00`
    const { error } = await supabaseAdmin
      .from("reportes_cuidado_pastoral")
      .update({
        estado: "cerrado",
        cerrado_at: cerradoAt,
        cierre_automatico: true,
      })
      .eq("id", reporte.id)
      .eq("estado", "abierto")

    if (error) {
      console.error("Error cerrando reporte pastoral vencido:", error)
      throw new Error("No se pudo cerrar un reporte pastoral vencido.")
    }
  }

  const { error: crearError } = await supabaseAdmin
    .from("reportes_cuidado_pastoral")
    .upsert(
      personasConCasa.map((persona) => ({
        persona_id: persona.id,
        casa_reino_id: persona.casa_reino_id,
        semana_inicio: semanaActual,
        estado: "abierto",
        created_by: createdBy,
      })),
      {
        onConflict: "persona_id,semana_inicio",
        ignoreDuplicates: true,
      }
    )

  if (crearError) {
    console.error("Error creando reporte pastoral semanal:", crearError)
    throw new Error("No se pudo iniciar el reporte pastoral de esta semana.")
  }
}

export async function crearVisitaInicialSiCorresponde(
  personaId: string,
  casaReinoId: string,
  llamadaRealizadaAt: string
) {
  const supabaseAdmin = getSupabaseAdminClient()
  const { data: persona, error: personaError } = await supabaseAdmin
    .from("personas")
    .select("id, nombre_completo, casa_reino_id, liberada_at")
    .eq("id", personaId)
    .maybeSingle()

  if (personaError) {
    console.error("Error validando asignación de visita inicial:", personaError)
    throw new Error("No se pudo validar la asignación de Casa del Reino.")
  }

  if (
    !persona ||
    persona.liberada_at ||
    persona.casa_reino_id !== casaReinoId
  ) {
    return
  }

  const { data: casa, error: casaError } = await supabaseAdmin
    .from("casas_reino")
    .select("id, lider_responsable_id")
    .eq("id", casaReinoId)
    .maybeSingle()

  if (casaError || !casa?.lider_responsable_id) {
    console.error("Error consultando líder de Casa del Reino:", casaError)
    throw new Error("La Casa del Reino no tiene un líder responsable.")
  }

  const { error } = await supabaseAdmin
    .from("visitas_casa_reino")
    .upsert(
      {
        persona_id: personaId,
        casa_reino_id: casaReinoId,
        lider_id: casa.lider_responsable_id,
        fecha_limite: sumarDiasHabiles(llamadaRealizadaAt, 5),
        estado: "pendiente",
      },
      { onConflict: "persona_id", ignoreDuplicates: true }
    )

  if (error) {
    console.error("Error creando visita inicial de Casa del Reino:", error)
    throw new Error("No se pudo crear la visita inicial de Casa del Reino.")
  }

  const { data: visita, error: visitaError } = await supabaseAdmin
    .from("visitas_casa_reino")
    .select("fecha_limite")
    .eq("persona_id", personaId)
    .maybeSingle()

  if (visitaError || !visita) {
    console.error("Error consultando visita inicial para notificar:", visitaError)
    throw new Error("No se pudo consultar la visita inicial para notificar.")
  }

  const titulo = "Nueva visita por agendar"
  const { data: notificacionExistente, error: consultaNotificacionError } =
    await supabaseAdmin
      .from("notificaciones")
      .select("id")
      .eq("persona_id", personaId)
      .eq("tipo", "actividad_casa")
      .eq("titulo", titulo)
      .limit(1)
      .maybeSingle()

  if (consultaNotificacionError) {
    console.error(
      "Error verificando notificación de visita inicial:",
      consultaNotificacionError
    )
    throw new Error("No se pudo verificar la notificación de visita inicial.")
  }

  if (!notificacionExistente) {
    const { error: notificacionError } = await supabaseAdmin
      .from("notificaciones")
      .insert({
        usuario_id: casa.lider_responsable_id,
        tipo: "actividad_casa",
        titulo,
        mensaje: `Nueva visita por agendar: ${persona.nombre_completo}, plazo hasta ${visita.fecha_limite}`,
        href: "/casas-reino/visitas",
        persona_id: personaId,
      })

    if (notificacionError && notificacionError.code !== "23505") {
      console.error(
        "Error creando notificación de visita inicial:",
        notificacionError
      )
      throw new Error("No se pudo notificar al líder sobre la visita inicial.")
    }
  }
}

export async function getReportesCuidadoPastoral(
  personaId: string,
  casaReinoId: string | null,
  createdBy: string
): Promise<ReporteCuidadoPastoral[]> {
  if (casaReinoId) {
    await asegurarReportesCuidadoPastoral(
      [{ id: personaId, casa_reino_id: casaReinoId }],
      createdBy
    )
  }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from("reportes_cuidado_pastoral")
    .select(
      "id, persona_id, casa_reino_id, semana_inicio, estado, cerrado_at, cierre_automatico, logros, asistio_domingo, asistio_jueves_especial, asistio_casa_reino, resumen_semana, situacion_especial, fecha_inicio_ruta_crecimiento, created_by, created_at"
    )
    .eq("persona_id", personaId)
    .order("semana_inicio", { ascending: false })

  if (error) {
    console.error("Error cargando reportes de cuidado pastoral:", error)
    throw new Error("No se pudieron cargar los reportes de cuidado pastoral.")
  }

  return (data ?? []) as ReporteCuidadoPastoral[]
}

export type VisitaCasaReinoPendiente = VisitaCasaReino & {
  persona_nombre: string
  casa_nombre: string
  afirmador_nombre: string | null
}

async function notificarVisitasLiderVencidas(
  visitas: VisitaCasaReinoPendiente[]
) {
  const hoy = fechaClaveBogota(new Date())
  const vencidas = visitas.filter(
    (visita) =>
      visita.estado === "no_realizada" &&
      visita.causa_no_visita === "lider" &&
      Boolean(visita.dias_extra_lider_hasta) &&
      hoy > (visita.dias_extra_lider_hasta ?? "")
  )

  if (vencidas.length === 0) return

  const supabaseAdmin = getSupabaseAdminClient()
  const { data: administradores, error: administradoresError } =
    await supabaseAdmin
      .from("usuarios")
      .select("id")
      .or("rol.eq.admin,roles.cs.{admin}")

  if (administradoresError) {
    console.error("Error consultando administradores para visitas vencidas:", administradoresError)
    throw new Error("No se pudieron notificar las visitas vencidas al administrador.")
  }

  for (const visita of vencidas) {
    for (const administrador of administradores ?? []) {
      const titulo = "Visita vencida (líder)"
      const { data: existente, error: consultaError } = await supabaseAdmin
        .from("notificaciones")
        .select("id")
        .eq("usuario_id", administrador.id)
        .eq("persona_id", visita.persona_id)
        .eq("tipo", "actividad_casa")
        .eq("titulo", titulo)
        .limit(1)
        .maybeSingle()

      if (consultaError) {
        console.error("Error verificando aviso de visita vencida:", consultaError)
        throw new Error("No se pudo verificar el aviso de visita vencida.")
      }
      if (existente) continue

      const { error: notificacionError } = await supabaseAdmin
        .from("notificaciones")
        .insert({
          usuario_id: administrador.id,
          tipo: "actividad_casa",
          titulo,
          mensaje: `La visita de ${visita.persona_nombre} venció sin realizarse por el líder. Plazo adicional hasta ${visita.dias_extra_lider_hasta}.`,
          href: "/casas-reino/visitas",
          persona_id: visita.persona_id,
        })

      if (notificacionError && notificacionError.code !== "23505") {
        console.error("Error notificando visita vencida:", notificacionError)
        throw new Error("No se pudo notificar una visita vencida al administrador.")
      }
    }
  }
}

export async function getVisitasCasaReinoPendientes(
  usuarioId: string,
  esAdmin: boolean
): Promise<VisitaCasaReinoPendiente[]> {
  const supabase = await createClient()
  let casasQuery = supabase
    .from("casas_reino")
    .select("id, nombre")
    .order("nombre", { ascending: true })

  if (!esAdmin) {
    casasQuery = casasQuery.eq("lider_responsable_id", usuarioId)
  }

  const { data: casas, error: casasError } = await casasQuery
  if (casasError) {
    console.error("Error cargando casas del líder:", casasError)
    throw new Error("No se pudieron cargar las Casas del Reino.")
  }

  const casaIds = (casas ?? []).map((casa) => casa.id)
  if (casaIds.length === 0) return []

  const { data: visitas, error: visitasError } = await supabase
    .from("visitas_casa_reino")
    .select(
      "id, persona_id, casa_reino_id, lider_id, fecha_limite, programada_para, plazo_extendido, estado, visitado_at, duracion_minutos, quien_visito, que_se_llevo, que_ocurrio, motivo_no_visita, nota_aplazamiento, causa_no_visita, dias_extra_lider_hasta, created_at"
    )
    .in("casa_reino_id", casaIds)
    .in("estado", ["pendiente", "no_realizada"])
    .order("fecha_limite", { ascending: true })

  if (visitasError) {
    console.error("Error cargando visitas pendientes:", visitasError)
    throw new Error("No se pudieron cargar las visitas pendientes.")
  }

  const personaIds = [...new Set((visitas ?? []).map((visita) => visita.persona_id))]
  const { data: personas, error: personasError } =
    personaIds.length > 0
      ? await supabase
          .from("personas")
          .select("id, nombre_completo, liberada_at, asignado_a_id")
          .in("id", personaIds)
          .is("liberada_at", null)
      : { data: [], error: null }

  if (personasError) {
    console.error("Error cargando personas con visita pendiente:", personasError)
    throw new Error("No se pudieron cargar las personas de las visitas.")
  }

  const personaPorId = new Map(
    (personas ?? []).map((persona) => [
      persona.id,
      {
        nombre: persona.nombre_completo,
        afirmadorId: persona.asignado_a_id,
      },
    ])
  )
  const casaNombre = new Map((casas ?? []).map((casa) => [casa.id, casa.nombre]))

  const visitasConPersonas: VisitaCasaReinoPendiente[] = (visitas ?? [])
    .filter(
      (visita) =>
        personaPorId.has(visita.persona_id) &&
        (visita.estado === "pendiente" ||
          (visita.estado === "no_realizada" &&
            visita.causa_no_visita === "lider"))
    )
    .map((visita) => ({
      ...(visita as VisitaCasaReino),
      persona_nombre:
        personaPorId.get(visita.persona_id)?.nombre ?? "Persona",
      casa_nombre: casaNombre.get(visita.casa_reino_id) ?? "Casa del Reino",
      afirmador_nombre: null,
    }))

  const afirmadorIds = [
    ...new Set(
      [...personaPorId.values()]
        .map((persona) => persona.afirmadorId)
        .filter((id): id is string => Boolean(id))
    ),
  ]
  if (afirmadorIds.length > 0) {
    const supabaseAdmin = getSupabaseAdminClient()
    const { data: afirmadores, error: afirmadoresError } = await supabaseAdmin
      .from("usuarios")
      .select("id, nombre")
      .in("id", afirmadorIds)

    if (afirmadoresError) {
      console.error("Error consultando afirmadores de visitas:", afirmadoresError)
      throw new Error("No se pudieron cargar los afirmadores de las visitas.")
    }
    const nombres = new Map(
      (afirmadores ?? []).map((afirmador) => [afirmador.id, afirmador.nombre])
    )
    for (const visita of visitasConPersonas) {
      const afirmadorId = personaPorId.get(visita.persona_id)?.afirmadorId
      visita.afirmador_nombre = afirmadorId
        ? nombres.get(afirmadorId) ?? "Afirmador"
        : null
    }
  }

  await notificarVisitasLiderVencidas(visitasConPersonas)

  return visitasConPersonas.sort((a, b) => {
    const limiteA =
      a.estado === "no_realizada" && a.causa_no_visita === "lider"
        ? a.dias_extra_lider_hasta ?? a.fecha_limite
        : a.fecha_limite
    const limiteB =
      b.estado === "no_realizada" && b.causa_no_visita === "lider"
        ? b.dias_extra_lider_hasta ?? b.fecha_limite
        : b.fecha_limite
    return limiteA.localeCompare(limiteB)
  })
}
