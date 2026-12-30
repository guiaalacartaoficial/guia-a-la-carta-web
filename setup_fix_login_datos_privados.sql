-- =================================================================================
-- SCRIPT OPCIONAL E IDEMPOTENTE: SINCRONIZAR DATOS PRIVADOS TRAS LOGIN UNIFICADO
-- =================================================================================
-- Mantiene intactas todas las restricciones de seguridad de lectura pública (anon).
-- Actualiza public.verify_unified_login(TEXT, TEXT) (SECURITY DEFINER) para que,
-- únicamente DESPUÉS de validar la contraseña con bcrypt, devuelva también los
-- campos privados del propio usuario autenticado (RUT, teléfono, datos bancarios,
-- documentos y PDF/firma de contrato).
-- Así, cuando un guía, estudiante o empresa inicia sesión desde otro dispositivo,
-- podrá ver y gestionar sus propios documentos sin abrir lectura pública en tablas.
-- =================================================================================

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
        'requiere_cambio_clave', COALESCE(found_guia.requiere_cambio_clave, UPPER(clean_pw) LIKE 'GC-%' OR found_guia.password LIKE 'GC-%'),
        -- Datos privados propios del guía autenticado
        'telefono', found_guia.telefono,
        'rut', found_guia.rut,
        'banco', found_guia.banco,
        'tipo_cuenta', found_guia.tipo_cuenta,
        'numero_cuenta', found_guia.numero_cuenta,
        'titular_rut', found_guia.titular_rut,
        'titular_nombre', found_guia.titular_nombre,
        'email_pagos', found_guia.email_pagos,
        'datos_bancarios', found_guia.datos_bancarios,
        'url_cv', found_guia.url_cv,
        'url_carnet', found_guia.url_carnet,
        'url_carnet_reverso', found_guia.url_carnet_reverso,
        'url_licencia_conducir', found_guia.url_licencia_conducir,
        'url_licencia_conducir_reverso', found_guia.url_licencia_conducir_reverso,
        'contrato_pdf_url', found_guia.contrato_pdf_url,
        'contrato_firma_data_url', found_guia.contrato_firma_data_url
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
        'requiere_cambio_clave', COALESCE(found_est.requiere_cambio_clave, UPPER(clean_pw) LIKE 'GC-%' OR found_est.password LIKE 'GC-%'),
        -- Datos privados propios del estudiante autenticado
        'telefono', found_est.telefono,
        'rut', found_est.rut,
        'banco', found_est.banco,
        'tipo_cuenta', found_est.tipo_cuenta,
        'numero_cuenta', found_est.numero_cuenta,
        'titular_rut', found_est.titular_rut,
        'titular_nombre', found_est.titular_nombre,
        'email_pagos', found_est.email_pagos,
        'url_cv', found_est.url_cv,
        'url_carnet', found_est.url_carnet,
        'url_carnet_reverso', found_est.url_carnet_reverso,
        'url_licencia_conducir', found_est.url_licencia_conducir,
        'url_licencia_conducir_reverso', found_est.url_licencia_conducir_reverso,
        'contrato_pdf_url', found_est.contrato_pdf_url,
        'contrato_firma_data_url', found_est.contrato_firma_data_url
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
        'requiere_cambio_clave', COALESCE(found_emp.requiere_cambio_clave, UPPER(clean_pw) LIKE 'GC-%' OR found_emp.password LIKE 'GC-%'),
        -- Datos privados propios de la empresa autenticada
        'contrato_pdf_url', found_emp.contrato_pdf_url,
        'contrato_firma_data_url', found_emp.contrato_firma_data_url
      );
    ELSE
      RETURN json_build_object('status', 'invalid_password');
    END IF;
  END IF;

  RETURN json_build_object('status', 'not_found');
END;
$$;

GRANT EXECUTE ON FUNCTION public.verify_unified_login(TEXT, TEXT) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
