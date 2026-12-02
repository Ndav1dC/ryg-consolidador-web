import { readFile } from "node:fs/promises"
import path from "node:path"

import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
} from "pdf-lib"

import {
  getReporteAfirmacion,
  type FilaDesgloseAfirmacion,
  type MetricasAfirmacion,
  type MesAfirmacion,
  type ReporteMensualAfirmacion,
  type SemanaAfirmacion,
} from "@/lib/data/reporte-afirmacion"
import { obtenerFechaBogota } from "@/lib/utils/fechas-bogota"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const NEGRO = rgb(0.14, 0.13, 0.12)
const GRIS = rgb(0.43, 0.41, 0.39)
const BORDE = rgb(0.89, 0.87, 0.84)
const FONDO = rgb(0.97, 0.96, 0.94)
const DORADO = rgb(0.71, 0.33, 0.04)
const AZUL = rgb(0.15, 0.39, 0.72)
const VERDE = rgb(0.06, 0.46, 0.41)
const MORADO = rgb(0.49, 0.23, 0.73)
const ROJO = rgb(0.75, 0.07, 0.22)

const ANCHO = 595
const ALTO = 842
const MARGEN = 44
const ANCHO_CONTENIDO = ANCHO - 2 * MARGEN
const MAX_FILAS_POR_PAGINA = 26

type Fuentes = {
  regular: PDFFont
  negrita: PDFFont
}

type GraficaFila = {
  etiqueta: string
  registradas: number
  llegaron: number
  liberadas: number
  afirmadas: number
  enProceso?: number
}

function fechaGeneracion() {
  return new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date())
}

function textoAjustado(
  pagina: PDFPage,
  texto: string,
  x: number,
  y: number,
  ancho: number,
  fuente: PDFFont,
  tamano: number,
  color = NEGRO
) {
  let tamanoFinal = tamano
  while (
    fuente.widthOfTextAtSize(texto, tamanoFinal) > ancho &&
    tamanoFinal > 6
  ) {
    tamanoFinal -= 0.5
  }
  pagina.drawText(texto, {
    x,
    y,
    size: tamanoFinal,
    font: fuente,
    color,
  })
}

function textoEnvuelto(
  pagina: PDFPage,
  texto: string,
  x: number,
  y: number,
  ancho: number,
  fuente: PDFFont,
  tamano: number,
  color = GRIS,
  altoLinea = 13
) {
  const palabras = texto.split(/\s+/)
  let linea = ""
  let posicionY = y

  for (const palabra of palabras) {
    const candidata = linea ? `${linea} ${palabra}` : palabra
    if (
      linea &&
      fuente.widthOfTextAtSize(candidata, tamano) > ancho
    ) {
      pagina.drawText(linea, {
        x,
        y: posicionY,
        size: tamano,
        font: fuente,
        color,
      })
      posicionY -= altoLinea
      linea = palabra
    } else {
      linea = candidata
    }
  }

  if (linea) {
    pagina.drawText(linea, {
      x,
      y: posicionY,
      size: tamano,
      font: fuente,
      color,
    })
    posicionY -= altoLinea
  }
  return posicionY
}

function dibujarEncabezado(
  pagina: PDFPage,
  titulo: string,
  subtitulo: string,
  logo: Awaited<ReturnType<PDFDocument["embedPng"]>>,
  fuentes: Fuentes
) {
  const tamanoLogo = logo.scale(1)
  const factorLogo = Math.min(
    150 / tamanoLogo.width,
    58 / tamanoLogo.height
  )
  pagina.drawImage(logo, {
    x: MARGEN,
    y: ALTO - 42 - tamanoLogo.height * factorLogo,
    width: tamanoLogo.width * factorLogo,
    height: tamanoLogo.height * factorLogo,
  })
  textoAjustado(
    pagina,
    titulo.toLocaleUpperCase("es-CO"),
    MARGEN,
    ALTO - 124,
    ANCHO_CONTENIDO,
    fuentes.negrita,
    18
  )
  textoAjustado(
    pagina,
    subtitulo,
    MARGEN,
    ALTO - 145,
    ANCHO_CONTENIDO,
    fuentes.regular,
    9,
    GRIS
  )
  pagina.drawLine({
    start: { x: MARGEN, y: ALTO - 160 },
    end: { x: ANCHO - MARGEN, y: ALTO - 160 },
    thickness: 1,
    color: BORDE,
  })
}

