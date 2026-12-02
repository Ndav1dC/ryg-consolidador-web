CREATE TABLE IF NOT EXISTS public.logros (
  id smallint PRIMARY KEY,
  nombre text NOT NULL,
  orden smallint NOT NULL UNIQUE
);

INSERT INTO public.logros (id, nombre, orden)
VALUES
  (1, 'Bautizo en Agua', 1),
  (2, 'Retiro de Sanidad y Bienvenida', 2),
  (3, 'Fiesta de Bienvenida', 3),
  (4, 'Escuela de Miembros', 4),
  (5, 'Escuela Bíblica ciclo 1', 5),
  (6, 'Escuela Bíblica ciclo 2', 6),
  (7, 'Escuela Bíblica ciclo 3', 7),
  (8, 'Discipulado para líderes de expansión', 8),
  (9, 'Retiro para líderes', 9),
  (10, 'Retiro para discípulos', 10),
  (11, 'Se convirtió en Coordinador de CDR', 11),
  (12, 'Hace parte de un área de servicio', 12),
  (13, 'Terminó la Ruta de la Visión', 13)
ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS public.persona_logros (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  persona_id uuid NOT NULL REFERENCES public.personas(id) ON DELETE CASCADE,
  logro_id smallint NOT NULL REFERENCES public.logros(id),
  fecha_logro date NOT NULL,
  registrado_por uuid REFERENCES public.usuarios(id),
  nota text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (persona_id, logro_id)
);

ALTER TABLE public.logros ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.persona_logros ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'logros'
      AND policyname = 'logros_authenticated_read'
  ) THEN
    CREATE POLICY logros_authenticated_read
      ON public.logros
      FOR SELECT
      TO authenticated
      USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'logros'
      AND policyname = 'logros_admin_all'
  ) THEN
    CREATE POLICY logros_admin_all
      ON public.logros
      FOR ALL
      TO authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM public.usuarios u
          WHERE u.auth_id = auth.uid()
            AND (u.rol = 'admin' OR u.roles @> ARRAY['admin']::text[])
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1
          FROM public.usuarios u
          WHERE u.auth_id = auth.uid()
            AND (u.rol = 'admin' OR u.roles @> ARRAY['admin']::text[])
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'persona_logros'
      AND policyname = 'persona_logros_admin_all'
  ) THEN
    CREATE POLICY persona_logros_admin_all
      ON public.persona_logros
      FOR ALL
      TO authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM public.usuarios u
          WHERE u.auth_id = auth.uid()
            AND (u.rol = 'admin' OR u.roles @> ARRAY['admin']::text[])
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1
          FROM public.usuarios u
          WHERE u.auth_id = auth.uid()
            AND (u.rol = 'admin' OR u.roles @> ARRAY['admin']::text[])
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'persona_logros'
      AND policyname = 'persona_logros_lider_read'
  ) THEN
    CREATE POLICY persona_logros_lider_read
      ON public.persona_logros
      FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM public.personas p
          JOIN public.casas_reino c ON c.id = p.casa_reino_id
          JOIN public.usuarios u ON u.id = c.lider_responsable_id
          WHERE p.id = persona_logros.persona_id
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
      AND tablename = 'persona_logros'
      AND policyname = 'persona_logros_lider_insert'
  ) THEN
    CREATE POLICY persona_logros_lider_insert
      ON public.persona_logros
      FOR INSERT
      TO authenticated
      WITH CHECK (
        EXISTS (
          SELECT 1
          FROM public.personas p
          JOIN public.casas_reino c ON c.id = p.casa_reino_id
          JOIN public.usuarios u ON u.id = c.lider_responsable_id
          WHERE p.id = persona_logros.persona_id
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
      AND tablename = 'persona_logros'
      AND policyname = 'persona_logros_lider_update'
  ) THEN
    CREATE POLICY persona_logros_lider_update
      ON public.persona_logros
      FOR UPDATE
      TO authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM public.personas p
          JOIN public.casas_reino c ON c.id = p.casa_reino_id
          JOIN public.usuarios u ON u.id = c.lider_responsable_id
          WHERE p.id = persona_logros.persona_id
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
          FROM public.personas p
          JOIN public.casas_reino c ON c.id = p.casa_reino_id
          JOIN public.usuarios u ON u.id = c.lider_responsable_id
          WHERE p.id = persona_logros.persona_id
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
      AND tablename = 'persona_logros'
      AND policyname = 'persona_logros_afirmador_read'
  ) THEN
    CREATE POLICY persona_logros_afirmador_read
      ON public.persona_logros
      FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM public.personas p
          JOIN public.usuarios u ON u.id = p.asignado_a_id
          WHERE p.id = persona_logros.persona_id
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
