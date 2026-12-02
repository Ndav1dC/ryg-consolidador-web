"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react"
import {
  asignarPersonaAction,
  asignarPersonasEnLoteAction,
} from "@/app/(dashboard)/admin/personas/actions"
import { BotonEliminar } from "@/app/(dashboard)/personas/numeros-invalidos/boton-eliminar"
import {
  agruparPorDia,
  type FiltroDia,
} from "@/lib/utils/agrupar-por-dia"
import { normalizarEtapaAfirmador } from "@/lib/utils/etapa-afirmador"
import type { PersonaListItem } from "@/lib/data/personas"
import { ReactivarAfirmadaButton } from "./reactivar-afirmada-button"
import { ReactivarPersonaButton } from "./reactivar-persona-button"

export type Afirmador = {
  id: string
  nombre: string | null
  personas_asignadas: number
}

export type CasaReino = {
  id: string
  nombre: string
  lider_nombre: string | null
  personas_asignadas: number
}

type AssignmentChange = {
  updateAfirmador: boolean
  afirmadorId: string | null
  updateCasa: boolean
  casaReinoId: string | null
}

type Props = {
  personas: Array<PersonaListItem & { caso_especial?: boolean }>
  afirmadores: Afirmador[]
  casas: CasaReino[]
  esColaSinAsignar: boolean
  mostrarLiberadas: boolean
  mostrarAfirmadas: boolean
}

const filtrosDia: { valor: FiltroDia; etiqueta: string }[] = [
  { valor: "todos", etiqueta: "Todos" },
  { valor: "domingo", etiqueta: "Domingo" },
  { valor: "jueves", etiqueta: "Jueves" },
  { valor: "otros", etiqueta: "Otros días" },
]

function estadoLabel(estado: string | null) {
  if (estado === "consolidado") return "Registro histórico"
  if (estado === "activo") return "Activo"
  if (estado === "pendiente") return "Pendiente"
  if (estado === "nuevo") return "Nuevo"
  return "Sin estado"
}

function estadoClasses(estado: string | null) {
  if (estado === "consolidado") return "bg-stone-100 text-stone-700"
  if (estado === "activo") return "bg-sky-50 text-sky-800"
  if (estado === "pendiente") return "bg-amber-50 text-amber-800"
  if (estado === "nuevo") return "bg-violet-50 text-violet-800"
  return "bg-stone-100 text-stone-700"
}

function etapaLabel(etapa: number | null) {
  if (etapa == null) return "Sin etapa"
  const etapaNormalizada = normalizarEtapaAfirmador(etapa)
  if (etapaNormalizada === 1) return "Etapa 1 · Asignación"
  if (etapaNormalizada === 2) return "Etapa 2 · Llamadas"
  return "Etapa 3 · Acompañamiento"
}

type AssignmentValue = string | null | "__sin-cambio"

type AssignmentOption = {
  id: string
  nombre: string
  detalle: string
  cantidad: string
}

function opcionesDeAfirmadores(afirmadores: Afirmador[]): AssignmentOption[] {
  return afirmadores.map((afirmador) => ({
    id: afirmador.id,
    nombre: afirmador.nombre || "Afirmador sin nombre",
    detalle: "Afirmador",
    cantidad: `${afirmador.personas_asignadas} ${
      afirmador.personas_asignadas === 1
        ? "persona asignada"
        : "personas asignadas"
    }`,
  }))
}

function opcionesDeCasas(casas: CasaReino[]): AssignmentOption[] {
  return casas.map((casa) => ({
    id: casa.id,
    nombre: casa.nombre,
    detalle: `Líder responsable: ${casa.lider_nombre || "Sin líder asignado"}`,
    cantidad: `${casa.personas_asignadas} ${
      casa.personas_asignadas === 1 ? "persona" : "personas"
    }`,
  }))
}

function normalizarBusqueda(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es-CO")
}

