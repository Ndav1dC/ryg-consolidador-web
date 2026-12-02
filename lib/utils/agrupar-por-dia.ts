const TIME_ZONE = "America/Bogota"
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/

export type FiltroDia = "todos" | "domingo" | "jueves" | "otros"

export type GrupoPorDia<T> = {
  fecha: string
  etiqueta: string
  diaSemana: string
  personas: T[]
}

function getPartesFecha(value: string | Date) {
  const date =
    typeof value === "string" && DATE_KEY_PATTERN.test(value)
      ? new Date(`${value}T12:00:00-05:00`)
      : new Date(value)

  if (Number.isNaN(date.getTime())) {
    throw new RangeError("Fecha inválida para el calendario de Bogotá.")
  }

  return new Intl.DateTimeFormat("es-CO", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "long",
  }).formatToParts(date)
}

export function fechaClaveBogota(value: string | Date): string {
  const parts = getPartesFecha(value)
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value

  const year = part("year")
  const month = part("month")
  const day = part("day")

  if (!year || !month || !day) {
    throw new Error("No se pudo obtener la fecha de Bogotá.")
  }

  return `${year}-${month}-${day}`
}

export function diasCalendarioBogota(
  inicio: string | Date,
  fin: string | Date
): number {
  const inicioClave = fechaClaveBogota(inicio)
  const finClave = fechaClaveBogota(fin)
  const fechaOrdinal = (clave: string) =>
    new Date(`${clave}T12:00:00-05:00`).getTime()

  return Math.round(
    (fechaOrdinal(finClave) - fechaOrdinal(inicioClave)) /
      (24 * 60 * 60 * 1000)
  )
}

export function agruparPorDia<T extends { created_at: string }>(
  personas: T[],
  filtro: FiltroDia = "todos"
): GrupoPorDia<T>[] {
  const grupos = new Map<string, GrupoPorDia<T>>()

  for (const persona of personas) {
    const fecha = fechaClaveBogota(persona.created_at)
    const parts = getPartesFecha(persona.created_at)
    const diaSemana =
      parts.find((part) => part.type === "weekday")?.value ?? ""

    const coincideFiltro =
      filtro === "todos" ||
      (filtro === "domingo" && diaSemana === "domingo") ||
      (filtro === "jueves" && diaSemana === "jueves") ||
      (filtro === "otros" &&
        diaSemana !== "domingo" &&
        diaSemana !== "jueves")

    if (!coincideFiltro) {
      continue
    }

    const partesEtiqueta = new Intl.DateTimeFormat("es-CO", {
      timeZone: TIME_ZONE,
      weekday: "long",
      day: "numeric",
      month: "short",
    }).formatToParts(new Date(persona.created_at))
    const etiquetaFecha = [
      partesEtiqueta.find((part) => part.type === "weekday")?.value,
      partesEtiqueta.find((part) => part.type === "day")?.value,
      partesEtiqueta.find((part) => part.type === "month")?.value,
    ]
      .filter(Boolean)
      .join(" ")
    const grupo = grupos.get(fecha) ?? {
      fecha,
      etiqueta: `${etiquetaFecha.charAt(0).toUpperCase()}${etiquetaFecha.slice(1)}`,
      diaSemana,
      personas: [],
    }

    grupo.personas.push(persona)
    grupos.set(fecha, grupo)
  }

  return [...grupos.values()]
    .map((grupo) => ({
      ...grupo,
      personas: [...grupo.personas].sort(
        (a, b) =>
          new Date(b.created_at).getTime() -
          new Date(a.created_at).getTime()
      ),
    }))
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
}
