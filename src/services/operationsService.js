import { supabase } from './supabase';

const LS_KEYS = {
  PAYMENT_CONFIG: 'gc_paso4_payment_config_v1',
  SERVICE_ORDERS: 'gc_paso4_service_orders_v1',
  PAGOS_B2B: 'gc_paso4_pagos_b2b_v1',
  TURNOS_ABIERTOS: 'gc_paso4_turnos_abiertos_v1',
  FAVORITOS_EMPRESA: 'gc_paso4_favoritos_empresa_v1',
  PERFIL_EMPRESA: 'gc_paso4_perfil_empresa_v1',
  PLANTILLAS_EMPRESA: 'gc_paso4_plantillas_empresa_v1',
  EVAL_EMPRESAS: 'gc_paso4_eval_empresas_v1',
  DEMO_RESERVAS_EXTRA: 'gc_paso4_demo_reservas_v1',
  SOLICITUDES_APOYO: 'gc_paso4_solicitudes_apoyo_v1',
};

export const TARIFAS_REFERENCIALES_B2B = {
  junior: {
    label: 'Guía Junior / Asistencia Red Junior',
    monto: 45000,
    descripcion: 'Recepción aeropuerto, transfer, check-in hotelero o apoyo de grupo',
  },
  full: {
    label: 'Guía Profesional Full (Operativo Estándar)',
    monto: 78000,
    descripcion: 'Guiado titular jornada completa, city tour, rutas patrimoniales o naturaleza',
  },
  senior: {
    label: 'Guía Profesional Senior (Especialista / VIP / WFR)',
    monto: 98000,
    descripcion: 'Alta montaña, expediciones técnicas, grupos VIP o guiado multilingüe especializado',
  },
};

export const DEFAULT_TOUR_TEMPLATES = [
  {
    id: 'tpl-city-santiago',
    nombre_plantilla: '🏛️ City Tour Histórico & Miradores',
    nombre_servicio: 'City Tour Santiago Patrimonial & Cerro San Cristóbal',
    hora_citacion: '08:45',
    punto_encuentro: 'Lobby Hotel / Recepción Pasajeros (Providencia - Las Condes)',
    cantidad_pax: 12,
    idioma_operacion: 'Inglés',
    datos_transporte: 'Sprinter Mercedes-Benz (Chofer: Coordinación Tráfico)',
    observaciones_operativas:
      'Presentarse 15 minutos antes con credencial visible. Incluye parada en Plaza de Armas, La Moneda y teleférico.',
  },
  {
    id: 'tpl-cajon-maipo',
    nombre_plantilla: '🏔️ Trekking Cajón del Maipo / El Morado',
    nombre_servicio: 'Expedición Cajón del Maipo & Embalse El Yeso',
    hora_citacion: '07:00',
    punto_encuentro: 'Punto de encuentro Metro Baquedano / Pick-up Hoteles',
    cantidad_pax: 10,
    idioma_operacion: 'Español',
    datos_transporte: 'Van H1 / Minibús de Montaña',
    observaciones_operativas:
      'Verificar calzado de trekking de los pasajeros antes de salir. Llevar botiquín WFR y radio VHF.',
  },
  {
    id: 'tpl-valpo-vinas',
    nombre_plantilla: '🍷 Valparaíso Patrimonial & Viñedos Casablanca',
    nombre_servicio: 'Full Day Valparaíso UNESCO & Degustación Casablanca',
    hora_citacion: '08:15',
    punto_encuentro: 'Lobby Hotel / Terminal de Cruceros',
    cantidad_pax: 16,
    idioma_operacion: 'Portugués',
    datos_transporte: 'Bus Turismo 28 pax',
    observaciones_operativas:
      'Confirmar reserva en viña a las 12:30 hrs. Recorrido peatonal por Cerro Alegre y Concepción.',
  },
  {
    id: 'tpl-transfer-scl',
    nombre_plantilla: '✈️ Recepción Aeropuerto SCL & Check-in (Junior)',
    nombre_servicio: 'Meet & Greet Aeropuerto SCL + Asistencia Check-in Hotel',
    hora_citacion: '06:30',
    punto_encuentro: 'Puerta Salida Internacional N° 4 - Aeropuerto SCL',
    cantidad_pax: 20,
    idioma_operacion: 'Inglés',
    datos_transporte: 'Transfer Privado Agencia',
    observaciones_operativas:
      'Portar paleta corporativa de bienvenida, entregar sobres de bienvenida y asistir en check-in de habitaciones.',
  },
];

export const DEFAULT_PLATFORM_PAYMENT_CONFIG = {
  // Transferencia Bancaria Principal
  habilitar_transferencia: true,
  razon_social: 'Guía a la Carta SpA',
  rut_empresa: '77.845.920-5',
  banco: 'Banco de Chile / Edwards',
  tipo_cuenta: 'Cuenta Corriente Corporativa',
  numero_cuenta: '00-482-91045-08',
  email_finanzas: 'finanzas@guiaalacarta.cl',
  telefono_finanzas: '+56 9 8765 4321',
  glosa_transferencia: 'Pago Reserva / Factura B2B + Nombre Agencia',

  // Cuenta Bancaria Secundaria / Respaldo (opcional)
  cuenta_secundaria_activa: false,
  banco_secundario: '',
  tipo_cuenta_secundaria: 'Cuenta Corriente Corporativa',
  numero_cuenta_secundaria: '',

  // Pasarela Webpay Plus (Transbank) y Links de Pago Online
  habilitar_webpay: true,
  habilitar_orden_compra: true,
  webpay_mode: 'sandbox', // 'sandbox' | 'portal_link' | 'transbank_api'
  webpay_env: 'integration', // 'integration' | 'production'
  webpay_commerce_code: '597055555532',
  webpay_api_key: '579B532A7440BB0C9079DED94D31EA1615BACEB56610332264630D42D0A36B1C',
  webpay_return_url: '/api/payments/webpay-return',
  link_pago_online: 'https://www.webpay.cl/company/guiaalacarta',
  link_pago_alternativo: '',
  instrucciones_pago:
    'Puedes pagar una o múltiples reservas mediante Transferencia Bancaria, Pasarela Webpay Plus o adjuntando tu Orden de Compra (OC) corporativa. Una vez subido tu comprobante o procesado el pago, Administración validará la operación y adjuntará tu Factura Electrónica SII.',
};

function readLS(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch (e) {
    console.warn('Error leyendo localStorage:', key, e);
    return fallback;
  }
}

function writeLS(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn('Error escribiendo localStorage:', key, e);
  }
}

export function getSuggestedTariffByLevel(nivel) {
  const key = String(nivel || 'full').toLowerCase();
  if (TARIFAS_REFERENCIALES_B2B[key]) {
    return TARIFAS_REFERENCIALES_B2B[key].monto;
  }
  return TARIFAS_REFERENCIALES_B2B.full.monto;
}

// =========================================================================
// 1. CONFIGURACIÓN DE DATOS DE PAGO DE LA PLATAFORMA
// =========================================================================

export function getPlatformPaymentConfig() {
  const saved = readLS(LS_KEYS.PAYMENT_CONFIG, null);
  return { ...DEFAULT_PLATFORM_PAYMENT_CONFIG, ...(saved || {}) };
}

