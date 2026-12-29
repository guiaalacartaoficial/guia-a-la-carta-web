-- ============================================================================
-- GUÍA A LA CARTA — SCRIPT CONSOLIDADO PARA SUPABASE SQL EDITOR
-- Incluye:
--   1) Mensajería Realtime V2, Adjuntos, Soporte y Radar Anti-Evasión
--   2) Contrato Comercial PDF por Empresa y Firma Electrónica Online
--   3) Operadores Internos por Empresa con PIN (empresa_usuarios)
--   4) Bucket de Storage "documentos" (para contratos PDF y adjuntos)
--   5) Contrato de Mutuo Acuerdo PDF + Firma Online (Guías y Estudiantes)
--   6) Carnet (Lado A/B), Licencia de Conducir (Lado A/B) y Vencimientos
--   7) RUT Personal y Datos Bancarios para Transferencias (Guías y Estudiantes)
-- Script 100% idempotente: puedes ejecutarlo completo en una sola vez.
-- ============================================================================

-- 1. SALAS DE CHAT (operaciones por reserva y canales directos de soporte)
CREATE TABLE IF NOT EXISTS public.chats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo_sala TEXT NOT NULL DEFAULT 'operacion',
  disponibilidad_id UUID NULL,
  empresa_id UUID NULL,
  empresa_nombre TEXT,
  guia_id UUID NULL,
  tipo_guia TEXT DEFAULT 'guia',
  guia_nombre TEXT,
  nombre_servicio TEXT,
  fecha_servicio DATE,
  ultimo_mensaje_at TIMESTAMPTZ DEFAULT NOW(),
  ultimo_mensaje_preview TEXT,
  activo BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.chats ADD COLUMN IF NOT EXISTS tipo_sala TEXT NOT NULL DEFAULT 'operacion';
