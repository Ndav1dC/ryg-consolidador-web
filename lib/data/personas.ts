import "server-only"

import { notFound, redirect } from "next/navigation"
import { asegurarReportesCuidadoPastoral } from "@/lib/data/casa-reino"
import { normalizarEtapaAfirmador } from "@/lib/utils/etapa-afirmador"
import { createClient } from "@/lib/supabase/server"
import {
  getActiveRole,
  getCurrentUserProfile,
} from "@/lib/auth/get-user"

export type PersonaListItem = {
  id: string
  nombre_completo: string
  celular: string | null
  edad: number | null
  barrio: string | null
  fecha_nacimiento: string | null
  como_conocio: string | null
  invitado_por: string | null
  acepto_jesus: boolean | null
  peticion_oracion: string | null
  autorizacion_datos: boolean | null
  estado_consolidacion: string | null
  etapa_actual: number | null
  ultima_gestion_fecha: string | null
  proximo_paso: string | null
  created_at: string
  asignado_a_id: string | null
  asignado_at: string | null
  casa_reino_id: string | null
  liberada_at: string | null
  motivo_liberacion: string | null
  liberada_por: string | null
  numero_invalido: boolean | null
}

export type PersonaDetail = PersonaListItem

export type SeguimientoItem = {
  id: string
  persona_id: string
  afirmador_id: string | null
  fecha: string | null
  tipo: string | null
  resultado: string | null
  observaciones: string | null
  paso: number | null
  casa: string | null
  lider: string | null
  ministerio: string | null
  nivel_discipulado: string | null
  estado: string | null
  fecha_programada: string | null
}

export type PersonaNotaItem = {
  id: string
  persona_id: string
  nota: string
  created_at: string
}

export type LlamadaAfirmacionItem = {
  id: string
  persona_id: string
  afirmador_id: string
  realizada_at: string
  contesto: boolean
  notas: string | null
  created_at: string
}

const PROXIMO_PASO_NIVEL_1 =
  "Etapa 4 - Iniciar discipulado (Nivel 1)"

function isValidUUID(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  )
}

async function getCasasReinoIdsDeLider(
  userId: string
): Promise<string[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("casas_reino")
    .select("id")
    .eq("lider_responsable_id", userId)

  if (error) {
    console.error("Error cargando casas del líder:", error)
    throw new Error("No se pudieron cargar las casas del líder.")
  }

  return (data ?? []).map((casa) => casa.id)
}

const PERSONA_SELECT = `
  id,
  nombre_completo,
  celular,
  edad,
  barrio,
  fecha_nacimiento,
  como_conocio,
  invitado_por,
  acepto_jesus,
  peticion_oracion,
  autorizacion_datos,
  estado_consolidacion,
  etapa_actual,
  ultima_gestion_fecha,
  proximo_paso,
  created_at,
  asignado_a_id,
  asignado_at,
  casa_reino_id,
  liberada_at,
  motivo_liberacion,
  liberada_por,
  numero_invalido
`

function esConsolidada(persona: PersonaListItem) {
  return (
    persona.estado_consolidacion === "consolidado" ||
    Number(persona.etapa_actual) >= 5
  )
}

function debeIniciarNivelUno(persona: PersonaListItem) {
  return (
    persona.proximo_paso?.trim() === PROXIMO_PASO_NIVEL_1 &&
    !esConsolidada(persona)
  )
}

function ordenarConsolidadasAlFinal(
  personas: PersonaListItem[]
): PersonaListItem[] {
  return [...personas].sort((a, b) => {
    const aEsConsolidada = esConsolidada(a)
    const bEsConsolidada = esConsolidada(b)

    if (aEsConsolidada && !bEsConsolidada) return 1
    if (!aEsConsolidada && bEsConsolidada) return -1

    return (
      new Date(b.created_at).getTime() -
      new Date(a.created_at).getTime()
    )
  })
}

