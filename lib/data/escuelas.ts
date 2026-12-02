import { getCurrentUserProfile } from "@/lib/auth/get-user"
import { createClient } from "@/lib/supabase/server"
import { fechaClaveBogota } from "@/lib/utils/agrupar-por-dia"
import { normalizarEtapaAfirmador } from "@/lib/utils/etapa-afirmador"
import type {
  AsistenciaClase,
  EscuelaClase,
} from "@/types/database"

// pendiente de definir
export const FALTAS_REINICIO_MIEMBROS: number | null = null

export type EscuelaFichaData = {
  clases: EscuelaClase[]
  asistencias: AsistenciaClase[]
  faltasRegistradas: number
  puedeFirmar: boolean
  puedeQuitar: boolean
}

export type AsistenciaResumenSemanal = {
  claseId: number
  tituloClase: string
  escuela: "miembros" | "biblica"
  ciclo: number | null
  modulo: number | null
  fechaClase: string
  asistio: boolean
  registradoPor: string | null
  registradoPorNombre: string | null
}

export type VisitaResumenSemanal = {
  fecha: string
  quienVisito: string | null
  registradoPor: string | null
}

export type LogroResumenSemanal = {
  logroId: number
  nombre: string
  fechaLogro: string
  registradoPor: string | null
  registradoPorNombre: string | null
}

export type PersonaResumenSemanal = {
  personaId: string
  nombre: string
  afirmadorId: string
  afirmadorNombre: string
  casaId: string | null
  casaNombre: string | null
  liderId: string | null
  liderNombre: string | null
  asistencias: AsistenciaResumenSemanal[]
  visita: VisitaResumenSemanal | null
  logros: LogroResumenSemanal[]
}

export type ResumenSemanalEscuelas = {
  semanaInicio: string
  semanaFin: string
  personas: PersonaResumenSemanal[]
}

