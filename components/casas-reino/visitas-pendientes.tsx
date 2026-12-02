"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import {
  aplazarVisitaCasaReinoAction,
  registrarVisitaCasaReinoAction,
} from "@/app/(dashboard)/casas-reino/actions"
import { fechaClaveBogota } from "@/lib/utils/agrupar-por-dia"
import type { CausaNoVisita } from "@/types/database"
import type { VisitaCasaReinoPendiente } from "@/lib/data/casa-reino"

type Props = {
  visitas: VisitaCasaReinoPendiente[]
}

function fechaLegible(fecha: string) {
  return new Intl.DateTimeFormat("es-CO", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "America/Bogota",
  }).format(new Date(`${fecha}T12:00:00-05:00`))
}

function semaforo(fechaLimite: string) {
  const hoy = fechaClaveBogota(new Date())
  if (hoy > fechaLimite) {
    return {
      label: "Vencida",
      style: "bg-red-100 text-red-800",
      marker: "bg-red-600",
    }
  }
  if (hoy === fechaLimite) {
    return {
      label: "Último día",
      style: "bg-amber-100 text-amber-800",
      marker: "bg-amber-500",
    }
  }
  return {
    label: "En plazo",
    style: "bg-emerald-100 text-emerald-800",
    marker: "bg-emerald-600",
  }
}

