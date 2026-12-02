import Link from "next/link"
import { redirect } from "next/navigation"
import { PersonasDelegacion } from "@/components/admin/personas-delegacion"
import { getTodasLasPersonasAdmin } from "@/lib/data/personas"
import { getCurrentUserProfile } from "@/lib/auth/get-user"
import { createClient } from "@/lib/supabase/server"
import { normalizarEtapaAfirmador } from "@/lib/utils/etapa-afirmador"

type Filtros = {
  buscar?: string
  estado?: string
  etapa?: string
  asignacion?: string
}

type AdminPersonasPageProps = {
  searchParams: Promise<Filtros>
}

type Afirmador = {
  id: string
  nombre: string | null
  personas_asignadas: number
}

type CasaReino = {
  id: string
  nombre: string
  lider_responsable_id: string | null
  lider_nombre: string | null
  personas_asignadas: number
}

const filtrosRapidos = [
  { label: "Todas", estado: "", asignacion: "" },
  { label: "Nuevas", estado: "nuevo", asignacion: "" },
  { label: "Activas", estado: "activo", asignacion: "" },
  { label: "Pendientes", estado: "pendiente", asignacion: "" },
  { label: "Sin asignar", estado: "", asignacion: "sin-asignar" },
  { label: "Casos especiales", estado: "", asignacion: "casos-especiales" },
  { label: "Afirmadas", estado: "", asignacion: "afirmadas" },
  { label: "Liberadas", estado: "", asignacion: "liberadas" },
]

function crearEnlaceFiltro(
  filtros: Filtros,
  cambios: Partial<Filtros>
) {
  const siguientes = { ...filtros, ...cambios }
  const query = new URLSearchParams()

  if (siguientes.buscar) query.set("buscar", siguientes.buscar)
  if (siguientes.estado) query.set("estado", siguientes.estado)
  if (siguientes.etapa) query.set("etapa", siguientes.etapa)
  if (siguientes.asignacion) {
    query.set("asignacion", siguientes.asignacion)
  }

  const cadena = query.toString()
  return cadena ? `/admin/personas?${cadena}` : "/admin/personas"
}

