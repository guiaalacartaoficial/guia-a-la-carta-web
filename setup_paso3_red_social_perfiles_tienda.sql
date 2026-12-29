-- =================================================================================
-- PASO 3: PANEL TIPO RED SOCIAL, PERFILES PÚBLICOS EN /guias/:id,
--         MODIFICACIÓN CON APROBACIÓN PREVIA (SIN BAJAR EL PERFIL PÚBLICO)
--         Y TIENDA DE SERVICIOS (/tienda)
-- =================================================================================
-- Ejecuta este script en el SQL Editor de Supabase. Es 100% idempotente.

-- 1. Columnas para el Perfil Social y Control de Ediciones (Shadow Draft) en Guías Profesionales
ALTER TABLE public.postulaciones_guias
  ADD COLUMN IF NOT EXISTS titular_profesional TEXT,
  ADD COLUMN IF NOT EXISTS portada_url TEXT,
  ADD COLUMN IF NOT EXISTS galeria_fotos JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS equipamiento JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS modalidades JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS audio_presentacion_url TEXT,
  ADD COLUMN IF NOT EXISTS fecha_vencimiento_sernatur DATE,
  ADD COLUMN IF NOT EXISTS fecha_vencimiento_wfr DATE,
  ADD COLUMN IF NOT EXISTS cambios_pendientes JSONB DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS estado_edicion TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS observacion_admin TEXT DEFAULT NULL;

-- 2. Columnas equivalentes para Estudiantes en Práctica (Guías Junior)
ALTER TABLE public.postulaciones_estudiantes
  ADD COLUMN IF NOT EXISTS titular_profesional TEXT,
  ADD COLUMN IF NOT EXISTS portada_url TEXT,
  ADD COLUMN IF NOT EXISTS ciudad_trabajo TEXT,
  ADD COLUMN IF NOT EXISTS tipos_guia JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS galeria_fotos JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS equipamiento JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS modalidades JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS cambios_pendientes JSONB DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS estado_edicion TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS observacion_admin TEXT DEFAULT NULL;

-- 3. Columnas de Perfil Social y Control de Ediciones para Empresas B2B
ALTER TABLE public.empresas
  ADD COLUMN IF NOT EXISTS logo_url TEXT,
  ADD COLUMN IF NOT EXISTS portada_url TEXT,
  ADD COLUMN IF NOT EXISTS especialidades JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS guias_favoritos JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS cambios_pendientes JSONB DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS estado_edicion TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS observacion_admin TEXT DEFAULT NULL;

-- 4. Tabla de Servicios publicados para la Tienda (Marketplace de Servicios de Guías, Estudiantes y Empresas)
CREATE TABLE IF NOT EXISTS public.servicios_tienda (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  autor_id UUID NOT NULL,
  autor_rol TEXT NOT NULL CHECK (autor_rol IN ('guia', 'estudiante', 'empresa')),
  autor_nombre_publico TEXT NOT NULL,
  autor_codigo TEXT,
  autor_foto TEXT,
  autor_nivel TEXT,
  titulo TEXT NOT NULL,
  subtitulo TEXT,
  categoria TEXT NOT NULL,
  region TEXT NOT NULL,
  destino_especifico TEXT,
  duracion TEXT NOT NULL,
  modalidad TEXT DEFAULT 'Full Day',
  dificultad TEXT DEFAULT 'Moderado',
  capacidad_max INT DEFAULT 12,
  idiomas JSONB DEFAULT '["Español"]'::jsonb,
  incluye TEXT,
  no_incluye TEXT,
  itinerario TEXT,
  descripcion TEXT NOT NULL,
  imagen_portada TEXT,
  galeria JSONB DEFAULT '[]'::jsonb,
  tarifa_liquida_guia INTEGER NOT NULL DEFAULT 0,
  porcentaje_comision NUMERIC(5,2) NOT NULL DEFAULT 20.00,
  precio_publico INTEGER NOT NULL DEFAULT 0,
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('borrador', 'pendiente', 'aprobado', 'correccion', 'pausado', 'rechazado')),
  observacion_admin TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_servicios_tienda_estado ON public.servicios_tienda(estado);
CREATE INDEX IF NOT EXISTS idx_servicios_tienda_autor ON public.servicios_tienda(autor_id);
CREATE INDEX IF NOT EXISTS idx_servicios_tienda_region ON public.servicios_tienda(region);

ALTER TABLE public.servicios_tienda ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura publica servicios tienda" ON public.servicios_tienda;
CREATE POLICY "Lectura publica servicios tienda"
ON public.servicios_tienda FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "Escritura servicios tienda" ON public.servicios_tienda;
CREATE POLICY "Escritura servicios tienda"
ON public.servicios_tienda FOR INSERT
TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "Actualizacion servicios tienda" ON public.servicios_tienda;
CREATE POLICY "Actualizacion servicios tienda"
ON public.servicios_tienda FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS "Eliminacion servicios tienda" ON public.servicios_tienda;
CREATE POLICY "Eliminacion servicios tienda"
ON public.servicios_tienda FOR DELETE
TO anon, authenticated
USING (true);
