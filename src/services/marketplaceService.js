// ============================================================================
// PASO 6 (TANDA 1) — MARKETPLACE CONECTADO AL FLUJO REAL
// Solicitudes de servicio, aceptación del guía con SLA, línea de tiempo,
// búsqueda de guías por fecha, escudo anti-bypass y COBRO:
//   • Empresas registradas  -> cobro semanal acumulado (lunes a lunes) con
//                              3 días de gracia; luego quedan bloqueadas.
//   • No registradas / particulares -> cobro anticipado (Webpay).
// Persistencia: localStorage como respaldo (igual que Pasos 3-5) + intento de
// espejo en Supabase (tablas en setup_paso6_marketplace.sql).
// ============================================================================

import { supabase } from './supabase';
import { TEST_DEMO_ACCOUNTS } from './authService';
import {
  PUBLIC_GUIDE_COLUMNS,
  PUBLIC_GUIDE_FALLBACK_COLUMNS,
  PUBLIC_STUDENT_FALLBACK_COLUMNS,
  formatProtectedGuideName,
  getOfficialGuideCode,
  validatePublicTextNoContact,
  analyzeAndRecordChatBypassAlert,
} from './profileService';
import {
  TARIFAS_REFERENCIALES_B2B,
  saveServiceOrderMeta,
  removeServiceOrderMeta,
  createB2BPaymentReceipt,
  updateB2BPaymentStatusAdmin,
  createOpenShift,
} from './operationsService';

const LS = {
  SOLICITUDES: 'gc_m6_solicitudes_v1',
  PAGOS_CICLO: 'gc_m6_pagos_ciclo_v1',
  DESBLOQUEOS: 'gc_m6_desbloqueos_v1',
  CONFIG: 'gc_m6_config_v1',
  FAKE_TODAY: 'gc_m6_fake_today_v1',
};

// ----------------------------------------------------------------------------
// Utilidades de almacenamiento y fechas (todas las fechas viajan como YYYY-MM-DD)
// ----------------------------------------------------------------------------

function readLS(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeLS(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn('No se pudo guardar en localStorage:', key, e);
  }
}

function parseISO(dateStr) {
  return new Date(`${dateStr}T12:00:00Z`);
}

