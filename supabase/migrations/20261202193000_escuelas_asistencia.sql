CREATE TABLE IF NOT EXISTS public.escuela_clases (
  id smallint PRIMARY KEY,
  escuela text NOT NULL CHECK (escuela IN ('miembros', 'biblica')),
  ciclo smallint NULL,
  modulo smallint NULL,
  orden smallint NOT NULL,
  titulo text NOT NULL,
  CONSTRAINT escuela_clases_ciclo_valido CHECK (
    (escuela = 'miembros' AND ciclo IS NULL)
    OR (escuela = 'biblica' AND (ciclo IS NULL OR ciclo BETWEEN 1 AND 3))
  ),
  CONSTRAINT escuela_clases_escuela_orden_key UNIQUE (escuela, orden)
);

CREATE TABLE IF NOT EXISTS public.asistencia_clases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  persona_id uuid NOT NULL REFERENCES public.personas(id) ON DELETE CASCADE,
  clase_id smallint NOT NULL REFERENCES public.escuela_clases(id),
  fecha_clase date NOT NULL,
  asistio boolean NOT NULL,
  nota text NULL,
  registrado_por uuid NULL REFERENCES public.usuarios(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT asistencia_clases_persona_clase_key UNIQUE (persona_id, clase_id)
);

INSERT INTO public.escuela_clases (id, escuela, ciclo, modulo, orden, titulo)
VALUES
  (1, 'miembros', NULL, NULL, 1, 'La revelación de Jesús'),
  (2, 'miembros', NULL, NULL, 2, 'Pecado y sus consecuencias'),
  (3, 'miembros', NULL, NULL, 3, 'Muerte de Jesús'),
  (4, 'miembros', NULL, NULL, 4, 'Conociendo a Dios como Padre'),
  (5, 'miembros', NULL, NULL, 5, 'Resurrección de Jesús'),
  (6, 'biblica', 1, NULL, 1, 'Discípulo de Cristo - Proceso del Discípulo'),
  (7, 'biblica', 1, NULL, 2, 'Evangelizando el Mundo'),
  (8, 'biblica', 1, NULL, 3, 'Poder de la Cruz'),
  (9, 'biblica', 1, NULL, 4, 'Beneficios de la Cruz'),
  (10, 'biblica', 1, NULL, 5, 'Introducción a la economía'),
  (11, 'biblica', 2, 1, 6, 'El proceso de limpieza'),
  (12, 'biblica', 2, 1, 7, 'Qué es realmente la oración'),
  (13, 'biblica', 2, 1, 8, 'Cómo tener oraciones contestadas'),
  (14, 'biblica', 2, 1, 9, 'Qué es la verdad'),
  (15, 'biblica', 2, 1, 10, 'Mandato de congregarnos'),
  (16, 'biblica', 2, 1, 11, 'La persona del Espíritu Santo'),
  (17, 'biblica', 2, 1, 12, 'Bautismo del Espíritu'),
  (18, 'biblica', 2, 1, 13, 'La voluntad de Dios es sanarnos'),
  (19, 'biblica', 2, 1, 14, 'Por qué las CDR'),
  (20, 'biblica', 2, 1, 15, 'Conectando las CDR con la iglesia local'),
  (21, 'biblica', 2, 1, 16, 'El poder del testimonio'),
  (22, 'biblica', 2, 1, 17, 'Cómo compartir el testimonio'),
  (23, 'biblica', 2, 1, 18, 'La visión de Dios para la humanidad'),
  (24, 'biblica', 2, 1, 19, 'Discipulando las naciones'),
  (25, 'biblica', 2, 1, 20, 'Caminando por fe'),
  (26, 'biblica', 2, 2, 21, 'El credo de un ganador de almas'),
  (27, 'biblica', 2, 2, 22, 'La restauración del evangelismo'),
  (28, 'biblica', 2, 2, 23, 'La predicación del evangelio del Reino de poder'),
  (29, 'biblica', 2, 2, 24, 'Cómo presentar el evangelio del Reino de poder'),
  (30, 'biblica', 2, 2, 25, 'El método del evangelismo de la iglesia primitiva'),
  (31, 'biblica', 2, 2, 26, 'Dios busca obreros'),
  (32, 'biblica', 2, 2, 27, 'Cómo orar por la cosecha y los obreros'),
  (33, 'biblica', 2, 2, 28, 'El evangelismo con sanidades, milagros, señales y maravillas'),
  (34, 'biblica', 2, 2, 29, 'Las señales que seguirán al creyente'),
  (35, 'biblica', 2, 2, 30, 'Cómo operar milagros y señales'),
  (36, 'biblica', 2, 2, 31, 'Cómo ser salvos de nuestros pecados'),
  (37, 'biblica', 2, 2, 32, 'Cómo acercarse al pecador'),
  (38, 'biblica', 2, 2, 33, 'El verdadero arrepentimiento'),
  (39, 'biblica', 2, 2, 34, 'El poder sobrenatural en cinco áreas claves'),
  (40, 'biblica', 2, 2, 35, 'Cómo convertirnos en testigo de Jesús con poder'),
  (41, 'biblica', 2, 2, 36, 'El propósito del poder del Espíritu Santo en el evangelismo del tiempo final'),
  (42, 'biblica', 2, 2, 37, 'Cómo ser llenos del Espíritu Santo y su poder'),
  (43, 'biblica', 2, 2, 38, 'Ganar almas es nuestra prioridad'),
  (44, 'biblica', 2, 2, 39, 'Entendiendo el amor de Dios por el ser humano'),
  (45, 'biblica', 2, 2, 40, 'El mandato supremo de la iglesia y su misión'),
  (46, 'biblica', 2, 2, 41, 'Cómo suplir la gran comisión'),
  (47, 'biblica', 2, 2, 42, 'El evangelismo personal en la gran comisión'),
  (48, 'biblica', 2, 2, 43, 'Cómo ser guiados por el Espíritu Santo'),
  (49, 'biblica', 2, 2, 44, 'Evangelismo guiado por el Espíritu Santo'),
  (50, 'biblica', 2, 2, 45, 'Ganando almas a través de los dones del Espíritu Santo'),
  (51, 'biblica', 2, 3, 46, 'El perdón como estilo de vida'),
  (52, 'biblica', 2, 3, 47, 'El matrimonio es un pacto'),
  (53, 'biblica', 2, 3, 48, 'La restauración del matrimonio'),
  (54, 'biblica', 2, 3, 49, 'La comunicación y la amistad son la sangre del matrimonio'),
  (55, 'biblica', 2, 3, 50, 'Los grandes asesinos del matrimonio'),
  (56, 'biblica', 2, 3, 51, 'La violencia doméstica'),
  (57, 'biblica', 2, 3, 52, 'El divorcio y la separación'),
  (58, 'biblica', 2, 3, 53, 'El sexo en el matrimonio'),
  (59, 'biblica', 2, 3, 54, 'Cómo educar a sus hijos en el temor de Dios'),
  (60, 'biblica', 2, 3, 55, 'El matrimonio, Dios y las finanzas'),
  (61, 'biblica', 2, 4, 56, 'Entendiendo qué es la oración'),
  (62, 'biblica', 2, 4, 57, 'Entendiendo el valor de la oración'),
  (63, 'biblica', 2, 4, 58, 'Entendiendo el poder de la oración'),
  (64, 'biblica', 2, 4, 59, 'Cómo implementar un movimiento de oración'),
  (65, 'biblica', 2, 4, 60, 'Requisitos de carácter de un intercesor'),
  (66, 'biblica', 2, 4, 61, 'Entendiendo la intercesión del tiempo final'),
  (67, 'biblica', 2, 4, 62, 'Cómo interceder hasta ver el rompimiento'),
  (68, 'biblica', 2, 4, 63, 'La realidad del ámbito del espíritu'),
  (69, 'biblica', 2, 4, 64, 'Cómo interceder con la guía del Espíritu Santo'),
  (70, 'biblica', 2, 4, 65, 'Qué es un atalaya del muro'),
  (71, 'biblica', 2, 4, 66, 'Las asignaciones del atalaya'),
  (72, 'biblica', 2, 4, 67, 'Velar y orar para ver su regreso'),
  (73, 'biblica', 2, 4, 68, 'Cómo velar y orar'),
  (74, 'biblica', 2, 4, 69, 'Padre nuestro que estás en los cielos'),
  (75, 'biblica', 2, 4, 70, 'Santificado u honrado sea tu nombre'),
  (76, 'biblica', 2, 4, 71, 'Pasos prácticos para orar al Padre como hijos'),
  (77, 'biblica', 2, 4, 72, 'Venga tu reino'),
  (78, 'biblica', 2, 4, 73, 'Hágase tu voluntad'),
  (79, 'biblica', 2, 4, 74, 'Cómo vivir con oraciones respondidas'),
  (80, 'biblica', 3, 1, 75, 'La restauración del espíritu de liderazgo'),
  (81, 'biblica', 3, 1, 76, 'La identidad de un líder'),
  (82, 'biblica', 3, 1, 77, 'El carácter de un líder'),
  (83, 'biblica', 3, 1, 78, 'Entendiendo el amor de Dios'),
  (84, 'biblica', 3, 1, 79, 'La restauración del temor de Dios'),
  (85, 'biblica', 3, 1, 80, 'Entendiendo la prioridad de Dios'),
  (86, 'biblica', 3, 1, 81, 'La prioridad de un líder es buscar el Reino'),
  (87, 'biblica', 3, 1, 82, 'El señorío de Cristo'),
  (88, 'biblica', 3, 1, 83, 'Autoridad y sumisión'),
  (89, 'biblica', 3, 1, 84, 'Pacto de compromiso'),
  (90, 'biblica', 3, 1, 85, 'Familia de Dios'),
  (91, 'biblica', 3, 1, 86, 'Cómo enseñar la palabra'),
  (92, 'biblica', 3, 1, 87, 'El poder del ayuno'),
  (93, 'biblica', 3, 1, 88, 'Conociendo a Dios a través de la oración'),
  (94, 'biblica', 3, 1, 89, 'La voluntad de Dios para prosperar'),
  (95, 'biblica', 3, 1, 90, 'Introducción al Dios sobrenatural'),
  (96, 'biblica', 3, 1, 91, 'El propósito de fe'),
  (97, 'biblica', 3, 1, 92, 'Llamados para un propósito'),
  (98, 'biblica', 3, 2, 93, 'Por qué la Casa de Reino'),
  (99, 'biblica', 3, 2, 94, 'Funciones del líder y sublíder de Casas de Reino'),
  (100, 'biblica', 3, 2, 95, 'Ganando almas sobrenaturalmente en el ahora'),
  (101, 'biblica', 3, 2, 96, 'Cómo enseñar con la unción del Espíritu Santo'),
  (102, 'biblica', 3, 2, 97, 'Diezmos y ofrendas en las Casas del Reino'),
  (103, 'biblica', 3, 2, 98, 'Cómo evangelizar con milagros'),
  (104, 'biblica', 3, 2, 99, 'Cómo dar cuidado pastoral'),
  (105, 'biblica', 3, 2, 100, 'Conectados a las Casas de Reino')