function AssignmentSelector({
  id,
  label,
  value,
  options,
  currentName,
  canRemove,
  removalPrompt,
  onChange,
  onRemove,
  autoFocus = false,
  disabled = false,
  allowReset = false,
  onReset,
}: {
  id: string
  label: string
  value: AssignmentValue
  options: AssignmentOption[]
  currentName: string
  canRemove: boolean
  removalPrompt: string
  onChange: (value: string) => void
  onRemove: () => void
  autoFocus?: boolean
  disabled?: boolean
  allowReset?: boolean
  onReset?: () => void
}) {
  const [buscar, setBuscar] = useState("")
  const [confirmarQuitar, setConfirmarQuitar] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const filteredOptions = options.filter((option) =>
    normalizarBusqueda(`${option.nombre} ${option.detalle}`).includes(
      normalizarBusqueda(buscar)
    )
  )

  useEffect(() => {
    if (autoFocus) searchRef.current?.focus()
  }, [autoFocus])

  return (
    <section aria-labelledby={`${id}-label`} className="min-w-0">
      <label
        id={`${id}-label`}
        htmlFor={`${id}-search`}
        className="mb-1.5 block text-sm font-semibold text-stone-800"
      >
        {label}
      </label>
      <input
        ref={searchRef}
        id={`${id}-search`}
        type="search"
        value={buscar}
        onChange={(event) => setBuscar(event.target.value)}
        placeholder={`Buscar ${label.toLocaleLowerCase("es-CO")}`}
        disabled={disabled}
        className="min-h-11 w-full rounded-xl border border-stone-300 px-3 text-sm text-stone-800 outline-none focus:border-amber-500 disabled:bg-stone-100"
      />
      <div
        role="radiogroup"
        aria-labelledby={`${id}-label`}
        className="mt-2 max-h-[40vh] space-y-2 overflow-y-auto rounded-xl border border-stone-200 bg-stone-50 p-2"
      >
        {filteredOptions.map((option) => {
          const checked = value === option.id
          return (
            <label
              key={option.id}
              className={`flex min-h-[4.25rem] cursor-pointer items-center gap-3 rounded-xl border p-3 transition ${
                checked
                  ? "border-amber-500 bg-amber-50 ring-1 ring-amber-400"
                  : "border-stone-200 bg-white hover:border-amber-300"
              } focus-within:ring-2 focus-within:ring-amber-500 ${
                disabled ? "cursor-not-allowed opacity-60" : ""
              }`}
            >
              <input
                type="radio"
                name={id}
                value={option.id}
                checked={checked}
                onChange={() => onChange(option.id)}
                disabled={disabled}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                  checked
                    ? "border-amber-600 bg-amber-600 text-white"
                    : "border-stone-300 bg-white text-transparent"
                }`}
              >
                ✓
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-stone-900">
                  {option.nombre}
                </span>
                <span className="mt-0.5 block text-xs text-stone-600">
                  {option.detalle}
                </span>
                <span className="mt-0.5 block text-xs font-medium text-stone-700">
                  {option.cantidad}
                </span>
              </span>
            </label>
          )
        })}
        {filteredOptions.length === 0 ? (
          <p className="rounded-lg bg-white p-3 text-sm text-stone-500">
            No hay coincidencias.
          </p>
        ) : null}
      </div>
      <div className="mt-2 min-h-8">
        {confirmarQuitar ? (
          <div
            role="group"
            aria-label={`Confirmar quitar ${label}`}
            className="flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 px-3 py-2"
          >
            <p className="mr-auto text-sm font-medium text-amber-950">
              {removalPrompt}
            </p>
            <button
              type="button"
              onClick={() => {
                onRemove()
                setConfirmarQuitar(false)
              }}
              disabled={disabled}
              className="min-h-11 rounded-lg px-3 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
            >
              Sí
            </button>
            <button
              type="button"
              onClick={() => setConfirmarQuitar(false)}
              className="min-h-11 rounded-lg px-3 text-sm font-semibold text-stone-700 hover:bg-stone-100"
            >
              No
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            {allowReset && value !== "__sin-cambio" ? (
              <button
                type="button"
                onClick={onReset}
                disabled={disabled}
                className="min-h-11 text-xs font-semibold text-stone-600 underline underline-offset-2 hover:text-stone-900 disabled:opacity-50"
              >
                No cambiar
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setConfirmarQuitar(true)}
              disabled={disabled || !canRemove}
              className="min-h-11 text-xs font-semibold text-red-700 underline decoration-red-300 underline-offset-2 hover:text-red-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Quitar asignación
            </button>
          </div>
        )}
      </div>
      {value === "__sin-cambio" ? (
        <p className="mt-1 text-xs text-stone-500">
          Se conservará la asignación actual.
        </p>
      ) : null}
      {value === null && currentName !== "Sin asignar" ? (
        <p className="mt-1 text-xs text-stone-500">
          La asignación actual se quitará al guardar.
        </p>
      ) : null}
    </section>
  )
}

function asignarEtiqueta(
  afirmadorActual: string | null,
  casaActual: string | null,
  afirmadorId: AssignmentValue,
  casaReinoId: AssignmentValue,
  forzarValoresSeleccionados = false
): AssignmentChange | null {
  const updateAfirmador =
    afirmadorId !== "__sin-cambio" &&
    (forzarValoresSeleccionados || afirmadorId !== afirmadorActual)
  const updateCasa =
    casaReinoId !== "__sin-cambio" &&
    (forzarValoresSeleccionados || casaReinoId !== casaActual)
  const siguienteAfirmador =
    afirmadorId === "__sin-cambio" ? afirmadorActual : afirmadorId
  const siguienteCasa =
    casaReinoId === "__sin-cambio" ? casaActual : casaReinoId

  if (!updateAfirmador && !updateCasa) return null

  return {
    updateAfirmador,
    afirmadorId: updateAfirmador ? siguienteAfirmador : afirmadorActual,
    updateCasa,
    casaReinoId: updateCasa ? siguienteCasa : casaActual,
  }
}

export function AssignmentDialog({
  persona,
  afirmadores,
  casas,
  nombreAfirmador,
  nombreCasa,
  alGuardar,
  cerrar,
}: {
  persona: PersonaListItem
  afirmadores: Afirmador[]
  casas: CasaReino[]
  nombreAfirmador: string
  nombreCasa: string
  alGuardar: (afirmadorId: string | null, casaReinoId: string | null) => void
  cerrar: () => void
}) {
  const [afirmadorId, setAfirmadorId] = useState(
    persona.asignado_a_id
  )
  const [casaReinoId, setCasaReinoId] = useState(
    persona.casa_reino_id
  )
  const [mensaje, setMensaje] = useState("")
  const [error, setError] = useState("")
  const [guardado, setGuardado] = useState(false)
  const [guardando, startTransition] = useTransition()
  const router = useRouter()
  const dialogRef = useRef<HTMLElement>(null)
  const opcionesAfirmador = opcionesDeAfirmadores(afirmadores)
  const opcionesCasa = opcionesDeCasas(casas)
  const afirmadorSeleccionado =
    afirmadores.find((afirmador) => afirmador.id === afirmadorId)?.nombre ||
    "Afirmador sin nombre"
  const casaSeleccionada =
    casas.find((casa) => casa.id === casaReinoId)?.nombre || "Casa del Reino"
  const liderCasaSeleccionado =
    casas.find((casa) => casa.id === casaReinoId)?.lider_nombre ||
    "Sin líder asignado"
  const nombreAfirmadorActual = guardado
    ? afirmadorId
      ? afirmadorSeleccionado
      : "Sin asignar"
    : nombreAfirmador
  const nombreCasaActual = guardado
    ? casaReinoId
      ? casaSeleccionada
      : "Sin asignar"
    : nombreCasa
  const tieneCambioAfirmador =
    !guardado && afirmadorId !== persona.asignado_a_id
  const tieneCambioCasa = !guardado && casaReinoId !== persona.casa_reino_id
  const tieneCambios = tieneCambioAfirmador || tieneCambioCasa
  const removals = [
    ...(tieneCambioAfirmador && !afirmadorId
      ? [`Afirmador ${nombreAfirmador}`]
      : []),
    ...(tieneCambioCasa && !casaReinoId
      ? [`Casa del Reino ${nombreCasa}`]
      : []),
  ]
  const assignments = [
    ...(tieneCambioAfirmador && afirmadorId
      ? [`Afirmador ${afirmadorSeleccionado}`]
      : []),
    ...(tieneCambioCasa && casaReinoId ? [casaSeleccionada] : []),
  ]
  const resumenCambios = [
    removals.length
      ? `Se quitará la asignación de ${removals.join(" y ")}.`
      : "",
    assignments.length
      ? `Se asignará a ${assignments.join(" y a ")}.`
      : "",
  ]
    .filter(Boolean)
    .join(" ")

  function guardar() {
    setMensaje("")
    setError("")
    const change = asignarEtiqueta(
      persona.asignado_a_id,
      persona.casa_reino_id,
      afirmadorId,
      casaReinoId
    )

    if (!change) {
      setError("Selecciona al menos una asignación para actualizar.")
      return
    }

    startTransition(async () => {
      try {
        await asignarPersonaAction(persona.id, change)
        alGuardar(afirmadorId, casaReinoId)
        setGuardado(true)
        setMensaje("Asignación guardada.")
        router.refresh()
      } catch (actionError) {
        setError(
          actionError instanceof Error
            ? actionError.message
            : "No se pudo guardar la asignación."
        )
      }
    })
  }

  function cambiarAfirmador(value: string) {
    setAfirmadorId(value)
    setGuardado(false)
  }

  function cambiarCasa(value: string) {
    setCasaReinoId(value)
    setGuardado(false)
  }

  function quitarAfirmador() {
    setAfirmadorId(null)
    setGuardado(false)
  }

  function quitarCasa() {
    setCasaReinoId(null)
    setGuardado(false)
  }

  function manejarTeclado(event: React.KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape" && !guardando) {
      event.preventDefault()
      cerrar()
      return
    }

    if (event.key !== "Tab") return
    const elements = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(
        'input:not([disabled]), button:not([disabled])'
      )
    )
    const first = elements[0]
    const last = elements[elements.length - 1]

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last?.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first?.focus()
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/40 p-0 sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !guardando) cerrar()
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`dialog-title-${persona.id}`}
        onKeyDown={manejarTeclado}
        className="flex h-[92dvh] max-h-[95dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-stone-200 bg-white shadow-xl sm:h-auto sm:max-h-[90vh] sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-stone-100 px-5 py-4 sm:px-6">
          <div>
            <h2
              id={`dialog-title-${persona.id}`}
              className="text-lg font-bold text-stone-900"
            >
              Asignar persona
            </h2>
            <p className="mt-1 text-sm text-stone-600">
              {persona.nombre_completo}
            </p>
          </div>
          <button
            type="button"
            onClick={cerrar}
            disabled={guardando}
            aria-label="Cerrar panel de asignación"
            className="min-h-11 min-w-11 rounded-xl border border-stone-200 text-lg text-stone-600 hover:bg-stone-50"
          >
            ×
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 sm:px-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">
                Afirmador
              </p>
              <p className="mt-1 break-words text-base font-semibold text-stone-900">
                {nombreAfirmadorActual}
              </p>
            </div>
            <div className="rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-sky-800">
                Casa del Reino
              </p>
              <p className="mt-1 break-words text-base font-semibold text-stone-900">
                {nombreCasaActual}
              </p>
              <p className="mt-1 break-words text-xs text-stone-600">
                Líder responsable: {liderCasaSeleccionado}
              </p>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <AssignmentSelector
              id={`persona-${persona.id}-afirmador`}
              label="Afirmador"
              value={afirmadorId}
              options={opcionesAfirmador}
              currentName={nombreAfirmadorActual}
              canRemove={Boolean(afirmadorId)}
              removalPrompt={`¿Quitar a Afirmador ${afirmadorId ? afirmadorSeleccionado : nombreAfirmadorActual}?`}
              onChange={cambiarAfirmador}
              onRemove={quitarAfirmador}
              autoFocus
              disabled={guardando}
            />
            <AssignmentSelector
              id={`persona-${persona.id}-casa`}
              label="Casa del Reino"
              value={casaReinoId}
              options={opcionesCasa}
              currentName={nombreCasaActual}
              canRemove={Boolean(casaReinoId)}
              removalPrompt={`¿Quitar la asignación de Casa del Reino ${casaReinoId ? casaSeleccionada : nombreCasaActual}?`}
              onChange={cambiarCasa}
              onRemove={quitarCasa}
              disabled={guardando}
            />
          </div>
          {tieneCambios ? (
            <p
              aria-live="polite"
              className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-medium text-amber-950"
            >
              {resumenCambios}
            </p>
          ) : null}
        </div>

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

        <div className="sticky bottom-0 flex flex-col-reverse gap-2 border-t border-stone-200 bg-white px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
          <button
            type="button"
            onClick={cerrar}
            disabled={guardando}
            className="min-h-11 rounded-xl border border-stone-300 px-4 text-sm font-semibold text-stone-700 hover:bg-stone-50"
          >
            Cerrar
          </button>
          <button
            type="button"
            onClick={guardar}
            disabled={guardando || !tieneCambios}
            className="min-h-11 rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
          >
            {guardando ? "Guardando..." : "Guardar"}
          </button>
        </div>
      </section>
    </div>
  )
}

export function AsignarPersonaDesdeFicha({
  persona,
  afirmadores,
  casas,
}: {
  persona: PersonaListItem
  afirmadores: Afirmador[]
  casas: CasaReino[]
}) {
  const [personaActual, setPersonaActual] = useState(persona)
  const [abierto, setAbierto] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)

  function cerrar() {
    setAbierto(false)
    requestAnimationFrame(() => triggerRef.current?.focus())
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setAbierto(true)}
        className="inline-flex min-h-11 items-center justify-center rounded-2xl bg-amber-600 px-5 py-3 font-semibold text-white transition hover:bg-amber-700"
      >
        Asignar Casa del Reino
      </button>
      {abierto ? (
        <AssignmentDialog
          persona={personaActual}
          afirmadores={afirmadores}
          casas={casas}
          nombreAfirmador={
            afirmadores.find(
              (afirmador) => afirmador.id === personaActual.asignado_a_id
            )?.nombre || "Sin asignar"
          }
          nombreCasa={
            casas.find((casa) => casa.id === personaActual.casa_reino_id)
              ?.nombre || "Sin asignar"
          }
          alGuardar={(afirmadorId, casaReinoId) => {
            setPersonaActual((actual) => ({
              ...actual,
              asignado_a_id: afirmadorId,
              casa_reino_id: casaReinoId,
            }))
          }}
          cerrar={cerrar}
        />
      ) : null}
    </>
  )
}

export function PersonasDelegacion({
  personas,
  afirmadores,
  casas,
  esColaSinAsignar,
  mostrarLiberadas,
  mostrarAfirmadas,
}: Props) {
  const [personaActiva, setPersonaActiva] = useState<PersonaListItem | null>(
    null
  )
  const [filtroDia, setFiltroDia] = useState<FiltroDia>("todos")
  const [seleccionadas, setSeleccionadas] = useState<string[]>([])
  const [afirmadorLote, setAfirmadorLote] =
    useState<AssignmentValue>("__sin-cambio")
  const [casaLote, setCasaLote] = useState<AssignmentValue>("__sin-cambio")
  const [mensajeLote, setMensajeLote] = useState("")
  const [errorLote, setErrorLote] = useState("")
  const [asignandoLote, startTransition] = useTransition()
  const botonAsignacionRef = useRef<HTMLButtonElement>(null)
  const router = useRouter()
  const grupos = useMemo(
    () => agruparPorDia(personas, filtroDia),
    [personas, filtroDia]
  )
  const personasEnFiltroDia = grupos.reduce(
    (total, grupo) => total + grupo.personas.length,
    0
  )
  const afirmadoresPorId = useMemo(
    () =>
      new Map(
        afirmadores.map((afirmador) => [
          afirmador.id,
          afirmador.nombre || "Afirmador sin nombre",
        ])
      ),
    [afirmadores]
  )
  const casasPorId = useMemo(
    () => new Map(casas.map((casa) => [casa.id, casa.nombre])),
    [casas]
  )

  function toggleSeleccion(personaId: string) {
    setSeleccionadas((actuales) =>
      actuales.includes(personaId)
        ? actuales.filter((id) => id !== personaId)
        : [...actuales, personaId]
    )
  }

  function seleccionarGrupo(personaIds: string[]) {
    const todasSeleccionadas = personaIds.every((id) =>
      seleccionadas.includes(id)
    )
    setSeleccionadas((actuales) =>
      todasSeleccionadas
        ? actuales.filter((id) => !personaIds.includes(id))
        : [...new Set([...actuales, ...personaIds])]
    )
  }

  function asignarEnLote() {
    setMensajeLote("")
    setErrorLote("")

    if (!cambioLote) {
      setErrorLote("Elige un afirmador, una Casa del Reino o ambos.")
      return
    }

    startTransition(async () => {
      try {
        await asignarPersonasEnLoteAction(seleccionadas, cambioLote)
        setSeleccionadas([])
        setAfirmadorLote("__sin-cambio")
        setCasaLote("__sin-cambio")
        setMensajeLote("Asignación en lote guardada.")
        router.refresh()
      } catch (actionError) {
        setErrorLote(
          actionError instanceof Error
            ? actionError.message
            : "No se pudo guardar la asignación en lote."
        )
      }
    })
  }

  const nombreAfirmador = (id: string | null) =>
    id ? afirmadoresPorId.get(id) || "Afirmador" : "Sin asignar"
  const nombreCasa = (id: string | null) =>
    id ? casasPorId.get(id) || "Casa del Reino" : "Sin asignar"
  const cambioLote = asignarEtiqueta(
    null,
    null,
    afirmadorLote,
    casaLote,
    true
  )
  const cambiosDescriptivosLote = [
    ...(afirmadorLote !== "__sin-cambio"
      ? [
          afirmadorLote
            ? `Afirmador ${nombreAfirmador(afirmadorLote)}`
            : "quitar la asignación de Afirmador",
        ]
      : []),
    ...(casaLote !== "__sin-cambio"
      ? [
          casaLote
            ? `Casa del Reino ${nombreCasa(casaLote)}`
            : "quitar la asignación de Casa del Reino",
        ]
      : []),
  ]
  const resumenLote = cambiosDescriptivosLote.length
    ? `Se aplicará a ${seleccionadas.length} ${
        seleccionadas.length === 1 ? "persona" : "personas"
      }: ${cambiosDescriptivosLote.join(" y ")}.`
    : ""
  const idsSeleccionados = new Set(seleccionadas)
  const personasSeleccionadas = personas.filter((persona) =>
    idsSeleccionados.has(persona.id)
  )

  function cerrarDialogo() {
    setPersonaActiva(null)
    requestAnimationFrame(() => botonAsignacionRef.current?.focus())
  }

  function actualizarPersonaAsignada(
    afirmadorId: string | null,
    casaReinoId: string | null
  ) {
    setPersonaActiva((actual) =>
      actual
        ? {
            ...actual,
            asignado_a_id: afirmadorId,
            casa_reino_id: casaReinoId,
          }
        : actual
    )
  }

  function renderCard(
    persona: PersonaListItem & { caso_especial?: boolean }
  ) {
    return (
      <article
        key={persona.id}
        className="flex h-full min-w-0 flex-col rounded-2xl border border-stone-200 bg-white p-4 shadow-sm"
      >
        <div className="flex min-w-0 flex-1 items-start gap-3">
          {esColaSinAsignar ? (
            <div className="mt-1 flex shrink-0 items-start">
              <input
                type="checkbox"
                checked={seleccionadas.includes(persona.id)}
                onChange={() => toggleSeleccion(persona.id)}
                aria-label={`Seleccionar a ${persona.nombre_completo}`}
                className="h-5 w-5 shrink-0 rounded border-stone-300 text-amber-600 focus:ring-amber-600"
              />
            </div>
          ) : null}
          <div className="flex h-full min-w-0 flex-1 flex-col">
            <div className="flex min-w-0 flex-col gap-3">
              <div className="min-w-0">
                <h3 className="break-words text-base font-semibold leading-6 text-stone-900">
                  {persona.nombre_completo}
                </h3>
                <p className="mt-1 break-words text-sm text-stone-600">
                  {persona.celular || "Sin teléfono"}
                </p>
              </div>
              <div className="flex min-w-0 flex-wrap gap-2">
                <span className={`max-w-full break-words rounded-full px-3 py-1.5 text-xs font-semibold ${estadoClasses(persona.estado_consolidacion)}`}>
                  {estadoLabel(persona.estado_consolidacion)}
                </span>
                <span className="max-w-full break-words rounded-full bg-stone-100 px-3 py-1.5 text-xs font-semibold text-stone-700">
                  {etapaLabel(persona.etapa_actual)}
                </span>
                <span className={`max-w-full break-words rounded-full px-3 py-1.5 text-xs font-semibold ${persona.asignado_a_id ? "bg-stone-100 text-stone-700" : "bg-amber-50 text-amber-800"}`}>
                  Afirmador: {nombreAfirmador(persona.asignado_a_id)}
                </span>
                <span className={`max-w-full break-words rounded-full px-3 py-1.5 text-xs font-semibold ${persona.casa_reino_id ? "bg-stone-100 text-stone-700" : "bg-amber-50 text-amber-800"}`}>
                  Casa del Reino: {nombreCasa(persona.casa_reino_id)}
                </span>
                {persona.numero_invalido ? (
                  <span className="max-w-full break-words rounded-full bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700">
                    Celular inválido
                  </span>
                ) : null}
                {persona.caso_especial ? (
                  <span className="max-w-full break-words rounded-full bg-orange-100 px-3 py-1.5 text-xs font-semibold text-orange-900">
                    Caso especial
                  </span>
                ) : null}
                {persona.afirmada_at ? (
                 <span className="max-w-full break-words rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-semibold text-emerald-900">
                   Afirmada
                 </span>
                ) : null}
              </div>
            </div>
            {persona.afirmada_at ? (
              <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">
                Persona afirmada en una Casa del Reino.
              </p>
            ) : null}
            {persona.liberada_at ? (
              <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                Liberada: {persona.motivo_liberacion || "Motivo no registrado"}
              </p>
            ) : null}
            <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-stone-100 pt-4">
              {!persona.liberada_at && !persona.afirmada_at ? (
                <button
                  type="button"
                  onClick={(event) => {
                    botonAsignacionRef.current = event.currentTarget
                    setPersonaActiva(persona)
                  }}
                  className="min-h-11 max-w-full rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white hover:bg-amber-700"
                >
                  Asignar
                </button>
              ) : null}
              <Link
                href={`/personas/${persona.id}`}
                className="inline-flex min-h-11 max-w-full items-center justify-center rounded-xl bg-stone-900 px-4 text-sm font-semibold text-white hover:bg-stone-700"
              >
                Abrir ficha
              </Link>
              {persona.afirmada_at ? (
                <ReactivarAfirmadaButton personaId={persona.id} />
              ) : persona.liberada_at ? (
                <ReactivarPersonaButton personaId={persona.id} />
              ) : (
                <BotonEliminar
                  personaId={persona.id}
                  nombrePersona={persona.nombre_completo}
                />
              )}
            </div>
          </div>
        </div>
      </article>
    )
  }

  return (
    <div className="space-y-5">
      {esColaSinAsignar ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
          <p className="mb-3 text-sm font-semibold text-stone-800">
            Filtrar por día de llegada
          </p>
          <div className="flex flex-wrap gap-2">
            {filtrosDia.map((filtro) => (
              <button
                key={filtro.valor}
                type="button"
                onClick={() => setFiltroDia(filtro.valor)}
                aria-pressed={filtroDia === filtro.valor}
                className={`min-h-11 rounded-full border px-4 text-sm font-semibold ${
                  filtroDia === filtro.valor
                    ? "border-stone-900 bg-stone-900 text-white"
                    : "border-stone-200 bg-white text-stone-700 hover:border-amber-400"
                }`}
              >
                {filtro.etiqueta}
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs text-stone-500">
            {personasEnFiltroDia} de {personas.length} personas en el filtro seleccionado.
          </p>
        </div>
      ) : null}

      {personas.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white px-5 py-12 text-center">
          <p className="font-semibold text-stone-900">
            {mostrarAfirmadas
              ? "No hay personas afirmadas"
              : mostrarLiberadas
                ? "No hay personas liberadas"
                : "No se encontraron personas"}
          </p>
          <p className="mt-2 text-sm text-stone-500">
            Prueba con otra búsqueda o limpia los filtros.
          </p>
        </div>
      ) : esColaSinAsignar ? (
        <div className="space-y-5">
          {grupos.map((grupo) => {
            const idsGrupo = grupo.personas.map((persona) => persona.id)
            const todoSeleccionado =
              idsGrupo.length > 0 &&
              idsGrupo.every((id) => seleccionadas.includes(id))
            return (
              <section key={grupo.fecha} aria-label={`Personas recibidas ${grupo.etiqueta}`}>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-base font-semibold text-stone-900">
                    {grupo.etiqueta} · {grupo.personas.length}{" "}
                    {grupo.personas.length === 1 ? "persona" : "personas"}
                  </h3>
                  <button
                    type="button"
                    onClick={() => seleccionarGrupo(idsGrupo)}
                    className="min-h-11 rounded-xl border border-stone-300 bg-white px-3 text-sm font-semibold text-stone-700 hover:bg-stone-50"
                  >
                    {todoSeleccionado ? "Quitar selección del grupo" : "Seleccionar todo el grupo"}
                  </button>
                </div>
                <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {grupo.personas.map((persona) => renderCard(persona))}
                </div>
              </section>
            )
          })}
          {grupos.length === 0 ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-600">
              No hay personas en este filtro de día.
            </div>
          ) : null}
        </div>
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {personas.map((persona) => renderCard(persona))}
        </div>
      )}

      {mensajeLote ? (
        <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
          {mensajeLote}
        </p>
      ) : null}
      {errorLote ? (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
          {errorLote}
        </p>
      ) : null}

      {esColaSinAsignar && seleccionadas.length > 0 ? (
        <div className="fixed inset-x-0 bottom-0 z-40 max-h-[88dvh] overflow-y-auto border-t border-stone-200 bg-white p-3 shadow-[0_-8px_24px_rgba(28,25,23,0.12)] sm:p-4">
          <div className="mx-auto grid max-w-7xl gap-3 sm:grid-cols-2">
            <p className="text-sm font-semibold text-stone-900 sm:col-span-2">
              {seleccionadas.length} seleccionadas
            </p>
            <AssignmentSelector
              id="lote-afirmador"
              label="Afirmador"
              value={afirmadorLote}
              options={opcionesDeAfirmadores(afirmadores)}
              currentName="Sin cambios"
              canRemove={
                afirmadorLote !== "__sin-cambio"
                  ? Boolean(afirmadorLote)
                  : personasSeleccionadas.some(
                      (persona) => Boolean(persona.asignado_a_id)
                    )
              }
              removalPrompt={`¿Quitar la asignación de Afirmador a ${seleccionadas.length} ${
                seleccionadas.length === 1 ? "persona" : "personas"
              } seleccionadas?`}
              onChange={setAfirmadorLote}
              onRemove={() => setAfirmadorLote(null)}
              allowReset
              onReset={() => setAfirmadorLote("__sin-cambio")}
            />
            <AssignmentSelector
              id="lote-casa"
              label="Casa del Reino"
              value={casaLote}
              options={opcionesDeCasas(casas)}
              currentName="Sin cambios"
              canRemove={
                casaLote !== "__sin-cambio"
                  ? Boolean(casaLote)
                  : personasSeleccionadas.some(
                      (persona) => Boolean(persona.casa_reino_id)
                    )
              }
              removalPrompt={`¿Quitar la asignación de Casa del Reino a ${seleccionadas.length} ${
                seleccionadas.length === 1 ? "persona" : "personas"
              } seleccionadas?`}
              onChange={setCasaLote}
              onRemove={() => setCasaLote(null)}
              allowReset
              onReset={() => setCasaLote("__sin-cambio")}
            />
            {resumenLote ? (
              <p
                aria-live="polite"
                className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-medium text-amber-950 sm:col-span-2"
              >
                {resumenLote}
              </p>
            ) : null}
            {errorLote ? (
              <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800 sm:col-span-2">
                {errorLote}
              </p>
            ) : null}
            {mensajeLote ? (
              <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800 sm:col-span-2">
                {mensajeLote}
              </p>
            ) : null}
            <button
              type="button"
              onClick={asignarEnLote}
              disabled={asignandoLote || !cambioLote}
              className="min-h-11 rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-60 sm:col-span-2"
            >
              {asignandoLote
                ? "Asignando..."
                : "Guardar asignación en lote"}
            </button>
          </div>
        </div>
      ) : null}

      {personaActiva ? (
        <AssignmentDialog
          persona={personaActiva}
          afirmadores={afirmadores}
          casas={casas}
          nombreAfirmador={nombreAfirmador(personaActiva.asignado_a_id)}
          nombreCasa={nombreCasa(personaActiva.casa_reino_id)}
          alGuardar={actualizarPersonaAsignada}
          cerrar={cerrarDialogo}
        />
      ) : null}
    </div>
  )
}
