import Link from "next/link"
import type { PersonaResumenSemanal } from "@/lib/data/escuelas"

type Props = {
  resumen: PersonaResumenSemanal | null
  semanaInicio: string
  semanaFin: string
}

function mostrarFecha(fecha: string) {
  return new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    dateStyle: "medium",
  }).format(new Date(`${fecha}T12:00:00-05:00`))
}

export function ResumenSemanalPersona({
  resumen,
  semanaInicio,
  semanaFin,
}: Props) {
  const tieneActividad = Boolean(
    resumen &&
      (resumen.asistencias.length > 0 ||
        resumen.visita ||
        resumen.logros.length > 0)
  )

  return (
    <section className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-amber-700">
            Escuela Bíblica y Escuela de Miembros
          </p>
          <h2 className="mt-1 text-lg font-bold text-stone-900">
            Resumen semanal
          </h2>
          <p className="mt-1 text-sm text-stone-500">
            {mostrarFecha(semanaInicio)} — {mostrarFecha(semanaFin)}
          </p>
        </div>
        <Link
          href={`/resumen-semanal?semana=${semanaInicio}`}
          className="rounded-xl border border-amber-200 px-3 py-2 text-sm font-semibold text-amber-800 hover:bg-amber-50"
        >
          Ver semanas
        </Link>
      </div>

      {!tieneActividad ? (
        <p className="mt-4 rounded-2xl bg-stone-50 p-4 text-sm text-stone-600">
          No hay actividad registrada esta semana.
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          {resumen?.asistencias.length ? (
            <div>
              <h3 className="text-sm font-bold text-stone-800">
                Clases registradas por el líder
              </h3>
              <ul className="mt-2 space-y-2">
                {resumen.asistencias.map((asistencia) => (
                  <li
                    key={`${asistencia.claseId}-${asistencia.fechaClase}`}
                    className="rounded-xl bg-stone-50 px-3 py-2 text-sm"
                  >
                    <p className="font-semibold text-stone-800">
                      {asistencia.tituloClase}
                    </p>
                    <p className="mt-0.5 text-xs text-stone-600">
                      {mostrarFecha(asistencia.fechaClase)} ·{" "}
                      {asistencia.asistio ? "Asistió" : "Faltó"} · Registró:{" "}
                      {asistencia.registradoPorNombre ?? "Líder"}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {resumen?.visita ? (
            <div className="rounded-xl bg-stone-50 px-3 py-2 text-sm">
              <p className="font-semibold text-stone-800">Visita realizada</p>
              <p className="mt-0.5 text-xs text-stone-600">
                {mostrarFecha(resumen.visita.fecha)} · Registró:{" "}
                {resumen.visita.registradoPor ?? "Líder"}
                {resumen.visita.quienVisito
                  ? ` · Visitó: ${resumen.visita.quienVisito}`
                  : ""}
              </p>
            </div>
          ) : null}

          {resumen?.logros.length ? (
            <div>
              <h3 className="text-sm font-bold text-stone-800">
                Logros confirmados
              </h3>
              <ul className="mt-2 space-y-2">
                {resumen.logros.map((logro) => (
                  <li
                    key={logro.logroId}
                    className="rounded-xl bg-stone-50 px-3 py-2 text-sm"
                  >
                    <p className="font-semibold text-stone-800">
                      {logro.nombre}
                    </p>
                    <p className="mt-0.5 text-xs text-stone-600">
                      {mostrarFecha(logro.fechaLogro)} · Registró:{" "}
                      {logro.registradoPorNombre ?? "Líder"}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      )}
    </section>
  )
}
