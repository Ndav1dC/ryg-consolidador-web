"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { limpiarAvisosVisitaPersona } from "@/lib/data/visitas-recordatorios"
import { createClient } from "@/lib/supabase/server"
import {
  getActiveRole,
  getCurrentUserProfile,
} from "@/lib/auth/get-user"

const MOTIVOS_LIBERACION = [
  "no_volvio_servicio_sin_contacto_amigo",
  "numero_invalido",
  "rechazo",
  "otro",
] as const

async function verificarAfirmador() {
  const supabase = await createClient()
  const currentUser = await getCurrentUserProfile()

  if (!currentUser) {
    throw new Error("No se pudo identificar al usuario autenticado.")
  }

  const rolActivo = await getActiveRole(currentUser.profile.roles)
  if (
    rolActivo !== "afirmador" ||
    !currentUser.profile.roles.includes("afirmador")
  ) {
    throw new Error(
      "Solo un afirmador con el rol activo puede gestionar números inválidos."
    )
  }

  return { supabase, userId: currentUser.profile.id }
}

async function verificarAdministrador() {
  const currentUser = await getCurrentUserProfile()

  if (!currentUser || !currentUser.profile.roles.includes("admin")) {
    throw new Error("Solo un administrador puede eliminar personas.")
  }

  return createClient()
}

function revalidarPaginas(personaId?: string) {
  revalidatePath("/personas")
  revalidatePath("/personas/nuevos")
  revalidatePath("/personas/numeros-invalidos")
  revalidatePath("/seguimientos")
  revalidatePath("/dashboard")
  revalidatePath("/admin")
  revalidatePath("/admin/personas")

  if (personaId) {
    revalidatePath(`/personas/${personaId}`)
  }
}

export async function corregirYReactivarNumeroAction(formData: FormData) {
  const { supabase, userId } = await verificarAfirmador()

  const personaId = String(formData.get("persona_id") ?? "").trim()
  const celularIngresado = String(formData.get("celular") ?? "").trim()

  if (!personaId) {
    throw new Error("No se pudo identificar a la persona.")
  }

  if (!celularIngresado) {
    throw new Error("Debes escribir un número de celular.")
  }

  const celular = celularIngresado.replace(/\D/g, "")

  if (celular.length !== 10) {
    throw new Error("El celular debe tener exactamente 10 dígitos.")
  }

  const { data: persona, error: personaError } = await supabase
    .from("personas")
    .select(
      "id, nombre_completo, asignado_a_id, numero_invalido, liberada_at, afirmada_at"
    )
    .eq("id", personaId)
    .single()

  if (personaError || !persona) {
    console.error("Error consultando persona para reactivar:", personaError)
    throw new Error("No se encontró la persona que deseas reactivar.")
  }
  if (
    persona.asignado_a_id !== userId ||
    !persona.numero_invalido ||
    persona.liberada_at ||
    persona.afirmada_at
  ) {
    throw new Error("Solo puedes corregir números inválidos de personas asignadas a ti.")
  }

  const { data: personaActualizada, error: actualizarError } = await supabase
    .from("personas")
    .update({
      celular,
      numero_invalido: false,
      etapa_actual: 2,
      asignado_at: new Date().toISOString(),
      estado_consolidacion: "activo",
      proximo_paso: "Etapa 2 - Llamadas de afirmación",
      ultima_gestion_fecha: null,
    })
    .eq("id", personaId)
    .eq("asignado_a_id", userId)
    .eq("numero_invalido", true)
    .is("liberada_at", null)
    .is("afirmada_at", null)
    .select("id")
    .maybeSingle()

  if (actualizarError) {
    console.error("Error reactivando número:", actualizarError)
    throw new Error(
      `No se pudo corregir el número: ${actualizarError.message}`
    )
  }
  if (!personaActualizada) {
    throw new Error("No se pudo reactivar la persona; verifica que siga asignada a ti.")
  }

  revalidarPaginas(personaId)
  redirect(`/personas/${personaId}`)
}

