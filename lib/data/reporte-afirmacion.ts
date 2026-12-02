import "server-only"

import { redirect } from "next/navigation"

import { getCurrentUserProfile } from "@/lib/auth/get-user"
import { createClient } from "@/lib/supabase/server"
import { normalizarEtapaAfirmador } from "@/lib/utils/etapa-afirmador"
import {
  limitesMesBogota,
  obtenerFechaBogota,
} from "@/lib/utils/fechas-bogota"

const TAMANO_PAGINA = 1000
const TAMANO_LOTE_IDS = 500
const NOMBRES_MESES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
]

type ClienteSupabase = Awaited<ReturnType<typeof createClient>>

type PersonaContexto = {
  id: string
  asignado_a_id: string | null
  casa_reino_id: string | null
  etapa_actual: number | null
}

type PersonaRegistrada = PersonaContexto & {
  created_at: string
}

type PersonaLiberada = PersonaContexto & {
  liberada_at: string
}

type PersonaAfirmada = PersonaContexto & {
  afirmada_at: string
}

type AsistenciaCulto = {
  persona_id: string | null
  fecha: string
  resultado: string | null
}

type EventosPeriodo = {
  registradas: PersonaRegistrada[]
  llegaron: AsistenciaCulto[]
  liberadas: PersonaLiberada[]
  afirmadas: PersonaAfirmada[]
}

export type MetricasAfirmacion = {
  registradas: number
  llegaron: number
  liberadas: number
  afirmadas: number
  enProceso: number
}

export type MesAfirmacion = MetricasAfirmacion & {
  numero: number
  nombre: string
}

export type SemanaAfirmacion = {
  inicio: string
  fin: string
  etiqueta: string
  registradas: number
  llegaron: number
  liberadas: number
  afirmadas: number
}

export type FilaDesgloseAfirmacion = {
  id: string
  nombre: string
  registradas: number
  llegaron: number
  liberadas: number
  afirmadas: number
}

export type EtapaAfirmacion = {
  etapa: 1 | 2 | 3
  cantidad: number
}

export type ReporteAnualAfirmacion = {
  modo: "anual"
  anio: number
  meses: MesAfirmacion[]
  totalAnual: MetricasAfirmacion
  resumenActual: MetricasAfirmacion
}

export type ReporteMensualAfirmacion = {
  modo: "mensual"
  anio: number
  mes: number
  nombreMes: string
  resumen: MetricasAfirmacion
  variacion: MetricasAfirmacion
  semanas: SemanaAfirmacion[]
  porAfirmador: FilaDesgloseAfirmacion[]
  porCasa: FilaDesgloseAfirmacion[]
  etapas: EtapaAfirmacion[]
}

export type ReporteAfirmacion =
  | ReporteAnualAfirmacion
  | ReporteMensualAfirmacion

type RangoMes = {
  inicio: string
  fin: string
}

type ConteosEventos = Pick<
  MetricasAfirmacion,
  "registradas" | "llegaron" | "liberadas" | "afirmadas"
>

type UsuarioReporte = {
  id: string
  nombre: string | null
  rol: string
  roles: string[] | null
}

type CasaReporte = {
  id: string
  nombre: string
}

type SemanaTrabajo = SemanaAfirmacion & {
  idsEventos: {
    registradas: Set<string>
    llegaron: Set<string>
    liberadas: Set<string>
    afirmadas: Set<string>
  }
}

function crearMetricas(): MetricasAfirmacion {
  return {
    registradas: 0,
    llegaron: 0,
    liberadas: 0,
    afirmadas: 0,
    enProceso: 0,
  }
}

function crearConteosEventos(): ConteosEventos {
  return {
    registradas: 0,
    llegaron: 0,
    liberadas: 0,
    afirmadas: 0,
  }
}

function fechaActualBogota() {
  return obtenerFechaBogota(new Date())
}

function obtenerRangoMes(anio: number, mes: number): RangoMes {
  const fechaSegura = new Date(Date.UTC(anio, mes - 1, 15, 17))
  return limitesMesBogota(fechaSegura)
}

function obtenerAnioActualBogota() {
  return fechaActualBogota().anio
}

function validarResultadoAfirmativo(resultado: string | null) {
  const valor = resultado?.trim().toLocaleLowerCase("es-CO")
  return valor === "sí" || valor === "si"
}

