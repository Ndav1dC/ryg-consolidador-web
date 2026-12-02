"use client"

import { useState } from "react"
import Link from "next/link"
import type { PersonaLiderCasa } from "@/lib/data/personas"
import { normalizarEtapaAfirmador } from "@/lib/utils/etapa-afirmador"

type Props = {
  personas: PersonaLiderCasa[]
}

function normalizarBusqueda(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
}

function fechaVisitaLegible(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "Fecha no disponible"

  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "long",
    timeStyle: "short",
    hourCycle: "h23",
    timeZone: "America/Bogota",
  }).format(date)
}

function etiquetaEtapa(value: number | null) {
  const etapa = normalizarEtapaAfirmador(value)
  const nombre =
    etapa === 1
      ? "Asignación"
      : etapa === 2
        ? "Llamadas"
        : "Acompañamiento"
  return `Etapa ${etapa}: ${nombre}`
}

export function MisPersonasLider({ personas }: Props) {
  const [busqueda, setBusqueda] = useState("")
  const termino = normalizarBusqueda(busqueda)
  const filtradas = personas.filter((persona) =>
    normalizarBusqueda(persona.nombre_completo).includes(termino)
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
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtradas.map((persona) => (
            <article
              key={persona.id}
              className="flex flex-col rounded-3xl border border-stone-200 bg-white p-5 shadow-sm"
            >
              <h3 className="text-lg font-semibold text-stone-900">
                {persona.nombre_completo}
              </h3>
              <dl className="mt-3 space-y-2 text-sm text-stone-600">
                <div>
                  <dt className="inline font-semibold text-stone-800">
                    Afirmador:{" "}
                  </dt>
                  <dd className="inline">
                    {persona.afirmador_nombre || "Sin afirmador"}
                  </dd>
                </div>
                <div>
                  <dt className="inline font-semibold text-stone-800">
                    Visita realizada:{" "}
                  </dt>
                  <dd className="inline">
                    {fechaVisitaLegible(persona.visita_realizada_at)}
                  </dd>
                </div>
                <div>
                  <dt className="inline font-semibold text-stone-800">
                    Logros:{" "}
                  </dt>
                  <dd className="inline">
                    {persona.logros_completados} de 13
                  </dd>
                </div>
                <div>
                  <dt className="inline font-semibold text-stone-800">
                    Etapa actual:{" "}
                  </dt>
                  <dd className="inline">
                    {etiquetaEtapa(persona.etapa_actual)}
                  </dd>
                </div>
              </dl>
              <Link
                href={`/personas/${persona.id}`}
                className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white hover:bg-amber-700"
              >
                Abrir ficha
              </Link>
            </article>
          ))}
        </section>
      ) : (
        <p className="rounded-3xl border border-dashed border-stone-300 bg-stone-50 p-8 text-sm text-stone-600">
          {personas.length
            ? "No hay personas que coincidan con la búsqueda."
            : "Aún no tienes personas con una visita realizada en tus Casas del Reino."}
        </p>
      )}
    </div>
  )
}