export async function getPersonas(
  search?: string
): Promise<PersonaListItem[]> {
  const supabase = await createClient()
  const currentUser = await getCurrentUserProfile()

  if (!currentUser) {
    redirect("/login")
  }

  const userData = currentUser.profile
  const rolActivo = await getActiveRole(userData.roles)

  let query = supabase
    .from("personas")
    .select(PERSONA_SELECT)
    .order("created_at", { ascending: false })

  query = query
    .is("liberada_at", null)
    .not("numero_invalido", "is", true)

  if (rolActivo === "lider_casa_reino") {
    const casasIds = await getCasasReinoIdsDeLider(userData.id)

    if (casasIds.length === 0) return []

    query = query
      .in("casa_reino_id", casasIds)
      .gte("etapa_actual", 4)
  } else if (rolActivo === "afirmador") {
    query = query
      .eq("asignado_a_id", userData.id)
      .lte("etapa_actual", 5)
  } else if (rolActivo === "admin") {
    // El administrador puede consultar todas las personas.
  } else {
    query = query.eq("asignado_a_id", userData.id)
  }

  if (search?.trim()) {
    const value = search.trim()

    query = query.or(
      `nombre_completo.ilike.%${value}%,barrio.ilike.%${value}%,celular.ilike.%${value}%`
    )
  }

  const { data, error } = await query

  if (error) {
    console.error("Error cargando personas por rol:", error)
    throw new Error("No se pudieron cargar las personas.")
  }

  const personasSinNormalizar = (data ?? []) as PersonaListItem[]
  const personas =
    rolActivo === "afirmador"
      ? personasSinNormalizar.map((persona) => ({
          ...persona,
          etapa_actual: normalizarEtapaAfirmador(persona.etapa_actual),
        }))
      : personasSinNormalizar
  const personasVisibles =
    rolActivo === "lider_casa_reino"
      ? personas.filter((persona) => !debeIniciarNivelUno(persona))
      : personas

  await asegurarReportesCuidadoPastoral(personasVisibles, userData.id)

  if (rolActivo === "lider_casa_reino") {
    return ordenarConsolidadasAlFinal(personasVisibles)
  }

  return personasVisibles
}

export type PersonaNueva = PersonaListItem & {
  afirmador_nombre?: string | null
  visita_id?: string | null
  visita_fecha_limite?: string | null
  visita_programada_para?: string | null
}

export async function getPersonasNuevas(): Promise<PersonaNueva[]> {
  const supabase = await createClient()
  const currentUser = await getCurrentUserProfile()

  if (!currentUser) {
    redirect("/login")
  }

  const userData = currentUser.profile
  const rolActivo = await getActiveRole(userData.roles)

  if (rolActivo === "afirmador") {
    const { data, error } = await supabase
      .from("personas")
      .select(PERSONA_SELECT)
      .eq("asignado_a_id", userData.id)
      .is("liberada_at", null)
      .not("numero_invalido", "is", true)
      .eq("estado_consolidacion", "nuevo")
      .order("created_at", { ascending: false })

    if (error) {
      console.error(error)
      throw new Error("No se pudieron cargar las personas nuevas.")
    }

    return (data ?? []) as PersonaListItem[]
  }

  if (rolActivo === "lider_casa_reino") {
    const casasIds = await getCasasReinoIdsDeLider(userData.id)

    if (casasIds.length === 0) return []

    const { data, error } = await supabase
      .from("personas")
      .select(PERSONA_SELECT)
      .in("casa_reino_id", casasIds)
      .is("liberada_at", null)
      .not("numero_invalido", "is", true)
      .order("created_at", { ascending: false })

    if (error) {
      console.error(error)
      throw new Error("No se pudieron cargar las personas nuevas.")
    }

    const personas = (data ?? []) as PersonaListItem[]
    const personaIds = personas.map((persona) => persona.id)
    if (personaIds.length === 0) return []

    const { data: visitas, error: visitasError } = await supabase
      .from("visitas_casa_reino")
      .select("id, persona_id, fecha_limite, programada_para")
      .in("persona_id", personaIds)
      .eq("estado", "pendiente")
      .order("fecha_limite", { ascending: true })

    if (visitasError) {
      console.error("Error cargando visitas de los nuevos:", visitasError)
      throw new Error("No se pudieron cargar las visitas de Casa del Reino.")
    }

    const visitaPorPersona = new Map<
      string,
      { id: string; fecha_limite: string; programada_para: string | null }
    >()
    for (const visita of visitas ?? []) {
      const actual = visitaPorPersona.get(visita.persona_id)
      if (!actual) {
        visitaPorPersona.set(visita.persona_id, {
          id: visita.id,
          fecha_limite: visita.fecha_limite,
          programada_para: visita.programada_para,
        })
      }
    }

    const personasPendientes = personas.filter(
      (persona) => visitaPorPersona.has(persona.id)
    )
    const afirmadorIds = [
      ...new Set(
        personasPendientes
          .map((persona) => persona.asignado_a_id)
          .filter((id): id is string => Boolean(id))
      ),
    ]
    const afirmadorNombrePorId = new Map<string, string>()

    if (afirmadorIds.length > 0) {
      const { data: afirmadores, error: afirmadoresError } = await supabase
        .from("usuarios")
        .select("id, nombre")
        .in("id", afirmadorIds)

      if (afirmadoresError) {
        console.error("Error cargando afirmadores de las personas nuevas:", afirmadoresError)
        throw new Error("No se pudieron cargar los afirmadores asignados.")
      }

      for (const afirmador of afirmadores ?? []) {
        afirmadorNombrePorId.set(
          afirmador.id,
          afirmador.nombre || "Sin nombre"
        )
      }
    }

    return personasPendientes
      .map((persona) => ({
        ...persona,
        afirmador_nombre: persona.asignado_a_id
          ? afirmadorNombrePorId.get(persona.asignado_a_id) ?? "Afirmador"
          : null,
        visita_id: visitaPorPersona.get(persona.id)?.id ?? null,
        visita_fecha_limite:
          visitaPorPersona.get(persona.id)?.fecha_limite ?? null,
        visita_programada_para:
          visitaPorPersona.get(persona.id)?.programada_para ?? null,
      }))
      .sort((a, b) =>
        (a.visita_fecha_limite ?? "").localeCompare(
          b.visita_fecha_limite ?? ""
        )
      )
  }

  if (rolActivo !== "admin") return []

  const { data, error } = await supabase
    .from("personas")
    .select(PERSONA_SELECT)
    .is("asignado_a_id", null)
    .is("liberada_at", null)
    .not("numero_invalido", "is", true)
    .eq("estado_consolidacion", "nuevo")
    .order("created_at", { ascending: false })

  if (error) {
    console.error(error)
    throw new Error("No se pudieron cargar las personas nuevas.")
  }

  return (data ?? []) as PersonaListItem[]
}

