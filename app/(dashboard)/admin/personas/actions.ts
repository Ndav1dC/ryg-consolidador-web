"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getCurrentUserProfile } from "@/lib/auth/get-user"

function isValidUUID(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  )
}

export async function asignarPersonaAfirmadorAction(
  personaId: string,
  formData: FormData
) {
  const currentUser = await getCurrentUserProfile()

  if (!currentUser || !currentUser.profile.roles.includes("admin")) {
    throw new Error("Solo un administrador puede asignar personas.")
  }

  if (!isValidUUID(personaId)) {
    throw new Error("No se pudo identificar a la persona.")
  }

  const afirmadorId = String(formData.get("afirmador_id") ?? "").trim()

  if (afirmadorId && !isValidUUID(afirmadorId)) {
    throw new Error("El afirmador seleccionado no es válido.")
  }

  const supabase = await createClient()

  if (afirmadorId) {
    const { data: afirmador, error: afirmadorError } = await supabase
      .from("usuarios")
      .select("id")
      .eq("id", afirmadorId)
      .contains("roles", ["afirmador"])
      .maybeSingle()

    if (afirmadorError) {
      console.error("Error validando afirmador:", afirmadorError)
      throw new Error("No se pudo validar el afirmador seleccionado.")
    }

    if (!afirmador) {
      throw new Error("El usuario seleccionado no tiene el rol de afirmador.")
    }
  }

  const { data: persona, error: personaError } = await supabase
    .from("personas")
    .select("id, nombre_completo, asignado_a_id")
    .eq("id", personaId)
    .maybeSingle()

  if (personaError) {
    console.error("Error consultando persona para asignar:", personaError)
    throw new Error("No se pudo consultar la persona.")
  }

  if (!persona) {
    throw new Error("No se encontró la persona seleccionada.")
  }

  const { error: updateError } = await supabase
    .from("personas")
    .update({ asignado_a_id: afirmadorId || null })
    .eq("id", personaId)

  if (updateError) {
    console.error("Error asignando persona al afirmador:", updateError)
    throw new Error("No se pudo actualizar la asignación.")
  }

  if (afirmadorId && persona.asignado_a_id !== afirmadorId) {
    const { error: notificationError } = await supabase
      .from("notificaciones")
      .insert({
        usuario_id: afirmadorId,
        tipo: "persona_asignada",
        titulo: "Nueva persona asignada",
        mensaje: `Se te asignó a ${persona.nombre_completo}.`,
        href: `/personas/${persona.id}`,
        persona_id: persona.id,
      })

    if (notificationError) {
      console.error("Error creando notificación de asignación:", notificationError)
      throw new Error(
        "La persona quedó asignada, pero no se pudo crear su notificación."
      )
    }
  }

  revalidatePath("/admin/personas")
  revalidatePath("/admin")
  revalidatePath("/personas")
  revalidatePath("/personas/nuevos")
}