ALTER TABLE public.chats ADD COLUMN IF NOT EXISTS ultimo_mensaje_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE public.chats ADD COLUMN IF NOT EXISTS ultimo_mensaje_preview TEXT;
ALTER TABLE public.chats ALTER COLUMN disponibilidad_id DROP NOT NULL;
ALTER TABLE public.chats ALTER COLUMN empresa_id DROP NOT NULL;
ALTER TABLE public.chats ALTER COLUMN guia_id DROP NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chats_tipo_sala_check'
  ) THEN
    ALTER TABLE public.chats
      ADD CONSTRAINT chats_tipo_sala_check
      CHECK (tipo_sala IN ('operacion', 'soporte_empresa', 'soporte_guia'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_chats_empresa_id ON public.chats(empresa_id);
CREATE INDEX IF NOT EXISTS idx_chats_guia_id ON public.chats(guia_id);
CREATE INDEX IF NOT EXISTS idx_chats_disponibilidad_id ON public.chats(disponibilidad_id);
CREATE INDEX IF NOT EXISTS idx_chats_ultimo_mensaje_at ON public.chats(ultimo_mensaje_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS uq_chats_operacion_empresa_guia
  ON public.chats(empresa_id, guia_id)
  WHERE tipo_sala = 'operacion' AND empresa_id IS NOT NULL AND guia_id IS NOT NULL AND disponibilidad_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_chats_operacion_disponibilidad
  ON public.chats(disponibilidad_id)
  WHERE tipo_sala = 'operacion' AND disponibilidad_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_chats_soporte_empresa
  ON public.chats(empresa_id)
  WHERE tipo_sala = 'soporte_empresa' AND empresa_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_chats_soporte_guia
  ON public.chats(guia_id)
  WHERE tipo_sala = 'soporte_guia' AND guia_id IS NOT NULL;

-- 2. MENSAJES DE CHAT
CREATE TABLE IF NOT EXISTS public.chat_mensajes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chat_id UUID NOT NULL REFERENCES public.chats(id) ON DELETE CASCADE,
  autor_tipo TEXT NOT NULL,
  autor_nombre TEXT NOT NULL,
  contenido TEXT NOT NULL,
  leido_empresa BOOLEAN DEFAULT FALSE,
  leido_guia BOOLEAN DEFAULT FALSE,
  leido_admin BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_mensajes_chat_id_created
  ON public.chat_mensajes(chat_id, created_at ASC);

-- 3. RADAR SILENCIOSO ANTI-EVASIÓN
CREATE TABLE IF NOT EXISTS public.chat_security_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chat_id UUID REFERENCES public.chats(id) ON DELETE SET NULL,
  autor_tipo TEXT NOT NULL,
  autor_nombre TEXT NOT NULL,
  titulo_chat TEXT,
  contenido TEXT NOT NULL,
  motivos JSONB NOT NULL DEFAULT '[]'::jsonb,
  resuelta BOOLEAN NOT NULL DEFAULT FALSE,
  resuelta_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_security_alerts_resuelta_created
  ON public.chat_security_alerts(resuelta, created_at DESC);

-- 4. REALTIME PARA CHATS Y ALERTAS
ALTER TABLE public.chats REPLICA IDENTITY FULL;
ALTER TABLE public.chat_mensajes REPLICA IDENTITY FULL;
ALTER TABLE public.chat_security_alerts REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'chats'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.chats;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'chat_mensajes'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_mensajes;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'chat_security_alerts'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_security_alerts;
    END IF;
  END IF;
END $$;

ALTER TABLE public.chats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_mensajes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_security_alerts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "permitir_todo_chats" ON public.chats;
CREATE POLICY "permitir_todo_chats"
  ON public.chats FOR ALL TO anon, authenticated
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "permitir_todo_chat_mensajes" ON public.chat_mensajes;
CREATE POLICY "permitir_todo_chat_mensajes"
  ON public.chat_mensajes FOR ALL TO anon, authenticated
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "permitir_todo_chat_security_alerts" ON public.chat_security_alerts;
CREATE POLICY "permitir_todo_chat_security_alerts"
  ON public.chat_security_alerts FOR ALL TO anon, authenticated
  USING (true) WITH CHECK (true);

GRANT ALL ON TABLE public.chats TO anon, authenticated;
GRANT ALL ON TABLE public.chat_mensajes TO anon, authenticated;
GRANT ALL ON TABLE public.chat_security_alerts TO anon, authenticated;

-- 5. CONTRATO DE MUTUO ACUERDO (PDF POR EMPRESA + FIRMA ONLINE)
ALTER TABLE public.empresas
  ADD COLUMN IF NOT EXISTS contrato_pdf_url TEXT,
  ADD COLUMN IF NOT EXISTS contrato_pdf_nombre TEXT,
  ADD COLUMN IF NOT EXISTS contrato_pdf_subido_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS contrato_firmado_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS contrato_firmante_nombre TEXT,
  ADD COLUMN IF NOT EXISTS contrato_firmante_rut TEXT,
  ADD COLUMN IF NOT EXISTS contrato_firmante_cargo TEXT,
  ADD COLUMN IF NOT EXISTS contrato_firma_data_url TEXT;

-- 6. OPERADORES INTERNOS POR EMPRESA CON PIN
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

ALTER TABLE public.empresa_usuarios ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "permitir_todo_empresa_usuarios" ON public.empresa_usuarios;
CREATE POLICY "permitir_todo_empresa_usuarios"
  ON public.empresa_usuarios FOR ALL TO anon, authenticated
  USING (true) WITH CHECK (true);

GRANT ALL ON TABLE public.empresa_usuarios TO anon, authenticated;

-- 7. STORAGE BUCKET "documentos" (para contratos PDF y adjuntos de chat)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'documentos',
  'documentos',
  true,
  10485760,
  ARRAY[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/plain'
  ]
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "chat_adjuntos_public_read" ON storage.objects;
CREATE POLICY "chat_adjuntos_public_read"
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'documentos');

DROP POLICY IF EXISTS "chat_adjuntos_upload" ON storage.objects;
CREATE POLICY "chat_adjuntos_upload"
  ON storage.objects FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id = 'documentos');

-- 8. CONTRATO DE MUTUO ACUERDO PDF + FIRMA ONLINE (GUÍAS Y ESTUDIANTES)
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

-- 9. CARNET (LADO A y B), LICENCIA DE CONDUCIR (LADO A y B) Y VENCIMIENTOS
ALTER TABLE public.postulaciones_guias
  ADD COLUMN IF NOT EXISTS url_carnet TEXT,
  ADD COLUMN IF NOT EXISTS url_carnet_reverso TEXT,
  ADD COLUMN IF NOT EXISTS carnet_vencimiento DATE,
  ADD COLUMN IF NOT EXISTS url_licencia_conducir TEXT,
  ADD COLUMN IF NOT EXISTS url_licencia_conducir_reverso TEXT,
  ADD COLUMN IF NOT EXISTS licencia_conducir_vencimiento DATE,
  ADD COLUMN IF NOT EXISTS sernatur_vencimiento DATE,
  ADD COLUMN IF NOT EXISTS primeros_auxilios_vencimiento DATE;

ALTER TABLE public.postulaciones_estudiantes
  ADD COLUMN IF NOT EXISTS url_carnet TEXT,
  ADD COLUMN IF NOT EXISTS url_carnet_reverso TEXT,
  ADD COLUMN IF NOT EXISTS carnet_vencimiento DATE,
  ADD COLUMN IF NOT EXISTS url_licencia_conducir TEXT,
  ADD COLUMN IF NOT EXISTS url_licencia_conducir_reverso TEXT,
  ADD COLUMN IF NOT EXISTS licencia_conducir_vencimiento DATE,
  ADD COLUMN IF NOT EXISTS sernatur_vencimiento DATE,
  ADD COLUMN IF NOT EXISTS primeros_auxilios_vencimiento DATE;

-- 10. RUT PERSONAL Y DATOS BANCARIOS PARA TRANSFERENCIAS (GUÍAS Y ESTUDIANTES)
ALTER TABLE public.postulaciones_guias
  ADD COLUMN IF NOT EXISTS rut TEXT,
  ADD COLUMN IF NOT EXISTS banco TEXT,
  ADD COLUMN IF NOT EXISTS tipo_cuenta TEXT,
  ADD COLUMN IF NOT EXISTS numero_cuenta TEXT,
  ADD COLUMN IF NOT EXISTS titular_rut TEXT,
  ADD COLUMN IF NOT EXISTS titular_nombre TEXT,
  ADD COLUMN IF NOT EXISTS email_pagos TEXT;

ALTER TABLE public.postulaciones_estudiantes
  ADD COLUMN IF NOT EXISTS rut TEXT,
  ADD COLUMN IF NOT EXISTS banco TEXT,
  ADD COLUMN IF NOT EXISTS tipo_cuenta TEXT,
  ADD COLUMN IF NOT EXISTS numero_cuenta TEXT,
  ADD COLUMN IF NOT EXISTS titular_rut TEXT,
  ADD COLUMN IF NOT EXISTS titular_nombre TEXT,
  ADD COLUMN IF NOT EXISTS email_pagos TEXT;