function ReporteVisitaForm({ visita }: { visita: VisitaCasaReinoPendiente }) {
  const router = useRouter()
  const [estado, setEstado] = useState<"realizada" | "no_realizada">("realizada")
  const [visitadoAt, setVisitadoAt] = useState("")
  const [duracion, setDuracion] = useState("")
  const [quienVisito, setQuienVisito] = useState("")
  const [queSeLlevo, setQueSeLlevo] = useState("")
  const [queOcurrio, setQueOcurrio] = useState("")
  const [motivo, setMotivo] = useState("")
  const [causa, setCausa] = useState<CausaNoVisita | "">("")
  const [error, setError] = useState("")
  const [mensaje, setMensaje] = useState("")
  const [isPending, startTransition] = useTransition()
  const [aplazando, startPostpone] = useTransition()
  const plazo = semaforo(visita.fecha_limite)

  function guardar() {
    setError("")
    setMensaje("")
    startTransition(async () => {
      try {
        await registrarVisitaCasaReinoAction(visita.id, {
          estado,
          visitadoAt,
          duracionMinutos: duracion ? Number(duracion) : null,
          quienVisito,
          queSeLlevo,
          queOcurrio,
          motivoNoVisita: motivo,
          causaNoVisita: causa || null,
        })
        setMensaje("Reporte de visita registrado.")
        router.refresh()
      } catch (actionError) {
        setError(
          actionError instanceof Error
            ? actionError.message
            : "No se pudo registrar la visita."
        )
      }
    })
  }

  function aplazar() {
    setError("")
    setMensaje("")
    startPostpone(async () => {
      try {
        await aplazarVisitaCasaReinoAction(visita.id)
        setMensaje("Se concedieron cinco días hábiles adicionales.")
        router.refresh()
      } catch (actionError) {
        setError(
          actionError instanceof Error
            ? actionError.message
            : "No se pudo aplazar la visita."
        )
      }
    })
  }

  return (
    <article className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-stone-900">
            {visita.persona_nombre}
          </h2>
          <p className="mt-1 text-sm text-stone-500">{visita.casa_nombre}</p>
        </div>
        <span
          className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${plazo.style}`}
        >
          <span className={`h-2 w-2 rounded-full ${plazo.marker}`} />
          {plazo.label}
        </span>
      </div>

      <p className="mt-4 text-sm text-stone-700">
        Fecha límite:{" "}
        <span className="font-semibold">{fechaLegible(visita.fecha_limite)}</span>
        {visita.plazo_extendido ? " · Plazo extendido" : ""}
      </p>

      <fieldset className="mt-5">
        <legend className="mb-2 text-sm font-semibold text-stone-800">
          Resultado
        </legend>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="flex min-h-11 items-center gap-2 rounded-xl border border-stone-200 px-3 text-sm text-stone-700">
            <input
              type="radio"
              checked={estado === "realizada"}
              onChange={() => setEstado("realizada")}
              className="h-4 w-4 accent-amber-600"
            />
            Visita realizada
          </label>
          <label className="flex min-h-11 items-center gap-2 rounded-xl border border-stone-200 px-3 text-sm text-stone-700">
            <input
              type="radio"
              checked={estado === "no_realizada"}
              onChange={() => setEstado("no_realizada")}
              className="h-4 w-4 accent-amber-600"
            />
            No se realizó
          </label>
        </div>
      </fieldset>

      {estado === "realizada" ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium text-stone-800">
            Quién visitó
            <input
              value={quienVisito}
              onChange={(event) => setQuienVisito(event.target.value)}
              maxLength={200}
              required
              className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 text-sm font-normal"
            />
          </label>
          <label className="text-sm font-medium text-stone-800">
            Fecha y hora
            <input
              type="datetime-local"
              value={visitadoAt}
              onChange={(event) => setVisitadoAt(event.target.value)}
              required
              className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 text-sm font-normal"
            />
          </label>
          <label className="text-sm font-medium text-stone-800">
            Duración (minutos)
            <input
              type="number"
              min="0"
              max="1440"
              value={duracion}
              onChange={(event) => setDuracion(event.target.value)}
              required
              className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 text-sm font-normal"
            />
          </label>
          <label className="text-sm font-medium text-stone-800">
            Qué se llevó
            <input
              value={queSeLlevo}
              onChange={(event) => setQueSeLlevo(event.target.value)}
              maxLength={1000}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 px-3 text-sm font-normal"
            />
          </label>
          <label className="text-sm font-medium text-stone-800 sm:col-span-2">
            Qué ocurrió
            <textarea
              value={queOcurrio}
              onChange={(event) => setQueOcurrio(event.target.value)}
              rows={3}
              maxLength={5000}
              className="mt-1.5 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-normal"
            />
          </label>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <label className="block text-sm font-medium text-stone-800">
            Motivo por el que no se realizó
            <textarea
              value={motivo}
              onChange={(event) => setMotivo(event.target.value)}
              rows={2}
              maxLength={2000}
              required
              className="mt-1.5 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-normal"
            />
          </label>
          <label className="block text-sm font-medium text-stone-800">
            Causa
            <select
              value={causa}
              onChange={(event) =>
                setCausa(event.target.value as CausaNoVisita | "")
              }
              required
              className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm font-normal"
            >
              <option value="">Selecciona la causa</option>
              <option value="persona">La persona visitada aplazó o no pudo</option>
              <option value="lider">El líder no pudo realizar la visita</option>
            </select>
          </label>
          {causa === "lider" ? (
            <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              Se asignarán dos días hábiles obligatorios antes de continuar a la
              siguiente etapa.
            </p>
          ) : null}
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={guardar}
          disabled={isPending || aplazando}
          className="min-h-11 rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
        >
          {isPending ? "Guardando..." : "Guardar reporte"}
        </button>
        {visita.plazo_extendido ? (
          <span className="inline-flex min-h-11 items-center rounded-xl bg-stone-100 px-4 text-sm font-medium text-stone-600">
            Extensión ya utilizada
          </span>
        ) : (
          <button
            type="button"
            onClick={aplazar}
            disabled={aplazando || isPending}
            className="min-h-11 rounded-xl border border-amber-300 bg-amber-50 px-4 text-sm font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
          >
            {aplazando ? "Aplazando..." : "Persona aplaza"}
          </button>
        )}
      </div>

      {error ? (
        <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      ) : null}
      {mensaje ? (
        <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
          {mensaje}
        </p>
      ) : null}
    </article>
  )
}

export function VisitasPendientes({ visitas }: Props) {
  return (
    <section className="space-y-4">
      {visitas.map((visita) => (
        <ReporteVisitaForm key={visita.id} visita={visita} />
      ))}
      {visitas.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-stone-300 bg-white p-8 text-sm text-stone-500">
          No hay visitas pendientes para mostrar.
        </div>
      ) : null}
    </section>
  )
}
