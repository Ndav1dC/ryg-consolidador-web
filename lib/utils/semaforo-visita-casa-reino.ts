import { fechaClaveBogota } from "@/lib/utils/agrupar-por-dia"
import type { VisitaCasaReino } from "@/types/database"

export type SemaforoVisitaCasaReino = {
  label: string
  style: string
  marker: string
}

export function obtenerSemaforoVisitaCasaReino(
  visita: Pick<
    VisitaCasaReino,
    "fecha_limite" | "estado" | "causa_no_visita" | "dias_extra_lider_hasta"
  >,
  hoy = fechaClaveBogota(new Date())
): SemaforoVisitaCasaReino {
  const vencimientoLider =
    visita.estado === "no_realizada" &&
    visita.causa_no_visita === "lider" &&
    visita.dias_extra_lider_hasta
      ? visita.dias_extra_lider_hasta
      : null
  const fechaLimiteVigente = vencimientoLider ?? visita.fecha_limite
  const esIncumplimientoLider = vencimientoLider !== null

  if (hoy > fechaLimiteVigente) {
    return {
      label: esIncumplimientoLider ? "Vencida (líder)" : "Vencida",
      style: "bg-red-100 text-red-800",
      marker: "bg-red-600",
    }
  }
  if (hoy === fechaLimiteVigente) {
    return {
      label: esIncumplimientoLider ? "Último día (líder)" : "Último día",
      style: "bg-amber-100 text-amber-800",
      marker: "bg-amber-500",
    }
  }
  return {
    label: esIncumplimientoLider ? "Plazo del líder" : "En plazo",
    style: "bg-emerald-100 text-emerald-800",
    marker: "bg-emerald-600",
  }
}
