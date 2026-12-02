DROP POLICY IF EXISTS persona_logros_admin_all
  ON public.persona_logros;
DROP POLICY IF EXISTS persona_logros_admin_read
  ON public.persona_logros;
DROP POLICY IF EXISTS persona_logros_admin_delete
  ON public.persona_logros;

CREATE POLICY persona_logros_admin_read
  ON public.persona_logros
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.usuarios u
      WHERE u.auth_id = auth.uid()
        AND (u.rol = 'admin' OR u.roles @> ARRAY['admin']::text[])
    )
  );

CREATE POLICY persona_logros_admin_delete
  ON public.persona_logros
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.usuarios u
      WHERE u.auth_id = auth.uid()
        AND (u.rol = 'admin' OR u.roles @> ARRAY['admin']::text[])
    )
  );
