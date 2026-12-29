-- Tabla de operadores / usuarios internos por empresa B2B (acceso con cuenta única de empresa + identificación interna con PIN)
CREATE TABLE IF NOT EXISTS public.empresa_usuarios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL REFERENCES public.empresas(id) ON DELETE CASCADE,
  nombre_completo TEXT NOT NULL,
  cargo TEXT DEFAULT 'Operaciones',
  email_contacto TEXT,
  pin_acceso TEXT,
  activo BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.empresa_usuarios
  ADD COLUMN IF NOT EXISTS pin_acceso TEXT;

CREATE INDEX IF NOT EXISTS idx_empresa_usuarios_empresa_id
  ON public.empresa_usuarios(empresa_id);
