"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { createSeguimientoAction } from "@/app/(dashboard)/seguimientos/nuevo/actions"
import type { PersonaListItem } from "@/lib/data/personas"
import { SubmitButton } from "./submit-button"

type VisitaPendiente = {
  id: string
  fecha_programada: string | null
}

type Props = {
  personas: PersonaListItem[]
  selectedPersonaId?: string
  userRol?: string
  readonly?: boolean
  visitaPendiente?: VisitaPendiente | null
  etapaActual?: number
  nivelesDiscipulado?: string[]
}

const lideresCasas = {
  "Alcibiades Caballero Paz": "María Occidente",
  "Julián Valencia": "Camilo Torres",
  "Marinela Noguera": "La Pradera",
  "Lucía Maca": "La Sombrilla",
  "Lady Nieves Rojas": "María Occidente",
  "María Lidda Rivera": "Retiro Alto",
  "Oscar Montenegro": "Los Robles Timbío",
  "Liliana Hurtado": "La Pradera",
  "Ximena Piamba": "Las Chozas",
  "Enrique Quira Carrillo": "El Tambo",
  "Crisdelson Varguillas": "San Ignacio",
} as const

const departamentos = [
  "Danza",
  "Alabanza",
  "Evangelismo",
  "Multimedia",
  "Intercesión",
  "Seguridad",
  "Ungieres",
]

function getEtapaOptions(rol: string = "") {
  const opciones = [
    { value: "1", label: "Etapa 1 - Primera llamada" },
    { value: "2", label: "Etapa 2 - Asistió nuevamente al culto" },
    { value: "3", label: "Etapa 3 - Asignar a Casa del Reino" },
    { value: "4", label: "Etapa 4 - Discipulado" },
    { value: "5", label: "Etapa 5 - Departamento y consolidación" },
  ]

  if (rol === "afirmador") return opciones.slice(0, 3)
  if (rol === "lider_casa_reino") {
    return opciones.slice(3).map((opcion) =>
      opcion.value === "4"
        ? { ...opcion, label: "Etapa 4 - Cuidado pastoral" }
        : opcion
    )
  }
  return opciones
}

const etapaMeta: Record<
  string,
  { tipo: string; titulo: string; descripcion: string }
> = {
  "1": {
    tipo: "llamada",
    titulo: "Etapa 1",
    descripcion: "Registra la llamada realizada a la persona.",
  },
  "2": {
    tipo: "culto",
    titulo: "Etapa 2",
    descripcion: "Confirma si la persona asistió nuevamente al culto.",
  },
  "3": {
    tipo: "casa_reino",
    titulo: "Etapa 3",
    descripcion: "Asigna la persona a una Casa del Reino.",
  },
  "4": {
    tipo: "discipulado",
    titulo: "Etapa 4 - Discipulado",
    descripcion: "Registra el avance del nivel actual de discipulado.",
  },
  "5": {
    tipo: "ministerio",
    titulo: "Etapa 5 - Departamento",
    descripcion:
      "Registra el departamento donde sirve la persona y finaliza la consolidación.",
  },
}

function FieldLabel({
  htmlFor,
  children,
}: {
  htmlFor: string
  children: React.ReactNode
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-2 block text-sm font-medium text-stone-800"
    >
      {children}
    </label>
  )
}

function BaseInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className="w-full rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm outline-none focus:border-amber-500"
    />
  )
}

function BaseSelect(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className="w-full rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm outline-none focus:border-amber-500"
    />
  )
}

function BaseTextarea(
  props: React.TextareaHTMLAttributes<HTMLTextAreaElement>
) {
  return (
    <textarea
      {...props}
      className="w-full rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm outline-none focus:border-amber-500"
    />
  )
}

function StepOneFields() {
  const [resultado, setResultado] = useState("contestó")
  const today = new Date().toISOString().slice(0, 10)

  return (
    <>
      <div>
        <FieldLabel htmlFor="resultado">Resultado de la llamada</FieldLabel>
        <BaseSelect
          id="resultado"
          name="resultado"
          value={resultado}
          onChange={(event) => setResultado(event.target.value)}
          required
        >
          <option value="contestó">Contestó</option>
          <option value="no_contestó">No contestó</option>
          <option value="numero_invalido">Número inválido</option>
          <option value="se_agendó_visita">Se agendó visita</option>
        </BaseSelect>
      </div>

      {resultado === "se_agendó_visita" ? (
        <div>
          <FieldLabel htmlFor="fecha_programada">Fecha de visita</FieldLabel>
          <BaseInput
            id="fecha_programada"
            name="fecha_programada"
            type="date"
            min={today}
            required
          />
        </div>
      ) : null}
    </>
  )
}