export async function liberarNumeroInvalidoAction(formData: FormData) {
  const { supabase, userId } = await verificarAfirmador()
  const personaId = String(formData.get("persona_id") ?? "").trim()
  const motivo = String(formData.get("motivo") ?? "").trim()
  const detalle = String(formData.get("detalle") ?? "").trim()

  if (!personaId) {
    throw new Error("No se pudo identificar a la persona.")
  }
  const motivoValido = MOTIVOS_LIBERACION.find(
    (opcion) => opcion === motivo
  )
  if (!motivoValido) {
    throw new Error("Selecciona un motivo válido para liberar a la persona.")
  }
  if (motivoValido === "otro" && !detalle) {
    throw new Error("Escribe el motivo de liberación.")
  }

  const etiquetas: Record<(typeof MOTIVOS_LIBERACION)[number], string> = {
    no_volvio_servicio_sin_contacto_amigo:
      "No volvió al servicio y no se contactó a un amigo",
    numero_invalido: "Número inválido",
    rechazo: "Rechazó continuar",
    otro: detalle,
  }
  const motivoFinal = etiquetas[motivoValido]

  if (motivoFinal.length > 500) {
    throw new Error("El motivo no puede superar los 500 caracteres.")
  }

  const { data: personaLiberada, error } = await supabase
    .from("personas")
    .update({
      liberada_at: new Date().toISOString(),
      motivo_liberacion: motivoFinal,
      liberada_por: userId,
    })
    .eq("id", personaId)
    .eq("asignado_a_id", userId)
    .eq("numero_invalido", true)
    .is("liberada_at", null)
    .select("id")
    .maybeSingle()

  if (error) {
    console.error("Error liberando persona con número inválido:", error)
    throw new Error("No se pudo liberar a la persona.")
  }
  if (!personaLiberada) {
    throw new Error("La persona ya no está asignada a ti o no es un número inválido.")
  }

  await limpiarAvisosVisitaPersona(personaId, true)
  revalidarPaginas(personaId)
  redirect("/personas/numeros-invalidos")
}

export async function eliminarPersonaAction(formData: FormData) {
  const supabase = await verificarAdministrador()

  const personaId = String(formData.get("persona_id") ?? "").trim()

  if (!personaId) {
    throw new Error("No se pudo identificar a la persona.")
  }

  const { data: persona, error: personaError } = await supabase
    .from("personas")
    .select("id, nombre_completo, afirmada_at")
    .eq("id", personaId)
    .maybeSingle()

  if (personaError) {
    console.error("Error consultando persona para eliminar:", personaError)
    throw new Error(
      `No se pudo consultar la persona: ${personaError.message}`
    )
  }

  if (!persona) {
    revalidarPaginas()
    redirect("/admin/personas")
  }
  if (persona.afirmada_at) {
    throw new Error("Reactiva a la persona antes de eliminarla.")
  }

  const { error: notificacionesError } = await supabase
    .from("notificaciones")
    .delete()
    .eq("persona_id", personaId)

  if (notificacionesError) {
    console.error("Error eliminando notificaciones:", notificacionesError)
    throw new Error(
      `No se pudieron eliminar las notificaciones: ${notificacionesError.message}`
    )
  }

  const { error: notasError } = await supabase
    .from("persona_notas")
    .delete()
    .eq("persona_id", personaId)

  if (notasError) {
    console.error("Error eliminando notas:", notasError)
    throw new Error(
      `No se pudieron eliminar las notas: ${notasError.message}`
    )
  }

  const { error: seguimientosError } = await supabase
    .from("seguimientos")
    .delete()
    .eq("persona_id", personaId)

  if (seguimientosError) {
    console.error("Error eliminando seguimientos:", seguimientosError)
    throw new Error(
      `No se pudieron eliminar los seguimientos: ${seguimientosError.message}`
    )
  }

  const { error: discipuladoError } = await supabase
    .from("discipulado")
    .delete()
    .eq("persona_id", personaId)

  if (discipuladoError) {
    console.error("Error eliminando discipulado:", discipuladoError)
    throw new Error(
      `No se pudo eliminar el registro histórico: ${discipuladoError.message}`
    )
  }

  const { data: personaEliminada, error: eliminarPersonaError } = await supabase
    .from("personas")
    .delete()
    .eq("id", personaId)
    .select("id")
    .maybeSingle()

  if (eliminarPersonaError) {
    console.error("Error eliminando persona:", eliminarPersonaError)
    throw new Error(
      `No se pudo eliminar a ${persona.nombre_completo}: ${eliminarPersonaError.message}`
    )
  }

  if (!personaEliminada) {
    throw new Error(
      "No se eliminó la persona. Revisa las políticas RLS de DELETE en la tabla personas."
    )
  }

  revalidarPaginas()
  redirect("/admin/personas")
}