function sumarFecha(fecha: string, dias: number) {
  const date = new Date(`${fecha}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + dias)
  return date.toISOString().slice(0, 10)
}

function normalizarSemana(fecha: string | undefined) {
  const hoy = fechaClaveBogota(new Date())
  const fechaIngresada = fecha ? new Date(`${fecha}T12:00:00Z`) : null
  const fechaValida =
    fecha &&
    /^\d{4}-\d{2}-\d{2}$/.test(fecha) &&
    fechaIngresada &&
    !Number.isNaN(fechaIngresada.getTime()) &&
    fechaIngresada.toISOString().slice(0, 10) === fecha
      ? fecha
      : hoy
  const date = new Date(`${fechaValida}T12:00:00Z`)
  const dia = date.getUTCDay()
  date.setUTCDate(date.getUTCDate() - ((dia + 6) % 7))
  return date.toISOString().slice(0, 10)
}

function lanzarError(contexto: string, error: unknown, mensaje: string): never {
  console.error(contexto, error)
  throw new Error(mensaje)
}

export async function getEscuelaFichaData(
  personaId: string,
  rolActivo: string | null
) {
  const currentUser = await getCurrentUserProfile()
  if (!currentUser) {
    return null
  }

  const roles = currentUser.profile.roles
  const rolAutorizado =
    (rolActivo === "admin" && roles.includes("admin")) ||
    (rolActivo === "lider_casa_reino" &&
      roles.includes("lider_casa_reino")) ||
    (rolActivo === "afirmador" && roles.includes("afirmador"))
  if (!rolAutorizado) {
    return null
  }

  const supabase = await createClient()
  const { data: persona, error: personaError } = await supabase
    .from("personas")
    .select("id, casa_reino_id, etapa_actual, liberada_at, asignado_a_id")
    .eq("id", personaId)
    .maybeSingle()

  if (personaError) {
    lanzarError("Error consultando persona para escuelas:", personaError, "No se pudo consultar la persona.")
  }
  if (
    !persona ||
    persona.liberada_at ||
    !persona.casa_reino_id ||
    normalizarEtapaAfirmador(persona.etapa_actual) !== 3
  ) {
    return null
  }

  const [visitaResult, casaResult] = await Promise.all([
    supabase
      .from("visitas_casa_reino")
      .select("id")
      .eq("persona_id", personaId)
      .eq("estado", "realizada")
      .limit(1)
      .maybeSingle(),
    supabase
      .from("casas_reino")
      .select("lider_responsable_id")
      .eq("id", persona.casa_reino_id)
      .maybeSingle(),
  ])

  if (visitaResult.error) {
    lanzarError("Error verificando visita para escuelas:", visitaResult.error, "No se pudo verificar la visita.")
  }
  if (!visitaResult.data) {
    return null
  }
  if (casaResult.error) {
    lanzarError("Error consultando responsable de la casa:", casaResult.error, "No se pudo verificar la Casa del Reino.")
  }

  const esAdmin = roles.includes("admin")
  const puedeVer =
    (rolActivo === "admin" && esAdmin) ||
    (rolActivo === "afirmador" &&
      roles.includes("afirmador") &&
      persona.asignado_a_id === currentUser.profile.id) ||
    (rolActivo === "lider_casa_reino" &&
      roles.includes("lider_casa_reino") &&
      casaResult.data?.lider_responsable_id === currentUser.profile.id)
  if (!puedeVer) {
    return null
  }

  const [clasesResult, asistenciasResult] = await Promise.all([
    supabase
      .from("escuela_clases")
      .select("id, escuela, ciclo, modulo, orden, titulo")
      .order("orden", { ascending: true }),
    supabase
      .from("asistencia_clases")
      .select("id, persona_id, clase_id, fecha_clase, asistio, nota, registrado_por, created_at")
      .eq("persona_id", personaId),
  ])

  if (clasesResult.error) {
    lanzarError("Error consultando catálogo de escuelas:", clasesResult.error, "No se pudo cargar el catálogo de escuelas.")
  }
  if (asistenciasResult.error) {
    lanzarError("Error consultando asistencia de escuelas:", asistenciasResult.error, "No se pudo cargar la asistencia.")
  }

  const clases = (clasesResult.data ?? []) as EscuelaClase[]
  const clasesMiembrosIds = clases
    .filter((clase) => clase.escuela === "miembros")
    .map((clase) => clase.id)
  let faltasRegistradas = 0

  if (clasesMiembrosIds.length > 0) {
    const { count, error: historialError } = await supabase
      .from("asistencia_clases_historial")
      .select("id", { count: "exact", head: true })
      .eq("persona_id", personaId)
      .eq("asistio", false)
      .in("clase_id", clasesMiembrosIds)

    if (historialError) {
      lanzarError(
        "Error consultando historial de faltas de Escuela de Miembros:",
        historialError,
        "No se pudo cargar el historial de faltas."
      )
    }
    faltasRegistradas = count ?? 0
  }

  return {
    clases,
    asistencias: (asistenciasResult.data ?? []) as AsistenciaClase[],
    faltasRegistradas,
    puedeFirmar:
      rolActivo === "lider_casa_reino" &&
      roles.includes("lider_casa_reino") &&
      !esAdmin &&
      casaResult.data?.lider_responsable_id === currentUser.profile.id,
    puedeQuitar: rolActivo === "admin" && esAdmin,
  } satisfies EscuelaFichaData
}

export async function getResumenSemanalEscuelas(
  semana: string | undefined,
  alcance: "afirmador" | "admin",
  personaId?: string
): Promise<ResumenSemanalEscuelas> {
  const semanaInicio = normalizarSemana(semana)
  const semanaFin = sumarFecha(semanaInicio, 6)
  const siguienteSemana = sumarFecha(semanaInicio, 7)
  const currentUser = await getCurrentUserProfile()

  if (!currentUser) {
    throw new Error("Debes iniciar sesión para consultar el resumen semanal.")
  }
  if (!currentUser.profile.roles.includes(alcance)) {
    throw new Error("No tienes permiso para consultar este resumen semanal.")
  }

  const supabase = await createClient()
  let personasQuery = supabase
    .from("personas")
    .select(
      "id, nombre_completo, asignado_a_id, casa_reino_id, liberada_at, afirmada_at"
    )
    .not("asignado_a_id", "is", null)
    .not("casa_reino_id", "is", null)
    .order("nombre_completo", { ascending: true })

  if (alcance === "afirmador") {
    personasQuery = personasQuery.eq("asignado_a_id", currentUser.profile.id)
  }
  if (personaId) {
    personasQuery = personasQuery.eq("id", personaId)
  } else {
    personasQuery = personasQuery.is("liberada_at", null).is("afirmada_at", null)
  }

  const { data: personas, error: personasError } = await personasQuery
  if (personasError) {
    lanzarError("Error consultando personas para resumen semanal:", personasError, "No se pudieron consultar las personas.")
  }

  const listaPersonas = personas ?? []
  if (listaPersonas.length === 0) {
    return { semanaInicio, semanaFin, personas: [] }
  }

  const personaIds = listaPersonas.map((persona) => persona.id)
  const casaIds = [
    ...new Set(
      listaPersonas
        .map((persona) => persona.casa_reino_id)
        .filter((id): id is string => Boolean(id))
    ),
  ]

  const [casasResult, asistenciasResult, visitasResult, logrosResult] =
    await Promise.all([
      supabase
        .from("casas_reino")
        .select("id, nombre, lider_responsable_id")
        .in("id", casaIds),
      supabase
        .from("asistencia_clases")
        .select("persona_id, clase_id, fecha_clase, asistio, registrado_por")
        .in("persona_id", personaIds)
        .gte("fecha_clase", semanaInicio)
        .lte("fecha_clase", semanaFin)
        .order("fecha_clase", { ascending: true }),
      supabase
        .from("visitas_casa_reino")
        .select("persona_id, visitado_at, lider_id, quien_visito")
        .in("persona_id", personaIds)
        .eq("estado", "realizada")
        .gte("visitado_at", `${semanaInicio}T00:00:00-05:00`)
        .lt("visitado_at", `${siguienteSemana}T00:00:00-05:00`)
        .order("visitado_at", { ascending: false }),
      supabase
        .from("persona_logros")
        .select("persona_id, logro_id, fecha_logro, registrado_por")
        .in("persona_id", personaIds)
        .gte("fecha_logro", semanaInicio)
        .lte("fecha_logro", semanaFin)
        .order("fecha_logro", { ascending: true }),
    ])

  if (casasResult.error) {
    lanzarError("Error consultando casas del resumen semanal:", casasResult.error, "No se pudieron consultar las casas.")
  }
  if (asistenciasResult.error) {
    lanzarError("Error consultando asistencias semanales:", asistenciasResult.error, "No se pudieron consultar las asistencias.")
  }
  if (visitasResult.error) {
    lanzarError("Error consultando visitas semanales:", visitasResult.error, "No se pudieron consultar las visitas.")
  }
  if (logrosResult.error) {
    lanzarError("Error consultando logros semanales:", logrosResult.error, "No se pudieron consultar los logros.")
  }

  const asistencias = asistenciasResult.data ?? []
  const visitas = visitasResult.data ?? []
  const logros = logrosResult.data ?? []
  const claseIds = [...new Set(asistencias.map((asistencia) => asistencia.clase_id))]
  const logroIds = [...new Set(logros.map((logro) => logro.logro_id))]
  const actorIds = [
    ...new Set(
      [
        ...listaPersonas.map((persona) => persona.asignado_a_id),
        ...(casasResult.data ?? []).map((casa) => casa.lider_responsable_id),
        ...asistencias.map((asistencia) => asistencia.registrado_por),
        ...visitas.map((visita) => visita.lider_id),
        ...logros.map((logro) => logro.registrado_por),
      ].filter((id): id is string => Boolean(id))
    ),
  ]

  const [clasesResult, logroNombresResult, usuariosResult] = await Promise.all([
    claseIds.length
      ? supabase
          .from("escuela_clases")
          .select("id, escuela, ciclo, modulo, orden, titulo")
          .in("id", claseIds)
      : Promise.resolve({ data: [], error: null }),
    logroIds.length
      ? supabase.from("logros").select("id, nombre, orden").in("id", logroIds)
      : Promise.resolve({ data: [], error: null }),
    actorIds.length
      ? supabase.from("usuarios").select("id, nombre").in("id", actorIds)
      : Promise.resolve({ data: [], error: null }),
  ])

  if (clasesResult.error) {
    lanzarError("Error consultando nombres de clases:", clasesResult.error, "No se pudieron consultar las clases.")
  }
  if (logroNombresResult.error) {
    lanzarError("Error consultando nombres de logros:", logroNombresResult.error, "No se pudieron consultar los logros.")
  }
  if (usuariosResult.error) {
    lanzarError("Error consultando responsables del resumen semanal:", usuariosResult.error, "No se pudieron consultar los responsables.")
  }

  const nombresUsuarios = new Map(
    (usuariosResult.data ?? []).map((usuario) => [usuario.id, usuario.nombre])
  )
  const clasesPorId = new Map(
    ((clasesResult.data ?? []) as EscuelaClase[]).map((clase) => [
      clase.id,
      clase,
    ])
  )
  const nombresLogros = new Map(
    (logroNombresResult.data ?? []).map((logro) => [logro.id, logro.nombre])
  )
  const casasPorId = new Map(
    (casasResult.data ?? []).map((casa) => [casa.id, casa])
  )
  const asistenciasPorPersona = new Map<string, AsistenciaResumenSemanal[]>()
  for (const asistencia of asistencias) {
    const clase = clasesPorId.get(asistencia.clase_id)
    if (!clase) {
      continue
    }
    const entradas = asistenciasPorPersona.get(asistencia.persona_id) ?? []
    entradas.push({
      claseId: clase.id,
      tituloClase: clase.titulo,
      escuela: clase.escuela,
      ciclo: clase.ciclo,
      modulo: clase.modulo,
      fechaClase: asistencia.fecha_clase,
      asistio: asistencia.asistio,
      registradoPor: asistencia.registrado_por,
      registradoPorNombre: asistencia.registrado_por
        ? nombresUsuarios.get(asistencia.registrado_por) ?? null
        : null,
    })
    asistenciasPorPersona.set(asistencia.persona_id, entradas)
  }

  const visitaPorPersona = new Map<string, VisitaResumenSemanal>()
  for (const visita of visitas) {
    if (!visita.visitado_at || visitaPorPersona.has(visita.persona_id)) {
      continue
    }
    visitaPorPersona.set(visita.persona_id, {
      fecha: fechaClaveBogota(visita.visitado_at),
      quienVisito: visita.quien_visito,
      registradoPor: nombresUsuarios.get(visita.lider_id) ?? null,
    })
  }

  const logrosPorPersona = new Map<string, LogroResumenSemanal[]>()
  for (const logro of logros) {
    const nombre = nombresLogros.get(logro.logro_id)
    if (!nombre) {
      continue
    }
    const entradas = logrosPorPersona.get(logro.persona_id) ?? []
    entradas.push({
      logroId: logro.logro_id,
      nombre,
      fechaLogro: logro.fecha_logro,
      registradoPor: logro.registrado_por,
      registradoPorNombre: logro.registrado_por
        ? nombresUsuarios.get(logro.registrado_por) ?? null
        : null,
    })
    logrosPorPersona.set(logro.persona_id, entradas)
  }

  return {
    semanaInicio,
    semanaFin,
    personas: listaPersonas.map((persona) => {
      const casa = persona.casa_reino_id
        ? casasPorId.get(persona.casa_reino_id)
        : null
      return {
        personaId: persona.id,
        nombre: persona.nombre_completo,
        afirmadorId: persona.asignado_a_id ?? "",
        afirmadorNombre: persona.asignado_a_id
          ? nombresUsuarios.get(persona.asignado_a_id) ?? "Afirmador"
          : "Sin asignar",
        casaId: casa?.id ?? null,
        casaNombre: casa?.nombre ?? null,
        liderId: casa?.lider_responsable_id ?? null,
        liderNombre: casa?.lider_responsable_id
          ? nombresUsuarios.get(casa.lider_responsable_id) ?? "Líder"
          : null,
        asistencias: asistenciasPorPersona.get(persona.id) ?? [],
        visita: visitaPorPersona.get(persona.id) ?? null,
        logros: logrosPorPersona.get(persona.id) ?? [],
      }
    }),
  }
}