function dibujarPie(
  pagina: PDFPage,
  numeroPagina: number,
  totalPaginas: number,
  fuentes: Fuentes
) {
  pagina.drawLine({
    start: { x: MARGEN, y: 46 },
    end: { x: ANCHO - MARGEN, y: 46 },
    thickness: 1,
    color: BORDE,
  })
  pagina.drawText(
    `Reino y Gloria | Reporte de afirmacion | Pagina ${numeroPagina} de ${totalPaginas}`,
    {
      x: MARGEN,
      y: 30,
      size: 8,
      font: fuentes.regular,
      color: GRIS,
    }
  )
}

function dibujarTarjeta(
  pagina: PDFPage,
  x: number,
  y: number,
  ancho: number,
  titulo: string,
  valor: number,
  fuentes: Fuentes,
  variacion?: number
) {
  pagina.drawRectangle({
    x,
    y,
    width: ancho,
    height: 72,
    color: FONDO,
    borderColor: BORDE,
    borderWidth: 1,
  })
  textoAjustado(
    pagina,
    titulo,
    x + 7,
    y + 51,
    ancho - 14,
    fuentes.regular,
    8,
    GRIS
  )
  textoAjustado(
    pagina,
    valor.toLocaleString("es-CO"),
    x + 7,
    y + 28,
    ancho - 14,
    fuentes.negrita,
    17
  )
  if (variacion !== undefined) {
    const prefijo = variacion > 0 ? "+" : ""
    const color = variacion > 0 ? VERDE : variacion < 0 ? ROJO : GRIS
    textoAjustado(
      pagina,
      `vs. mes anterior: ${prefijo}${variacion.toLocaleString("es-CO")}`,
      x + 7,
      y + 10,
      ancho - 14,
      fuentes.regular,
      6.5,
      color
    )
  }
}

function dibujarTarjetasAnuales(
  pagina: PDFPage,
  metricas: MetricasAfirmacion,
  fuentes: Fuentes
) {
  const tarjetas: { titulo: string; clave: keyof MetricasAfirmacion }[] = [
    { titulo: "Registradas", clave: "registradas" },
    { titulo: "Llegaron", clave: "llegaron" },
    { titulo: "Liberadas", clave: "liberadas" },
    { titulo: "Afirmadas", clave: "afirmadas" },
    { titulo: "En proceso actual", clave: "enProceso" },
  ]
  const espacio = 7
  const ancho = (ANCHO_CONTENIDO - espacio * 4) / 5

  tarjetas.forEach((tarjeta, indice) => {
    dibujarTarjeta(
      pagina,
      MARGEN + indice * (ancho + espacio),
      562,
      ancho,
      tarjeta.titulo,
      metricas[tarjeta.clave],
      fuentes
    )
  })
}

