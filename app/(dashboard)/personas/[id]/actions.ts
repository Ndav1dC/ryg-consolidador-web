"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import {
  getActiveRole,
  getCurrentUserProfile,
} from "@/lib/auth/get-user"
import {
  diasCalendarioBogota,
  fechaClaveBogota,
} from "@/lib/utils/agrupar-por-dia"
import { crearVisitaInicialSiCorresponde } from "@/lib/data/casa-reino"
import { normalizarEtapaAfirmador } from "@/lib/utils/etapa-afirmador"

type PersonaLlamadas = {
  id: string
  asignado_a_id: string | null
  asignado_at: string | null
  liberada_at: string | null
  etapa_actual: number | null
  casa_reino_id: string | null
  numero_invalido: boolean | null
}

const MOTIVOS_LIBERACION = [
  "no_volvio_servicio_sin_contacto_amigo",
  "numero_invalido",
  "rechazo",
  "otro",
] as const

function isValidUUID(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  )
}

async function obtenerPersonaYValidarRol(personaId: string) {
  if (!isValidUUID(personaId)) {
    throw new Error("No se pudo identificar a la persona.")
  }

  const currentUser = await getCurrentUserProfile()

  if (!currentUser) {
    throw new Error("Debes iniciar sesión para gestionar llamadas.")
  }

  const roles = currentUser.profile.roles
  const rolActivo = await getActiveRole(roles)
  const esAdmin = roles.includes("admin")

  if (!esAdmin && (rolActivo !== "afirmador" || !roles.includes("afirmador"))) {
    throw new Error("Solo el afirmador asignado o un administrador puede gestionar llamadas.")
  }

  const supabase = await createClient()
  const { data: persona, error } = await supabase
    .from("personas")
    .select(
      "id, asignado_a_id, asignado_at, liberada_at, etapa_actual, casa_reino_id, numero_invalido"
    )
    .eq("id", personaId)
    .maybeSingle()

  if (error) {
    console.error("Error consultando persona para llamadas:", error)
    throw new Error("No se pudo consultar la persona.")
  }

  if (!persona) {
    throw new Error("No se encontró la persona.")
  }

  if (persona.liberada_at) {
    throw new Error("La persona ya fue liberada.")
  }

  if (!esAdmin && persona.asignado_a_id !== currentUser.profile.id) {
    throw new Error("Solo puedes gestionar llamadas de una persona asignada a ti.")
  }

  if (!persona.asignado_at) {
    throw new Error("La persona no tiene fecha de asignación. Pide al administrador que la reasigne.")
  }

  return {
    currentUser,
    persona: {
      ...(persona as PersonaLlamadas),
      asignado_at: persona.asignado_at,
    },
    supabase,
    esAdmin,
  }
}

async function obtenerLlamadasDePersona(personaId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("llamadas_afirmacion")
    .select("id, realizada_at, contesto")
    .eq("persona_id", personaId)

  if (error) {
    console.error("Error consultando llamadas existentes:", error)
    throw new Error("No se pudieron verificar las llamadas existentes.")
  }

  return data ?? []
}

function validarVentanaDeLlamadas(asignadoAt: string, now: Date) {
  const diferencia = diasCalendarioBogota(asignadoAt, now)
  const dia = diferencia + 1

  if (dia < 1 || dia > 3) {
    throw new Error("El plazo de llamadas de tres días ya terminó.")
  }

  return { dia, fechaHoy: fechaClaveBogota(now) }
}

function revalidarPersona(personaId: string) {
  revalidatePath(`/personas/${personaId}`)
  revalidatePath("/personas")
  revalidatePath("/personas/nuevos")
  revalidatePath("/seguimientos")
  revalidatePath("/seguimientos/nuevo")
  revalidatePath("/admin/personas")
  revalidatePath("/admin")
  revalidatePath("/dashboard")
  revalidatePath("/casas-reino/visitas")
}

