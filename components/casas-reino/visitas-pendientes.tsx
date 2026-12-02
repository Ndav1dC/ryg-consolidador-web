"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import {
  agendarVisitaCasaReinoAction,
  aplazarVisitaCasaReinoAction,
  registrarVisitaCasaReinoAction,
} from "@/app/(dashboard)/casas-reino/actions"
import { fechaClaveBogota } from "@/lib/utils/agrupar-por-dia"
import { obtenerSemaforoVisitaCasaReino } from "@/lib/utils/semaforo-visita-casa-reino"
import {
  PLAZO_LIDER_DIAS_HABILES,
  PLAZO_VISITA_DIAS,
} from "@/lib/utils/dias-habiles"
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

function fechaHoraBogotaInput(value: string | null) {
  if (!value) return ""
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(value))
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? ""

  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`
}

function mostrarFechaHora(value: string) {
  return new Intl.DateTimeFormat("es-CO", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "America/Bogota",
  }).format(new Date(value))
}

type AgendarVisitaProps = {
  visitaId: string
  programadaPara: string | null
  fechaLimiteVigente: string
}

export function AgendarVisitaForm({
  visitaId,
  programadaPara,
  fechaLimiteVigente,
}: AgendarVisitaProps) {
  const router = useRouter()
  const hoy = fechaClaveBogota(new Date())
  const puedeAgendar = hoy <= fechaLimiteVigente
  const [abierto, setAbierto] = useState(false)
  const [fechaHora, setFechaHora] = useState(() =>
    fechaHoraBogotaInput(programadaPara)
  )
  const [error, setError] = useState("")
  const [mensaje, setMensaje] = useState("")
  const [isPending, startTransition] = useTransition()

  function guardar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setMensaje("")

    if (!fechaHora) {
      setError("Selecciona la fecha y hora de la visita.")
      return
    }

    startTransition(async () => {
      try {
        await agendarVisitaCasaReinoAction(visitaId, fechaHora)
        setAbierto(false)
        setMensaje("Visita agendada.")
        router.refresh()
      } catch (actionError) {
        setError(
          actionError instanceof Error
            ? actionError.message
            : "No se pudo agendar la visita."
        )
      }
    })
  }

  return (
    <div className="space-y-2">
      {!abierto ? (
        <button
          type="button"
          onClick={() => setAbierto(true)}
          disabled={!puedeAgendar}
          className="min-h-11 rounded-xl border border-amber-300 bg-amber-50 px-4 text-sm font-semibold text-amber-900 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {programadaPara ? "Reagendar" : "Agendar"}
        </button>
      ) : (
        <form
          onSubmit={guardar}
          className="flex flex-col gap-2 rounded-xl border border-stone-200 bg-stone-50 p-3 sm:flex-row sm:items-end"
        >
          <label className="flex-1 text-sm font-medium text-stone-800">
            Fecha y hora
            <input
              type="datetime-local"
              value={fechaHora}
              onChange={(event) => setFechaHora(event.target.value)}
              min={fechaHoraBogotaInput(new Date().toISOString())}
              max={`${fechaLimiteVigente}T23:59`}
              required
              className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm font-normal"
            />
          </label>
          <button
            type="submit"
            disabled={isPending}
            className="min-h-11 rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
          >
            {isPending ? "Guardando..." : "Guardar agenda"}
          </button>
          <button
            type="button"
            onClick={() => setAbierto(false)}
            disabled={isPending}
            className="min-h-11 rounded-xl border border-stone-300 px-4 text-sm font-semibold text-stone-700"
          >
            Cancelar
          </button>
        </form>
      )}
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
      {mensaje ? (
        <p role="status" className="text-sm text-emerald-700">
          {mensaje}
        </p>
      ) : null}
    </div>
  )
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
  const [notaAplazamiento, setNotaAplazamiento] = useState("")
  const [causa, setCausa] = useState<CausaNoVisita | "">("")
  const [error, setError] = useState("")
  const [mensaje, setMensaje] = useState("")
  const [isPending, startTransition] = useTransition()
  const [aplazando, startPostpone] = useTransition()
  const plazo = obtenerSemaforoVisitaCasaReino(visita)
  const visitaIncumplidaPorLider =
    visita.estado === "no_realizada" && visita.causa_no_visita === "lider"
  const fechaLimiteVigente = visitaIncumplidaPorLider
    ? visita.dias_extra_lider_hasta ?? visita.fecha_limite
    : visita.fecha_limite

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
    if (notaAplazamiento.replace(/\s/g, "").length < 5) {
      setError(
        "Escribe una nota de al menos 5 caracteres sin espacios para aplazar."
      )
      return
    }

    startPostpone(async () => {
      try {
        const nuevaFechaLimite = await aplazarVisitaCasaReinoAction(
          visita.id,
          notaAplazamiento
        )
        setMensaje(
          `Plazo ampliado ${PLAZO_VISITA_DIAS} días calendario. Nueva fecha límite: ${fechaLegible(nuevaFechaLimite)}.`
        )
        setNotaAplazamiento("")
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
      {visita.programada_para ? (
        <p className="mt-1 text-sm text-stone-700">
          Agendada para:{" "}
          <span className="font-semibold">
            {mostrarFechaHora(visita.programada_para)}
          </span>
        </p>
      ) : null}
      {visita.nota_aplazamiento ? (
        <p className="mt-1 text-sm text-stone-700">
          Nota del aplazamiento: {visita.nota_aplazamiento}
        </p>
      ) : null}
      {visitaIncumplidaPorLider && visita.dias_extra_lider_hasta ? (
        <p className="mt-1 text-sm text-stone-700">
          Plazo adicional obligatorio hasta:{" "}
          <span className="font-semibold">
            {fechaLegible(visita.dias_extra_lider_hasta)}
          </span>
        </p>
      ) : null}

      {visita.estado === "pendiente" ? (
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
      ) : (
        <p className="mt-5 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          La visita quedó pendiente por responsabilidad del líder. Registra la
          visita realizada para levantar el bloqueo.
        </p>
      )}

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
              Se asignarán {PLAZO_LIDER_DIAS_HABILES} días hábiles obligatorios y no se podrá
              continuar hasta realizar la visita.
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
        ) : visita.estado === "pendiente" ? (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <label className="flex-1 text-sm font-medium text-stone-800">
              Nota del aplazamiento (mínimo 5 caracteres sin espacios)
              <textarea
                value={notaAplazamiento}
                onChange={(event) => setNotaAplazamiento(event.target.value)}
                minLength={5}
                maxLength={2000}
                required
                rows={2}
                className="mt-1.5 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-normal"
              />
            </label>
            <button
              type="button"
              onClick={aplazar}
              disabled={aplazando || isPending}
              className="min-h-11 rounded-xl border border-amber-300 bg-amber-50 px-4 text-sm font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
            >
              {aplazando ? "Aplazando..." : "La persona aplazó"}
            </button>
          </div>
        ) : null}
      </div>

      <div className="mt-4">
        <AgendarVisitaForm
          visitaId={visita.id}
          programadaPara={visita.programada_para}
          fechaLimiteVigente={fechaLimiteVigente}
        />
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
