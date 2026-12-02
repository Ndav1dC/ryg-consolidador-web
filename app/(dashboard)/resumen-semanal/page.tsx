import { redirect } from "next/navigation"
import { Topbar } from "@/components/dashboard/topbar"
import { ResumenSemanalLista } from "@/components/escuelas/resumen-semanal-lista"
import {
  getActiveRole,
  getCurrentUserProfile,
} from "@/lib/auth/get-user"
import { getResumenSemanalEscuelas } from "@/lib/data/escuelas"

type Props = {
  searchParams: Promise<{
    semana?: string | string[]
  }>
}

export default async function ResumenSemanalPage({ searchParams }: Props) {
  const [userData, params] = await Promise.all([
    getCurrentUserProfile(),
    searchParams,
  ])
  const roles = userData?.profile.roles ?? []
  const rolActivo = await getActiveRole(roles)

  if (rolActivo !== "admin" && rolActivo !== "afirmador") {
    redirect("/personas")
  }

  const semanaParam = Array.isArray(params.semana)
    ? params.semana[0]
    : params.semana
  const alcance = rolActivo === "admin" ? "admin" : "afirmador"
  const resumen = await getResumenSemanalEscuelas(semanaParam, alcance)

  return (
    <main>
      <Topbar
        title="Resumen semanal"
        subtitle="Asistencia de escuelas, visitas realizadas y logros confirmados."
      />
      <section className="px-4 py-6 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <ResumenSemanalLista resumen={resumen} esAdmin={alcance === "admin"} />
        </div>
      </section>
    </main>
  )
}
