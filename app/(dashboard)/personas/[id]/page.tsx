import { notFound } from "next/navigation"
import Link from "next/link"
import { Topbar } from "@/components/dashboard/topbar"
import {
  AsignarPersonaDesdeFicha,
  type Afirmador,
  type CasaReino,
} from "@/components/admin/personas-delegacion"
import { PersonDetailHeader } from "@/components/personas/person-detail-header"
import { LlamadasAfirmacionCard } from "@/components/personas/llamadas-afirmacion-card"
import { ProcesoAfirmador } from "@/components/personas/proceso-afirmador"
import { LogrosCard } from "@/components/personas/logros-card"
import { EscuelasCard } from "@/components/personas/escuelas-card"
import { ResumenSemanalPersona } from "@/components/escuelas/resumen-semanal-persona"
import { CuidadoPastoral } from "@/components/casas-reino/cuidado-pastoral"
import {
  getPersonaById,
  getLlamadasAfirmacionByPersonaId,
  getSeguimientosByPersonaId,
} from "@/lib/data/personas"
import { getReportesCuidadoPastoral } from "@/lib/data/casa-reino"
import { getLogrosDePersona } from "@/lib/data/logros"
import {
  getEscuelaFichaData,
  getResumenSemanalEscuelas,
} from "@/lib/data/escuelas"
import { getContextoEtapaAfirmador } from "@/lib/data/etapas-afirmador"
import { normalizarEtapaAfirmador } from "@/lib/utils/etapa-afirmador"
import { fechaClaveBogota } from "@/lib/utils/agrupar-por-dia"
import {
  getActiveRole,
  getCurrentUserProfile,
} from "@/lib/auth/get-user"
import { createClient } from "@/lib/supabase/server"

type Props = {
  params: Promise<{
    id: string
  }>
}

const ETAPAS_AFIRMADOR = 3
const ETAPAS_LIDER_CASA = [4, 5]

const ETAPAS: Record<
  number,
  {
    titulo: string
    descripcion: string
  }
> = {
  1: {
    titulo: "Primera llamada",
    descripcion: "Contactar a la persona y registrar el resultado.",
  },
  2: {
    titulo: "Volvió a asistir a otro servicio",
    descripcion:
      "Confirmar si la persona volvió a asistir a otro servicio.",
  },
  3: {
    titulo: "Casa del Reino",
    descripcion:
      "Asignar la persona a una Casa del Reino y líder.",
  },
  4: {
    titulo: "Discipulado",
    descripcion: "Registrar el siguiente nivel de discipulado.",
  },
  5: {
    titulo: "Ministerio",
    descripcion: "Registrar el ministerio y finalizar el proceso.",
  },
}