function dibujarTablaAnual(
  pagina: PDFPage,
  meses: MesAfirmacion[],
  fuentes: Fuentes
) {
  const encabezadoY = 530
  const columnas = [
    { titulo: "Mes", x: 52, ancho: 108 },
    { titulo: "Registradas", x: 164, ancho: 74 },
    { titulo: "Llegaron", x: 243, ancho: 67 },
    { titulo: "Liberadas", x: 314, ancho: 67 },
    { titulo: "Afirmadas", x: 385, ancho: 67 },
    { titulo: "En proceso", x: 456, ancho: 88 },
  ]
  pagina.drawRectangle({
    x: MARGEN,
    y: encabezadoY - 8,
    width: ANCHO_CONTENIDO,
    height: 24,
    color: FONDO,
  })
  for (const columna of columnas) {
    textoAjustado(
      pagina,
      columna.titulo,
      columna.x,
      encabezadoY,
      columna.ancho,
      fuentes.negrita,
      7.5,
      NEGRO
    )
  }

  meses.forEach((mes, indice) => {
    const y = encabezadoY - 23 - indice * 20
    if (indice % 2 === 1) {
      pagina.drawRectangle({
        x: MARGEN,
        y: y - 5,
        width: ANCHO_CONTENIDO,
        height: 18,
        color: FONDO,
      })
    }
    textoAjustado(pagina, mes.nombre, 52, y, 108, fuentes.regular, 8)
    const cantidades = [
      mes.registradas,
      mes.llegaron,
      mes.liberadas,
      mes.afirmadas,
      mes.enProceso,
    ]
    cantidades.forEach((cantidad, cantidadIndice) => {
      const columna = columnas[cantidadIndice + 1]
      const texto = cantidad.toLocaleString("es-CO")
      const anchoTexto = fuentes.regular.widthOfTextAtSize(texto, 8)
      pagina.drawText(texto, {
        x: columna.x + columna.ancho - anchoTexto,
        y,
        size: 8,
        font: fuentes.regular,
        color: NEGRO,
      })
    })
  })
}

function dibujarFilaAnual(
  pagina: PDFPage,
  etiqueta: string,
  valores: number[],
  fuentes: Fuentes,
  y: number,
  fuerte = false
) {
  const columnas = [
    { x: 52, ancho: 108 },
    { x: 164, ancho: 74 },
    { x: 243, ancho: 67 },
    { x: 314, ancho: 67 },
    { x: 385, ancho: 67 },
    { x: 456, ancho: 88 },
  ]
  const fuente = fuerte ? fuentes.negrita : fuentes.regular
  textoAjustado(pagina, etiqueta, columnas[0].x, y, columnas[0].ancho, fuente, 8)
  valores.forEach((valor, indice) => {
    const columna = columnas[indice + 1]
    const texto = valor.toLocaleString("es-CO")
    const anchoTexto = fuente.widthOfTextAtSize(texto, 8)
    pagina.drawText(texto, {
      x: columna.x + columna.ancho - anchoTexto,
      y,
      size: 8,
      font: fuente,
      color: NEGRO,
    })
  })
}