export async function confirmarAsignacionAction(personaId: string) {
  const { persona, supabase } = await obtenerPersonaYValidarRol(personaId)

  if (normalizarEtapaAfirmador(persona.etapa_actual) !== 1) {
    throw new Error("La asignación ya fue confirmada o la persona avanzó de etapa.")
  }
  if (!persona.asignado_a_id || !persona.casa_reino_id) {
    throw new Error("Espera a que el administrador asigne al afirmador y la Casa del Reino.")
  }

  const { data: casa, error: casaError } = await supabase
    .from("casas_reino")
    .select("id")
    .eq("id", persona.casa_reino_id)
    .maybeSingle()

  if (casaError || !casa) {
    console.error("Error validando la Casa del Reino asignada:", casaError)
    throw new Error("La Casa del Reino asignada no está disponible.")
  }

  const { error } = await supabase
    .from("personas")
    .update({
      etapa_actual: 2,
      estado_consolidacion: "activo",
      proximo_paso: "Etapa 2 - Llamadas de afirmación",
    })
    .eq("id", personaId)

  if (error) {
    console.error("Error confirmando asignación de la persona:", error)
    throw new Error("No se pudo confirmar la asignación.")
  }

  revalidarPersona(personaId)
}

export async function registrarLlamadaAction(
  personaId: string,
  resultado: "contesto" | "no_contesto" | "numero_invalido",
  notas: string
) {
  if (
    !["contesto", "no_contesto", "numero_invalido"].includes(resultado) ||
    typeof notas !== "string"
  ) {
    throw new Error("Indica un resultado y una nota válidos.")
  }

  const {
    currentUser,
    persona,
    supabase,
  } = await obtenerPersonaYValidarRol(personaId)
  if (normalizarEtapaAfirmador(persona.etapa_actual) !== 2) {
    throw new Error("Confirma la Etapa 1 antes de registrar llamadas.")
  }
  if (persona.numero_invalido) {
    throw new Error("Corrige el número desde la lista de números inválidos antes de llamar.")
  }
  const contesto = resultado === "contesto"
  const now = new Date()
  const { fechaHoy } = validarVentanaDeLlamadas(
    persona.asignado_at,
    now
  )
  const llamadas = await obtenerLlamadasDePersona(personaId)
  const llamadasHoy = llamadas.filter(
    (llamada) => fechaClaveBogota(llamada.realizada_at) === fechaHoy
  )

  if (llamadas.some((llamada) => llamada.contesto)) {
    throw new Error("La persona ya contestó una llamada; no hacen falta más intentos.")
  }

  if (llamadasHoy.length >= 2) {
    throw new Error("Ya registraste las dos llamadas permitidas para hoy.")
  }

  const nota = notas.trim()
  if (nota.replace(/\s/g, "").length < 5) {
    throw new Error("La nota debe tener al menos 5 caracteres sin contar espacios.")
  }
  if (nota.length > 2000) {
    throw new Error("La nota no puede superar los 2000 caracteres.")
  }

  const { data: llamada, error: insertError } = await supabase
    .from("llamadas_afirmacion")
    .insert({
      persona_id: personaId,
      afirmador_id: currentUser.profile.id,
      realizada_at: now.toISOString(),
      contesto,
      notas: nota || null,
    })
    .select("id, persona_id, afirmador_id, realizada_at, contesto, notas, created_at")
    .single()

  if (insertError || !llamada) {
    console.error("Error registrando llamada:", insertError)
    throw new Error("No se pudo registrar la llamada.")
  }

  const { error: personaError } = await supabase
    .from("personas")
    .update(
      contesto
        ? {
            etapa_actual: 3,
            estado_consolidacion: "activo",
            proximo_paso: "Etapa 3 - Acompañamiento semanal",
            ultima_gestion_fecha: fechaHoy,
          }
        : resultado === "numero_invalido"
          ? {
              numero_invalido: true,
              etapa_actual: 2,
              estado_consolidacion: "activo",
              proximo_paso: "Número inválido - corregir celular",
              ultima_gestion_fecha: fechaHoy,
            }
          : {
              proximo_paso: "Etapa 2 - Reintentar llamada",
            ultima_gestion_fecha: fechaHoy,
            }
    )
    .eq("id", personaId)

  if (personaError) {
    console.error("Error actualizando etapa tras la llamada:", personaError)
    revalidarPersona(personaId)
    throw new Error("La llamada quedó registrada, pero no se pudo actualizar la etapa.")
  }

  if (contesto && persona.casa_reino_id) {
    await crearVisitaInicialSiCorresponde(
      personaId,
      persona.casa_reino_id,
      llamada.realizada_at
    )
  }

  revalidarPersona(personaId)
  return llamada
}

