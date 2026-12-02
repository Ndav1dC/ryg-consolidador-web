ALTER TABLE public.reportes_cuidado_pastoral
  ADD COLUMN IF NOT EXISTS caso_especial boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS caso_especial_motivo text,
  ADD COLUMN IF NOT EXISTS caso_especial_necesita text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'reportes_cuidado_pastoral_caso_especial_necesita_check'
      AND conrelid = 'public.reportes_cuidado_pastoral'::regclass
  ) THEN
    ALTER TABLE public.reportes_cuidado_pastoral
      ADD CONSTRAINT reportes_cuidado_pastoral_caso_especial_necesita_check
      CHECK (
        caso_especial_necesita IS NULL
        OR caso_especial_necesita IN ('lider', 'ayuda_pastoral')
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'reportes_cuidado_pastoral_caso_especial_datos_check'
      AND conrelid = 'public.reportes_cuidado_pastoral'::regclass
  ) THEN
    ALTER TABLE public.reportes_cuidado_pastoral
      ADD CONSTRAINT reportes_cuidado_pastoral_caso_especial_datos_check
      CHECK (
        NOT caso_especial
        OR (
          length(
            regexp_replace(
              coalesce(caso_especial_motivo, ''),
              '[[:space:]]',
              '',
              'g'
            )
          ) >= 5
          AND caso_especial_necesita IS NOT NULL
        )
      );
  END IF;
END
$$;

CREATE UNIQUE INDEX IF NOT EXISTS notificaciones_caso_especial_reporte_uidx
  ON public.notificaciones (usuario_id, href)
  WHERE tipo = 'caso_especial_cuidado_pastoral';
