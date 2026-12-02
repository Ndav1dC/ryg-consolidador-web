import { redirect } from "next/navigation"
import { Topbar } from "@/components/dashboard/topbar"
import { VisitasPendientes } from "@/components/casas-reino/visitas-pendientes"
import {
  getActiveRole,
  getCurrentUserProfile,
} from "@/lib/auth/get-user"
import { getVisitasCasaReinoPendientes } from "@/lib/data/casa-reino"

export default async function VisitasCasaReinoPage() {
  const currentUser = await getCurrentUserProfile()
  if (!currentUser) redirect("/login")

  const roles = currentUser.profile.roles
  const rolActivo = await getActiveRole(roles)
  const esAdmin = roles.includes("admin")
  const esLider =
    roles.includes("lider_casa_reino") &&
    (rolActivo === "lider_casa_reino" || esAdmin)

  if (!esAdmin && !esLider) redirect("/personas")

  const visitas = await getVisitasCasaReinoPendientes(
    currentUser.profile.id,
    esAdmin
  )

  return (
    <main>
      <Topbar
        title="Visitas pendientes"
        subtitle="Gestiona la visita inicial y reporta el resultado para cada persona asignada a Casa del Reino."
      />
      <section className="px-4 py-6 lg:px-8">
        <div className="mx-auto max-w-5xl space-y-5">
          <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-stone-900">
              Visitas pendientes
            </h2>
            <p className="mt-1 text-sm text-stone-600">
              Verde: dentro del plazo · Ámbar: último día hábil · Rojo: vencida.
              La extensión por aplazamiento puede utilizarse una sola vez.
            </p>
            <p className="mt-3 text-xs font-medium text-stone-500">
              {visitas.length} {visitas.length === 1 ? "visita pendiente" : "visitas pendientes"}
            </p>
          </div>
          <VisitasPendientes visitas={visitas} />
        </div>
      </section>
    </main>
  )
}
