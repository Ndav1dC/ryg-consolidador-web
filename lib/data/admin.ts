import "server-only"

import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { getCurrentUserProfile } from "@/lib/auth/get-user"

export type AdminSummary = {
  totalPersonas: number
  personasNuevas: number
  personasActivas: number
  personasConsolidadas: number
  personasSinAsignar: number
  personasLiberadasEsteMes: number
  seguimientosPendientes: number
  casasReino: number
  usuariosActivos: number
  porEtapa: {
    etapa: number
    label: string
    cantidad: number
  }[]
}

function esAdministrador(rolActivo: string, roles: string[]) {
  return rolActivo === "admin" || roles.includes("admin")
}

function limitesMesBogota(fecha: Date) {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(fecha)
  const anio = Number(partes.find((parte) => parte.type === "year")?.value)
  const mes = Number(partes.find((parte) => parte.type === "month")?.value)
  const inicio = new Date(Date.UTC(anio, mes - 1, 1, 5))
  const fin = new Date(Date.UTC(anio, mes, 1, 5))

  return { inicio: inicio.toISOString(), fin: fin.toISOString() }
}

export async function getAdminSummary(): Promise<AdminSummary> {
  const supabase = await createClient()
  const currentUser = await getCurrentUserProfile()

  if (!currentUser) {
    redirect("/login")
  }

  const roles = currentUser.profile?.roles ?? []
  const rolActivo = currentUser.profile?.rol ?? ""

  if (!esAdministrador(rolActivo, roles)) {
    redirect("/dashboard")
  }

  const mesActual = limitesMesBogota(new Date())
  const [
    personasResult,
    nuevasResult,
    activasResult,
    consolidadasResult,
    sinAsignarResult,
    seguimientosResult,
    casasResult,
    usuariosResult,
    liberadasEsteMesResult,
  ] = await Promise.all([
    supabase
      .from("personas")
      .select("id", { count: "exact", head: true }),

    supabase
      .from("personas")
      .select("id", { count: "exact", head: true })
      .eq("estado_consolidacion", "nuevo"),

    supabase
      .from("personas")
      .select("id", { count: "exact", head: true })
      .eq("estado_consolidacion", "activo"),

    supabase
      .from("personas")
      .select("id", { count: "exact", head: true })
      .eq("estado_consolidacion", "consolidado"),

    supabase
      .from("personas")
      .select("id", { count: "exact", head: true })
      .or("asignado_a_id.is.null,casa_reino_id.is.null")
      .is("liberada_at", null),

    supabase
      .from("seguimientos")
      .select("id", { count: "exact", head: true })
      .eq("estado", "pendiente"),

    supabase
      .from("casas_reino")
      .select("id", { count: "exact", head: true }),

    // El esquema compartido no tiene una columna usuarios.activo.
    // Por ahora cuenta todos los usuarios, sin afirmar que estén activos.
    supabase
      .from("usuarios")
      .select("id", { count: "exact", head: true }),

    supabase
      .from("personas")
      .select("id", { count: "exact", head: true })
      .gte("liberada_at", mesActual.inicio)
      .lt("liberada_at", mesActual.fin),
  ])

  const consultas = [
    { nombre: "total de personas", resultado: personasResult },
    { nombre: "personas nuevas", resultado: nuevasResult },
    { nombre: "personas activas", resultado: activasResult },
    { nombre: "personas consolidadas", resultado: consolidadasResult },
    { nombre: "personas sin asignar", resultado: sinAsignarResult },
    { nombre: "seguimientos pendientes", resultado: seguimientosResult },
    { nombre: "Casas del Reino", resultado: casasResult },
    { nombre: "usuarios", resultado: usuariosResult },
    {
      nombre: "personas liberadas este mes",
      resultado: liberadasEsteMesResult,
    },
  ]

  const fallidas = consultas
    .filter(({ resultado }) => resultado.error)
    .map(({ nombre, resultado }) => ({
      consulta: nombre,
      code: resultado.error?.code,
      message: resultado.error?.message,
      details: resultado.error?.details,
      hint: resultado.error?.hint,
    }))

  if (fallidas.length > 0) {
    console.error("Consultas fallidas del resumen:", fallidas)
    throw new Error("No se pudo cargar el resumen administrativo.")
  }

  const { data: etapasData, error: etapasError } = await supabase
    .from("personas")
    .select("etapa_actual")

  if (etapasError) {
    console.error("Error cargando etapas:", {
      code: etapasError.code,
      message: etapasError.message,
      details: etapasError.details,
      hint: etapasError.hint,
    })

    throw new Error("No se pudieron cargar las etapas.")
  }

  const etapas = [
    { etapa: 1, label: "Primera llamada" },
    { etapa: 2, label: "Asistencia al culto" },
    { etapa: 3, label: "Casa del Reino" },
    { etapa: 4, label: "Discipulado" },
    { etapa: 5, label: "Consolidación" },
  ].map((item) => ({
    ...item,
    cantidad: (etapasData ?? []).filter(
      (persona) => Number(persona.etapa_actual) === item.etapa
    ).length,
  }))

  return {
    totalPersonas: personasResult.count ?? 0,
    personasNuevas: nuevasResult.count ?? 0,
    personasActivas: activasResult.count ?? 0,
    personasConsolidadas: consolidadasResult.count ?? 0,
    personasSinAsignar: sinAsignarResult.count ?? 0,
    personasLiberadasEsteMes: liberadasEsteMesResult.count ?? 0,
    seguimientosPendientes: seguimientosResult.count ?? 0,
    casasReino: casasResult.count ?? 0,
    usuariosActivos: usuariosResult.count ?? 0,
    porEtapa: etapas,
  }
}