ON CONFLICT DO NOTHING;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.escuela_clases WHERE escuela = 'miembros') <> 5
    OR (SELECT count(*) FROM public.escuela_clases WHERE escuela = 'biblica') <> 100
    OR (SELECT count(*) FROM public.escuela_clases WHERE escuela = 'biblica' AND ciclo = 1) <> 5
    OR (SELECT count(*) FROM public.escuela_clases WHERE escuela = 'biblica' AND ciclo = 2) <> 69
    OR (SELECT count(*) FROM public.escuela_clases WHERE escuela = 'biblica' AND ciclo = 3) <> 26
  THEN
    RAISE EXCEPTION 'Catálogo de escuelas incompleto: se esperan 5 clases de miembros y 100 bíblicas (5, 69, 26).';
  END IF;
END
$$;

ALTER TABLE public.escuela_clases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asistencia_clases ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS escuela_clases_authenticated_read ON public.escuela_clases;
CREATE POLICY escuela_clases_authenticated_read
  ON public.escuela_clases
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS escuela_clases_admin_all ON public.escuela_clases;
CREATE POLICY escuela_clases_admin_all
  ON public.escuela_clases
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

DROP POLICY IF EXISTS asistencia_clases_admin_all ON public.asistencia_clases;
CREATE POLICY asistencia_clases_admin_all
  ON public.asistencia_clases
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