export async function liberarPersonaAction(
  personaId: string,
  motivo: string,
  detalleOtro: string
) {
  if (typeof motivo !== "string" || typeof detalleOtro !== "string") {
    throw new Error("Indica un motivo válido para liberar a la persona.")
  }

  const motivoValido = MOTIVOS_LIBERACION.find(
    (opcion) => opcion === motivo
  )

  if (!motivoValido) {
    throw new Error("Selecciona un motivo válido para liberar a la persona.")
  }

  const {
    currentUser,
    persona,
    supabase,
  } = await obtenerPersonaYValidarRol(personaId)
  if (normalizarEtapaAfirmador(persona.etapa_actual) !== 2) {
    throw new Error("Solo puedes liberar a una persona durante la Etapa 2.")
  }
  const now = new Date()
  const llamadas = await obtenerLlamadasDePersona(personaId)

  if (llamadas.some((llamada) => llamada.contesto)) {
    throw new Error("No puedes liberar a una persona que ya contestó.")
  }

  if (diasCalendarioBogota(persona.asignado_at, now) + 1 <= 3) {
    throw new Error("Solo puedes liberar a la persona después de tres días.")
  }

  const motivoLabels: Record<typeof MOTIVOS_LIBERACION[number], string> = {
    no_volvio_servicio_sin_contacto_amigo:
      "No volvió al servicio y no se contactó a un amigo",
    numero_invalido: "Número inválido",
    rechazo: "Rechazó continuar",
    otro: detalleOtro.trim(),
  }
  const motivoFinal = motivoLabels[motivoValido]

  if (!motivoFinal) {
    throw new Error("Especifica el motivo de liberación.")
  }

  if (motivoFinal.length > 500) {
    throw new Error("El motivo no puede superar los 500 caracteres.")
  }

  const { error } = await supabase
    .from("personas")
    .update({
      liberada_at: now.toISOString(),
      motivo_liberacion: motivoFinal,
      liberada_por: currentUser.profile.id,
    })
    .eq("id", personaId)

  if (error) {
    console.error("Error liberando persona:", error)
    throw new Error("No se pudo liberar a la persona.")
  }

  revalidarPersona(personaId)
}

function esFechaLogroValida(fecha: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false
  const date = new Date(`${fecha}T12:00:00-05:00`)
  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === fecha
  )
}

