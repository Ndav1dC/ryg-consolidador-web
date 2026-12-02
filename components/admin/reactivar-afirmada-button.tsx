"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"

import { reactivarPersonaAfirmadaAction } from "@/app/(dashboard)/admin/personas/actions"

export function ReactivarAfirmadaButton({
  personaId,
}: {
  personaId: string
}) {
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState("")
  const router = useRouter()

  function reactivar() {
    if (!window.confirm("¿Reactivar a esta persona para continuar el seguimiento?")) {
      return
    }

    setError("")
    startTransition(() => {
      void reactivarPersonaAfirmadaAction(personaId)
        .then(() => router.refresh())
        .catch((cause: unknown) => {
          setError(
            cause instanceof Error
              ? cause.message
              : "No se pudo reactivar la persona."
          )
        })
    })
  }

  return (
    <>
      <button
        type="button"
        onClick={reactivar}
        disabled={pending}
        className="min-h-11 max-w-full rounded-xl border border-emerald-300 px-4 text-sm font-semibold text-emerald-900 transition hover:bg-emerald-50 disabled:opacity-60"
      >
        {pending ? "Reactivando..." : "Reactivar"}
      </button>
      {error ? (
        <p role="alert" className="w-full text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </>
  )
}