function obtenerMesDeFecha(fecha: string | null | undefined) {
  if (!fecha) return null
  const soloFecha = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha)
  if (soloFecha) return Number(soloFecha[2])

  const valor = new Date(fecha)
  if (Number.isNaN(valor.getTime())) return null
  return obtenerFechaBogota(valor).mes
}

function obtenerFechaClave(fecha: Date) {
  const partes = obtenerFechaBogota(fecha)
  return `${partes.anio}-${String(partes.mes).padStart(2, "0")}-${String(
    partes.dia
  ).padStart(2, "0")}`
}

async function cargarPaginas<T>(
  cargarPagina: (desde: number, hasta: number) => Promise<T[]>
): Promise<T[]> {
  const registros: T[] = []

  for (let desde = 0; ; desde += TAMANO_PAGINA) {
    const pagina = await cargarPagina(
      desde,
      desde + TAMANO_PAGINA - 1
    )
    registros.push(...pagina)
    if (pagina.length < TAMANO_PAGINA) break
  }

  return registros
}

async function cargarEventosPeriodo(
  supabase: ClienteSupabase,
  inicio: string,
  fin: string
): Promise<EventosPeriodo> {
  const [registradas, llegaronSinFiltrar, liberadas, afirmadas] =
    await Promise.all([
      cargarPaginas<PersonaRegistrada>(async (desde, hasta) => {
        const { data, error } = await supabase
          .from("personas")
          .select("id, created_at, asignado_a_id, casa_reino_id, etapa_actual")
          .gte("created_at", inicio)
          .lt("created_at", fin)
          .order("created_at", { ascending: true })
          .order("id", { ascending: true })
          .range(desde, hasta)

        if (error) {
          console.error("Error cargando altas para el reporte de afirmación:", error)
          throw new Error("No se pudieron cargar las personas registradas.")
        }

        return (data ?? []) as PersonaRegistrada[]
      }),
      cargarPaginas<AsistenciaCulto>(async (desde, hasta) => {
        const { data, error } = await supabase
          .from("seguimientos")
          .select("persona_id, fecha, resultado")
          .eq("tipo", "culto")
          .gte("fecha", inicio)
          .lt("fecha", fin)
          .order("fecha", { ascending: true })
          .range(desde, hasta)

        if (error) {
          console.error("Error cargando asistencias al culto para el reporte:", error)
          throw new Error("No se pudieron cargar las asistencias al culto.")
        }

        return (data ?? []) as AsistenciaCulto[]
      }),
      cargarPaginas<PersonaLiberada>(async (desde, hasta) => {
        const { data, error } = await supabase
          .from("personas")
          .select("id, liberada_at, asignado_a_id, casa_reino_id, etapa_actual")
          .gte("liberada_at", inicio)
          .lt("liberada_at", fin)
          .order("liberada_at", { ascending: true })
          .order("id", { ascending: true })
          .range(desde, hasta)

        if (error) {
          console.error("Error cargando liberaciones para el reporte de afirmación:", error)
          throw new Error("No se pudieron cargar las liberaciones.")
        }

        return (data ?? []) as PersonaLiberada[]
      }),
      cargarPaginas<PersonaAfirmada>(async (desde, hasta) => {
        const { data, error } = await supabase
          .from("personas")
          .select("id, afirmada_at, asignado_a_id, casa_reino_id, etapa_actual")
          .gte("afirmada_at", inicio)
          .lt("afirmada_at", fin)
          .order("afirmada_at", { ascending: true })
          .order("id", { ascending: true })
          .range(desde, hasta)

        if (error) {
          console.error("Error cargando afirmaciones para el reporte:", error)
          throw new Error("No se pudieron cargar las afirmaciones.")
        }

        return (data ?? []) as PersonaAfirmada[]
      }),
    ])

  return {
    registradas,
    llegaron: llegaronSinFiltrar.filter((evento) =>
      validarResultadoAfirmativo(evento.resultado)
    ),
    liberadas,
    afirmadas,
  }
}

async function contarEnProcesoAlCierre(
  supabase: ClienteSupabase,
  finExclusivo: string
) {
  const { count, error } = await supabase
    .from("personas")
    .select("id", { count: "exact", head: true })
    .lt("created_at", finExclusivo)
    .or(`liberada_at.is.null,liberada_at.gte.${finExclusivo}`)
    .or(`afirmada_at.is.null,afirmada_at.gte.${finExclusivo}`)

  if (error) {
    console.error("Error contando personas en proceso al cierre:", error)
    throw new Error("No se pudo calcular el cierre de personas en proceso.")
  }

  return count ?? 0
}

