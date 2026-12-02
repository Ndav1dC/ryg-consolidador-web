import { getCurrentUserProfile } from "@/lib/auth/get-user"
import { getSupabaseAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"

export type VisitaEtapaAfirmador = {
  id: string
  estado: "pendiente" | "realizada" | "no_realizada"
  fecha_limite: string
  visitado_at: string | null
}

export type ContextoEtapaAfirmador = {
  afirmadorNombre: string | null
  casaNombre: string | null
  liderNombre: string | null
  visita: VisitaEtapaAfirmador | null
}

export async function getContextoEtapaAfirmador(
  personaId: string
): Promise<ContextoEtapaAfirmador> {
  const currentUser = await getCurrentUserProfile()
  if (!currentUser) {
    throw new Error("Debes iniciar sesión para consultar esta persona.")
  }

  const supabase = await createClient()
  const admin = getSupabaseAdminClient()
  const { data: persona, error: personaError } = await supabase
    .from("personas")
    .select("id, asignado_a_id, casa_reino_id")
    .eq("id", personaId)
    .maybeSingle()

  if (personaError) {
    console.error("Error consultando asignaciones de la persona:", personaError)
    throw new Error("No se pudieron consultar las asignaciones.")
  }
  if (!persona) {
    throw new Error("No se encontró la persona.")
  }

  const casaResult = persona.casa_reino_id
    ? await admin
        .from("casas_reino")
        .select("id, nombre, lider_responsable_id")
        .eq("id", persona.casa_reino_id)
        .maybeSingle()
    : null

  if (casaResult?.error) {
    console.error("Error consultando la Casa del Reino:", casaResult.error)
    throw new Error("No se pudo consultar la Casa del Reino.")
  }

  const roles = currentUser.profile.roles
  const esAdmin = roles.includes("admin")
  const esAfirmadorAsignado =
    roles.includes("afirmador") &&
    persona.asignado_a_id === currentUser.profile.id
  const esLiderResponsable =
    roles.includes("lider_casa_reino") &&
    casaResult?.data?.lider_responsable_id === currentUser.profile.id

  if (!esAdmin && !esAfirmadorAsignado && !esLiderResponsable) {
    throw new Error("No tienes permiso para consultar esta persona.")
  }

  const afirmadorResult = persona.asignado_a_id
    ? await supabase
        .from("usuarios")
        .select("nombre")
        .eq("id", persona.asignado_a_id)
        .maybeSingle()
    : null

  if (afirmadorResult?.error) {
    console.error("Error consultando al afirmador asignado:", afirmadorResult.error)
    throw new Error("No se pudo consultar al afirmador asignado.")
  }

  const liderResult = casaResult?.data?.lider_responsable_id
    ? await supabase
        .from("usuarios")
        .select("nombre")
        .eq("id", casaResult.data.lider_responsable_id)
        .maybeSingle()
    : null

  if (liderResult?.error) {
    console.error("Error consultando al líder responsable:", liderResult.error)
    throw new Error("No se pudo consultar al líder responsable.")
  }

  const { data: visita, error: visitaError } = await admin
    .from("visitas_casa_reino")
    .select("id, estado, fecha_limite, visitado_at")
    .eq("persona_id", personaId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle()

  if (visitaError) {
    console.error("Error consultando la visita de Casa del Reino:", visitaError)
    throw new Error("No se pudo consultar la visita de Casa del Reino.")
  }

  return {
    afirmadorNombre: afirmadorResult?.data?.nombre ?? null,
    casaNombre: casaResult?.data?.nombre ?? null,
    liderNombre: liderResult?.data?.nombre ?? null,
    visita,
  }
}
