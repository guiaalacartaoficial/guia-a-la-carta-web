import { supabase } from './supabase';
import {
  detectChatBypassAttempt,
  analyzeAndRecordChatBypassAlert,
  getChatBypassAlerts,
  resolveChatBypassAlert,
} from './profileService';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const LOCAL_CHATS_KEY = 'gac_local_chats_v1';
const ARCHIVED_CHATS_KEY = 'gac_archived_chats_v1';
const CHAT_ALERTS_STORAGE_KEY = 'gac_chat_security_alerts_v1';

export function isValidUuid(val) {
  return typeof val === 'string' && UUID_REGEX.test(val.trim());
}

function buildMessagePreview(contenido) {
  const text = String(contenido || '').trim();
  if (!text) return '';
  if (text.startsWith('[archivo:') && text.endsWith(']')) {
    const lastColon = text.lastIndexOf(':');
    const fileName = lastColon > -1 ? text.slice(lastColon + 1, -1) : 'Archivo';
    return `📎 ${fileName}`.slice(0, 90);
  }
  return text.length > 90 ? `${text.slice(0, 87)}...` : text;
}

// ============================================================================
// HELPERS DE PERSISTENCIA HÍBRIDA LOCAL (gac_local_chats_v1 / archivados)
// ============================================================================

