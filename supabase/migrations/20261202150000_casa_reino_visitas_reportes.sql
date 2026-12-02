CREATE TABLE IF NOT EXISTS public.visitas_casa_reino (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  persona_id uuid NOT NULL REFERENCES public.personas(id) ON DELETE CASCADE,
  casa_reino_id uuid NOT NULL REFERENCES public.casas_reino(id),
  lider_id uuid NOT NULL REFERENCES public.usuarios(id),
  fecha_limite date NOT NULL,
  plazo_extendido boolean NOT NULL DEFAULT false,
  estado text NOT NULL DEFAULT 'pendiente'
    CHECK (estado IN ('pendiente', 'realizada', 'no_realizada')),
  visitado_at timestamptz,
  duracion_minutos integer CHECK (duracion_minutos IS NULL OR duracion_minutos >= 0),
  quien_visito text,
  que_se_llevo text,
  que_ocurrio text,
  motivo_no_visita text,
  causa_no_visita text CHECK (
    causa_no_visita IS NULL OR causa_no_visita IN ('persona', 'lider')
  ),
  dias_extra_lider_hasta date,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS visitas_casa_reino_persona_uidx
  ON public.visitas_casa_reino (persona_id);

CREATE INDEX IF NOT EXISTS visitas_casa_reino_casa_estado_fecha_idx
  ON public.visitas_casa_reino (casa_reino_id, estado, fecha_limite);

ALTER TABLE public.visitas_casa_reino ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'visitas_casa_reino'
      AND policyname = 'visitas_casa_reino_admin_all'
  ) THEN
    CREATE POLICY visitas_casa_reino_admin_all
      ON public.visitas_casa_reino
      FOR ALL
      USING (
        EXISTS (
          SELECT 1 FROM public.usuarios u
          WHERE u.auth_id = auth.uid()
            AND (u.rol = 'admin' OR u.roles @> ARRAY['admin']::text[])
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.usuarios u
          WHERE u.auth_id = auth.uid()
            AND (u.rol = 'admin' OR u.roles @> ARRAY['admin']::text[])
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'visitas_casa_reino'
      AND policyname = 'visitas_casa_reino_lider_read'
  ) THEN
    CREATE POLICY visitas_casa_reino_lider_read
      ON public.visitas_casa_reino
      FOR SELECT
      USING (
        EXISTS (
          SELECT 1
          FROM public.casas_reino c
          JOIN public.usuarios u ON u.id = c.lider_responsable_id
          WHERE c.id = visitas_casa_reino.casa_reino_id
            AND u.auth_id = auth.uid()
            AND (
              u.rol = 'lider_casa_reino'
              OR u.roles @> ARRAY['lider_casa_reino']::text[]
            )
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'visitas_casa_reino'
      AND policyname = 'visitas_casa_reino_lider_update'
  ) THEN
    CREATE POLICY visitas_casa_reino_lider_update
      ON public.visitas_casa_reino
      FOR UPDATE
      USING (
        EXISTS (
          SELECT 1
          FROM public.casas_reino c
          JOIN public.usuarios u ON u.id = c.lider_responsable_id
          WHERE c.id = visitas_casa_reino.casa_reino_id
            AND u.auth_id = auth.uid()
            AND (
              u.rol = 'lider_casa_reino'
              OR u.roles @> ARRAY['lider_casa_reino']::text[]
            )
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1
          FROM public.casas_reino c
          JOIN public.usuarios u ON u.id = c.lider_responsable_id
          WHERE c.id = visitas_casa_reino.casa_reino_id
            AND u.auth_id = auth.uid()
            AND (
              u.rol = 'lider_casa_reino'
              OR u.roles @> ARRAY['lider_casa_reino']::text[]
            )
        )
      );
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.reportes_cuidado_pastoral (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  persona_id uuid NOT NULL REFERENCES public.personas(id) ON DELETE CASCADE,
  casa_reino_id uuid NOT NULL REFERENCES public.casas_reino(id),
  semana_inicio date NOT NULL,
  estado text NOT NULL DEFAULT 'abierto'
    CHECK (estado IN ('abierto', 'cerrado')),
  cerrado_at timestamptz,
  cierre_automatico boolean NOT NULL DEFAULT false,
  logros text[] NOT NULL DEFAULT '{}',
  asistio_domingo boolean NOT NULL DEFAULT false,
  asistio_jueves_especial boolean NOT NULL DEFAULT false,
  asistio_casa_reino boolean NOT NULL DEFAULT false,
  resumen_semana text,
  situacion_especial text,
  fecha_inicio_ruta_crecimiento date,
  created_by uuid REFERENCES public.usuarios(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT reportes_cuidado_pastoral_persona_semana_key
    UNIQUE (persona_id, semana_inicio)
);

CREATE INDEX IF NOT EXISTS reportes_cuidado_pastoral_casa_semana_idx
  ON public.reportes_cuidado_pastoral (casa_reino_id, semana_inicio DESC);

ALTER TABLE public.reportes_cuidado_pastoral ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'reportes_cuidado_pastoral'
      AND policyname = 'reportes_cuidado_pastoral_admin_all'
  ) THEN
    CREATE POLICY reportes_cuidado_pastoral_admin_all
      ON public.reportes_cuidado_pastoral
      FOR ALL
      USING (
        EXISTS (
          SELECT 1 FROM public.usuarios u
          WHERE u.auth_id = auth.uid()
            AND (u.rol = 'admin' OR u.roles @> ARRAY['admin']::text[])
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.usuarios u
          WHERE u.auth_id = auth.uid()
            AND (u.rol = 'admin' OR u.roles @> ARRAY['admin']::text[])
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'reportes_cuidado_pastoral'
      AND policyname = 'reportes_cuidado_pastoral_lider_read'
  ) THEN
    CREATE POLICY reportes_cuidado_pastoral_lider_read
      ON public.reportes_cuidado_pastoral
      FOR SELECT
      USING (
        EXISTS (
          SELECT 1
          FROM public.casas_reino c
          JOIN public.usuarios u ON u.id = c.lider_responsable_id
          WHERE c.id = reportes_cuidado_pastoral.casa_reino_id
            AND u.auth_id = auth.uid()
            AND (
              u.rol = 'lider_casa_reino'
              OR u.roles @> ARRAY['lider_casa_reino']::text[]
            )
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'reportes_cuidado_pastoral'
      AND policyname = 'reportes_cuidado_pastoral_lider_update'
  ) THEN
    CREATE POLICY reportes_cuidado_pastoral_lider_update
      ON public.reportes_cuidado_pastoral
      FOR UPDATE
      USING (
        EXISTS (
          SELECT 1
          FROM public.casas_reino c
          JOIN public.usuarios u ON u.id = c.lider_responsable_id
          WHERE c.id = reportes_cuidado_pastoral.casa_reino_id
            AND u.auth_id = auth.uid()
            AND (
              u.rol = 'lider_casa_reino'
              OR u.roles @> ARRAY['lider_casa_reino']::text[]
            )
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1
          FROM public.casas_reino c
          JOIN public.usuarios u ON u.id = c.lider_responsable_id
          WHERE c.id = reportes_cuidado_pastoral.casa_reino_id
            AND u.auth_id = auth.uid()
            AND (
              u.rol = 'lider_casa_reino'
              OR u.roles @> ARRAY['lider_casa_reino']::text[]
            )
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'reportes_cuidado_pastoral'
      AND policyname = 'reportes_cuidado_pastoral_afirmador_read'
  ) THEN
    CREATE POLICY reportes_cuidado_pastoral_afirmador_read
      ON public.reportes_cuidado_pastoral
      FOR SELECT
      USING (
        EXISTS (
          SELECT 1
          FROM public.personas p
          JOIN public.usuarios u ON u.id = p.asignado_a_id
          WHERE p.id = reportes_cuidado_pastoral.persona_id
            AND u.auth_id = auth.uid()
            AND (
              u.rol = 'afirmador'
              OR u.roles @> ARRAY['afirmador']::text[]
            )
        )
      );
  END IF;
END
$$;