export async function getPersonaById(
  id: string
): Promise<PersonaDetail> {
  if (!id || id === "undefined" || !isValidUUID(id)) {
    notFound()
  }

  const currentUser = await getCurrentUserProfile()

  if (!currentUser) {
    redirect("/login")
  }

  const rolActivo = await getActiveRole(currentUser.profile.roles)
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("personas")
    .select(PERSONA_SELECT)
    .eq("id", id)
    .single()

  if (error || !data) {
    notFound()
  }

  if (data.liberada_at && rolActivo !== "admin") {
    notFound()
  }

  return data as PersonaDetail
}

export async function getSeguimientosByPersonaId(
  personaId: string
): Promise<SeguimientoItem[]> {
  if (!personaId || personaId === "undefined" || !isValidUUID(personaId)) {
    return []
  }

  const supabase = await createClient()

  const { data, error } = await supabase
    .from("seguimientos")
    .select(`
      id,
      persona_id,
      afirmador_id,
      fecha,
      tipo,
      resultado,
      observaciones,
      paso,
      casa,
      lider,
      ministerio,
      nivel_discipulado,
      estado,
      fecha_programada
    `)
    .eq("persona_id", personaId)
    .order("fecha", { ascending: false })

  if (error) {
    console.error(error)
    throw new Error("No se pudieron cargar los seguimientos.")
  }

  return (data ?? []) as SeguimientoItem[]
}

export async function getNotasByPersonaId(
  personaId: string
): Promise<PersonaNotaItem[]> {
  if (!personaId || personaId === "undefined" || !isValidUUID(personaId)) {
    return []
  }

  const supabase = await createClient()

  const { data, error } = await supabase
    .from("persona_notas")
    .select(`
      id,
      persona_id,
      nota,
      created_at
    `)
    .eq("persona_id", personaId)
    .order("created_at", { ascending: false })

  if (error) {
    console.error(error)
    throw new Error("No se pudieron cargar las notas.")
  }

  return (data ?? []) as PersonaNotaItem[]
}

export async function getLlamadasAfirmacionByPersonaId(
  personaId: string
): Promise<LlamadaAfirmacionItem[]> {
  if (!personaId || personaId === "undefined" || !isValidUUID(personaId)) {
    return []
  }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from("llamadas_afirmacion")
    .select("id, persona_id, afirmador_id, realizada_at, contesto, notas, created_at")
    .eq("persona_id", personaId)
    .order("realizada_at", { ascending: false })

  if (error) {
    console.error("Error cargando llamadas de afirmación:", error)
    throw new Error("No se pudieron cargar las llamadas.")
  }

  return (data ?? []) as LlamadaAfirmacionItem[]
}

export async function getTodasLasPersonasAdmin(
  filtro: "sin-asignar" | "liberadas" | null = null
): Promise<PersonaListItem[]> {
  const supabase = await createClient()
  const currentUser = await getCurrentUserProfile()

  if (!currentUser) {
    redirect("/login")
  }

  const rolActivo = await getActiveRole(currentUser.profile.roles)

  if (rolActivo !== "admin") {
    redirect("/personas")
  }

  let query = supabase
    .from("personas")
    .select(PERSONA_SELECT)
    .order("created_at", { ascending: false })

  if (filtro === "sin-asignar") {
    query = query
      .or("asignado_a_id.is.null,casa_reino_id.is.null")
      .is("liberada_at", null)
  } else if (filtro === "liberadas") {
    query = query.not("liberada_at", "is", null)
  } else {
    query = query.is("liberada_at", null)
  }

  const { data, error } = await query

  if (error) {
    console.error("Error cargando personas para administrador:", error)
    throw new Error("No se pudieron cargar las personas del administrador.")
  }

  return (data ?? []) as PersonaListItem[]
}