function StepTwoFields() {
  return (
    <div>
      <FieldLabel htmlFor="resultado">¿Asistió nuevamente al culto?</FieldLabel>
      <BaseSelect id="resultado" name="resultado" defaultValue="sí" required>
        <option value="sí">Sí</option>
        <option value="no">No</option>
      </BaseSelect>
    </div>
  )
}

function StepThreeFields() {
  const [selectedLider, setSelectedLider] = useState("")
  const lideres = Object.keys(lideresCasas) as Array<keyof typeof lideresCasas>
  const casaAutomatica = selectedLider
    ? lideresCasas[selectedLider as keyof typeof lideresCasas]
    : ""

  return (
    <>
      <div>
        <FieldLabel htmlFor="lider">
          Selecciona el Líder de Casa del Reino
        </FieldLabel>
        <BaseSelect
          id="lider"
          name="lider"
          value={selectedLider}
          onChange={(event) => setSelectedLider(event.target.value)}
          required
        >
          <option value="">Selecciona un líder</option>
          {lideres.map((lider) => (
            <option key={lider} value={lider}>
              {lider} - {lideresCasas[lider]}
            </option>
          ))}
        </BaseSelect>
      </div>

      <div>
        <FieldLabel htmlFor="casa">Casa del Reino</FieldLabel>
        <BaseInput
          id="casa"
          name="casa"
          type="text"
          value={casaAutomatica}
          readOnly
          placeholder="Selecciona un líder para ver la casa"
        />
        <input type="hidden" name="casa_hidden" value={casaAutomatica} />
      </div>
    </>
  )
}

