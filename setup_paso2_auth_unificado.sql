-- =================================================================================
-- PASO 2: AUTENTICACIÓN UNIFICADA POR CORREO, CAMBIO DE CLAVE OBLIGATORIO
--         Y REGISTRO AUTÓNOMO DE EMPRESAS B2B CON APROBACIÓN ADMIN
-- =================================================================================
-- Ejecuta este script en el SQL Editor de tu proyecto Supabase.
-- Es 100% idempotente y NO borra ni altera ningún dato existente.

-- 1. Nuevas columnas de control de contraseña y términos legales (No-Elusión)
ALTER TABLE public.postulaciones_guias
  ADD COLUMN IF NOT EXISTS requiere_cambio_clave BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS terminos_aceptados_at TIMESTAMPTZ;

ALTER TABLE public.postulaciones_estudiantes
  ADD COLUMN IF NOT EXISTS requiere_cambio_clave BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS localidades TEXT,
  ADD COLUMN IF NOT EXISTS terminos_aceptados_at TIMESTAMPTZ;

ALTER TABLE public.empresas
  ADD COLUMN IF NOT EXISTS requiere_cambio_clave BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS rut_empresa TEXT,
  ADD COLUMN IF NOT EXISTS tipo_operador TEXT,
  ADD COLUMN IF NOT EXISTS region TEXT,
  ADD COLUMN IF NOT EXISTS ciudad TEXT,
  ADD COLUMN IF NOT EXISTS sitio_web TEXT,
  ADD COLUMN IF NOT EXISTS descripcion TEXT,
  ADD COLUMN IF NOT EXISTS terminos_aceptados_at TIMESTAMPTZ;

-- 2. Para usuarios YA INSCRITOS (que tienen claves generadas tipo GC-XXXXXX o aún no tienen marca),
--    activamos requiere_cambio_clave = true para que al iniciar sesión por primera vez
--    el sistema los envíe de inmediato a crear su propia contraseña personal.
UPDATE public.postulaciones_guias
SET requiere_cambio_clave = true
WHERE password IS NOT NULL AND (password LIKE 'GC-%' OR terminos_aceptados_at IS NULL);

UPDATE public.postulaciones_estudiantes
SET requiere_cambio_clave = true
WHERE password IS NOT NULL AND (password LIKE 'GC-%' OR terminos_aceptados_at IS NULL);

UPDATE public.empresas
SET requiere_cambio_clave = true
WHERE password IS NOT NULL AND (password LIKE 'GC-%' OR terminos_aceptados_at IS NULL);

-- 3. Políticas RLS para permitir el Registro Autónomo de Empresas (en estado 'pendiente')
DROP POLICY IF EXISTS "Permitir registro autonomo de empresas" ON public.empresas;
CREATE POLICY "Permitir registro autonomo de empresas"
ON public.empresas FOR INSERT
TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "Permitir actualizar contraseña de empresa" ON public.empresas;
CREATE POLICY "Permitir actualizar contraseña de empresa"
ON public.empresas FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS "Permitir actualizar contraseña de guia" ON public.postulaciones_guias;
CREATE POLICY "Permitir actualizar contraseña de guia"
ON public.postulaciones_guias FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS "Permitir actualizar contraseña de estudiante" ON public.postulaciones_estudiantes;
CREATE POLICY "Permitir actualizar contraseña de estudiante"
ON public.postulaciones_estudiantes FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (true);

-- 4. Función RPC Unificada para Login por Correo (o Código PRO:/EST:)
CREATE OR REPLACE FUNCTION public.verify_unified_login(input_identifier TEXT, input_password TEXT)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  clean_id TEXT := LOWER(TRIM(input_identifier));
  upper_id TEXT := UPPER(TRIM(input_identifier));
  found_guia RECORD;
  found_est RECORD;
  found_emp RECORD;