export function savePlatformPaymentConfig(newConfig) {
  const merged = {
    ...getPlatformPaymentConfig(),
    ...(newConfig || {}),
    updated_at: new Date().toISOString(),
  };
  writeLS(LS_KEYS.PAYMENT_CONFIG, merged);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('gac_payment_config_updated', { detail: merged }));
  }
  return merged;
}

// =========================================================================
// 2. ARCHIVOS (COMPROBANTES DE PAGO, FACTURAS SII, BOLETAS SII)
// =========================================================================

export async function uploadOperationsDocument(file, folder = 'comprobantes_b2b') {
  if (!file) return null;

  try {
    const ext = file.name.split('.').pop();
    const safeName = `${folder}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await supabase.storage
      .from('documentos')
      .upload(safeName, file, { cacheControl: '3600', upsert: false });

    if (!error) {
      const { data } = supabase.storage.from('documentos').getPublicUrl(safeName);
      if (data?.publicUrl) {
        return data.publicUrl;
      }
    }
  } catch (err) {
    console.warn('Fallback local para documento operativo:', err);
  }

  // Fallback local con Data URL o Object URL para que funcione sin fricción en pruebas locales
  return new Promise((resolve) => {
    if (file.size <= 2 * 1024 * 1024) {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => resolve(URL.createObjectURL(file));
      reader.readAsDataURL(file);
    } else {
      resolve(URL.createObjectURL(file));
    }
  });
}

// =========================================================================
// 3. ÓRDENES DE SERVICIO (BRIEFING DIGITAL, CONFIRMACIÓN 24H, CHECK-IN Y BOLETAS SII)
// =========================================================================

function ensureDemoServiceOrdersSeeded() {
  const current = readLS(LS_KEYS.SERVICE_ORDERS, null);
  if (current) return current;

  const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
  const pastDate = new Date(Date.now() - 3 * 86400000).toISOString().split('T')[0];

  const seed = {
    'demo-res-101': {
      disponibilidad_id: 'demo-res-101',
      guia_id: 'demo-guia-pro-01',
      guia_nombre: 'Matías Valdivia (Guía Senior Demo)',
      guia_codigo: 'PRO:DEMO1',
      guia_nivel: 'senior',
      empresa_id: 'demo-empresa-b2b-01',
      empresa_nombre: 'Andes Trails DMC (Empresa Prueba)',
      fecha: tomorrow,
      nombre_servicio: 'Trekking Glaciar El Morado & Cajón del Maipo VIP',
      hora_citacion: '07:30',
      punto_encuentro: 'Lobby Hotel Mandarin Oriental, Las Condes',
      cantidad_pax: 8,
      idioma_operacion: 'Inglés',
      datos_transporte: 'Mercedes Sprinter Patente PPKL-82 · Chofer: Roberto Soto (+56 9 8412 0000)',
      observaciones_operativas:
        'Pasajeros VIP de Norteamérica. 2 pasajeros vegetarianos. Confirmar bastones de trekking y botiquín WFR.',
      tarifa_servicio: 98000,
      estado_pago_empresa: 'pendiente_pago',
      pago_b2b_id: null,
      confirmado_24h_guia: true,
      confirmado_24h_at: new Date().toISOString(),
      checkin_terreno_at: null,
      solicitud_cancelacion: null,
      boleta_sii_url: null,
      numero_boleta_sii: '',
      reporte_cierre_guia: '',
      estado_pago_guia: 'pendiente_boleta',
    },
    'demo-res-102': {
      disponibilidad_id: 'demo-res-102',
      guia_id: 'demo-guia-pro-01',
      guia_nombre: 'Matías Valdivia (Guía Senior Demo)',
      guia_codigo: 'PRO:DEMO1',
      guia_nivel: 'senior',
      empresa_id: 'demo-empresa-b2b-01',
      empresa_nombre: 'Andes Trails DMC (Empresa Prueba)',
      fecha: pastDate,
      nombre_servicio: 'Ruta Patrimonial Valparaíso & Viñedos Casablanca',
      hora_citacion: '08:15',
      punto_encuentro: 'Recepción Hotel Cumbres Lastarria',
      cantidad_pax: 14,
      idioma_operacion: 'Portugués',
      datos_transporte: 'Bus Turismo Pullman #14',
      observaciones_operativas: 'Almuerzo reservado en Viña Casas del Bosque a las 13:30 hrs.',
      tarifa_servicio: 98000,
      estado_pago_empresa: 'comprobante_enviado',
      pago_b2b_id: 'demo-pago-01',
      confirmado_24h_guia: true,
      confirmado_24h_at: pastDate,
      checkin_terreno_at: pastDate,
      solicitud_cancelacion: null,
      boleta_sii_url: '/logo.webp',
      numero_boleta_sii: 'BH-00482',
      reporte_cierre_guia:
        'Operación ejecutada sin contratiempos. Grupo muy puntual, degustación y recorrido completados según programa.',
      estado_pago_guia: 'boleta_recibida',
    },
  };

  writeLS(LS_KEYS.SERVICE_ORDERS, seed);
  return seed;
}

export function getServiceOrderMetaMap() {
  return ensureDemoServiceOrdersSeeded();
}

export function getServiceOrderMeta(disponibilidadId, fallbackItem = {}) {
  const map = getServiceOrderMetaMap();
  const existing = map[String(disponibilidadId)] || {};
  const defaultTarifa =
    existing.tarifa_servicio ||
    fallbackItem.tarifa_servicio ||
    getSuggestedTariffByLevel(fallbackItem.guias?.nivel || fallbackItem.guia_nivel || 'full');

  return {
    disponibilidad_id: String(disponibilidadId),
    hora_citacion: existing.hora_citacion || fallbackItem.hora_citacion || '08:30',
    punto_encuentro:
      existing.punto_encuentro ||
      fallbackItem.punto_encuentro ||
      'Por definir con coordinación operativa',
    cantidad_pax: Number(existing.cantidad_pax || fallbackItem.cantidad_pax || 10),
    idioma_operacion: existing.idioma_operacion || fallbackItem.idioma_operacion || 'Español',
    datos_transporte:
      existing.datos_transporte ||
      fallbackItem.datos_transporte ||
      'Transporte provisto por agencia',
    observaciones_operativas:
      existing.observaciones_operativas || fallbackItem.observaciones_operativas || '',
    tarifa_servicio: Number(defaultTarifa),
    estado_pago_empresa:
      existing.estado_pago_empresa || fallbackItem.estado_pago_empresa || 'pendiente_pago',
    pago_b2b_id: existing.pago_b2b_id || fallbackItem.pago_b2b_id || null,
    confirmado_24h_guia: Boolean(
      existing.confirmado_24h_guia ?? fallbackItem.confirmado_24h_guia ?? false
    ),
    confirmado_24h_at: existing.confirmado_24h_at || fallbackItem.confirmado_24h_at || null,
    checkin_terreno_at: existing.checkin_terreno_at || fallbackItem.checkin_terreno_at || null,
    solicitud_cancelacion:
      existing.solicitud_cancelacion || fallbackItem.solicitud_cancelacion || null,
    boleta_sii_url: existing.boleta_sii_url || fallbackItem.boleta_sii_url || null,
    numero_boleta_sii: existing.numero_boleta_sii || fallbackItem.numero_boleta_sii || '',
    reporte_cierre_guia: existing.reporte_cierre_guia || fallbackItem.reporte_cierre_guia || '',
    estado_pago_guia:
      existing.estado_pago_guia || fallbackItem.estado_pago_guia || 'pendiente_boleta',
    ...existing,
  };
}

export async function saveServiceOrderMeta(disponibilidadId, updates) {
  const key = String(disponibilidadId);
  const map = getServiceOrderMetaMap();
  const updated = {
    ...(map[key] || {}),
    ...updates,
    disponibilidad_id: key,
    updated_at: new Date().toISOString(),
  };
  map[key] = updated;
  writeLS(LS_KEYS.SERVICE_ORDERS, map);

  // Intentar sincronizar columnas extendidas en Supabase si no es demo
  if (!key.startsWith('demo-')) {
    try {
      const dbPayload = {};
      const allowedCols = [
        'hora_citacion',
        'punto_encuentro',
        'cantidad_pax',
        'idioma_operacion',
        'datos_transporte',
        'observaciones_operativas',
        'tarifa_servicio',
        'estado_pago_empresa',
        'pago_b2b_id',
        'confirmado_24h_guia',
        'confirmado_24h_at',
        'checkin_terreno_at',
        'solicitud_cancelacion',
        'boleta_sii_url',
        'numero_boleta_sii',
        'reporte_cierre_guia',
        'estado_pago_guia',
      ];
      allowedCols.forEach((col) => {
        if (updates[col] !== undefined) dbPayload[col] = updates[col];
      });
      if (Object.keys(dbPayload).length > 0) {
        await supabase.from('disponibilidad_guias').update(dbPayload).eq('id', disponibilidadId);
      }
    } catch (e) {
      console.warn('Meta guardada en almacenamiento local (columnas extendidas opcionales):', e);
    }
  }

  return updated;
}

/**
 * Elimina una orden de servicio local (p. ej. cuando una solicitud del marketplace
 * es cancelada o reasignada antes de ejecutarse).
 */
export function removeServiceOrderMeta(disponibilidadId) {
  const key = String(disponibilidadId);
  const map = getServiceOrderMetaMap();
  if (map[key]) {
    delete map[key];
    writeLS(LS_KEYS.SERVICE_ORDERS, map);
  }
}

export function getDemoReservationsForCompanyOrGuide({ empresaId, guiaId } = {}) {
  const map = getServiceOrderMetaMap();
  const demoKeys = Object.keys(map).filter((k) => k.startsWith('demo-res-'));
  return demoKeys
    .map((k) => {
      const item = map[k];
      return {
        id: item.disponibilidad_id,
        guia_id: item.guia_id || 'demo-guia-pro-01',
        fecha: item.fecha,
        estado: 'reservado',
        reservado_por: item.empresa_id || 'demo-empresa-b2b-01',
        nombre_servicio: item.nombre_servicio,
        guias: {
          id: item.guia_id || 'demo-guia-pro-01',
          nombre: item.guia_nombre || 'Matías Valdivia (Guía Senior Demo)',
          foto_url: '/logo.webp',
          nivel: item.guia_nivel || 'senior',
          idiomas: ['Español', 'Inglés', 'Portugués'],
          codigo: item.guia_codigo || 'PRO:DEMO1',
        },
        empresas_clientes: {
          id: item.empresa_id || 'demo-empresa-b2b-01',
          nombre_empresa: item.empresa_nombre || 'Andes Trails DMC (Empresa Prueba)',
        },
        ...item,
      };
    })
    .filter((r) => {
      if (empresaId && String(r.reservado_por) !== String(empresaId)) return false;
      if (guiaId && String(r.guia_id) !== String(guiaId)) return false;
      return true;
    });
}

export async function confirmGuideAttendance24h(disponibilidadId) {
  return saveServiceOrderMeta(disponibilidadId, {
    confirmado_24h_guia: true,
    confirmado_24h_at: new Date().toISOString(),
  });
}

export async function registerGuideFieldCheckIn(disponibilidadId) {
  return saveServiceOrderMeta(disponibilidadId, {
    confirmado_24h_guia: true,
    checkin_terreno_at: new Date().toISOString(),
  });
}

export async function submitGuideServiceClosureAndBoleta(
  disponibilidadId,
  { numero_boleta_sii, boleta_sii_url, reporte_cierre_guia }
) {
  return saveServiceOrderMeta(disponibilidadId, {
    numero_boleta_sii: numero_boleta_sii || '',
    boleta_sii_url: boleta_sii_url || null,
    reporte_cierre_guia: reporte_cierre_guia || '',
    estado_pago_guia: 'boleta_recibida',
  });
}

export async function markGuideBoletaPaid(disponibilidadId) {
  return saveServiceOrderMeta(disponibilidadId, {
    estado_pago_guia: 'pagado',
  });
}

export async function requestProtectedCancellation48h(disponibilidadId, { motivo, empresaNombre }) {
  return saveServiceOrderMeta(disponibilidadId, {
    solicitud_cancelacion: {
      estado: 'pendiente_admin',
      motivo: motivo || 'Reprogramación operativa de último minuto',
      empresa_nombre: empresaNombre || 'Agencia B2B',
      solicitado_at: new Date().toISOString(),
    },
  });
}

export async function resolveCancellationRequestAdmin(disponibilidadId, decision = 'aprobada') {
  if (decision === 'aprobada') {
    if (!String(disponibilidadId).startsWith('demo-')) {
      try {
        await supabase
          .from('disponibilidad_guias')
          .update({
            estado: 'disponible',
            estado_bloqueo: 'libre',
            bloqueado_por: null,
            nombre_servicio: null,
          })
          .eq('id', disponibilidadId);
      } catch (e) {
        console.warn('Error liberando bloque en Supabase:', e);
      }
    }
    return saveServiceOrderMeta(disponibilidadId, {
      solicitud_cancelacion: {
        estado: 'aprobada_liberada',
        resuelto_at: new Date().toISOString(),
      },
    });
  }

  return saveServiceOrderMeta(disponibilidadId, {
    solicitud_cancelacion: {
      estado: 'rechazada_mantiene_reserva',
      resuelto_at: new Date().toISOString(),
    },
  });
}

// =========================================================================
// 4. PAGOS, COMPROBANTES Y FACTURACIÓN B2B
// =========================================================================

function ensureDemoB2BPaymentsSeeded() {
  const existing = readLS(LS_KEYS.PAGOS_B2B, null);
  if (existing) return existing;

  const seed = [
    {
      id: 'demo-pago-01',
      empresa_id: 'demo-empresa-b2b-01',
      empresa_nombre: 'Andes Trails DMC (Empresa Prueba)',
      rut_empresa: '76.543.210-8',
      reserva_ids: ['demo-res-102'],
      concepto: 'Pago Servicio: Ruta Patrimonial Valparaíso & Viñedos Casablanca',
      monto_total: 98000,
      metodo_pago: 'Transferencia Bancaria',
      numero_operacion: 'TRF-9948120',
      comprobante_url: '/logo.webp',
      comprobante_nombre: 'comprobante_transferencia_9948120.png',
      notas_empresa: 'Favor emitir Factura Electrónica a RUT 76.543.210-8.',
      estado_pago: 'comprobante_enviado',
      observacion_admin: '',
      factura_sii_numero: '',
      factura_sii_url: '',
      created_at: new Date(Date.now() - 2 * 86400000).toISOString(),
    },
  ];
  writeLS(LS_KEYS.PAGOS_B2B, seed);
  return seed;
}

export async function fetchB2BPayments({ empresaId = null } = {}) {
  const localList = ensureDemoB2BPaymentsSeeded();
  let dbList = [];

  try {
    let query = supabase.from('pagos_b2b').select('*').order('created_at', { ascending: false });
    if (empresaId && !String(empresaId).startsWith('demo-')) {
      query = query.eq('empresa_id', String(empresaId));
    }
    const { data, error } = await query;
    if (!error && Array.isArray(data)) {
      dbList = data;
    }
  } catch (e) {
    console.warn('Usando pagos B2B locales:', e);
  }

  const mergedMap = new Map();
  [...dbList, ...localList].forEach((p) => {
    mergedMap.set(String(p.id), p);
  });

  const all = Array.from(mergedMap.values()).sort(
    (a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)
  );

  if (empresaId) {
    return all.filter((p) => String(p.empresa_id) === String(empresaId));
  }
  return all;
}

export async function createB2BPaymentReceipt({
  empresa_id,
  empresa_nombre,
  rut_empresa,
  reserva_ids = [],
  concepto,
  monto_total,
  metodo_pago = 'Transferencia Bancaria',
  numero_operacion = '',
  comprobante_url = '',
  comprobante_nombre = '',
  notas_empresa = '',
}) {
  const newPayment = {
    id: `pago-${Date.now()}`,
    empresa_id: String(empresa_id),
    empresa_nombre: empresa_nombre || 'Empresa B2B',
    rut_empresa: rut_empresa || '',
    reserva_ids: Array.isArray(reserva_ids) ? reserva_ids.map(String) : [],
    concepto: concepto || 'Pago de Servicios Operativos B2B',
    monto_total: Number(monto_total || 0),
    metodo_pago,
    numero_operacion,
    comprobante_url,
    comprobante_nombre,
    notas_empresa,
    estado_pago: 'comprobante_enviado',
    observacion_admin: '',
    factura_sii_numero: '',
    factura_sii_url: '',
    created_at: new Date().toISOString(),
  };

  // Guardar en local
  const current = ensureDemoB2BPaymentsSeeded();
  writeLS(LS_KEYS.PAGOS_B2B, [newPayment, ...current]);

  // Actualizar estado de pago de cada reserva asociada
  for (const resId of newPayment.reserva_ids) {
    await saveServiceOrderMeta(resId, {
      estado_pago_empresa: 'comprobante_enviado',
      pago_b2b_id: newPayment.id,
    });
  }

  // Intentar guardar en Supabase si existe la tabla
  if (!String(empresa_id).startsWith('demo-')) {
    try {
      const { data, error } = await supabase
        .from('pagos_b2b')
        .insert([
          {
            empresa_id: String(empresa_id),
            empresa_nombre: newPayment.empresa_nombre,
            rut_empresa: newPayment.rut_empresa,
            reserva_ids: newPayment.reserva_ids,
            concepto: newPayment.concepto,
            monto_total: newPayment.monto_total,
            metodo_pago: newPayment.metodo_pago,
            numero_operacion: newPayment.numero_operacion,
            comprobante_url: newPayment.comprobante_url,
            comprobante_nombre: newPayment.comprobante_nombre,
            notas_empresa: newPayment.notas_empresa,
            estado_pago: 'comprobante_enviado',
          },
        ])
        .select()
        .single();

      if (!error && data) {
        return data;
      }
    } catch (e) {
      console.warn('Pago B2B almacenado localmente:', e);
    }
  }

  return newPayment;
}

export async function updateB2BPaymentStatusAdmin(paymentId, updates = {}) {
  const {
    estado_pago,
    observacion_admin,
    factura_sii_numero,
    factura_sii_url,
    concepto,
    monto_total,
    metodo_pago,
    numero_operacion,
    rut_empresa,
    notas_empresa,
    tipo_dte_sii,
    factura_sii_fecha,
    comprobante_url,
    comprobante_nombre,
    empresa_id,
    empresa_nombre,
  } = updates || {};

  const list = ensureDemoB2BPaymentsSeeded();
  let targetPayment = null;
  const verifiedAt = new Date().toISOString();

  const updatedList = list.map((p) => {
    if (String(p.id) === String(paymentId)) {
      targetPayment = {
        ...p,
        estado_pago: estado_pago || p.estado_pago,
        observacion_admin: observacion_admin !== undefined ? observacion_admin : p.observacion_admin,
        factura_sii_numero: factura_sii_numero !== undefined ? factura_sii_numero : p.factura_sii_numero,
        factura_sii_url: factura_sii_url !== undefined ? factura_sii_url : p.factura_sii_url,
        concepto: concepto !== undefined ? concepto : p.concepto,
        monto_total: monto_total !== undefined ? Number(monto_total || 0) : p.monto_total,
        metodo_pago: metodo_pago !== undefined ? metodo_pago : p.metodo_pago,
        numero_operacion: numero_operacion !== undefined ? numero_operacion : p.numero_operacion,
        rut_empresa: rut_empresa !== undefined ? rut_empresa : p.rut_empresa,
        notas_empresa: notas_empresa !== undefined ? notas_empresa : p.notas_empresa,
        tipo_dte_sii: tipo_dte_sii !== undefined ? tipo_dte_sii : (p.tipo_dte_sii || 'Factura Electrónica Afecta (19% IVA)'),
        factura_sii_fecha: factura_sii_fecha !== undefined ? factura_sii_fecha : p.factura_sii_fecha,
        comprobante_url: comprobante_url !== undefined ? comprobante_url : p.comprobante_url,
        comprobante_nombre: comprobante_nombre !== undefined ? comprobante_nombre : p.comprobante_nombre,
        empresa_id: empresa_id !== undefined ? String(empresa_id) : p.empresa_id,
        empresa_nombre: empresa_nombre !== undefined ? empresa_nombre : p.empresa_nombre,
        verified_at: verifiedAt,
      };
      return targetPayment;
    }
    return p;
  });

  writeLS(LS_KEYS.PAGOS_B2B, updatedList);

  // Actualizar reservas asociadas
  if (targetPayment && Array.isArray(targetPayment.reserva_ids) && estado_pago) {
    for (const resId of targetPayment.reserva_ids) {
      await saveServiceOrderMeta(resId, {
        estado_pago_empresa: estado_pago,
      });
    }
  }

  if (!String(paymentId).startsWith('demo-') && !String(paymentId).startsWith('pago-')) {
    try {
      const dbUpdate = { verified_at: verifiedAt };
      if (estado_pago !== undefined) dbUpdate.estado_pago = estado_pago;
      if (observacion_admin !== undefined) dbUpdate.observacion_admin = observacion_admin;
      if (factura_sii_numero !== undefined) dbUpdate.factura_sii_numero = factura_sii_numero;
      if (factura_sii_url !== undefined) dbUpdate.factura_sii_url = factura_sii_url;
      if (concepto !== undefined) dbUpdate.concepto = concepto;
      if (monto_total !== undefined) dbUpdate.monto_total = Number(monto_total || 0);
      if (metodo_pago !== undefined) dbUpdate.metodo_pago = metodo_pago;
      if (numero_operacion !== undefined) dbUpdate.numero_operacion = numero_operacion;
      if (rut_empresa !== undefined) dbUpdate.rut_empresa = rut_empresa;
      if (notas_empresa !== undefined) dbUpdate.notas_empresa = notas_empresa;
      if (comprobante_url !== undefined) dbUpdate.comprobante_url = comprobante_url;
      if (comprobante_nombre !== undefined) dbUpdate.comprobante_nombre = comprobante_nombre;

      await supabase.from('pagos_b2b').update(dbUpdate).eq('id', paymentId);
    } catch (e) {
      console.warn('Actualización de pago guardada en local:', e);
    }
  }

  return targetPayment;
}

export async function deleteB2BPaymentAdmin(paymentId) {
  const list = ensureDemoB2BPaymentsSeeded();
  const filtered = list.filter((p) => String(p.id) !== String(paymentId));
  writeLS(LS_KEYS.PAGOS_B2B, filtered);

  if (!String(paymentId).startsWith('demo-') && !String(paymentId).startsWith('pago-')) {
    try {
      await supabase.from('pagos_b2b').delete().eq('id', paymentId);
    } catch (e) {
      console.warn('No se pudo eliminar pago B2B en Supabase:', e);
    }
  }
  return true;
}

// =========================================================================
// 5. BOLSA DE TURNOS ABIERTOS Y ALERTAS GUÍA SOS (<12H)
// =========================================================================

function ensureDemoOpenShiftsSeeded() {
  const current = readLS(LS_KEYS.TURNOS_ABIERTOS, null);
  if (Array.isArray(current) && current.length > 0) return current;

  const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
  const inThreeDays = new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0];

  const seed = [
    {
      id: 'demo-sos-01',
      empresa_id: 'demo-empresa-b2b-01',
      empresa_nombre: 'Andes Trails DMC (Empresa Prueba)',
      titulo_servicio: '🚨 URGENTE: Guía Bilingüe Inglés/Español para City Tour & Viña Cousiño Macul',
      fecha_servicio: tomorrow,
      hora_citacion: '08:00',
      punto_encuentro: 'Hotel Sheraton Santiago, Providencia',
      region: 'Metropolitana',
      idioma_requerido: 'Inglés',
      nivel_requerido: 'Full',
      cantidad_pax: 15,
      tarifa_ofrecida: 85000,
      es_sos: true,
      descripcion_operativa:
        'Reemplazo operativo de emergencia para grupo corporativo estadounidense. Transporte y entradas ya confirmadas por agencia.',
      postulantes: [
        {
          guia_id: 'demo-guia-pro-01',
          guia_nombre: 'Matías F.',
          guia_codigo: 'PRO:DEMO1',
          guia_nivel: 'full',
          guia_idiomas: ['Español', 'Inglés'],
          nota: 'Disponible de inmediato, cuento con credencial SERNATUR y WFR vigente.',
          postulado_at: new Date().toISOString(),
        },
      ],
      estado: 'abierto',
      guia_asignado_id: null,
      guia_asignado_nombre: null,
      created_at: new Date().toISOString(),
    },
    {
      id: 'demo-turno-02',
      empresa_id: 'demo-empresa-b2b-01',
      empresa_nombre: 'Andes Trails DMC (Empresa Prueba)',
      titulo_servicio: 'Recepción Operativa Aeropuerto SCL + Asistencia Check-in (2 Grupos)',
      fecha_servicio: inThreeDays,
      hora_citacion: '07:15',
      punto_encuentro: 'Puerta Internacional N° 3, Aeropuerto Arturo Merino Benítez',
      region: 'Metropolitana',
      idioma_requerido: 'Portugués',
      nivel_requerido: 'Junior',
      cantidad_pax: 24,
      tarifa_ofrecida: 48000,
      es_sos: false,
      descripcion_operativa:
        'Ideal para estudiante en práctica o Guía Junior con portugués fluido. Entrega de vouchers y acompañamiento en bus hasta hotel.',
      postulantes: [],
      estado: 'abierto',
      guia_asignado_id: null,
      guia_asignado_nombre: null,
      created_at: new Date().toISOString(),
    },
  ];

  writeLS(LS_KEYS.TURNOS_ABIERTOS, seed);
  return seed;
}

export async function fetchOpenShifts({ empresaId = null, onlyOpen = false } = {}) {
  const localShifts = ensureDemoOpenShiftsSeeded();
  let dbShifts = [];

  try {
    const { data, error } = await supabase
      .from('turnos_abiertos')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error && Array.isArray(data)) {
      dbShifts = data;
    }
  } catch (e) {
    console.warn('Usando bolsa de turnos local:', e);
  }

  const map = new Map();
  [...dbShifts, ...localShifts].forEach((s) => map.set(String(s.id), s));

  let list = Array.from(map.values()).sort((a, b) => {
    if (a.es_sos && !b.es_sos) return -1;
    if (!a.es_sos && b.es_sos) return 1;
    return new Date(b.created_at || 0) - new Date(a.created_at || 0);
  });

  if (empresaId) {
    const isDemoEmp = String(empresaId).startsWith('demo-');
    list = list.filter(
      (s) =>
        String(s.empresa_id) === String(empresaId) ||
        (isDemoEmp && String(s.empresa_id).startsWith('demo-'))
    );
  }
  if (onlyOpen) {
    list = list.filter((s) => s.estado === 'abierto');
  }
  return list;
}

export async function createOpenShift(payload) {
  const newShift = {
    id: `turno-${Date.now()}`,
    empresa_id: String(payload.empresa_id || 'demo-empresa-b2b-01'),
    empresa_nombre: payload.empresa_nombre || 'Empresa B2B',
    titulo_servicio: payload.titulo_servicio || 'Requerimiento Operativo de Guía',
    fecha_servicio: payload.fecha_servicio || new Date().toISOString().split('T')[0],
    hora_citacion: payload.hora_citacion || '08:30',
    punto_encuentro: payload.punto_encuentro || 'Lobby Hotel / Punto a coordinar',
    region: payload.region || 'Metropolitana',
    idioma_requerido: payload.idioma_requerido || 'Español',
    nivel_requerido: payload.nivel_requerido || 'Full',
    cantidad_pax: Number(payload.cantidad_pax || 10),
    tarifa_ofrecida: Number(payload.tarifa_ofrecida || 78000),
    es_sos: Boolean(payload.es_sos),
    descripcion_operativa: payload.descripcion_operativa || '',
    postulantes: [],
    estado: 'abierto',
    guia_asignado_id: null,
    guia_asignado_nombre: null,
    created_at: new Date().toISOString(),
  };

  const current = ensureDemoOpenShiftsSeeded();
  writeLS(LS_KEYS.TURNOS_ABIERTOS, [newShift, ...current]);

  if (!String(newShift.empresa_id).startsWith('demo-')) {
    try {
      await supabase.from('turnos_abiertos').insert([
        {
          empresa_id: newShift.empresa_id,
          empresa_nombre: newShift.empresa_nombre,
          titulo_servicio: newShift.titulo_servicio,
          fecha_servicio: newShift.fecha_servicio,
          hora_citacion: newShift.hora_citacion,
          punto_encuentro: newShift.punto_encuentro,
          region: newShift.region,
          idioma_requerido: newShift.idioma_requerido,
          nivel_requerido: newShift.nivel_requerido,
          cantidad_pax: newShift.cantidad_pax,
          tarifa_ofrecida: newShift.tarifa_ofrecida,
          es_sos: newShift.es_sos,
          descripcion_operativa: newShift.descripcion_operativa,
          postulantes: [],
          estado: 'abierto',
        },
      ]);
    } catch (e) {
      console.warn('Turno guardado en local:', e);
    }
  }

  return newShift;
}

export async function applyToOpenShift(shiftId, guideInfo) {
  const list = ensureDemoOpenShiftsSeeded();
  let updatedShift = null;

  const nextList = list.map((s) => {
    if (String(s.id) === String(shiftId)) {
      const currentApplicants = Array.isArray(s.postulantes) ? s.postulantes : [];
      const already = currentApplicants.some(
        (p) => String(p.guia_id) === String(guideInfo.guia_id)
      );
      const nextApplicants = already
        ? currentApplicants.map((p) =>
            String(p.guia_id) === String(guideInfo.guia_id)
              ? { ...p, ...guideInfo, postulado_at: p.postulado_at || new Date().toISOString() }
              : p
          )
        : [
            ...currentApplicants,
            {
              guia_id: String(guideInfo.guia_id),
              guia_nombre: guideInfo.guia_nombre || 'Guía Verificado',
              guia_codigo: guideInfo.guia_codigo || 'PRO',
              guia_nivel: guideInfo.guia_nivel || 'full',
              guia_idiomas: guideInfo.guia_idiomas || ['Español'],
              guia_email: guideInfo.guia_email || '',
              guia_telefono: guideInfo.guia_telefono || '',
              comentario: guideInfo.comentario || '¡Estoy disponible con equipo y documentación al día!',
              postulado_at: new Date().toISOString(),
            },
          ];
      updatedShift = { ...s, postulantes: nextApplicants };
      return updatedShift;
    }
    return s;
  });

  writeLS(LS_KEYS.TURNOS_ABIERTOS, nextList);

  if (updatedShift && !String(updatedShift.id).startsWith('demo-')) {
    try {
      await supabase
        .from('turnos_abiertos')
        .update({ postulantes: updatedShift.postulantes })
        .eq('id', updatedShift.id);
    } catch (e) {
      console.warn('Postulación guardada localmente:', e);
    }
  }

  return updatedShift;
}

export async function assignOpenShiftGuide(shiftId, applicant, assignedBy = 'empresa') {
  const list = ensureDemoOpenShiftsSeeded();
  let assignedShift = null;

  const nextList = list.map((s) => {
    if (String(s.id) === String(shiftId)) {
      assignedShift = {
        ...s,
        estado: 'asignado',
        guia_asignado_id: applicant.guia_id,
        guia_asignado_nombre: applicant.guia_nombre,
        asignado_por: assignedBy,
        asignado_at: new Date().toISOString(),
      };
      return assignedShift;
    }
    return s;
  });

  writeLS(LS_KEYS.TURNOS_ABIERTOS, nextList);

  if (assignedShift && !String(assignedShift.id).startsWith('demo-')) {
    try {
      await supabase
        .from('turnos_abiertos')
        .update({
          estado: 'asignado',
          guia_asignado_id: applicant.guia_id,
          guia_asignado_nombre: applicant.guia_nombre,
        })
        .eq('id', assignedShift.id);
    } catch (e) {
      console.warn('Estado asignado guardado en local:', e);
    }
  }

  // Si se asigna, también creamos la Orden de Servicio en el mapa para que aparezca en Mis Reservas
  if (assignedShift) {
    const newResId = `demo-res-sos-${Date.now()}`;
    await saveServiceOrderMeta(newResId, {
      disponibilidad_id: newResId,
      guia_id: applicant.guia_id,
      guia_nombre: applicant.guia_nombre,
      guia_codigo: applicant.guia_codigo || 'PRO:B2B',
      guia_nivel: applicant.guia_nivel || (assignedShift.nivel_requerido ? assignedShift.nivel_requerido.toLowerCase() : 'full'),
      empresa_id: assignedShift.empresa_id,
      empresa_nombre: assignedShift.empresa_nombre,
      fecha: assignedShift.fecha_servicio,
      nombre_servicio: assignedShift.titulo_servicio,
      hora_citacion: assignedShift.hora_citacion,
      punto_encuentro: assignedShift.punto_encuentro,
      cantidad_pax: assignedShift.cantidad_pax,
      idioma_operacion: assignedShift.idioma_requerido,
      datos_transporte: 'Coordinado por Empresa B2B',
      observaciones_operativas: assignedShift.descripcion_operativa,
      tarifa_servicio: assignedShift.tarifa_ofrecida,
      estado_pago_empresa: 'pendiente_pago',
      confirmado_24h_guia: true,
      confirmado_24h_at: new Date().toISOString(),
    });
  }

  return assignedShift;
}

export async function adminAssignOpenShiftGuide(shiftId, guideId, guideData = {}) {
  const applicantInfo = {
    guia_id: String(guideId),
    guia_nombre: guideData.nombre || guideData.guia_nombre || 'Guía Asignado por Admin',
    guia_codigo: guideData.codigo || guideData.guia_codigo || 'GUIA-ADMIN',
    guia_nivel: guideData.tipo || guideData.guia_nivel || 'full',
    guia_idiomas: guideData.idiomas || guideData.guia_idiomas || ['Español'],
  };
  return await assignOpenShiftGuide(shiftId, applicantInfo, 'admin');
}

export async function cancelOpenShift(shiftId) {
  const list = ensureDemoOpenShiftsSeeded();
  let cancelledShift = null;

  const nextList = list.map((s) => {
    if (String(s.id) === String(shiftId)) {
      cancelledShift = {
        ...s,
        estado: 'cancelado',
        cancelado_at: new Date().toISOString(),
      };
      return cancelledShift;
    }
    return s;
  });

  writeLS(LS_KEYS.TURNOS_ABIERTOS, nextList);

  if (cancelledShift && !String(cancelledShift.id).startsWith('demo-')) {
    try {
      await supabase
        .from('turnos_abiertos')
        .update({ estado: 'cancelado' })
        .eq('id', cancelledShift.id);
    } catch (e) {
      console.warn('Turno cancelado en local:', e);
    }
  }

  return cancelledShift;
}

// =========================================================================
// 6. GUÍAS FAVORITOS Y PLANTILLAS DE LA EMPRESA B2B
// =========================================================================

export function getFavoriteGuides(empresaId) {
  const map = readLS(LS_KEYS.FAVORITOS_EMPRESA, {});
  return Array.isArray(map[String(empresaId)]) ? map[String(empresaId)] : [];
}

export function toggleFavoriteGuide(empresaId, guiaId) {
  const map = readLS(LS_KEYS.FAVORITOS_EMPRESA, {});
  const key = String(empresaId);
  const current = Array.isArray(map[key]) ? map[key] : [];
  const gKey = String(guiaId);
  const next = current.includes(gKey)
    ? current.filter((id) => id !== gKey)
    : [...current, gKey];
  map[key] = next;
  writeLS(LS_KEYS.FAVORITOS_EMPRESA, map);
  return next;
}

export function getCompanyTourTemplates(empresaId) {
  const map = readLS(LS_KEYS.PLANTILLAS_EMPRESA, {});
  const custom = Array.isArray(map[String(empresaId)]) ? map[String(empresaId)] : [];
  return [...DEFAULT_TOUR_TEMPLATES, ...custom];
}

export function saveCompanyTourTemplate(empresaId, template) {
  const map = readLS(LS_KEYS.PLANTILLAS_EMPRESA, {});
  const key = String(empresaId);
  const current = Array.isArray(map[key]) ? map[key] : [];
  const newTpl = {
    id: `tpl-custom-${Date.now()}`,
    nombre_plantilla: template.nombre_plantilla || template.nombre_servicio || 'Ruta Frecuente',
    nombre_servicio: template.nombre_servicio || '',
    hora_citacion: template.hora_citacion || '08:30',
    punto_encuentro: template.punto_encuentro || '',
    cantidad_pax: Number(template.cantidad_pax || 10),
    idioma_operacion: template.idioma_operacion || 'Español',
    datos_transporte: template.datos_transporte || '',
    observaciones_operativas: template.observaciones_operativas || '',
  };
  map[key] = [newTpl, ...current];
  writeLS(LS_KEYS.PLANTILLAS_EMPRESA, map);
  return [...DEFAULT_TOUR_TEMPLATES, ...map[key]];
}

export function getCompanyBillingProfile(empresaId, fallbackData = {}) {
  const map = readLS(LS_KEYS.PERFIL_EMPRESA, {});
  const saved = map[String(empresaId)] || {};
  return {
    nombre_empresa:
      saved.nombre_empresa || fallbackData.nombre_empresa || 'Andes Trails DMC (Empresa Prueba)',
    rut_empresa: saved.rut_empresa || fallbackData.rut_empresa || '76.543.210-8',
    giro_empresa:
      saved.giro_empresa ||
      fallbackData.giro_empresa ||
      'Operador Mayorista de Turismo Receptivo y DMC',
    direccion_facturacion:
      saved.direccion_facturacion ||
      fallbackData.direccion_facturacion ||
      'Av. Nueva Providencia 2155, Of. 804, Providencia, Santiago',
    email_facturacion:
      saved.email_facturacion ||
      fallbackData.email_facturacion ||
      fallbackData.email ||
      'facturacion@andestrails.cl',
    contacto_operaciones:
      saved.contacto_operaciones ||
      fallbackData.contacto_operaciones ||
      fallbackData.contacto_nombre ||
      'Coordinación de Tráfico & Operaciones',
    telefono_operaciones:
      saved.telefono_operaciones || fallbackData.telefono_operaciones || '+56 9 8765 4321',
  };
}

export async function saveCompanyBillingProfile(empresaId, profileData) {
  const map = readLS(LS_KEYS.PERFIL_EMPRESA, {});
  map[String(empresaId)] = {
    ...(map[String(empresaId)] || {}),
    ...profileData,
    updated_at: new Date().toISOString(),
  };
  writeLS(LS_KEYS.PERFIL_EMPRESA, map);

  if (!String(empresaId).startsWith('demo-')) {
    try {
      await supabase
        .from('empresas')
        .update({
          nombre_empresa: profileData.nombre_empresa,
          rut_empresa: profileData.rut_empresa,
          giro_empresa: profileData.giro_empresa,
          direccion_facturacion: profileData.direccion_facturacion,
          email_facturacion: profileData.email_facturacion,
          contacto_operaciones: profileData.contacto_operaciones,
          telefono_operaciones: profileData.telefono_operaciones,
        })
        .eq('id', empresaId);
    } catch (e) {
      console.warn('Perfil de facturación guardado localmente:', e);
    }
  }

  return map[String(empresaId)];
}

// =========================================================================
// 7. EVALUACIÓN BIDIRECCIONAL (DEL GUÍA HACIA LA EMPRESA — SOLO ADMIN)
// =========================================================================

export function fetchGuideToCompanyReviews() {
  const current = readLS(LS_KEYS.EVAL_EMPRESAS, null);
  if (current) return current;

  const seed = [
    {
      id: 'eval-emp-demo-1',
      disponibilidad_id: 'demo-res-102',
      guia_id: 'demo-guia-pro-01',
      guia_nombre: 'Matías Valdivia (Guía Senior Demo)',
      empresa_id: 'demo-empresa-b2b-01',
      empresa_nombre: 'Andes Trails DMC (Empresa Prueba)',
      nombre_servicio: 'Ruta Patrimonial Valparaíso & Viñedos Casablanca',
      fecha_servicio: new Date(Date.now() - 3 * 86400000).toISOString().split('T')[0],
      nota_logistica: 5,
      nota_trato: 5,
      nota_informacion: 5,
      promedio: 5.0,
      comentario_privado:
        'Excelente agencia: enviaron el manifiesto de pasajeros y contacto del chofer con 48 hrs de anticipación. Transporte impecable.',
      created_at: new Date(Date.now() - 2 * 86400000).toISOString(),
    },
  ];
  writeLS(LS_KEYS.EVAL_EMPRESAS, seed);
  return seed;
}

export async function submitGuideToCompanyReview(payload) {
  const nLog = Number(payload.nota_logistica || 5);
  const nTrato = Number(payload.nota_trato || 5);
  const nInfo = Number(payload.nota_informacion || 5);
  const promedio = Number(((nLog + nTrato + nInfo) / 3).toFixed(2));

  const newReview = {
    id: `eval-emp-${Date.now()}`,
    disponibilidad_id: String(payload.disponibilidad_id || ''),
    guia_id: String(payload.guia_id || ''),
    guia_nombre: payload.guia_nombre || 'Guía Verificado',
    empresa_id: String(payload.empresa_id || ''),
    empresa_nombre: payload.empresa_nombre || 'Agencia B2B',
    nombre_servicio: payload.nombre_servicio || 'Servicio Operativo',
    fecha_servicio: payload.fecha_servicio || new Date().toISOString().split('T')[0],
    nota_logistica: nLog,
    nota_trato: nTrato,
    nota_informacion: nInfo,
    promedio,
    comentario_privado: payload.comentario_privado || '',
    created_at: new Date().toISOString(),
  };

  const current = fetchGuideToCompanyReviews();
  writeLS(LS_KEYS.EVAL_EMPRESAS, [newReview, ...current]);

  if (!String(payload.guia_id).startsWith('demo-')) {
    try {
      await supabase.from('evaluaciones_empresas_internas').insert([newReview]);
    } catch (e) {
      console.warn('Evaluación interna guardada en local:', e);
    }
  }

  return newReview;
}

// =========================================================================
// 8. GENERADOR DE LINK OFICIAL GOOGLE CALENDAR PARA EL GUÍA / AGENCIA
// =========================================================================

export function buildGoogleCalendarUrl({
  titulo,
  fecha,
  horaCitacion = '08:00',
  puntoEncuentro = '',
  agenciaNombre = '',
  cantidadPax = 1,
  idioma = 'Español',
  datosTransporte = '',
  observaciones = '',
}) {
  const cleanDate = String(fecha || new Date().toISOString().split('T')[0]).replace(/-/g, '');
  const [hh = '08', mm = '00'] = String(horaCitacion || '08:00').split(':');
  const startHour = String(hh).padStart(2, '0');
  const startMin = String(mm).padStart(2, '0');
  const endHourNum = Math.min(23, Number(startHour) + 8);
  const endHour = String(endHourNum).padStart(2, '0');

  const datesParam = `${cleanDate}T${startHour}${startMin}00/${cleanDate}T${endHour}${startMin}00`;
  const details = [
    `Operación Oficial Guía a la Carta`,
    `Agencia / Empresa: ${agenciaNombre || 'Cliente B2B'}`,
    `Hora de Citación: ${horaCitacion} hrs`,
    `Punto de Encuentro: ${puntoEncuentro || 'Confirmar en plataforma'}`,
    `Pasajeros: ${cantidadPax} pax | Idioma: ${idioma}`,
    datosTransporte ? `Transporte: ${datosTransporte}` : '',
    observaciones ? `Briefing Operativo: ${observaciones}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `[Guía a la Carta] ${titulo || 'Servicio Guiado B2B'}`,
    dates: datesParam,
    location: puntoEncuentro || 'Chile',
    details,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export const TIPOS_APOYO_EXPERIENCIA = [
  {
    id: 'guias',
    titulo: 'Guías de Apoyo / Co-Guía o Relevo',
    icono: 'Users',
    badge: 'Guías & Relevo',
    descripcion:
      'Segundo guía para grupos grandes (ratio SERNATUR), co-guía bilingüe, asistente junior o reemplazo por imprevisto.',
  },
  {
    id: 'transporte',
    titulo: 'Transporte de Pasajeros / Traslados',
    icono: 'Truck',
    badge: 'Transporte',
    descripcion:
      'Van de turismo (H1, Sprinter), minibús, transfer aeropuerto, chofer profesional A2/A3 o 4x4 de montaña.',
  },
  {
    id: 'tickets',
    titulo: 'Compra y Gestión de Tickets / Entradas',
    icono: 'Ticket',
    badge: 'Entradas & Tickets',
    descripcion:
      'Gestión y compra anticipada de accesos a Parques Nacionales (CONAF / ASPicket), teleféricos, viñedos o museos.',
  },
  {
    id: 'rental',
    titulo: 'Rental de Equipamiento Técnico',
    icono: 'Backpack',
    badge: 'Rental Técnico',
    descripcion:
      'Bastones de trekking, crampones, cascos, raquetas de nieve, radios VHF/UHF, GPS satelital InReach o carpas.',
  },
  {
    id: 'alimentacion',
    titulo: 'Alimentación y Box Lunch de Marcha',
    icono: 'Utensils',
    badge: 'Alimentación',
    descripcion:
      'Raciones de marcha energéticas, box lunch de alta montaña, snacks y dietas especiales (vegano, celíaco, vegetariano).',
  },
  {
    id: 'restaurantes',
    titulo: 'Restaurantes y Convenios Gastronómicos',
    icono: 'Store',
    badge: 'Gastronomía',
    descripcion:
      'Reserva de mesas para grupos de turistas, paradas gastronómicas típicas y menús concertados con tarifa preferencial.',
  },
  {
    id: 'tercerizar',
    titulo: 'Tercerizar Experiencia Vendida',
    icono: 'RefreshCw',
    badge: 'Tercerización',
    descripcion:
      '¿Vendiste un tour pero tienes tope de fecha, salud o imprevisto? Guía a la Carta lo opera con guías certificados.',
  },
  {
    id: 'otros',
    titulo: 'Otros Servicios y Logística Especial',
    icono: 'HelpCircle',
    badge: 'Logística Especial',
    descripcion:
      'Permisos CONAF / municipales, ambulancia o retén de rescate SOS, seguros complementarios o requerimientos a medida.',
  },
];

export async function fetchGuideSupportRequests({ guiaId = null } = {}) {
  let list = readLS(LS_KEYS.SOLICITUDES_APOYO, []);

  // Intentar sincronizar con Supabase si existe tabla
  try {
    let query = supabase
      .from('solicitudes_apoyo_guia')
      .select('*')
      .order('created_at', { ascending: false });
    if (guiaId) {
      query = query.eq('guia_id', String(guiaId));
    }
    const { data, error } = await query;
    if (!error && data && data.length > 0) {
      // Combinar con los guardados localmente evitando duplicados
      const idsSupabase = new Set(data.map((d) => d.id));
      const localsOnly = list.filter((l) => !idsSupabase.has(l.id));
      list = [...data, ...localsOnly];
      writeLS(LS_KEYS.SOLICITUDES_APOYO, list);
    }
  } catch {
    // Si la tabla aún no existe o hay offline, seguimos con localStorage
  }

  if (guiaId) {
    list = list.filter((item) => String(item.guia_id) === String(guiaId));
  }

  return list;
}

export async function createGuideSupportRequest(payload) {
  const newRequest = {
    id: `apoyo-${Date.now()}`,
    codigo_seguimiento: `APO-${Math.floor(1000 + Math.random() * 9000)}`,
    guia_id: String(payload.guia_id || ''),
    guia_nombre: payload.guia_nombre || 'Guía Titular',
    guia_codigo_pro: payload.guia_codigo_pro || '',
    guia_telefono: payload.guia_telefono || '',
    guia_email: payload.guia_email || '',
    tipos_apoyo: Array.isArray(payload.tipos_apoyo) ? payload.tipos_apoyo : [payload.tipo_apoyo || 'otros'],
    servicio_id: payload.servicio_id || null,
    nombre_servicio: payload.nombre_servicio || 'Servicio o Tour Personalizado',
    fecha_servicio: payload.fecha_servicio || new Date().toISOString().split('T')[0],
    hora_requerida: payload.hora_requerida || '08:30',
    region: payload.region || 'Metropolitana',
    lugar_detalle: payload.lugar_detalle || '',
    cantidad_pax: Number(payload.cantidad_pax || 1),
    nivel_urgencia: payload.nivel_urgencia || 'normal', // 'normal' | 'moderada' | 'urgente' | 'sos'
    presupuesto_estimado: payload.presupuesto_estimado ? Number(payload.presupuesto_estimado) : null,
    detalles: payload.detalles || '',
    estado: 'recibida', // 'recibida' | 'en_gestion' | 'confirmada' | 'cancelada'
    respuesta_operaciones: 'Tu solicitud ha sido recibida por la mesa operativa de Guía a la Carta. Un coordinador revisará la disponibilidad de flota, guías y proveedores asociados para enviarte la propuesta.',
    created_at: new Date().toISOString(),
  };

  const current = readLS(LS_KEYS.SOLICITUDES_APOYO, []);
  const updated = [newRequest, ...current];
  writeLS(LS_KEYS.SOLICITUDES_APOYO, updated);

  try {
    await supabase.from('solicitudes_apoyo_guia').insert([newRequest]);
  } catch (err) {
    console.info('Guardado local de solicitud de apoyo activo:', err);
  }

  return newRequest;
}

export async function updateGuideSupportRequestStatus(requestId, status, updates = {}) {
  const current = readLS(LS_KEYS.SOLICITUDES_APOYO, []);
  const updated = current.map((req) => {
    if (req.id === requestId) {
      return {
        ...req,
        estado: status,
        ...updates,
        updated_at: new Date().toISOString(),
      };
    }
    return req;
  });
  writeLS(LS_KEYS.SOLICITUDES_APOYO, updated);

  try {
    await supabase
      .from('solicitudes_apoyo_guia')
      .update({ estado: status, ...updates, updated_at: new Date().toISOString() })
      .eq('id', requestId);
  } catch {
    // Graceful fallback
  }

  return updated.find((r) => r.id === requestId);
}

export async function deleteGuideSupportRequest(requestId) {
  const current = readLS(LS_KEYS.SOLICITUDES_APOYO, []);
  const updated = current.filter((r) => r.id !== requestId);
  writeLS(LS_KEYS.SOLICITUDES_APOYO, updated);

  try {
    await supabase.from('solicitudes_apoyo_guia').delete().eq('id', requestId);
  } catch {
    // Graceful fallback
  }

  return true;
}

