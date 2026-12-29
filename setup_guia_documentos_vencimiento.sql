-- ============================================================================
-- Migración: Carnet (Lado A y B), Licencia de Conducir (Lado A y B) y Vencimientos
-- Ejecutar en Supabase SQL Editor
-- ============================================================================

ALTER TABLE public.postulaciones_guias
  ADD COLUMN IF NOT EXISTS url_carnet text,
  ADD COLUMN IF NOT EXISTS url_carnet_reverso text,
  ADD COLUMN IF NOT EXISTS carnet_vencimiento date,
  ADD COLUMN IF NOT EXISTS url_licencia_conducir text,
  ADD COLUMN IF NOT EXISTS url_licencia_conducir_reverso text,
  ADD COLUMN IF NOT EXISTS licencia_conducir_vencimiento date,
  ADD COLUMN IF NOT EXISTS sernatur_vencimiento date,
  ADD COLUMN IF NOT EXISTS primeros_auxilios_vencimiento date;

ALTER TABLE public.postulaciones_estudiantes
  ADD COLUMN IF NOT EXISTS url_carnet text,
  ADD COLUMN IF NOT EXISTS url_carnet_reverso text,
  ADD COLUMN IF NOT EXISTS carnet_vencimiento date,
  ADD COLUMN IF NOT EXISTS url_licencia_conducir text,
  ADD COLUMN IF NOT EXISTS url_licencia_conducir_reverso text,
  ADD COLUMN IF NOT EXISTS licencia_conducir_vencimiento date,
  ADD COLUMN IF NOT EXISTS sernatur_vencimiento date,
  ADD COLUMN IF NOT EXISTS primeros_auxilios_vencimiento date;
