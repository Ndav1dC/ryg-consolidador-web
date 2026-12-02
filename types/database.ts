import type { UserRole } from "@/types/user-role"

export type RolUsuario = UserRole

export type Usuario = {
  id: string
  auth_id: string
  nombre: string
  rol: RolUsuario
  created_at: string
}

export type Persona = {
  id: string
  nombre_completo: string
  celular: string | null
  edad: number | null
  barrio: string | null
  fecha_nacimiento: string | null
  como_conocio: string | null
  invitado_por: string | null
  acepto_jesus: boolean | null
  peticion_oracion: string | null
  autorizacion_datos: boolean
  created_at: string
  estado_consolidacion: string | null
  etapa_actual: number | null
  ultima_gestion_fecha: string | null
  proximo_paso: string | null
  asignado_a_id: string | null
  asignado_at: string | null
  casa_reino_id: string | null
  afirmada_at: string | null
  afirmada_por: string | null
  liberada_at: string | null
  motivo_liberacion: string | null
  liberada_por: string | null
}

export type Seguimiento = {
  id: string
  persona_id: string
  afirmador_id: string | null
  fecha: string
  tipo: string | null
  resultado: string | null
  observaciones: string | null
  paso: number | null
  casa: string | null
  lider: string | null
  ministerio: string | null
  nivel_discipulado: string | null
  estado: string | null
  fecha_programada: string | null
}

export type PersonaNota = {
  id: string
  persona_id: string
  nota: string
  created_at: string
}

export type Discipulado = {
  id: string
  persona_id: string
  nivel_actual: number | null
  fecha_inicio: string | null
  fecha_completado: string | null
}

export type CasaReino = {
  id: string
  nombre: string
  lider_responsable_id: string | null
}

export type NotificacionCasaReino = {
  id: string
  usuario_id: string
  tipo: string
  titulo: string
  mensaje: string
  href: string
  leida_at: string | null
  creada_at: string
  vence_at: string | null
  persona_id: string | null
  seguimiento_id: string | null
}

export type LlamadaAfirmacion = {
  id: string
  persona_id: string
  afirmador_id: string
  realizada_at: string
  contesto: boolean
  notas: string | null
  created_at: string
}

export type Casita = {
  id: string
  nombre: string
  direccion: string | null
  lider_nombre: string | null
  activa: boolean
  created_at: string
}

export type EstadoVisitaCasaReino =
  | "pendiente"
  | "realizada"
  | "no_realizada"

export type CausaNoVisita = "persona" | "lider"

export type VisitaCasaReino = {
  id: string
  persona_id: string
  casa_reino_id: string
  lider_id: string
  fecha_limite: string
  programada_para: string | null
  plazo_extendido: boolean
  estado: EstadoVisitaCasaReino
  visitado_at: string | null
  duracion_minutos: number | null
  quien_visito: string | null
  que_se_llevo: string | null
  que_ocurrio: string | null
  motivo_no_visita: string | null
  nota_aplazamiento: string | null
  causa_no_visita: CausaNoVisita | null
  dias_extra_lider_hasta: string | null
  created_at: string
}

export type EstadoReporteCuidadoPastoral = "abierto" | "cerrado"

export type ReporteCuidadoPastoral = {
  id: string
  persona_id: string
  casa_reino_id: string
  semana_inicio: string
  estado: EstadoReporteCuidadoPastoral
  cerrado_at: string | null
  cierre_automatico: boolean
  logros: string[]
  asistio_domingo: boolean
  asistio_jueves_especial: boolean
  asistio_casa_reino: boolean
  resumen_semana: string | null
  situacion_especial: string | null
  caso_especial: boolean
  caso_especial_motivo: string | null
  caso_especial_necesita: "lider" | "ayuda_pastoral" | null
  fecha_inicio_ruta_crecimiento: string | null
  created_by: string | null
  created_at: string
}

export type Logro = {
  id: number
  nombre: string
  orden: number
}

export type PersonaLogro = {
  id: string
  persona_id: string
  logro_id: number
  fecha_logro: string
  registrado_por: string | null
  nota: string | null
  created_at: string
}

export type EscuelaTipo = "miembros" | "biblica"

export type EscuelaClase = {
  id: number
  escuela: EscuelaTipo
  ciclo: number | null
  modulo: number | null
  orden: number
  titulo: string
}

export type AsistenciaClase = {
  id: string
  persona_id: string
  clase_id: number
  fecha_clase: string
  asistio: boolean
  nota: string | null
  registrado_por: string | null
  created_at: string
}

export type AsistenciaClaseHistorial = {
  id: string
  persona_id: string
  clase_id: number
  fecha_clase: string
  asistio: boolean
  nota: string | null
  registrado_por: string | null
  created_at: string
}