function dibujarGrafica(
  pagina: PDFPage,
  filas: GraficaFila[],
  fuentes: Fuentes,
  anual: boolean
) {
  const baseY = anual ? 315 : 130
  const alto = anual ? 255 : 190
  const maximo = Math.max(
    1,
    ...filas.flatMap((fila) => [
      fila.registradas,
      fila.llegaron,
      fila.liberadas,
      fila.afirmadas,
      ...(anual && fila.enProceso !== undefined ? [fila.enProceso] : []),
    ])
  )
  const inicioX = anual ? 61 : 63
  const pasoX = filas.length > 1 ? 456 / filas.length : 0
  const colores = [DORADO, AZUL, VERDE, MORADO]
  const claves = ["registradas", "llegaron", "liberadas", "afirmadas"] as const
  const puntosProceso: { x: number; y: number }[] = []

  for (let nivel = 0; nivel <= 4; nivel += 1) {
    const y = baseY + (alto * nivel) / 4
    pagina.drawLine({
      start: { x: MARGEN + 10, y },
      end: { x: ANCHO - MARGEN - 10, y },
      thickness: 0.5,
      color: BORDE,
    })
    textoAjustado(
      pagina,
      String(Math.round((maximo * nivel) / 4)),
      MARGEN,
      y - 3,
      24,
      fuentes.regular,
      6,
      GRIS
    )
  }

  filas.forEach((fila, indice) => {
    const centroX = inicioX + pasoX * indice + (anual ? 16 : 20)
    const anchoBarra = anual ? 4 : 9
    const espacioBarra = anual ? 1 : 2
    claves.forEach((clave, metricaIndice) => {
      const cantidad = fila[clave]
      const altura = (cantidad / maximo) * alto
      if (altura > 0) {
        pagina.drawRectangle({
          x: centroX - (anual ? 10 : 22) + metricaIndice * (anchoBarra + espacioBarra),
          y: baseY,
          width: anchoBarra,
          height: altura,
          color: colores[metricaIndice],
        })
      }
    })
    if (anual && fila.enProceso !== undefined) {
      puntosProceso.push({
        x: centroX,
        y: baseY + (fila.enProceso / maximo) * alto,
      })
    }
    textoAjustado(
      pagina,
      fila.etiqueta,
      centroX - (anual ? 17 : 30),
      baseY - 16,
      anual ? 35 : 60,
      fuentes.regular,
      anual ? 6 : 7,
      GRIS
    )
  })

  for (let indice = 1; indice < puntosProceso.length; indice += 1) {
    pagina.drawLine({
      start: puntosProceso[indice - 1],
      end: puntosProceso[indice],
      thickness: 1.5,
      color: ROJO,
    })
  }
  for (const punto of puntosProceso) {
    pagina.drawCircle({
      x: punto.x,
      y: punto.y,
      size: 2,
      color: ROJO,
    })
  }
}

function dibujarLeyenda(
  pagina: PDFPage,
  fuentes: Fuentes,
  x: number,
  y: number,
  incluirProceso: boolean
) {
  const elementos: {
    etiqueta: string
    color: typeof DORADO
  }[] = [
    { etiqueta: "Registradas", color: DORADO },
    { etiqueta: "Llegaron", color: AZUL },
    { etiqueta: "Liberadas", color: VERDE },
    { etiqueta: "Afirmadas", color: MORADO },
  ]
  if (incluirProceso) {
    elementos.push({ etiqueta: "En proceso", color: ROJO })
  }
  let posicionX = x
  for (const { etiqueta, color } of elementos) {
    pagina.drawRectangle({
      x: posicionX,
      y: y - 1,
      width: 7,
      height: 7,
      color,
    })
    textoAjustado(pagina, etiqueta, posicionX + 10, y, 65, fuentes.regular, 7, GRIS)
    posicionX += 94
  }
}

function dibujarTotalesAnuales(
  pagina: PDFPage,
  reporte: Extract<
    Awaited<ReturnType<typeof getReporteAfirmacion>>,
    { modo: "anual" }
  >,
  fuentes: Fuentes
) {
  pagina.drawLine({
    start: { x: MARGEN, y: 260 },
    end: { x: ANCHO - MARGEN, y: 260 },
    thickness: 1,
    color: BORDE,
  })
  dibujarFilaAnual(
    pagina,
    "TOTAL ANUAL",
    [
      reporte.totalAnual.registradas,
      reporte.totalAnual.llegaron,
      reporte.totalAnual.liberadas,
      reporte.totalAnual.afirmadas,
      reporte.totalAnual.enProceso,
    ],
    fuentes,
    244,
    true
  )
}

