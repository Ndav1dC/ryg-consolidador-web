import Link from "next/link"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import {
  getActiveRole,
  getCurrentUserProfile,
} from "@/lib/auth/get-user"
import { BotonEliminar } from "./boton-eliminar"
import {
  corregirYReactivarNumeroAction,
  liberarNumeroInvalidoAction,
} from "./actions"

type PersonaNumeroInvalido = {
  id: string
  nombre_completo: string
  celular: string
  created_at: string | null
  ultima_gestion_fecha: string | null
}

function formatearFecha(fecha: string | null | undefined) {
  if (!fecha) return "Sin fecha"

  // Acepta tanto YYYY-MM-DD como una fecha con hora de Supabase.
  const coincidencia = fecha
    .trim()
    .match(/^(\d{4})-(\d{2})-(\d{2})(?:$|[T ])/)

  if (!coincidencia) return "Fecha no disponible"

  const [, anio, mes, dia] = coincidencia
  const fechaValida = new Date(
    `${anio}-${mes}-${dia}T12:00:00Z`
  )

  if (
    Number.isNaN(fechaValida.getTime()) ||
    fechaValida.getUTCFullYear() !== Number(anio) ||
    fechaValida.getUTCMonth() + 1 !== Number(mes) ||
    fechaValida.getUTCDate() !== Number(dia)
  ) {
    return "Fecha no disponible"
  }

  return new Intl.DateTimeFormat("es-CO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "America/Bogota",
  }).format(fechaValida)
}

export default async function NumerosInvalidosPage() {
  const supabase = await createClient()
  const currentUser = await getCurrentUserProfile()

  if (!currentUser) {
    redirect("/login")
  }

  const usuario = currentUser.profile
  const rolActivo = await getActiveRole(usuario.roles)
  const esAfirmador =
    rolActivo === "afirmador" && usuario.roles.includes("afirmador")
  const esAdmin = rolActivo === "admin" && usuario.roles.includes("admin")

  if (!esAfirmador && !esAdmin) {
    redirect("/personas")
  }

  let consultaInvalidos = supabase
    .from("personas")
    .select(
      "id, nombre_completo, celular, created_at, ultima_gestion_fecha"
    )
    .eq("numero_invalido", true)
    .is("liberada_at", null)
    .order("ultima_gestion_fecha", {
      ascending: false,
      nullsFirst: false,
    })

  if (esAfirmador) {
    consultaInvalidos = consultaInvalidos.eq("asignado_a_id", usuario.id)
  }

  const { data: personasInvalidas, error: personasError } =
    await consultaInvalidos

  if (personasError) {
    throw new Error(
      `No se pudieron consultar las personas inválidas: ${personasError.message}`
    )
  }

  const numerosInvalidos =
    (personasInvalidas ?? []) as PersonaNumeroInvalido[]

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            href="/personas"
            className="text-sm font-medium text-amber-600 hover:text-amber-700"
          >
            ← Volver a mis personas
          </Link>

          <h1 className="mt-3 text-3xl font-bold text-stone-900">
            Números inválidos
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-600">
            {esAfirmador
              ? "Aquí aparecen las personas asignadas a ti con número inválido. Corrige el celular para reactivarlas en la Etapa 2 o libéralas con un motivo."
              : "Aquí aparecen las personas con número inválido. Si fue un error de registro, puedes eliminarlas definitivamente."}
          </p>
        </div>

        <div className="rounded-2xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
          {numerosInvalidos.length}{" "}
          {numerosInvalidos.length === 1
            ? "persona"
            : "personas"}
        </div>
      </div>

      {numerosInvalidos.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-stone-300 bg-white px-6 py-16 text-center">
          <h2 className="text-lg font-semibold text-stone-900">
            No tienes números inválidos
          </h2>

          <p className="mt-2 text-sm text-stone-600">
            Las personas marcadas como “Número inválido o equivocado”
            aparecerán aquí.
          </p>
        </section>
      ) : (
        <section className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm">
          <div className="divide-y divide-stone-100">
            {numerosInvalidos.map((persona) => {
              const fechaInvalida = persona.ultima_gestion_fecha

              return (
                <article
                  key={persona.id}
                  className="p-5 sm:p-6"
                >
                  <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                      <h2 className="text-lg font-semibold text-stone-900">
                        {persona.nombre_completo}
                      </h2>

                      <div className="mt-2 flex flex-col gap-1 text-sm text-stone-600">
                        <p>
                          Celular registrado:{" "}
                          <span className="font-medium text-stone-800">
                            {persona.celular || "Sin celular"}
                          </span>
                        </p>

                        <p>
                          Marcado como inválido:{" "}
                          {formatearFecha(fechaInvalida)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col gap-3 sm:flex-row lg:justify-end">
                      {esAfirmador ? (
                        <>
                          <form action={corregirYReactivarNumeroAction}>
                          <input
                            type="hidden"
                            name="persona_id"
                            value={persona.id}
                          />

                            <div className="flex flex-col gap-2 sm:flex-row">
                              <input
                                name="celular"
                                type="tel"
                                defaultValue={persona.celular || ""}
                                placeholder="Nuevo celular"
                                className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-amber-500 sm:w-48"
                                required
                              />

                              <button
                                type="submit"
                                className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-600"
                              >
                                Corregir y reactivar
                              </button>
                            </div>
                          </form>
                          <form
                            action={liberarNumeroInvalidoAction}
                            className="flex flex-col gap-2"
                          >
                            <input
                              type="hidden"
                              name="persona_id"
                              value={persona.id}
                            />
                            <select
                              name="motivo"
                              defaultValue=""
                              required
                              aria-label="Motivo para liberar"
                              className="min-h-11 rounded-xl border border-stone-300 bg-white px-3 text-sm"
                            >
                              <option value="" disabled>
                                Motivo para liberar
                              </option>
                              <option value="no_volvio_servicio_sin_contacto_amigo">
                                No volvió y no se contactó a un amigo
                              </option>
                              <option value="numero_invalido">
                                Número inválido
                              </option>
                              <option value="rechazo">
                                Rechazó continuar
                              </option>
                              <option value="otro">Otro</option>
                            </select>
                            <input
                              name="detalle"
                              type="text"
                              maxLength={500}
                              placeholder="Detalle si eliges Otro"
                              aria-label="Detalle del motivo"
                              className="min-h-11 rounded-xl border border-stone-300 px-3 text-sm"
                            />
                            <button
                              type="submit"
                              className="min-h-11 rounded-xl border border-amber-300 bg-amber-50 px-4 text-sm font-semibold text-amber-900 hover:bg-amber-100"
                            >
                              Liberar con motivo
                            </button>
                          </form>
                        </>
                      ) : (
                        <BotonEliminar
                          personaId={persona.id}
                          nombrePersona={persona.nombre_completo}
                        />
                      )}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      )}
    </main>
  )
}