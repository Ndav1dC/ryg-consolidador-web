import { redirect } from "next/navigation"
import { Topbar } from "@/components/dashboard/topbar"
import { VisitasCasaReinoPanel } from "@/components/casas-reino/visitas-panel"
import {
  getActiveRole,
  getCurrentUserProfile,
} from "@/lib/auth/get-user"
import { getVisitasCasaReinoPendientes } from "@/lib/data/casa-reino"
import { getVisitasCasaReinoRealizadas } from "@/lib/data/visitas-realizadas"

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

  const [pendientes, realizadas] = await Promise.all([
    getVisitasCasaReinoPendientes(currentUser.profile.id, esAdmin),
    getVisitasCasaReinoRealizadas(),
  ])

  return (
    <main>
      <Topbar
        title="Visitas de Casa del Reino"
        subtitle="Consulta las visitas pendientes y el historial de visitas realizadas."
      />
      <section className="px-4 py-6 lg:px-8">
        <div className="mx-auto max-w-5xl space-y-5">
          <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-stone-600">
              Verde: dentro del plazo · Ámbar: último día · Rojo: vencida.
              La extensión por aplazamiento puede utilizarse una sola vez.
            </p>
          </div>
          <VisitasCasaReinoPanel
            pendientes={pendientes}
            realizadas={realizadas}
          />
        </div>
      </section>
    </main>
  )
}