export function addDaysISO(dateStr, n) {
  const d = parseISO(dateStr);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** "Hoy" local (permite simular otra fecha desde Admin para probar el bloqueo). */
export function getToday() {
  const fake = readLS(LS.FAKE_TODAY, null);
  if (fake) return fake;
  return new Date().toLocaleDateString('en-CA');
}

export function getFakeToday() {
  return readLS(LS.FAKE_TODAY, null);
}

export function setFakeToday(dateStr) {
  if (!dateStr) localStorage.removeItem(LS.FAKE_TODAY);
  else writeLS(LS.FAKE_TODAY, dateStr);
}

export function formatCLP(n) {
  return `$${Math.round(Number(n) || 0).toLocaleString('es-CL')}`;
}

export function formatFechaLarga(dateStr) {
  if (!dateStr) return '';
  return parseISO(dateStr).toLocaleDateString('es-CL', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function buildDateRange(inicio, fin, maxDias = 21) {
  if (!inicio) return [];
  const last = fin && fin >= inicio ? fin : inicio;
  const out = [];
  let cursor = inicio;
  while (cursor <= last && out.length < maxDias) {
    out.push(cursor);
    cursor = addDaysISO(cursor, 1);
  }
  return out;
}

// ----------------------------------------------------------------------------
// Configuración comercial (editable desde /admin)
// ----------------------------------------------------------------------------

export const DEFAULT_MARKETPLACE_CONFIG = {
  fee_pct: 18, // % de Guía a la Carta incluido dentro de la tarifa total
  sla_horas_aceptacion: 12, // plazo del guía para responder
  sla_horas_sos: 2, // plazo para solicitudes SOS
  plazo_pago_anticipado_horas: 24, // tras aceptar, el cliente no registrado debe pagar
  gracia_dias_cobro: 3, // gracia tras el cierre semanal (lunes)
  // Tarifas referenciales por día para servicios sin nivel de guía. CONFIRMAR con dirección comercial.
  tarifas_tipo: { driveplus: 65000, giras: 90000 },
};

export function getMarketplaceConfig() {
  const saved = readLS(LS.CONFIG, {});
  return {
    ...DEFAULT_MARKETPLACE_CONFIG,
    ...saved,
    tarifas_tipo: { ...DEFAULT_MARKETPLACE_CONFIG.tarifas_tipo, ...(saved.tarifas_tipo || {}) },
  };
}

export function saveMarketplaceConfig(updates) {
  const merged = { ...getMarketplaceConfig(), ...updates };
  writeLS(LS.CONFIG, merged);
  return merged;
}

// ----------------------------------------------------------------------------
// Catálogo de tipos de servicio
// ----------------------------------------------------------------------------

export const TIPOS_SERVICIO = [
  {
    id: 'guiado',
    icon: '🧭',
    label: 'Guiado profesional',
    desc: 'Guía titular certificado para tours, excursiones o city tours (1 o más días).',
    usaNivel: true,
  },
  {
    id: 'circuito',
    icon: '🏔️',
    label: 'Circuito multi-día',
    desc: 'Operación de varios días consecutivos con el mismo guía (Torres del Paine, norte, sur…).',
    usaNivel: true,
    multiDia: true,
  },
  {
    id: 'sos',
    icon: '🚨',
    label: 'Guía SOS (urgente)',
    desc: 'Reemplazo o refuerzo inmediato. Se publica en la Bolsa de Turnos y Administración asigna.',
    usaNivel: true,
    urgente: true,
  },
  {
    id: 'driveplus',
    icon: '🚐',
    label: 'DrivePlus+ (conductor)',
    desc: 'Conductores especializados para operar junto a guías o de forma independiente.',
    usaNivel: false,
  },
  {
    id: 'giras',
    icon: '🎒',
    label: 'Coordinación de Giras',
    desc: 'Coordinadores jóvenes para giras de estudio y viajes escolares (24/7).',
    usaNivel: false,
    multiDia: true,
  },
];

export function getTipoServicio(id) {
  return TIPOS_SERVICIO.find((t) => t.id === id) || TIPOS_SERVICIO[0];
}

// ----------------------------------------------------------------------------
// Precio (N2): la tarifa pública YA incluye el fee de la plataforma; se desglosa
// para dar transparencia (honorario del guía vs. fee Guía a la Carta).
// ----------------------------------------------------------------------------

export function getDailyPublicPrice({ tipo, nivel, precioServicio }) {
  if (precioServicio && Number(precioServicio) > 0) return Number(precioServicio);
  const cfg = getMarketplaceConfig();
  const t = getTipoServicio(tipo);
  if (!t.usaNivel) return Number(cfg.tarifas_tipo[tipo] || TARIFAS_REFERENCIALES_B2B.full.monto);
  const key = String(nivel || 'full').toLowerCase();
  return (TARIFAS_REFERENCIALES_B2B[key] || TARIFAS_REFERENCIALES_B2B.full).monto;
}

/**
 * @param {{precioDia:number, dias:number, feePct?:number, recargos?:Array<{label:string, monto:number}>}} p
 * `recargos` queda listo para las tarifas dinámicas de la Tanda 2 (temporada, feriados, etc.).
 */
export function computePricing({ precioDia, dias, feePct, recargos = [] }) {
  const pct = Number(feePct ?? getMarketplaceConfig().fee_pct);
  const subtotal = Math.round(Number(precioDia || 0) * Number(dias || 0));
  const totalRecargos = recargos.reduce((a, r) => a + Number(r.monto || 0), 0);
  const total = subtotal + totalRecargos;
  const honorarioGuia = Math.round(total / (1 + pct / 100));
  return {
    precio_dia: Number(precioDia || 0),
    dias: Number(dias || 0),
    subtotal,
    recargos,
    total_recargos: totalRecargos,
    total,
    fee_pct: pct,
    honorario_guia: honorarioGuia,
    fee_plataforma: total - honorarioGuia,
  };
}

// ----------------------------------------------------------------------------
// Modo de cobro (regla comercial acordada)
// ----------------------------------------------------------------------------

/** Empresa registrada = sesión con rol 'empresa' -> cobro semanal. El resto -> anticipado. */
export function getBillingMode(session) {
  return session && session.role === 'empresa' && session.id ? 'semanal' : 'anticipado';
}

// ----------------------------------------------------------------------------
// Solicitudes: lectura/escritura
// ----------------------------------------------------------------------------

export function getSolicitudes() {
  return readLS(LS.SOLICITUDES, []);
}

function saveSolicitudes(list) {
  writeLS(LS.SOLICITUDES, list);
}

export function getSolicitudById(id) {
  return getSolicitudes().find((s) => String(s.id) === String(id)) || null;
}

function nowISO() {
  return new Date().toISOString();
}

function newSolicitudId() {
  return `SOL-${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

function pushTimeline(sol, estado, actor, nota = '') {
  sol.timeline = [...(sol.timeline || []), { estado, actor, nota, at: nowISO() }];
  sol.updated_at = nowISO();
  return sol;
}

function persist(sol) {
  const list = getSolicitudes();
  const idx = list.findIndex((s) => String(s.id) === String(sol.id));
  if (idx >= 0) list[idx] = sol;
  else list.unshift(sol);
  saveSolicitudes(list);
  mirrorToSupabase(sol);
  return sol;
}

// Espejo en Supabase (persiste todas las columnas compatibles con public.solicitudes_servicio)
async function mirrorToSupabase(sol) {
  try {
    if (!sol || String(sol.id || '').startsWith('DEMO-')) return;
    const row = {
      id: sol.id,
      folio: sol.folio || sol.id,
      tipo_servicio: sol.tipo_servicio || 'guiado',
      servicio_id: sol.servicio_id || null,
      servicio_titulo: sol.servicio_titulo || getTipoServicio(sol.tipo_servicio).label,
      guia_id: sol.guia_id || null,
      guia_nombre_publico: sol.guia_nombre_publico || '',
      guia_codigo: sol.guia_codigo || '',
      nivel_guia: sol.nivel_guia || 'full',
      solicitante_tipo: sol.solicitante_tipo || 'empresa_no_registrada',
      empresa_id: sol.empresa_id || null,
      empresa_nombre: sol.empresa_nombre || '',
      contacto_nombre: sol.contacto_nombre || 'Solicitante',
      email: sol.email || '',
      telefono: sol.telefono || '',
      rut: sol.rut || '',
      region: sol.region || 'Metropolitana',
      fecha_inicio: sol.fechas?.[0] || getToday(),
      fecha_fin: sol.fechas?.[sol.fechas.length - 1] || sol.fechas?.[0] || getToday(),
      fechas: sol.fechas || [],
      hora_citacion: sol.hora_citacion || '08:30',
      punto_encuentro: sol.punto_encuentro || '',
      pax: Number(sol.pax || 1),
      idioma: sol.idioma || 'Español',
      briefing: sol.briefing || '',
      modo_cobro: sol.modo_cobro || 'anticipado',
      precio: sol.precio || {},
      total: sol.precio?.total || 0,
      estado: sol.estado,
      sla_vence_at: sol.sla_expira_at || null,
      sla_expira_at: sol.sla_expira_at || null,
      contraoferta: sol.contraoferta || null,
      pago: sol.pago || null,
      solicitud_cancelacion: sol.solicitud_cancelacion || null,
      timeline: sol.timeline || [],
      datos: sol,
      updated_at: sol.updated_at || nowISO(),
    };
    await supabase.from('solicitudes_servicio').upsert([row]);
  } catch {
    // Silencioso: el respaldo local ya contiene la información.
  }
}

/**
 * Sincroniza solicitudes desde Supabase hacia localStorage para operación multi-dispositivo.
 */
export async function syncSolicitudesFromSupabase({ id = null, guiaId = null, empresaId = null } = {}) {
  const localList = getSolicitudes();
  try {
    let query = supabase
      .from('solicitudes_servicio')
      .select('*')
      .order('created_at', { ascending: false });

    if (id) query = query.eq('id', String(id));
    if (guiaId) query = query.eq('guia_id', String(guiaId));
    if (empresaId) query = query.eq('empresa_id', String(empresaId));

    const { data, error } = await query;
    if (error || !Array.isArray(data)) {
      return localList;
    }

    const mergedMap = new Map();
    localList.forEach((s) => mergedMap.set(String(s.id), s));

    data.forEach((row) => {
      const base = row.datos && typeof row.datos === 'object' ? row.datos : row;
      const reconstructed = {
        ...base,
        id: row.id || base.id,
        folio: row.folio || base.folio || row.id,
        tipo_servicio: row.tipo_servicio || base.tipo_servicio || 'guiado',
        servicio_id: row.servicio_id ?? base.servicio_id ?? null,
        servicio_titulo: row.servicio_titulo || base.servicio_titulo || '',
        guia_id: row.guia_id !== undefined ? row.guia_id : base.guia_id,
        guia_nombre_publico:
          row.guia_nombre_publico !== undefined && row.guia_nombre_publico !== null
            ? row.guia_nombre_publico
            : (base.guia_nombre_publico || ''),
        guia_codigo:
          row.guia_codigo !== undefined && row.guia_codigo !== null
            ? row.guia_codigo
            : (base.guia_codigo || ''),
        nivel_guia: row.nivel_guia || base.nivel_guia || 'full',
        fechas: Array.isArray(row.fechas) && row.fechas.length > 0 ? row.fechas : (base.fechas || []),
        precio:
          row.precio && typeof row.precio === 'object' && Object.keys(row.precio).length > 0
            ? row.precio
            : (base.precio || { total: Number(row.total || 0) }),
        estado: row.estado || base.estado || 'solicitada',
        contraoferta: row.contraoferta !== undefined ? row.contraoferta : (base.contraoferta || null),
        pago: row.pago || base.pago || { estado: 'pendiente', metodo: null, auth: null, pagado_at: null },
        solicitud_cancelacion:
          row.solicitud_cancelacion !== undefined
            ? row.solicitud_cancelacion
            : (base.solicitud_cancelacion || null),
        timeline:
          Array.isArray(row.timeline) && row.timeline.length > 0
            ? row.timeline
            : (base.timeline || []),
        sla_expira_at: row.sla_expira_at || row.sla_vence_at || base.sla_expira_at || null,
        created_at: row.created_at || base.created_at || nowISO(),
        updated_at: row.updated_at || base.updated_at || row.created_at || nowISO(),
      };

      const existing = mergedMap.get(String(reconstructed.id));
      if (!existing) {
        mergedMap.set(String(reconstructed.id), reconstructed);
      } else {
        const existingTs = new Date(existing.updated_at || existing.created_at || 0).getTime();
        const remoteTs = new Date(reconstructed.updated_at || reconstructed.created_at || 0).getTime();
        if (remoteTs >= existingTs) {
          mergedMap.set(String(reconstructed.id), reconstructed);
        }
      }
    });

    const mergedList = Array.from(mergedMap.values()).sort(
      (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
    );
    saveSolicitudes(mergedList);
    return mergedList;
  } catch {
    return localList;
  }
}

/** Estado "visible": una solicitud confirmada cuyas fechas ya pasaron se muestra como ejecutada. */
export function getEstadoVisible(sol) {
  if (!sol) return '';
  if (sol.estado === 'confirmada') {
    const ultima = (sol.fechas || []).slice(-1)[0];
    if (ultima && ultima < getToday()) return 'ejecutada';
  }
  return sol.estado;
}

export function buildBillingNote(sol) {
  if (!sol) return '';
  if (sol.modo_cobro === 'semanal') {
    const w = getBillingWeek(sol.fechas[0]);
    return `Se acumula en tu estado de cuenta semanal que cierra el ${formatFechaLarga(w.cierre)}.`;
  }
  return sol.pago?.estado === 'pagado'
    ? 'Pago anticipado recibido. Recibirás la Orden de Servicio con los datos operativos.'
    : 'Pendiente de pago anticipado.';
}

export const ESTADO_LABEL = {
  solicitada: 'Esperando respuesta del guía',
  contraoferta: 'Contrapropuesta del guía',
  aceptada: 'Aceptada · pendiente de pago',
  escalada: 'En asignación por Administración',
  confirmada: 'Confirmada',
  ejecutada: 'Ejecutada',
  rechazada: 'Rechazada por el guía',
  cancelada: 'Cancelada',
  expirada: 'Expirada',
};

// ----------------------------------------------------------------------------
// N10 — Escudo anti-bypass aplicado a TODO el checkout
// ----------------------------------------------------------------------------

export function validateCheckoutTexts(fields, { autorNombre = 'Solicitante', tipo = 'empresa' } = {}) {
  for (const f of fields) {
    const check = validatePublicTextNoContact(f.text, f.label);
    if (!check.valid) {
      // Alerta silenciosa en el Radar de /admin
      analyzeAndRecordChatBypassAlert({
        chatId: 'checkout-marketplace',
        autorTipo: tipo,
        autorNombre,
        tituloChat: `Solicitud de servicio · ${f.label}`,
        contenido: String(f.text || ''),
      });
      return {
        valid: false,
        reason: `${f.label}: no incluyas teléfonos, correos ni redes sociales. Toda la coordinación se realiza dentro de Guía a la Carta y el contacto se libera una vez confirmado el servicio.`,
      };
    }
  }
  return { valid: true };
}

// ----------------------------------------------------------------------------
// Crear solicitud
// ----------------------------------------------------------------------------

export async function createSolicitud(data, session) {
  const cfg = getMarketplaceConfig();
  const modo = getBillingMode(session);

  if (modo === 'semanal') {
    const lock = isCompanyBlocked(session.id);
    if (lock.blocked) {
      throw new Error(
        'Tu cuenta tiene un estado de cuenta semanal vencido. Regulariza el pago en tu Portal B2B para volver a solicitar servicios.'
      );
    }
  }

  const tipo = getTipoServicio(data.tipo_servicio);
  const fechas = buildDateRange(data.fecha_inicio, data.fecha_fin);
  if (fechas.length === 0) throw new Error('Debes indicar al menos una fecha de servicio.');

  const precioDia = getDailyPublicPrice({
    tipo: tipo.id,
    nivel: data.nivel_guia,
    precioServicio: data.precio_servicio,
  });
  const precio = computePricing({ precioDia, dias: fechas.length });

  const slaHoras = tipo.urgente ? cfg.sla_horas_sos : cfg.sla_horas_aceptacion;
  const sinGuia = !data.guia_id;

  const sol = {
    id: newSolicitudId(),
    created_at: nowISO(),
    updated_at: nowISO(),
    tipo_servicio: tipo.id,
    modo_cobro: modo,
    solicitante_tipo:
      modo === 'semanal' ? 'empresa_registrada' : data.solicitante_tipo || 'empresa_no_registrada',
    empresa_id: session?.role === 'empresa' ? session.id : null,
    empresa_nombre: data.empresa || session?.nombre_empresa || '',
    contacto_nombre: data.contacto_nombre || '',
    email: data.email || session?.email || '',
    telefono: data.telefono || '',
    rut: data.rut || '',
    servicio_id: data.servicio_id || null,
    servicio_titulo: data.servicio_titulo || '',
    guia_id: data.guia_id || null,
    guia_nombre_publico: data.guia_nombre_publico || '',
    guia_codigo: data.guia_codigo || '',
    nivel_guia: String(data.nivel_guia || 'full').toLowerCase(),
    region: data.region || '',
    fechas,
    hora_citacion: data.hora_citacion || '08:30',
    punto_encuentro: data.punto_encuentro || '',
    pax: Number(data.pax || 1),
    idioma: data.idioma || 'Español',
    briefing: data.briefing || '',
    precio,
    politicas_aceptadas_at: data.politicas_aceptadas ? nowISO() : null,
    sla_expira_at: new Date(Date.now() + slaHoras * 3600 * 1000).toISOString(),
    estado: 'solicitada',
    pago: { estado: 'pendiente', metodo: null, auth: null, pagado_at: null },
    timeline: [],
  };

  pushTimeline(
    sol,
    'solicitada',
    sol.empresa_nombre || 'Solicitante',
    `Solicitud creada (${fechas.length} ${fechas.length === 1 ? 'día' : 'días'}) · Modo de cobro: ${
      modo === 'semanal' ? 'acumulado semanal' : 'anticipado'
    }.`
  );

  if (tipo.urgente || sinGuia) {
    sol.estado = 'escalada';
    pushTimeline(
      sol,
      'escalada',
      'Sistema',
      tipo.urgente
        ? 'Solicitud SOS publicada en la Bolsa de Turnos. Administración asignará el guía.'
        : 'Sin guía específico: Administración asignará el mejor perfil disponible.'
    );
    if (tipo.urgente) {
      try {
        await createOpenShift({
          empresa_id: sol.empresa_id || `ext-${sol.id}`,
          empresa_nombre: sol.empresa_nombre || 'Solicitante externo',
          titulo_servicio: `[SOS] ${sol.servicio_titulo || 'Guía urgente'}`,
          fecha_servicio: fechas[0],
          hora_citacion: sol.hora_citacion,
          punto_encuentro: sol.punto_encuentro,
          region: sol.region || 'Metropolitana',
          idioma_requerido: sol.idioma,
          nivel_requerido: sol.nivel_guia,
          cantidad_pax: sol.pax,
          tarifa_ofrecida: Math.round(precio.honorario_guia / Math.max(1, fechas.length)),
          es_sos: true,
          descripcion_operativa: `Solicitud ${sol.id}. ${sol.briefing}`.trim(),
        });
      } catch (e) {
        console.warn('No se pudo publicar el turno SOS:', e);
      }
    }
  }

  persist(sol);
  return sol;
}

// ----------------------------------------------------------------------------
// Acciones del guía (N3) + SLA
// ----------------------------------------------------------------------------

/** Escala solicitudes sin respuesta y vence pagos anticipados. Llamar al cargar paneles. */
export function processSlaEscalations() {
  const cfg = getMarketplaceConfig();
  const list = getSolicitudes();
  let changed = false;
  const now = Date.now();

  list.forEach((sol) => {
    if (sol.estado === 'solicitada' && sol.sla_expira_at && new Date(sol.sla_expira_at).getTime() < now) {
      sol.estado = 'escalada';
      pushTimeline(
        sol,
        'escalada',
        'Sistema',
        `El guía no respondió dentro de ${cfg.sla_horas_aceptacion} h. Escalada a Administración para sugerir reemplazo.`
      );
      changed = true;
    }
    if (
      sol.estado === 'aceptada' &&
      sol.modo_cobro === 'anticipado' &&
      sol.pago?.vence_at &&
      new Date(sol.pago.vence_at).getTime() < now
    ) {
      sol.estado = 'expirada';
      pushTimeline(
        sol,
        'expirada',
        'Sistema',
        `No se recibió el pago anticipado dentro de ${cfg.plazo_pago_anticipado_horas} h. La reserva fue liberada.`
      );
      changed = true;
    }
  });

  if (changed) saveSolicitudes(list);
  return changed;
}

export function getSolicitudesForGuide(guiaId) {
  processSlaEscalations();
  return getSolicitudes().filter((s) => String(s.guia_id) === String(guiaId));
}

export function getSolicitudesForCompany(empresaId) {
  processSlaEscalations();
  return getSolicitudes().filter((s) => String(s.empresa_id) === String(empresaId));
}

async function createOperationalOrders(sol) {
  const perDay = Math.round(sol.precio.total / Math.max(1, sol.fechas.length));
  for (let i = 0; i < sol.fechas.length; i += 1) {
    const monto = i === sol.fechas.length - 1 ? sol.precio.total - perDay * (sol.fechas.length - 1) : perDay;
    await saveServiceOrderMeta(`demo-res-${sol.id}-${i}`, {
      solicitud_id: sol.id,
      guia_id: sol.guia_id,
      guia_nombre: sol.guia_nombre_publico,
      guia_codigo: sol.guia_codigo,
      guia_nivel: sol.nivel_guia,
      empresa_id: sol.empresa_id || `ext-${sol.id}`,
      empresa_nombre: sol.empresa_nombre,
      fecha: sol.fechas[i],
      nombre_servicio: sol.servicio_titulo || getTipoServicio(sol.tipo_servicio).label,
      hora_citacion: sol.hora_citacion,
      punto_encuentro: sol.punto_encuentro,
      cantidad_pax: sol.pax,
      idioma_operacion: sol.idioma,
      datos_transporte: 'Coordinado por el solicitante',
      observaciones_operativas: sol.briefing,
      tarifa_servicio: monto,
      estado_pago_empresa: sol.pago?.estado === 'pagado' ? 'pagado_verificado' : 'pendiente_pago',
    });
  }
}

async function removeOperationalOrders(sol) {
  for (let i = 0; i < (sol.fechas || []).length; i += 1) {
    removeServiceOrderMeta(`demo-res-${sol.id}-${i}`);
  }
}

/** Marca la solicitud como confirmada y genera las órdenes operativas (Check-in, boleta, etc.). */
async function confirmSolicitud(sol, actor, nota) {
  sol.estado = 'confirmada';
  pushTimeline(sol, 'confirmada', actor, nota);
  await createOperationalOrders(sol);
  return sol;
}

/**
 * accion: 'aceptar' | 'rechazar' | 'contraoferta'
 * Para empresas registradas (cobro semanal) la aceptación confirma de inmediato.
 * Para cobro anticipado queda "aceptada" con plazo de pago.
 */
export async function respondSolicitud(id, { accion, nota = '', fecha_alternativa = '', actor = 'Guía' }) {
  const cfg = getMarketplaceConfig();
  const sol = getSolicitudById(id);
  if (!sol) throw new Error('Solicitud no encontrada');

  if (accion === 'rechazar') {
    sol.estado = 'rechazada';
    pushTimeline(sol, 'rechazada', actor, nota || 'El guía no puede tomar esta fecha.');
    // Pasa a Administración para reemplazo
    sol.estado = 'escalada';
    pushTimeline(sol, 'escalada', 'Sistema', 'Administración buscará un guía de reemplazo.');
  } else if (accion === 'contraoferta') {
    if (!fecha_alternativa) throw new Error('Indica la fecha alternativa propuesta.');
    sol.estado = 'contraoferta';
    sol.contraoferta = {
      fecha_inicio: fecha_alternativa,
      fechas: buildDateRange(fecha_alternativa, addDaysISO(fecha_alternativa, sol.fechas.length - 1)),
      nota,
    };
    pushTimeline(sol, 'contraoferta', actor, `Propone mover el servicio al ${formatFechaLarga(fecha_alternativa)}. ${nota}`.trim());
  } else if (accion === 'aceptar') {
    pushTimeline(sol, 'aceptada', actor, nota || 'Solicitud aceptada.');
    if (sol.modo_cobro === 'semanal') {
      await confirmSolicitud(
        sol,
        'Sistema',
        'Servicio confirmado. Se acumulará en tu estado de cuenta semanal.'
      );
    } else {
      sol.estado = 'aceptada';
      sol.pago = {
        ...sol.pago,
        vence_at: new Date(Date.now() + cfg.plazo_pago_anticipado_horas * 3600 * 1000).toISOString(),
      };
    }
  }
  persist(sol);
  return sol;
}

/** El solicitante acepta o rechaza la fecha alternativa propuesta por el guía. */
export async function answerCounterOffer(id, accept) {
  const sol = getSolicitudById(id);
  if (!sol || sol.estado !== 'contraoferta') throw new Error('No hay contrapropuesta pendiente');
  if (!accept) {
    sol.estado = 'cancelada';
    pushTimeline(sol, 'cancelada', sol.empresa_nombre || 'Solicitante', 'Rechazó la fecha alternativa.');
    persist(sol);
    return sol;
  }
  sol.fechas = sol.contraoferta.fechas;
  pushTimeline(sol, 'aceptada', sol.empresa_nombre || 'Solicitante', 'Aceptó la nueva fecha propuesta por el guía.');
  if (sol.modo_cobro === 'semanal') {
    await confirmSolicitud(sol, 'Sistema', 'Servicio confirmado con la nueva fecha.');
  } else {
    const cfg = getMarketplaceConfig();
    sol.estado = 'aceptada';
    sol.pago = {
      ...sol.pago,
      vence_at: new Date(Date.now() + cfg.plazo_pago_anticipado_horas * 3600 * 1000).toISOString(),
    };
  }
  sol.contraoferta = null;
  persist(sol);
  return sol;
}

export async function cancelSolicitud(id, { actor = 'Solicitante', motivo = '' } = {}) {
  const sol = getSolicitudById(id);
  if (!sol) throw new Error('Solicitud no encontrada');
  const primera = sol.fechas?.[0];
  const horas = primera ? (parseISO(primera) - new Date()) / 3600000 : 999;

  if (sol.estado === 'confirmada' && horas < 48) {
    sol.solicitud_cancelacion = { motivo, at: nowISO(), estado: 'pendiente' };
    pushTimeline(sol, sol.estado, actor, 'Cancelación con menos de 48 h: enviada a Administración (puede aplicar cargo de gestión).');
    persist(sol);
    return { sol, pendienteAdmin: true };
  }
  await removeOperationalOrders(sol);
  sol.estado = 'cancelada';
  pushTimeline(sol, 'cancelada', actor, motivo || 'Cancelada por el solicitante.');
  persist(sol);
  return { sol, pendienteAdmin: false };
}

// ----------------------------------------------------------------------------
// Administración: crear solicitud para empresa registrada + asignar / reasignar
// ----------------------------------------------------------------------------

/**
 * Permite a Administración agendar y crear una solicitud directamente a nombre
 * de una empresa B2B registrada, con opción de asignar un guía de forma manual
 * e inmediata (confirmada), enviarla al guía para aceptación, o dejarla escalada.
 *
 * @param {object} data Campos de la solicitud (tipo_servicio, servicio_titulo, fecha_inicio, fecha_fin, hora_citacion, punto_encuentro, region, pax, idioma, nivel_guia, precio_dia, briefing, contacto_nombre, email, telefono, rut)
 * @param {{ empresa: object, guide?: object|null, modoAsignacion?: 'manual_confirmada'|'solicitar_guia'|'sin_guia', actor?: string }} options
 */
export async function adminCreateCompanySolicitud(
  data,
  { empresa, guide = null, modoAsignacion = 'manual_confirmada', actor = 'Administración' } = {}
) {
  if (!empresa?.id) throw new Error('Debes seleccionar una empresa registrada.');

  const cfg = getMarketplaceConfig();
  const tipo = getTipoServicio(data.tipo_servicio || 'guiado');
  const fechas = buildDateRange(data.fecha_inicio, data.fecha_fin);
  if (fechas.length === 0) throw new Error('Debes indicar al menos una fecha de servicio.');

  const nivelFinal = String(data.nivel_guia || guide?.nivel || 'full').toLowerCase();
  const precioDia =
    Number(data.precio_dia) > 0
      ? Number(data.precio_dia)
      : getDailyPublicPrice({
          tipo: tipo.id,
          nivel: nivelFinal,
          precioServicio: data.precio_servicio,
        });
  const precio = computePricing({ precioDia, dias: fechas.length });
  const slaHoras = tipo.urgente ? cfg.sla_horas_sos : cfg.sla_horas_aceptacion;

  const hasGuide = Boolean(guide?.id) && modoAsignacion !== 'sin_guia';

  const sol = {
    id: newSolicitudId(),
    created_at: nowISO(),
    updated_at: nowISO(),
    tipo_servicio: tipo.id,
    modo_cobro: 'semanal',
    solicitante_tipo: 'empresa_registrada',
    origen_admin: true,
    empresa_id: empresa.id,
    empresa_nombre: empresa.nombre_empresa || data.empresa || 'Empresa B2B',
    contacto_nombre: data.contacto_nombre || empresa.contacto_operaciones || empresa.contacto_nombre || '',
    email: data.email || empresa.email_facturacion || empresa.email || '',
    telefono: data.telefono || empresa.telefono_operaciones || empresa.telefono || '',
    rut: data.rut || empresa.rut_empresa || '',
    servicio_id: data.servicio_id || null,
    servicio_titulo: String(data.servicio_titulo || '').trim() || tipo.label,
    guia_id: hasGuide ? guide.id : null,
    guia_nombre_publico: hasGuide ? guide.nombre_publico || '' : '',
    guia_codigo: hasGuide ? guide.codigo || '' : '',
    nivel_guia: nivelFinal,
    region: data.region || empresa.region || 'Metropolitana',
    fechas,
    hora_citacion: data.hora_citacion || '08:30',
    punto_encuentro: String(data.punto_encuentro || '').trim() || 'Por coordinar con operaciones',
    pax: Number(data.pax || 1),
    idioma: data.idioma || 'Español',
    briefing: String(data.briefing || '').trim(),
    precio,
    politicas_aceptadas_at: nowISO(),
    sla_expira_at: new Date(Date.now() + slaHoras * 3600 * 1000).toISOString(),
    estado: 'solicitada',
    pago: { estado: 'pendiente', metodo: null, auth: null, pagado_at: null },
    timeline: [],
  };

  pushTimeline(
    sol,
    'solicitada',
    actor,
    `Solicitud creada manualmente desde Administración para ${sol.empresa_nombre} (${fechas.length} ${
      fechas.length === 1 ? 'día' : 'días'
    } · cobro semanal).`
  );

  if (hasGuide && modoAsignacion === 'manual_confirmada') {
    pushTimeline(
      sol,
      'aceptada',
      actor,
      `Administración asignó manualmente a ${sol.guia_nombre_publico} (${sol.guia_codigo}).`
    );
    await confirmSolicitud(
      sol,
      actor,
      'Servicio confirmado y agendado directamente desde Administración.'
    );
  } else if (hasGuide && modoAsignacion === 'solicitar_guia') {
    sol.estado = 'solicitada';
    pushTimeline(
      sol,
      'solicitada',
      actor,
      `Enviada al guía ${sol.guia_nombre_publico} (${sol.guia_codigo}) para su confirmación.`
    );
  } else {
    sol.estado = 'escalada';
    pushTimeline(
      sol,
      'escalada',
      actor,
      tipo.urgente
        ? 'Solicitud SOS creada desde Administración y publicada en Bolsa de Turnos.'
        : 'Solicitud creada sin guía asignado; pendiente de asignación manual en Administración.'
    );
    if (tipo.urgente) {
      try {
        await createOpenShift({
          empresa_id: sol.empresa_id,
          empresa_nombre: sol.empresa_nombre,
          titulo_servicio: `[SOS] ${sol.servicio_titulo}`,
          fecha_servicio: fechas[0],
          hora_citacion: sol.hora_citacion,
          punto_encuentro: sol.punto_encuentro,
          region: sol.region || 'Metropolitana',
          idioma_requerido: sol.idioma,
          nivel_requerido: sol.nivel_guia,
          cantidad_pax: sol.pax,
          tarifa_ofrecida: Math.round(precio.honorario_guia / Math.max(1, fechas.length)),
          es_sos: true,
          descripcion_operativa: `Solicitud ${sol.id}. ${sol.briefing}`.trim(),
        });
      } catch (e) {
        console.warn('No se pudo publicar el turno SOS:', e);
      }
    }
  }

  persist(sol);
  return sol;
}

export async function adminAssignGuide(id, guide, actor = 'Administración') {
  const sol = getSolicitudById(id);
  if (!sol) throw new Error('Solicitud no encontrada');
  await removeOperationalOrders(sol);
  sol.guia_id = guide.id;
  sol.guia_nombre_publico = guide.nombre_publico;
  sol.guia_codigo = guide.codigo;
  sol.nivel_guia = guide.nivel || sol.nivel_guia;
  pushTimeline(sol, 'aceptada', actor, `Administración asignó a ${guide.nombre_publico} (${guide.codigo}).`);
  if (sol.modo_cobro === 'semanal') {
    await confirmSolicitud(sol, 'Sistema', 'Servicio confirmado por asignación de Administración.');
  } else {
    const cfg = getMarketplaceConfig();
    sol.estado = 'aceptada';
    sol.pago = {
      ...sol.pago,
      vence_at: new Date(Date.now() + cfg.plazo_pago_anticipado_horas * 3600 * 1000).toISOString(),
    };
  }
  persist(sol);
  return sol;
}

export async function adminCancelSolicitud(id, nota = 'Cancelada por Administración') {
  const sol = getSolicitudById(id);
  if (!sol) return null;
  await removeOperationalOrders(sol);
  sol.estado = 'cancelada';
  sol.solicitud_cancelacion = sol.solicitud_cancelacion
    ? { ...sol.solicitud_cancelacion, estado: 'aprobada' }
    : null;
  pushTimeline(sol, 'cancelada', 'Administración', nota);
  persist(sol);
  return sol;
}

// ----------------------------------------------------------------------------
// Pago anticipado (no registrados / particulares)
// ----------------------------------------------------------------------------

export async function registerSolicitudPayment(id, { metodo, auth, buyOrder, amount }) {
  const sol = getSolicitudById(id);
  if (!sol) throw new Error('Solicitud no encontrada');
  if (sol.pago?.estado === 'pagado') return sol;
  sol.pago = {
    ...sol.pago,
    estado: 'pagado',
    metodo,
    auth,
    buy_order: buyOrder || null,
    monto: amount || sol.precio.total,
    pagado_at: nowISO(),
  };
  pushTimeline(sol, 'aceptada', 'Webpay', `Pago recibido (${formatCLP(sol.pago.monto)}) · Autorización ${auth || 's/n'}.`);
  await confirmSolicitud(sol, 'Sistema', 'Pago anticipado verificado. Servicio confirmado.');
  persist(sol);
  return sol;
}

// ----------------------------------------------------------------------------
// COBRO SEMANAL (lunes a lunes) + BLOQUEO CON 3 DÍAS DE GRACIA
// ----------------------------------------------------------------------------

/** Lunes (YYYY-MM-DD) de la semana que contiene `dateStr`. */
export function getMondayOf(dateStr) {
  const d = parseISO(dateStr);
  const dow = d.getUTCDay(); // 0 domingo … 6 sábado
  const diff = dow === 0 ? -6 : 1 - dow;
  return addDaysISO(dateStr, diff);
}

export function getBillingWeek(dateStr) {
  const cfg = getMarketplaceConfig();
  const inicio = getMondayOf(dateStr);
  const cierre = addDaysISO(inicio, 7); // el lunes siguiente = fecha de cobro
  return {
    id: inicio,
    inicio,
    cierre,
    vencimiento: cierre,
    bloqueo_desde: addDaysISO(cierre, cfg.gracia_dias_cobro + 1), // pasado el plazo + gracia
    ultimo_dia_gracia: addDaysISO(cierre, cfg.gracia_dias_cobro),
  };
}

function getPagosCiclo() {
  return readLS(LS.PAGOS_CICLO, {});
}

const WEEKLY_DEMO_CLEARED_KEY = 'gc_m6_weekly_demo_cleared_v1';

/** Inyecta 4 empresas de ejemplo con ciclos semanales confirmados (Mora, Gracia, Prórroga y Al Día). */
export function seedDemoWeeklyBillingData(force = false) {
  const existing = getSolicitudes();
  const hasWeeklyConfirmed = existing.some(
    (s) => s.modo_cobro === 'semanal' && ['confirmada', 'ejecutada'].includes(s.estado) && s.empresa_id
  );
  if (!force) {
    if (hasWeeklyConfirmed) return false;
    try {
      if (localStorage.getItem(WEEKLY_DEMO_CLEARED_KEY) === 'true') return false;
    } catch {
      // ignore
    }
  }

  try {
    localStorage.removeItem(WEEKLY_DEMO_CLEARED_KEY);
  } catch {
    // ignore
  }

  const baseToday = new Date().toLocaleDateString('en-CA');
  const mondayCur = getMondayOf(baseToday);
  const weekPrev1 = addDaysISO(mondayCur, -5); // semana pasada (dentro o recién cerrada según el día)
  const weekPrev2A = addDaysISO(mondayCur, -12); // hace 2 lunes (siempre vencida tras jueves pasado)
  const weekPrev2B = addDaysISO(mondayCur, -11);

  const mkDemoSol = ({
    id,
    folio,
    empresa_id,
    empresa_nombre,
    email,
    telefono,
    servicio_titulo,
    guia_nombre_publico,
    fecha,
    total,
  }) => ({
    id,
    folio,
    created_at: `${fecha}T14:00:00Z`,
    updated_at: `${fecha}T15:00:00Z`,
    tipo_servicio: 'guiado',
    modo_cobro: 'semanal',
    solicitante_tipo: 'empresa_registrada',
    empresa_id,
    empresa_nombre,
    contacto_nombre: empresa_nombre,
    email,
    telefono,
    servicio_titulo,
    guia_id: 'demo-guia-wk',
    guia_nombre_publico,
    guia_codigo: 'PRO:7307D',
    nivel_guia: 'full',
    region: 'Metropolitana',
    fechas: [fecha],
    hora_citacion: '08:30',
    punto_encuentro: 'Hotel / Terminal acordado',
    pax: 6,
    idioma: 'Inglés',
    precio: { precio_dia: total, dias: 1, subtotal: total, recargos: [], total_recargos: 0, total },
    estado: 'confirmada',
    pago: { estado: 'pendiente', metodo: null, auth: null, pagado_at: null },
    isDemoWeeklyBilling: true,
    timeline: [
      { estado: 'confirmada', actor: 'Sistema', nota: 'Servicio confirmado en convenio semanal lunes a lunes.', at: `${fecha}T15:00:00Z` },
    ],
  });

  const demoSolicitudes = [
    // 1. Andes Trails DMC -> Bloqueada por Mora (> 3 días de gracia vencidos)
    mkDemoSol({
      id: 'DEMO-WK-1A',
      folio: 'MKT-W101',
      empresa_id: 'DEMO-BILL-1',
      empresa_nombre: 'Andes Trails DMC (Ejemplo Mora)',
      email: 'operaciones@andestrails.cl',
      telefono: '+56 9 8234 5511',
      servicio_titulo: 'Circuito Torres del Paine · Base Torres',
      guia_nombre_publico: 'Gabriel V.',
      fecha: weekPrev2A,
      total: 130000,
    }),
    mkDemoSol({
      id: 'DEMO-WK-1B',
      folio: 'MKT-W102',
      empresa_id: 'DEMO-BILL-1',
      empresa_nombre: 'Andes Trails DMC (Ejemplo Mora)',
      email: 'operaciones@andestrails.cl',
      telefono: '+56 9 8234 5511',
      servicio_titulo: 'Trekking Glaciar Grey & Navegación',
      guia_nombre_publico: 'Gabriel V.',
      fecha: weekPrev2B,
      total: 116000,
    }),

    // 2. Turismo Patagonia Excursiones -> Saldo en Curso / Período de Gracia + Semana Abierta
    mkDemoSol({
      id: 'DEMO-WK-2A',
      folio: 'MKT-W201',
      empresa_id: 'DEMO-BILL-2',
      empresa_nombre: 'Turismo Patagonia Excursiones (Ejemplo Gracia)',
      email: 'empresa@test.com',
      telefono: '+56 9 8765 4321',
      servicio_titulo: 'Full Day Cajón del Maipo & Embalse El Yeso',
      guia_nombre_publico: 'Pablo B.',
      fecha: weekPrev1,
      total: 165000,
    }),
    mkDemoSol({
      id: 'DEMO-WK-2B',
      folio: 'MKT-W202',
      empresa_id: 'DEMO-BILL-2',
      empresa_nombre: 'Turismo Patagonia Excursiones (Ejemplo Gracia)',
      email: 'empresa@test.com',
      telefono: '+56 9 8765 4321',
      servicio_titulo: 'City Tour Patrimonial Santiago',
      guia_nombre_publico: 'Camila S.',
      fecha: mondayCur,
      total: 85000,
    }),

    // 3. Atacama Desert Expeditions SpA -> Con Prórroga Activa (7 días)
    mkDemoSol({
      id: 'DEMO-WK-3A',
      folio: 'MKT-W301',
      empresa_id: 'DEMO-BILL-3',
      empresa_nombre: 'Atacama Desert Expeditions SpA (Prórroga 7d)',
      email: 'finanzas@atacamadesert.cl',
      telefono: '+56 9 7741 2200',
      servicio_titulo: 'Valle de la Luna & Cordón Salar',
      guia_nombre_publico: 'Joaquín G.',
      fecha: weekPrev2A,
      total: 156000,
    }),
    mkDemoSol({
      id: 'DEMO-WK-3B',
      folio: 'MKT-W302',
      empresa_id: 'DEMO-BILL-3',
      empresa_nombre: 'Atacama Desert Expeditions SpA (Prórroga 7d)',
      email: 'finanzas@atacamadesert.cl',
      telefono: '+56 9 7741 2200',
      servicio_titulo: 'Expedición Géiseres del Tatio',
      guia_nombre_publico: 'Joaquín G.',
      fecha: weekPrev2B,
      total: 156000,
    }),

    // 4. Austral Fjord & Cruises DMC -> Al Día (Ciclo anterior pagado + semana actual abierta)
    mkDemoSol({
      id: 'DEMO-WK-4A',
      folio: 'MKT-W401',
      empresa_id: 'DEMO-BILL-4',
      empresa_nombre: 'Austral Fjord & Cruises DMC (Ejemplo Al Día)',
      email: 'pagos@australfjords.cl',
      telefono: '+56 9 6520 9988',
      servicio_titulo: 'Excursión Cruceros Puerto Montt & Petrohué',
      guia_nombre_publico: 'Benjamín M.',
      fecha: weekPrev2A,
      total: 195000,
    }),
    mkDemoSol({
      id: 'DEMO-WK-4B',
      folio: 'MKT-W402',
      empresa_id: 'DEMO-BILL-4',
      empresa_nombre: 'Austral Fjord & Cruises DMC (Ejemplo Al Día)',
      email: 'pagos@australfjords.cl',
      telefono: '+56 9 6520 9988',
      servicio_titulo: 'Ruta Chiloé Patrimonial & Palafitos',
      guia_nombre_publico: 'Camila S.',
      fecha: mondayCur,
      total: 98000,
    }),
  ];

  const nonDemoIds = new Set(demoSolicitudes.map((d) => d.id));
  const merged = [...demoSolicitudes, ...existing.filter((s) => !nonDemoIds.has(s.id))];
  writeLS(LS.SOLICITUDES, merged);

  // Configurar prórroga activa para DEMO-BILL-3 (7 días desde hoy)
  const unlocks = readLS(LS.DESBLOQUEOS, {});
  unlocks['DEMO-BILL-3'] = addDaysISO(getToday(), 7);
  writeLS(LS.DESBLOQUEOS, unlocks);

  // Marcar como pagado el ciclo pasado de DEMO-BILL-4
  const prev2Monday = getMondayOf(weekPrev2A);
  const pagos = readLS(LS.PAGOS_CICLO, {});
  pagos[`DEMO-BILL-4|${prev2Monday}`] = {
    metodo: 'Webpay Plus (Transbank)',
    auth: 'TBK-551920',
    buy_order: 'GC-W401-OK',
    monto: 195000,
    pagado_at: nowISO(),
  };
  writeLS(LS.PAGOS_CICLO, pagos);

  return true;
}

export function clearDemoWeeklyBillingData() {
  try {
    localStorage.setItem(WEEKLY_DEMO_CLEARED_KEY, 'true');
  } catch {
    // ignore
  }
  const filtered = getSolicitudes().filter((s) => !String(s.id || '').startsWith('DEMO-WK-'));
  writeLS(LS.SOLICITUDES, filtered);

  const unlocks = readLS(LS.DESBLOQUEOS, {});
  ['DEMO-BILL-1', 'DEMO-BILL-2', 'DEMO-BILL-3', 'DEMO-BILL-4'].forEach((id) => delete unlocks[id]);
  writeLS(LS.DESBLOQUEOS, unlocks);

  const pagos = readLS(LS.PAGOS_CICLO, {});
  Object.keys(pagos).forEach((k) => {
    if (k.startsWith('DEMO-BILL-')) delete pagos[k];
  });
  writeLS(LS.PAGOS_CICLO, pagos);
}

/** Agrega manualmente un servicio confirmado al convenio semanal de una empresa B2B. */
export function addManualWeeklyServiceCharge({
  empresa_id,
  empresa_nombre,
  email = '',
  telefono = '',
  servicio_titulo = 'Servicio Guiado B2B',
  guia_nombre = 'Guía Asignado',
  fecha = getToday(),
  monto = 78000,
}) {
  const cleanId = String(empresa_id || `EMP-WK-${Date.now()}`);
  const numericMonto = Math.max(0, Math.round(Number(monto || 0)));
  const cleanFecha = fecha ? String(fecha).slice(0, 10) : getToday();
  const entry = {
    id: `WK-${Date.now()}`,
    folio: `MKT-M${String(Date.now()).slice(-4)}`,
    created_at: nowISO(),
    updated_at: nowISO(),
    tipo_servicio: 'guiado',
    modo_cobro: 'semanal',
    solicitante_tipo: 'empresa_registrada',
    empresa_id: cleanId,
    empresa_nombre: empresa_nombre || cleanId,
    contacto_nombre: empresa_nombre || cleanId,
    email,
    telefono,
    servicio_titulo,
    guia_id: 'manual-admin',
    guia_nombre_publico: guia_nombre || 'Guía Asignado',
    guia_codigo: 'PRO:ADMIN',
    nivel_guia: 'full',
    region: 'Metropolitana',
    fechas: [cleanFecha],
    hora_citacion: '08:30',
    punto_encuentro: 'Por definir',
    pax: 4,
    idioma: 'Español',
    precio: {
      precio_dia: numericMonto,
      dias: 1,
      subtotal: numericMonto,
      recargos: [],
      total_recargos: 0,
      total: numericMonto,
    },
    estado: 'confirmada',
    pago: { estado: 'pendiente', metodo: null, auth: null, pagado_at: null },
    timeline: [
      {
        estado: 'confirmada',
        actor: 'Administración',
        nota: `Cargo semanal imputado manualmente (${formatCLP(numericMonto)}).`,
        at: nowISO(),
      },
    ],
  };
  const list = [entry, ...getSolicitudes()];
  writeLS(LS.SOLICITUDES, list);
  return entry;
}

/**
 * Sincroniza estados de cuenta semanales B2B con Supabase (best-effort)
 * para que verifyAmountServerSide valide el monto en producción sin devolver HTTP 409.
 */
export async function syncStatementsToSupabase(empresaId, statements = []) {
  try {
    if (!empresaId) return false;
    const list = (Array.isArray(statements) ? statements : []).filter((st) => st && Number(st.total) > 0);
    if (list.length === 0) return false;

    const now = new Date().toISOString();
    const rows = list.map((st) => ({
      id: st.id,
      empresa_id: st.empresa_id || String(empresaId),
      empresa_nombre: st.empresa_nombre || String(empresaId),
      semana_id: st.semana_id,
      inicio: st.inicio,
      cierre: st.cierre,
      vencimiento: st.vencimiento,
      ultimo_dia_gracia: st.ultimo_dia_gracia,
      dias_servicio: st.dias_servicio ?? (Array.isArray(st.items) ? st.items.length : 0),
      total: st.total,
      honorario_guias: st.honorario_guias ?? 0,
      fee_plataforma: st.fee_plataforma ?? 0,
      estado: st.estado,
      pago_info: st.pago || {},
      items: st.items || [],
      updated_at: now,
    }));

    const { error } = await supabase.from('estados_cuenta_b2b').upsert(rows);
    if (error) {
      // Respaldo compatible si la tabla en Supabase usa semana_inicio / semana_cierre
      const compatRows = list.map((st) => ({
        id: st.id,
        empresa_id: st.empresa_id || String(empresaId),
        empresa_nombre: st.empresa_nombre || String(empresaId),
        semana_id: st.semana_id,
        semana_inicio: st.inicio,
        semana_cierre: st.cierre,
        vencimiento: st.vencimiento,
        ultimo_dia_gracia: st.ultimo_dia_gracia,
        total: st.total,
        estado: st.estado,
        pago_info: st.pago || {},
        items: st.items || [],
        updated_at: now,
      }));
      await supabase.from('estados_cuenta_b2b').upsert(compatRows);
    }
    return true;
  } catch {
    return false;
  }
}

/** Construye los estados de cuenta semanales de una empresa a partir de sus solicitudes confirmadas. */
export function getCompanyStatements(empresaId) {
  const hoy = getToday();
  const pagos = getPagosCiclo();
  const cfg = getMarketplaceConfig();
  const pct = Number(cfg.fee_pct || 18);
  const items = [];
  let empresaNombre = '';

  getSolicitudes()
    .filter(
      (s) =>
        String(s.empresa_id) === String(empresaId) &&
        s.modo_cobro === 'semanal' &&
        ['confirmada', 'ejecutada'].includes(s.estado)
    )
    .forEach((s) => {
      if (!empresaNombre && s.empresa_nombre) empresaNombre = s.empresa_nombre;
      const perDay = Math.round(s.precio.total / Math.max(1, s.fechas.length));
      s.fechas.forEach((fecha, i) => {
        const monto = i === s.fechas.length - 1 ? s.precio.total - perDay * (s.fechas.length - 1) : perDay;
        items.push({
          solicitud_id: s.id,
          orden_id: `demo-res-${s.id}-${i}`,
          fecha,
          monto,
          servicio: s.servicio_titulo || getTipoServicio(s.tipo_servicio).label,
          guia: s.guia_nombre_publico,
        });
      });
    });

  const byWeek = {};
  items.forEach((it) => {
    const w = getBillingWeek(it.fecha);
    if (!byWeek[w.id]) byWeek[w.id] = { ...w, items: [], total: 0 };
    byWeek[w.id].items.push(it);
    byWeek[w.id].total += it.monto;
  });

  const unlock = getUnlock(empresaId);

  const statements = Object.values(byWeek)
    .sort((a, b) => (a.inicio < b.inicio ? 1 : -1))
    .map((w) => {
      const payKey = `${empresaId}|${w.id}`;
      const pago = pagos[payKey] || null;
      let estado;
      if (pago) estado = 'pagado';
      else if (hoy < w.cierre) estado = 'abierto';
      else if (hoy <= w.ultimo_dia_gracia) estado = 'por_pagar';
      else estado = unlock && unlock >= hoy ? 'por_pagar' : 'vencido';
      const honorarioGuias = Math.round(w.total / (1 + pct / 100));
      return {
        ...w,
        id: payKey,
        empresa_id: String(empresaId),
        empresa_nombre: empresaNombre || String(empresaId),
        semana_id: w.id,
        dias_servicio: w.items.length,
        honorario_guias: honorarioGuias,
        fee_plataforma: w.total - honorarioGuias,
        pago,
        estado,
        en_gracia: estado === 'por_pagar' && hoy > w.vencimiento,
      };
    });

  const withPositiveTotal = statements.filter((s) => Number(s.total) > 0);
  if (empresaId && withPositiveTotal.length > 0) {
    syncStatementsToSupabase(empresaId, withPositiveTotal);
  }

  return statements;
}

function getUnlock(empresaId) {
  const map = readLS(LS.DESBLOQUEOS, {});
  return map[String(empresaId)] || null; // fecha límite hasta la cual Admin extendió el plazo
}

export function adminUnlockCompany(empresaId, dias = 7) {
  const map = readLS(LS.DESBLOQUEOS, {});
  map[String(empresaId)] = addDaysISO(getToday(), dias);
  writeLS(LS.DESBLOQUEOS, map);
  return map[String(empresaId)];
}

export function adminRevokeUnlock(empresaId) {
  const map = readLS(LS.DESBLOQUEOS, {});
  delete map[String(empresaId)];
  writeLS(LS.DESBLOQUEOS, map);
}

export function isCompanyBlocked(empresaId) {
  const statements = getCompanyStatements(empresaId);
  const vencidos = statements.filter((s) => s.estado === 'vencido');
  return {
    blocked: vencidos.length > 0,
    vencidos,
    deudaVencida: vencidos.reduce((a, s) => a + s.total, 0),
    statements,
  };
}

/** Lista de empresas con solicitudes semanales (para el panel Admin). */
export function getCompaniesBillingSummary() {
  seedDemoWeeklyBillingData(false);
  const ids = Array.from(
    new Set(
      getSolicitudes()
        .filter((s) => s.modo_cobro === 'semanal' && s.empresa_id)
        .map((s) => String(s.empresa_id))
    )
  );
  return ids.map((id) => {
    const sample = getSolicitudes().find((s) => String(s.empresa_id) === id);
    const info = isCompanyBlocked(id);
    const porPagar = info.statements.filter((s) => s.estado === 'por_pagar' || s.estado === 'vencido');
    const abiertos = info.statements.filter((s) => s.estado === 'abierto');
    const pagados = info.statements.filter((s) => s.estado === 'pagado');
    return {
      empresa_id: id,
      empresa_nombre: sample?.empresa_nombre || id,
      contacto_email: sample?.email || '',
      contacto_telefono: sample?.telefono || '',
      bloqueada: info.blocked,
      desbloqueo_hasta: getUnlock(id),
      deuda_total: porPagar.reduce((a, s) => a + s.total, 0),
      deuda_vencida: info.deudaVencida,
      abierto_total: abiertos.reduce((a, s) => a + s.total, 0),
      pagado_total: pagados.reduce((a, s) => a + s.total, 0),
      statements: info.statements,
    };
  });
}

/** Registra el pago de un estado de cuenta semanal (Webpay o verificación manual de Admin). */
export async function registerStatementPayment(empresaId, semanaId, { metodo, auth, buyOrder, amount, empresaNombre }) {
  const statements = getCompanyStatements(empresaId);
  const st = statements.find((s) => s.semana_id === semanaId);
  if (!st) throw new Error('Estado de cuenta no encontrado');
  if (st.pago) return st;

  const pagos = getPagosCiclo();
  pagos[`${empresaId}|${semanaId}`] = {
    metodo,
    auth,
    buy_order: buyOrder || null,
    monto: amount || st.total,
    pagado_at: nowISO(),
  };
  writeLS(LS.PAGOS_CICLO, pagos);

  // Se refleja en el módulo de Pagos y Comprobantes del Paso 4
  try {
    const receipt = await createB2BPaymentReceipt({
      empresa_id: empresaId,
      empresa_nombre: empresaNombre || 'Empresa B2B',
      reserva_ids: st.items.map((i) => i.orden_id),
      concepto: `Estado de cuenta semanal ${st.inicio} → ${st.cierre}`,
      monto_total: amount || st.total,
      metodo_pago: metodo,
      numero_operacion: auth || '',
      notas_empresa: `Pago automático. Orden de compra ${buyOrder || 's/n'}.`,
    });
    await updateB2BPaymentStatusAdmin(receipt.id, {
      estado_pago: 'pagado_verificado',
      observacion_admin: 'Pago aprobado y verificado automáticamente por Webpay Plus.',
    });
  } catch (e) {
    console.warn('No se pudo reflejar el pago en Pagos B2B:', e);
    for (const it of st.items) {
      await saveServiceOrderMeta(it.orden_id, { estado_pago_empresa: 'pagado_verificado' });
    }
  }
  const updatedStatements = getCompanyStatements(empresaId);
  const updatedSt = updatedStatements.find((s) => s.semana_id === semanaId);
  if (updatedSt) {
    syncStatementsToSupabase(empresaId, [updatedSt]);
  }
  return updatedSt;
}

// ----------------------------------------------------------------------------
// N5 — Buscar guía para mi fecha (cruza disponibilidad real + solicitudes)
// ----------------------------------------------------------------------------

function normalizeIdiomas(raw) {
  return (Array.isArray(raw) ? raw : [])
    .map((i) => (typeof i === 'object' ? i.idioma : i))
    .filter(Boolean);
}

export async function findAvailableGuides({ fechas = [], idioma = '', region = '', nivel = '' } = {}) {
  const pool = new Map();

  const fetchApprovedTableSafe = async (table, fallbackCols) => {
    const { data, error } = await supabase
      .from(table)
      .select(PUBLIC_GUIDE_COLUMNS)
      .eq('estado', 'aprobado');
    if (!error) return data || [];
    const { data: legacyData } = await supabase
      .from(table)
      .select(fallbackCols)
      .eq('estado', 'aprobado');
    return legacyData || [];
  };

  // 1 & 3. Guías, estudiantes aprobados y disponibilidad en paralelo con Promise.allSettled
  const [guiasRes, estRes, dispRes] = await Promise.allSettled([
    fetchApprovedTableSafe('postulaciones_guias', PUBLIC_GUIDE_FALLBACK_COLUMNS),
    fetchApprovedTableSafe('postulaciones_estudiantes', PUBLIC_STUDENT_FALLBACK_COLUMNS),
    fechas.length > 0
      ? supabase
          .from('disponibilidad_guias')
          .select('*')
          .in('fecha', fechas)
          .then(({ data }) => data || [])
      : Promise.resolve([]),
  ]);

  if (guiasRes.status === 'fulfilled') {
    (guiasRes.value || []).forEach((g) => pool.set(String(g.id), { raw: g, type: 'guia' }));
  }
  if (estRes.status === 'fulfilled') {
    (estRes.value || []).forEach((e) => pool.set(String(e.id), { raw: e, type: 'estudiante' }));
  }

  // 2. Cuentas demo aprobadas (garantiza resultados en entorno de pruebas)
  Object.values(TEST_DEMO_ACCOUNTS)
    .filter((a) => (a.role === 'guia' || a.role === 'estudiante') && a.estado === 'aprobado')
    .forEach((a) => {
      if (!pool.has(String(a.id))) pool.set(String(a.id), { raw: a, type: a.role === 'estudiante' ? 'estudiante' : 'guia' });
    });

  // 3. Disponibilidad declarada por los guías
  const dispRows = dispRes.status === 'fulfilled' ? dispRes.value || [] : [];

  // 4. Conflictos con solicitudes ya aceptadas/confirmadas
  const busy = new Map();
  getSolicitudes()
    .filter((s) => ['aceptada', 'confirmada'].includes(s.estado) && s.guia_id)
    .forEach((s) => {
      s.fechas.forEach((f) => {
        const k = String(s.guia_id);
        if (!busy.has(k)) busy.set(k, new Set());
        busy.get(k).add(f);
      });
    });

  const results = [];
  pool.forEach(({ raw, type }, id) => {
    const idiomas = normalizeIdiomas(raw.idiomas);
    const nivelGuia = String(raw.nivel || (type === 'guia' ? 'full' : 'junior')).toLowerCase();
    const isDemo = id.startsWith('demo-');

    const libres = fechas.every((f) => {
      if (busy.get(id)?.has(f)) return false;
      if (isDemo) return true;
      const row = dispRows.find((r) => String(r.guia_id) === id && r.fecha === f);
      return Boolean(row) && row.estado_bloqueo !== 'bloqueado' && !row.reservado_por;
    });
    if (fechas.length > 0 && !libres) return;

    if (nivel && nivelGuia !== String(nivel).toLowerCase()) return;
    const matchIdioma = !idioma || idiomas.some((i) => i.toLowerCase() === idioma.toLowerCase());
    if (!matchIdioma) return;

    const ciudad = raw.ciudad_residencia || '';
    const matchRegion = !region || ciudad.toLowerCase().includes(region.toLowerCase()) || region.toLowerCase().includes(ciudad.toLowerCase());

    results.push({
      id,
      type,
      nombre_publico: formatProtectedGuideName(raw),
      codigo: getOfficialGuideCode(raw, type),
      nivel: nivelGuia,
      idiomas,
      region: ciudad || 'Chile',
      foto: raw.url_foto || '/logo.webp',
      titular: raw.titular_profesional || '',
      matchRegion,
      tiene_pitch: Array.isArray(raw.idiomas) && raw.idiomas.some((i) => typeof i === 'object' && i.pitch_url),
    });
  });

  return results.sort((a, b) => Number(b.matchRegion) - Number(a.matchRegion));
}
