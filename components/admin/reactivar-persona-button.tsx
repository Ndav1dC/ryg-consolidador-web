"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { reactivarPersonaAction } from "@/app/(dashboard)/admin/personas/actions"

export function ReactivarPersonaButton({
  personaId,
}: {
  personaId: string
}) {
  const [confirmar, setConfirmar] = useState(false)
  const [mensaje, setMensaje] = useState("")
  const [error, setError] = useState("")
  const [guardando, startTransition] = useTransition()
  const router = useRouter()

  function reactivar() {
    setMensaje("")
    setError("")
    startTransition(async () => {
      try {
        await reactivarPersonaAction(personaId)
        setMensaje("Persona reactivada.")
        setConfirmar(false)
        router.refresh()
      } catch (actionError) {
        setError(
          actionError instanceof Error
            ? actionError.message
            : "No se pudo reactivar la persona."
        )
      }
    })
  }

  return (
    <div className="space-y-2">
      {confirmar ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
          <p className="text-sm font-medium text-amber-950">
            ¿Reactivar esta persona?
          </p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={reactivar}
              disabled={guardando}
              className="min-h-11 rounded-lg bg-amber-600 px-3 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
            >
              {guardando ? "Reactivando..." : "Confirmar"}
            </button>
            <button
              type="button"
              onClick={() => setConfirmar(false)}
              disabled={guardando}
              className="min-h-11 rounded-lg border border-stone-300 bg-white px-3 text-sm font-semibold text-stone-700"
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirmar(true)}
          className="min-h-11 rounded-xl border border-amber-300 bg-amber-50 px-4 text-sm font-semibold text-amber-900 hover:bg-amber-100"
        >
          Reactivar
        </button>
      )}
      {mensaje ? (
        <p role="status" className="text-sm text-emerald-800">
          {mensaje}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-red-800">
          {error}
        </p>
      ) : null}
    </div>
  )
}