function dibujarTablaDesglose(
  pagina: PDFPage,
  filas: FilaDesgloseAfirmacion[],
  titulo: string,
  fuentes: Fuentes
) {
  textoAjustado(pagina, titulo, MARGEN, 635, ANCHO_CONTENIDO, fuentes.negrita, 14)
  pagina.drawRectangle({
    x: MARGEN,
    y: 606,
    width: ANCHO_CONTENIDO,
    height: 22,
    color: FONDO,
  })
  const columnas = [
    { titulo: titulo.includes("Casa") ? "Casa del Reino" : "Afirmador", x: 52, ancho: 186 },
    { titulo: "Registradas", x: 244, ancho: 70 },
    { titulo: "Llegaron", x: 319, ancho: 65 },
    { titulo: "Liberadas", x: 389, ancho: 67 },
    { titulo: "Afirmadas", x: 461, ancho: 78 },
  ]
  for (const columna of columnas) {
    textoAjustado(
      pagina,
      columna.titulo,
      columna.x,
      613,
      columna.ancho,
      fuentes.negrita,
      7.5
    )
  }

  filas.forEach((fila, indice) => {
    const y = 588 - indice * 19
    if (indice % 2 === 1) {
      pagina.drawRectangle({
        x: MARGEN,
        y: y - 5,
        width: ANCHO_CONTENIDO,
        height: 17,
        color: FONDO,
      })
    }
    textoAjustado(pagina, fila.nombre, 52, y, 186, fuentes.regular, 8)
    const valores = [
      fila.registradas,
      fila.llegaron,
      fila.liberadas,
      fila.afirmadas,
    ]
    valores.forEach((valor, valorIndice) => {
      const columna = columnas[valorIndice + 1]
      const texto = valor.toLocaleString("es-CO")
      const anchoTexto = fuentes.regular.widthOfTextAtSize(texto, 8)
      pagina.drawText(texto, {
        x: columna.x + columna.ancho - anchoTexto,
        y,
        size: 8,
        font: fuentes.regular,
        color: NEGRO,
      })
    })
  })
}

function dividirFilas(filas: FilaDesgloseAfirmacion[]) {
  const paginas: FilaDesgloseAfirmacion[][] = []
  for (
    let inicio = 0;
    inicio < filas.length;
    inicio += MAX_FILAS_POR_PAGINA
  ) {
    paginas.push(filas.slice(inicio, inicio + MAX_FILAS_POR_PAGINA))
  }
  return paginas.length > 0 ? paginas : [[]]
}

function dibujarComoLeer(
  pagina: PDFPage,
  fuentes: Fuentes,
  reporte: ReporteMensualAfirmacion
) {
  textoAjustado(
    pagina,
    "Como leer este informe",
    MARGEN,
    635,
    ANCHO_CONTENIDO,
    fuentes.negrita,
    14
  )
  let y = 605
  const notas = [
    "Registradas: personas cuyo created_at cae dentro del periodo.",
    "Llegaron: personas unicas con seguimiento tipo culto y resultado afirmativo (Si).",
    "Liberadas y Afirmadas: personas cuya fecha correspondiente cae dentro del periodo.",
    "En proceso: registradas hasta el cierre que no estaban liberadas ni afirmadas a esa fecha.",
    "El desglose por equipo y casa usa las asignaciones actuales, no un historial de asignaciones.",
    "Si una persona fue reactivada, liberada_at puede ser null y no permite reconstruir la fecha anterior.",
    "El informe contiene solo cifras agregadas; no incluye nombres ni telefonos de personas.",
  ]
  for (const nota of notas) {
    y = textoEnvuelto(
      pagina,
      nota,
      MARGEN,
      y,
      ANCHO_CONTENIDO,
      fuentes.regular,
      9
    )
    y -= 6
  }

  y -= 4
  textoAjustado(
    pagina,
    "Avance por etapa actual de las personas registradas",
    MARGEN,
    y,
    ANCHO_CONTENIDO,
    fuentes.negrita,
    10
  )
  y -= 24
  reporte.etapas.forEach((etapa) => {
    textoAjustado(
      pagina,
      `Etapa ${etapa.etapa}: ${etapa.cantidad.toLocaleString("es-CO")}`,
      MARGEN,
      y,
      ANCHO_CONTENIDO,
      fuentes.regular,
      9
    )
    y -= 16
  })
}

async function cargarRecursos(pdf: PDFDocument) {
  const regular = await pdf.embedFont(StandardFonts.Helvetica)
  const negrita = await pdf.embedFont(StandardFonts.HelveticaBold)
  const logoBytes = await readFile(
    path.join(process.cwd(), "public", "brand", "logo-completo.png")
  )
  const logo = await pdf.embedPng(logoBytes)
  return { regular, negrita, logo, fuentes: { regular, negrita } }
}

