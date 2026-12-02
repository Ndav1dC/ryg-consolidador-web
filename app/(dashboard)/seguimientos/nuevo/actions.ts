"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import {
  getActiveRole,
  getCurrentUserProfile,
} from "@/lib/auth/get-user"
import { crearVisitaInicialSiCorresponde } from "@/lib/data/casa-reino"
import { fechaClaveBogota } from "@/lib/utils/agrupar-por-dia"
import { normalizarEtapaAfirmador } from "@/lib/utils/etapa-afirmador"

const ULTIMA_ETAPA_AFIRMADOR = 3
const PRIMERA_ETAPA_LIDER_CASA = 4
const ULTIMA_ETAPA_PROCESO = 5

const DEPARTAMENTOS_VALIDOS = [
  "Danza",
  "Alabanza",
  "Evangelismo",
  "Multimedia",
  "Intercesión",
  "Seguridad",
  "Ungieres",
] as const

type NivelDiscipulado = "Nivel 1" | "Nivel 2"

type DiscipuladoResumen = {
  nivel_actual: number | null
  fecha_inicio: string | null
  fecha_completado: string | null
}

function nullable(value: FormDataEntryValue | null) {
  const parsed = String(value ?? "").trim()
  return parsed ? parsed : null
}

function nullableNumber(value: FormDataEntryValue | null) {
  const parsed = String(value ?? "").trim()
  if (!parsed) return null
  const number = Number(parsed)
  return Number.isNaN(number) ? null : number
}

function normalizarNivel(value?: string | null): NivelDiscipulado | null {
  const nivel = value?.trim()
  if (nivel === "Nivel 1") return "Nivel 1"
  if (nivel === "Nivel 2") return "Nivel 2"
  return null
}

function nivelANumero(nivel: NivelDiscipulado) {
  return nivel === "Nivel 1" ? 1 : 2
}

function numeroANivel(nivel: number): NivelDiscipulado | null {
  if (nivel === 1) return "Nivel 1"
  if (nivel === 2) return "Nivel 2"
  return null
}

function esDepartamentoValido(
  departamento: string | null
): departamento is (typeof DEPARTAMENTOS_VALIDOS)[number] {
  if (!departamento) return false
  return DEPARTAMENTOS_VALIDOS.includes(
    departamento as (typeof DEPARTAMENTOS_VALIDOS)[number]
  )
}

function calculateEstado(paso: number) {
  if (paso >= ULTIMA_ETAPA_PROCESO) return "consolidado"
  if (paso >= 2) return "activo"
  return "pendiente"
}

function calculateProximoPaso(paso: number) {
  if (paso >= ULTIMA_ETAPA_PROCESO) {
    return "Proceso completado - Consolidado"
  }
  if (paso === 4) {
    return "Continuar con el siguiente nivel de discipulado"
  }
  if (paso === 3) return "Etapa 4 - Iniciar discipulado"
  if (paso === 2) return "Etapa 3 - Asignar a Casa del Reino"
  return "Etapa 1 - Primera llamada"
}

async function getUsuarioActual() {
  const supabase = await createClient()
  const currentUser = await getCurrentUserProfile()

  if (!currentUser) {
    throw new Error("No se pudo identificar el usuario autenticado.")
  }

  const usuario = currentUser.profile
  const rolActivo = await getActiveRole(usuario.roles)

  if (!usuario.roles.includes(rolActivo)) {
    throw new Error("El usuario no tiene un rol permitido.")
  }

  return { supabase, usuario, rolActivo }
}

function revalidateSeguimientos(personaId: string) {
  revalidatePath("/personas")
  revalidatePath(`/personas/${personaId}`)
  revalidatePath("/seguimientos")
  revalidatePath("/seguimientos/nuevo")
  revalidatePath("/personas/nuevos")
  revalidatePath("/personas/numeros-invalidos")
  revalidatePath("/dashboard")
  revalidatePath("/admin")
  revalidatePath("/admin/personas")
  revalidatePath("/admin/casas")
  revalidatePath("/casas-reino/visitas")
}

function validarEtapaPorRol(rolActivo: string, paso: number) {
  if (paso < 1 || paso > ULTIMA_ETAPA_PROCESO) {
    throw new Error("La etapa es obligatoria.")
  }
  if (rolActivo === "afirmador" && paso > ULTIMA_ETAPA_AFIRMADOR) {
    throw new Error("El afirmador solo puede registrar las etapas 1, 2 y 3.")
  }
  if (rolActivo === "lider_casa_reino" && paso < PRIMERA_ETAPA_LIDER_CASA) {
    throw new Error(
      "El Líder de Casa del Reino solo puede registrar las etapas 4 y 5."
    )
  }
}

