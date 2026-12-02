ALTER TABLE public.visitas_casa_reino
  ADD COLUMN IF NOT EXISTS programada_para timestamptz;

ALTER TABLE public.visitas_casa_reino
  ADD COLUMN IF NOT EXISTS nota_aplazamiento text;

CREATE UNIQUE INDEX IF NOT EXISTS notificaciones_visita_agendar_unica_idx
  ON public.notificaciones (persona_id)
  WHERE tipo = 'actividad_casa'
    AND titulo = 'Nueva visita por agendar'
    AND persona_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS notificaciones_visita_lider_vencida_unica_idx
  ON public.notificaciones (usuario_id, persona_id)
  WHERE tipo = 'actividad_casa'
    AND titulo = 'Visita vencida (líder)'
    AND persona_id IS NOT NULL;