async function getOpcionesAsignacionAdmin(): Promise<{
  afirmadores: Afirmador[]
  casas: CasaReino[]
}> {
  const supabase = await createClient()
  const [afirmadoresResult, casasResult, asignacionesResult] =
    await Promise.all([
      supabase
        .from("usuarios")
        .select("id, nombre")
        .contains("roles", ["afirmador"])
        .order("nombre", { ascending: true }),
      supabase
        .from("casas_reino")
        .select("id, nombre, lider_responsable_id")
        .order("nombre", { ascending: true }),
      supabase
        .from("personas")
        .select("asignado_a_id, casa_reino_id")
        .is("liberada_at", null),
    ])

  if (afirmadoresResult.error) {
    console.error("Error cargando afirmadores para asignación:", afirmadoresResult.error)
    throw new Error("No se pudieron cargar los afirmadores.")
  }
  if (casasResult.error) {
    console.error("Error cargando Casas del Reino:", casasResult.error)
    throw new Error("No se pudieron cargar las Casas del Reino.")
  }
  if (asignacionesResult.error) {
    console.error("Error cargando conteos de asignaciones:", asignacionesResult.error)
    throw new Error("No se pudieron cargar los conteos de asignaciones.")
  }

  const liderIds = [
    ...new Set(
      (casasResult.data ?? [])
        .map((casa) => casa.lider_responsable_id)
        .filter((id): id is string => Boolean(id))
    ),
  ]
  const lideresPorId = new Map<string, string>()
  if (liderIds.length > 0) {
    const lideresResult = await supabase
      .from("usuarios")
      .select("id, nombre")
      .in("id", liderIds)

    if (lideresResult.error) {
      console.error("Error cargando líderes de Casa del Reino:", lideresResult.error)
      throw new Error("No se pudieron cargar los líderes de las casas.")
    }

    for (const lider of lideresResult.data ?? []) {
      lideresPorId.set(lider.id, lider.nombre || "Sin nombre")
    }
  }

  const asignacionesAfirmador = new Map<string, number>()
  const asignacionesCasa = new Map<string, number>()
  for (const asignacion of asignacionesResult.data ?? []) {
    if (asignacion.asignado_a_id) {
      asignacionesAfirmador.set(
        asignacion.asignado_a_id,
        (asignacionesAfirmador.get(asignacion.asignado_a_id) ?? 0) + 1
      )
    }
    if (asignacion.casa_reino_id) {
      asignacionesCasa.set(
        asignacion.casa_reino_id,
        (asignacionesCasa.get(asignacion.casa_reino_id) ?? 0) + 1
      )
    }
  }

  return {
    afirmadores: (afirmadoresResult.data ?? []).map((afirmador) => ({
      ...afirmador,
      personas_asignadas: asignacionesAfirmador.get(afirmador.id) ?? 0,
    })),
    casas: (casasResult.data ?? []).map((casa) => ({
      ...casa,
      lider_nombre: casa.lider_responsable_id
        ? lideresPorId.get(casa.lider_responsable_id) ?? null
        : null,
      personas_asignadas: asignacionesCasa.get(casa.id) ?? 0,
    })),
  }
}

function formatDate(value?: string | null) {
  if (!value) return "No registrado"

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return value
  }

  return new Intl.DateTimeFormat("es-CO", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date)
}

function getTipoLabel(tipo?: string | null) {
  const tipos: Record<string, string> = {
    llamada: "Llamada",
    visita: "Visita",
    culto: "Servicio",
    casa_reino: "Casa del Reino",
    discipulado: "Discipulado",
    ministerio: "Ministerio",
  }

  return tipos[tipo || ""] || tipo || "Seguimiento"
}

