-- ============================================================================
-- PASO 6 — MARKETPLACE B2B/B2C, COBRO SEMANAL Y PASARELA WEBPAY PLUS
-- Tablas para Supabase con RLS, índices y compatibilidad local.
-- ============================================================================

-- 1. TABLA: solicitudes_servicio
-- Almacena todas las solicitudes de reserva de guías y servicios operativos.
CREATE TABLE IF NOT EXISTS public.solicitudes_servicio (
    id TEXT PRIMARY KEY,
    folio TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    
    -- Tipo y datos del servicio
    tipo_servicio TEXT NOT NULL DEFAULT 'guiado', -- guiado, circuito, sos, driveplus, giras
    servicio_id TEXT,
    servicio_titulo TEXT NOT NULL,
    
    -- Guía asignado o propuesto
    guia_id TEXT,
    guia_nombre_publico TEXT,
    guia_codigo TEXT,
    nivel_guia TEXT DEFAULT 'Full',
    
    -- Solicitante
    solicitante_tipo TEXT NOT NULL, -- empresa_registrada, empresa_no_registrada, particular
    empresa_id TEXT,
    empresa_nombre TEXT,
    contacto_nombre TEXT NOT NULL,
    email TEXT NOT NULL,
    telefono TEXT,
    rut TEXT,
    
    -- Operación en terreno
    region TEXT NOT NULL,
    fecha_inicio DATE NOT NULL,
    fecha_fin DATE,
    fechas JSONB NOT NULL DEFAULT '[]'::jsonb, -- array de fechas ISO YYYY-MM-DD
    hora_citacion TEXT DEFAULT '08:30',
    punto_encuentro TEXT,
    pax INTEGER DEFAULT 10,
    idioma TEXT DEFAULT 'Español',
    briefing TEXT,
    
    -- Finanzas y Cobro
    modo_cobro TEXT NOT NULL, -- 'semanal' (lunes a lunes B2B) o 'anticipado' (Webpay)
    semana_cobro TEXT, -- '2026-W44'
    precio JSONB NOT NULL DEFAULT '{}'::jsonb, -- { precioDia, dias, subtotalGuia, feePlataforma, total }
    
    -- Estados y Flujo
    estado TEXT NOT NULL DEFAULT 'pendiente_guia',
    -- Estados posibles:
    --   'pendiente_guia'           : esperando respuesta del guía (SLA 12h)
    --   'contraoferta_guia'        : guía propuso otra fecha
    --   'aceptada_esperando_pago'  : guía aceptó, solicitante no registrado debe pagar Webpay
    --   'confirmada'               : pago OK o empresa con cobro semanal
    --   'escalada_admin'           : venció SLA o guía SOS sin asignación inmediata
    --   'cancelada'                : cancelada por usuario, guía o admin
    
    sla_vence_at TIMESTAMPTZ,
    contraoferta JSONB,
    timeline JSONB NOT NULL DEFAULT '[]'::jsonb
);

-- Índices para búsqueda rápida
CREATE INDEX IF NOT EXISTS idx_solicitudes_empresa ON public.solicitudes_servicio(empresa_id);
CREATE INDEX IF NOT EXISTS idx_solicitudes_guia ON public.solicitudes_servicio(guia_id);
CREATE INDEX IF NOT EXISTS idx_solicitudes_estado ON public.solicitudes_servicio(estado);
CREATE INDEX IF NOT EXISTS idx_solicitudes_fecha_inicio ON public.solicitudes_servicio(fecha_inicio);

-- 2. TABLA: estados_cuenta_b2b
-- Consolidación semanal acumulada de lunes a lunes para empresas registradas.
CREATE TABLE IF NOT EXISTS public.estados_cuenta_b2b (
    id TEXT PRIMARY KEY, -- formato: <empresa_id>|<semana_id> (ej: demo-empresa-01|2026-W44)
    empresa_id TEXT NOT NULL,
    empresa_nombre TEXT NOT NULL,
    semana_id TEXT NOT NULL,
    semana_inicio DATE NOT NULL,
    semana_cierre DATE NOT NULL,
    vencimiento DATE NOT NULL,
    ultimo_dia_gracia DATE NOT NULL, -- vencimiento + 3 días
    total NUMERIC NOT NULL DEFAULT 0,
    estado TEXT NOT NULL DEFAULT 'abierto', -- abierto, por_pagar, vencido, pagado
    pago_info JSONB, -- { metodo, auth, buyOrder, paid_at, receipt_url }
    items JSONB NOT NULL DEFAULT '[]'::jsonb, -- lista de servicios incluidos
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_estados_cuenta_empresa ON public.estados_cuenta_b2b(empresa_id);
CREATE INDEX IF NOT EXISTS idx_estados_cuenta_estado ON public.estados_cuenta_b2b(estado);

-- 3. TABLA: pagos_webpay
-- Registro de transacciones procesadas a través de Transbank Webpay Plus REST v1.2.
CREATE TABLE IF NOT EXISTS public.pagos_webpay (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    buy_order TEXT NOT NULL UNIQUE,
    session_id TEXT NOT NULL,
    token_ws TEXT UNIQUE,
    amount NUMERIC NOT NULL,
    ref_tipo TEXT NOT NULL, -- 'solicitud' o 'semana_b2b'
    ref_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'INITIALIZED', -- INITIALIZED, AUTHORIZED, FAILED, REVERSED
    authorization_code TEXT,
    payment_type_code TEXT, -- VN (crédito), VD (débito), etc.
    shares_number INTEGER DEFAULT 0,
    card_number TEXT, -- últimos 4 dígitos
    transbank_response JSONB,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    paid_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_pagos_webpay_order ON public.pagos_webpay(buy_order);
CREATE INDEX IF NOT EXISTS idx_pagos_webpay_ref ON public.pagos_webpay(ref_tipo, ref_id);

-- 4. SEGURIDAD A NIVEL DE FILAS (Row Level Security - RLS)
ALTER TABLE public.solicitudes_servicio ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.estados_cuenta_b2b ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pagos_webpay ENABLE ROW LEVEL SECURITY;

-- Políticas permisivas para desarrollo/demostración (lectura y escritura pública o autenticada)
DROP POLICY IF EXISTS "Permitir lectura publica solicitudes" ON public.solicitudes_servicio;
CREATE POLICY "Permitir lectura publica solicitudes" ON public.solicitudes_servicio
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Permitir insercion y actualizacion solicitudes" ON public.solicitudes_servicio;
CREATE POLICY "Permitir insercion y actualizacion solicitudes" ON public.solicitudes_servicio
    FOR ALL USING (true);

DROP POLICY IF EXISTS "Permitir gestion estados de cuenta b2b" ON public.estados_cuenta_b2b;
CREATE POLICY "Permitir gestion estados de cuenta b2b" ON public.estados_cuenta_b2b
    FOR ALL USING (true);

DROP POLICY IF EXISTS "Permitir gestion pagos webpay" ON public.pagos_webpay;
CREATE POLICY "Permitir gestion pagos webpay" ON public.pagos_webpay
    FOR ALL USING (true);
