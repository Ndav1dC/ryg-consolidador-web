"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo, useState, useTransition } from "react"
import {
  asignarPersonaAction,
  asignarPersonasEnLoteAction,
} from "@/app/(dashboard)/admin/personas/actions"
import { BotonEliminar } from "@/app/(dashboard)/personas/numeros-invalidos/boton-eliminar"
import {
  agruparPorDia,
  type FiltroDia,
} from "@/lib/utils/agrupar-por-dia"
import type { PersonaListItem } from "@/lib/data/personas"
import { ReactivarPersonaButton } from "./reactivar-persona-button"

type Afirmador = {
  id: string
  nombre: string | null
}

type CasaReino = {
  id: string
  nombre: string
}

type AssignmentChange = {
  updateAfirmador: boolean
  afirmadorId: string | null
  updateCasa: boolean
  casaReinoId: string | null
}

type Props = {
  personas: PersonaListItem[]
  afirmadores: Afirmador[]
  casas: CasaReino[]
  esColaSinAsignar: boolean
  mostrarLiberadas: boolean
}

const filtrosDia: { valor: FiltroDia; etiqueta: string }[] = [
  { valor: "todos", etiqueta: "Todos" },
  { valor: "domingo", etiqueta: "Domingo" },
  { valor: "jueves", etiqueta: "Jueves" },
  { valor: "otros", etiqueta: "Otros días" },
]

function estadoLabel(estado: string | null) {
  if (estado === "consolidado") return "Consolidado"
  if (estado === "activo") return "Activo"
  if (estado === "pendiente") return "Pendiente"
  if (estado === "nuevo") return "Nuevo"
  return "Sin estado"
}

function estadoClasses(estado: string | null) {
  if (estado === "consolidado") return "bg-emerald-50 text-emerald-800"
  if (estado === "activo") return "bg-sky-50 text-sky-800"
  if (estado === "pendiente") return "bg-amber-50 text-amber-800"
  if (estado === "nuevo") return "bg-violet-50 text-violet-800"
  return "bg-stone-100 text-stone-700"
}

function etapaLabel(etapa: number | null) {
  if (etapa == null) return "Sin etapa"
  if (etapa <= 1) return "Etapa 1 · Primera llamada"
  if (etapa === 2) return "Etapa 2 · Asistencia"
  if (etapa === 3) return "Etapa 3 · Casa"
  if (etapa === 4) return "Etapa 4 · Discipulado"
  return "Etapa 5 · Consolidación"
}

function asignarEtiqueta(
  afirmadorActual: string | null,
  casaActual: string | null,
  afirmadorId: string,
  casaReinoId: string
): AssignmentChange | null {
  const updateAfirmador = afirmadorId !== "__sin-cambio"
  const updateCasa = casaReinoId !== "__sin-cambio"

  if (!updateAfirmador && !updateCasa) return null

  return {
    updateAfirmador,
    afirmadorId:
      updateAfirmador
        ? afirmadorId === "__quitar"
          ? null
          : afirmadorId
        : afirmadorActual,
    updateCasa,
    casaReinoId:
      updateCasa
        ? casaReinoId === "__quitar"
          ? null
          : casaReinoId
        : casaActual,
  }
}

