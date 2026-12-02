export type FechaBogota = {
  anio: number
  mes: number
  dia: number
}

export function obtenerFechaBogota(fecha: Date): FechaBogota {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(fecha)

  return {
    anio: Number(partes.find((parte) => parte.type === "year")?.value),
    mes: Number(partes.find((parte) => parte.type === "month")?.value),
    dia: Number(partes.find((parte) => parte.type === "day")?.value),
  }
}

export function inicioDiaBogota(
  anio: number,
  mes: number,
  dia: number
): string {
  return new Date(Date.UTC(anio, mes - 1, dia, 5)).toISOString()
}

export function limitesMesBogota(fecha: Date) {
  const { anio, mes } = obtenerFechaBogota(fecha)

  return {
    inicio: inicioDiaBogota(anio, mes, 1),
    fin: inicioDiaBogota(anio, mes + 1, 1),
  }
}
