-- =================================================================================
-- GUÍA A LA CARTA CHILE — SCRIPT MAESTRO DE PRODUCCIÓN CONSOLIDADO (V2)
-- =================================================================================
-- Consolida y repara esquemas, columnas, permisos RLS/SELECT y funciones RPC
-- de los Pasos 1 al 9 + módulos recientes (Tienda Detalle, Feed Social, Apoyo Guía).
-- 100% IDEMPOTENTE: Seguro para ejecutar sobre base de datos con datos reales.
-- Ejecutar en Supabase > SQL Editor antes del despliegue final.
-- =================================================================================

-- ---------------------------------------------------------------------------------
-- 1. COLUMNAS EXTENDIDAS EN TABLAS PRINCIPALES EXISTENTES
-- ---------------------------------------------------------------------------------

-- 1A. Guías Profesionales (postulaciones_guias)
ALTER TABLE public.postulaciones_guias
  ADD COLUMN IF NOT EXISTS requiere_cambio_clave BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS terminos_aceptados_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS tipos_guia TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS tipos_guia_otros TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS titular_profesional TEXT,
  ADD COLUMN IF NOT EXISTS portada_url TEXT,
  ADD COLUMN IF NOT EXISTS galeria_fotos JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS equipamiento JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS modalidades JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS audio_presentacion_url TEXT,
  ADD COLUMN IF NOT EXISTS fecha_vencimiento_sernatur DATE,
  ADD COLUMN IF NOT EXISTS fecha_vencimiento_wfr DATE,
  ADD COLUMN IF NOT EXISTS cambios_pendientes JSONB DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS estado_edicion TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS observacion_admin TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS rut TEXT,
  ADD COLUMN IF NOT EXISTS datos_bancarios JSONB,
  ADD COLUMN IF NOT EXISTS nivel TEXT DEFAULT 'full',
  ADD COLUMN IF NOT EXISTS migrado_v2 BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS migrado_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_postulaciones_guias_tipos
  ON public.postulaciones_guias USING GIN (tipos_guia);

-- 1B. Estudiantes en Práctica / Red Junior (postulaciones_estudiantes)
ALTER TABLE public.postulaciones_estudiantes
  ADD COLUMN IF NOT EXISTS requiere_cambio_clave BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS localidades TEXT,
  ADD COLUMN IF NOT EXISTS terminos_aceptados_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS titular_profesional TEXT,
  ADD COLUMN IF NOT EXISTS portada_url TEXT,
  ADD COLUMN IF NOT EXISTS ciudad_trabajo TEXT,
  ADD COLUMN IF NOT EXISTS tipos_guia JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS galeria_fotos JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS equipamiento JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS modalidades JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS cambios_pendientes JSONB DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS estado_edicion TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS observacion_admin TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS rut TEXT,
  ADD COLUMN IF NOT EXISTS carrera TEXT,
  ADD COLUMN IF NOT EXISTS seguro_escolar_vigente BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS migrado_v2 BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS migrado_at TIMESTAMPTZ;

-- 1C. Empresas y Operadores B2B (empresas — corrige nombre antiguo empresas_clientes)
ALTER TABLE public.empresas
  ADD COLUMN IF NOT EXISTS requiere_cambio_clave BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS rut_empresa TEXT,
  ADD COLUMN IF NOT EXISTS razon_social TEXT,
  ADD COLUMN IF NOT EXISTS giro_comercial TEXT,
  ADD COLUMN IF NOT EXISTS giro_empresa TEXT,
  ADD COLUMN IF NOT EXISTS direccion_tributaria TEXT,
  ADD COLUMN IF NOT EXISTS direccion_facturacion TEXT,
  ADD COLUMN IF NOT EXISTS email_facturacion TEXT,
  ADD COLUMN IF NOT EXISTS telefono_operaciones TEXT,
  ADD COLUMN IF NOT EXISTS contacto_operaciones TEXT,
  ADD COLUMN IF NOT EXISTS tipo_operador TEXT,
  ADD COLUMN IF NOT EXISTS region TEXT,
  ADD COLUMN IF NOT EXISTS ciudad TEXT,
  ADD COLUMN IF NOT EXISTS sitio_web TEXT,
  ADD COLUMN IF NOT EXISTS descripcion TEXT,
  ADD COLUMN IF NOT EXISTS terminos_aceptados_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS acuerdo_semanal_aceptado_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS logo_url TEXT,
  ADD COLUMN IF NOT EXISTS portada_url TEXT,
  ADD COLUMN IF NOT EXISTS especialidades JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS guias_favoritos JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS plantillas_tours JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS cambios_pendientes JSONB DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS estado_edicion TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS observacion_admin TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS migrado_v2 BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS migrado_at TIMESTAMPTZ;

-- 1D. Disponibilidad y Órdenes Operativas (disponibilidad_guias — corrige nombre antiguo disponibilidad)
ALTER TABLE public.disponibilidad_guias
  ADD COLUMN IF NOT EXISTS nombre_servicio TEXT,
  ADD COLUMN IF NOT EXISTS nota_interna_admin TEXT,
  ADD COLUMN IF NOT EXISTS admin_notificado BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS estado_servicio TEXT DEFAULT 'pendiente',
  ADD COLUMN IF NOT EXISTS hora_citacion TEXT,
  ADD COLUMN IF NOT EXISTS punto_encuentro TEXT,
  ADD COLUMN IF NOT EXISTS cantidad_pax INTEGER DEFAULT 1,
  ADD COLUMN IF NOT EXISTS idioma_operacion TEXT DEFAULT 'Español',
  ADD COLUMN IF NOT EXISTS datos_transporte TEXT,
  ADD COLUMN IF NOT EXISTS observaciones_operativas TEXT,
  ADD COLUMN IF NOT EXISTS tarifa_servicio INTEGER DEFAULT 75000,
  ADD COLUMN IF NOT EXISTS estado_pago_empresa TEXT DEFAULT 'pendiente_pago',
  ADD COLUMN IF NOT EXISTS pago_b2b_id TEXT,
  ADD COLUMN IF NOT EXISTS confirmado_24h_guia BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS confirmado_24h_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS checkin_terreno_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS solicitud_cancelacion JSONB DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS boleta_sii_url TEXT,
  ADD COLUMN IF NOT EXISTS numero_boleta_sii TEXT,
  ADD COLUMN IF NOT EXISTS reporte_cierre_guia TEXT,
  ADD COLUMN IF NOT EXISTS estado_pago_guia TEXT DEFAULT 'pendiente_boleta';