function dibujarPdfAnual(
  pdf: PDFDocument,
  reporte: Extract<
    Awaited<ReturnType<typeof getReporteAfirmacion>>,
    { modo: "anual" }
  >,
  recursos: Awaited<ReturnType<typeof cargarRecursos>>
) {
  const { fuentes, logo } = recursos
  const primera = pdf.addPage([ANCHO, ALTO])
  dibujarEncabezado(
    primera,
    "Reporte de afirmacion",
    `Informe anual ${reporte.anio} | Generado el ${fechaGeneracion()}`,
    logo,
    fuentes
  )
  textoAjustado(
    primera,
    "Resumen del periodo",
    MARGEN,
    653,
    ANCHO_CONTENIDO,
    fuentes.negrita,
    13
  )
  dibujarTarjetasAnuales(primera, reporte.resumenActual, fuentes)
  textoAjustado(
    primera,
    `Resumen mensual de ${reporte.anio}`,
    MARGEN,
    545,
    ANCHO_CONTENIDO,
    fuentes.negrita,
    12
  )
  dibujarTablaAnual(primera, reporte.meses, fuentes)
  dibujarTotalesAnuales(primera, reporte, fuentes)
  textoAjustado(
    primera,
    "Llegaron en el total anual cuenta personas unicas de todo el ano; el valor puede ser menor que la suma mensual.",
    MARGEN,
    225,
    ANCHO_CONTENIDO,
    fuentes.regular,
    8,
    GRIS
  )
  textoAjustado(
    primera,
    "En proceso del total anual: cierre del ultimo mes con actividad, no suma mensual.",
    MARGEN,
    211,
    ANCHO_CONTENIDO,
    fuentes.regular,
    8,
    GRIS
  )
  textoAjustado(
    primera,
    "Este informe contiene solo cifras agregadas.",
    MARGEN,
    197,
    ANCHO_CONTENIDO,
    fuentes.regular,
    8,
    GRIS
  )
  dibujarPie(primera, 1, 2, fuentes)

  const segunda = pdf.addPage([ANCHO, ALTO])
  dibujarEncabezado(
    segunda,
    "Reporte de afirmacion",
    `Evolucion anual | ${reporte.anio}`,
    logo,
    fuentes
  )
  textoAjustado(
    segunda,
    "Movimientos por mes y personas en proceso al cierre",
    MARGEN,
    642,
    ANCHO_CONTENIDO,
    fuentes.negrita,
    12
  )
  dibujarLeyenda(segunda, fuentes, 52, 615, true)
  const filas: (GraficaFila & { enProceso: number })[] =
    reporte.meses.map((mes) => ({
      etiqueta: mes.nombre.slice(0, 3),
      registradas: mes.registradas,
      llegaron: mes.llegaron,
      liberadas: mes.liberadas,
      afirmadas: mes.afirmadas,
      enProceso: mes.enProceso,
    }))
  dibujarGrafica(segunda, filas, fuentes, true)
  let y = textoEnvuelto(
    segunda,
    "Registradas: personas cuyo created_at cae en el mes. Llegaron: personas unicas con seguimiento tipo culto y resultado afirmativo (Si).",
    MARGEN,
    202,
    ANCHO_CONTENIDO,
    fuentes.regular,
    8
  )
  y = textoEnvuelto(
    segunda,
    "Liberadas y Afirmadas: fecha correspondiente dentro del mes. En proceso: registradas hasta el cierre y no liberadas ni afirmadas a esa fecha.",
    MARGEN,
    y - 2,
    ANCHO_CONTENIDO,
    fuentes.regular,
    8
  )
  y = textoEnvuelto(
    segunda,
    "Si una persona fue reactivada, liberada_at puede ser null y no permite reconstruir la fecha de liberacion anterior. Solo cifras agregadas.",
    MARGEN,
    y - 2,
    ANCHO_CONTENIDO,
    fuentes.regular,
    8
  )
  void y
  dibujarPie(segunda, 2, 2, fuentes)
}