DROP POLICY IF EXISTS asistencia_clases_lider_read ON public.asistencia_clases;
CREATE POLICY asistencia_clases_lider_read
  ON public.asistencia_clases
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.personas p
      JOIN public.casas_reino c ON c.id = p.casa_reino_id
      JOIN public.usuarios u ON u.id = c.lider_responsable_id
      WHERE p.id = asistencia_clases.persona_id
        AND u.auth_id = auth.uid()
        AND (
          u.rol = 'lider_casa_reino'
          OR u.roles @> ARRAY['lider_casa_reino']::text[]
        )
    )
  );

DROP POLICY IF EXISTS asistencia_clases_lider_insert ON public.asistencia_clases;
CREATE POLICY asistencia_clases_lider_insert
  ON public.asistencia_clases
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.personas p
      JOIN public.casas_reino c ON c.id = p.casa_reino_id
      JOIN public.usuarios u ON u.id = c.lider_responsable_id
      WHERE p.id = asistencia_clases.persona_id
        AND u.auth_id = auth.uid()
        AND (
          u.rol = 'lider_casa_reino'
          OR u.roles @> ARRAY['lider_casa_reino']::text[]
        )
    )
  );

DROP POLICY IF EXISTS asistencia_clases_lider_update ON public.asistencia_clases;
CREATE POLICY asistencia_clases_lider_update
  ON public.asistencia_clases
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.personas p
      JOIN public.casas_reino c ON c.id = p.casa_reino_id
      JOIN public.usuarios u ON u.id = c.lider_responsable_id
      WHERE p.id = asistencia_clases.persona_id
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
      WHERE p.id = asistencia_clases.persona_id
        AND u.auth_id = auth.uid()
        AND (
          u.rol = 'lider_casa_reino'
          OR u.roles @> ARRAY['lider_casa_reino']::text[]
        )
    )
  );

DROP POLICY IF EXISTS asistencia_clases_afirmador_read ON public.asistencia_clases;
CREATE POLICY asistencia_clases_afirmador_read
  ON public.asistencia_clases
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.personas p
      JOIN public.usuarios u ON u.id = p.asignado_a_id
      WHERE p.id = asistencia_clases.persona_id
        AND u.auth_id = auth.uid()
        AND (
          u.rol = 'afirmador'
          OR u.roles @> ARRAY['afirmador']::text[]
        )
    )
  );

DROP POLICY IF EXISTS visitas_casa_reino_afirmador_read
  ON public.visitas_casa_reino;
CREATE POLICY visitas_casa_reino_afirmador_read
  ON public.visitas_casa_reino
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.personas p
      JOIN public.usuarios u ON u.id = p.asignado_a_id
      WHERE p.id = visitas_casa_reino.persona_id
        AND u.auth_id = auth.uid()
        AND (
          u.rol = 'afirmador'
          OR u.roles @> ARRAY['afirmador']::text[]
        )
    )
  );
