"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getCurrentUserProfile } from "@/lib/auth/get-user"
import { crearVisitaInicialSiCorresponde } from "@/lib/data/casa-reino"

type AssignmentChange = {
  updateAfirmador: boolean
  afirmadorId: string | null
  updateCasa: boolean
  casaReinoId: string | null
}

type PersonaAssignment = {
  id: string
  nombre_completo: string
  asignado_a_id: string | null
  asignado_at: string | null
  casa_reino_id: string | null
}

type CasaReino = {
  id: string
  nombre: string
  lider_responsable_id: string | null
}

function isValidUUID(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  )
}

function revalidatePersonas(personaIds: string[]) {
  revalidatePath("/admin/personas")
  revalidatePath("/admin")
  revalidatePath("/personas")
  revalidatePath("/personas/nuevos")
  revalidatePath("/seguimientos")
  revalidatePath("/dashboard")
  revalidatePath("/casas-reino/visitas")

  for (const id of personaIds) {
    revalidatePath(`/personas/${id}`)
  }
}

async function requireAdmin() {
  const currentUser = await getCurrentUserProfile()

  if (!currentUser || !currentUser.profile.roles.includes("admin")) {
    throw new Error("Solo un administrador puede gestionar asignaciones.")
  }
}

function validateAssignment(change: AssignmentChange) {
  if (
    !change ||
    typeof change.updateAfirmador !== "boolean" ||
    typeof change.updateCasa !== "boolean" ||
    (!change.updateAfirmador && !change.updateCasa)
  ) {
    throw new Error("Selecciona al menos una asignación para actualizar.")
  }

  if (
    change.updateAfirmador &&
    change.afirmadorId !== null &&
    (typeof change.afirmadorId !== "string" ||
      !isValidUUID(change.afirmadorId))
  ) {
    throw new Error("El afirmador seleccionado no es válido.")
  }

  if (
    change.updateCasa &&
    change.casaReinoId !== null &&
    (typeof change.casaReinoId !== "string" ||
      !isValidUUID(change.casaReinoId))
  ) {
    throw new Error("La Casa del Reino seleccionada no es válida.")
  }
}

