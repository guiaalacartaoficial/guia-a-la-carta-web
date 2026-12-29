-- ============================================================================
-- GUÍA A LA CARTA — SISTEMA DE MENSAJERÍA HERMÉTICA & RADAR ANTI-EVASIÓN V2
-- Script idempotente para ejecutar en el SQL Editor de Supabase
-- ============================================================================

-- 1. Tabla de salas de chat (operaciones por reserva y canales directos de soporte)
CREATE TABLE IF NOT EXISTS public.chats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo_sala TEXT NOT NULL DEFAULT 'operacion', -- 'operacion' | 'soporte_empresa' | 'soporte_guia'
  disponibilidad_id UUID NULL,
  empresa_id UUID NULL,
  empresa_nombre TEXT,
  guia_id UUID NULL,
  tipo_guia TEXT DEFAULT 'guia',               -- 'guia' | 'estudiante'
  guia_nombre TEXT,
  nombre_servicio TEXT,
  fecha_servicio DATE,
  ultimo_mensaje_at TIMESTAMPTZ DEFAULT NOW(),
  ultimo_mensaje_preview TEXT,
  activo BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Asegurar columnas nuevas si la tabla ya existía de v1
ALTER TABLE public.chats ADD COLUMN IF NOT EXISTS tipo_sala TEXT NOT NULL DEFAULT 'operacion';
ALTER TABLE public.chats ADD COLUMN IF NOT EXISTS ultimo_mensaje_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE public.chats ADD COLUMN IF NOT EXISTS ultimo_mensaje_preview TEXT;
ALTER TABLE public.chats ALTER COLUMN disponibilidad_id DROP NOT NULL;
ALTER TABLE public.chats ALTER COLUMN empresa_id DROP NOT NULL;
ALTER TABLE public.chats ALTER COLUMN guia_id DROP NOT NULL;

-- Constraint de tipo_sala válido (idempotente)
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

-- Índices estándar y parciales únicos para evitar salas duplicadas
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

-- 2. Tabla de mensajes
CREATE TABLE IF NOT EXISTS public.chat_mensajes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chat_id UUID NOT NULL REFERENCES public.chats(id) ON DELETE CASCADE,
  autor_tipo TEXT NOT NULL, -- 'empresa' | 'guia' | 'admin'
  autor_nombre TEXT NOT NULL,
  contenido TEXT NOT NULL,
  leido_empresa BOOLEAN DEFAULT FALSE,
  leido_guia BOOLEAN DEFAULT FALSE,
  leido_admin BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_mensajes_chat_id_created
  ON public.chat_mensajes(chat_id, created_at ASC);

-- 3. Tabla persistente del Radar Silencioso Anti-Evasión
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

-- 4. Habilitar REPLICA IDENTITY FULL y publicación en supabase_realtime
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

-- 5. RLS y permisos (compatible con auth unificado y anon key del proyecto)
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

-- 6. Storage: asegurar bucket "documentos" y políticas para chat_adjuntos/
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