-- ---------------------------------------------------------------------------------
-- 2. POLÍTICAS RLS DE ACCESO Y EDICIÓN EN TABLAS BASE
-- ---------------------------------------------------------------------------------
ALTER TABLE IF EXISTS public.postulaciones_guias ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.postulaciones_estudiantes ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.empresas ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.disponibilidad_guias ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "permitir_todo_guias" ON public.postulaciones_guias;
CREATE POLICY "permitir_todo_guias" ON public.postulaciones_guias FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "permitir_todo_estudiantes" ON public.postulaciones_estudiantes;
CREATE POLICY "permitir_todo_estudiantes" ON public.postulaciones_estudiantes FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "permitir_todo_empresas" ON public.empresas;
CREATE POLICY "permitir_todo_empresas" ON public.empresas FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "permitir_todo_disponibilidad" ON public.disponibilidad_guias;
CREATE POLICY "permitir_todo_disponibilidad" ON public.disponibilidad_guias FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- ---------------------------------------------------------------------------------
-- 3. EXTENSIÓN PGCRYPTO, HASHING AUTOMÁTICO Y PERMISOS GRANT SELECT POR COLUMNA
-- ---------------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Eliminar función antigua insegura que exponía contraseñas en texto plano
DROP FUNCTION IF EXISTS public.request_guia_password_recovery(text);

-- Trigger para hashear automáticamente contraseñas en texto plano con bcrypt (pgcrypto)
CREATE OR REPLACE FUNCTION public.tg_hash_plaintext_password()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF NEW.password IS NOT NULL
     AND NEW.password <> ''
     AND NEW.password NOT LIKE '$2a$%'
     AND NEW.password NOT LIKE '$2b$%' THEN
    IF UPPER(TRIM(NEW.password)) LIKE 'GC-%' THEN
      NEW.requiere_cambio_clave := true;
    END IF;
    NEW.password := crypt(TRIM(NEW.password), gen_salt('bf'));
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_hash_password_guias ON public.postulaciones_guias;
CREATE TRIGGER trg_hash_password_guias
  BEFORE INSERT OR UPDATE OF password ON public.postulaciones_guias
  FOR EACH ROW
  EXECUTE FUNCTION public.tg_hash_plaintext_password();

DROP TRIGGER IF EXISTS trg_hash_password_estudiantes ON public.postulaciones_estudiantes;
CREATE TRIGGER trg_hash_password_estudiantes
  BEFORE INSERT OR UPDATE OF password ON public.postulaciones_estudiantes
  FOR EACH ROW
  EXECUTE FUNCTION public.tg_hash_plaintext_password();

DROP TRIGGER IF EXISTS trg_hash_password_empresas ON public.empresas;
CREATE TRIGGER trg_hash_password_empresas
  BEFORE INSERT OR UPDATE OF password ON public.empresas
  FOR EACH ROW
  EXECUTE FUNCTION public.tg_hash_plaintext_password();

-- Migración idempotente de contraseñas existentes en texto plano a hashes bcrypt
UPDATE public.postulaciones_guias
SET
  requiere_cambio_clave = CASE
    WHEN UPPER(TRIM(password)) LIKE 'GC-%' THEN true
    ELSE COALESCE(requiere_cambio_clave, false)
  END,
  password = crypt(TRIM(password), gen_salt('bf'))
WHERE password IS NOT NULL
  AND password <> ''
  AND password NOT LIKE '$2a$%'
  AND password NOT LIKE '$2b$%';

UPDATE public.postulaciones_estudiantes
SET
  requiere_cambio_clave = CASE
    WHEN UPPER(TRIM(password)) LIKE 'GC-%' THEN true
    ELSE COALESCE(requiere_cambio_clave, false)
  END,
  password = crypt(TRIM(password), gen_salt('bf'))
WHERE password IS NOT NULL
  AND password <> ''
  AND password NOT LIKE '$2a$%'
  AND password NOT LIKE '$2b$%';

UPDATE public.empresas
SET
  requiere_cambio_clave = CASE
    WHEN UPPER(TRIM(password)) LIKE 'GC-%' THEN true
    ELSE COALESCE(requiere_cambio_clave, false)
  END,
  password = crypt(TRIM(password), gen_salt('bf'))
WHERE password IS NOT NULL
  AND password <> ''
  AND password NOT LIKE '$2a$%'
  AND password NOT LIKE '$2b$%';

-- Revocar SELECT para anon sobre todas las columnas sensibles (PII, documentos, firmas y cuentas bancarias)
-- manteniendo acceso para authenticated (Admin) excepto en password
DO $$
DECLARE
  tbl TEXT;
  anon_col_list TEXT;
  auth_col_list TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['postulaciones_guias', 'postulaciones_estudiantes', 'empresas'] LOOP
    SELECT string_agg(quote_ident(column_name), ', ' ORDER BY ordinal_position)
    INTO anon_col_list
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = tbl
      AND column_name NOT IN (
        'password', 'rut', 'datos_bancarios', 'banco', 'tipo_cuenta', 'numero_cuenta',
        'titular_rut', 'email_pagos', 'url_carnet', 'url_carnet_reverso',
        'url_licencia_conducir', 'url_licencia_conducir_reverso', 'url_cv',
        'contrato_firma_data_url', 'contrato_pdf_url', 'contrato_firmado_rut',
        'telefono', 'whatsapp', 'pin_acceso'
      );

    SELECT string_agg(quote_ident(column_name), ', ' ORDER BY ordinal_position)
    INTO auth_col_list
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = tbl
      AND column_name <> 'password';

    EXECUTE format('REVOKE SELECT ON public.%I FROM anon, authenticated', tbl);

    IF anon_col_list IS NOT NULL THEN
      EXECUTE format('GRANT SELECT (%s) ON public.%I TO anon', anon_col_list, tbl);
    END IF;

    IF auth_col_list IS NOT NULL THEN
      EXECUTE format('GRANT SELECT (%s) ON public.%I TO authenticated', auth_col_list, tbl);
    END IF;
  END LOOP;
