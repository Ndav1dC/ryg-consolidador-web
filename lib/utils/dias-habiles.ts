const TIME_ZONE = "America/Bogota"
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000

export const PLAZO_VISITA_DIAS = 5
export const PLAZO_LIDER_DIAS_HABILES = 2

function fechaBogota(value: string | Date) {
  const isDateKey = typeof value === "string" && DATE_KEY_PATTERN.test(value)
  const date = isDateKey
    ? new Date(`${value}T12:00:00-05:00`)
    : new Date(value)

  if (Number.isNaN(date.getTime())) {
    throw new RangeError("Fecha inválida para el calendario de Bogotá.")
  }
  if (isDateKey && date.toISOString().slice(0, 10) !== value) {
    throw new RangeError("Fecha inválida para el calendario de Bogotá.")
  }

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date)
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

export function sumarDiasCalendarioBogota(
  fecha: string | Date,
  cantidad: number
): string {
  if (!Number.isInteger(cantidad)) {
    throw new RangeError("La cantidad de días calendario debe ser un entero.")
  }

  const [year, month, day] = fechaBogota(fecha).split("-").map(Number)
  const current = new Date(Date.UTC(year, month - 1, day, 12))
  current.setUTCDate(current.getUTCDate() + cantidad)

  return [
    current.getUTCFullYear(),
    String(current.getUTCMonth() + 1).padStart(2, "0"),
    String(current.getUTCDate()).padStart(2, "0"),
  ].join("-")
}

export function sumarDiasHabiles(
  fecha: string | Date,
  cantidad: number
): string {
  if (!Number.isInteger(cantidad)) {
    throw new RangeError("La cantidad de días hábiles debe ser un entero.")
  }

  const [year, month, day] = fechaBogota(fecha).split("-").map(Number)
  const current = new Date(Date.UTC(year, month - 1, day, 12))
  const direction = Math.sign(cantidad)
  let remaining = Math.abs(cantidad)

  while (remaining > 0) {
    current.setTime(current.getTime() + direction * DAY_IN_MILLISECONDS)
    const weekday = current.getUTCDay()

    if (weekday !== 0 && weekday !== 6) {
      remaining -= 1
    }
  }

  return [
    current.getUTCFullYear(),
    String(current.getUTCMonth() + 1).padStart(2, "0"),
    String(current.getUTCDate()).padStart(2, "0"),
  ].join("-")
}