function AssignmentDialog({
  persona,
  afirmadores,
  casas,
  nombreAfirmador,
  nombreCasa,
  cerrar,
}: {
  persona: PersonaListItem
  afirmadores: Afirmador[]
  casas: CasaReino[]
  nombreAfirmador: string
  nombreCasa: string
  cerrar: () => void
}) {
  const [buscarAfirmador, setBuscarAfirmador] = useState("")
  const [buscarCasa, setBuscarCasa] = useState("")
  const [afirmadorId, setAfirmadorId] = useState(
    persona.asignado_a_id ?? "__quitar"
  )
  const [casaReinoId, setCasaReinoId] = useState(
    persona.casa_reino_id ?? "__quitar"
  )
  const [mensaje, setMensaje] = useState("")
  const [error, setError] = useState("")
  const [guardando, startTransition] = useTransition()
  const router = useRouter()
  const afirmadoresFiltrados = afirmadores.filter((afirmador) =>
    (afirmador.nombre || "")
      .toLocaleLowerCase("es-CO")
      .includes(buscarAfirmador.toLocaleLowerCase("es-CO"))
  )
  const casasFiltradas = casas.filter((casa) =>
    casa.nombre
      .toLocaleLowerCase("es-CO")
      .includes(buscarCasa.toLocaleLowerCase("es-CO"))
  )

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/40 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !guardando) cerrar()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={`dialog-title-${persona.id}`}
        onKeyDown={(event) => {
          if (event.key === "Escape" && !guardando) cerrar()
        }}
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-stone-200 bg-white p-5 shadow-xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-4">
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

        <div className="mt-5 space-y-5">
          <div>
            <label
              htmlFor={`search-affirmers-${persona.id}`}
              className="mb-1.5 block text-sm font-semibold text-stone-800"
            >
              Afirmador
            </label>
            <input
              id={`search-affirmers-${persona.id}`}
              value={buscarAfirmador}
              onChange={(event) => setBuscarAfirmador(event.target.value)}
              placeholder="Buscar afirmador"
              autoFocus
              className="mb-2 min-h-11 w-full rounded-xl border border-stone-300 px-3 text-sm text-stone-800"
            />
            <select
              aria-label="Elegir afirmador"
              value={afirmadorId}
              onChange={(event) => setAfirmadorId(event.target.value)}
              className="min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm text-stone-800"
            >
              <option value="__quitar">Quitar asignación</option>
              {afirmadoresFiltrados.map((afirmador) => (
                <option key={afirmador.id} value={afirmador.id}>
                  {afirmador.nombre || "Afirmador sin nombre"}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-stone-500">
              Actual: {nombreAfirmador}
            </p>
          </div>

          <div>
            <label
              htmlFor={`search-houses-${persona.id}`}
              className="mb-1.5 block text-sm font-semibold text-stone-800"
            >
              Casa del Reino
            </label>
            <input
              id={`search-houses-${persona.id}`}
              value={buscarCasa}
              onChange={(event) => setBuscarCasa(event.target.value)}
              placeholder="Buscar Casa del Reino"
              className="mb-2 min-h-11 w-full rounded-xl border border-stone-300 px-3 text-sm text-stone-800"
            />
            <select
              aria-label="Elegir Casa del Reino"
              value={casaReinoId}
              onChange={(event) => setCasaReinoId(event.target.value)}
              className="min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm text-stone-800"
            >
              <option value="__quitar">Quitar asignación</option>
              {casasFiltradas.map((casa) => (
                <option key={casa.id} value={casa.id}>
                  {casa.nombre}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-stone-500">
              Actual: {nombreCasa}
            </p>
          </div>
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

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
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
            disabled={guardando}
            className="min-h-11 rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
          >
            {guardando ? "Guardando..." : "Guardar"}
          </button>
        </div>
      </section>
    </div>
  )
}

export function PersonasDelegacion({
  personas,
  afirmadores,
  casas,
  esColaSinAsignar,
  mostrarLiberadas,
}: Props) {
  const [personaActiva, setPersonaActiva] = useState<PersonaListItem | null>(
    null
  )
  const [filtroDia, setFiltroDia] = useState<FiltroDia>("todos")
  const [seleccionadas, setSeleccionadas] = useState<string[]>([])
  const [afirmadorLote, setAfirmadorLote] = useState("__sin-cambio")
  const [casaLote, setCasaLote] = useState("__sin-cambio")
  const [mensajeLote, setMensajeLote] = useState("")
  const [errorLote, setErrorLote] = useState("")
  const [asignandoLote, startTransition] = useTransition()
  const router = useRouter()
  const grupos = useMemo(
    () => agruparPorDia(personas, filtroDia),
    [personas, filtroDia]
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
    const change = asignarEtiqueta(
      null,
      null,
      afirmadorLote,
      casaLote
    )

    if (!change) {
      setErrorLote("Elige un afirmador, una Casa del Reino o ambos.")
      return
    }

    startTransition(async () => {
      try {
        await asignarPersonasEnLoteAction(seleccionadas, change)
        setSeleccionadas([])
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

  function renderCard(persona: PersonaListItem) {
    return (
      <article
        key={persona.id}
        className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm"
      >
        <div className="flex items-start gap-3">
          {esColaSinAsignar ? (
            <input
              type="checkbox"
              checked={seleccionadas.includes(persona.id)}
              onChange={() => toggleSeleccion(persona.id)}
              aria-label={`Seleccionar a ${persona.nombre_completo}`}
              className="mt-1 h-5 w-5 shrink-0 rounded border-stone-300 text-amber-600 focus:ring-amber-600"
            />
          ) : null}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="break-words font-semibold text-stone-900">
                  {persona.nombre_completo}
                </h3>
                <p className="mt-1 text-sm text-stone-600">
                  {persona.celular || "Sin teléfono"}
                </p>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${estadoClasses(persona.estado_consolidacion)}`}>
                {estadoLabel(persona.estado_consolidacion)}
              </span>
            </div>

            <p className="mt-3 text-xs font-medium text-stone-600">
              {etapaLabel(persona.etapa_actual)}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${persona.asignado_a_id ? "bg-stone-100 text-stone-700" : "bg-amber-50 text-amber-800"}`}>
                Afirmador: {nombreAfirmador(persona.asignado_a_id)}
              </span>
              <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${persona.casa_reino_id ? "bg-stone-100 text-stone-700" : "bg-amber-50 text-amber-800"}`}>
                Casa del Reino: {nombreCasa(persona.casa_reino_id)}
              </span>
            </div>
            {persona.liberada_at ? (
              <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                Liberada: {persona.motivo_liberacion || "Motivo no registrado"}
              </p>
            ) : null}
            {persona.numero_invalido ? (
              <p className="mt-2 text-xs font-medium text-red-700">
                Celular marcado como inválido
              </p>
            ) : null}
            <div className="mt-4 flex flex-col gap-2 border-t border-stone-100 pt-4 sm:flex-row">
              {!persona.liberada_at ? (
                <button
                  type="button"
                  onClick={() => setPersonaActiva(persona)}
                  className="min-h-11 rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white hover:bg-amber-700"
                >
                  Asignar
                </button>
              ) : null}
              <Link
                href={`/personas/${persona.id}`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-stone-900 px-4 text-sm font-semibold text-white hover:bg-stone-700"
              >
                Abrir ficha
              </Link>
              {persona.liberada_at ? (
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
        </div>
      ) : null}

      {personas.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white px-5 py-12 text-center">
          <p className="font-semibold text-stone-900">
            {mostrarLiberadas ? "No hay personas liberadas" : "No se encontraron personas"}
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
                <div className="grid gap-3 lg:grid-cols-2">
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
        <div className="grid gap-3 lg:grid-cols-2">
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
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-200 bg-white p-3 shadow-[0_-8px_24px_rgba(28,25,23,0.12)] sm:p-4">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 sm:flex-row sm:items-end">
            <p className="shrink-0 text-sm font-semibold text-stone-900">
              {seleccionadas.length} seleccionadas
            </p>
            <label className="min-w-0 flex-1 text-xs font-semibold text-stone-600">
              Afirmador
              <select
                value={afirmadorLote}
                onChange={(event) => setAfirmadorLote(event.target.value)}
                className="mt-1 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm"
              >
                <option value="__sin-cambio">No cambiar</option>
                <option value="__quitar">Quitar asignación</option>
                {afirmadores.map((afirmador) => (
                  <option key={afirmador.id} value={afirmador.id}>
                    {afirmador.nombre || "Afirmador sin nombre"}
                  </option>
                ))}
              </select>
            </label>
            <label className="min-w-0 flex-1 text-xs font-semibold text-stone-600">
              Casa del Reino
              <select
                value={casaLote}
                onChange={(event) => setCasaLote(event.target.value)}
                className="mt-1 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm"
              >
                <option value="__sin-cambio">No cambiar</option>
                <option value="__quitar">Quitar asignación</option>
                {casas.map((casa) => (
                  <option key={casa.id} value={casa.id}>
                    {casa.nombre}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={asignarEnLote}
              disabled={asignandoLote}
              className="min-h-11 shrink-0 rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
            >
              {asignandoLote
                ? "Asignando..."
                : `Asignar a ${seleccionadas.length} personas`}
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
          cerrar={() => setPersonaActiva(null)}
        />
      ) : null}
    </div>
  )
}
