import Link from "next/link"
import { Topbar } from "@/components/dashboard/topbar"
import { AgendarVisitaForm } from "@/components/casas-reino/visitas-pendientes"
import { PersonCard } from "@/components/personas/person-card"
import { PersonsSearch } from "@/components/personas/persons-search"
import {
  getActiveRole,
  getCurrentUserProfile,
} from "@/lib/auth/get-user"
import { getPersonasNuevas } from "@/lib/data/personas"
import { obtenerSemaforoVisitaCasaReino } from "@/lib/utils/semaforo-visita-casa-reino"

function formatFechaLimite(fecha: string | null | undefined) {
  if (!fecha) return "Sin fecha límite registrada"

  const date = new Date(`${fecha}T12:00:00-05:00`)
  if (Number.isNaN(date.getTime())) return "Fecha no disponible"

  return new Intl.DateTimeFormat("es-CO", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "America/Bogota",
  }).format(date)
}

function formatFechaHora(fecha: string | null | undefined) {
  if (!fecha) return null
  const date = new Date(fecha)
  if (Number.isNaN(date.getTime())) return null

  return new Intl.DateTimeFormat("es-CO", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "America/Bogota",
  }).format(date)
}

function SemaforoVisita({ fechaLimite }: { fechaLimite: string }) {
  const plazo = obtenerSemaforoVisitaCasaReino({
    fecha_limite: fechaLimite,
    estado: "pendiente",
    causa_no_visita: null,
    dias_extra_lider_hasta: null,
  })

  return (
    <span
      className={`mt-4 inline-flex w-fit items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${plazo.style}`}
    >
      <span className={`h-2 w-2 rounded-full ${plazo.marker}`} />
      {plazo.label}
    </span>
  )
}

export default async function NuevosPage() {
  const userData = await getCurrentUserProfile()
  const roles = userData?.profile?.roles || []

  const rolActivo = await getActiveRole(roles)

  const personas = await getPersonasNuevas()

  const esLiderCasa = rolActivo === "lider_casa_reino"

  return (
    <main>
      <Topbar
        title={esLiderCasa ? "Mis nuevos" : "Nuevos"}
        subtitle={
          esLiderCasa
            ? "Personas nuevas de tu Casa del Reino pendientes de visita."
            : "Personas recién llegadas que necesitan ser contactadas."
        }
      />

      <section className="px-4 py-6 lg:px-8">
        <div className="mx-auto max-w-6xl space-y-6">
          <div className="flex flex-col gap-4 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-stone-900">
                {esLiderCasa
                  ? "Personas pendientes de visita"
                  : "Personas nuevas"}
              </h2>

              <p className="mt-1 text-sm text-stone-500">
                {esLiderCasa
                  ? "Personas de tus casas con una visita pendiente."
                  : "Toma una persona para iniciar el proceso de consolidación."}
              </p>
            </div>

            <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800">
              {personas.length}{" "}
              {personas.length === 1 ? "persona" : "personas"}
            </span>
          </div>

          <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
            <PersonsSearch />
          </div>

          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {personas.length > 0 ? (
              personas.map((persona) =>
                esLiderCasa ? (
                  <article
                    key={persona.id}
                    className="flex flex-col rounded-3xl border border-stone-200 bg-white p-5 shadow-sm"
                  >
                    <h3 className="text-lg font-semibold text-stone-900">
                      {persona.nombre_completo}
                    </h3>
                    <dl className="mt-3 space-y-2 text-sm text-stone-600">
                      <div>
                        <dt className="inline font-semibold text-stone-800">
                          Afirmador asignado:{" "}
                        </dt>
                        <dd className="inline">
                          {persona.afirmador_nombre || "Sin afirmador"}
                        </dd>
                      </div>
                      <div>
                        <dt className="inline font-semibold text-stone-800">
                          Fecha límite de visita:{" "}
                        </dt>
                        <dd className="inline">
                          {formatFechaLimite(persona.visita_fecha_limite)}
                        </dd>
                      </div>
                      {persona.visita_programada_para ? (
                        <div>
                          <dt className="inline font-semibold text-stone-800">
                            Agendada para:{" "}
                          </dt>
                          <dd className="inline">
                            {formatFechaHora(persona.visita_programada_para)}
                          </dd>
                        </div>
                      ) : null}
                    </dl>
                    {persona.visita_fecha_limite ? (
                      <SemaforoVisita
                        fechaLimite={persona.visita_fecha_limite}
                      />
                    ) : null}
                    <div className="mt-5 flex flex-wrap gap-2">
                      {persona.visita_id && persona.visita_fecha_limite ? (
                        <AgendarVisitaForm
                          visitaId={persona.visita_id}
                          programadaPara={persona.visita_programada_para ?? null}
                          fechaLimiteVigente={persona.visita_fecha_limite}
                        />
                      ) : null}
                      <Link
                        href={`/personas/${persona.id}`}
                        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white hover:bg-amber-700"
                      >
                        Abrir ficha
                      </Link>
                    </div>
                  </article>
                ) : (
                  <PersonCard key={persona.id} persona={persona} />
                )
              )
            ) : (
              <div className="rounded-3xl border border-dashed border-stone-300 bg-stone-50 p-8 text-sm text-stone-500 md:col-span-2 xl:col-span-3">
                {esLiderCasa
                  ? "No tienes personas pendientes de visita en tus Casas del Reino."
                  : "No hay personas nuevas para asignar."}
              </div>
            )}
          </section>
        </div>
      </section>
    </main>
  )
}