async function contarEnProcesoActual(supabase: ClienteSupabase) {
  const { count, error } = await supabase
    .from("personas")
    .select("id", { count: "exact", head: true })
    .is("liberada_at", null)
    .is("afirmada_at", null)

  if (error) {
    console.error("Error contando personas en proceso actualmente:", error)
    throw new Error("No se pudo calcular el proceso actual.")
  }

  return count ?? 0
}

function contarLlegadasUnicas(eventos: AsistenciaCulto[]) {
  const personas = new Set(
    eventos
      .filter(
        (evento): evento is AsistenciaCulto & { persona_id: string } =>
          Boolean(evento.persona_id)
      )
      .map((evento) => evento.persona_id)
  )
  return personas.size
}

function resumirEventos(eventos: EventosPeriodo): ConteosEventos {
  return {
    registradas: eventos.registradas.length,
    llegaron: contarLlegadasUnicas(eventos.llegaron),
    liberadas: eventos.liberadas.length,
    afirmadas: eventos.afirmadas.length,
  }
}

function agruparMesesAnuales(
  anio: number,
  eventos: EventosPeriodo,
  cierres: number[]
): MesAfirmacion[] {
  const meses = NOMBRES_MESES.map((nombre, indice) => ({
    ...crearMetricas(),
    numero: indice + 1,
    nombre,
  }))

  for (const persona of eventos.registradas) {
    const mes = obtenerMesDeFecha(persona.created_at)
    if (mes) meses[mes - 1].registradas += 1
  }

  const llegadasPorMes = new Map<number, Set<string>>()
  for (const llegada of eventos.llegaron) {
    if (!llegada.persona_id) continue
    const mes = obtenerMesDeFecha(llegada.fecha)
    if (!mes) continue
    const personas = llegadasPorMes.get(mes) ?? new Set<string>()
    personas.add(llegada.persona_id)
    llegadasPorMes.set(mes, personas)
  }
  for (const [mes, personas] of llegadasPorMes) {
    meses[mes - 1].llegaron = personas.size
  }

  for (const persona of eventos.liberadas) {
    const mes = obtenerMesDeFecha(persona.liberada_at)
    if (mes) meses[mes - 1].liberadas += 1
  }

  for (const persona of eventos.afirmadas) {
    const mes = obtenerMesDeFecha(persona.afirmada_at)
    if (mes) meses[mes - 1].afirmadas += 1
  }

  return meses.map((mes, indice) => ({
    ...mes,
    enProceso: cierres[indice] ?? 0,
  }))
}

function sumarMetricas(meses: MesAfirmacion[]): ConteosEventos {
  return meses.reduce(
    (total, mes) => ({
      registradas: total.registradas + mes.registradas,
      llegaron: total.llegaron + mes.llegaron,
      liberadas: total.liberadas + mes.liberadas,
      afirmadas: total.afirmadas + mes.afirmadas,
    }),
    crearConteosEventos()
  )
}

async function cargarPersonasPorIds(
  supabase: ClienteSupabase,
  ids: string[]
): Promise<PersonaContexto[]> {
  const unicos = [...new Set(ids)]
  const lotes: string[][] = []

  for (let indice = 0; indice < unicos.length; indice += TAMANO_LOTE_IDS) {
    lotes.push(unicos.slice(indice, indice + TAMANO_LOTE_IDS))
  }

  const resultados = await Promise.all(
    lotes.map(async (lote) => {
      const { data, error } = await supabase
        .from("personas")
        .select("id, asignado_a_id, casa_reino_id, etapa_actual")
        .in("id", lote)

      if (error) {
        console.error("Error cargando personas para desglose de afirmación:", error)
        throw new Error("No se pudieron cargar los datos de asignación.")
      }

      return (data ?? []) as PersonaContexto[]
    })
  )

  return resultados.flat()
}

function crearFilaDesglose(id: string, nombre: string): FilaDesgloseAfirmacion {
  return {
    id,
    nombre,
    registradas: 0,
    llegaron: 0,
    liberadas: 0,
    afirmadas: 0,
  }
}

function incrementar(
  fila: FilaDesgloseAfirmacion,
  metrica: keyof ConteosEventos
) {
  fila[metrica] += 1
}