async function persistirAsignaciones(
  personaIds: string[],
  change: AssignmentChange
) {
  await requireAdmin()
  validateAssignment(change)

  const ids = [...new Set(personaIds)]

  if (
    ids.length === 0 ||
    ids.some((id) => !isValidUUID(id))
  ) {
    throw new Error("No se pudieron identificar las personas seleccionadas.")
  }

  const supabase = await createClient()
  let afirmador: { id: string; nombre: string | null } | null = null
  let casa: CasaReino | null = null

  if (change.updateAfirmador && change.afirmadorId) {
    const { data, error } = await supabase
      .from("usuarios")
      .select("id, nombre")
      .eq("id", change.afirmadorId)
      .contains("roles", ["afirmador"])
      .maybeSingle()

    if (error) {
      console.error("Error validando afirmador:", error)
      throw new Error("No se pudo validar el afirmador seleccionado.")
    }

    if (!data) {
      throw new Error("El usuario seleccionado no tiene el rol de afirmador.")
    }

    afirmador = data
  }

  if (change.updateCasa && change.casaReinoId) {
    const { data, error } = await supabase
      .from("casas_reino")
      .select("id, nombre, lider_responsable_id")
      .eq("id", change.casaReinoId)
      .maybeSingle()

    if (error) {
      console.error("Error validando Casa del Reino:", error)
      throw new Error("No se pudo validar la Casa del Reino seleccionada.")
    }

    if (!data) {
      throw new Error("La Casa del Reino seleccionada no existe.")
    }

    casa = data as CasaReino
  }

  const { data: personas, error: personasError } = await supabase
    .from("personas")
    .select("id, nombre_completo, asignado_a_id, asignado_at, casa_reino_id, afirmada_at")
    .in("id", ids)

  if (personasError) {
    console.error("Error consultando personas para asignación:", personasError)
    throw new Error("No se pudieron consultar las personas seleccionadas.")
  }

  const personasActuales = (personas ?? []) as PersonaAssignment[]

  if (personasActuales.length !== ids.length) {
    throw new Error("Una o más personas seleccionadas ya no están disponibles.")
  }
  if ((personas ?? []).some((persona) => persona.afirmada_at)) {
    throw new Error("Reactiva a la persona antes de modificar su asignación.")
  }

  const now = new Date().toISOString()
  const updates = {
    afirmadorYCasa: [] as string[],
    afirmador: [] as string[],
    casa: [] as string[],
  }
  const afirmadorChanged: PersonaAssignment[] = []
  let casaChangedCount = 0

  for (const persona of personasActuales) {
    const afirmadorCambio =
      change.updateAfirmador &&
      (persona.asignado_a_id !== change.afirmadorId ||
        (Boolean(change.afirmadorId) && !persona.asignado_at))
    const casaCambio =
      change.updateCasa && persona.casa_reino_id !== change.casaReinoId

    if (!afirmadorCambio && !casaCambio) continue

    if (afirmadorCambio && casaCambio) {
      updates.afirmadorYCasa.push(persona.id)
    } else if (afirmadorCambio) {
      updates.afirmador.push(persona.id)
    } else {
      updates.casa.push(persona.id)
    }

    if (
      afirmadorCambio &&
      change.afirmadorId &&
      persona.asignado_a_id !== change.afirmadorId
    ) {
      afirmadorChanged.push(persona)
    }

    if (casaCambio) casaChangedCount += 1
  }

  const updateRows = async (
    rowIds: string[],
    values: Record<string, string | null>
  ) => {
    if (rowIds.length === 0) return

    const { error } = await supabase
      .from("personas")
      .update(values)
      .in("id", rowIds)

    if (error) {
      console.error("Error actualizando asignaciones:", error)
      throw new Error("No se pudieron guardar todas las asignaciones.")
    }
  }

  const valuesFor = (includeAfirmador: boolean, includeCasa: boolean) => {
    const values: Record<string, string | null> = {}

    if (includeAfirmador) {
      values.asignado_a_id = change.afirmadorId
      values.asignado_at = change.afirmadorId ? now : null
    }

    if (includeCasa) {
      values.casa_reino_id = change.casaReinoId
    }

    return values
  }

  await updateRows(
    updates.afirmadorYCasa,
    valuesFor(true, true)
  )
  await updateRows(updates.afirmador, valuesFor(true, false))
  await updateRows(updates.casa, valuesFor(false, true))

  if (change.updateCasa && change.casaReinoId) {
    const personasConCambioDeCasa = [
      ...updates.afirmadorYCasa,
      ...updates.casa,
    ]

    if (personasConCambioDeCasa.length > 0) {
      const { data: llamadasContestadas, error: llamadasError } =
        await supabase
          .from("llamadas_afirmacion")
          .select("persona_id, realizada_at")
          .in("persona_id", personasConCambioDeCasa)
          .eq("contesto", true)
          .order("realizada_at", { ascending: true })

      if (llamadasError) {
        console.error(
          "Error buscando llamadas contestadas al asignar Casa del Reino:",
          llamadasError
        )
        revalidatePersonas(ids)
        throw new Error(
          "Se asignó la Casa del Reino, pero no se pudo verificar si corresponde crear una visita."
        )
      }

      const personasConVisita = new Set<string>()
      for (const llamada of llamadasContestadas ?? []) {
        if (personasConVisita.has(llamada.persona_id)) continue
        personasConVisita.add(llamada.persona_id)
        await crearVisitaInicialSiCorresponde(
          llamada.persona_id,
          change.casaReinoId,
          llamada.realizada_at
        )
      }
    }
  }

  if (afirmador && afirmadorChanged.length > 0) {
    const count = afirmadorChanged.length
    const { error } = await supabase
      .from("notificaciones")
      .insert({
        usuario_id: afirmador.id,
        tipo: "persona_asignada",
        titulo: "Nuevas personas asignadas",
        mensaje: `Te asignaron ${count} ${
          count === 1 ? "persona" : "personas"
        }.`,
        href: "/personas/nuevos",
        persona_id: count === 1 ? afirmadorChanged[0].id : null,
      })

    if (error) {
      console.error("Error creando notificación al afirmador:", error)
      revalidatePersonas(ids)
      throw new Error(
        "Se guardaron las asignaciones, pero no se pudo notificar al afirmador."
      )
    }
  }

  if (casa?.lider_responsable_id && casaChangedCount > 0) {
    const count = casaChangedCount
    const { error } = await supabase
      .from("notificaciones")
      .insert({
        usuario_id: casa.lider_responsable_id,
        tipo: "persona_asignada",
        titulo: "Nuevas personas en tu Casa del Reino",
        mensaje: `${count} ${
          count === 1 ? "persona nueva" : "personas nuevas"
        } en tu Casa del Reino: ${casa.nombre}.`,
        href: "/personas",
        persona_id: null,
      })

    if (error) {
      console.error("Error creando notificación al líder:", error)
      revalidatePersonas(ids)
      throw new Error(
        "Se guardaron las asignaciones, pero no se pudo notificar al líder."
      )
    }
  }

  revalidatePersonas(ids)
}

export async function asignarPersonaAction(
  personaId: string,
  change: AssignmentChange
) {
  await persistirAsignaciones([personaId], change)
}

export async function asignarPersonasEnLoteAction(
  personaIds: string[],
  change: AssignmentChange
) {
  await persistirAsignaciones(personaIds, change)
}

export async function reactivarPersonaAction(personaId: string) {
  await requireAdmin()

  if (!isValidUUID(personaId)) {
    throw new Error("No se pudo identificar a la persona.")
  }

  const supabase = await createClient()
  const { error } = await supabase
    .from("personas")
    .update({
      liberada_at: null,
      motivo_liberacion: null,
      liberada_por: null,
      asignado_a_id: null,
      asignado_at: null,
      casa_reino_id: null,
      etapa_actual: 1,
      estado_consolidacion: "nuevo",
      proximo_paso: "Etapa 1 - Primera llamada",
      ultima_gestion_fecha: null,
    })
    .eq("id", personaId)

  if (error) {
    console.error("Error reactivando persona:", error)
    throw new Error("No se pudo reactivar la persona.")
  }

  revalidatePersonas([personaId])
}

export async function reactivarPersonaAfirmadaAction(personaId: string) {
  await requireAdmin()

  if (!isValidUUID(personaId)) {
    throw new Error("No se pudo identificar a la persona.")
  }

  const supabase = await createClient()
  const { data: persona, error } = await supabase
    .from("personas")
    .update({
      afirmada_at: null,
      afirmada_por: null,
    })
    .eq("id", personaId)
    .not("afirmada_at", "is", null)
    .select("id")
    .maybeSingle()

  if (error) {
    console.error("Error reactivando persona afirmada:", error)
    throw new Error("No se pudo reactivar la persona afirmada.")
  }
  if (!persona) {
    throw new Error("La persona no estaba afirmada.")
  }

  revalidatePersonas([personaId])
}
