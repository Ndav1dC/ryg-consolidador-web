"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import {
  marcarLogro,
  quitarLogroAction,
} from "@/app/(dashboard)/personas/[id]/actions"
import { fechaClaveBogota } from "@/lib/utils/agrupar-por-dia"
import type { LogroDePersona } from "@/lib/data/logros"

type Props = {
  personaId: string
  logros: LogroDePersona[]
  puedeMarcar: boolean
  puedeQuitar: boolean
}

function LogroItem({
  personaId,
  logro,
  idsLogrados,
  puedeMarcar,
  puedeQuitar,
}: {
  personaId: string
  logro: LogroDePersona
  idsLogrados: Set<number>
  puedeMarcar: boolean
  puedeQuitar: boolean
}) {
  const router = useRouter()
  const [fecha, setFecha] = useState(
    logro.fecha_logro ?? fechaClaveBogota(new Date())
  )
  const [error, setError] = useState("")
  const [mensaje, setMensaje] = useState("")
  const [confirmarQuitar, setConfirmarQuitar] = useState(false)
  const [guardando, startTransition] = useTransition()
  const [quitando, startRemove] = useTransition()
  const requisitoId = logro.id === 6 ? 5 : logro.id === 7 ? 6 : null
  const bloqueadoPorRequisito =
    requisitoId !== null && !idsLogrados.has(requisitoId)

  function guardar() {
    setError("")
    setMensaje("")
    startTransition(async () => {
      try {
        await marcarLogro(personaId, logro.id, fecha)
        setMensaje("Logro guardado.")
        router.refresh()
      } catch (actionError) {
        setError(
          actionError instanceof Error
            ? actionError.message
            : "No se pudo guardar el logro."
        )
      }
    })
  }

  function quitar() {
    setError("")
    setMensaje("")
    startRemove(async () => {
      try {
        await quitarLogroAction(personaId, logro.id)
        setConfirmarQuitar(false)
        setMensaje("Logro quitado.")
        router.refresh()
      } catch (actionError) {
        setError(
          actionError instanceof Error
            ? actionError.message
            : "No se pudo quitar el logro."
        )
      }
    })
  }

  return (
    <li className="rounded-2xl border border-stone-200 bg-white p-4">
      <div className="flex items-start gap-3">
        <span
          role="img"
          aria-label={logro.fecha_logro ? "Logro alcanzado" : "Logro pendiente"}
          className={`mt-0.5 text-2xl leading-none ${
            logro.fecha_logro ? "text-amber-500" : "text-stone-300"
          }`}
        >
          ★
        </span>
        <div className="min-w-0 flex-1">
          <h4 className="font-semibold text-stone-900">{logro.nombre}</h4>
          {logro.fecha_logro ? (
            <p className="mt-1 text-sm text-stone-600">
              Logrado el {logro.fecha_logro}
            </p>
          ) : (
            <p className="mt-1 text-sm text-stone-500">Pendiente</p>
          )}

          {puedeMarcar ? (
            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
              <label className="text-sm font-medium text-stone-700">
                Fecha del logro
                <input
                  type="date"
                  value={fecha}
                  max={fechaClaveBogota(new Date())}
                  onChange={(event) => setFecha(event.target.value)}
                  className="mt-1 block min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm font-normal sm:w-auto"
                />
              </label>
              <button
                type="button"
                onClick={guardar}
                disabled={
                  guardando || quitando || !fecha || bloqueadoPorRequisito
                }
                className="min-h-11 rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {guardando
                  ? "Guardando..."
                  : logro.fecha_logro
                    ? "Guardar fecha"
                    : "Marcar"}
              </button>
            </div>
          ) : null}

          {puedeMarcar && bloqueadoPorRequisito ? (
            <p className="mt-2 text-xs text-amber-800">
              Primero se debe marcar el logro {requisitoId}.
            </p>
          ) : null}

          {puedeQuitar && logro.fecha_logro ? (
            <div className="mt-3">
              {confirmarQuitar ? (
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-stone-700">¿Quitar este logro?</span>
                  <button
                    type="button"
                    onClick={quitar}
                    disabled={quitando || guardando}
                    className="min-h-11 rounded-lg px-3 font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                  >
                    {quitando ? "Quitando..." : "Sí"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmarQuitar(false)}
                    disabled={quitando}
                    className="min-h-11 rounded-lg px-3 font-semibold text-stone-600 hover:bg-stone-100"
                  >
                    No
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmarQuitar(true)}
                  className="min-h-11 rounded-lg px-3 text-sm font-semibold text-red-700 hover:bg-red-50"
                >
                  Quitar logro
                </button>
              )}
            </div>
          ) : null}

          {error ? (
            <p role="alert" className="mt-2 text-sm text-red-700">
              {error}
            </p>
          ) : null}
          {mensaje ? (
            <p role="status" className="mt-2 text-sm text-emerald-700">
              {mensaje}
            </p>
          ) : null}
        </div>
      </div>
    </li>
  )
}

export function LogrosCard({
  personaId,
  logros,
  puedeMarcar,
  puedeQuitar,
}: Props) {
  const idsLogrados = new Set(
    logros
      .filter((logro) => logro.fecha_logro !== null)
      .map((logro) => logro.id)
  )
  const cantidadLograda = idsLogrados.size

  return (
    <section className="rounded-3xl border border-amber-200 bg-amber-50/40 p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">
            Crecimiento
          </p>
          <h3 className="mt-1 text-lg font-semibold text-stone-900">Logros</h3>
        </div>
        <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-900">
          {cantidadLograda} de {logros.length}
        </span>
      </div>

      <ol className="mt-4 grid gap-3 sm:grid-cols-2">
        {logros.map((logro) => (
          <LogroItem
            key={logro.id}
            personaId={personaId}
            logro={logro}
            idsLogrados={idsLogrados}
            puedeMarcar={puedeMarcar}
            puedeQuitar={puedeQuitar}
          />
        ))}
      </ol>
    </section>
  )
}