async function getDiscipuladoResumen(
  supabase: Awaited<ReturnType<typeof createClient>>,
  personaId: string
): Promise<DiscipuladoResumen | null> {
  const { data, error } = await supabase
    .from("discipulado")
    .select("nivel_actual, fecha_inicio, fecha_completado")
    .eq("persona_id", personaId)
    .maybeSingle()

  if (error) {
    console.error("Error consultando discipulado:", error)
    throw new Error("No se pudo consultar el avance de discipulado.")
  }
  return data
}

function getNivelEsperadoDesdeNumero(
  nivelActual: number
): NivelDiscipulado | null {
  if (nivelActual <= 0) return "Nivel 1"
  if (nivelActual === 1) return "Nivel 2"
  return null
}

async function confirmarVisita(formData: FormData) {
  const { supabase, rolActivo } = await getUsuarioActual()
  if (rolActivo === "lider_casa_reino") {
    throw new Error(
      "La confirmación de visitas corresponde al proceso del afirmador."
    )
  }
  if (rolActivo === "afirmador") {
    throw new Error(
      "La visita de Casa del Reino se consulta desde la Etapa 3 y no se modifica desde seguimientos."
    )
  }

  const personaId = String(formData.get("persona_id") ?? "").trim()
  const visitaId = String(formData.get("visita_id") ?? "").trim()
  const resultadoVisita = nullable(formData.get("resultado_visita"))
  const observaciones = nullable(formData.get("observaciones"))

  if (!personaId || !visitaId) {
    throw new Error("No se pudo identificar la visita pendiente.")
  }
  if (resultadoVisita !== "sí" && resultadoVisita !== "no") {
    throw new Error("Debes indicar si se visitó a la persona.")
  }

  const { data: visita, error: visitaError } = await supabase
    .from("seguimientos")
    .select("id, persona_id, estado, observaciones")
    .eq("id", visitaId)
    .eq("persona_id", personaId)
    .eq("tipo", "visita")
    .eq("estado", "pendiente")
    .single()

  if (visitaError || !visita) {
    console.error("Error buscando visita pendiente:", visitaError)
    throw new Error("La visita pendiente no existe o ya fue resuelta.")
  }

  const fechaActual = new Date().toISOString().slice(0, 10)
  const visitaRealizada = resultadoVisita === "sí"
  const observacionAnterior = visita.observaciones?.trim()
  const observacionResultado = visitaRealizada
    ? "Visita confirmada: la persona fue visitada."
    : "Visita confirmada: la persona no fue visitada."
  const observacionesFinales = [
    observacionAnterior,
    observacionResultado,
    observaciones,
  ]
    .filter(Boolean)
    .join("\n")

  const { error: updateVisitaError } = await supabase
    .from("seguimientos")
    .update({
      resultado: visitaRealizada ? "sí" : "no",
      estado: "completado",
      fecha: fechaActual,
      observaciones: observacionesFinales || null,
    })
    .eq("id", visitaId)
    .eq("persona_id", personaId)

  if (updateVisitaError) {
    console.error("Error actualizando visita:", updateVisitaError)
    throw new Error(
      `No se pudo actualizar el resultado de la visita: ${updateVisitaError.message}`
    )
  }

  const siguienteEtapa = visitaRealizada ? 2 : 1
  const { error: updatePersonaError } = await supabase
    .from("personas")
    .update({
      etapa_actual: siguienteEtapa,
      ultima_gestion_fecha: fechaActual,
      proximo_paso: visitaRealizada
        ? "Etapa 2 - Confirmar asistencia al culto"
        : "Etapa 1 - Realizar nueva llamada",
      estado_consolidacion: visitaRealizada ? "activo" : "pendiente",
    })
    .eq("id", personaId)

  if (updatePersonaError) {
    console.error("Error actualizando persona tras visita:", updatePersonaError)
    throw new Error("No se pudo actualizar el avance de la persona.")
  }

  revalidateSeguimientos(personaId)
  redirect(`/personas/${personaId}`)
}

