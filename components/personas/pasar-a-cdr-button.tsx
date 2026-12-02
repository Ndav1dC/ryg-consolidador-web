"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"

import { pasarPersonaACdrAction } from "@/app/(dashboard)/personas/[id]/actions"

export function PasarACdrButton({ personaId }: { personaId: string }) {
  const [nota, setNota] = useState("")
  const [error, setError] = useState("")
  const [pending, startTransition] = useTransition()
  const router = useRouter()

  function pasar() {
    if (!window.confirm("¿Confirmas que esta persona terminó el proceso y pasa a CDR?")) {
      return
    }

    setError("")
    startTransition(() => {
      void pasarPersonaACdrAction(personaId, nota)
        .then(() => router.refresh())
        .catch((cause: unknown) => {
          setError(
            cause instanceof Error
              ? cause.message
              : "No se pudo pasar a la persona a CDR."
          )
        })
    })
  }

  return (
    <div className="w-full max-w-xl rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
      <label
        htmlFor={`nota-afirmada-${personaId}`}
        className="block text-sm font-semibold text-emerald-950"
      >
        Nota opcional
      </label>
      <textarea
        id={`nota-afirmada-${personaId}`}
        value={nota}
        onChange={(event) => setNota(event.target.value)}
        maxLength={2000}
        rows={2}
        className="mt-2 w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm text-stone-900 outline-none focus:border-emerald-500"
      />
      <button
        type="button"
        onClick={pasar}
        disabled={pending}
        className="mt-3 min-h-11 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
      >
        {pending ? "Procesando..." : "Pasar a CDR"}
      </button>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  )
}
