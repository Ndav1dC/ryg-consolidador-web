import Link from "next/link"

import {
  getReporteAfirmacion,
  type FilaDesgloseAfirmacion,
  type MetricasAfirmacion,
} from "@/lib/data/reporte-afirmacion"
import { obtenerFechaBogota } from "@/lib/utils/fechas-bogota"
import { ReportesAfirmacionCharts } from "@/components/dashboard/reportes-anuales-charts"

type ParametroBusqueda = string | string[] | undefined

type Props = {
  searchParams: Promise<{
    modo?: ParametroBusqueda
    anio?: ParametroBusqueda
    mes?: ParametroBusqueda
  }>
}

const MESES = [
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

const METRICAS: {
  clave: keyof MetricasAfirmacion
  etiqueta: string
}[] = [
  { clave: "registradas", etiqueta: "Registradas" },
  { clave: "llegaron", etiqueta: "Llegaron" },
  { clave: "liberadas", etiqueta: "Liberadas" },
  { clave: "afirmadas", etiqueta: "Afirmadas" },
  { clave: "enProceso", etiqueta: "En proceso" },
]

function primerParametro(valor: ParametroBusqueda) {
  return Array.isArray(valor) ? valor[0] : valor
}

function numero(valor: ParametroBusqueda) {
  const texto = primerParametro(valor)
  return texto ? Number(texto) : Number.NaN
}

function formatearNumero(valor: number) {
  return valor.toLocaleString("es-CO")
}

function formatearVariacion(valor: number) {
  if (valor > 0) return `+${formatearNumero(valor)}`
  return formatearNumero(valor)
}

function urlReporte(modo: "anual" | "mensual", anio: number, mes: number) {
  const parametros = new URLSearchParams({
    modo,
    anio: String(anio),
  })
  if (modo === "mensual") parametros.set("mes", String(mes))
  return `/admin/reportes?${parametros.toString()}`
}

function TarjetasMetricas({
  metricas,
  variacion,
  contextoProceso,
}: {
  metricas: MetricasAfirmacion
  variacion?: MetricasAfirmacion
  contextoProceso: string
}) {
  return (
    <section
      aria-label="Resumen de métricas"
      className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5"
    >
      {METRICAS.map((metrica) => {
        const cambio = variacion?.[metrica.clave]
        const esPositivo = (cambio ?? 0) > 0
        const esNegativo = (cambio ?? 0) < 0
        const proceso = metrica.clave === "enProceso"

        return (
          <article
            key={metrica.clave}
            className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm"
          >
            <p className="text-sm font-medium text-stone-600">
              {proceso ? contextoProceso : metrica.etiqueta}
            </p>
            <p className="mt-2 text-3xl font-bold tabular-nums text-stone-900">
              {formatearNumero(metricas[metrica.clave])}
            </p>
            {cambio !== undefined ? (
              <p
                className={`mt-2 text-xs font-semibold ${
                  esPositivo
                    ? "text-emerald-700"
                    : esNegativo
                      ? "text-rose-700"
                      : "text-stone-500"
                }`}
              >
                Variación vs. mes anterior: {formatearVariacion(cambio)}
              </p>
            ) : null}
          </article>
        )
      })}
    </section>
  )
}

function TablaDesglose({
  titulo,
  filas,
  vacio,
}: {
  titulo: string
  filas: FilaDesgloseAfirmacion[]
  vacio: string
}) {
  return (
    <section className="min-w-0 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6">
      <h2 className="text-lg font-semibold text-stone-900">{titulo}</h2>
      {filas.length === 0 ? (
        <p className="mt-4 rounded-xl bg-stone-50 p-4 text-sm text-stone-600">
          {vacio}
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-stone-600">
              <tr>
                <th scope="col" className="px-3 py-3 font-semibold">
                  {titulo === "Por Casa del Reino" ? "Casa del Reino" : "Afirmador"}
                </th>
                {["Registradas", "Llegaron", "Liberadas", "Afirmadas"].map(
                  (columna) => (
                    <th
                      key={columna}
                      scope="col"
                      className="px-3 py-3 text-right font-semibold"
                    >
                      {columna}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filas.map((fila) => (
                <tr key={fila.id}>
                  <td className="px-3 py-3 font-medium text-stone-800">
                    {fila.nombre}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {formatearNumero(fila.registradas)}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {formatearNumero(fila.llegaron)}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {formatearNumero(fila.liberadas)}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {formatearNumero(fila.afirmadas)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export default async function AdminReportesPage({ searchParams }: Props) {
  const params = await searchParams
  const actual = obtenerFechaBogota(new Date())
  const modo: "anual" | "mensual" =
    primerParametro(params.modo) === "anual" ? "anual" : "mensual"
  const anioSolicitado = numero(params.anio)
  const anio =
    Number.isInteger(anioSolicitado) &&
    anioSolicitado >= 2000 &&
    anioSolicitado <= actual.anio
      ? anioSolicitado
      : actual.anio
  const mesSolicitado = numero(params.mes)
  const mes =
    Number.isInteger(mesSolicitado) &&
    mesSolicitado >= 1 &&
    mesSolicitado <= 12
      ? mesSolicitado
      : actual.mes

  const reporte = await getReporteAfirmacion(modo, anio, mes)
  const opcionesAnio = [
    ...new Set([
      anio,
      ...Array.from(
        { length: Math.max(1, actual.anio - 2019) },
        (_, indice) => actual.anio - indice
      ),
    ]),
  ].sort((a, b) => b - a)
  const urlPdf =
    modo === "anual"
      ? `/admin/reportes/pdf?modo=anual&anio=${anio}`
      : `/admin/reportes/pdf?modo=mensual&anio=${anio}&mes=${mes}`

  return (
    <main className="min-h-screen min-w-0 bg-stone-50 px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-col gap-5 border-b border-stone-200 pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <Link
              href="/admin"
              className="text-sm font-semibold text-amber-700 hover:underline"
            >
              Volver al resumen
            </Link>
            <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-amber-700">
              Administración / Reportes
            </p>
            <h1 className="mt-2 text-2xl font-bold text-stone-900 sm:text-3xl">
              Reporte de afirmación
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-600">
              Cifras agregadas del recorrido de afirmación, con fechas en
              horario de Colombia.
            </p>
          </div>
          <a
            href={urlPdf}
            className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-900 hover:bg-amber-100"
          >
            Descargar reporte PDF
          </a>
        </header>

        <nav
          aria-label="Modo del reporte"
          className="inline-flex rounded-xl border border-stone-200 bg-white p-1 shadow-sm"
        >
          <Link
            href={urlReporte("anual", anio, mes)}
            aria-current={modo === "anual" ? "page" : undefined}
            className={`rounded-lg px-5 py-2 text-sm font-semibold ${
              modo === "anual"
                ? "bg-amber-700 text-white"
                : "text-stone-600 hover:bg-stone-100"
            }`}
          >
            Anual
          </Link>
          <Link
            href={urlReporte("mensual", anio, mes)}
            aria-current={modo === "mensual" ? "page" : undefined}
            className={`rounded-lg px-5 py-2 text-sm font-semibold ${
              modo === "mensual"
                ? "bg-amber-700 text-white"
                : "text-stone-600 hover:bg-stone-100"
            }`}
          >
            Mensual
          </Link>
        </nav>

        <form
          action="/admin/reportes"
          method="get"
          className="flex flex-wrap items-end gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm"
        >
          <input type="hidden" name="modo" value={modo} />
          <label className="grid gap-1 text-xs font-semibold text-stone-600">
            Año
            <select
              name="anio"
              defaultValue={String(anio)}
              className="rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900"
            >
              {opcionesAnio.map((opcion) => (
                <option key={opcion} value={opcion}>
                  {opcion}
                </option>
              ))}
            </select>
          </label>
          {modo === "mensual" ? (
            <label className="grid gap-1 text-xs font-semibold text-stone-600">
              Mes
              <select
                name="mes"
                defaultValue={String(mes)}
                className="rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900"
              >
                {MESES.map((nombre, indice) => (
                  <option key={nombre} value={indice + 1}>
                    {nombre}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <button
            type="submit"
            className="rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-stone-700"
          >
            Ver período
          </button>
        </form>

        {reporte.modo === "anual" ? (
          <>
            <TarjetasMetricas
              metricas={reporte.resumenActual}
              contextoProceso="En proceso actual"
              variacion={undefined}
            />
            <ReportesAfirmacionCharts
              modo="anual"
              meses={reporte.meses}
            />
            <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold text-stone-900">
                    Resumen mensual de {anio}
                  </h2>
                  <p className="mt-1 text-sm text-stone-500">
                    El proceso anual muestra el cierre del último mes con
                    actividad; no se suma entre meses. El total anual de
                    llegadas cuenta personas únicas en todo el año.
                  </p>
                </div>
              </div>
              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="border-b border-stone-200 bg-stone-50 text-stone-600">
                    <tr>
                      {[
                        "Mes",
                        "Registradas",
                        "Llegaron",
                        "Liberadas",
                        "Afirmadas",
                        "En proceso (cierre)",
                      ].map((columna) => (
                        <th
                          key={columna}
                          scope="col"
                          className={`px-3 py-3 font-semibold ${
                            columna === "Mes" ? "" : "text-right"
                          }`}
                        >
                          {columna}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {reporte.meses.map((mesReporte) => (
                      <tr key={mesReporte.numero}>
                        <td className="px-3 py-3 font-medium text-stone-800">
                          {mesReporte.nombre}
                        </td>
                        {[
                          mesReporte.registradas,
                          mesReporte.llegaron,
                          mesReporte.liberadas,
                          mesReporte.afirmadas,
                          mesReporte.enProceso,
                        ].map((cantidad, indice) => (
                          <td
                            key={`${mesReporte.numero}-${indice}`}
                            className="px-3 py-3 text-right tabular-nums text-stone-700"
                          >
                            {formatearNumero(cantidad)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t border-stone-200 bg-stone-50 font-semibold text-stone-900">
                    <tr>
                      <td className="px-3 py-3">TOTAL ANUAL</td>
                      {[
                        reporte.totalAnual.registradas,
                        reporte.totalAnual.llegaron,
                        reporte.totalAnual.liberadas,
                        reporte.totalAnual.afirmadas,
                        reporte.totalAnual.enProceso,
                      ].map((cantidad, indice) => (
                        <td
                          key={`total-${indice}`}
                          className="px-3 py-3 text-right tabular-nums"
                        >
                          {formatearNumero(cantidad)}
                        </td>
                      ))}
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>
          </>
        ) : (
          <>
            <h2 className="text-xl font-bold text-stone-900">
              {reporte.nombreMes} de {reporte.anio}
            </h2>
            <TarjetasMetricas
              metricas={reporte.resumen}
              variacion={reporte.variacion}
              contextoProceso="En proceso al cierre"
            />
            <ReportesAfirmacionCharts
              modo="mensual"
              semanas={reporte.semanas}
            />
            <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6">
              <h2 className="text-lg font-semibold text-stone-900">
                Avance de procesos
              </h2>
              <p className="mt-1 text-sm text-stone-500">
                Personas registradas en el mes, agrupadas por su etapa actual.
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {reporte.etapas.map((etapa) => (
                  <article
                    key={etapa.etapa}
                    className="rounded-xl bg-amber-50 p-4"
                  >
                    <p className="text-sm font-semibold text-amber-900">
                      Etapa {etapa.etapa}
                    </p>
                    <p className="mt-1 text-2xl font-bold tabular-nums text-stone-900">
                      {formatearNumero(etapa.cantidad)}
                    </p>
                  </article>
                ))}
              </div>
            </section>
            <TablaDesglose
              titulo="Por afirmador"
              filas={reporte.porAfirmador}
              vacio="No hay movimientos por afirmador en este mes."
            />
            <TablaDesglose
              titulo="Por Casa del Reino"
              filas={reporte.porCasa}
              vacio="No hay movimientos de personas asignadas a casas en este mes."
            />
          </>
        )}

        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950 sm:p-5">
          <h2 className="font-semibold">Cómo leer este informe</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>
              Registradas: personas cuyo registro ocurrió en el período.
            </li>
            <li>
              Llegaron: personas únicas con un seguimiento de tipo culto y
              resultado afirmativo («Sí») en el período.
            </li>
            <li>
              Liberadas y Afirmadas: personas cuya fecha correspondiente cayó
              dentro del período.
            </li>
            <li>
              En proceso: registradas hasta el cierre que a esa fecha no
              estaban liberadas ni afirmadas. La tabla anual usa el último mes
              con actividad; la tarjeta anual muestra el estado actual.
            </li>
            <li>
              En el desglose por equipo y casa se usa la asignación actual de
              cada persona.
            </li>
            <li>
              Si una persona fue reactivada, su liberada_at actual puede ser
              null; el sistema no conserva aquí la fecha histórica de esa
              liberación.
            </li>
            <li>Este informe contiene solo cifras agregadas.</li>
          </ul>
        </section>
      </div>
    </main>
  )
}
