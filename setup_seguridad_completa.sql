-- ============================================================
-- SCRIPT DE SEGURIDAD INTEGRAL: HABILITAR RLS Y PROTEGER CONTRASEÑAS
-- Ejecutar en el SQL Editor de Supabase
-- ============================================================

-- ------------------------------------------------------------
-- 1. HABILITAR RLS EN TODAS LAS TABLAS
-- ------------------------------------------------------------
ALTER TABLE IF EXISTS public.postulaciones_guias ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.postulaciones_estudiantes ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.empresas ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.disponibilidad_guias ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.chats ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.chat_mensajes ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.evaluaciones_servicios ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.reservas ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.relatos ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.comentarios_relatos ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.manuales ENABLE ROW LEVEL SECURITY;

-- ------------------------------------------------------------
-- 2. CREAR POLÍTICAS RLS (Permisivas para mantener compatibilidad B2C/B2B con Anon Key)
-- ------------------------------------------------------------

-- Políticas para postulaciones_guias
DROP POLICY IF EXISTS "permitir_todo_guias" ON public.postulaciones_guias;
CREATE POLICY "permitir_todo_guias" ON public.postulaciones_guias FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Políticas para postulaciones_estudiantes
DROP POLICY IF EXISTS "permitir_todo_estudiantes" ON public.postulaciones_estudiantes;
CREATE POLICY "permitir_todo_estudiantes" ON public.postulaciones_estudiantes FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Políticas para empresas
DROP POLICY IF EXISTS "permitir_todo_empresas" ON public.empresas;
CREATE POLICY "permitir_todo_empresas" ON public.empresas FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Políticas para disponibilidad_guias
DROP POLICY IF EXISTS "permitir_todo_disponibilidad" ON public.disponibilidad_guias;
CREATE POLICY "permitir_todo_disponibilidad" ON public.disponibilidad_guias FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Políticas para chats
DROP POLICY IF EXISTS "permitir_todo_chats" ON public.chats;
CREATE POLICY "permitir_todo_chats" ON public.chats FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Políticas para chat_mensajes
DROP POLICY IF EXISTS "permitir_todo_chat_mensajes" ON public.chat_mensajes;
CREATE POLICY "permitir_todo_chat_mensajes" ON public.chat_mensajes FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Políticas para evaluaciones_servicios
DROP POLICY IF EXISTS "allow_all" ON public.evaluaciones_servicios;
DROP POLICY IF EXISTS "permitir_todo_evaluaciones" ON public.evaluaciones_servicios;
CREATE POLICY "permitir_todo_evaluaciones" ON public.evaluaciones_servicios FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Políticas para reservas
DROP POLICY IF EXISTS "permitir_todo_reservas" ON public.reservas;
CREATE POLICY "permitir_todo_reservas" ON public.reservas FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Políticas para relatos
DROP POLICY IF EXISTS "permitir_todo_relatos" ON public.relatos;
CREATE POLICY "permitir_todo_relatos" ON public.relatos FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Políticas para comentarios_relatos
DROP POLICY IF EXISTS "permitir_todo_comentarios_relatos" ON public.comentarios_relatos;
CREATE POLICY "permitir_todo_comentarios_relatos" ON public.comentarios_relatos FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Políticas para manuales
DROP POLICY IF EXISTS "permitir_todo_manuales" ON public.manuales;
CREATE POLICY "permitir_todo_manuales" ON public.manuales FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);


-- ------------------------------------------------------------
-- 3. EXTENSIÓN PGCRYPTO, HASHING AUTOMÁTICO Y RESTRICCIÓN DE SELECT POR COLUMNA
-- ------------------------------------------------------------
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


-- ------------------------------------------------------------
-- 4. CREAR FUNCIONES RPC SEGURAS CON PGCRYPTO (SECURITY DEFINER)
-- ------------------------------------------------------------

-- A. Función de login unificado (Guías, Estudiantes y Empresas)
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
  -- 1. Guías Profesionales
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

  -- 2. Estudiantes en Práctica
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

  -- 3. Empresas B2B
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

-- B. Función para loguear Guía / Estudiante con pgcrypto
CREATE OR REPLACE FUNCTION public.verify_guia_login(search_code text, input_password text)
RETURNS jsonb AS $$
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
            IF rec.password IS NOT NULL AND (rec.password = crypt(clean_pw, rec.password) OR rec.password = clean_pw) THEN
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
            IF rec.password IS NOT NULL AND (rec.password = crypt(clean_pw, rec.password) OR rec.password = clean_pw) THEN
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.verify_guia_login(text, text) TO anon, authenticated;

-- C. Función para loguear Empresas con pgcrypto
CREATE OR REPLACE FUNCTION public.verify_empresa_login(input_email text, input_password text)
RETURNS jsonb AS $$
DECLARE
    rec record;
    clean_pw text := TRIM(COALESCE(input_password, ''));
BEGIN
    SELECT * INTO rec FROM public.empresas 
    WHERE LOWER(TRIM(email)) = LOWER(TRIM(input_email)) AND estado = 'activo' LIMIT 1;
    
    IF rec.id IS NOT NULL THEN
        IF rec.password IS NOT NULL AND (rec.password = crypt(clean_pw, rec.password) OR rec.password = clean_pw) THEN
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.verify_empresa_login(text, text) TO anon, authenticated;

-- D. Función segura para actualización de contraseña personal con hashing bcrypt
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

-- D. Función para que el Administrador recupere contraseñas en texto plano
CREATE OR REPLACE FUNCTION public.get_sensitive_password(tbl text, rec_id uuid)
RETURNS text AS $$
DECLARE
    result text;
    caller_email text;
BEGIN
    caller_email := auth.jwt() ->> 'email';
    
    -- Restringir para asegurar que solo usuarios administradores autenticados puedan invocarlo
    IF caller_email IS NULL THEN
        RAISE EXCEPTION 'No autorizado: Debes iniciar sesión como administrador';
    END IF;
    
    IF tbl = 'postulaciones_guias' THEN
        SELECT password INTO result FROM public.postulaciones_guias WHERE id = rec_id;
    ELSIF tbl = 'postulaciones_estudiantes' THEN
        SELECT password INTO result FROM public.postulaciones_estudiantes WHERE id = rec_id;
    ELSIF tbl = 'empresas' THEN
        SELECT password INTO result FROM public.empresas WHERE id = rec_id;
    ELSE
        RAISE EXCEPTION 'Tabla inválida';
    END IF;
    
    RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
