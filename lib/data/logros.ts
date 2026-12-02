import "server-only"

import { createClient } from "@/lib/supabase/server"
import type { Logro, PersonaLogro } from "@/types/database"

export type LogroDePersona = Logro & {
  fecha_logro: string | null
}

export async function getLogrosDePersona(
  personaId: string
): Promise<LogroDePersona[]> {
  const supabase = await createClient()
  const [{ data: logros, error: logrosError }, { data: registros, error: registrosError }] =
    await Promise.all([
      supabase.from("logros").select("id, nombre, orden").order("orden"),
      supabase
        .from("persona_logros")
        .select("id, persona_id, logro_id, fecha_logro, registrado_por, nota, created_at")
        .eq("persona_id", personaId),
    ])

  if (logrosError) {
    console.error("Error cargando logros:", logrosError)
    throw new Error("No se pudieron cargar los logros.")
  }
  if (registrosError) {
    console.error("Error cargando logros de la persona:", registrosError)
    throw new Error("No se pudieron cargar los logros de la persona.")
  }

  const registrosPorLogro = new Map(
    ((registros ?? []) as PersonaLogro[]).map((registro) => [
      registro.logro_id,
      registro.fecha_logro,
    ])
  )

  return ((logros ?? []) as Logro[]).map((logro) => ({
    ...logro,
    fecha_logro: registrosPorLogro.get(logro.id) ?? null,
  }))
}
