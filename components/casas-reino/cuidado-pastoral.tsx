"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import {
  cerrarReporteCuidadoPastoralAction,
  guardarReporteCuidadoPastoralAction,
} from "@/app/(dashboard)/casas-reino/actions"
import type { ReporteCuidadoPastoral } from "@/types/database"

type Props = {
  reportes: ReporteCuidadoPastoral[]
  puedeEditar: boolean
}

function fechaLegible(fecha: string) {
  const date = new Date(`${fecha}T12:00:00-05:00`)
  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "long",
    timeZone: "America/Bogota",
  }).format(date)
}

function Asistencia({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange?: (checked: boolean) => void
}) {
  return (
    <label className="flex min-h-11 items-center gap-2 rounded-xl border border-stone-200 px-3 text-sm text-stone-700">
      <input
        type="checkbox"
        checked={checked}
        disabled={!onChange}
        onChange={(event) => onChange?.(event.target.checked)}
        className="h-4 w-4 accent-amber-600"
      />
      {label}
    </label>
  )
}

export function CuidadoPastoral({ reportes, puedeEditar }: Props) {
  const router = useRouter()
  const reporteActual = reportes.find((reporte) => reporte.estado === "abierto")
  const historial = reportes.filter((reporte) => reporte.estado === "cerrado")
  const [logros, setLogros] = useState(reporteActual?.logros.join("\n") ?? "")
  const [asistioDomingo, setAsistioDomingo] = useState(
    reporteActual?.asistio_domingo ?? false
  )
  const [asistioJueves, setAsistioJueves] = useState(
    reporteActual?.asistio_jueves_especial ?? false
  )
  const [asistioCasa, setAsistioCasa] = useState(
    reporteActual?.asistio_casa_reino ?? false
  )
  const [resumen, setResumen] = useState(reporteActual?.resumen_semana ?? "")
  const [situacion, setSituacion] = useState(
    reporteActual?.situacion_especial ?? ""
  )
  const [casoEspecial, setCasoEspecial] = useState(
    reporteActual?.caso_especial ?? false
  )
  const [casoEspecialMotivo, setCasoEspecialMotivo] = useState(
    reporteActual?.caso_especial_motivo ?? ""
  )
  const [casoEspecialNecesita, setCasoEspecialNecesita] = useState<
    "lider" | "ayuda_pastoral" | null
  >(reporteActual?.caso_especial_necesita ?? null)
  const [fechaRuta, setFechaRuta] = useState(
    reporteActual?.fecha_inicio_ruta_crecimiento ?? ""
  )
  const [error, setError] = useState("")
  const [mensaje, setMensaje] = useState("")
  const [isPending, startTransition] = useTransition()
  const cambiosPendientes =
    reporteActual !== undefined &&
    (logros !== reporteActual.logros.join("\n") ||
      asistioDomingo !== reporteActual.asistio_domingo ||
      asistioJueves !== reporteActual.asistio_jueves_especial ||
      asistioCasa !== reporteActual.asistio_casa_reino ||
      resumen !== (reporteActual.resumen_semana ?? "") ||
      situacion !== (reporteActual.situacion_especial ?? "") ||
      casoEspecial !== reporteActual.caso_especial ||
      casoEspecialMotivo !== (reporteActual.caso_especial_motivo ?? "") ||
      casoEspecialNecesita !== reporteActual.caso_especial_necesita ||
      fechaRuta !== (reporteActual.fecha_inicio_ruta_crecimiento ?? ""))

  function guardar() {
    if (!reporteActual) return
    setError("")
    setMensaje("")
    if (
      casoEspecial &&
      (casoEspecialMotivo.replace(/\s/g, "").length < 5 ||
        !casoEspecialNecesita)
    ) {
      setError(
        "Para marcar un caso especial, registra un motivo de al menos 5 caracteres sin espacios y selecciona qué necesita."
      )
      return
    }
    startTransition(async () => {
      try {
        await guardarReporteCuidadoPastoralAction(reporteActual.id, {
          logros: logros.split(/\r?\n/),
          asistioDomingo,
          asistioJuevesEspecial: asistioJueves,
          asistioCasaReino: asistioCasa,
          resumenSemana: resumen,
          situacionEspecial: situacion,
          casoEspecial,
          casoEspecialMotivo,
          casoEspecialNecesita,
          fechaInicioRutaCrecimiento: fechaRuta,
        })
        setMensaje("Reporte semanal guardado.")
        router.refresh()
      } catch (actionError) {
        setError(
          actionError instanceof Error
            ? actionError.message
            : "No se pudo guardar el reporte semanal."
        )
      }
    })
  }

  function cerrar() {
    if (!reporteActual) return
    setError("")
    setMensaje("")
    startTransition(async () => {
      try {
        await cerrarReporteCuidadoPastoralAction(reporteActual.id)
        setMensaje("Reporte semanal cerrado.")
        router.refresh()
      } catch (actionError) {
        setError(
          actionError instanceof Error
            ? actionError.message
            : "No se pudo cerrar el reporte semanal."
        )
      }
    })
  }

  return (
    <section
      id="cuidado-pastoral"
      className="scroll-mt-6 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">
            Acompañamiento semanal
          </p>
          <h3 className="mt-1 text-lg font-semibold text-stone-900">
            Cuidado pastoral
          </h3>
        </div>
        {reporteActual ? (
          <div className="flex flex-wrap gap-2">
            {reporteActual.caso_especial ? (
              <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-900">
                Caso especial
              </span>
            ) : null}
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
              Semana del {fechaLegible(reporteActual.semana_inicio)} · Abierto
            </span>
          </div>
        ) : null}
      </div>

      {reporteActual ? (
        <div className="mt-5 space-y-4">
          <FieldTextArea
            label="Logros de la semana (uno por línea)"
            value={logros}
            onChange={puedeEditar ? setLogros : undefined}
          />

          <div className="grid gap-2 sm:grid-cols-3">
            <Asistencia
              label="Asistió el domingo"
              checked={asistioDomingo}
              onChange={puedeEditar ? setAsistioDomingo : undefined}
            />
            <Asistencia
              label="Asistió al jueves especial"
              checked={asistioJueves}
              onChange={puedeEditar ? setAsistioJueves : undefined}
            />
            <Asistencia
              label="Asistió a Casa del Reino"
              checked={asistioCasa}
              onChange={puedeEditar ? setAsistioCasa : undefined}
            />
          </div>

          <FieldTextArea
            label="Resumen de la semana"
            value={resumen}
            onChange={puedeEditar ? setResumen : undefined}
          />
          <FieldTextArea
            label="Situación especial"
            value={situacion}
            onChange={puedeEditar ? setSituacion : undefined}
          />

          <div className="space-y-3 rounded-2xl border border-orange-200 bg-orange-50/60 p-4">
            <Asistencia
              label="Caso especial"
              checked={casoEspecial}
              onChange={
                puedeEditar
                  ? (checked) => {
                      setCasoEspecial(checked)
                      if (!checked) {
                        setCasoEspecialMotivo("")
                        setCasoEspecialNecesita(null)
                      }
                    }
                  : undefined
              }
            />
            {casoEspecial ? (
              <>
                <label className="block text-sm font-medium text-stone-800">
                  Motivo del caso especial (mínimo 5 caracteres, sin contar espacios)
                  <textarea
                    value={casoEspecialMotivo}
                    readOnly={!puedeEditar}
                    required={casoEspecial}
                    onChange={(event) =>
                      setCasoEspecialMotivo(event.target.value)
                    }
                    maxLength={3000}
                    rows={3}
                    className="mt-1.5 min-h-24 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-normal text-stone-800 read-only:bg-stone-50"
                  />
                </label>
                <label className="block text-sm font-medium text-stone-800">
                  Qué necesita
                  <select
                    value={casoEspecialNecesita ?? ""}
                    disabled={!puedeEditar}
                    required={casoEspecial}
                    onChange={(event) =>
                      setCasoEspecialNecesita(
                        event.target.value === "lider" ||
                          event.target.value === "ayuda_pastoral"
                          ? event.target.value
                          : null
                      )
                    }
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm font-normal text-stone-800 disabled:bg-stone-50"
                  >
                    <option value="">Selecciona una opción</option>
                    <option value="lider">Necesita un líder</option>
                    <option value="ayuda_pastoral">
                      Necesita ayuda pastoral
                    </option>
                  </select>
                </label>
              </>
            ) : null}
          </div>

          <label className="block text-sm font-medium text-stone-800">
            Fecha de inicio de ruta de crecimiento
            <input
              type="date"
              value={fechaRuta}
              readOnly={!puedeEditar}
              onChange={(event) => setFechaRuta(event.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm font-normal text-stone-800 read-only:bg-stone-50"
            />
          </label>

          {puedeEditar ? (
            <>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={guardar}
                  disabled={isPending}
                  className="min-h-11 rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
                >
                  {isPending ? "Guardando..." : "Guardar reporte"}
                </button>
                <button
                  type="button"
                  onClick={cerrar}
                  disabled={isPending || cambiosPendientes}
                  className="min-h-11 rounded-xl border border-stone-300 px-4 text-sm font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-60"
                >
                  Cerrar semana
                </button>
              </div>
              {cambiosPendientes ? (
                <p className="text-xs text-stone-500">
                  Guarda los cambios antes de cerrar la semana.
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-xs text-stone-500">
              Reporte en solo lectura hasta su cierre semanal.
            </p>
          )}
        </div>
      ) : (
        <p className="mt-4 rounded-2xl bg-stone-50 p-4 text-sm text-stone-600">
          No hay un reporte abierto para esta semana.
        </p>
      )}

      {error ? (
        <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      ) : null}
      {mensaje ? (
        <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
          {mensaje}
        </p>
      ) : null}

      <div className="mt-6 border-t border-stone-100 pt-5">
        <h4 className="text-sm font-semibold text-stone-900">
          Historial de semanas cerradas
        </h4>
        {historial.length > 0 ? (
          <ul className="mt-3 space-y-3">
            {historial.map((reporte) => (
              <li
                key={reporte.id}
                className="rounded-2xl border border-stone-200 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-stone-900">
                    Semana del {fechaLegible(reporte.semana_inicio)}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {reporte.caso_especial ? (
                      <span className="rounded-full bg-orange-100 px-2.5 py-1 text-xs font-semibold text-orange-900">
                        Caso especial
                      </span>
                    ) : null}
                    <span className="text-xs text-stone-500">
                      {reporte.cierre_automatico
                        ? "Cierre automático"
                        : "Cierre manual"}
                    </span>
                  </div>
                </div>
                {reporte.caso_especial ? (
                  <p className="mt-2 whitespace-pre-wrap text-sm text-orange-900">
                    {reporte.caso_especial_necesita === "lider"
                      ? "Necesita un líder"
                      : "Necesita ayuda pastoral"}
                    {reporte.caso_especial_motivo
                      ? `: ${reporte.caso_especial_motivo}`
                      : ""}
                  </p>
                ) : null}
                <p className="mt-2 text-sm text-stone-700">
                  Asistencia: domingo {reporte.asistio_domingo ? "sí" : "no"} ·
                  jueves especial {reporte.asistio_jueves_especial ? "sí" : "no"} ·
                  Casa del Reino {reporte.asistio_casa_reino ? "sí" : "no"}
                </p>
                {reporte.logros.length > 0 ? (
                  <ul className="mt-2 list-inside list-disc text-sm text-stone-700">
                    {reporte.logros.map((logro, index) => (
                      <li key={`${reporte.id}-${index}`}>{logro}</li>
                    ))}
                  </ul>
                ) : null}
                {reporte.resumen_semana ? (
                  <p className="mt-2 whitespace-pre-wrap text-sm text-stone-600">
                    {reporte.resumen_semana}
                  </p>
                ) : null}
                {reporte.situacion_especial ? (
                  <p className="mt-2 whitespace-pre-wrap text-sm text-stone-600">
                    Situación especial: {reporte.situacion_especial}
                  </p>
                ) : null}
                {reporte.fecha_inicio_ruta_crecimiento ? (
                  <p className="mt-2 text-sm text-stone-600">
                    Inicio de ruta de crecimiento:{" "}
                    {fechaLegible(reporte.fecha_inicio_ruta_crecimiento)}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-stone-500">
            Aún no hay semanas cerradas.
          </p>
        )}
      </div>
    </section>
  )
}

function FieldTextArea({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange?: (value: string) => void
}) {
  return (
    <label className="block text-sm font-medium text-stone-800">
      {label}
      <textarea
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
        readOnly={!onChange}
        rows={3}
        className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-normal text-stone-800 read-only:bg-stone-50"
      />
    </label>
  )
}
