-- =================================================================================
-- PASO 8: MIGRACIÓN E INTEGRACIÓN DE USUARIOS EXISTENTES (LEGACY V2)
-- Script SQL para Supabase (PostgreSQL).
-- 100% IDEMPOTENTE: No borra datos, añade columnas y asegura compatibilidad total.
-- =================================================================================

-- 1. GUÍAS PROFESIONALES (postulaciones_guias)
-- Añade campos necesarios para transferencias de honorarios y marketplace.
ALTER TABLE public.postulaciones_guias
  ADD COLUMN IF NOT EXISTS rut TEXT,
  ADD COLUMN IF NOT EXISTS datos_bancarios JSONB,
  ADD COLUMN IF NOT EXISTS nivel TEXT DEFAULT 'full',
  ADD COLUMN IF NOT EXISTS migrado_v2 BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS migrado_at TIMESTAMPTZ;

-- 2. EMPRESAS Y AGENCIAS B2B (empresas)
-- Añade campos tributarios SII y aceptación del cobro semanal consolidado.
ALTER TABLE public.empresas
  ADD COLUMN IF NOT EXISTS rut_empresa TEXT,
  ADD COLUMN IF NOT EXISTS razon_social TEXT,
  ADD COLUMN IF NOT EXISTS giro_comercial TEXT,
  ADD COLUMN IF NOT EXISTS direccion_tributaria TEXT,
  ADD COLUMN IF NOT EXISTS email_facturacion TEXT,
  ADD COLUMN IF NOT EXISTS acuerdo_semanal_aceptado_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS migrado_v2 BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS migrado_at TIMESTAMPTZ;

-- 3. ESTUDIANTES Y RED JUNIOR (postulaciones_estudiantes)
ALTER TABLE public.postulaciones_estudiantes
  ADD COLUMN IF NOT EXISTS rut TEXT,
  ADD COLUMN IF NOT EXISTS carrera TEXT,
  ADD COLUMN IF NOT EXISTS seguro_escolar_vigente BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS migrado_v2 BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS migrado_at TIMESTAMPTZ;

-- 4. FUNCIÓN AUXILIAR EN PL/PGSQL: Limpieza y validación de RUT Módulo 11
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
    -- Devuelve el RUT formateado XX.XXX.XXX-X
    RETURN TO_CHAR(cuerpo::BIGINT, 'FM99G999G999') || '-' || dv;
  ELSE
    RETURN NULL;
  END IF;
END;
$$;

-- 5. NORMALIZACIÓN AUTOMÁTICA DE REGISTROS YA EXISTENTES
-- Si un guía ya tenía datos bancarios o RUT en observaciones, se marca como migrado.
UPDATE public.postulaciones_guias
SET migrado_v2 = true,
    migrado_at = NOW()
WHERE rut IS NOT NULL AND datos_bancarios IS NOT NULL;

UPDATE public.empresas
SET migrado_v2 = true,
    migrado_at = NOW()
WHERE rut_empresa IS NOT NULL AND razon_social IS NOT NULL;

-- 6. POLÍTICAS RLS PARA PERMITIR QUE GUÍAS Y EMPRESAS GUARDEN SU MIGRACIÓN
DROP POLICY IF EXISTS "Permitir actualizar migracion de guia" ON public.postulaciones_guias;
CREATE POLICY "Permitir actualizar migracion de guia"
ON public.postulaciones_guias FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS "Permitir actualizar migracion de empresa" ON public.empresas;
CREATE POLICY "Permitir actualizar migracion de empresa"
ON public.empresas FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (true);

-- 7. VISTA PARA MONITOREO DE MIGRACIÓN EN EL PANEL ADMIN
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