function generarSemanas(anio: number, mes: number): SemanaTrabajo[] {
  const primerDiaMes = new Date(Date.UTC(anio, mes - 1, 1))
  const ultimoDiaMes = new Date(Date.UTC(anio, mes, 0))
  const desplazamientoLunes = (primerDiaMes.getUTCDay() + 6) % 7
  const primerLunes = new Date(primerDiaMes)
  primerLunes.setUTCDate(primerLunes.getUTCDate() - desplazamientoLunes)
  const semanas: SemanaTrabajo[] = []
  const mesAbreviado = NOMBRES_MESES[mes - 1].slice(0, 3).toLowerCase()

  for (
    let inicioSemana = new Date(primerLunes);
    inicioSemana <= ultimoDiaMes;
    inicioSemana.setUTCDate(inicioSemana.getUTCDate() + 7)
  ) {
    const finSemana = new Date(inicioSemana)
    finSemana.setUTCDate(finSemana.getUTCDate() + 6)
    const inicioVisible = new Date(
      Math.max(inicioSemana.getTime(), primerDiaMes.getTime())
    )
    const finVisible = new Date(
      Math.min(finSemana.getTime(), ultimoDiaMes.getTime())
    )
    const inicioDia = inicioVisible.getUTCDate()
    const finDia = finVisible.getUTCDate()
    semanas.push({
      inicio: `${anio}-${String(mes).padStart(2, "0")}-${String(
        inicioDia
      ).padStart(2, "0")}`,
      fin: `${anio}-${String(mes).padStart(2, "0")}-${String(
        finDia
      ).padStart(2, "0")}`,
      etiqueta: `${inicioDia}–${finDia} ${mesAbreviado}`,
      registradas: 0,
      llegaron: 0,
      liberadas: 0,
      afirmadas: 0,
      idsEventos: {
        registradas: new Set<string>(),
        llegaron: new Set<string>(),
        liberadas: new Set<string>(),
        afirmadas: new Set<string>(),
      },
    })
  }

  return semanas
}

function asignarEventoASemana(
  semanas: SemanaTrabajo[],
  fecha: string,
  personaId: string,
  metrica: keyof ConteosEventos
) {
  const fechaEvento = new Date(fecha)
  if (Number.isNaN(fechaEvento.getTime())) return
  const claveFecha = /^\d{4}-\d{2}-\d{2}$/.test(fecha)
    ? fecha
    : obtenerFechaClave(fechaEvento)
  const semana = semanas.find(
    (item) => item.inicio <= claveFecha && claveFecha <= item.fin
  )
  if (!semana || semana.idsEventos[metrica].has(personaId)) return

  semana.idsEventos[metrica].add(personaId)
  semana[metrica] += 1
}

function crearSemanasReporte(
  anio: number,
  mes: number,
  eventos: EventosPeriodo
): SemanaAfirmacion[] {
  const semanas = generarSemanas(anio, mes)

  for (const persona of eventos.registradas) {
    asignarEventoASemana(
      semanas,
      persona.created_at,
      persona.id,
      "registradas"
    )
  }

  for (const llegada of eventos.llegaron) {
    if (!llegada.persona_id) continue
    asignarEventoASemana(
      semanas,
      llegada.fecha,
      llegada.persona_id,
      "llegaron"
    )
  }

  for (const persona of eventos.liberadas) {
    asignarEventoASemana(
      semanas,
      persona.liberada_at,
      persona.id,
      "liberadas"
    )
  }

  for (const persona of eventos.afirmadas) {
    asignarEventoASemana(
      semanas,
      persona.afirmada_at,
      persona.id,
      "afirmadas"
    )
  }

  return semanas.map((semana) => ({
    inicio: semana.inicio,
    fin: semana.fin,
    etiqueta: semana.etiqueta,
    registradas: semana.registradas,
    llegaron: semana.llegaron,
    liberadas: semana.liberadas,
    afirmadas: semana.afirmadas,
  }))
}

