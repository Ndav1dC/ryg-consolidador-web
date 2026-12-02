"use client"

import { useState, useTransition, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import {
  firmarAsistencia,
  quitarFirmaAsistencia,
} from "@/app/(dashboard)/personas/[id]/actions"
import type {
  AsistenciaClase,
  EscuelaClase,
} from "@/types/database"

type Props = {
  personaId: string
  clases: EscuelaClase[]
  asistencias: AsistenciaClase[]
  faltasRegistradas: number
  logrosConfirmados: number[]
  fechaHoy: string
  puedeFirmar: boolean
  puedeQuitar: boolean
}

type SeccionEscuela = {
  id: string
  titulo: string
  clases: EscuelaClase[]
  logroId: number
  nombreLogro: string
}

function mostrarFecha(fecha: string) {
  return new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    dateStyle: "medium",
  }).format(new Date(`${fecha}T12:00:00-05:00`))
}

function errorMensaje(error: unknown) {
  return error instanceof Error
    ? error.message
    : "No se pudo guardar la asistencia."
}

function progreso(
  clases: EscuelaClase[],
  asistenciasPorClase: Map<number, AsistenciaClase>
) {
  const asistidas = clases.filter(
    (clase) => asistenciasPorClase.get(clase.id)?.asistio === true
  ).length
  const faltas = clases.filter(
    (clase) => asistenciasPorClase.get(clase.id)?.asistio === false
  ).length
  return {
    asistidas,
    faltas,
    completa: clases.length > 0 && asistidas === clases.length,
  }
}

