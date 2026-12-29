-- Columnas para Contrato de Mutuo Acuerdo en PDF (Admin) y Firma Online (Guías PRO y Estudiantes)
ALTER TABLE public.postulaciones_guias
  ADD COLUMN IF NOT EXISTS contrato_pdf_url TEXT,
  ADD COLUMN IF NOT EXISTS contrato_pdf_nombre TEXT,
  ADD COLUMN IF NOT EXISTS contrato_pdf_subido_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS contrato_firmado_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS contrato_firmante_nombre TEXT,
  ADD COLUMN IF NOT EXISTS contrato_firmante_rut TEXT,
  ADD COLUMN IF NOT EXISTS contrato_firmante_cargo TEXT,
  ADD COLUMN IF NOT EXISTS contrato_firma_data_url TEXT;

ALTER TABLE public.postulaciones_estudiantes
  ADD COLUMN IF NOT EXISTS contrato_pdf_url TEXT,
  ADD COLUMN IF NOT EXISTS contrato_pdf_nombre TEXT,
  ADD COLUMN IF NOT EXISTS contrato_pdf_subido_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS contrato_firmado_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS contrato_firmante_nombre TEXT,
  ADD COLUMN IF NOT EXISTS contrato_firmante_rut TEXT,
  ADD COLUMN IF NOT EXISTS contrato_firmante_cargo TEXT,
  ADD COLUMN IF NOT EXISTS contrato_firma_data_url TEXT;