async function crearDesglosesMensuales(
  supabase: ClienteSupabase,
  eventos: EventosPeriodo
) {
  const idsLlegadas = eventos.llegaron
    .map((evento) => evento.persona_id)
    .filter((id): id is string => Boolean(id))
  const personasLlegadas = await cargarPersonasPorIds(
    supabase,
    idsLlegadas
  )
  const contextoPorId = new Map<string, PersonaContexto>()

  for (const persona of [
    ...eventos.registradas,
    ...eventos.liberadas,
    ...eventos.afirmadas,
    ...personasLlegadas,
  ]) {
    contextoPorId.set(persona.id, persona)
  }

  const [usuariosResult, casasResult] = await Promise.all([
    supabase.from("usuarios").select("id, nombre, rol, roles"),
    supabase.from("casas_reino").select("id, nombre"),
  ])

  if (usuariosResult.error) {
    console.error("Error cargando afirmadores para desglose:", usuariosResult.error)
    throw new Error("No se pudieron cargar los afirmadores.")
  }
  if (casasResult.error) {
    console.error("Error cargando Casas del Reino para desglose:", casasResult.error)
    throw new Error("No se pudieron cargar las Casas del Reino.")
  }

  const usuarios = (usuariosResult.data ?? []) as UsuarioReporte[]
  const casas = (casasResult.data ?? []) as CasaReporte[]
  const usuariosPorId = new Map(usuarios.map((usuario) => [usuario.id, usuario]))
  const afirmadores = usuarios.filter(
    (usuario) =>
      usuario.rol === "afirmador" ||
      usuario.rol === "consolidador" ||
      Boolean(usuario.roles?.includes("consolidador")) ||
      Boolean(usuario.roles?.includes("afirmador"))
  )

  const filasAfirmador = new Map<string, FilaDesgloseAfirmacion>()
  for (const afirmador of afirmadores) {
    filasAfirmador.set(
      afirmador.id,
      crearFilaDesglose(
        afirmador.id,
        afirmador.nombre ?? "Afirmador sin nombre"
      )
    )
  }

  const sinAsignarId = "__sin_asignar__"
  const sinAsignar = crearFilaDesglose(sinAsignarId, "Sin asignar")
  const filasCasa = new Map<string, FilaDesgloseAfirmacion>()

  for (const casa of casas) {
    filasCasa.set(casa.id, crearFilaDesglose(casa.id, casa.nombre))
  }

  function agregar(
    personaId: string,
    metrica: keyof ConteosEventos
  ) {
    const persona = contextoPorId.get(personaId)
    const afirmadorId = persona?.asignado_a_id
    const filaAfirmador = afirmadorId
      ? filasAfirmador.get(afirmadorId) ??
        crearFilaDesglose(
          afirmadorId,
          usuariosPorId.get(afirmadorId)?.nombre ??
            "Afirmador no disponible"
        )
      : sinAsignar

    if (afirmadorId && !filasAfirmador.has(afirmadorId)) {
      filasAfirmador.set(afirmadorId, filaAfirmador)
    }

    incrementar(filaAfirmador, metrica)

    const casaId = persona?.casa_reino_id
    if (!casaId) return

    const filaCasa =
      filasCasa.get(casaId) ??
      crearFilaDesglose(casaId, "Casa del Reino no disponible")
    if (!filasCasa.has(casaId)) filasCasa.set(casaId, filaCasa)
    incrementar(filaCasa, metrica)
  }

  for (const persona of eventos.registradas) {
    agregar(persona.id, "registradas")
  }
  const llegadasPorPersona = new Map<string, AsistenciaCulto>()
  for (const llegada of eventos.llegaron) {
    if (llegada.persona_id && !llegadasPorPersona.has(llegada.persona_id)) {
      llegadasPorPersona.set(llegada.persona_id, llegada)
    }
  }
  for (const personaId of llegadasPorPersona.keys()) {
    agregar(personaId, "llegaron")
  }
  for (const persona of eventos.liberadas) {
    agregar(persona.id, "liberadas")
  }
  for (const persona of eventos.afirmadas) {
    agregar(persona.id, "afirmadas")
  }

  const porAfirmador = [...filasAfirmador.values()]
    .filter((fila) => fila.id !== sinAsignarId)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es-CO"))
    .concat(sinAsignar)
  const porCasa = [...filasCasa.values()].sort((a, b) =>
    a.nombre.localeCompare(b.nombre, "es-CO")
  )

  return { porAfirmador, porCasa }
}

function diferenciaMetricas(
  actual: MetricasAfirmacion,
  anterior: MetricasAfirmacion
): MetricasAfirmacion {
  return {
    registradas: actual.registradas - anterior.registradas,
    llegaron: actual.llegaron - anterior.llegaron,
    liberadas: actual.liberadas - anterior.liberadas,
    afirmadas: actual.afirmadas - anterior.afirmadas,
    enProceso: actual.enProceso - anterior.enProceso,
  }
}

