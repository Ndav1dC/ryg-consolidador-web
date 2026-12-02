ALTER TABLE public.personas
  ADD COLUMN IF NOT EXISTS afirmada_at timestamptz,
  ADD COLUMN IF NOT EXISTS afirmada_por uuid REFERENCES public.usuarios(id);

CREATE TABLE IF NOT EXISTS public.asistencia_clases_historial (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  persona_id uuid NOT NULL REFERENCES public.personas(id) ON DELETE CASCADE,
  clase_id smallint NOT NULL REFERENCES public.escuela_clases(id),
  fecha_clase date NOT NULL,
  asistio boolean NOT NULL,
  nota text,
  registrado_por uuid REFERENCES public.usuarios(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.asistencia_clases_historial ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS asistencia_clases_historial_admin_all
  ON public.asistencia_clases_historial;
CREATE POLICY asistencia_clases_historial_admin_all
  ON public.asistencia_clases_historial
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

DROP POLICY IF EXISTS asistencia_clases_historial_lider_read
  ON public.asistencia_clases_historial;
CREATE POLICY asistencia_clases_historial_lider_read
  ON public.asistencia_clases_historial
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.personas p
      JOIN public.casas_reino c ON c.id = p.casa_reino_id
      JOIN public.usuarios u ON u.id = c.lider_responsable_id
      WHERE p.id = asistencia_clases_historial.persona_id
        AND u.auth_id = auth.uid()
        AND (
          u.rol = 'lider_casa_reino'
          OR u.roles @> ARRAY['lider_casa_reino']::text[]
        )
    )
  );

DROP POLICY IF EXISTS asistencia_clases_historial_lider_insert
  ON public.asistencia_clases_historial;
CREATE POLICY asistencia_clases_historial_lider_insert
  ON public.asistencia_clases_historial
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.personas p
      JOIN public.casas_reino c ON c.id = p.casa_reino_id
      JOIN public.usuarios u ON u.id = c.lider_responsable_id
      WHERE p.id = asistencia_clases_historial.persona_id
        AND u.auth_id = auth.uid()
        AND (
          u.rol = 'lider_casa_reino'
          OR u.roles @> ARRAY['lider_casa_reino']::text[]
        )
    )
  );

DROP POLICY IF EXISTS asistencia_clases_historial_afirmador_read
  ON public.asistencia_clases_historial;
CREATE POLICY asistencia_clases_historial_afirmador_read
  ON public.asistencia_clases_historial
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.personas p
      JOIN public.usuarios u ON u.id = p.asignado_a_id
      WHERE p.id = asistencia_clases_historial.persona_id
        AND u.auth_id = auth.uid()
        AND (
          u.rol = 'afirmador'
          OR u.roles @> ARRAY['afirmador']::text[]
        )
    )
  );

CREATE UNIQUE INDEX IF NOT EXISTS notificaciones_visita_recordatorios_unicos_idx
  ON public.notificaciones (usuario_id, href)
  WHERE tipo = 'actividad_casa'
    AND href LIKE '/casas-reino/visitas?visita=%&limite=%&recordatorio=%';
