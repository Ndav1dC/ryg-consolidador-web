"use client"

import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import type {
  MesAfirmacion,
  SemanaAfirmacion,
} from "@/lib/data/reporte-afirmacion"

type Props =
  | {
      modo: "anual"
      meses: MesAfirmacion[]
      semanas?: never
    }
  | {
      modo: "mensual"
      semanas: SemanaAfirmacion[]
      meses?: never
    }

const COLORES = {
  registradas: "#b45309",
  llegaron: "#2563eb",
  liberadas: "#0f766e",
  afirmadas: "#7c3aed",
  enProceso: "#be123c",
}

export function ReportesAfirmacionCharts(props: Props) {
  if (props.modo === "anual") {
    const datos = props.meses.map((mes) => ({
      ...mes,
      abreviatura: mes.nombre.slice(0, 3),
    }))
    const hayActividad = props.meses.some(
      (mes) =>
        mes.registradas > 0 ||
        mes.llegaron > 0 ||
        mes.liberadas > 0 ||
        mes.afirmadas > 0 ||
        mes.enProceso > 0
    )

    return (
      <section className="min-w-0 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6">
        <h2 className="text-lg font-semibold text-stone-900">
          Evolución anual de afirmación
        </h2>
        <p className="mt-1 text-sm leading-5 text-stone-500">
          Movimientos por mes y personas en proceso al cierre de cada mes.
        </p>
        {hayActividad ? (
          <div
            className="mt-4 h-80 w-full"
            role="img"
            aria-label="Gráfico anual de personas registradas, llegadas, liberaciones, afirmaciones y en proceso"
          >
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={datos}
                margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#e7e5e4"
                />
                <XAxis
                  dataKey="abreviatura"
                  tick={{ fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip />
                <Legend />
                <Bar
                  dataKey="registradas"
                  name="Registradas"
                  fill={COLORES.registradas}
                  radius={[3, 3, 0, 0]}
                />
                <Bar
                  dataKey="llegaron"
                  name="Llegaron"
                  fill={COLORES.llegaron}
                  radius={[3, 3, 0, 0]}
                />
                <Bar
                  dataKey="liberadas"
                  name="Liberadas"
                  fill={COLORES.liberadas}
                  radius={[3, 3, 0, 0]}
                />
                <Bar
                  dataKey="afirmadas"
                  name="Afirmadas"
                  fill={COLORES.afirmadas}
                  radius={[3, 3, 0, 0]}
                />
                <Line
                  type="monotone"
                  dataKey="enProceso"
                  name="En proceso"
                  stroke={COLORES.enProceso}
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="mt-6 rounded-xl bg-stone-50 p-5 text-sm text-stone-600">
            No hay actividad registrada para este año.
          </p>
        )}
      </section>
    )
  }

  const hayActividad = props.semanas.some(
    (semana) =>
      semana.registradas > 0 ||
      semana.llegaron > 0 ||
      semana.liberadas > 0 ||
      semana.afirmadas > 0
  )

  return (
    <section className="min-w-0 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6">
      <h2 className="text-lg font-semibold text-stone-900">
        Actividad por semana
      </h2>
      <p className="mt-1 text-sm leading-5 text-stone-500">
        Semanas calendario de lunes a domingo, según horario de Colombia.
      </p>
      {hayActividad ? (
        <div
          className="mt-4 h-80 w-full"
          role="img"
          aria-label="Gráfico semanal de personas registradas, llegadas, liberaciones y afirmaciones"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={props.semanas}
              margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#e7e5e4"
              />
              <XAxis
                dataKey="etiqueta"
                tick={{ fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip />
              <Legend />
              <Bar
                dataKey="registradas"
                name="Registradas"
                fill={COLORES.registradas}
                radius={[3, 3, 0, 0]}
              />
              <Bar
                dataKey="llegaron"
                name="Llegaron"
                fill={COLORES.llegaron}
                radius={[3, 3, 0, 0]}
              />
              <Bar
                dataKey="liberadas"
                name="Liberadas"
                fill={COLORES.liberadas}
                radius={[3, 3, 0, 0]}
              />
              <Bar
                dataKey="afirmadas"
                name="Afirmadas"
                fill={COLORES.afirmadas}
                radius={[3, 3, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="mt-6 rounded-xl bg-stone-50 p-5 text-sm text-stone-600">
          No hay actividad registrada para este mes.
        </p>
      )}
    </section>
  )
}