export default async function PersonaDetailPage({ params }: Props) {
  const { id } = await params

  if (!id || id === "undefined") {
    notFound()
  }

  const [persona, seguimientos, userData] = await Promise.all([
    getPersonaById(id),
    getSeguimientosByPersonaId(id),
    getCurrentUserProfile(),
  ])

  if (!persona) {
    notFound()
  }

  const roles = userData?.profile?.roles || []
  const rolActivo = await getActiveRole(roles)

  const esLiderCasa = rolActivo === "lider_casa_reino"
  const esAfirmador = rolActivo === "afirmador"
  const esAdmin = rolActivo === "admin"
  const etapaRegistrada = Number(persona.etapa_actual) || 1
  const etapaAfirmador = normalizarEtapaAfirmador(persona.etapa_actual)
  const opcionesAsignacion =
    esAdmin && etapaAfirmador === 3
      ? await getOpcionesAsignacionAdmin()
      : { afirmadores: [], casas: [] }
  const [logros, escuelas] = await Promise.all([
    etapaAfirmador === 3
      ? getLogrosDePersona(persona.id)
      : Promise.resolve([]),
    etapaAfirmador === 3
      ? getEscuelaFichaData(persona.id, rolActivo)
      : Promise.resolve(null),
  ])
  const alcanceResumen = rolActivo === "afirmador" ? "afirmador" : "admin"
  const resumenSemanal =
    etapaAfirmador === 3 &&
    escuelas &&
    (esAfirmador || roles.includes("admin"))
      ? await getResumenSemanalEscuelas(
          undefined,
          alcanceResumen,
          persona.id
        )
      : null
  const contextoAfirmador =
    esAfirmador && !persona.liberada_at
      ? await getContextoEtapaAfirmador(persona.id)
      : null
  const mostrarPastoral =
    Boolean(persona.casa_reino_id) &&
    (!esAfirmador || etapaAfirmador === 3)
  const reportesPastorales =
    mostrarPastoral && persona.casa_reino_id && userData
      ? await getReportesCuidadoPastoral(
          persona.id,
          persona.casa_reino_id,
          userData.profile.id
        )
      : []
  const llamadas = esAfirmador && etapaAfirmador === 2
    ? await getLlamadasAfirmacionByPersonaId(id)
    : []

  const visitaPendiente = seguimientos.find(
    (item) =>
      item.tipo?.toLowerCase() === "visita" &&
      item.estado?.toLowerCase() === "pendiente"
  )

  const visitaConfirmada = seguimientos.some(
    (item) =>
      item.tipo?.toLowerCase() === "visita" &&
      item.estado?.toLowerCase() === "completado" &&
      item.resultado?.toLowerCase() === "sí"
  )

  const ministerioCompletado = seguimientos.some(
    (item) =>
      item.paso === 5 &&
      item.tipo?.toLowerCase() === "ministerio" &&
      item.estado?.toLowerCase() === "consolidado"
  )

  const procesoLiderCompletado =
    esLiderCasa &&
    (ministerioCompletado ||
      persona.estado_consolidacion?.toLowerCase() === "consolidado")

  const procesoAfirmadorCompletado =
    esAfirmador && etapaRegistrada > ETAPAS_AFIRMADOR

  const procesoCompletado = esLiderCasa
    ? procesoLiderCompletado
    : procesoAfirmadorCompletado

  const etapasVisibles = esLiderCasa ? ETAPAS_LIDER_CASA : [1, 2, 3]

  const etapaActual = esLiderCasa
    ? procesoLiderCompletado
      ? 5
      : Math.min(Math.max(etapaRegistrada, 4), 5)
    : esAfirmador
      ? etapaAfirmador
      : Math.min(Math.max(etapaRegistrada, 1), 3)

  const etapa = ETAPAS[etapaActual] || ETAPAS[esLiderCasa ? 4 : 1]

  const tituloProceso = esLiderCasa
    ? "Proceso del Líder de Casa del Reino"
    : esAdmin
      ? "Administración de la persona"
      : "Proceso del afirmador"

  const textoBoton = visitaPendiente
    ? "Confirmar visita"
    : esAdmin && etapaActual === 3
      ? "Asignar Casa del Reino"
      : `Registrar Etapa ${etapaActual}`

  const observaciones = seguimientos.filter((seguimiento) =>
    seguimiento.observaciones?.trim()
  )

  return (
    <main>
      <Topbar
        title="Detalle de persona"
        subtitle="Consulta el estado y registra la siguiente gestión."
      />

      <section className="px-4 py-6 lg:px-8">
        <div className="mx-auto max-w-6xl space-y-6">
          <PersonDetailHeader
            userRol={rolActivo}
            persona={
              esAfirmador
                ? { ...persona, etapa_actual: etapaAfirmador }
                : persona
            }
          />

          {persona.casa_reino_id ? (
            <nav
              aria-label="Secciones de la ficha"
              className="flex flex-wrap gap-2"
            >
              <a
                href="#resumen"
                className="rounded-full border border-stone-200 bg-white px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50"
              >
                Resumen
              </a>
              {mostrarPastoral ? (
                <a
                  href="#cuidado-pastoral"
                  className="rounded-full border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100"
                >
                  Cuidado pastoral
                </a>
              ) : null}
              {escuelas ? (
                <a
                  href="#escuelas"
                  className="rounded-full border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100"
                >
                  Escuelas
                </a>
              ) : null}
              {resumenSemanal ? (
                <a
                  href="#resumen-semanal"
                  className="rounded-full border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100"
                >
                  Resumen semanal
                </a>
              ) : null}
            </nav>
          ) : null}

          {esAfirmador ? (
            <ProcesoAfirmador
              personaId={persona.id}
              etapaActual={etapaAfirmador}
              afirmadorNombre={contextoAfirmador?.afirmadorNombre ?? null}
              casaNombre={contextoAfirmador?.casaNombre ?? null}
              liderNombre={contextoAfirmador?.liderNombre ?? null}
            />
          ) : null}

          {esAfirmador && etapaAfirmador === 3 ? (
            <section className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
              <h3 className="text-lg font-semibold text-stone-900">
                Visita a la Casa del Reino
              </h3>
              {contextoAfirmador?.visita ? (
                <div className="mt-3 grid gap-3 text-sm text-stone-700 sm:grid-cols-3">
                  <p>
                    <span className="font-semibold text-stone-900">Estado:</span>{" "}
                    {contextoAfirmador.visita.estado === "pendiente"
                      ? "Pendiente"
                      : contextoAfirmador.visita.estado === "realizada"
                        ? "Realizada"
                        : "No realizada"}
                  </p>
                  <p>
                    <span className="font-semibold text-stone-900">Fecha límite:</span>{" "}
                    {formatDate(contextoAfirmador.visita.fecha_limite)}
                  </p>
                  {contextoAfirmador.visita.visitado_at ? (
                    <p>
                      <span className="font-semibold text-stone-900">Visitada:</span>{" "}
                      {formatDate(contextoAfirmador.visita.visitado_at)}
                    </p>
                  ) : null}
                </div>
              ) : (
                <p className="mt-2 text-sm text-stone-600">
                  No hay una visita registrada.
                </p>
              )}
            </section>
          ) : null}

          {mostrarPastoral ? (
            <CuidadoPastoral
              key={
                reportesPastorales.find(
                  (reporte) => reporte.estado === "abierto"
                )?.id ?? "sin-reporte-abierto"
              }
              reportes={reportesPastorales}
              puedeEditar={
                roles.includes("admin") ||
                roles.includes("lider_casa_reino")
              }
            />
          ) : null}

          {escuelas ? (
            <div id="escuelas" className="scroll-mt-6">
              <EscuelasCard
                personaId={persona.id}
                clases={escuelas.clases}
                asistencias={escuelas.asistencias}
                logrosConfirmados={logros.map((logro) => logro.id)}
                fechaHoy={fechaClaveBogota(new Date())}
                puedeFirmar={escuelas.puedeFirmar}
                puedeQuitar={escuelas.puedeQuitar}
              />
            </div>
          ) : null}

          {resumenSemanal ? (
            <div id="resumen-semanal" className="scroll-mt-6">
              <ResumenSemanalPersona
                resumen={resumenSemanal.personas[0] ?? null}
                semanaInicio={resumenSemanal.semanaInicio}
                semanaFin={resumenSemanal.semanaFin}
              />
            </div>
          ) : null}

          {etapaAfirmador === 3 &&
          (roles.includes("admin") || esLiderCasa || esAfirmador) ? (
            <LogrosCard
              personaId={persona.id}
              logros={logros}
              puedeMarcar={esLiderCasa && !roles.includes("admin")}
              puedeQuitar={roles.includes("admin")}
            />
          ) : null}

          {esAfirmador && etapaAfirmador === 2 && !persona.liberada_at ? (
            <div id="llamadas">
              <LlamadasAfirmacionCard
                personaId={persona.id}
                asignadoAt={persona.asignado_at}
                llamadas={llamadas}
              />
            </div>
          ) : null}

          {persona.liberada_at && roles.includes("admin") ? (
            <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              <p className="font-semibold">Persona liberada</p>
              <p className="mt-1">
                {persona.motivo_liberacion || "Motivo no registrado"}
              </p>
            </section>
          ) : null}

          {!esAfirmador ? (
          <section
            id="resumen"
            className="scroll-mt-6 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm"
          >
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-stone-400">
                    {tituloProceso}
                  </p>

                  <span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-semibold text-stone-600">
                    {esLiderCasa ? "2 etapas" : "3 etapas"}
                  </span>
                </div>

                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <h3 className="text-xl font-bold text-stone-900">
                    {procesoCompletado
                      ? `${tituloProceso} completado`
                      : `Etapa ${etapaActual}: ${etapa.titulo}`}
                  </h3>

                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      procesoCompletado
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {procesoCompletado ? "Completado" : "En proceso"}
                  </span>
                </div>

                <p className="mt-2 text-sm text-stone-600">
                  {procesoCompletado
                    ? esLiderCasa
                      ? "La persona completó discipulado y ministerio."
                      : "La persona completó las etapas correspondientes al afirmador."
                    : etapa.descripcion}
                </p>

                <div className="mt-4 flex items-center gap-2 text-xs font-semibold">
                  {etapasVisibles.map((paso, index) => {
                    const pasoCompletado =
                      procesoCompletado || paso < etapaActual

                    const pasoActual =
                      !procesoCompletado && paso === etapaActual

                    return (
                      <div key={paso} className="flex items-center gap-2">
                        <span
                          className={`flex h-8 w-8 items-center justify-center rounded-full ${
                            pasoCompletado
                              ? "bg-emerald-600 text-white"
                              : pasoActual
                                ? "bg-amber-600 text-white"
                                : "bg-stone-200 text-stone-500"
                          }`}
                        >
                          {pasoCompletado ? "✓" : paso}
                        </span>

                        {index < etapasVisibles.length - 1 ? (
                          <span
                            className={`h-px w-8 ${
                              pasoCompletado
                                ? "bg-emerald-300"
                                : "bg-stone-200"
                            }`}
                          />
                        ) : null}
                      </div>
                    )
                  })}
                </div>
              </div>

              {procesoCompletado ? (
                <div className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
                  {esLiderCasa
                    ? "Proceso finalizado."
                    : "El proceso continúa con el siguiente equipo."}
                </div>
              ) : (
                esAdmin && etapaActual === 3 ? (
                  <AsignarPersonaDesdeFicha
                    persona={persona}
                    afirmadores={opcionesAsignacion.afirmadores}
                    casas={opcionesAsignacion.casas}
                  />
                ) : (
                  <Link
                    href={`/seguimientos/nuevo?personaId=${persona.id}&paso=${etapaActual}`}
                    className="inline-flex shrink-0 items-center justify-center rounded-2xl bg-amber-600 px-5 py-3 font-semibold text-white transition hover:bg-amber-700"
                  >
                    {textoBoton}
                  </Link>
                )
              )}
            </div>
          </section>
          ) : null}

          {!esAfirmador && visitaPendiente ? (
            <section className="rounded-3xl border border-amber-200 bg-amber-50 p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">
                Acción pendiente
              </p>

              <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-amber-950">
                    Confirmar visita
                  </h3>

                  <p className="mt-1 text-sm text-amber-900">
                    Programada para{" "}
                    {formatDate(visitaPendiente.fecha_programada)}.
                  </p>
                </div>

                <Link
                  href={`/seguimientos/nuevo?personaId=${persona.id}&paso=${etapaActual}`}
                  className="inline-flex items-center justify-center rounded-2xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-700"
                >
                  Gestionar visita
                </Link>
              </div>
            </section>
          ) : null}

          {esAfirmador ? (
            <section className="hidden">
              <section className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
                <h3 className="text-lg font-semibold text-stone-900">
                  Estado de la gestión
                </h3>

                <div className="mt-4 rounded-2xl bg-stone-50 p-4 text-sm text-stone-700">
                  {visitaPendiente ? (
                    <>
                      <p className="font-semibold text-amber-800">
                        Hay una visita pendiente.
                      </p>

                      <p className="mt-1">
                        Confirma la visita antes de continuar a la Etapa 2.
                      </p>
                    </>
                  ) : visitaConfirmada && etapaActual === 2 ? (
                    <>
                      <p className="font-semibold text-emerald-700">
                        Visita confirmada.
                      </p>

                      <p className="mt-1">
                        Ahora confirma si la persona volvió a asistir a otro
                        servicio.
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-semibold text-stone-900">
                        Siguiente acción
                      </p>

                      <p className="mt-1">
                        Continúa con la Etapa {etapaActual}.
                      </p>
                    </>
                  )}
                </div>
              </section>

              <section className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
                <h3 className="text-lg font-semibold text-stone-900">
                  Información
                </h3>

                <div className="mt-4 space-y-3 text-sm text-stone-700">
                  <p>
                    <span className="font-medium text-stone-900">
                      Conoció por:
                    </span>{" "}
                    {persona.como_conocio || "No registrado"}
                  </p>

                  <p>
                    <span className="font-medium text-stone-900">
                      Invitado por:
                    </span>{" "}
                    {persona.invitado_por || "No registrado"}
                  </p>

                  <p>
                    <span className="font-medium text-stone-900">
                      Aceptó a Jesús:
                    </span>{" "}
                    {persona.acepto_jesus ? "Sí" : "No"}
                  </p>

                  <p>
                    <span className="font-medium text-stone-900">
                      Próximo paso:
                    </span>{" "}
                    {esLiderCasa &&
                    /\bnivel\s+[123]\b/i.test(persona.proximo_paso || "")
                      ? "Cuidado pastoral y acompañamiento"
                      : persona.proximo_paso || "No definido"}
                  </p>

                  <p>
                    <span className="font-medium text-stone-900">
                      Última gestión:
                    </span>{" "}
                    {formatDate(persona.ultima_gestion_fecha)}
                  </p>
                </div>
              </section>
            </section>
          ) : (
            <section className="space-y-6">
              <section className="rounded-3xl border border-emerald-100 bg-emerald-50 p-5">
                <p className="text-sm font-semibold text-emerald-800">
                  {esAdmin
                    ? "Administración de la persona."
                    : "Sigue las etapas asignadas a tu rol."}
                </p>

                <p className="mt-1 text-sm text-emerald-700">
                  {esAdmin
                    ? "Asigna afirmador y Casa del Reino."
                    : esLiderCasa
                      ? "Acompaña a las personas de tu Casa del Reino con cuidado pastoral."
                      : "Registra el avance de la persona y el ministerio donde sirve."}
                </p>
              </section>

              <section className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
                <h3 className="text-lg font-semibold text-stone-900">
                  Información
                </h3>

                <div className="mt-4 space-y-3 text-sm text-stone-700">
                  <p>
                    <span className="font-medium text-stone-900">
                      Conoció por:
                    </span>{" "}
                    {persona.como_conocio || "No registrado"}
                  </p>

                  <p>
                    <span className="font-medium text-stone-900">
                      Invitado por:
                    </span>{" "}
                    {persona.invitado_por || "No registrado"}
                  </p>

                  <p>
                    <span className="font-medium text-stone-900">
                      Aceptó a Jesús:
                    </span>{" "}
                    {persona.acepto_jesus ? "Sí" : "No"}
                  </p>

                  <p>
                    <span className="font-medium text-stone-900">
                      Próximo paso:
                    </span>{" "}
                    {esLiderCasa &&
                    /\bnivel\s+[123]\b/i.test(persona.proximo_paso || "")
                      ? "Cuidado pastoral y acompañamiento"
                      : persona.proximo_paso || "No definido"}
                  </p>
                </div>
              </section>
            </section>
          )}

          <section className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-stone-900">
                  Petición de oración
                </h3>

                <p className="mt-1 text-sm text-stone-500">
                  Desea oracion por:
                </p>
              </div>

              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                {persona.peticion_oracion?.trim()
                  ? "Registrada"
                  : "Sin registrar"}
              </span>
            </div>

            <div className="mt-4">
              {persona.peticion_oracion?.trim() ? (
                <article className="rounded-2xl border border-amber-100 bg-amber-50 p-4 text-sm leading-6 text-stone-700">
                  <p className="whitespace-pre-wrap">
                    {persona.peticion_oracion}
                  </p>
                </article>
              ) : (
                <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50 p-6 text-sm text-stone-500">
                  No hay petición de oración registrada.
                </div>
              )}
            </div>
          </section>

          <section className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-stone-900">
                  Historial de observaciones
                </h3>

                <p className="mt-1 text-sm text-stone-500">
                  Considerar las siguientes observaciones
                </p>
              </div>

              <span className="rounded-full bg-stone-100 px-3 py-1 text-xs font-semibold text-stone-700">
                {observaciones.length}
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {observaciones.map((seguimiento) => (
                <article
                  key={seguimiento.id}
                  className="rounded-2xl border border-stone-200 p-4"
                >
                  <p className="text-sm font-semibold text-stone-900">
                    {getTipoLabel(seguimiento.tipo)}
                  </p>

                  <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-stone-700">
                    {seguimiento.observaciones}
                  </p>

                  <p className="mt-3 text-xs text-stone-400">
                    {formatDate(seguimiento.fecha)}
                  </p>
                </article>
              ))}

              {observaciones.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50 p-6 text-sm text-stone-500">
                  No hay observaciones registradas todavía.
                </div>
              ) : null}
            </div>
          </section>
        </div>
      </section>
    </main>
  )
}