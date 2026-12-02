import "server-only"

import { createClient } from "@/lib/supabase/server"
import { getSupabaseAdminClient } from "@/lib/supabase/admin"
import type { VisitaCasaReino } from "@/types/database"

export type VisitaCasaReinoRealizada = Pick<
  VisitaCasaReino,
  | "id"
  | "persona_id"
  | "casa_reino_id"
  | "fecha_limite"
  | "programada_para"
  | "visitado_at"
  | "duracion_minutos"
  | "quien_visito"
  | "que_se_llevo"
  | "que_ocurrio"
> & {
  persona_nombre: string
}

export async function getVisitasCasaReinoRealizadas(): Promise<
  VisitaCasaReinoRealizada[]
> {
  const supabase = await createClient()
  const { data: visitas, error: visitasError } = await supabase
    .from("visitas_casa_reino")
    .select(
      "id, persona_id, casa_reino_id, fecha_limite, programada_para, visitado_at, duracion_minutos, quien_visito, que_se_llevo, que_ocurrio"
    )
    .eq("estado", "realizada")
    .order("visitado_at", { ascending: false })

  if (visitasError) {
    console.error("Error cargando visitas realizadas de Casa del Reino:", visitasError)
    throw new Error("No se pudieron cargar las visitas realizadas.")
  }

  if (!visitas?.length) return []

  const personaIds = [...new Set(visitas.map((visita) => visita.persona_id))]
  const supabaseAdmin = getSupabaseAdminClient()
  const { data: personas, error: personasError } = await supabaseAdmin
    .from("personas")
    .select("id, nombre_completo")
    .in("id", personaIds)

  if (personasError) {
    console.error("Error consultando personas de visitas realizadas:", personasError)
    throw new Error("No se pudieron cargar los nombres de las personas.")
  }

  const nombrePorPersona = new Map(
    (personas ?? []).map((persona) => [persona.id, persona.nombre_completo])
  )

  return visitas
    .map((visita) => ({
      ...visita,
      persona_nombre: nombrePorPersona.get(visita.persona_id) ?? "Persona",
    }))
    .sort((a, b) => (b.visitado_at ?? "").localeCompare(a.visitado_at ?? ""))
}
