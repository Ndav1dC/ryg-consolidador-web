import { Topbar } from "@/components/dashboard/topbar"
import { PersonCard } from "@/components/personas/person-card"
import { MisPersonasLider } from "@/components/personas/mis-personas-lider"
import { PersonsSearch } from "@/components/personas/persons-search"
import {
  getActiveRole,
  getCurrentUserProfile,
} from "@/lib/auth/get-user"
import { getNotificacionesPendientes } from "@/lib/data/notificaciones"
import {
  getPersonas,
  getPersonasLiderCasa,
} from "@/lib/data/personas"

export default async function PersonasPage() {
  const userData = await getCurrentUserProfile()
  const roles = userData?.profile?.roles || []

  const rolActivo = await getActiveRole(roles)
  const esLiderCasa = rolActivo === "lider_casa_reino"

  const [personas, personasLider, notifications] = await Promise.all([
    esLiderCasa ? Promise.resolve(null) : getPersonas(),
    esLiderCasa ? getPersonasLiderCasa() : Promise.resolve(null),
    getNotificacionesPendientes(),
  ])
  const cantidadPersonas =
    personasLider?.length ?? personas?.length ?? 0

  return (
    <main>
      <Topbar
        title="Mis personas"
        subtitle={
          esLiderCasa
            ? "Personas de tus Casas del Reino con visita realizada."
            : "Personas que estás acompañando en el proceso de consolidación."
        }
        notifications={notifications}
        showSearch={false}
      />

      <section className="px-4 py-6 lg:px-8">
        <div className="mx-auto max-w-6xl space-y-6">
          <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-stone-900">
                  {esLiderCasa
                    ? "Personas en cuidado pastoral"
                    : "Personas en proceso"}
                </h2>

                <p className="mt-1 text-sm text-stone-500">
                  {esLiderCasa
                    ? "Aquí aparecen las personas de tus Casas del Reino con visita realizada."
                    : "Revisa el estado y entra al detalle de cada persona."}
                </p>
              </div>

              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                {cantidadPersonas}{" "}
                {cantidadPersonas === 1 ? "persona" : "personas"}
              </span>
            </div>
          </div>

          {esLiderCasa ? (
            <MisPersonasLider personas={personasLider ?? []} />
          ) : (
            <>
              <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
                <PersonsSearch />
              </div>

              <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {personas && personas.length > 0 ? (
                  personas.map((persona) => (
                    <PersonCard key={persona.id} persona={persona} />
                  ))
                ) : (
                  <div className="rounded-3xl border border-dashed border-stone-300 bg-stone-50 p-8 text-sm text-stone-500 md:col-span-2 xl:col-span-3">
                    No hay personas registradas para mostrar.
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </section>
    </main>
  )
}