END $$;

-- ---------------------------------------------------------------------------------
-- 4. FUNCIONES RPC DE LOGIN UNIFICADO Y CAMBIO DE CONTRASEÑA CON PGCRYPTO
-- ---------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.verify_unified_login(input_identifier TEXT, input_password TEXT)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  clean_id TEXT := LOWER(TRIM(input_identifier));
  upper_id TEXT := UPPER(TRIM(input_identifier));
  clean_pw TEXT := TRIM(COALESCE(input_password, ''));
  found_guia RECORD;
  found_est RECORD;
  found_emp RECORD;
BEGIN
  -- A. Guías Profesionales (por email o código PRO:/PRO-)
  SELECT * INTO found_guia
  FROM public.postulaciones_guias
  WHERE LOWER(TRIM(email)) = clean_id
     OR UPPER(TRIM(codigo)) = upper_id
     OR ('PRO:' || UPPER(SUBSTRING(id::text, 1, 5))) = upper_id
     OR ('PRO-' || UPPER(SUBSTRING(id::text, 1, 5))) = upper_id
  LIMIT 1;

  IF FOUND THEN
    IF COALESCE(found_guia.estado, 'borrador') IN ('rechazado', 'inactivo') THEN
      RETURN json_build_object('status', 'inactivo', 'role', 'guia');
    END IF;

    IF found_guia.password IS NOT NULL
       AND (found_guia.password = crypt(clean_pw, found_guia.password) OR TRIM(found_guia.password) = clean_pw) THEN
      RETURN json_build_object(
        'status', 'ok',
        'role', 'guia',
        'tipo_guia', 'guia',
        'estado', COALESCE(found_guia.estado, 'borrador'),
        'id', found_guia.id,
        'email', found_guia.email,
        'nombres', found_guia.nombres,
        'apellidos', found_guia.apellidos,
        'nombre_completo', TRIM(COALESCE(found_guia.nombres, '') || ' ' || COALESCE(found_guia.apellidos, '')),
        'codigo', 'PRO:' || UPPER(SUBSTRING(found_guia.id::text, 1, 5)),
        'codigo_publico', COALESCE(found_guia.codigo, 'PRO-' || UPPER(SUBSTRING(found_guia.id::text, 1, 5))),
        'nivel', COALESCE(found_guia.nivel, 'full'),
        'url_foto', found_guia.url_foto,
        'requiere_cambio_clave', COALESCE(found_guia.requiere_cambio_clave, UPPER(clean_pw) LIKE 'GC-%' OR found_guia.password LIKE 'GC-%')
      );
    ELSE
      RETURN json_build_object('status', 'invalid_password');
    END IF;
  END IF;

  -- B. Estudiantes en Práctica (por email o código EST:/EST-)
  SELECT * INTO found_est
  FROM public.postulaciones_estudiantes
  WHERE LOWER(TRIM(email)) = clean_id
     OR UPPER(TRIM(codigo)) = upper_id
     OR ('EST:' || UPPER(SUBSTRING(id::text, 1, 5))) = upper_id
     OR ('EST-' || UPPER(SUBSTRING(id::text, 1, 5))) = upper_id
  LIMIT 1;

  IF FOUND THEN
    IF COALESCE(found_est.estado, 'borrador') IN ('rechazado', 'inactivo') THEN
      RETURN json_build_object('status', 'inactivo', 'role', 'estudiante');
    END IF;

    IF found_est.password IS NOT NULL
       AND (found_est.password = crypt(clean_pw, found_est.password) OR TRIM(found_est.password) = clean_pw) THEN
      RETURN json_build_object(
        'status', 'ok',
        'role', 'estudiante',
        'tipo_guia', 'estudiante',
        'estado', COALESCE(found_est.estado, 'borrador'),
        'id', found_est.id,
        'email', found_est.email,
        'nombres', found_est.nombres,
        'apellidos', found_est.apellidos,
        'nombre_completo', TRIM(COALESCE(found_est.nombres, '') || ' ' || COALESCE(found_est.apellidos, '')),
        'codigo', 'EST:' || UPPER(SUBSTRING(found_est.id::text, 1, 5)),
        'codigo_publico', COALESCE(found_est.codigo, 'EST-' || UPPER(SUBSTRING(found_est.id::text, 1, 5))),
        'nivel', 'junior',
        'url_foto', found_est.url_foto,
        'requiere_cambio_clave', COALESCE(found_est.requiere_cambio_clave, UPPER(clean_pw) LIKE 'GC-%' OR found_est.password LIKE 'GC-%')
      );
    ELSE
      RETURN json_build_object('status', 'invalid_password');
    END IF;
  END IF;

  -- C. Empresas B2B (por email)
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

    IF COALESCE(found_emp.estado, '') != 'activo' THEN
      RETURN json_build_object('status', 'inactivo', 'role', 'empresa');
    END IF;

    IF found_emp.password IS NOT NULL
       AND (found_emp.password = crypt(clean_pw, found_emp.password) OR TRIM(found_emp.password) = clean_pw) THEN
      RETURN json_build_object(
        'status', 'ok',
        'role', 'empresa',
        'estado', found_emp.estado,
        'id', found_emp.id,
        'email', found_emp.email,
        'nombre_empresa', found_emp.nombre_empresa,
        'contacto_nombre', found_emp.contacto_nombre,
        'telefono', found_emp.telefono,
        'rut_empresa', found_emp.rut_empresa,
        'razon_social', found_emp.razon_social,
        'giro_comercial', found_emp.giro_comercial,
        'direccion_tributaria', found_emp.direccion_tributaria,
        'email_facturacion', found_emp.email_facturacion,
        'acuerdo_semanal_aceptado_at', found_emp.acuerdo_semanal_aceptado_at,
        'migrado_v2', found_emp.migrado_v2,
        'requiere_cambio_clave', COALESCE(found_emp.requiere_cambio_clave, UPPER(clean_pw) LIKE 'GC-%' OR found_emp.password LIKE 'GC-%')
      );
    ELSE
      RETURN json_build_object('status', 'invalid_password');
    END IF;
  END IF;

  RETURN json_build_object('status', 'not_found');