async function verificarAdministrador() {
  const currentUser = await getCurrentUserProfile()

  if (!currentUser) redirect("/login")

  const roles = currentUser.profile?.roles ?? []
  const rolPrincipal = currentUser.profile?.rol ?? ""
  if (rolPrincipal !== "admin" && !roles.includes("admin")) {
    redirect("/dashboard")
  }
}

export async function getReporteAfirmacion(
  modo: "anual" | "mensual",
  anio: number,
  mes?: number
): Promise<ReporteAfirmacion> {
  const anioActual = obtenerAnioActualBogota()
  if (!Number.isInteger(anio) || anio < 2000 || anio > anioActual) {
    throw new Error("El año solicitado no es válido.")
  }
  if (
    modo === "mensual" &&
    (!Number.isInteger(mes) || !mes || mes < 1 || mes > 12)
  ) {
    throw new Error("El mes solicitado no es válido.")
  }

  await verificarAdministrador()
  const supabase = await createClient()

  if (modo === "anual") {
    const rangoInicio = obtenerRangoMes(anio, 1)
    const rangoFin = obtenerRangoMes(anio, 12)
    const [eventos, cierres, enProcesoActual] = await Promise.all([
      cargarEventosPeriodo(supabase, rangoInicio.inicio, rangoFin.fin),
      Promise.all(
        NOMBRES_MESES.map(async (_nombre, indice) => {
          const rango = obtenerRangoMes(anio, indice + 1)
          return contarEnProcesoAlCierre(supabase, rango.fin)
        })
      ),
      contarEnProcesoActual(supabase),
    ])

    const meses = agruparMesesAnuales(anio, eventos, cierres)
    const sumas = sumarMetricas(meses)
    sumas.llegaron = contarLlegadasUnicas(eventos.llegaron)
    let ultimoMesConDatos: MesAfirmacion | null = null
    for (const mesReporte of meses) {
      if (
        mesReporte.registradas > 0 ||
        mesReporte.llegaron > 0 ||
        mesReporte.liberadas > 0 ||
        mesReporte.afirmadas > 0
      ) {
        ultimoMesConDatos = mesReporte
      }
    }

    return {
      modo,
      anio,
      meses,
      totalAnual: {
        ...sumas,
        enProceso: ultimoMesConDatos?.enProceso ?? 0,
      },
      resumenActual: {
        ...sumas,
        enProceso: enProcesoActual,
      },
    }
  }

  const mesActual = mes as number
  const rango = obtenerRangoMes(anio, mesActual)
  const anioAnterior = mesActual === 1 ? anio - 1 : anio
  const mesAnterior = mesActual === 1 ? 12 : mesActual - 1
  const rangoAnterior = obtenerRangoMes(anioAnterior, mesAnterior)
  const [eventos, eventosAnteriores, enProceso, enProcesoAnterior] =
    await Promise.all([
      cargarEventosPeriodo(supabase, rango.inicio, rango.fin),
      cargarEventosPeriodo(
        supabase,
        rangoAnterior.inicio,
        rangoAnterior.fin
      ),
      contarEnProcesoAlCierre(supabase, rango.fin),
      contarEnProcesoAlCierre(supabase, rangoAnterior.fin),
    ])

  const resumenActual = {
    ...resumirEventos(eventos),
    enProceso,
  }
  const resumenAnterior = {
    ...resumirEventos(eventosAnteriores),
    enProceso: enProcesoAnterior,
  }
  const { porAfirmador, porCasa } = await crearDesglosesMensuales(
    supabase,
    eventos
  )
  const etapas = [1, 2, 3].map((etapa) => ({
    etapa: etapa as 1 | 2 | 3,
    cantidad: eventos.registradas.filter(
      (persona) => normalizarEtapaAfirmador(persona.etapa_actual) === etapa
    ).length,
  }))

  return {
    modo,
    anio,
    mes: mesActual,
    nombreMes: NOMBRES_MESES[mesActual - 1],
    resumen: resumenActual,
    variacion: diferenciaMetricas(resumenActual, resumenAnterior),
    semanas: crearSemanasReporte(anio, mesActual, eventos),
    porAfirmador,
    porCasa,
    etapas,
  }
}