type AdminTable<Row, Insert, Update> = {
  Row: Row
  Insert: Insert
  Update: Update
  Relationships: []
}

export type CasaReinoAdminDatabase = {
  public: {
    Tables: {
      personas: AdminTable<
        Pick<
          Persona,
          | "id"
          | "nombre_completo"
          | "casa_reino_id"
          | "afirmada_at"
          | "afirmada_por"
          | "liberada_at"
          | "asignado_a_id"
        >,
        Pick<Persona, "id"> &
          Partial<
            Pick<
              Persona,
              | "nombre_completo"
              | "casa_reino_id"
              | "afirmada_at"
              | "afirmada_por"
              | "liberada_at"
              | "asignado_a_id"
            >
          >,
        Partial<
          Pick<
            Persona,
            | "nombre_completo"
            | "casa_reino_id"
            | "afirmada_at"
            | "afirmada_por"
            | "liberada_at"
            | "asignado_a_id"
          >
        >
      >
      usuarios: AdminTable<
        Pick<Usuario, "id" | "nombre" | "rol"> & { roles: string[] | null },
        Pick<Usuario, "id"> &
          Partial<Pick<Usuario, "nombre" | "rol"> & { roles: string[] | null }>,
        Partial<Pick<Usuario, "nombre" | "rol"> & { roles: string[] | null }>
      >
      notificaciones: AdminTable<
        NotificacionCasaReino,
        Pick<
          NotificacionCasaReino,
          "usuario_id" | "tipo" | "titulo" | "mensaje" | "href"
        > &
          Partial<
            Omit<
              NotificacionCasaReino,
              "usuario_id" | "tipo" | "titulo" | "mensaje" | "href"
            >
          >,
        Partial<Omit<NotificacionCasaReino, "id" | "creada_at">>
      >
      casas_reino: AdminTable<
        CasaReino,
        Pick<CasaReino, "nombre"> &
          Partial<Pick<CasaReino, "id" | "lider_responsable_id">>,
        Partial<Pick<CasaReino, "nombre" | "lider_responsable_id">>
      >
      visitas_casa_reino: AdminTable<
        VisitaCasaReino,
        Pick<
          VisitaCasaReino,
          "persona_id" | "casa_reino_id" | "lider_id" | "fecha_limite"
        > &
          Partial<
            Omit<
              VisitaCasaReino,
              "persona_id" | "casa_reino_id" | "lider_id" | "fecha_limite"
            >
          >,
        Partial<Omit<VisitaCasaReino, "id" | "created_at">>
      >
      reportes_cuidado_pastoral: AdminTable<
        ReporteCuidadoPastoral,
        Pick<
          ReporteCuidadoPastoral,
          "persona_id" | "casa_reino_id" | "semana_inicio"
        > &
          Partial<
            Omit<
              ReporteCuidadoPastoral,
              "persona_id" | "casa_reino_id" | "semana_inicio"
            >
          >,
        Partial<Omit<ReporteCuidadoPastoral, "id" | "created_at">>
      >
      logros: AdminTable<
        Logro,
        Pick<Logro, "id" | "nombre" | "orden">,
        Partial<Logro>
      >
      persona_logros: AdminTable<
        PersonaLogro,
        Pick<PersonaLogro, "persona_id" | "logro_id" | "fecha_logro"> &
          Partial<Pick<PersonaLogro, "registrado_por" | "nota">>,
        Partial<Omit<PersonaLogro, "id" | "created_at">>
      >
      escuela_clases: AdminTable<
        EscuelaClase,
        Pick<EscuelaClase, "id" | "escuela" | "orden" | "titulo"> &
          Partial<Pick<EscuelaClase, "ciclo" | "modulo">>,
        Partial<Omit<EscuelaClase, "id">>
      >
      asistencia_clases: AdminTable<
        AsistenciaClase,
        Pick<
          AsistenciaClase,
          "persona_id" | "clase_id" | "fecha_clase" | "asistio"
        > &
          Partial<Pick<AsistenciaClase, "nota" | "registrado_por">>,
        Partial<Omit<AsistenciaClase, "id" | "created_at">>
      >
      asistencia_clases_historial: AdminTable<
        AsistenciaClaseHistorial,
        Pick<
          AsistenciaClaseHistorial,
          "persona_id" | "clase_id" | "fecha_clase" | "asistio"
        > &
          Partial<
            Pick<AsistenciaClaseHistorial, "nota" | "registrado_por">
          >,
        Partial<Omit<AsistenciaClaseHistorial, "id" | "created_at">>
      >
    }
    Views: Record<string, never>
    Functions: Record<string, never>
  }
}