END;
$$;

GRANT EXECUTE ON FUNCTION public.verify_unified_login(TEXT, TEXT) TO anon, authenticated;

-- Función RPC de respaldo para login de Guía / Estudiante con pgcrypto
CREATE OR REPLACE FUNCTION public.verify_guia_login(search_code text, input_password text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  rec record;
  expected_code text;
  clean_search text := LOWER(TRIM(COALESCE(search_code, '')));
  upper_search text := UPPER(TRIM(COALESCE(search_code, '')));
  clean_pw text := TRIM(COALESCE(input_password, ''));
BEGIN
  -- Validar guías profesionales
  FOR rec IN SELECT * FROM public.postulaciones_guias WHERE estado = 'aprobado' LOOP
    expected_code := 'PRO:' || upper(substring(rec.id::text from 1 for 5));
    IF expected_code = upper_search
       OR UPPER(TRIM(COALESCE(rec.codigo, ''))) = upper_search
       OR LOWER(TRIM(COALESCE(rec.email, ''))) = clean_search THEN
      IF rec.password IS NOT NULL
         AND (rec.password = crypt(clean_pw, rec.password) OR rec.password = clean_pw) THEN
        RETURN jsonb_build_object(
          'success', true,
          'tipo', 'guia',
          'guia', to_jsonb(rec) - 'password'
        );
      ELSE
        RETURN jsonb_build_object('success', false, 'error', 'Contraseña incorrecta');
      END IF;
    END IF;
  END LOOP;

  -- Validar guías estudiantes
  FOR rec IN SELECT * FROM public.postulaciones_estudiantes WHERE estado = 'aprobado' LOOP
    expected_code := 'EST:' || upper(substring(rec.id::text from 1 for 5));
    IF expected_code = upper_search
       OR UPPER(TRIM(COALESCE(rec.codigo, ''))) = upper_search
       OR LOWER(TRIM(COALESCE(rec.email, ''))) = clean_search THEN
      IF rec.password IS NOT NULL
         AND (rec.password = crypt(clean_pw, rec.password) OR rec.password = clean_pw) THEN
        RETURN jsonb_build_object(
          'success', true,
          'tipo', 'estudiante',
          'guia', to_jsonb(rec) - 'password'
        );
      ELSE
        RETURN jsonb_build_object('success', false, 'error', 'Contraseña incorrecta');
      END IF;
    END IF;
  END LOOP;

  RETURN jsonb_build_object('success', false, 'error', 'Código de credencial no encontrado o perfil no aprobado');
END;
$$;

GRANT EXECUTE ON FUNCTION public.verify_guia_login(text, text) TO anon, authenticated;

-- Función RPC de respaldo para login de Empresas con pgcrypto
CREATE OR REPLACE FUNCTION public.verify_empresa_login(input_email text, input_password text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  rec record;
  clean_pw text := TRIM(COALESCE(input_password, ''));
BEGIN
  SELECT * INTO rec FROM public.empresas
  WHERE LOWER(TRIM(email)) = LOWER(TRIM(input_email)) AND estado = 'activo'
  LIMIT 1;

  IF rec.id IS NOT NULL THEN
    IF rec.password IS NOT NULL
       AND (rec.password = crypt(clean_pw, rec.password) OR rec.password = clean_pw) THEN
      RETURN jsonb_build_object(
        'success', true,
        'empresa', to_jsonb(rec) - 'password'
      );
    ELSE
      RETURN jsonb_build_object('success', false, 'error', 'Contraseña incorrecta');
    END IF;
  END IF;

  RETURN jsonb_build_object('success', false, 'error', 'Correo no registrado o empresa inactiva');
END;
$$;

GRANT EXECUTE ON FUNCTION public.verify_empresa_login(text, text) TO anon, authenticated;

-- Función RPC segura para actualización de contraseña personal con hashing bcrypt
CREATE OR REPLACE FUNCTION public.change_unified_password(
  p_role TEXT,
  p_id UUID,
  p_new_password TEXT
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  clean_pw TEXT := TRIM(COALESCE(p_new_password, ''));
BEGIN
  IF LENGTH(clean_pw) < 6 THEN
    RAISE EXCEPTION 'La nueva contraseña debe tener al menos 6 caracteres.';
  END IF;

  IF UPPER(clean_pw) LIKE 'GC-%' THEN
    RAISE EXCEPTION 'La nueva contraseña personal no puede comenzar con el prefijo temporal GC-.';
  END IF;

  IF p_role = 'guia' THEN
    UPDATE public.postulaciones_guias
    SET
      password = crypt(clean_pw, gen_salt('bf')),
      requiere_cambio_clave = false,
      terminos_aceptados_at = COALESCE(terminos_aceptados_at, NOW())
    WHERE id = p_id;
  ELSIF p_role = 'estudiante' THEN
    UPDATE public.postulaciones_estudiantes
    SET
      password = crypt(clean_pw, gen_salt('bf')),
      requiere_cambio_clave = false,
      terminos_aceptados_at = COALESCE(terminos_aceptados_at, NOW())
    WHERE id = p_id;
  ELSIF p_role = 'empresa' THEN
    UPDATE public.empresas
    SET
      password = crypt(clean_pw, gen_salt('bf')),
      requiere_cambio_clave = false,
      terminos_aceptados_at = COALESCE(terminos_aceptados_at, NOW())
    WHERE id = p_id;
  ELSE
    RAISE EXCEPTION 'Rol inválido para cambio de contraseña.';
  END IF;

  RETURN jsonb_build_object('success', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.change_unified_password(TEXT, UUID, TEXT) TO anon, authenticated;

-- ---------------------------------------------------------------------------------
-- 5. FUNCIÓN AUXILIAR RUT MÓDULO 11 Y VISTA DE MIGRACIÓN V2
-- ---------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.clean_and_verify_rut(raw_rut TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  clean TEXT := UPPER(REGEXP_REPLACE(raw_rut, '[^0-9kK]', '', 'g'));
  cuerpo TEXT;
  dv TEXT;
  suma INT := 0;
  multiplo INT := 2;
  i INT;
  dvr INT;
  dv_esperado TEXT;
BEGIN
  IF clean IS NULL OR LENGTH(clean) < 8 OR LENGTH(clean) > 9 THEN
    RETURN NULL;
  END IF;

  cuerpo := SUBSTRING(clean FROM 1 FOR LENGTH(clean) - 1);
  dv := SUBSTRING(clean FROM LENGTH(clean) FOR 1);

  FOR i IN REVERSE LENGTH(cuerpo)..1 LOOP
    suma := suma + (multiplo * SUBSTRING(cuerpo FROM i FOR 1)::INT);
    IF multiplo < 7 THEN
      multiplo := multiplo + 1;
    ELSE
      multiplo := 2;
    END IF;
  END LOOP;

  dvr := 11 - (suma % 11);
  IF dvr = 11 THEN
    dv_esperado := '0';
  ELSIF dvr = 10 THEN
    dv_esperado := 'K';
  ELSE
    dv_esperado := dvr::TEXT;
  END IF;

  IF dv = dv_esperado THEN
    RETURN TO_CHAR(cuerpo::BIGINT, 'FM99G999G999') || '-' || dv;
  ELSE
    RETURN NULL;
  END IF;
END;
$$;

CREATE OR REPLACE VIEW public.vista_auditoria_migracion AS
SELECT
  'guia' AS tipo_usuario,
  id::TEXT AS usuario_id,
  TRIM(COALESCE(nombres, '') || ' ' || COALESCE(apellidos, '')) AS nombre,
  email,
  rut,
  (datos_bancarios IS NOT NULL) AS tiene_banco,
  COALESCE(migrado_v2, false) AS esta_migrado,
  created_at
FROM public.postulaciones_guias
UNION ALL
SELECT
  'empresa' AS tipo_usuario,
  id::TEXT AS usuario_id,
  nombre_empresa AS nombre,
  email,
  rut_empresa AS rut,
  (razon_social IS NOT NULL) AS tiene_banco,
  COALESCE(migrado_v2, false) AS esta_migrado,
  created_at
FROM public.empresas;

-- ---------------------------------------------------------------------------------
-- 6. TIENDA DE SERVICIOS (public.servicios_tienda)
-- ---------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.servicios_tienda (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  autor_id UUID NOT NULL,
  autor_rol TEXT NOT NULL CHECK (autor_rol IN ('guia', 'estudiante', 'empresa')),
  autor_nombre_publico TEXT NOT NULL,
  autor_codigo TEXT,
  autor_foto TEXT,
  autor_nivel TEXT,
  titulo TEXT NOT NULL,
  subtitulo TEXT,
  categoria TEXT NOT NULL,
  region TEXT NOT NULL,
  destino_especifico TEXT,
  duracion TEXT NOT NULL,
  modalidad TEXT DEFAULT 'Full Day',
  dificultad TEXT DEFAULT 'Moderado',
  capacidad_max INT DEFAULT 12,
  cupo_maximo INT DEFAULT 12,
  idiomas JSONB DEFAULT '["Español"]'::jsonb,
  incluye TEXT,
  no_incluye TEXT,
  itinerario TEXT,
  descripcion TEXT NOT NULL,
  imagen_portada TEXT,
  foto_url TEXT,
  galeria JSONB DEFAULT '[]'::jsonb,
  galeria_fotos JSONB DEFAULT '[]'::jsonb,
  tarifa_liquida_guia INTEGER NOT NULL DEFAULT 0,
  tarifa_guia INTEGER NOT NULL DEFAULT 0,
  porcentaje_comision NUMERIC(5,2) NOT NULL DEFAULT 18.00,
  comision_porcentaje NUMERIC(5,2) NOT NULL DEFAULT 18.00,
  precio_publico INTEGER NOT NULL DEFAULT 0,
  operador_tipo TEXT DEFAULT 'mismo',
  operador_nombre TEXT,
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('borrador', 'pendiente', 'aprobado', 'correccion', 'pausado', 'rechazado')),
  observacion_admin TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.servicios_tienda
  ADD COLUMN IF NOT EXISTS foto_url TEXT,
  ADD COLUMN IF NOT EXISTS galeria_fotos JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS cupo_maximo INT DEFAULT 12,
  ADD COLUMN IF NOT EXISTS tarifa_guia INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS comision_porcentaje NUMERIC(5,2) DEFAULT 18.00,
  ADD COLUMN IF NOT EXISTS operador_tipo TEXT DEFAULT 'mismo',
  ADD COLUMN IF NOT EXISTS operador_nombre TEXT;

CREATE INDEX IF NOT EXISTS idx_servicios_tienda_estado ON public.servicios_tienda(estado);
CREATE INDEX IF NOT EXISTS idx_servicios_tienda_autor ON public.servicios_tienda(autor_id);
CREATE INDEX IF NOT EXISTS idx_servicios_tienda_region ON public.servicios_tienda(region);

ALTER TABLE public.servicios_tienda ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura publica servicios tienda" ON public.servicios_tienda;
CREATE POLICY "Lectura publica servicios tienda" ON public.servicios_tienda FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Escritura servicios tienda" ON public.servicios_tienda;
CREATE POLICY "Escritura servicios tienda" ON public.servicios_tienda FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Actualizacion servicios tienda" ON public.servicios_tienda;
CREATE POLICY "Actualizacion servicios tienda" ON public.servicios_tienda FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Eliminacion servicios tienda" ON public.servicios_tienda;
CREATE POLICY "Eliminacion servicios tienda" ON public.servicios_tienda FOR DELETE TO anon, authenticated USING (true);

-- ---------------------------------------------------------------------------------
-- 7. MARKETPLACE, COBRO SEMANAL Y WEBPAY PLUS
-- ---------------------------------------------------------------------------------

-- 7A. Solicitudes de Servicio (alineada con marketplaceService.js + Webpay)
CREATE TABLE IF NOT EXISTS public.solicitudes_servicio (
  id TEXT PRIMARY KEY,
  folio TEXT UNIQUE,
  created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  tipo_servicio TEXT NOT NULL DEFAULT 'guiado',
  servicio_id TEXT,
  servicio_titulo TEXT DEFAULT '',
  guia_id TEXT,
  guia_nombre_publico TEXT,
  guia_codigo TEXT,
  nivel_guia TEXT DEFAULT 'full',
  solicitante_tipo TEXT DEFAULT 'empresa_no_registrada',
  empresa_id TEXT,
  empresa_nombre TEXT,
  contacto_nombre TEXT DEFAULT '',
  email TEXT DEFAULT '',
  telefono TEXT,
  rut TEXT,
  region TEXT DEFAULT 'Metropolitana',
  fecha_inicio DATE DEFAULT CURRENT_DATE,
  fecha_fin DATE,
  fechas JSONB NOT NULL DEFAULT '[]'::jsonb,
  hora_citacion TEXT DEFAULT '08:30',
  punto_encuentro TEXT,
  pax INTEGER DEFAULT 10,
  idioma TEXT DEFAULT 'Español',
  briefing TEXT,
  modo_cobro TEXT NOT NULL DEFAULT 'anticipado',
  semana_cobro TEXT,
  precio JSONB NOT NULL DEFAULT '{}'::jsonb,
  total NUMERIC DEFAULT 0,
  estado TEXT NOT NULL DEFAULT 'solicitada',
  sla_vence_at TIMESTAMPTZ,
  sla_expira_at TIMESTAMPTZ,
  contraoferta JSONB,
  pago JSONB,
  solicitud_cancelacion JSONB,
  timeline JSONB NOT NULL DEFAULT '[]'::jsonb,
  datos JSONB
);

ALTER TABLE public.solicitudes_servicio
  ADD COLUMN IF NOT EXISTS datos JSONB,
  ADD COLUMN IF NOT EXISTS pago JSONB,
  ADD COLUMN IF NOT EXISTS solicitud_cancelacion JSONB,
  ADD COLUMN IF NOT EXISTS total NUMERIC DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sla_expira_at TIMESTAMPTZ;

ALTER TABLE public.solicitudes_servicio
  ALTER COLUMN folio DROP NOT NULL,
  ALTER COLUMN servicio_titulo SET DEFAULT '',
  ALTER COLUMN solicitante_tipo SET DEFAULT 'empresa_no_registrada',
  ALTER COLUMN contacto_nombre SET DEFAULT '',
  ALTER COLUMN email SET DEFAULT '',
  ALTER COLUMN region SET DEFAULT 'Metropolitana',
  ALTER COLUMN fecha_inicio SET DEFAULT CURRENT_DATE;

CREATE INDEX IF NOT EXISTS idx_solicitudes_empresa ON public.solicitudes_servicio(empresa_id);
CREATE INDEX IF NOT EXISTS idx_solicitudes_guia ON public.solicitudes_servicio(guia_id);
CREATE INDEX IF NOT EXISTS idx_solicitudes_estado ON public.solicitudes_servicio(estado);
CREATE INDEX IF NOT EXISTS idx_solicitudes_fecha_inicio ON public.solicitudes_servicio(fecha_inicio);

ALTER TABLE public.solicitudes_servicio ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir lectura publica solicitudes" ON public.solicitudes_servicio;
CREATE POLICY "Permitir lectura publica solicitudes" ON public.solicitudes_servicio FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Permitir insercion y actualizacion solicitudes" ON public.solicitudes_servicio;
CREATE POLICY "Permitir insercion y actualizacion solicitudes" ON public.solicitudes_servicio FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 7B. Estados de Cuenta B2B Semanales
CREATE TABLE IF NOT EXISTS public.estados_cuenta_b2b (
  id TEXT PRIMARY KEY,
  empresa_id TEXT NOT NULL,
  empresa_nombre TEXT NOT NULL,
  semana_id TEXT NOT NULL,
  semana_inicio DATE NOT NULL,
  semana_cierre DATE NOT NULL,
  vencimiento DATE NOT NULL,
  ultimo_dia_gracia DATE NOT NULL,
  total NUMERIC NOT NULL DEFAULT 0,
  estado TEXT NOT NULL DEFAULT 'abierto',
  pago_info JSONB,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_estados_cuenta_empresa ON public.estados_cuenta_b2b(empresa_id);
CREATE INDEX IF NOT EXISTS idx_estados_cuenta_estado ON public.estados_cuenta_b2b(estado);

ALTER TABLE public.estados_cuenta_b2b ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir gestion estados de cuenta b2b" ON public.estados_cuenta_b2b;
CREATE POLICY "Permitir gestion estados de cuenta b2b" ON public.estados_cuenta_b2b FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 7C. Transacciones Webpay Plus (compatible con inglés y español)
CREATE TABLE IF NOT EXISTS public.pagos_webpay (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  buy_order TEXT NOT NULL UNIQUE,
  session_id TEXT DEFAULT '',
  session_ref TEXT,
  token_ws TEXT UNIQUE,
  amount NUMERIC DEFAULT 0,
  monto NUMERIC,
  ref_tipo TEXT DEFAULT 'solicitud',
  ref_id TEXT DEFAULT '',
  status TEXT DEFAULT 'INITIALIZED',
  estado TEXT,
  authorization_code TEXT,
  codigo_autorizacion TEXT,
  codigo_respuesta INTEGER,
  payment_type_code TEXT,
  tipo_pago TEXT,
  shares_number INTEGER DEFAULT 0,
  cuotas INTEGER,
  card_number TEXT,
  tarjeta_ultimos4 TEXT,
  fecha_transaccion TIMESTAMPTZ,
  transbank_response JSONB,
  raw JSONB,
  created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  paid_at TIMESTAMPTZ
);

ALTER TABLE public.pagos_webpay
  ADD COLUMN IF NOT EXISTS session_ref TEXT,
  ADD COLUMN IF NOT EXISTS monto NUMERIC,
  ADD COLUMN IF NOT EXISTS estado TEXT,
  ADD COLUMN IF NOT EXISTS codigo_autorizacion TEXT,
  ADD COLUMN IF NOT EXISTS codigo_respuesta INTEGER,
  ADD COLUMN IF NOT EXISTS tarjeta_ultimos4 TEXT,
  ADD COLUMN IF NOT EXISTS tipo_pago TEXT,
  ADD COLUMN IF NOT EXISTS cuotas INTEGER,
  ADD COLUMN IF NOT EXISTS fecha_transaccion TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS raw JSONB;

ALTER TABLE public.pagos_webpay
  ALTER COLUMN session_id SET DEFAULT '',
  ALTER COLUMN session_id DROP NOT NULL,
  ALTER COLUMN amount SET DEFAULT 0,
  ALTER COLUMN amount DROP NOT NULL,
  ALTER COLUMN ref_tipo SET DEFAULT 'solicitud',
  ALTER COLUMN ref_tipo DROP NOT NULL,
  ALTER COLUMN ref_id SET DEFAULT '',
  ALTER COLUMN ref_id DROP NOT NULL;

CREATE INDEX IF NOT EXISTS idx_pagos_webpay_order ON public.pagos_webpay(buy_order);
CREATE INDEX IF NOT EXISTS idx_pagos_webpay_ref ON public.pagos_webpay(ref_tipo, ref_id);

ALTER TABLE public.pagos_webpay ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir gestion pagos webpay" ON public.pagos_webpay;
CREATE POLICY "Permitir gestion pagos webpay" ON public.pagos_webpay FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- ---------------------------------------------------------------------------------
-- 8. OPERACIONES B2B, BOLSA DE TURNOS SOS Y EVALUACIÓN INTERNA
-- ---------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pagos_b2b (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id TEXT NOT NULL,
  empresa_nombre TEXT NOT NULL,
  rut_empresa TEXT,
  reserva_ids JSONB DEFAULT '[]'::jsonb,
  concepto TEXT NOT NULL,
  monto_total INTEGER NOT NULL DEFAULT 0,
  metodo_pago TEXT NOT NULL DEFAULT 'Transferencia Bancaria',
  numero_operacion TEXT,
  comprobante_url TEXT,
  comprobante_nombre TEXT,
  notas_empresa TEXT,
  estado_pago TEXT NOT NULL DEFAULT 'comprobante_enviado',
  observacion_admin TEXT,
  factura_sii_numero TEXT,
  factura_sii_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  verified_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.turnos_abiertos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id TEXT NOT NULL,
  empresa_nombre TEXT NOT NULL,
  titulo_servicio TEXT NOT NULL,
  fecha_servicio DATE NOT NULL,
  hora_citacion TEXT DEFAULT '08:00',
  punto_encuentro TEXT,
  region TEXT NOT NULL DEFAULT 'Metropolitana',
  idioma_requerido TEXT NOT NULL DEFAULT 'Español',
  nivel_requerido TEXT NOT NULL DEFAULT 'Full',
  cantidad_pax INTEGER DEFAULT 10,
  tarifa_ofrecida INTEGER DEFAULT 75000,
  es_sos BOOLEAN DEFAULT FALSE,
  descripcion_operativa TEXT,
  postulantes JSONB DEFAULT '[]'::jsonb,
  estado TEXT NOT NULL DEFAULT 'abierto',
  guia_asignado_id TEXT,
  guia_asignado_nombre TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.evaluaciones_empresas_internas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  disponibilidad_id TEXT,
  guia_id TEXT NOT NULL,
  guia_nombre TEXT NOT NULL,
  empresa_id TEXT NOT NULL,
  empresa_nombre TEXT NOT NULL,
  nombre_servicio TEXT,
  fecha_servicio TEXT,
  nota_logistica INTEGER DEFAULT 5,
  nota_trato INTEGER DEFAULT 5,
  nota_informacion INTEGER DEFAULT 5,
  promedio NUMERIC(3,2) DEFAULT 5.00,
  comentario_privado TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.pagos_b2b ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Acceso pagos_b2b" ON public.pagos_b2b;
CREATE POLICY "Acceso pagos_b2b" ON public.pagos_b2b FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

ALTER TABLE public.turnos_abiertos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Acceso turnos_abiertos" ON public.turnos_abiertos;
CREATE POLICY "Acceso turnos_abiertos" ON public.turnos_abiertos FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

ALTER TABLE public.evaluaciones_empresas_internas ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Acceso evaluaciones_empresas_internas" ON public.evaluaciones_empresas_internas;
CREATE POLICY "Acceso evaluaciones_empresas_internas" ON public.evaluaciones_empresas_internas FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- ---------------------------------------------------------------------------------
-- 9. MÓDULOS POST-INFORME: FEED SOCIAL, APOYO LOGÍSTICO Y RESEÑAS VERIFICADAS
-- ---------------------------------------------------------------------------------

-- 9A. Bitácora en Terreno / Feed Social del Guía
CREATE TABLE IF NOT EXISTS public.publicaciones_guia (
  id TEXT PRIMARY KEY,
  guia_id TEXT NOT NULL,
  guia_nombre TEXT,
  guia_foto TEXT,
  tipo TEXT DEFAULT 'bitacora',
  titulo TEXT NOT NULL,
  contenido TEXT NOT NULL,
  fotos JSONB DEFAULT '[]'::jsonb,
  region TEXT DEFAULT 'Metropolitana',
  lugar TEXT,
  servicio_tienda_id TEXT,
  servicio_tienda_titulo TEXT,
  servicio_tienda_precio INTEGER,
  fecha_actividad TEXT,
  estado_operativo TEXT DEFAULT 'finalizado',
  cantidad_pax INTEGER,
  empresa_contratante TEXT,
  likes_count INTEGER DEFAULT 0,
  comentarios_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_publicaciones_guia_guia ON public.publicaciones_guia(guia_id);

CREATE TABLE IF NOT EXISTS public.publicaciones_comentarios (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL,
  autor_nombre TEXT NOT NULL,
  autor_tipo TEXT DEFAULT 'anonimo',
  autor_badge TEXT DEFAULT 'Viajero',
  autor_foto TEXT,
  comentario TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_publicaciones_comentarios_post ON public.publicaciones_comentarios(post_id);

ALTER TABLE public.publicaciones_guia ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Acceso publicaciones_guia" ON public.publicaciones_guia;
CREATE POLICY "Acceso publicaciones_guia" ON public.publicaciones_guia FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

ALTER TABLE public.publicaciones_comentarios ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Acceso publicaciones_comentarios" ON public.publicaciones_comentarios;
CREATE POLICY "Acceso publicaciones_comentarios" ON public.publicaciones_comentarios FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 9B. Central de Apoyo Logístico al Guía
CREATE TABLE IF NOT EXISTS public.solicitudes_apoyo_guia (
  id TEXT PRIMARY KEY,
  codigo_seguimiento TEXT NOT NULL,
  guia_id TEXT NOT NULL,
  guia_nombre TEXT,
  guia_codigo_pro TEXT,
  guia_telefono TEXT,
  guia_email TEXT,
  tipos_apoyo JSONB DEFAULT '[]'::jsonb,
  servicio_id TEXT,
  nombre_servicio TEXT NOT NULL,
  fecha_servicio TEXT,
  hora_requerida TEXT DEFAULT '08:30',
  region TEXT DEFAULT 'Metropolitana',
  lugar_detalle TEXT,
  cantidad_pax INTEGER DEFAULT 1,
  nivel_urgencia TEXT DEFAULT 'normal',
  presupuesto_estimado INTEGER,
  detalles TEXT,
  estado TEXT NOT NULL DEFAULT 'recibida',
  respuesta_operaciones TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_solicitudes_apoyo_guia ON public.solicitudes_apoyo_guia(guia_id);
CREATE INDEX IF NOT EXISTS idx_solicitudes_apoyo_estado ON public.solicitudes_apoyo_guia(estado);

ALTER TABLE public.solicitudes_apoyo_guia ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Acceso solicitudes_apoyo_guia" ON public.solicitudes_apoyo_guia;
CREATE POLICY "Acceso solicitudes_apoyo_guia" ON public.solicitudes_apoyo_guia FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 9C. Reseñas Verificadas y Evaluaciones de Guías
CREATE TABLE IF NOT EXISTS public.evaluaciones_guias (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  guia_id TEXT NOT NULL,
  empresa_id TEXT,
  autor_nombre TEXT,
  autor_cargo TEXT,
  autor_tipo TEXT,
  guia_nombre TEXT,
  guia_codigo TEXT,
  nombre_servicio TEXT,
  fecha_servicio TEXT,
  nota_puntualidad INTEGER,
  nota_conocimiento INTEGER,
  nota_presentacion INTEGER,
  nota_manejo_grupo INTEGER,
  promedio_general NUMERIC(3,2) DEFAULT 5.00,
  badges JSONB DEFAULT '[]'::jsonb,
  comentario TEXT,
  solicitud_id TEXT,
  verificado BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.evaluaciones_guias
  ADD COLUMN IF NOT EXISTS empresa_id TEXT,
  ADD COLUMN IF NOT EXISTS autor_nombre TEXT,
  ADD COLUMN IF NOT EXISTS autor_cargo TEXT,
  ADD COLUMN IF NOT EXISTS autor_tipo TEXT,
  ADD COLUMN IF NOT EXISTS guia_nombre TEXT,
  ADD COLUMN IF NOT EXISTS guia_codigo TEXT,
  ADD COLUMN IF NOT EXISTS nombre_servicio TEXT,
  ADD COLUMN IF NOT EXISTS fecha_servicio TEXT,
  ADD COLUMN IF NOT EXISTS nota_puntualidad INTEGER,
  ADD COLUMN IF NOT EXISTS nota_conocimiento INTEGER,
  ADD COLUMN IF NOT EXISTS nota_presentacion INTEGER,
  ADD COLUMN IF NOT EXISTS nota_manejo_grupo INTEGER,
  ADD COLUMN IF NOT EXISTS promedio_general NUMERIC(3,2) DEFAULT 5.00,
  ADD COLUMN IF NOT EXISTS badges JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS comentario TEXT,
  ADD COLUMN IF NOT EXISTS solicitud_id TEXT,
  ADD COLUMN IF NOT EXISTS verificado BOOLEAN DEFAULT TRUE;

ALTER TABLE public.evaluaciones_guias ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Acceso evaluaciones_guias" ON public.evaluaciones_guias;
CREATE POLICY "Acceso evaluaciones_guias" ON public.evaluaciones_guias FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- ---------------------------------------------------------------------------------
-- 10. REFRESCAR CACHÉ DE ESQUEMA POSTGREST
-- ---------------------------------------------------------------------------------
NOTIFY pgrst, 'reload schema';
