-- Columnas para carga de Contrato Comercial B2B en PDF (Admin) y Firma Online (Empresa)
ALTER TABLE public.empresas
  ADD COLUMN IF NOT EXISTS contrato_pdf_url TEXT,
  ADD COLUMN IF NOT EXISTS contrato_pdf_nombre TEXT,
  ADD COLUMN IF NOT EXISTS contrato_pdf_subido_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS contrato_firmado_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS contrato_firmante_nombre TEXT,
  ADD COLUMN IF NOT EXISTS contrato_firmante_rut TEXT,
  ADD COLUMN IF NOT EXISTS contrato_firmante_cargo TEXT,
  ADD COLUMN IF NOT EXISTS contrato_firma_data_url TEXT;