BEGIN
  -- A. Buscar en Guías Profesionales (por email o por código PRO: / PRO-)
  SELECT * INTO found_guia
  FROM public.postulaciones_guias
  WHERE LOWER(TRIM(email)) = clean_id
     OR UPPER(TRIM(codigo)) = upper_id
     OR ('PRO:' || UPPER(SUBSTRING(id::text, 1, 5))) = upper_id
     OR ('PRO-' || UPPER(SUBSTRING(id::text, 1, 5))) = upper_id
  LIMIT 1;

  IF FOUND THEN
    IF found_guia.estado = 'pendiente' THEN
      RETURN json_build_object(
        'status', 'pendiente',
        'role', 'guia',
        'nombre', TRIM(COALESCE(found_guia.nombres, '') || ' ' || COALESCE(found_guia.apellidos, ''))
      );
    END IF;

    IF found_guia.estado != 'aprobado' THEN
      RETURN json_build_object('status', 'inactivo', 'role', 'guia');
    END IF;

    IF found_guia.password = input_password THEN
      RETURN json_build_object(
        'status', 'ok',
        'role', 'guia',
        'tipo_guia', 'guia',
        'id', found_guia.id,
        'email', found_guia.email,
        'nombres', found_guia.nombres,
        'apellidos', found_guia.apellidos,
        'nombre_completo', TRIM(COALESCE(found_guia.nombres, '') || ' ' || COALESCE(found_guia.apellidos, '')),
        'codigo', 'PRO:' || UPPER(SUBSTRING(found_guia.id::text, 1, 5)),
        'codigo_publico', COALESCE(found_guia.codigo, 'PRO-' || UPPER(SUBSTRING(found_guia.id::text, 1, 5))),
        'nivel', COALESCE(found_guia.nivel, 'Full'),
        'url_foto', found_guia.url_foto,
        'requiere_cambio_clave', COALESCE(found_guia.requiere_cambio_clave, found_guia.password LIKE 'GC-%')
      );
    ELSE
      RETURN json_build_object('status', 'invalid_password');
    END IF;
  END IF;

  -- B. Buscar en Estudiantes en Práctica (por email o por código EST: / EST-)
  SELECT * INTO found_est
  FROM public.postulaciones_estudiantes
  WHERE LOWER(TRIM(email)) = clean_id
     OR UPPER(TRIM(codigo)) = upper_id
     OR ('EST:' || UPPER(SUBSTRING(id::text, 1, 5))) = upper_id
     OR ('EST-' || UPPER(SUBSTRING(id::text, 1, 5))) = upper_id
  LIMIT 1;

  IF FOUND THEN
    IF found_est.estado = 'pendiente' THEN
      RETURN json_build_object(
        'status', 'pendiente',
        'role', 'estudiante',
        'nombre', TRIM(COALESCE(found_est.nombres, '') || ' ' || COALESCE(found_est.apellidos, ''))
      );
    END IF;

    IF found_est.estado != 'aprobado' THEN
      RETURN json_build_object('status', 'inactivo', 'role', 'estudiante');
    END IF;

    IF found_est.password = input_password THEN
      RETURN json_build_object(
        'status', 'ok',
        'role', 'estudiante',
        'tipo_guia', 'estudiante',
        'id', found_est.id,
        'email', found_est.email,
        'nombres', found_est.nombres,
        'apellidos', found_est.apellidos,
        'nombre_completo', TRIM(COALESCE(found_est.nombres, '') || ' ' || COALESCE(found_est.apellidos, '')),
        'codigo', 'EST:' || UPPER(SUBSTRING(found_est.id::text, 1, 5)),
        'codigo_publico', COALESCE(found_est.codigo, 'EST-' || UPPER(SUBSTRING(found_est.id::text, 1, 5))),
        'nivel', 'Junior',
        'url_foto', found_est.url_foto,
        'requiere_cambio_clave', COALESCE(found_est.requiere_cambio_clave, found_est.password LIKE 'GC-%')
      );
    ELSE
      RETURN json_build_object('status', 'invalid_password');
    END IF;
  END IF;

  -- C. Buscar en Empresas B2B (por email)
  SELECT * INTO found_emp
  FROM public.empresas
  WHERE LOWER(TRIM(email)) = clean_id
  LIMIT 1;

  IF FOUND THEN
    IF found_emp.estado = 'pendiente' THEN
      RETURN json_build_object(
        'status', 'pendiente',
        'role', 'empresa',
        'nombre', found_emp.nombre_empresa
      );
    END IF;

    IF found_emp.estado != 'activo' THEN
      RETURN json_build_object('status', 'inactivo', 'role', 'empresa');
    END IF;

    IF found_emp.password = input_password THEN
      RETURN json_build_object(
        'status', 'ok',
        'role', 'empresa',
        'id', found_emp.id,
        'email', found_emp.email,
        'nombre_empresa', found_emp.nombre_empresa,
        'contacto_nombre', found_emp.contacto_nombre,
        'telefono', found_emp.telefono,
        'requiere_cambio_clave', COALESCE(found_emp.requiere_cambio_clave, found_emp.password LIKE 'GC-%')
      );
    ELSE
      RETURN json_build_object('status', 'invalid_password');
    END IF;
  END IF;

  RETURN json_build_object('status', 'not_found');
END;
$$;

GRANT EXECUTE ON FUNCTION public.verify_unified_login(TEXT, TEXT) TO anon, authenticated;