function StepFourFields({
  nivelSiguiente,
  nivelesCompletados,
}: {
  nivelSiguiente: string
  nivelesCompletados: string[]
}) {
  const [terminoNivel, setTerminoNivel] = useState("")

  return (
    <div className="lg:col-span-2">
      <FieldLabel htmlFor="nivel_discipulado">Nivel de discipulado</FieldLabel>

      <div className="mb-3 flex flex-wrap gap-2">
        {["Nivel 1", "Nivel 2"].map((nivel) => {
          const completado = nivelesCompletados.includes(nivel)

          return (
            <span
              key={nivel}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                completado
                  ? "bg-emerald-100 text-emerald-700"
                  : nivel === nivelSiguiente
                    ? "bg-amber-100 text-amber-800"
                    : "bg-stone-100 text-stone-500"
              }`}
            >
              {completado ? "✓ " : ""}
              {nivel}
            </span>
          )
        })}
      </div>

      <BaseSelect
        id="nivel_discipulado"
        name="nivel_discipulado_visible"
        value={nivelSiguiente}
        disabled
      >
        <option value={nivelSiguiente}>{nivelSiguiente}</option>
      </BaseSelect>

      <input type="hidden" name="nivel_discipulado" value={nivelSiguiente} />

      <div className="mt-5 rounded-2xl border border-amber-100 bg-amber-50 p-4">
        <FieldLabel htmlFor="termino_nivel">
          ¿Terminó este nivel de discipulado?
        </FieldLabel>

        <BaseSelect
          id="termino_nivel"
          name="termino_nivel"
          value={terminoNivel}
          onChange={(event) => setTerminoNivel(event.target.value)}
          required
        >
          <option value="" disabled>
            Selecciona una respuesta
          </option>
          <option value="sí">Sí, terminó este nivel</option>
          <option value="no">No, continúa en este nivel</option>
        </BaseSelect>

        {terminoNivel ? (
          <p className="mt-2 text-xs leading-5 text-stone-600">
            {terminoNivel === "sí"
              ? `Al guardar, se marcará ${nivelSiguiente} como completado y se habilitará el siguiente paso.`
              : `Al guardar, se registrará la gestión, pero la persona continuará en ${nivelSiguiente}.`}
          </p>
        ) : null}
      </div>

      <p className="mt-3 text-xs text-stone-500">
        Cada nivel debe confirmarse individualmente. Después de completar
        Nivel 1 y Nivel 2 se habilitará la Etapa 5: Departamento y
        consolidación.
      </p>
    </div>
  )
}

function StepFourLeaderFields({
  nivelSiguiente,
}: {
  nivelSiguiente: string
}) {
  return (
    <>
      <input
        type="hidden"
        name="nivel_discipulado"
        value={nivelSiguiente}
      />
      <input type="hidden" name="termino_nivel" value="no" />
      <div className="lg:col-span-2 rounded-2xl border border-amber-100 bg-amber-50 p-4">
        <p className="text-sm font-semibold text-stone-900">
          Cuidado pastoral
        </p>
        <p className="mt-1 text-sm text-stone-600">
          Registra el acompañamiento realizado en la Casa del Reino.
        </p>
      </div>
    </>
  )
}

function StepFiveFields() {
  const [sirveEnDepartamento, setSirveEnDepartamento] = useState("")

  return (
    <>
      <div>
        <FieldLabel htmlFor="resultado">
          ¿Está sirviendo en un departamento?
        </FieldLabel>
        <BaseSelect
          id="resultado"
          name="resultado"
          value={sirveEnDepartamento}
          onChange={(event) => setSirveEnDepartamento(event.target.value)}
          required
        >
          <option value="" disabled>
            Selecciona una respuesta
          </option>
          <option value="sí">Sí</option>
          <option value="no">No</option>
        </BaseSelect>
      </div>

      <div>
        <FieldLabel htmlFor="ministerio">Departamento</FieldLabel>
        <BaseSelect
          id="ministerio"
          name="ministerio"
          defaultValue=""
          required={sirveEnDepartamento === "sí"}
          disabled={sirveEnDepartamento !== "sí"}
        >
          <option value="">
            {sirveEnDepartamento === "sí"
              ? "Selecciona un departamento"
              : "Selecciona primero si está sirviendo"}
          </option>
          {departamentos.map((departamento) => (
            <option key={departamento} value={departamento}>
              {departamento}
            </option>
          ))}
        </BaseSelect>

        {sirveEnDepartamento === "no" ? (
          <input type="hidden" name="ministerio" value="No asignado" />
        ) : null}
      </div>

      <div className="lg:col-span-2">
        <FieldLabel htmlFor="estado">Estado de consolidación</FieldLabel>
        <BaseSelect
          id="estado"
          name="estado"
          defaultValue="consolidado"
          required
        >
          <option value="consolidado">Consolidado</option>
          <option value="pendiente">En proceso</option>
        </BaseSelect>
      </div>
    </>
  )
}

function StepSpecificFields({
  etapa,
  nivelSiguiente,
  nivelesCompletados,
  userRol,
}: {
  etapa: string
  nivelSiguiente: string
  nivelesCompletados: string[]
  userRol: string
}) {
  if (etapa === "1") return <StepOneFields />
  if (etapa === "2") return <StepTwoFields />
  if (etapa === "3") return <StepThreeFields />
  if (etapa === "4") {
    if (userRol === "lider_casa_reino") {
      return <StepFourLeaderFields nivelSiguiente={nivelSiguiente} />
    }

    return (
      <StepFourFields
        nivelSiguiente={nivelSiguiente}
        nivelesCompletados={nivelesCompletados}
      />
    )
  }
  return <StepFiveFields />
}

function formatDate(date: string | null) {
  if (!date) return "sin fecha"

  return new Intl.DateTimeFormat("es-CO", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(`${date}T12:00:00`))
}

export function CreateSeguimientoForm({
  personas,
  selectedPersonaId,
  userRol = "",
  readonly = false,
  visitaPendiente = null,
  etapaActual,
  nivelesDiscipulado = [],
}: Props) {
  const today = new Date().toISOString().slice(0, 10)
  const etapasDisponibles = getEtapaOptions(userRol)
  const primeraEtapa =
    etapasDisponibles.length > 0 ? etapasDisponibles[0].value : "1"
  const etapaInicial = String(etapaActual ?? Number(primeraEtapa))
  const [etapa, setEtapa] = useState(etapaInicial)
  const etapaBloqueada = Boolean(selectedPersonaId && etapaActual)

  const nivelesCompletados = Array.from(
    new Set(
      nivelesDiscipulado
        .map((nivel) => nivel.trim())
        .filter(
          (nivel): nivel is "Nivel 1" | "Nivel 2" =>
            nivel === "Nivel 1" || nivel === "Nivel 2"
        )
    )
  )

  const nivelSiguiente = !nivelesCompletados.includes("Nivel 1")
    ? "Nivel 1"
    : "Nivel 2"

  useEffect(() => {
    if (etapaBloqueada) {
      setEtapa(etapaInicial)
      return
    }

    const opcionesDisponibles = getEtapaOptions(userRol)
    if (opcionesDisponibles.length === 0) return

    const etapaDisponible = opcionesDisponibles.some(
      (option) => option.value === etapa
    )

    if (!etapaDisponible) {
      setEtapa(opcionesDisponibles[0].value)
    }
  }, [etapaBloqueada, etapaInicial, etapa, userRol])

  const meta =
    userRol === "lider_casa_reino" && etapa === "4"
      ? {
          tipo: "discipulado",
          titulo: "Etapa 4: Cuidado pastoral",
          descripcion:
            "Registra el acompañamiento realizado en la Casa del Reino.",
        }
      : etapaMeta[etapa] ?? etapaMeta[primeraEtapa]

  function getRolLabel(rol: string) {
    if (rol === "afirmador") return "Afirmador (Etapas 1-3)"
    if (rol === "lider_casa_reino") {
      return "Líder de Casa del Reino"
    }
    if (rol === "admin") return "Administrador"
    return rol
  }

  if (personas.length === 0) {
    return (
      <div className="rounded-3xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
        No hay personas disponibles para hacer seguimiento.
        {userRol === "lider_casa_reino" ? (
          <p className="mt-2 text-xs text-stone-400">
            Espera a que un afirmador te asigne personas.
          </p>
        ) : null}
      </div>
    )
  }

  if (userRol === "afirmador") {
    if (!selectedPersonaId) {
      return (
        <div className="rounded-3xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-600">
          Abre una persona asignada para continuar su etapa activa.
          <Link
            href="/personas"
            className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-amber-600 px-4 font-semibold text-white hover:bg-amber-700"
          >
            Ver mis personas
          </Link>
        </div>
      )
    }

    if (etapaActual !== 3) {
      return (
        <div className="rounded-3xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-950">
          {etapaActual === 1
            ? "Confirma la asignación desde la ficha de la persona para habilitar las llamadas."
            : "Registra las llamadas desde la tarjeta de llamadas de la ficha."}
          <Link
            href={`/personas/${selectedPersonaId}`}
            className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-amber-600 px-4 font-semibold text-white hover:bg-amber-700"
          >
            Volver a la ficha
          </Link>
        </div>
      )
    }

    return (
      <form action={createSeguimientoAction} className="space-y-6">
        <input type="hidden" name="accion" value="crear_seguimiento" />
        <input type="hidden" name="persona_id" value={selectedPersonaId} />
        <input type="hidden" name="paso" value="3" />
        <input type="hidden" name="tipo" value="acompanamiento" />

        <section className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
          <div className="mb-5 rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3">
            <p className="text-sm font-semibold text-stone-900">
              Etapa 3: Acompañamiento
            </p>
            <p className="mt-1 text-sm text-stone-600">
              Registra el seguimiento realizado esta semana.
            </p>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <div>
              <FieldLabel htmlFor="fecha">Fecha</FieldLabel>
              <BaseInput
                id="fecha"
                name="fecha"
                type="date"
                defaultValue={today}
                required
              />
            </div>
            <div className="lg:col-span-2">
              <FieldLabel htmlFor="observaciones">Acompañamiento realizado</FieldLabel>
              <BaseTextarea
                id="observaciones"
                name="observaciones"
                rows={5}
                maxLength={300}
                placeholder="Describe brevemente el acompañamiento..."
              />
            </div>
          </div>
        </section>

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
          <Link
            href={`/personas/${selectedPersonaId}`}
            className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-stone-200 px-4 font-medium text-stone-700 hover:bg-stone-100"
          >
            Cancelar
          </Link>
          <div className="sm:w-56">
            <SubmitButton label="Guardar acompañamiento" />
          </div>
        </div>
      </form>
    )
  }

  if (visitaPendiente && selectedPersonaId) {
    return (
      <form action={createSeguimientoAction} className="space-y-6">
        <input type="hidden" name="accion" value="confirmar_visita" />
        <input type="hidden" name="persona_id" value={selectedPersonaId} />
        <input type="hidden" name="visita_id" value={visitaPendiente.id} />

        <section className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
          <div className="rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3">
            <p className="text-sm font-semibold text-stone-900">
              Visita pendiente
            </p>
            <p className="mt-1 text-sm text-stone-600">
              Esta persona tiene una visita programada para{" "}
              {formatDate(visitaPendiente.fecha_programada)}.
            </p>
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <div className="lg:col-span-2">
              <FieldLabel htmlFor="resultado_visita">¿Se visitó?</FieldLabel>
              <BaseSelect
                id="resultado_visita"
                name="resultado_visita"
                defaultValue=""
                required
              >
                <option value="" disabled>
                  Selecciona una respuesta
                </option>
                <option value="sí">Sí, se visitó</option>
                <option value="no">No se visitó</option>
              </BaseSelect>
            </div>

            <div className="lg:col-span-2">
              <FieldLabel htmlFor="observaciones">Observaciones</FieldLabel>
              <BaseTextarea
                id="observaciones"
                name="observaciones"
                rows={5}
                maxLength={300}
                placeholder="Escribe las observaciones de la visita..."
              />
            </div>
          </div>
        </section>

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
          <a
            href={`/personas/${selectedPersonaId}`}
            className="inline-flex items-center justify-center rounded-2xl border border-stone-200 px-4 py-3 font-medium text-stone-700 hover:bg-stone-100"
          >
            Cancelar
          </a>
          <div className="sm:w-56">
            <SubmitButton label="Guardar visita" />
          </div>
        </div>
      </form>
    )
  }

  return (
    <form action={createSeguimientoAction} className="space-y-6">
      <input type="hidden" name="accion" value="crear_seguimiento" />
      <input type="hidden" name="tipo" value={meta.tipo} />

      <section className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
        <div className="mb-5 rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3">
          <p className="text-sm font-semibold text-stone-900">{meta.titulo}</p>
          <p className="mt-1 text-sm text-stone-600">{meta.descripcion}</p>
          <p className="mt-1 text-xs text-amber-700">
            Rol: {getRolLabel(userRol)}
          </p>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <div className="lg:col-span-2">
            <FieldLabel htmlFor="persona_id">Persona</FieldLabel>

            {readonly && selectedPersonaId ? (
              <>
                <div className="w-full rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm text-stone-700">
                  {(() => {
                    const persona = personas.find(
                      (person) => person.id === selectedPersonaId
                    )

                    if (!persona) return "Persona seleccionada"

                    return (
                      <>
                        <span>{persona.nombre_completo}</span>
                        {persona.barrio ? (
                          <span className="text-stone-500">
                            {" "}- {persona.barrio}
                          </span>
                        ) : null}
                      </>
                    )
                  })()}

                  <input
                    type="hidden"
                    name="persona_id"
                    value={selectedPersonaId}
                  />
                </div>

                <p className="mt-1 text-xs text-stone-500">
                  Esta persona está preseleccionada.
                </p>
              </>
            ) : (
              <BaseSelect
                id="persona_id"
                name="persona_id"
                defaultValue={selectedPersonaId ?? ""}
                required
              >
                <option value="">Selecciona una persona</option>
                {personas.map((persona) => (
                  <option key={persona.id} value={persona.id}>
                    {persona.nombre_completo}
                    {persona.barrio ? ` - ${persona.barrio}` : ""}
                  </option>
                ))}
              </BaseSelect>
            )}
          </div>

          <div>
            <FieldLabel htmlFor="etapa">Etapa</FieldLabel>
            {etapaBloqueada ? (
              <>
                <div className="w-full rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm font-medium text-stone-700">
                  {etapasDisponibles.find((option) => option.value === etapa)
                    ?.label || `Etapa ${etapa}`}
                </div>
                <input type="hidden" name="paso" value={etapa} />
                <p className="mt-1 text-xs text-stone-500">
                  La etapa se asigna automáticamente según el avance de la
                  persona.
                </p>
              </>
            ) : (
              <BaseSelect
                id="etapa"
                name="paso"
                value={etapa}
                onChange={(event) => setEtapa(event.target.value)}
              >
                {etapasDisponibles.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </BaseSelect>
            )}
          </div>

          <div>
            <FieldLabel htmlFor="fecha">Fecha</FieldLabel>
            <BaseInput
              id="fecha"
              name="fecha"
              type="date"
              defaultValue={today}
              required
            />
          </div>

          <StepSpecificFields
            etapa={etapa}
            nivelSiguiente={nivelSiguiente}
            nivelesCompletados={nivelesCompletados}
            userRol={userRol}
          />

          <div className="lg:col-span-2">
            <FieldLabel htmlFor="observaciones">Observaciones</FieldLabel>
            <BaseTextarea
              id="observaciones"
              name="observaciones"
              rows={5}
              maxLength={300}
              placeholder="Escribe observaciones del seguimiento..."
            />
          </div>
        </div>
      </section>

      <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
        <a
          href={
            selectedPersonaId
              ? `/personas/${selectedPersonaId}`
              : "/personas"
          }
          className="inline-flex items-center justify-center rounded-2xl border border-stone-200 px-4 py-3 font-medium text-stone-700 hover:bg-stone-100"
        >
          Cancelar
        </a>
        <div className="sm:w-56">
          <SubmitButton />
        </div>
      </div>
    </form>
  )
}