function dibujarPdfMensual(
  pdf: PDFDocument,
  reporte: ReporteMensualAfirmacion,
  recursos: Awaited<ReturnType<typeof cargarRecursos>>
) {
  const { fuentes, logo } = recursos
  const paginasAfirmador = dividirFilas(reporte.porAfirmador)
  const paginasCasa = dividirFilas(reporte.porCasa)
  const totalPaginas = 2 + paginasAfirmador.length + paginasCasa.length
  let numeroPagina = 1

  const primera = pdf.addPage([ANCHO, ALTO])
  dibujarEncabezado(
    primera,
    "Reporte de afirmacion",
    `${reporte.nombreMes} de ${reporte.anio} | Generado el ${fechaGeneracion()}`,
    logo,
    fuentes
  )
  textoAjustado(
    primera,
    "Resumen del periodo",
    MARGEN,
    653,
    ANCHO_CONTENIDO,
    fuentes.negrita,
    13
  )
  const metricas: {
    titulo: string
    clave: keyof MetricasAfirmacion
  }[] = [
    { titulo: "Registradas", clave: "registradas" },
    { titulo: "Llegaron", clave: "llegaron" },
    { titulo: "Liberadas", clave: "liberadas" },
    { titulo: "Afirmadas", clave: "afirmadas" },
    { titulo: "En proceso al cierre", clave: "enProceso" },
  ]
  const espacio = 7
  const ancho = (ANCHO_CONTENIDO - espacio * 4) / 5
  metricas.forEach((metrica, indice) => {
    dibujarTarjeta(
      primera,
      MARGEN + indice * (ancho + espacio),
      558,
      ancho,
      metrica.titulo,
      reporte.resumen[metrica.clave],
      fuentes,
      reporte.variacion[metrica.clave]
    )
  })
  textoAjustado(
    primera,
    "Desglose semanal",
    MARGEN,
    535,
    ANCHO_CONTENIDO,
    fuentes.negrita,
    12
  )
  dibujarTablaSemanal(primera, reporte.semanas, fuentes)
  dibujarLeyenda(primera, fuentes, 58, 380, false)
  const filasGrafica: GraficaFila[] = reporte.semanas.map((semana) => ({
    etiqueta: semana.etiqueta,
    registradas: semana.registradas,
    llegaron: semana.llegaron,
    liberadas: semana.liberadas,
    afirmadas: semana.afirmadas,
  }))
  dibujarGrafica(primera, filasGrafica, fuentes, false)
  dibujarPie(primera, numeroPagina, totalPaginas, fuentes)
  numeroPagina += 1

  const tablas: {
    titulo: string
    filas: FilaDesgloseAfirmacion[][]
  }[] = [
    { titulo: "Desglose por afirmador", filas: paginasAfirmador },
    { titulo: "Desglose por Casa del Reino", filas: paginasCasa },
  ]
  for (const tabla of tablas) {
    for (const [indice, filas] of tabla.filas.entries()) {
      const pagina = pdf.addPage([ANCHO, ALTO])
      dibujarEncabezado(
        pagina,
        "Reporte de afirmacion",
        `${reporte.nombreMes} de ${reporte.anio}`,
        logo,
        fuentes
      )
      const titulo =
        tabla.filas.length > 1
          ? `${tabla.titulo} (${indice + 1}/${tabla.filas.length})`
          : tabla.titulo
      dibujarTablaDesglose(
        pagina,
        filas,
        titulo,
        fuentes
      )
      dibujarPie(pagina, numeroPagina, totalPaginas, fuentes)
      numeroPagina += 1
    }
  }

  const ultima = pdf.addPage([ANCHO, ALTO])
  dibujarEncabezado(
    ultima,
    "Reporte de afirmacion",
    `${reporte.nombreMes} de ${reporte.anio}`,
    logo,
    fuentes
  )
  dibujarComoLeer(ultima, fuentes, reporte)
  dibujarPie(ultima, numeroPagina, totalPaginas, fuentes)
}

