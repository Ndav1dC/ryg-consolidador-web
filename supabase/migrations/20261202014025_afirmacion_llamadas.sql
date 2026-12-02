CREATE TABLE IF NOT EXISTS public.llamadas_afirmacion (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  persona_id uuid NOT NULL REFERENCES public.personas(id) ON DELETE CASCADE,
  afirmador_id uuid NOT NULL REFERENCES public.usuarios(id),
  realizada_at timestamptz NOT NULL DEFAULT now(),
  contesto boolean NOT NULL,
  notas text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.personas
  ADD COLUMN IF NOT EXISTS asignado_at timestamptz,
  ADD COLUMN IF NOT EXISTS liberada_at timestamptz,
  ADD COLUMN IF NOT EXISTS motivo_liberacion text,
  ADD COLUMN IF NOT EXISTS liberada_por uuid REFERENCES public.usuarios(id);

CREATE INDEX IF NOT EXISTS llamadas_afirmacion_persona_realizada_idx
  ON public.llamadas_afirmacion (persona_id, realizada_at DESC);

ALTER TABLE public.llamadas_afirmacion ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'llamadas_afirmacion'
      AND policyname = 'llamadas_afirmacion_admin_all'
  ) THEN
    CREATE POLICY llamadas_afirmacion_admin_all
      ON public.llamadas_afirmacion
      FOR ALL
      USING (
        EXISTS (
          SELECT 1
          FROM public.usuarios u
          WHERE u.auth_id = auth.uid()
            AND (
              u.rol = 'admin'
              OR u.roles @> ARRAY['admin']::text[]
            )
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1
          FROM public.usuarios u
          WHERE u.auth_id = auth.uid()
            AND (
              u.rol = 'admin'
              OR u.roles @> ARRAY['admin']::text[]
            )
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'llamadas_afirmacion'
      AND policyname = 'llamadas_afirmacion_afirmador_read'
  ) THEN
    CREATE POLICY llamadas_afirmacion_afirmador_read
      ON public.llamadas_afirmacion
      FOR SELECT
      USING (
        EXISTS (
          SELECT 1
          FROM public.personas p
          JOIN public.usuarios u ON u.id = p.asignado_a_id
          WHERE p.id = llamadas_afirmacion.persona_id
            AND u.auth_id = auth.uid()
            AND u.roles @> ARRAY['afirmador']::text[]
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'llamadas_afirmacion'
      AND policyname = 'llamadas_afirmacion_afirmador_insert'
  ) THEN
    CREATE POLICY llamadas_afirmacion_afirmador_insert
      ON public.llamadas_afirmacion
      FOR INSERT
      WITH CHECK (
        EXISTS (
          SELECT 1
          FROM public.personas p
          JOIN public.usuarios u ON u.id = p.asignado_a_id
          WHERE p.id = llamadas_afirmacion.persona_id
            AND u.id = llamadas_afirmacion.afirmador_id
            AND u.auth_id = auth.uid()
            AND u.roles @> ARRAY['afirmador']::text[]
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'llamadas_afirmacion'
      AND policyname = 'llamadas_afirmacion_lider_read'
  ) THEN
    CREATE POLICY llamadas_afirmacion_lider_read
      ON public.llamadas_afirmacion
      FOR SELECT
      USING (
        EXISTS (
          SELECT 1
          FROM public.personas p
          JOIN public.casas_reino c ON c.id = p.casa_reino_id
          JOIN public.usuarios u ON u.id = c.lider_responsable_id
          WHERE p.id = llamadas_afirmacion.persona_id
            AND u.auth_id = auth.uid()
            AND u.roles @> ARRAY['lider_casa_reino']::text[]
        )
      );
  END IF;
END
$$;