function getLocalChats() {
  try {
    const raw = localStorage.getItem(LOCAL_CHATS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function setLocalChats(list) {
  try {
    localStorage.setItem(LOCAL_CHATS_KEY, JSON.stringify(list));
  } catch {
    // Ignorar error de cuota
  }
}

function saveLocalChatRoom(room) {
  if (!room || !room.id) return room;
  const list = getLocalChats();
  const idx = list.findIndex((c) => String(c.id) === String(room.id));
  const nowIso = new Date().toISOString();

  if (idx >= 0) {
    const existing = list[idx];
    const merged = {
      ...existing,
      ...room,
      activo: room.activo !== undefined ? room.activo : true,
      created_at: existing.created_at || room.created_at || nowIso,
      ultimo_mensaje_at:
        room.ultimo_mensaje_at || existing.ultimo_mensaje_at || room.created_at || nowIso,
      ultimo_mensaje_preview:
        room.ultimo_mensaje_preview !== undefined
          ? room.ultimo_mensaje_preview
          : existing.ultimo_mensaje_preview || null,
    };
    list[idx] = merged;
    setLocalChats(list);
    return merged;
  }

  const created = {
    ...room,
    activo: room.activo !== undefined ? room.activo : true,
    created_at: room.created_at || nowIso,
    ultimo_mensaje_at: room.ultimo_mensaje_at || room.created_at || nowIso,
  };
  list.unshift(created);
  setLocalChats(list);
  return created;
}

function getArchivedChatIds() {
  try {
    const raw = localStorage.getItem(ARCHIVED_CHATS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function addArchivedChatId(chatId) {
  if (!chatId) return;
  try {
    const current = getArchivedChatIds();
    const idStr = String(chatId);
    if (!current.includes(idStr)) {
      localStorage.setItem(ARCHIVED_CHATS_KEY, JSON.stringify([...current, idStr]));
    }
  } catch {
    // Ignorar error de cuota
  }
}

function removeLocalChatRoom(chatId) {
  if (!chatId) return;
  const list = getLocalChats().filter((c) => String(c.id) !== String(chatId));
  setLocalChats(list);
}

function saveChatBypassAlerts(list) {
  try {
    localStorage.setItem(CHAT_ALERTS_STORAGE_KEY, JSON.stringify((list || []).slice(0, 100)));
  } catch {
    // Ignorar error de cuota
  }
}

// ============================================================================
// GESTIÓN DE SALAS (CREACIÓN / LECTURA / ARCHIVADO)
// ============================================================================

/**
 * Obtiene o crea de forma idempotente una sala de chat operativa entre Empresa y Guía.
 */
export async function ensureOperationChat({
  disponibilidadId = null,
  empresaId,
  empresaNombre,
  guiaId,
  guiaNombre,
  tipoGuia = 'guia',
  nombreServicio = 'Coordinación Operativa',
  fechaServicio = null,
}) {
  const empStr = String(empresaId || 'emp').trim();
  const guiaStr = String(guiaId || 'guia').trim();
  const dispStr = disponibilidadId ? String(disponibilidadId).trim() : '';

  const buildLocalFallback = () => {
    const deterministicId = dispStr
      ? `demo-chat-op-${empStr}-${guiaStr}-${dispStr}`
      : `demo-chat-op-${empStr}-${guiaStr}`;
    const existing = getLocalChats().find((c) => String(c.id) === deterministicId);
    return saveLocalChatRoom({
      ...(existing || {}),
      id: deterministicId,
      tipo_sala: 'operacion',
      disponibilidad_id: disponibilidadId || null,
      empresa_id: empresaId || 'demo-empresa',
      empresa_nombre: empresaNombre || 'Empresa Demo B2B',
      guia_id: guiaId || 'demo-guia',
      tipo_guia: tipoGuia === 'estudiante' ? 'estudiante' : 'guia',
      guia_nombre: guiaNombre || 'Guía Certificado',
      nombre_servicio: nombreServicio || 'Operación Guiada B2B',
      fecha_servicio: fechaServicio || null,
      activo: true,
      isDemo: true,
    });
  };

  if (!isValidUuid(empStr) || !isValidUuid(guiaStr)) {
    return buildLocalFallback();
  }

  const validDispId = isValidUuid(dispStr) ? dispStr : null;

  try {
    // 1. Buscar sala existente por disponibilidad_id si viene provista
    if (validDispId) {
      const { data: byDisp } = await supabase
        .from('chats')
        .select('*')
        .eq('disponibilidad_id', validDispId)
        .eq('activo', true)
        .maybeSingle();
      if (byDisp) return saveLocalChatRoom(byDisp);
    }

    // 2. Buscar sala operativa existente entre empresa y guía
    const { data: existingList } = await supabase
      .from('chats')
      .select('*')
      .eq('empresa_id', empresaId)
      .eq('guia_id', guiaId)
      .eq('activo', true)
      .order('created_at', { ascending: false })
      .limit(5);

    const existing = (existingList || []).find(
      (c) => !c.tipo_sala || c.tipo_sala === 'operacion'
    );
    if (existing) return saveLocalChatRoom(existing);

    // 3. Crear sala nueva
    const payload = {
      tipo_sala: 'operacion',
      disponibilidad_id: validDispId,
      empresa_id: empresaId,
      empresa_nombre: empresaNombre || 'Empresa B2B',
      guia_id: guiaId,
      tipo_guia: tipoGuia === 'estudiante' ? 'estudiante' : 'guia',
      guia_nombre: guiaNombre || 'Guía',
      nombre_servicio: nombreServicio || 'Coordinación Operativa',
      fecha_servicio: fechaServicio || null,
      activo: true,
    };

    const { data: created, error: insertError } = await supabase
      .from('chats')
      .insert(payload)
      .select('*')
      .single();

    if (insertError) {
      if (insertError.code === '23505') {
        const { data: retry } = await supabase
          .from('chats')
          .select('*')
          .eq('empresa_id', empresaId)
          .eq('guia_id', guiaId)
          .eq('activo', true)
          .limit(1)
          .maybeSingle();
        if (retry) return saveLocalChatRoom(retry);
      }
      if (insertError.code === '42703') {
        const { tipo_sala: _tipo_sala, ...legacyPayload } = payload;
        const { data: legacyCreated } = await supabase
          .from('chats')
          .insert(legacyPayload)
          .select('*')
          .single();
        if (legacyCreated) return saveLocalChatRoom(legacyCreated);
      }
      throw insertError;
    }

    return saveLocalChatRoom(created);
  } catch (err) {
    console.error('Error en ensureOperationChat (usando respaldo local):', err);
    return buildLocalFallback();
  }
}

/**
 * Obtiene o crea de forma idempotente una sala de soporte directo con Administración.
 * actorTipo: 'empresa' | 'guia' | 'estudiante'
 */
export async function ensureSupportChat({ actorTipo, actorId, actorNombre }) {
  const isEmpresa = actorTipo === 'empresa';
  const tipoSala = isEmpresa ? 'soporte_empresa' : 'soporte_guia';
  const actorStr = String(actorId || 'demo').trim();

  const buildLocalFallback = () => {
    const deterministicId = `demo-chat-soporte-${isEmpresa ? 'empresa' : 'guia'}-${actorStr}`;
    const existing = getLocalChats().find((c) => String(c.id) === deterministicId);
    return saveLocalChatRoom({
      ...(existing || {}),
      id: deterministicId,
      tipo_sala: tipoSala,
      empresa_id: isEmpresa ? actorId || 'demo-empresa' : null,
      empresa_nombre: isEmpresa ? actorNombre || 'Empresa Demo B2B' : 'Equipo Guía a la Carta',
      guia_id: isEmpresa ? null : actorId || 'demo-guia',
      tipo_guia: actorTipo === 'estudiante' ? 'estudiante' : isEmpresa ? 'admin' : 'guia',
      guia_nombre: isEmpresa ? 'Soporte Operaciones GAC' : actorNombre || 'Guía Demo',
      nombre_servicio: 'Soporte Directo Guía a la Carta',
      activo: true,
      isDemo: true,
    });
  };

  if (!isValidUuid(actorStr)) {
    return buildLocalFallback();
  }

  try {
    let query = supabase
      .from('chats')
      .select('*')
      .eq('activo', true)
      .eq('tipo_sala', tipoSala);

    query = isEmpresa ? query.eq('empresa_id', actorId) : query.eq('guia_id', actorId);

    const { data: existing, error: selErr } = await query.limit(1).maybeSingle();
    if (!selErr && existing) return saveLocalChatRoom(existing);

    const payload = isEmpresa
      ? {
          tipo_sala: 'soporte_empresa',
          disponibilidad_id: null,
          empresa_id: actorId,
          empresa_nombre: actorNombre || 'Empresa B2B',
          guia_id: null,
          tipo_guia: 'admin',
          guia_nombre: 'Soporte Guía a la Carta',
          nombre_servicio: 'Canal Directo Soporte B2B',
          activo: true,
        }
      : {
          tipo_sala: 'soporte_guia',
          disponibilidad_id: null,
          empresa_id: null,
          empresa_nombre: 'Soporte Guía a la Carta',
          guia_id: actorId,
          tipo_guia: actorTipo === 'estudiante' ? 'estudiante' : 'guia',
          guia_nombre: actorNombre || 'Guía',
          nombre_servicio: 'Canal Directo Soporte Guía',
          activo: true,
        };

    const { data: created, error: insErr } = await supabase
      .from('chats')
      .insert(payload)
      .select('*')
      .single();

    if (insErr) {
      if (insErr.code === '23505') {
        const { data: retry } = await query.limit(1).maybeSingle();
        if (retry) return saveLocalChatRoom(retry);
      }
      throw insErr;
    }
    return saveLocalChatRoom(created);
  } catch (err) {
    console.error('Error en ensureSupportChat (usando respaldo local):', err);
    return buildLocalFallback();
  }
}

/**
 * Carga todas las salas activas visibles para un actor ('admin' | 'empresa' | 'guia' | 'estudiante'),
 * combinando Supabase con persistencia híbrida local (gac_local_chats_v1) y excluyendo archivadas.
 */
export async function fetchChatsForActor({ role, actorId }) {
  const archivedSet = new Set(getArchivedChatIds());
  let remoteRooms = [];

  try {
    let shouldQueryRemote = false;
    let query = supabase.from('chats').select('*').eq('activo', true);

    if (role === 'admin') {
      shouldQueryRemote = true;
    } else if (role === 'empresa' && isValidUuid(String(actorId || ''))) {
      shouldQueryRemote = true;
      query = query.eq('empresa_id', actorId);
    } else if ((role === 'guia' || role === 'estudiante') && isValidUuid(String(actorId || ''))) {
      shouldQueryRemote = true;
      query = query.eq('guia_id', actorId);
    }

    if (shouldQueryRemote) {
      const { data, error } = await query.order('created_at', { ascending: false });
      if (!error && Array.isArray(data)) {
        remoteRooms = data;
      }
    }
  } catch (err) {
    console.warn('Error consultando salas remotas (se usará respaldo local):', err);
  }

  // Filtrar salas locales según el rol
  const localRooms = getLocalChats().filter((c) => {
    if (!c || c.activo === false) return false;
    if (role === 'admin') return true;
    if (role === 'empresa') return String(c.empresa_id || '') === String(actorId || '');
    if (role === 'guia' || role === 'estudiante') {
      return String(c.guia_id || '') === String(actorId || '');
    }
    return false;
  });

  // Fusionar sin duplicados por id, priorizando datos de Supabase + campos locales más recientes
  const mergedMap = new Map();

  for (const local of localRooms) {
    if (!archivedSet.has(String(local.id))) {
      mergedMap.set(String(local.id), local);
    }
  }

  for (const remote of remoteRooms) {
    const idStr = String(remote.id);
    if (archivedSet.has(idStr)) continue;
    const localMatch = mergedMap.get(idStr);
    if (!localMatch) {
      mergedMap.set(idStr, remote);
    } else {
      const tRemote = new Date(remote.ultimo_mensaje_at || remote.created_at || 0).getTime();
      const tLocal = new Date(localMatch.ultimo_mensaje_at || localMatch.created_at || 0).getTime();
      mergedMap.set(idStr, {
        ...localMatch,
        ...remote,
        ultimo_mensaje_at: tLocal > tRemote ? localMatch.ultimo_mensaje_at : remote.ultimo_mensaje_at,
        ultimo_mensaje_preview:
          tLocal > tRemote && localMatch.ultimo_mensaje_preview
            ? localMatch.ultimo_mensaje_preview
            : remote.ultimo_mensaje_preview || localMatch.ultimo_mensaje_preview,
      });
    }
  }

  return Array.from(mergedMap.values()).sort((a, b) => {
    const tA = new Date(a.ultimo_mensaje_at || a.created_at || 0).getTime();
    const tB = new Date(b.ultimo_mensaje_at || b.created_at || 0).getTime();
    return tB - tA;
  });
}

/**
 * Obtiene conteo de mensajes no leídos por chatId en una sola query (sin N+1).
 */
export async function fetchUnreadCountsByChat({ role, chatIds }) {
  if (!Array.isArray(chatIds) || chatIds.length === 0) return {};

  const normalizedRole = role === 'empresa' ? 'empresa' : role === 'admin' ? 'admin' : 'guia';
  const readField =
    normalizedRole === 'empresa'
      ? 'leido_empresa'
      : normalizedRole === 'guia'
        ? 'leido_guia'
        : 'leido_admin';

  const uuidChatIds = chatIds.filter((id) => isValidUuid(String(id || '')));
  if (uuidChatIds.length === 0) return {};

  try {
    const { data, error } = await supabase
      .from('chat_mensajes')
      .select('chat_id')
      .in('chat_id', uuidChatIds)
      .eq(readField, false)
      .neq('autor_tipo', normalizedRole);

    if (error) throw error;

    const counts = {};
    for (const row of data || []) {
      counts[row.chat_id] = (counts[row.chat_id] || 0) + 1;
    }
    return counts;
  } catch (err) {
    console.warn('Error en fetchUnreadCountsByChat:', err);
    return {};
  }
}

/**
 * Actualiza timestamp y preview del último mensaje en la sala de chat (local y Supabase).
 */
export async function updateChatLastMessage(chatId, contenido) {
  if (!chatId) return;
  const nowIso = new Date().toISOString();
  const preview = buildMessagePreview(contenido);

  // Actualizar en respaldo local si la sala existe allí
  try {
    const localList = getLocalChats();
    const idx = localList.findIndex((c) => String(c.id) === String(chatId));
    if (idx >= 0) {
      localList[idx] = {
        ...localList[idx],
        ultimo_mensaje_at: nowIso,
        ultimo_mensaje_preview: preview,
      };
      setLocalChats(localList);
    }
  } catch {
    // Ignorar error local
  }

  if (!isValidUuid(String(chatId))) return;
  try {
    await supabase
      .from('chats')
      .update({
        ultimo_mensaje_at: nowIso,
        ultimo_mensaje_preview: preview,
      })
      .eq('id', chatId);
  } catch {
    // Silencioso si columnas v2 aún no existen
  }
}

/**
 * Envío rápido de mensajes desde Administración hacia cualquier sala (UUID o demo/local).
 */
export async function sendAdminChatMessage({
  chatId,
  contenido,
  autorNombre = 'Administración Guía a la Carta',
}) {
  const text = String(contenido || '').trim();
  if (!chatId || !text) return null;

  const nowIso = new Date().toISOString();
  const messagePayload = {
    chat_id: chatId,
    autor_tipo: 'admin',
    autor_nombre: autorNombre,
    contenido: text,
    leido_empresa: false,
    leido_guia: false,
    leido_admin: true,
  };

  let insertedRow = null;
  if (isValidUuid(String(chatId))) {
    try {
      const { data, error } = await supabase
        .from('chat_mensajes')
        .insert(messagePayload)
        .select('*')
        .single();
      if (!error && data) {
        insertedRow = data;
      }
    } catch (err) {
      console.warn('Error insertando mensaje admin en Supabase (continúa respaldo local):', err);
    }
  }

  // Guardar también en respaldo local (para salas demo/no-UUID o contingencia)
  try {
    const storageKey = `gac_demo_chat_msgs_${chatId}`;
    const raw = localStorage.getItem(storageKey);
    const currentMsgs = raw ? JSON.parse(raw) : [];
    const safeList = Array.isArray(currentMsgs) ? currentMsgs : [];
    const localMessage = insertedRow || {
      id: `demo-msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ...messagePayload,
      created_at: nowIso,
    };
    if (!safeList.some((m) => String(m.id) === String(localMessage.id))) {
      safeList.push(localMessage);
      localStorage.setItem(storageKey, JSON.stringify(safeList));
    }
  } catch {
    // Ignorar cuota de localStorage
  }

  await updateChatLastMessage(chatId, text);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('gac_chat_message_sent', { detail: { chatId } })
    );
  }

  return { ok: true, chatId, contenido: text };
}

/**
 * Archiva / desactiva una sala de chat en Supabase y respaldo local para que no reaparezca.
 */
export async function deleteOrArchiveChatRoom(chatId) {
  if (!chatId) return false;

  if (isValidUuid(String(chatId))) {
    try {
      await supabase.from('chats').update({ activo: false }).eq('id', chatId);
    } catch (err) {
      console.warn('Error archivando chat en Supabase:', err);
    }
  }

  removeLocalChatRoom(chatId);
  addArchivedChatId(chatId);
  return true;
}

// ============================================================================
// RADAR SILENCIOSO ANTI-EVASIÓN (HÍBRIDO SUPABASE + LOCALSTORAGE)
// ============================================================================

/**
 * Registra alerta de evasión en Supabase (chat_security_alerts) con fallback local.
 */
export async function recordChatBypassAlert({
  chatId,
  autorTipo,
  autorNombre,
  tituloChat,
  contenido,
}) {
  if (!contenido || autorTipo === 'admin') return null;

  const reasons = detectChatBypassAttempt(contenido);
  if (reasons.length === 0) return null;

  const payload = {
    chat_id: isValidUuid(String(chatId || '')) ? chatId : null,
    autor_tipo: autorTipo,
    autor_nombre: autorNombre || 'Usuario',
    titulo_chat: tituloChat || 'Conversación',
    contenido: String(contenido),
    motivos: reasons,
    resuelta: false,
  };

  try {
    const { data, error } = await supabase
      .from('chat_security_alerts')
      .insert(payload)
      .select('*')
      .single();

    if (error) throw error;
    return data;
  } catch (err) {
    console.warn('Fallback local para alerta anti-evasión:', err?.message || err);
    return analyzeAndRecordChatBypassAlert({
      chatId,
      autorTipo,
      autorNombre,
      tituloChat,
      contenido,
    });
  }
}

/**
 * Lista alertas de evasión combinando Supabase (chat_security_alerts) y localStorage sin duplicados.
 */
export async function fetchChatSecurityAlerts() {
  let remoteAlerts = [];
  try {
    const { data, error } = await supabase
      .from('chat_security_alerts')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);

    if (!error && Array.isArray(data)) {
      remoteAlerts = data;
    }
  } catch (err) {
    console.warn('Consultando alertas locales por fallback:', err?.message || err);
  }

  const localAlerts = getChatBypassAlerts();
  const mergedMap = new Map();

  for (const a of localAlerts) {
    if (a && a.id) mergedMap.set(String(a.id), a);
  }
  for (const a of remoteAlerts) {
    if (a && a.id) mergedMap.set(String(a.id), a);
  }

  return Array.from(mergedMap.values()).sort((a, b) => {
    const tA = new Date(a.created_at || 0).getTime();
    const tB = new Date(b.created_at || 0).getTime();
    return tB - tA;
  });
}

/**
 * Marca una alerta anti-evasión como revisada/resuelta en Supabase y/o localStorage.
 */
export async function resolveChatSecurityAlert(alertId) {
  if (!alertId) return [];

  if (String(alertId).startsWith('alert-')) {
    resolveChatBypassAlert(alertId);
    return await fetchChatSecurityAlerts();
  }

  try {
    await supabase
      .from('chat_security_alerts')
      .update({ resuelta: true, resuelta_at: new Date().toISOString() })
      .eq('id', alertId);
  } catch (err) {
    console.warn('Error resolviendo alerta en Supabase:', err);
  }

  resolveChatBypassAlert(alertId);
  return await fetchChatSecurityAlerts();
}

/**
 * Inyecta 2 alertas demo realistas vinculadas a las salas recibidas en chatsList.
 */
export async function seedDemoChatSecurityAlerts(chatsList = []) {
  const firstChat = chatsList[0] || null;
  const secondChat = chatsList[1] || firstChat || null;
  const now = Date.now();

  const buildTitle = (chat, fallback) => {
    if (!chat) return fallback;
    if (chat.empresa_nombre && chat.guia_nombre) {
      return `${chat.empresa_nombre} ↔ ${chat.guia_nombre}`;
    }
    return chat.nombre_servicio || chat.empresa_nombre || chat.guia_nombre || fallback;
  };

  const msg1 = 'Hola! Escríbeme mejor por WhatsApp al +56 9 8412 9033 para coordinar los detalles.';
  const msg2 = 'Si te parece hacemos este tour por fuera sin comisión y te transfiero directo.';

  const demoAlerts = [
    {
      id: 'alert-demo-whatsapp-1',
      chat_id: firstChat?.id || null,
      autor_tipo: 'empresa',
      autor_nombre: firstChat?.empresa_nombre || 'Agencia Austral Demo',
      titulo_chat: buildTitle(firstChat, 'Agencia Austral Demo ↔ Guía Certificado'),
      contenido: msg1,
      motivos: detectChatBypassAttempt(msg1),
      created_at: new Date(now - 8 * 60 * 1000).toISOString(),
      resuelta: false,
    },
    {
      id: 'alert-demo-trato-directo-2',
      chat_id: secondChat?.id || null,
      autor_tipo: 'guia',
      autor_nombre: secondChat?.guia_nombre || 'Guía Demo Patagonia',
      titulo_chat: buildTitle(secondChat, 'Turismo Cordillera ↔ Guía Demo Patagonia'),
      contenido: msg2,
      motivos: detectChatBypassAttempt(msg2),
      created_at: new Date(now - 3 * 60 * 1000).toISOString(),
      resuelta: false,
    },
  ];

  const current = getChatBypassAlerts();
  const existingIds = new Set(current.map((a) => String(a.id)));
  const toInsert = demoAlerts.filter((a) => !existingIds.has(a.id));

  if (toInsert.length > 0) {
    saveChatBypassAlerts([...toInsert, ...current]);
  }

  return await fetchChatSecurityAlerts();
}

/**
 * Elimina únicamente las alertas demo (id que empiece por 'alert-demo-').
 */
export async function clearDemoChatSecurityAlerts() {
  const filtered = getChatBypassAlerts().filter(
    (a) => !String(a?.id || '').startsWith('alert-demo-')
  );
  saveChatBypassAlerts(filtered);
  return await fetchChatSecurityAlerts();
}