export function EscuelasCard({
  personaId,
  clases,
  asistencias,
  faltasRegistradas,
  logrosConfirmados,
  fechaHoy,
  puedeFirmar,
  puedeQuitar,
}: Props) {
  const router = useRouter()
  const [seccionAbierta, setSeccionAbierta] = useState<string | null>(null)
  const [claseActiva, setClaseActiva] = useState<number | null>(null)
  const [fechaClase, setFechaClase] = useState(fechaHoy)
  const [asistio, setAsistio] = useState("true")
  const [nota, setNota] = useState("")
  const [mensaje, setMensaje] = useState("")
  const [error, setError] = useState("")
  const [pendiente, iniciarTransicion] = useTransition()
  const asistenciasPorClase = new Map(
    asistencias.map((asistencia) => [asistencia.clase_id, asistencia])
  )

  const secciones: SeccionEscuela[] = [
    {
      id: "miembros",
      titulo: "Escuela de Miembros",
      clases: clases.filter((clase) => clase.escuela === "miembros"),
      logroId: 4,
      nombreLogro: "Escuela de Miembros",
    },
    {
      id: "biblica-1",
      titulo: "Escuela Bíblica · Ciclo 1",
      clases: clases.filter(
        (clase) => clase.escuela === "biblica" && clase.ciclo === 1
      ),
      logroId: 5,
      nombreLogro: "Escuela Bíblica ciclo 1",
    },
    {
      id: "biblica-2",
      titulo: "Escuela Bíblica · Ciclo 2",
      clases: clases.filter(
        (clase) => clase.escuela === "biblica" && clase.ciclo === 2
      ),
      logroId: 6,
      nombreLogro: "Escuela Bíblica ciclo 2",
    },
    {
      id: "biblica-3",
      titulo: "Escuela Bíblica · Ciclo 3",
      clases: clases.filter(
        (clase) => clase.escuela === "biblica" && clase.ciclo === 3
      ),
      logroId: 7,
      nombreLogro: "Escuela Bíblica ciclo 3",
    },
  ]

  function abrirFirma(clase: EscuelaClase) {
    const existente = asistenciasPorClase.get(clase.id)
    setClaseActiva(clase.id)
    setFechaClase(fechaHoy)
    setAsistio(existente?.asistio === false ? "false" : "true")
    setNota(existente?.nota ?? "")
    setMensaje("")
    setError("")
  }

  function guardarFirma(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (claseActiva === null) {
      return
    }

    setMensaje("")
    setError("")
    iniciarTransicion(async () => {
      try {
        await firmarAsistencia(
          personaId,
          claseActiva,
          fechaClase,
          asistio === "true",
          nota
        )
        setClaseActiva(null)
        setMensaje("Asistencia guardada.")
        router.refresh()
      } catch (actionError) {
        setError(errorMensaje(actionError))
      }
    })
  }

  function quitarFirma(clase: EscuelaClase) {
    const confirmado = window.confirm(
      `¿Quitar la firma de asistencia de "${clase.titulo}"?`
    )
    if (!confirmado) {
      return
    }

    setMensaje("")
    setError("")
    iniciarTransicion(async () => {
      try {
        await quitarFirmaAsistencia(personaId, clase.id)
        setMensaje("Firma de asistencia quitada.")
        router.refresh()
      } catch (actionError) {
        setError(errorMensaje(actionError))
      }
    })
  }

  function renderClases(seccion: SeccionEscuela) {
    const modulos = [...new Set(seccion.clases.map((clase) => clase.modulo ?? 0))]
      .sort((a, b) => a - b)

    return (
      <div className="mt-4 space-y-5">
        {modulos.map((modulo) => {
          const clasesModulo = seccion.clases.filter(
            (clase) => (clase.modulo ?? 0) === modulo
          )
          return (
            <section key={`${seccion.id}-${modulo}`}>
              <h4 className="mb-2 text-sm font-bold text-stone-700">
                {modulo === 0 ? "Clases" : `Módulo ${modulo}`}
              </h4>
              <div className="space-y-2">
                {clasesModulo.map((clase) => {
                  const asistencia = asistenciasPorClase.get(clase.id)
                  const estado = asistencia
                    ? asistencia.asistio
                      ? "Firmada"
                      : "Falta"
                    : "Pendiente"
                  const estadoColor = asistencia
                    ? asistencia.asistio
                      ? "bg-emerald-50 text-emerald-800"
                      : "bg-rose-50 text-rose-800"
                    : "bg-stone-100 text-stone-600"

                  return (
                    <article
                      key={clase.id}
                      className="rounded-2xl border border-stone-200 p-3"
                    >
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-stone-800">
                            {clase.orden}. {clase.titulo}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-stone-500">
                            <span
                              className={`rounded-full px-2.5 py-1 font-semibold ${estadoColor}`}
                            >
                              {estado}
                            </span>
                            <span>
                              {asistencia
                                ? mostrarFecha(asistencia.fecha_clase)
                                : "Sin fecha"}
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {puedeFirmar ? (
                            <button
                              type="button"
                              onClick={() => abrirFirma(clase)}
                              className="rounded-xl bg-amber-500 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-600"
                            >
                              {asistencia ? "Actualizar firma" : "Firmar asistencia"}
                            </button>
                          ) : null}
                          {puedeQuitar && asistencia ? (
                            <button
                              type="button"
                              disabled={pendiente}
                              onClick={() => quitarFirma(clase)}
                              className="rounded-xl border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                            >
                              Quitar firma
                            </button>
                          ) : null}
                        </div>
                      </div>
                      {puedeFirmar && claseActiva === clase.id ? (
                        <form
                          onSubmit={guardarFirma}
                          className="mt-3 grid gap-3 rounded-xl bg-amber-50 p-3 sm:grid-cols-2"
                        >
                          <label className="text-xs font-semibold text-stone-700">
                            Fecha de la clase
                            <input
                              type="date"
                              required
                              value={fechaClase}
                              max={fechaHoy}
                              onChange={(event) => setFechaClase(event.target.value)}
                              className="mt-1 block w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                            />
                          </label>
                          <label className="text-xs font-semibold text-stone-700">
                            Asistencia
                            <select
                              value={asistio}
                              onChange={(event) => setAsistio(event.target.value)}
                              className="mt-1 block w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                            >
                              <option value="true">Asistió</option>
                              <option value="false">Faltó</option>
                            </select>
                          </label>
                          <label className="text-xs font-semibold text-stone-700 sm:col-span-2">
                            Nota opcional
                            <textarea
                              value={nota}
                              rows={2}
                              onChange={(event) => setNota(event.target.value)}
                              className="mt-1 block w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                            />
                          </label>
                          <div className="flex gap-2 sm:col-span-2">
                            <button
                              type="submit"
                              disabled={pendiente}
                              className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                            >
                              {pendiente ? "Guardando..." : "Guardar asistencia"}
                            </button>
                            <button
                              type="button"
                              disabled={pendiente}
                              onClick={() => setClaseActiva(null)}
                              className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-semibold text-stone-700 disabled:opacity-50"
                            >
                              Cancelar
                            </button>
                          </div>
                        </form>
                      ) : null}
                    </article>
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>
    )
  }

  return (
    <section className="rounded-3xl border border-amber-200 bg-white p-5 shadow-sm">
      <div className="mb-5">
        <p className="text-xs font-bold uppercase tracking-wide text-amber-700">
          Formación y asistencia
        </p>
        <h2 className="mt-1 text-xl font-bold text-stone-900">Escuelas</h2>
        <p className="mt-1 text-sm text-stone-600">
          Las clases se pueden registrar en cualquier orden; el catálogo sugiere la secuencia.
        </p>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        {secciones.map((seccion) => {
          const estado = progreso(seccion.clases, asistenciasPorClase)
          const porcentaje = seccion.clases.length
            ? Math.round((estado.asistidas / seccion.clases.length) * 100)
            : 0
          const completa = estado.completa

          return (
            <article
              key={seccion.id}
              className="rounded-2xl border border-stone-200 p-4"
            >
              <button
                type="button"
                aria-expanded={seccionAbierta === seccion.id}
                onClick={() =>
                  setSeccionAbierta((actual) =>
                    actual === seccion.id ? null : seccion.id
                  )
                }
                className="w-full text-left"
              >
                <span className="flex items-start justify-between gap-3">
                  <span>
                    <span className="block text-sm font-bold text-stone-900">
                      {seccion.titulo}
                    </span>
                    <span className="mt-1 block text-xs text-stone-500">
                      {estado.asistidas}/{seccion.clases.length} clases asistidas
                      {seccion.id === "miembros"
                        ? ` · ${estado.faltas} faltas`
                        : ""}
                    </span>
                    {seccion.id === "miembros" ? (
                      <span className="mt-1 block text-xs font-medium text-stone-600">
                        Faltas registradas: {faltasRegistradas}
                      </span>
                    ) : null}
                  </span>
                  <span className="text-sm font-bold text-amber-700">
                    {seccionAbierta === seccion.id ? "Cerrar" : "Ver clases"}
                  </span>
                </span>
                <span
                  className="mt-3 block h-2 overflow-hidden rounded-full bg-stone-100"
                  role="progressbar"
                  aria-label={`Progreso de ${seccion.titulo}`}
                  aria-valuemin={0}
                  aria-valuemax={seccion.clases.length}
                  aria-valuenow={estado.asistidas}
                >
                  <span
                    className="block h-full rounded-full bg-amber-500 transition-[width]"
                    style={{ width: `${porcentaje}%` }}
                  />
                </span>
              </button>

              {puedeFirmar && completa && !logrosConfirmados.includes(seccion.logroId) ? (
                <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
                  {seccion.id === "miembros"
                    ? "Completó Escuela de Miembros"
                    : "Completó el ciclo"}
                  : puedes confirmar el logro {seccion.logroId} (
                  {seccion.nombreLogro}).
                </p>
              ) : null}

              {seccion.id === "biblica-3" && completa ? (
                <p className="mt-3 text-xs font-semibold text-stone-600">
                  Finalización / Cierre del proceso: Abrir Casas de Reino
                </p>
              ) : null}

              {seccionAbierta === seccion.id ? renderClases(seccion) : null}
            </article>
          )
        })}
      </div>

      {mensaje ? (
        <p role="status" className="mt-4 text-sm font-medium text-emerald-700">
          {mensaje}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-4 text-sm font-medium text-rose-700">
          {error}
        </p>
      ) : null}
    </section>
  )
}
