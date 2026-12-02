"use client"

import { useState } from "react"
import type { VisitaCasaReinoPendiente } from "@/lib/data/casa-reino"
import type { VisitaCasaReinoRealizada } from "@/lib/data/visitas-realizadas"
import { VisitasPendientes } from "@/components/casas-reino/visitas-pendientes"

type Props = {
  pendientes: VisitaCasaReinoPendiente[]
  realizadas: VisitaCasaReinoRealizada[]
}

function mostrarFechaHora(value: string | null) {
  if (!value) return "No registrada"

  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "long",
    timeStyle: "short",
    hourCycle: "h23",
    timeZone: "America/Bogota",
  }).format(new Date(value))
}

function normalizarBusqueda(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
}

function VisitasRealizadas({
  visitas,
}: {
  visitas: VisitaCasaReinoRealizada[]
}) {
  const [busqueda, setBusqueda] = useState("")
  const [reporteAbierto, setReporteAbierto] = useState<string | null>(null)
  const termino = normalizarBusqueda(busqueda)
  const filtradas = visitas.filter((visita) =>
    normalizarBusqueda(visita.persona_nombre).includes(termino)
  )

  return (
    <div className="space-y-4">
      <label className="block text-sm font-medium text-stone-800">
        Buscar por nombre
        <input
          type="search"
          value={busqueda}
          onChange={(event) => setBusqueda(event.target.value)}
          placeholder="Nombre de la persona"
          className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm font-normal"
        />
      </label>

      {filtradas.length > 0 ? (
        <div className="space-y-3">
          {filtradas.map((visita) => {
            const abierto = reporteAbierto === visita.id
            const reporteId = `reporte-visita-${visita.id}`

            return (
              <article
                key={visita.id}
                className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold text-stone-900">
                      {visita.persona_nombre}
                    </h3>
                    <p className="mt-1 text-sm text-stone-600">
                      Visitada: {mostrarFechaHora(visita.visitado_at)}
                    </p>
                    <p className="mt-1 text-sm text-stone-600">
                      Quién visitó: {visita.quien_visito || "No registrado"}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-expanded={abierto}
                    aria-controls={reporteId}
                    onClick={() =>
                      setReporteAbierto(abierto ? null : visita.id)
                    }
                    className="min-h-11 rounded-xl border border-amber-300 bg-amber-50 px-4 text-sm font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    {abierto ? "Ocultar reporte" : "Ver reporte"}
                  </button>
                </div>

                {abierto ? (
                  <dl
                    id={reporteId}
                    className="mt-4 grid gap-3 rounded-2xl bg-stone-50 p-4 text-sm sm:grid-cols-2"
                  >
                    <div>
                      <dt className="font-semibold text-stone-800">
                        Fecha y hora
                      </dt>
                      <dd className="mt-1 text-stone-600">
                        {mostrarFechaHora(visita.visitado_at)}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-stone-800">
                        Duración
                      </dt>
                      <dd className="mt-1 text-stone-600">
                        {visita.duracion_minutos === null
                          ? "No registrada"
                          : `${visita.duracion_minutos} minutos`}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-stone-800">
                        Qué se llevó
                      </dt>
                      <dd className="mt-1 whitespace-pre-wrap text-stone-600">
                        {visita.que_se_llevo || "No registrado"}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-stone-800">
                        Qué ocurrió
                      </dt>
                      <dd className="mt-1 whitespace-pre-wrap text-stone-600">
                        {visita.que_ocurrio || "No registrado"}
                      </dd>
                    </div>
                  </dl>
                ) : null}
              </article>
            )
          })}
        </div>
      ) : (
        <p className="rounded-2xl border border-dashed border-stone-300 bg-stone-50 p-6 text-sm text-stone-600">
          {visitas.length
            ? "No hay visitas realizadas que coincidan con la búsqueda."
            : "Aún no hay visitas realizadas."}
        </p>
      )}
    </div>
  )
}

export function VisitasCasaReinoPanel({
  pendientes,
  realizadas,
}: Props) {
  const [pestana, setPestana] = useState<"pendientes" | "realizadas">(
    "pendientes"
  )

  return (
    <section>
      <div
        role="tablist"
        aria-label="Visitas de Casa del Reino"
        className="mb-5 flex gap-2 border-b border-stone-200"
      >
        <button
          type="button"
          id="tab-visitas-pendientes"
          role="tab"
          aria-selected={pestana === "pendientes"}
          aria-controls="panel-visitas-pendientes"
          onClick={() => setPestana("pendientes")}
          className={`min-h-11 border-b-2 px-4 text-sm font-semibold ${
            pestana === "pendientes"
              ? "border-amber-600 text-amber-900"
              : "border-transparent text-stone-500 hover:text-stone-800"
          }`}
        >
          Pendientes ({pendientes.length})
        </button>
        <button
          type="button"
          id="tab-visitas-realizadas"
          role="tab"
          aria-selected={pestana === "realizadas"}
          aria-controls="panel-visitas-realizadas"
          onClick={() => setPestana("realizadas")}
          className={`min-h-11 border-b-2 px-4 text-sm font-semibold ${
            pestana === "realizadas"
              ? "border-amber-600 text-amber-900"
              : "border-transparent text-stone-500 hover:text-stone-800"
          }`}
        >
          Realizadas ({realizadas.length})
        </button>
      </div>

      {pestana === "pendientes" ? (
        <div
          id="panel-visitas-pendientes"
          role="tabpanel"
          aria-labelledby="tab-visitas-pendientes"
          tabIndex={0}
        >
          <VisitasPendientes visitas={pendientes} />
        </div>
      ) : (
        <div
          id="panel-visitas-realizadas"
          role="tabpanel"
          aria-labelledby="tab-visitas-realizadas"
          tabIndex={0}
        >
          <VisitasRealizadas visitas={realizadas} />
        </div>
      )}
    </section>
  )
}