export async function createSeguimientoAction(formData: FormData) {
  const accion = String(formData.get("accion") ?? "crear_seguimiento")
  if (accion === "confirmar_visita") {
    await confirmarVisita(formData)
    return
  }

  const { supabase, usuario, rolActivo } = await getUsuarioActual()
  const personaId = String(formData.get("persona_id") ?? "").trim()
  const paso = nullableNumber(formData.get("paso"))
  const tipo = nullable(formData.get("tipo"))
  const resultadoFormulario = nullable(formData.get("resultado"))
  const observaciones = nullable(formData.get("observaciones"))
  const fecha = nullable(formData.get("fecha"))
  const fechaProgramada = nullable(formData.get("fecha_programada"))
  const casa =
    nullable(formData.get("casa")) || nullable(formData.get("casa_hidden"))
  const lider = nullable(formData.get("lider"))
  const ministerio = nullable(formData.get("ministerio"))
  const nivelDiscipulado = nullable(formData.get("nivel_discipulado"))
  const terminoNivel = nullable(formData.get("termino_nivel"))
  const estado = nullable(formData.get("estado"))

  if (!personaId || personaId === "undefined") {
    throw new Error("La persona es obligatoria.")
  }
  if (!paso) throw new Error("La etapa es obligatoria.")

  const resultado =
    rolActivo === "afirmador"
      ? "acompanamiento"
      : paso === 3
        ? "asignado"
        : resultadoFormulario
  validarEtapaPorRol(rolActivo, paso)

  if (!tipo || !fecha) {
    throw new Error("Faltan datos obligatorios del seguimiento.")
  }

  const { data: persona, error: personaConsultaError } = await supabase
    .from("personas")
    .select("id, etapa_actual, asignado_a_id, casa_reino_id")
    .eq("id", personaId)
    .single()

  if (personaConsultaError || !persona) {
    console.error("Error consultando persona:", personaConsultaError)
    throw new Error("No se encontró la persona seleccionada.")
  }

  if (
    rolActivo === "afirmador" &&
    persona.asignado_a_id !== usuario.id
  ) {
    throw new Error("Solo puedes gestionar personas asignadas a ti.")
  }

  const etapaActualPersona =
    rolActivo === "afirmador"
      ? normalizarEtapaAfirmador(persona.etapa_actual)
      : Number(persona.etapa_actual) || 1
  if (
    rolActivo === "afirmador" &&
    (paso !== 3 || tipo !== "acompanamiento")
  ) {
    throw new Error(
      "Las Etapas 1 y 2 se completan desde la ficha de la persona."
    )
  }
  if (rolActivo === "afirmador" && etapaActualPersona !== 3) {
    throw new Error(
      "No puedes registrar acompañamiento antes de completar las Etapas 1 y 2."
    )
  }
  if (
    rolActivo === "lider_casa_reino" &&
    etapaActualPersona < PRIMERA_ETAPA_LIDER_CASA
  ) {
    throw new Error(
      "Esta persona todavía no ha sido entregada al Líder de Casa del Reino."
    )
  }

  if (rolActivo === "lider_casa_reino") {
    if (!persona.casa_reino_id) {
      throw new Error("La persona no tiene una Casa del Reino asignada.")
    }

    const { data: casa, error: casaError } = await supabase
      .from("casas_reino")
      .select("id")
      .eq("id", persona.casa_reino_id)
      .eq("lider_responsable_id", usuario.id)
      .maybeSingle()

    if (casaError || !casa) {
      console.error("Error validando Casa del Reino del líder:", casaError)
      throw new Error("Solo el líder responsable puede gestionar esta persona.")
    }

    if (paso === 4 || paso === 5) {
      const { data: visitaCasa, error: visitaCasaError } = await supabase
        .from("visitas_casa_reino")
        .select("estado, causa_no_visita, dias_extra_lider_hasta")
        .eq("persona_id", personaId)
        .maybeSingle()

      if (visitaCasaError) {
        console.error(
          "Error verificando la visita inicial de Casa del Reino:",
          visitaCasaError
        )
        throw new Error("No se pudo verificar el estado de la visita inicial.")
      }

      if (visitaCasa?.estado === "pendiente") {
        throw new Error(
          "Completa o reporta la visita inicial antes de continuar a la siguiente etapa."
        )
      }

      if (
        visitaCasa?.estado === "no_realizada" &&
        visitaCasa.causa_no_visita === "lider" &&
        visitaCasa.dias_extra_lider_hasta &&
        fechaClaveBogota(new Date()) <= visitaCasa.dias_extra_lider_hasta
      ) {
        throw new Error(
          `Debes esperar hasta después del ${visitaCasa.dias_extra_lider_hasta} para continuar.`
        )
      }
    }
  }

  const discipuladoResumen =
    paso === 4 || paso === 5
      ? await getDiscipuladoResumen(supabase, personaId)
      : null
  const nivelActualDiscipulado = Math.min(
    Math.max(Number(discipuladoResumen?.nivel_actual) || 0, 0),
    3
  )
  const discipuladoCompletoAntes = nivelActualDiscipulado >= 2
  const puedeRegistrarDiscipuladoPendiente =
    rolActivo === "lider_casa_reino" &&
    paso === 4 &&
    etapaActualPersona === 5 &&
    !discipuladoCompletoAntes
  const puedeRegistrarEtapaCincoCompletada =
    rolActivo === "lider_casa_reino" &&
    paso === 5 &&
    etapaActualPersona === 4 &&
    discipuladoCompletoAntes

  if (
    paso !== etapaActualPersona &&
    !puedeRegistrarDiscipuladoPendiente &&
    !puedeRegistrarEtapaCincoCompletada
  ) {
    throw new Error(
      `No puedes registrar la Etapa ${paso}. La siguiente etapa disponible es la Etapa ${etapaActualPersona}.`
    )
  }

  if (paso === 1) {
    if (
      resultado !== "contestó" &&
      resultado !== "no_contestó" &&
      resultado !== "numero_invalido" &&
      resultado !== "se_agendó_visita"
    ) {
      throw new Error("Debes indicar el resultado de la llamada.")
    }
    if (resultado === "se_agendó_visita" && !fechaProgramada) {
      throw new Error("Debes indicar la fecha de la visita.")
    }
  }

  if (paso === 2 && resultado !== "sí" && resultado !== "no") {
    throw new Error("Debes indicar si asistió nuevamente al culto.")
  }
  if (
    paso === 3 &&
    rolActivo !== "afirmador" &&
    (!casa || !lider)
  ) {
    throw new Error("Debes indicar la casa y el líder responsable.")
  }

  const nivelValidado = normalizarNivel(nivelDiscipulado)
  if (paso === 4) {
    if (!nivelValidado) {
      throw new Error("Debes indicar un nivel válido de discipulado.")
    }
    if (terminoNivel !== "sí" && terminoNivel !== "no") {
      throw new Error(
        "Debes indicar si la persona terminó este nivel de discipulado."
      )
    }
    const nivelEsperado = getNivelEsperadoDesdeNumero(
      nivelActualDiscipulado
    )
    if (!nivelEsperado) {
      throw new Error(
        "Los dos niveles de discipulado ya fueron completados. Continúa con la Etapa 5."
      )
    }
    if (nivelValidado !== nivelEsperado) {
      throw new Error(`Debes registrar primero el ${nivelEsperado}.`)
    }
  }

  if (paso === 5) {
    if (!discipuladoCompletoAntes) {
      throw new Error(
        "Debes completar los niveles 1 y 2 de discipulado antes de registrar un departamento."
      )
    }
    if (resultado !== "sí" && resultado !== "no") {
      throw new Error(
        "Debes indicar si la persona está sirviendo en un departamento."
      )
    }
    if (resultado === "sí" && !esDepartamentoValido(ministerio)) {
      throw new Error("Debes seleccionar un departamento válido.")
    }
  }

  const { data: visitaPendiente, error: visitaPendienteError } = await supabase
    .from("seguimientos")
    .select("id")
    .eq("persona_id", personaId)
    .eq("tipo", "visita")
    .eq("estado", "pendiente")
    .limit(1)
    .maybeSingle()

  if (visitaPendienteError) {
    console.error("Error consultando visita pendiente:", visitaPendienteError)
    throw new Error("No se pudo verificar si hay una visita pendiente.")
  }
  if (visitaPendiente && rolActivo !== "lider_casa_reino") {
    throw new Error(
      "Esta persona tiene una visita pendiente. Primero indica si se visitó."
    )
  }

  if (paso === 3 && rolActivo !== "afirmador" && lider && casa) {
    const { data: liderData, error: liderError } = await supabase
      .from("usuarios")
      .select("id")
      .ilike("nombre", lider.trim())
      .limit(1)
      .maybeSingle()

    if (liderError || !liderData) {
      console.error("Error buscando líder:", liderError)
      throw new Error(`No se encontró el líder: "${lider}".`)
    }

    const { data: casaData, error: casaError } = await supabase
      .from("casas_reino")
      .select("id, lider_responsable_id")
      .ilike("nombre", casa.trim())
      .limit(1)
      .maybeSingle()

    if (casaError || !casaData) {
      console.error("Error buscando casa:", casaError)
      throw new Error(
        `No se encontró la Casa del Reino "${casa}". No se guardó la asignación.`
      )
    }

    if (casaData.lider_responsable_id !== liderData.id) {
      throw new Error(
        `La casa "${casa}" no tiene a "${lider}" como responsable. Revisa los datos antes de asignar.`
      )
    }

    if (rolActivo === "admin") {
      const { error: asignarCasaError } = await supabase
        .from("personas")
        .update({
          asignado_a_id: liderData.id,
          casa_reino_id: casaData.id,
        })
        .eq("id", personaId)

      if (asignarCasaError) {
        console.error("Error asignando líder y casa:", asignarCasaError)
        throw new Error("No se pudo asignar el líder y la casa.")
      }

      const { data: llamadaContestada, error: llamadaError } = await supabase
        .from("llamadas_afirmacion")
        .select("realizada_at")
        .eq("persona_id", personaId)
        .eq("contesto", true)
        .order("realizada_at", { ascending: true })
        .limit(1)
        .maybeSingle()

      if (llamadaError) {
        console.error(
          "Error verificando llamada contestada al asignar Casa del Reino:",
          llamadaError
        )
        throw new Error(
          "Se asignó la Casa del Reino, pero no se pudo verificar si corresponde crear una visita."
        )
      }

      if (llamadaContestada) {
        await crearVisitaInicialSiCorresponde(
          personaId,
          casaData.id,
          llamadaContestada.realizada_at
        )
      }
    } else if (persona.casa_reino_id !== casaData.id) {
      throw new Error(
        "Un administrador debe asignar primero la Casa del Reino a la persona."
      )
    }
  }

  const resultadoSeguimiento =
    paso === 4
      ? terminoNivel === "sí"
        ? "nivel_completado"
        : "nivel_en_progreso"
      : resultado

  const observacionesConResultadoNivel =
    paso === 4 && nivelValidado && rolActivo !== "lider_casa_reino"
      ? [
          observaciones,
          terminoNivel === "sí"
            ? `${nivelValidado} completado.`
            : `${nivelValidado} continúa en progreso.`,
        ]
          .filter(Boolean)
          .join("\n")
      : observaciones
  const estadoSeguimiento =
    rolActivo === "afirmador"
      ? "activo"
      : estado || calculateEstado(paso)

  const { error: seguimientoError } = await supabase
    .from("seguimientos")
    .insert({
      persona_id: personaId,
      afirmador_id: usuario.id,
      fecha,
      tipo,
      resultado: resultadoSeguimiento,
      observaciones: observacionesConResultadoNivel,
      paso,
      casa,
      lider,
      ministerio,
      nivel_discipulado: nivelValidado,
      estado: estadoSeguimiento,
    })

  if (seguimientoError) {
    console.error("Error guardando seguimiento:", seguimientoError)
    throw new Error(
      `No se pudo guardar el seguimiento: ${seguimientoError.message}`
    )
  }

  if (paso === 4 && nivelValidado && terminoNivel === "sí") {
    const nivelNumero = nivelANumero(nivelValidado)
    const fechaInicio =
      nivelActualDiscipulado === 0
        ? fecha
        : discipuladoResumen?.fecha_inicio || fecha

    const { error: discipuladoError } = await supabase
      .from("discipulado")
      .upsert(
        {
          persona_id: personaId,
          nivel_actual: nivelNumero,
          fecha_inicio: fechaInicio,
          fecha_completado: nivelNumero === 2 ? fecha : null,
        },
        { onConflict: "persona_id" }
      )

    if (discipuladoError) {
      console.error("Error actualizando discipulado:", discipuladoError)
      throw new Error(
        `Se registró el seguimiento, pero no se pudo actualizar discipulado: ${discipuladoError.message}`
      )
    }
  }

  let siguienteEtapa = paso
  let proximoPaso = calculateProximoPaso(paso)
  let estadoPersona = estado || calculateEstado(paso)

  if (paso === 1) {
    if (resultado === "contestó") {
      siguienteEtapa = 2
      proximoPaso = "Etapa 2 - Confirmar asistencia al culto"
      estadoPersona = "activo"
    }
    if (resultado === "no_contestó") {
      siguienteEtapa = 1
      proximoPaso = "Etapa 1 - Realizar nueva llamada"
      estadoPersona = "pendiente"
    }
    if (resultado === "numero_invalido") {
      siguienteEtapa = 1
      proximoPaso = "Número inválido - Pendiente de actualizar celular"
      estadoPersona = "pendiente"
    }
    if (resultado === "se_agendó_visita") {
      const { error: visitaError } = await supabase
        .from("seguimientos")
        .insert({
          persona_id: personaId,
          afirmador_id: usuario.id,
          fecha: fechaProgramada,
          fecha_programada: fechaProgramada,
          tipo: "visita",
          resultado: "pendiente",
          observaciones: "Visita agendada desde la Etapa 1.",
          paso: 1,
          estado: "pendiente",
        })
      if (visitaError) {
        console.error("Error al crear visita pendiente:", visitaError)
        throw new Error(
          `No se pudo agendar la visita: ${visitaError.message}`
        )
      }
      siguienteEtapa = 1
      proximoPaso = "Confirmar si se visitó a la persona"
      estadoPersona = "pendiente"
    }
  }

  if (paso === 2) {
    if (resultado === "sí") {
      siguienteEtapa = 3
      proximoPaso = "Etapa 3 - Asignar a Casa del Reino"
      estadoPersona = "activo"
    } else {
      siguienteEtapa = 2
      proximoPaso = "Etapa 2 - Invitar nuevamente al culto"
      estadoPersona = "activo"
    }
  }

  if (paso === 3 && rolActivo !== "afirmador") {
    siguienteEtapa = 4
    proximoPaso =
      rolActivo === "lider_casa_reino"
        ? "Etapa 4 - Cuidado pastoral"
        : "Etapa 4 - Iniciar discipulado"
    estadoPersona = "activo"
  }

  if (paso === 3 && rolActivo === "afirmador") {
    siguienteEtapa = 3
    proximoPaso = "Etapa 3 - Acompañamiento semanal"
    estadoPersona = "activo"
  }

  if (paso === 4) {
    const nivelActual = nivelValidado!
    if (rolActivo === "lider_casa_reino") {
      siguienteEtapa = 4
      proximoPaso = "Continuar cuidado pastoral y acompañamiento"
      estadoPersona = "activo"
    } else if (terminoNivel === "no") {
      siguienteEtapa = 4
      proximoPaso = `Etapa 4 - Continuar discipulado (${nivelActual})`
      estadoPersona = "activo"
    } else {
      const nuevoNivel = nivelANumero(nivelActual)
      if (nuevoNivel === 2) {
        siguienteEtapa = 5
        proximoPaso = "Etapa 5 - Departamento y consolidación"
        estadoPersona = "activo"
      } else {
        const siguienteNivel = numeroANivel(nuevoNivel + 1)
        siguienteEtapa = 4
        proximoPaso = siguienteNivel
          ? `Etapa 4 - Continuar discipulado (${siguienteNivel})`
          : "Etapa 4 - Continuar discipulado"
        estadoPersona = "activo"
      }
    }
  }

  if (paso === 5) {
    siguienteEtapa = 5
    estadoPersona = "consolidado"
    proximoPaso =
      resultado === "sí"
        ? "Proceso completado - Consolidado"
        : "Proceso completado - Consolidado sin departamento"
  }

  const { error: personaError } = await supabase
    .from("personas")
    .update({
      etapa_actual: siguienteEtapa,
      ultima_gestion_fecha: fecha,
      proximo_paso: proximoPaso,
      estado_consolidacion: estadoPersona,
      numero_invalido: resultado === "numero_invalido",
    })
    .eq("id", personaId)

  if (personaError) {
    console.error("Error actualizando persona:", personaError)
    throw new Error(
      "Se guardó el seguimiento, pero no se pudo actualizar la persona."
    )
  }

  revalidateSeguimientos(personaId)
  if (resultado === "numero_invalido") {
    redirect("/personas/numeros-invalidos")
  }
  redirect(`/personas/${personaId}`)
}