function dibujarTablaSemanal(
  pagina: PDFPage,
  semanas: SemanaAfirmacion[],
  fuentes: Fuentes
) {
  const yEncabezado = 504
  const columnas = [
    { titulo: "Semana", x: 52, ancho: 136 },
    { titulo: "Registradas", x: 198, ancho: 78 },
    { titulo: "Llegaron", x: 280, ancho: 70 },
    { titulo: "Liberadas", x: 354, ancho: 78 },
    { titulo: "Afirmadas", x: 436, ancho: 82 },
  ]
  pagina.drawRectangle({
    x: MARGEN,
    y: yEncabezado - 7,
    width: ANCHO_CONTENIDO,
    height: 22,
    color: FONDO,
  })
  for (const columna of columnas) {
    textoAjustado(
      pagina,
      columna.titulo,
      columna.x,
      yEncabezado,
      columna.ancho,
      fuentes.negrita,
      7.5
    )
  }
  semanas.forEach((semana, indice) => {
    const y = yEncabezado - 21 - indice * 18
    if (indice % 2 === 1) {
      pagina.drawRectangle({
        x: MARGEN,
        y: y - 4,
        width: ANCHO_CONTENIDO,
        height: 16,
        color: FONDO,
      })
    }
    textoAjustado(pagina, semana.etiqueta, 52, y, 136, fuentes.regular, 7.5)
    const cantidades = [
      semana.registradas,
      semana.llegaron,
      semana.liberadas,
      semana.afirmadas,
    ]
    cantidades.forEach((cantidad, cantidadIndice) => {
      const columna = columnas[cantidadIndice + 1]
      const texto = cantidad.toLocaleString("es-CO")
      const anchoTexto = fuentes.regular.widthOfTextAtSize(texto, 7.5)
      pagina.drawText(texto, {
        x: columna.x + columna.ancho - anchoTexto,
        y,
        size: 7.5,
        font: fuentes.regular,
        color: NEGRO,
      })
    })
  })
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const actual = obtenerFechaBogota(new Date())
  const modo: "anual" | "mensual" =
    url.searchParams.get("modo") === "anual" ? "anual" : "mensual"
  const anioSolicitado = url.searchParams.get("anio")
  const anio = anioSolicitado ? Number(anioSolicitado) : actual.anio
  const mesSolicitado = url.searchParams.get("mes")
  const mes = mesSolicitado ? Number(mesSolicitado) : actual.mes

  if (
    !Number.isInteger(anio) ||
    anio < 2000 ||
    anio > actual.anio ||
    (modo === "mensual" &&
      (!Number.isInteger(mes) || mes < 1 || mes > 12))
  ) {
    return new Response("El período solicitado no es válido.", {
      status: 400,
    })
  }

  const reporte = await getReporteAfirmacion(modo, anio, mes)
  const pdf = await PDFDocument.create()
  const recursos = await cargarRecursos(pdf)

  if (reporte.modo === "anual") {
    dibujarPdfAnual(pdf, reporte, recursos)
  } else {
    dibujarPdfMensual(pdf, reporte, recursos)
  }

  const pdfBytes = await pdf.save()
  const cuerpo = new ArrayBuffer(pdfBytes.byteLength)
  new Uint8Array(cuerpo).set(pdfBytes)
  const sufijoMes =
    reporte.modo === "mensual"
      ? `-${String(reporte.mes).padStart(2, "0")}`
      : ""

  return new Response(cuerpo, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="reporte-afirmacion-${reporte.anio}${sufijoMes}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  })
}
