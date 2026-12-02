import "server-only"

import { getSupabaseAdminClient } from "@/lib/supabase/admin"
import { diasCalendarioBogota, fechaClaveBogota } from "@/lib/utils/agrupar-por-dia"

const TITULOS_AVISOS_VISITA = [
  "Nueva visita por agendar",
  "Visita por vencer",
  "Visita vencida",
  "Visita vencida (líder)",
]

type Recordatorio =
  | "faltan_2_dias"
  | "dia_anterior"
  | "ultimo_dia"
  | "vencida"

export async function limpiarAvisosVisitaPersona(
  personaId: string,
  incluirCasosEspeciales = false
) {
  const supabase = getSupabaseAdminClient()
  const { error } = await supabase
    .from("notificaciones")
    .update({ leida_at: new Date().toISOString() })
    .eq("persona_id", personaId)
    .eq("tipo", "actividad_casa")
    .in("titulo", TITULOS_AVISOS_VISITA)
    .is("leida_at", null)

  if (error) {
    console.error("Error limpiando avisos de visitas:", error)
    throw new Error("No se pudieron limpiar los avisos de visitas.")
  }

  if (!incluirCasosEspeciales) return

  const { error: casoError } = await supabase
    .from("notificaciones")
    .update({ leida_at: new Date().toISOString() })
    .eq("persona_id", personaId)
    .eq("tipo", "caso_especial_cuidado_pastoral")
    .is("leida_at", null)

  if (casoError) {
    console.error("Error limpiando avisos de caso especial:", casoError)
    throw new Error("No se pudieron limpiar los avisos de caso especial.")
  }
}

export async function limpiarRecordatoriosVisita(visitId: string) {
  const supabase = getSupabaseAdminClient()
  const { error } = await supabase
    .from("notificaciones")
    .update({ leida_at: new Date().toISOString() })
    .eq("tipo", "actividad_casa")
    .like("href", `%visita=${visitId}%`)
    .in("titulo", ["Visita por vencer", "Visita vencida"])
    .is("leida_at", null)

  if (error) {
    console.error("Error limpiando recordatorios de visita:", error)
    throw new Error("No se pudieron limpiar los recordatorios de la visita.")
  }
}

async function insertarRecordatorio(
  usuarioId: string,
  visitaId: string,
  personaId: string,
  personaNombre: string,
  fechaLimite: string,
  recordatorio: Recordatorio
) {
  const supabase = getSupabaseAdminClient()
  const vencida = recordatorio === "vencida"
  const titulo = vencida ? "Visita vencida" : "Visita por vencer"
  const mensaje = vencida
    ? `Visita vencida: ${personaNombre}, plazo hasta ${fechaLimite}.`
    : `Visita por vencer: ${personaNombre}, plazo hasta ${fechaLimite}.`
  const href =
    `/casas-reino/visitas?visita=${visitaId}` +
    `&limite=${fechaLimite}&recordatorio=${recordatorio}`

  const { error } = await supabase.from("notificaciones").insert({
    usuario_id: usuarioId,
    tipo: "actividad_casa",
    titulo,
    mensaje,
    href,
    persona_id: personaId,
  })

  if (error?.code === "23505") return
  if (error) {
    console.error("Error creando recordatorio de visita:", error)
    throw new Error("No se pudo crear el recordatorio de visita.")
  }
}

export async function procesarRecordatoriosVisitas() {
  const supabase = getSupabaseAdminClient()
  const [visitasResult, administradoresResult] = await Promise.all([
    supabase
      .from("visitas_casa_reino")
      .select(
        "id, persona_id, casa_reino_id, estado, fecha_limite, causa_no_visita, dias_extra_lider_hasta"
      )
      .in("estado", ["pendiente", "no_realizada"]),
    supabase.from("usuarios").select("id, rol, roles"),
  ])

  if (visitasResult.error) {
    console.error("Error cargando visitas para recordatorios:", visitasResult.error)
    throw new Error("No se pudieron cargar las visitas para recordatorios.")
  }
  if (administradoresResult.error) {
    console.error("Error cargando administradores para recordatorios:", administradoresResult.error)
    throw new Error("No se pudieron cargar los administradores.")
  }

  const visitas = visitasResult.data ?? []
  if (visitas.length === 0) return { procesadas: 0, notificadas: 0 }

  const personaIds = [...new Set(visitas.map((visita) => visita.persona_id))]
  const casaIds = [...new Set(visitas.map((visita) => visita.casa_reino_id))]
  const [personasResult, casasResult] = await Promise.all([
    supabase
      .from("personas")
      .select("id, nombre_completo, liberada_at, afirmada_at")
      .in("id", personaIds),
    supabase
      .from("casas_reino")
      .select("id, lider_responsable_id")
      .in("id", casaIds),
  ])

  if (personasResult.error) {
    console.error("Error cargando personas para recordatorios:", personasResult.error)
    throw new Error("No se pudieron cargar las personas de las visitas.")
  }
  if (casasResult.error) {
    console.error("Error cargando Casas del Reino para recordatorios:", casasResult.error)
    throw new Error("No se pudieron cargar las Casas del Reino.")
  }

  const personas = new Map(
    (personasResult.data ?? []).map((persona) => [persona.id, persona])
  )
  const casas = new Map(
    (casasResult.data ?? []).map((casa) => [casa.id, casa])
  )
  const administradores = (administradoresResult.data ?? []).filter(
    (usuario) =>
      usuario.rol === "admin" || usuario.roles?.includes("admin") === true
  )
  const hoy = fechaClaveBogota(new Date())
  let notificadas = 0

  for (const visita of visitas) {
    const persona = personas.get(visita.persona_id)
    const casa = casas.get(visita.casa_reino_id)
    if (!persona || persona.liberada_at || persona.afirmada_at) continue

    const esPlazoLider =
      visita.estado === "no_realizada" && visita.causa_no_visita === "lider"
    if (
      visita.estado === "no_realizada" &&
      (!esPlazoLider || !visita.dias_extra_lider_hasta)
    ) {
      continue
    }

    const fechaLimite = esPlazoLider
      ? visita.dias_extra_lider_hasta
      : visita.fecha_limite
    if (!fechaLimite) continue

    const diasRestantes = diasCalendarioBogota(hoy, fechaLimite)
    let recordatorio: Recordatorio | null = null
    if (diasRestantes < 0) {
      recordatorio = "vencida"
    } else if (esPlazoLider && diasRestantes === 1) {
      recordatorio = "dia_anterior"
    } else if (diasRestantes === 0) {
      recordatorio = "ultimo_dia"
    } else if (!esPlazoLider && diasRestantes === 2) {
      recordatorio = "faltan_2_dias"
    } else if (!esPlazoLider && diasRestantes === 1) {
      recordatorio = "ultimo_dia"
    }

    if (!recordatorio) continue

    const destinatarios = new Set<string>()
    if (casa?.lider_responsable_id) {
      destinatarios.add(casa.lider_responsable_id)
    }
    if (recordatorio === "vencida") {
      for (const administrador of administradores) {
        destinatarios.add(administrador.id)
      }
    }

    for (const usuarioId of destinatarios) {
      await insertarRecordatorio(
        usuarioId,
        visita.id,
        persona.id,
        persona.nombre_completo,
        fechaLimite,
        recordatorio
      )
      notificadas += 1
    }
  }

  return { procesadas: visitas.length, notificadas }
}
