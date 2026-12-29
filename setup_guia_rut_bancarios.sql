-- ============================================================================
-- Migración: RUT personal y Datos Bancarios para Guías y Estudiantes
-- Ejecutar en Supabase SQL Editor
-- ============================================================================

ALTER TABLE public.postulaciones_guias
  ADD COLUMN IF NOT EXISTS rut text,
  ADD COLUMN IF NOT EXISTS banco text,
  ADD COLUMN IF NOT EXISTS tipo_cuenta text,
  ADD COLUMN IF NOT EXISTS numero_cuenta text,
  ADD COLUMN IF NOT EXISTS titular_rut text,
  ADD COLUMN IF NOT EXISTS titular_nombre text,
  ADD COLUMN IF NOT EXISTS email_pagos text;

ALTER TABLE public.postulaciones_estudiantes
  ADD COLUMN IF NOT EXISTS rut text,
  ADD COLUMN IF NOT EXISTS banco text,
  ADD COLUMN IF NOT EXISTS tipo_cuenta text,
  ADD COLUMN IF NOT EXISTS numero_cuenta text,
  ADD COLUMN IF NOT EXISTS titular_rut text,
  ADD COLUMN IF NOT EXISTS titular_nombre text,
  ADD COLUMN IF NOT EXISTS email_pagos text;
