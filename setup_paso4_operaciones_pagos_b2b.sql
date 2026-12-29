-- =================================================================================
-- GUÍA A LA CARTA — PASO 4: OPERACIONES B2B, PAGOS/COMPROBANTES, BRIEFING DIGITAL,
-- TURNOS ABIERTOS (GUÍA SOS), BOLETAS SII GUÍAS Y EVALUACIÓN BIDIRECCIONAL
-- =================================================================================

-- 1. Ampliar tabla empresas_clientes para perfil de facturación y favoritos
ALTER TABLE IF EXISTS public.empresas_clientes
  ADD COLUMN IF NOT EXISTS rut_empresa TEXT,
  ADD COLUMN IF NOT EXISTS giro_empresa TEXT,
  ADD COLUMN IF NOT EXISTS direccion_facturacion TEXT,
  ADD COLUMN IF NOT EXISTS email_facturacion TEXT,
  ADD COLUMN IF NOT EXISTS telefono_operaciones TEXT,
  ADD COLUMN IF NOT EXISTS contacto_operaciones TEXT,
  ADD COLUMN IF NOT EXISTS guias_favoritos JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS plantillas_tours JSONB DEFAULT '[]'::jsonb;

-- 2. Ampliar tabla disponibilidad para Orden de Servicio (Briefing Digital),
--    Confirmación 24h, Solicitud de Cancelación (<48h), Pago B2B y Boleta SII Guía
ALTER TABLE IF EXISTS public.disponibilidad
  ADD COLUMN IF NOT EXISTS hora_citacion TEXT,
  ADD COLUMN IF NOT EXISTS punto_encuentro TEXT,
  ADD COLUMN IF NOT EXISTS cantidad_pax INTEGER DEFAULT 1,
  ADD COLUMN IF NOT EXISTS idioma_operacion TEXT DEFAULT 'Español',
  ADD COLUMN IF NOT EXISTS datos_transporte TEXT,
  ADD COLUMN IF NOT EXISTS observaciones_operativas TEXT,
  ADD COLUMN IF NOT EXISTS tarifa_servicio INTEGER DEFAULT 75000,
  ADD COLUMN IF NOT EXISTS estado_pago_empresa TEXT DEFAULT 'pendiente_pago',
  ADD COLUMN IF NOT EXISTS pago_b2b_id TEXT,
  ADD COLUMN IF NOT EXISTS confirmado_24h_guia BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS confirmado_24h_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS checkin_terreno_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS solicitud_cancelacion JSONB DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS boleta_sii_url TEXT,
  ADD COLUMN IF NOT EXISTS numero_boleta_sii TEXT,
  ADD COLUMN IF NOT EXISTS reporte_cierre_guia TEXT,
  ADD COLUMN IF NOT EXISTS estado_pago_guia TEXT DEFAULT 'pendiente_boleta';

-- 3. Tabla de Pagos y Comprobantes B2B (Empresas -> Guía a la Carta)
CREATE TABLE IF NOT EXISTS public.pagos_b2b (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id TEXT NOT NULL,
  empresa_nombre TEXT NOT NULL,
  rut_empresa TEXT,
  reserva_ids JSONB DEFAULT '[]'::jsonb,
  concepto TEXT NOT NULL,
  monto_total INTEGER NOT NULL DEFAULT 0,
  metodo_pago TEXT NOT NULL DEFAULT 'Transferencia Bancaria',
  numero_operacion TEXT,
  comprobante_url TEXT,
  comprobante_nombre TEXT,
  notas_empresa TEXT,
  estado_pago TEXT NOT NULL DEFAULT 'comprobante_enviado', -- pendiente_pago | comprobante_enviado | pagado_verificado | observado
  observacion_admin TEXT,
  factura_sii_numero TEXT,
  factura_sii_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  verified_at TIMESTAMPTZ
);

-- 4. Tabla de Bolsa de Turnos Abiertos y Alertas Guía SOS (<12h)
CREATE TABLE IF NOT EXISTS public.turnos_abiertos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id TEXT NOT NULL,
  empresa_nombre TEXT NOT NULL,
  titulo_servicio TEXT NOT NULL,
  fecha_servicio DATE NOT NULL,
  hora_citacion TEXT DEFAULT '08:00',
  punto_encuentro TEXT,
  region TEXT NOT NULL DEFAULT 'Metropolitana',
  idioma_requerido TEXT NOT NULL DEFAULT 'Español',
  nivel_requerido TEXT NOT NULL DEFAULT 'Full',
  cantidad_pax INTEGER DEFAULT 10,
  tarifa_ofrecida INTEGER DEFAULT 75000,
  es_sos BOOLEAN DEFAULT FALSE,
  descripcion_operativa TEXT,
  postulantes JSONB DEFAULT '[]'::jsonb,
  estado TEXT NOT NULL DEFAULT 'abierto', -- abierto | asignado | cerrado
  guia_asignado_id TEXT,
  guia_asignado_nombre TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Tabla de Evaluación Privada del Guía hacia la Empresa (Solo visible para Admin)
CREATE TABLE IF NOT EXISTS public.evaluaciones_empresas_internas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  disponibilidad_id TEXT,
  guia_id TEXT NOT NULL,
  guia_nombre TEXT NOT NULL,
  empresa_id TEXT NOT NULL,
  empresa_nombre TEXT NOT NULL,
  nombre_servicio TEXT,
  fecha_servicio TEXT,
  nota_logistica INTEGER DEFAULT 5,
  nota_trato INTEGER DEFAULT 5,
  nota_informacion INTEGER DEFAULT 5,
  promedio NUMERIC(3,2) DEFAULT 5.00,
  comentario_privado TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Habilitar políticas RLS permisivas para operación cliente/admin
ALTER TABLE public.pagos_b2b ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Acceso pagos_b2b" ON public.pagos_b2b;
CREATE POLICY "Acceso pagos_b2b" ON public.pagos_b2b FOR ALL USING (true) WITH CHECK (true);

ALTER TABLE public.turnos_abiertos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Acceso turnos_abiertos" ON public.turnos_abiertos;
CREATE POLICY "Acceso turnos_abiertos" ON public.turnos_abiertos FOR ALL USING (true) WITH CHECK (true);

ALTER TABLE public.evaluaciones_empresas_internas ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Acceso evaluaciones_empresas_internas" ON public.evaluaciones_empresas_internas;
CREATE POLICY "Acceso evaluaciones_empresas_internas" ON public.evaluaciones_empresas_internas FOR ALL USING (true) WITH CHECK (true);
