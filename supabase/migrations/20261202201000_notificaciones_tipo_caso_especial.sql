ALTER TABLE public.notificaciones
  DROP CONSTRAINT IF EXISTS notificaciones_tipo_check;

ALTER TABLE public.notificaciones
  ADD CONSTRAINT notificaciones_tipo_check
  CHECK (
    tipo = ANY (
      ARRAY[
        'persona_asignada',
        'seguimiento_hoy',
        'seguimiento_vencido',
        'sin_gestion',
        'persona_sin_asignar',
        'actividad_casa',
        'caso_especial_cuidado_pastoral'
      ]
    )
  );
