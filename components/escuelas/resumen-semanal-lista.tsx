"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import type {
  PersonaResumenSemanal,
  ResumenSemanalEscuelas,
} from "@/lib/data/escuelas"

type Props = {
  resumen: ResumenSemanalEscuelas
  esAdmin: boolean
}

function mostrarFecha(fecha: string) {
  return new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    dateStyle: "medium",
  }).format(new Date(`${fecha}T12:00:00-05:00`))
}

function actividadSemanal(persona: PersonaResumenSemanal) {
  return (
    persona.asistencias.length > 0 ||
    Boolean(persona.visita) ||
    persona.logros.length > 0
  )
}

export function ResumenSemanalLista({ resumen, esAdmin }: Props) {
  const [busqueda, setBusqueda] = useState("")
  const [afirmadorId, setAfirmadorId] = useState("")
  const [liderId, setLiderId] = useState("")
  const [casaId, setCasaId] = useState("")

  const afirmadores = useMemo(
    () => {
      const opciones = new Map<string, string>()
      for (const persona of resumen.personas) {
        opciones.set(persona.afirmadorId, persona.afirmadorNombre)
      }
      return [...opciones.entries()].sort((a, b) =>
        a[1].localeCompare(b[1], "es")
      )
    },
    [resumen.personas]
  )
  const lideres = useMemo(
    () => {
      const opciones = new Map<string, string>()
      for (const persona of resumen.personas) {
        if (persona.liderId) {
          opciones.set(persona.liderId, persona.liderNombre ?? "Líder")
        }
      }
      return [...opciones.entries()].sort((a, b) =>
        a[1].localeCompare(b[1], "es")
      )
    },
    [resumen.personas]
  )
  const casas = useMemo(
    () => {
      const opciones = new Map<string, string>()
      for (const persona of resumen.personas) {
        if (persona.casaId) {
          opciones.set(persona.casaId, persona.casaNombre ?? "Casa")
        }
      }
      return [...opciones.entries()].sort((a, b) =>
        a[1].localeCompare(b[1], "es")
      )
    },
    [resumen.personas]
  )

  const personasVisibles = resumen.personas.filter((persona) => {
    const texto = busqueda.trim().toLocaleLowerCase("es")
    const coincideNombre = persona.nombre.toLocaleLowerCase("es").includes(texto)
    return (
      coincideNombre &&
      (!afirmadorId || persona.afirmadorId === afirmadorId) &&
      (!liderId || persona.liderId === liderId) &&
      (!casaId || persona.casaId === casaId)
    )
  })

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm">
        <form
          action="/resumen-semanal"
          method="get"
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
        >
          <label className="text-xs font-semibold text-stone-700">
            Semana (lunes a domingo)
            <input
              type="date"
              name="semana"
              defaultValue={resumen.semanaInicio}
              className="mt-1 block w-full rounded-xl border border-stone-300 px-3 py-2 text-sm sm:w-56"
            />
          </label>
          <button
            type="submit"
            className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-600"
          >
            Ver semana
          </button>
        </form>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-xs font-semibold text-stone-700">
            Buscar persona
            <input
              type="search"
              value={busqueda}
              onChange={(event) => setBusqueda(event.target.value)}
              placeholder="Nombre"
              className="mt-1 block w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
            />
          </label>
          {esAdmin ? (
            <>
              <label className="text-xs font-semibold text-stone-700">
                Afirmador
                <select
                  value={afirmadorId}
                  onChange={(event) => setAfirmadorId(event.target.value)}
                  className="mt-1 block w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Todos</option>
                  {afirmadores.map(([id, nombre]) => (
                    <option key={id} value={id}>
                      {nombre}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold text-stone-700">
                Líder
                <select
                  value={liderId}
                  onChange={(event) => setLiderId(event.target.value)}
                  className="mt-1 block w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Todos</option>
                  {lideres.map(([id, nombre]) => (
                    <option key={id} value={id}>
                      {nombre}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold text-stone-700">
                Casa del Reino
                <select
                  value={casaId}
                  onChange={(event) => setCasaId(event.target.value)}
                  className="mt-1 block w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Todas</option>
                  {casas.map(([id, nombre]) => (
                    <option key={id} value={id}>
                      {nombre}
                    </option>
                  ))}
                </select>
              </label>
            </>
          ) : null}
        </div>
      </section>

      <div className="flex items-center justify-between text-sm text-stone-600">
        <p>
          Semana {mostrarFecha(resumen.semanaInicio)} —{" "}
          {mostrarFecha(resumen.semanaFin)}
        </p>
        <p>{personasVisibles.length} personas</p>
      </div>

      {personasVisibles.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-600">
          No hay personas asignadas para los filtros seleccionados.
        </section>
      ) : (
        <div className="space-y-4">
          {personasVisibles.map((persona) => (
            <article
              key={persona.personaId}
              className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <Link
                    href={`/personas/${persona.personaId}`}
                    className="text-base font-bold text-stone-900 hover:text-amber-700"
                  >
                    {persona.nombre}
                  </Link>
                  <p className="mt-1 text-xs text-stone-600">
                    Afirmador: {persona.afirmadorNombre} · Casa:{" "}
                    {persona.casaNombre ?? "Sin casa"} · Líder:{" "}
                    {persona.liderNombre ?? "Sin líder"}
                  </p>
                </div>
                {!actividadSemanal(persona) ? (
                  <span className="rounded-full bg-stone-100 px-3 py-1 text-xs font-medium text-stone-600">
                    Sin actividad registrada
                  </span>
                ) : null}
              </div>

              {persona.asistencias.length ? (
                <section className="mt-4">
                  <h2 className="text-sm font-bold text-stone-800">
                    Clases firmadas por el líder
                  </h2>
                  <ul className="mt-2 grid gap-2 md:grid-cols-2">
                    {persona.asistencias.map((asistencia) => (
                      <li
                        key={`${asistencia.claseId}-${asistencia.fechaClase}`}
                        className="rounded-xl bg-stone-50 px-3 py-2 text-sm"
                      >
                        <p className="font-semibold text-stone-800">
                          {asistencia.tituloClase}
                        </p>
                        <p className="mt-0.5 text-xs text-stone-600">
                          {mostrarFecha(asistencia.fechaClase)} ·{" "}
                          {asistencia.asistio ? "Asistió" : "Faltó"} · Registró:{" "}
                          {asistencia.registradoPorNombre ?? "Líder"}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {persona.visita ? (
                <section className="mt-4 rounded-xl bg-amber-50 px-3 py-2 text-sm">
                  <p className="font-semibold text-stone-800">
                    Visita realizada · {mostrarFecha(persona.visita.fecha)}
                  </p>
                  <p className="mt-0.5 text-xs text-stone-600">
                    Registró: {persona.visita.registradoPor ?? "Líder"}
                    {persona.visita.quienVisito
                      ? ` · Visitó: ${persona.visita.quienVisito}`
                      : ""}
                  </p>
                </section>
              ) : null}

              {persona.logros.length ? (
                <section className="mt-4">
                  <h2 className="text-sm font-bold text-stone-800">
                    Logros confirmados
                  </h2>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {persona.logros.map((logro) => (
                      <li
                        key={logro.logroId}
                        className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950"
                      >
                        <span className="font-semibold">{logro.nombre}</span>
                        <span className="block mt-1">
                          {mostrarFecha(logro.fechaLogro)} · Registró:{" "}
                          {logro.registradoPorNombre ?? "Líder"}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
