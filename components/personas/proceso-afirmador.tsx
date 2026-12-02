"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { confirmarAsignacionAction } from "@/app/(dashboard)/personas/[id]/actions"

type Props = {
  personaId: string
  etapaActual: 1 | 2 | 3
  afirmadorNombre: string | null
  casaNombre: string | null
  liderNombre: string | null
}

const ETAPAS = [
  { numero: 1, nombre: "Asignación" },
  { numero: 2, nombre: "Llamadas" },
  { numero: 3, nombre: "Acompañamiento" },
] as const

export function ProcesoAfirmador({
  personaId,
  etapaActual,
  afirmadorNombre,
  casaNombre,
  liderNombre,
}: Props) {
  const router = useRouter()
  const [mensaje, setMensaje] = useState("")
  const [error, setError] = useState("")
  const [guardando, startTransition] = useTransition()
  const asignacionCompleta = Boolean(afirmadorNombre && casaNombre)

  function confirmarAsignacion() {
    setMensaje("")
    setError("")
    startTransition(async () => {
      try {
        await confirmarAsignacionAction(personaId)
        setMensaje("Asignación confirmada. Ya puedes iniciar las llamadas.")
        router.refresh()
      } catch (actionError) {
        setError(
          actionError instanceof Error
            ? actionError.message
            : "No se pudo confirmar la asignación."
        )
      }
    })
  }

  return (
    <section
      id="resumen"
      aria-labelledby="proceso-afirmador-titulo"
      className="scroll-mt-6 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm"
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-400">
            Proceso del afirmador
          </p>
          <h2
            id="proceso-afirmador-titulo"
            className="mt-1 text-xl font-bold text-stone-900"
          >
            Acompañamiento en 3 etapas
          </h2>

          <ol
            aria-label="Etapas del proceso del afirmador"
            className="mt-5 grid gap-3 md:grid-cols-3"
          >
            {ETAPAS.map(({ numero, nombre }) => {
              const completada = numero < etapaActual
              const activa = numero === etapaActual
              const bloqueada = numero > etapaActual

              return (
                <li
                  key={numero}
                  aria-current={activa ? "step" : undefined}
                  className={`rounded-2xl border p-4 ${
                    completada
                      ? "border-emerald-200 bg-emerald-50"
                      : activa
                        ? "border-amber-300 bg-amber-50"
                        : "border-stone-200 bg-stone-50"
                  }`}
                >
                  <p className="flex items-center gap-2 text-sm font-semibold text-stone-900">
                    <span
                      aria-hidden="true"
                      className={`flex h-7 w-7 items-center justify-center rounded-full text-xs ${
                        completada
                          ? "bg-emerald-600 text-white"
                          : activa
                            ? "bg-amber-600 text-white"
                            : "bg-stone-200 text-stone-600"
                      }`}
                    >
                      {completada ? "✓" : bloqueada ? "🔒" : numero}
                    </span>
                    Etapa {numero}: {nombre}
                  </p>
                  {bloqueada ? (
                    <p className="mt-2 text-xs text-stone-600">
                      Se habilita al completar la Etapa {numero - 1}.
                    </p>
                  ) : (
                    <p className="mt-2 text-xs text-stone-600">
                      {completada ? "Completada" : "Activa"}
                    </p>
                  )}
                </li>
              )
            })}
          </ol>
        </div>

        <div className="w-full rounded-2xl border border-stone-200 bg-stone-50 p-4 lg:max-w-sm">
          <p className="text-sm font-semibold text-stone-900">
            Etapa 1: Asignación
          </p>
          {casaNombre ? (
            <p className="mt-2 text-xs text-stone-600">
              Casa del Reino: {casaNombre} · Líder:{" "}
              {liderNombre || "Sin líder asignado"}
            </p>
          ) : (
            <p className="mt-2 text-sm text-amber-800">
              Falta que el administrador asigne la Casa del Reino. Podrás
              empezar las llamadas cuando esté asignada.
            </p>
          )}

          {etapaActual === 1 ? (
            <div className="mt-4">
              {!asignacionCompleta && casaNombre ? (
                <p className="text-sm text-amber-800">
                  Esperando que el administrador complete la asignación.
                </p>
              ) : null}
              <button
                type="button"
                onClick={confirmarAsignacion}
                disabled={!asignacionCompleta || guardando}
                className="mt-3 min-h-11 w-full rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {guardando ? "Confirmando..." : "Confirmar asignación"}
              </button>
            </div>
          ) : etapaActual === 2 ? (
            <a
              href="#llamadas"
              className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-700"
            >
              Ir a llamadas
            </a>
          ) : (
            <a
              href="#cuidado-pastoral"
              className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-700"
            >
              Ver acompañamiento
            </a>
          )}

          {mensaje ? (
            <p role="status" className="mt-3 text-sm text-emerald-700">
              {mensaje}
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="mt-3 text-sm text-red-700">
              {error}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  )
}