export default async function AdminPersonasPage({
  searchParams,
}: AdminPersonasPageProps) {
  const currentUser = await getCurrentUserProfile()

  if (!currentUser) {
    redirect("/login")
  }

  if (!currentUser.profile.roles.includes("admin")) {
    redirect("/dashboard")
  }

  const params = await searchParams
  const filtros: Filtros = {
    buscar: params.buscar?.trim() || "",
    estado: params.estado || "",
    etapa: params.etapa || "",
    asignacion: params.asignacion || "",
  }
  const { buscar, estado, etapa, asignacion } = filtros
  const filtroDatos =
    asignacion === "sin-asignar" ||
    asignacion === "liberadas" ||
    asignacion === "afirmadas"
      ? asignacion
      : null
  const supabase = await createClient()
  const [
    todasLasPersonas,
    afirmadoresResult,
    casasResult,
    asignacionesResult,
    casosEspecialesResult,
  ] =
    await Promise.all([
      getTodasLasPersonasAdmin(filtroDatos),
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
      supabase
        .from("reportes_cuidado_pastoral")
        .select("persona_id")
        .eq("caso_especial", true),
    ])

  if (afirmadoresResult.error) {
    console.error(
      "Error cargando afirmadores para asignación:",
      afirmadoresResult.error
    )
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
  if (casosEspecialesResult.error) {
    console.error("Error cargando casos especiales:", casosEspecialesResult.error)
    throw new Error("No se pudieron cargar los casos especiales.")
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

  const afirmadores: Afirmador[] = (afirmadoresResult.data ?? []).map(
    (afirmador) => ({
      ...afirmador,
      personas_asignadas: asignacionesAfirmador.get(afirmador.id) ?? 0,
    })
  )
  const casas: CasaReino[] = (casasResult.data ?? []).map((casa) => ({
    ...casa,
    lider_nombre: casa.lider_responsable_id
      ? lideresPorId.get(casa.lider_responsable_id) ?? null
      : null,
    personas_asignadas: asignacionesCasa.get(casa.id) ?? 0,
  }))
  const personasConCasoEspecial = new Set(
    (casosEspecialesResult.data ?? []).map((reporte) => reporte.persona_id)
  )
  const textoBusqueda = buscar?.toLocaleLowerCase("es-CO") || ""
  const personasFiltradas = todasLasPersonas.filter((persona) => {
    const coincideBusqueda =
      !textoBusqueda ||
      persona.nombre_completo
        .toLocaleLowerCase("es-CO")
        .includes(textoBusqueda) ||
      persona.celular?.includes(buscar || "") ||
      persona.barrio
        ?.toLocaleLowerCase("es-CO")
        .includes(textoBusqueda)
    const coincideEstado =
      !estado || persona.estado_consolidacion === estado
    const coincideEtapa =
      !etapa ||
      normalizarEtapaAfirmador(persona.etapa_actual) === Number(etapa)
    const coincideAsignacion =
      !asignacion ||
      (asignacion === "asignadas" && Boolean(persona.asignado_a_id)) ||
      (asignacion === "sin-asignar" &&
        (!persona.asignado_a_id || !persona.casa_reino_id)) ||
      (asignacion === "numeros-invalidos" &&
        persona.numero_invalido === true) ||
      (asignacion === "casos-especiales" &&
        personasConCasoEspecial.has(persona.id)) ||
      (asignacion === "afirmadas" && Boolean(persona.afirmada_at)) ||
      (asignacion === "liberadas" && Boolean(persona.liberada_at))

    return (
      coincideBusqueda &&
      coincideEstado &&
      coincideEtapa &&
      coincideAsignacion
    )
  })
  const personas = personasFiltradas.map((persona) => ({
    ...persona,
    caso_especial: personasConCasoEspecial.has(persona.id),
  }))
  const hayFiltros = Boolean(buscar || estado || etapa || asignacion)

  return (
    <main className="min-h-screen min-w-0 bg-stone-50 px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6 pb-32">
        <header className="border-b border-stone-200 pb-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">
            Administración / Personas
          </p>
          <h1 className="mt-2 text-2xl font-bold text-stone-900 sm:text-3xl">
            Personas
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-600">
            Encuentra registros, revisa su estado y delega personas a un
            afirmador y una Casa del Reino.
          </p>
        </header>

        <section
          aria-label="Buscar y filtrar personas"
          className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5"
        >
          <form action="/admin/personas" method="get" className="space-y-4">
            <div>
              <label
                htmlFor="buscar"
                className="mb-2 block text-sm font-semibold text-stone-800"
              >
                Buscar persona
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="buscar"
                  type="search"
                  name="buscar"
                  defaultValue={buscar}
                  placeholder="Nombre, celular o barrio"
                  className="min-h-11 min-w-0 flex-1 rounded-xl border border-stone-300 px-4 text-sm text-stone-900 outline-none focus:border-amber-500"
                />
                <button
                  type="submit"
                  className="min-h-11 rounded-xl bg-stone-900 px-5 text-sm font-semibold text-white hover:bg-stone-700"
                >
                  Buscar y aplicar
                </button>
              </div>
            </div>

            <div className="grid gap-3 border-t border-stone-100 pt-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="estado"
                  className="mb-1.5 block text-xs font-semibold text-stone-600"
                >
                  Estado
                </label>
                <select
                  id="estado"
                  name="estado"
                  defaultValue={estado}
                  className="min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm text-stone-700"
                >
                  <option value="">Todos</option>
                  <option value="nuevo">Nuevo</option>
                  <option value="activo">Activo</option>
                  <option value="pendiente">Pendiente</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="etapa"
                  className="mb-1.5 block text-xs font-semibold text-stone-600"
                >
                  Etapa
                </label>
                <select
                  id="etapa"
                  name="etapa"
                  defaultValue={etapa}
                  className="min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm text-stone-700"
                >
                  <option value="">Todas</option>
                  <option value="1">Etapa 1</option>
                  <option value="2">Etapa 2</option>
                  <option value="3">Etapa 3</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="asignacion"
                  className="mb-1.5 block text-xs font-semibold text-stone-600"
                >
                  Asignación
                </label>
                <select
                  id="asignacion"
                  name="asignacion"
                  defaultValue={asignacion}
                  className="min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm text-stone-700"
                >
                  <option value="">Todas</option>
                  <option value="asignadas">Con afirmador</option>
                  <option value="sin-asignar">Sin asignar</option>
                  <option value="numeros-invalidos">Números inválidos</option>
                  <option value="casos-especiales">Casos especiales</option>
                  <option value="afirmadas">Afirmadas</option>
                  <option value="liberadas">Liberadas</option>
                </select>
              </div>
            </div>
          </form>

          <div className="mt-5 border-t border-stone-100 pt-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-stone-500">
              Vistas rápidas
            </p>
            <div className="flex flex-wrap gap-2">
              {filtrosRapidos.map((filtro) => {
                const seleccionado =
                  (estado || "") === filtro.estado &&
                  (asignacion || "") === filtro.asignacion
                return (
                  <Link
                    key={filtro.label}
                    href={crearEnlaceFiltro(filtros, {
                      estado: filtro.estado,
                      asignacion: filtro.asignacion,
                    })}
                    aria-current={seleccionado ? "page" : undefined}
                    className={`min-h-11 rounded-full border px-4 py-3 text-xs font-semibold transition ${
                      seleccionado
                        ? "border-stone-900 bg-stone-900 text-white"
                        : "border-stone-200 bg-white text-stone-700 hover:border-amber-400"
                    }`}
                  >
                    {filtro.label}
                  </Link>
                )
              })}
            </div>
          </div>

          {hayFiltros ? (
            <div className="mt-4 flex justify-end">
              <Link
                href="/admin/personas"
                className="text-sm font-semibold text-amber-700 hover:underline"
              >
                Limpiar filtros
              </Link>
            </div>
          ) : null}
        </section>

        <section aria-labelledby="resultados-title">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2
                id="resultados-title"
                className="text-lg font-semibold text-stone-900"
              >
                {asignacion === "sin-asignar"
                  ? "Cola sin asignar"
                  : asignacion === "casos-especiales"
                    ? "Casos especiales"
                  : asignacion === "liberadas"
                    ? "Personas liberadas"
                    : asignacion === "afirmadas"
                      ? "Personas afirmadas"
                    : "Resultados"}
              </h2>
              <p className="mt-1 text-sm text-stone-500">
                {personas.length} de {todasLasPersonas.length} personas
              </p>
            </div>
          </div>
          <PersonasDelegacion
            personas={personas}
            afirmadores={afirmadores}
            casas={casas}
            esColaSinAsignar={asignacion === "sin-asignar"}
            mostrarLiberadas={asignacion === "liberadas"}
            mostrarAfirmadas={asignacion === "afirmadas"}
          />
        </section>
      </div>
    </main>
  )
}
