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
    .select("id, casa_reino_id, liberada_at")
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
      "id, persona_id, casa_reino_id, lider_id, fecha_limite, plazo_extendido, estado, visitado_at, duracion_minutos, quien_visito, que_se_llevo, que_ocurrio, motivo_no_visita, causa_no_visita, dias_extra_lider_hasta, created_at"
    )
    .in("casa_reino_id", casaIds)
    .eq("estado", "pendiente")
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
          .select("id, nombre_completo, liberada_at")
          .in("id", personaIds)
          .is("liberada_at", null)
      : { data: [], error: null }

  if (personasError) {
    console.error("Error cargando personas con visita pendiente:", personasError)
    throw new Error("No se pudieron cargar las personas de las visitas.")
  }

  const personaNombre = new Map(
    (personas ?? []).map((persona) => [persona.id, persona.nombre_completo])
  )
  const casaNombre = new Map((casas ?? []).map((casa) => [casa.id, casa.nombre]))

  return (visitas ?? [])
    .filter((visita) => personaNombre.has(visita.persona_id))
    .map((visita) => ({
      ...(visita as VisitaCasaReino),
      persona_nombre: personaNombre.get(visita.persona_id) ?? "Persona",
      casa_nombre: casaNombre.get(visita.casa_reino_id) ?? "Casa del Reino",
    }))
}
