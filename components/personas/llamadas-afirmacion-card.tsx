"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import type { FormEvent } from "react"
import {
  liberarPersonaAction,
  registrarLlamadaAction,
} from "@/app/(dashboard)/personas/[id]/actions"
import {
  diasCalendarioBogota,
  fechaClaveBogota,
} from "@/lib/utils/agrupar-por-dia"
import type { LlamadaAfirmacionItem } from "@/lib/data/personas"

type Props = {
  personaId: string
  asignadoAt: string | null
  llamadas: LlamadaAfirmacionItem[]
}

type ResultadoLlamada = "contesto" | "no_contesto" | "numero_invalido"

const MOTIVOS = [
  {
    valor: "no_volvio_servicio_sin_contacto_amigo",
    etiqueta: "No volvió al servicio y no se contactó a un amigo",
  },
  { valor: "numero_invalido", etiqueta: "Número inválido" },
  { valor: "rechazo", etiqueta: "Rechazó continuar" },
  { valor: "otro", etiqueta: "Otro" },
]

export function LlamadasAfirmacionCard({
  personaId,
  asignadoAt,
  llamadas,
}: Props) {
  const [llamadasLocales, setLlamadasLocales] = useState<
    LlamadaAfirmacionItem[]
  >([])
  const [resultado, setResultado] =
    useState<ResultadoLlamada>("no_contesto")
  const [notas, setNotas] = useState("")
  const [notaIntentada, setNotaIntentada] = useState(false)
  const [motivo, setMotivo] = useState("")
  const [detalleOtro, setDetalleOtro] = useState("")
  const [mensaje, setMensaje] = useState("")
  const [error, setError] = useState("")
  const [registrando, startTransition] = useTransition()
  const [liberando, startLiberation] = useTransition()
  const router = useRouter()

  const historial = useMemo(() => {
    const registros = new Map(
      [...llamadas, ...llamadasLocales].map((llamada) => [
        llamada.id,
        llamada,
      ])
    )
    return [...registros.values()].sort(
      (a, b) =>
        new Date(b.realizada_at).getTime() -
        new Date(a.realizada_at).getTime()
    )
  }, [llamadas, llamadasLocales])

  const ahora = new Date()
  const dia = asignadoAt
    ? diasCalendarioBogota(asignadoAt, ahora) + 1
    : null
  const fechaHoy = fechaClaveBogota(ahora)
  const llamadasHoy = useMemo(
    () =>
      historial.filter(
        (llamada) => fechaClaveBogota(llamada.realizada_at) === fechaHoy
      ),
    [historial, fechaHoy]
  )
  const notaCaracteres = notas.replace(/\s/g, "").length
  const notaValida = notaCaracteres >= 5
  const yaContesto = historial.some((llamada) => llamada.contesto)
  const puedeLlamar =
    Boolean(asignadoAt) &&
    dia !== null &&
    dia >= 1 &&
    dia <= 3 &&
    !yaContesto &&
    llamadasHoy.length < 2
  const puedeLiberar =
    Boolean(asignadoAt) &&
    dia !== null &&
    dia > 3 &&
    !yaContesto

  function registrarLlamada(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMensaje("")
    setError("")
    setNotaIntentada(true)
    if (!notaValida) {
      setError("La nota debe tener al menos 5 caracteres sin contar espacios.")
      return
    }

    startTransition(async () => {
      try {
        const nuevaLlamada = await registrarLlamadaAction(
          personaId,
          resultado,
          notas
        )
        if (resultado === "numero_invalido") {
          router.push("/personas/numeros-invalidos")
          return
        }
        setLlamadasLocales((actuales) => [...actuales, nuevaLlamada])
        setMensaje(
          resultado === "contesto"
            ? "Llamada registrada. La etapa de llamada quedó completa."
            : "Llamada registrada."
        )
        setNotas("")
        setNotaIntentada(false)
        router.refresh()
      } catch (actionError) {
        setError(
          actionError instanceof Error
            ? actionError.message
            : "No se pudo registrar la llamada."
        )
      }
    })
  }

  function liberarPersona(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMensaje("")
    setError("")
    startLiberation(async () => {
      try {
        await liberarPersonaAction(personaId, motivo, detalleOtro)
        setMensaje("Persona liberada. Su historial se conserva.")
        router.refresh()
      } catch (actionError) {
        setError(
          actionError instanceof Error
            ? actionError.message
            : "No se pudo liberar a la persona."
        )
      }
    })
  }

  return (
    <section className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-stone-900">Llamadas</h3>
          <p className="mt-1 text-sm text-stone-600">
            {dia !== null && dia >= 1 && dia <= 3
              ? `Día ${dia} de 3 desde la asignación`
              : dia !== null && dia > 3
                ? "Terminó el plazo de tres días"
                : "Pendiente de fecha de asignación"}
          </p>
        </div>
        <span className="rounded-full bg-stone-100 px-3 py-1.5 text-sm font-semibold text-stone-700">
          Hoy: {llamadasHoy.length}/2
        </span>
      </div>

      {yaContesto ? (
        <div className="mt-4 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800">
          La persona contestó. La etapa de llamada está completa.
        </div>
      ) : puedeLlamar ? (
        <form onSubmit={registrarLlamada} className="mt-4 space-y-4">
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-stone-800">
              Resultado
            </legend>
            <div className="grid gap-2 sm:grid-cols-3">
              <label className="flex min-h-11 items-center gap-2 rounded-xl border border-stone-200 px-3 text-sm text-stone-700">
                <input
                  type="radio"
                  name="resultado-llamada"
                  value="contesto"
                  checked={resultado === "contesto"}
                  onChange={() => setResultado("contesto")}
                  className="h-4 w-4 accent-amber-600"
                />
                Contestó
              </label>
              <label className="flex min-h-11 items-center gap-2 rounded-xl border border-stone-200 px-3 text-sm text-stone-700">
                <input
                  type="radio"
                  name="resultado-llamada"
                  value="no_contesto"
                  checked={resultado === "no_contesto"}
                  onChange={() => setResultado("no_contesto")}
                  className="h-4 w-4 accent-amber-600"
                />
                No contestó
              </label>
              <label className="flex min-h-11 items-center gap-2 rounded-xl border border-stone-200 px-3 text-sm text-stone-700">
                <input
                  type="radio"
                  name="resultado-llamada"
                  value="numero_invalido"
                  checked={resultado === "numero_invalido"}
                  onChange={() => setResultado("numero_invalido")}
                  className="h-4 w-4 accent-amber-600"
                />
                Número inválido o equivocado
              </label>
            </div>
          </fieldset>
          <label className="block text-sm font-semibold text-stone-800">
            Nota <span className="text-red-600" aria-hidden="true">*</span>
            <textarea
              value={notas}
              onChange={(event) => {
                setNotas(event.target.value)
                setError("")
              }}
              onBlur={() => setNotaIntentada(true)}
              aria-required="true"
              aria-invalid={notaIntentada && !notaValida}
              aria-describedby="nota-llamada-contador nota-llamada-error"
              maxLength={2000}
              rows={3}
              placeholder="Escribe una nota de al menos 5 caracteres, sin contar espacios."
              className="mt-1.5 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-normal text-stone-800"
            />
            <span
              id="nota-llamada-contador"
              className="mt-1 block text-xs font-normal text-stone-500"
            >
              {notaCaracteres}/5 caracteres mínimos (sin espacios) ·{" "}
              {notas.length}/2000
            </span>
            <span
              id="nota-llamada-error"
              aria-live="polite"
              className="mt-1 block min-h-5 text-xs font-normal text-red-700"
            >
              {notaIntentada && !notaValida
                ? "Escribe al menos 5 caracteres sin contar espacios."
                : ""}
            </span>
          </label>
          <button
            type="submit"
            disabled={registrando}
            className="min-h-11 rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
          >
            {registrando ? "Registrando..." : "Registrar llamada"}
          </button>
        </form>
      ) : (
        <p className="mt-4 rounded-2xl bg-stone-50 p-4 text-sm text-stone-700">
          {dia !== null && dia > 3
            ? "No se pueden registrar más llamadas porque terminó el plazo."
            : llamadasHoy.length >= 2
              ? "Ya se registraron las dos llamadas permitidas para hoy."
              : "No hay una fecha de asignación válida para registrar llamadas."}
        </p>
      )}

      {puedeLiberar ? (
        <form
          onSubmit={liberarPersona}
          className="mt-5 space-y-3 border-t border-stone-100 pt-5"
        >
          <h4 className="font-semibold text-stone-900">
            Liberar persona
          </h4>
          <label className="block text-sm font-semibold text-stone-800">
            Motivo obligatorio
            <select
              value={motivo}
              onChange={(event) => setMotivo(event.target.value)}
              required
              className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm font-normal text-stone-800"
            >
              <option value="" disabled>
                Selecciona un motivo
              </option>
              {MOTIVOS.map((opcion) => (
                <option key={opcion.valor} value={opcion.valor}>
                  {opcion.etiqueta}
                </option>
              ))}
            </select>
          </label>
          {motivo === "otro" ? (
            <label className="block text-sm font-semibold text-stone-800">
              Detalle
              <textarea
                value={detalleOtro}
                onChange={(event) => setDetalleOtro(event.target.value)}
                maxLength={500}
                required
                rows={2}
                className="mt-1.5 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-normal text-stone-800"
              />
            </label>
          ) : null}
          <p className="text-xs leading-5 text-stone-500">
            La persona saldrá de las listas activas; las llamadas y los
            seguimientos existentes se conservarán.
          </p>
          <button
            type="submit"
            disabled={liberando || !motivo}
            className="min-h-11 rounded-xl border border-amber-300 bg-amber-50 px-4 text-sm font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
          >
            {liberando ? "Liberando..." : "Liberar"}
          </button>
        </form>
      ) : null}

      {historial.length > 0 ? (
        <div className="mt-5 border-t border-stone-100 pt-4">
          <h4 className="text-sm font-semibold text-stone-800">
            Historial de llamadas
          </h4>
          <ul className="mt-2 space-y-2">
            {historial.map((llamada) => (
              <li
                key={llamada.id}
                className="rounded-xl bg-stone-50 px-3 py-2 text-sm text-stone-700"
              >
                <span className="font-semibold">
                  {llamada.contesto ? "Contestó" : "No contestó"}
                </span>
                <span className="ml-2 text-xs text-stone-500">
                  {new Intl.DateTimeFormat("es-CO", {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: "America/Bogota",
                  }).format(new Date(llamada.realizada_at))}
                </span>
                {llamada.notas ? (
                  <p className="mt-1 whitespace-pre-wrap text-xs">
                    {llamada.notas}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {mensaje ? (
        <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
          {mensaje}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      ) : null}
    </section>
  )
}