export async function marcarLogro(
  personaId: string,
  logroId: number,
  fechaLogro: string
) {
  if (!isValidUUID(personaId)) {
    throw new Error("No se pudo identificar a la persona.")
  }
  if (!Number.isInteger(logroId) || logroId < 1) {
    throw new Error("Selecciona un logro válido.")
  }
  if (!esFechaLogroValida(fechaLogro)) {
    throw new Error("Indica una fecha válida para el logro.")
  }
  if (fechaLogro > fechaClaveBogota(new Date())) {
    throw new Error("La fecha del logro no puede ser futura.")
  }

  const currentUser = await getCurrentUserProfile()
  if (!currentUser) {
    throw new Error("Debes iniciar sesión para registrar logros.")
  }
  const esLider = currentUser.profile.roles.includes("lider_casa_reino")
  if (!esLider || currentUser.profile.roles.includes("admin")) {
    throw new Error("Solo el líder responsable puede marcar o corregir logros.")
  }

  const supabase = await createClient()
  const { data: persona, error: personaError } = await supabase
    .from("personas")
    .select("id, casa_reino_id, etapa_actual")
    .eq("id", personaId)
    .maybeSingle()

  if (personaError) {
    console.error("Error consultando persona para registrar logro:", personaError)
    throw new Error("No se pudo consultar la persona.")
  }
  if (!persona) {
    throw new Error("No se encontró la persona.")
  }
  if (normalizarEtapaAfirmador(persona.etapa_actual) !== 3) {
    throw new Error("Los logros solo se pueden registrar en la Etapa 3.")
  }

  if (!persona.casa_reino_id) {
    throw new Error("La persona aún no tiene una Casa del Reino.")
  }

  const { data: casa, error: casaError } = await supabase
    .from("casas_reino")
    .select("lider_responsable_id")
    .eq("id", persona.casa_reino_id)
    .maybeSingle()

  if (casaError) {
    console.error("Error validando líder de Casa del Reino:", casaError)
    throw new Error("No se pudo validar la Casa del Reino.")
  }
  if (casa?.lider_responsable_id !== currentUser.profile.id) {
    throw new Error("Solo el líder responsable de la Casa del Reino puede marcar logros.")
  }

  const { data: logro, error: logroError } = await supabase
    .from("logros")
    .select("id")
    .eq("id", logroId)
    .maybeSingle()

  if (logroError) {
    console.error("Error verificando logro:", logroError)
    throw new Error("No se pudo verificar el logro.")
  }
  if (!logro) {
    throw new Error("El logro seleccionado no existe.")
  }

  const requisitoId = logroId === 6 ? 5 : logroId === 7 ? 6 : null
  if (requisitoId !== null) {
    const { data: requisito, error: requisitoError } = await supabase
      .from("persona_logros")
      .select("logro_id")
      .eq("persona_id", personaId)
      .eq("logro_id", requisitoId)
      .maybeSingle()

    if (requisitoError) {
      console.error("Error verificando logro requisito:", requisitoError)
      throw new Error("No se pudo verificar el logro requerido.")
    }
    if (!requisito) {
      throw new Error(
        `Para marcar este logro primero se debe registrar el logro ${requisitoId}.`
      )
    }
  }

  const { error: saveError } = await supabase
    .from("persona_logros")
    .upsert(
      {
        persona_id: personaId,
        logro_id: logroId,
        fecha_logro: fechaLogro,
        registrado_por: currentUser.profile.id,
      },
      { onConflict: "persona_id,logro_id" }
    )

  if (saveError) {
    console.error("Error guardando logro de persona:", saveError)
    throw new Error("No se pudo guardar el logro.")
  }

  revalidarPersona(personaId)
}

export async function quitarLogroAction(personaId: string, logroId: number) {
  if (!isValidUUID(personaId) || !Number.isInteger(logroId) || logroId < 1) {
    throw new Error("No se pudo identificar el logro.")
  }

  const currentUser = await getCurrentUserProfile()
  if (!currentUser?.profile.roles.includes("admin")) {
    throw new Error("Solo un administrador puede quitar logros.")
  }

  const supabase = await createClient()
  const { data: removed, error } = await supabase
    .from("persona_logros")
    .delete()
    .eq("persona_id", personaId)
    .eq("logro_id", logroId)
    .select("id")
    .maybeSingle()

  if (error) {
    console.error("Error quitando logro de persona:", error)
    throw new Error("No se pudo quitar el logro.")
  }
  if (!removed) {
    throw new Error("El logro no estaba registrado para esta persona.")
  }

  revalidarPersona(personaId)
}
