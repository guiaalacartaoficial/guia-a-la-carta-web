import { supabase } from './supabase';

export const EDITORIAL_META_STORAGE_KEY = 'gac_relatos_editorial_meta_v1';
export const LOCAL_RELATOS_STORAGE_KEY = 'gac_local_relatos_v1';

export const RELATO_CATEGORIES = [
  'Historia y Patrimonio',
  'Pueblos Originarios',
  'Arqueología y Alta Montaña',
  'Naturaleza y Geología',
  'Cultura y Tradiciones',
  'Gastronomía y Enoturismo',
  'Técnicas de Guiado en Terreno',
  'Crónica de Terreno',
];

export const RELATO_REGIONS = [
  'Territorio Nacional (Chile)',
  'Arica y Parinacota',
  'Tarapacá',
  'Antofagasta / San Pedro de Atacama',
  'Atacama',
  'Coquimbo / Valle del Elqui',
  'Valparaíso / Litoral Central',
  'Metropolitana / Cordillera Central',
  "O'Higgins",
  'Maule',
  'Ñuble',
  'Biobío',
  'La Araucanía',
  'Los Ríos',
  'Los Lagos / Chiloé',
  'Aysén / Carretera Austral',
  'Magallanes / Torres del Paine',
];

export const RELATO_SAMPLE_COVERS = [
  {
    label: 'Cordillera Andina / Alta Montaña',
    categoria: 'Arqueología y Alta Montaña',
    ubicacion: 'Metropolitana / Cordillera Central',
    url: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80',
  },
  {
    label: 'Pueblos Originarios y Territorio',
    categoria: 'Pueblos Originarios',
    ubicacion: 'Territorio Nacional (Chile)',
    url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80',
  },
  {
    label: 'Patagonia y Torres del Paine',
    categoria: 'Naturaleza y Geología',
    ubicacion: 'Magallanes / Torres del Paine',
    url: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1200&q=80',
  },
  {
    label: 'Desierto de Atacama y Altiplano',
    categoria: 'Naturaleza y Geología',
    ubicacion: 'Antofagasta / San Pedro de Atacama',
    url: 'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?auto=format&fit=crop&w=1200&q=80',
  },
  {
    label: 'Valle Central y Enoturismo',
    categoria: 'Gastronomía y Enoturismo',
    ubicacion: "O'Higgins",
    url: 'https://images.unsplash.com/photo-1506377247377-2a5b3b417ebb?auto=format&fit=crop&w=1200&q=80',
  },
  {
    label: 'Valparaíso y Patrimonio Cultural',
    categoria: 'Cultura y Tradiciones',
    ubicacion: 'Valparaíso / Litoral Central',
    url: '/gallery/Museo-a-cielo-abierto-1.webp',
  },
];

export const RELATO_SUGGESTED_STRUCTURE = `1. Contexto e Introducción Territorial
Describe el escenario geográfico o histórico en el que se sitúa este relato y por qué resulta relevante para comprender el destino.

2. Desarrollo de la Historia o Crónica
Narra los acontecimientos principales, personajes, hitos o hallazgos con rigor histórico y sensibilidad narrativa.

3. Significado Cultural, Ambiental o Patrimonial
Explica qué nos enseña este episodio sobre las comunidades locales, la biodiversidad o la identidad del territorio chileno.

4. Cierre e Invitación a la Experiencia en Terreno
Conecta el relato con lo que el viajero observa hoy al recorrer el lugar junto a un guía especializado.`;

// ============================================================================
// HELPERS DE ALMACENAMIENTO LOCAL SEGURO
// ============================================================================

function safeReadJson(key, fallback) {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key, value) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignorar error de cuota de almacenamiento
  }
}

function normalizeIsoDate(rawDate) {
  const str = String(rawDate || '').trim();
  if (!str) return new Date().toISOString();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const parsedDay = new Date(`${str}T12:00:00.000Z`);
    return Number.isNaN(parsedDay.getTime()) ? new Date().toISOString() : parsedDay.toISOString();
  }
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}

export function normalizeGaleriaUrls(value) {
  if (Array.isArray(value)) {
    return value
      .map((u) => String(u || '').trim())
      .filter(Boolean);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.map((u) => String(u || '').trim()).filter(Boolean);
        }
      } catch {
        // continuar con split por comas
      }
    }
    return trimmed
      .split(/[\n,]+/)
      .map((u) => u.trim())
      .filter(Boolean);
  }
  return [];
}

function normalizeEtiquetas(value) {
  if (Array.isArray(value)) {
    return value.map((t) => String(t || '').trim()).filter(Boolean);
  }
  if (typeof value === 'string') {
    return value
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return [];
}

// ============================================================================
// METADATA EDITORIAL LOCAL (gac_relatos_editorial_meta_v1)
// ============================================================================

export function getAllRelatosEditorialMeta() {
  const map = safeReadJson(EDITORIAL_META_STORAGE_KEY, {});
  return map && typeof map === 'object' && !Array.isArray(map) ? map : {};
}

export function getRelatoEditorialMeta(relatoId) {
  if (!relatoId) return {};
  const all = getAllRelatosEditorialMeta();
  const entry = all[String(relatoId)];
  return entry && typeof entry === 'object' ? entry : {};
}

export function saveRelatoEditorialMeta(relatoId, patch = {}) {
  if (!relatoId) return {};
  const idKey = String(relatoId);
  const all = getAllRelatosEditorialMeta();
  const prev = all[idKey] && typeof all[idKey] === 'object' ? all[idKey] : {};

  const nextEntry = {
    ...prev,
    ...patch,
    updated_at: new Date().toISOString(),
  };

  if (patch.etiquetas !== undefined) {
    nextEntry.etiquetas = normalizeEtiquetas(patch.etiquetas);
  }
  if (patch.destacado !== undefined) {
    nextEntry.destacado = Boolean(patch.destacado);
  }

  all[idKey] = nextEntry;
  safeWriteJson(EDITORIAL_META_STORAGE_KEY, all);
  return nextEntry;
}

function deleteRelatoEditorialMeta(relatoId) {
  if (!relatoId) return;
  const all = getAllRelatosEditorialMeta();
  const idKey = String(relatoId);
  if (Object.prototype.hasOwnProperty.call(all, idKey)) {
    delete all[idKey];
    safeWriteJson(EDITORIAL_META_STORAGE_KEY, all);
  }
}

// ============================================================================
// RESPALDO LOCAL DE RELATOS (gac_local_relatos_v1)
// ============================================================================

export function getLocalRelatos() {
  const list = safeReadJson(LOCAL_RELATOS_STORAGE_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function saveLocalRelatoRecord(record) {
  if (!record) return null;
  const id = record.id ? String(record.id) : `local-relato-${Date.now()}`;
  const list = getLocalRelatos();
  const idx = list.findIndex((item) => String(item?.id) === id);
  const nowIso = new Date().toISOString();

  const normalized = {
    ...record,
    id,
    galeria_urls: normalizeGaleriaUrls(record.galeria_urls),
    fecha: normalizeIsoDate(record.fecha),
    updated_at: record.updated_at || nowIso,
  };

  if (idx >= 0) {
    list[idx] = { ...list[idx], ...normalized };
    safeWriteJson(LOCAL_RELATOS_STORAGE_KEY, list);
    return list[idx];
  }

  list.unshift(normalized);
  safeWriteJson(LOCAL_RELATOS_STORAGE_KEY, list);
  return normalized;
}

export function deleteLocalRelatoRecord(id) {
  if (!id) return [];
  const target = String(id);
  const filtered = getLocalRelatos().filter((item) => String(item?.id) !== target);
  safeWriteJson(LOCAL_RELATOS_STORAGE_KEY, filtered);
  return filtered;
}

// ============================================================================
// INFERENCIA TERRITORIAL Y ENRIQUECIMIENTO EDITORIAL
// ============================================================================

function inferUbicacionYCategoria(relato = {}) {
  const haystack = `${relato.titulo || ''} ${relato.hook || relato.resumen || ''} ${relato.contenido || ''}`.toLowerCase();

  if (
    haystack.includes('chile antes de chile') ||
    haystack.includes('pueblos') ||
    haystack.includes('originario') ||
    haystack.includes('mapuche') ||
    haystack.includes('selknam') ||
    haystack.includes('selk’nam') ||
    haystack.includes('kawésqar') ||
    haystack.includes('yagán') ||
    haystack.includes('diaguita') ||
    haystack.includes('rapa nui') ||
    haystack.includes('atacameñ')
  ) {
    return {
      ubicacion: 'Territorio Nacional (Chile)',
      categoria: 'Pueblos Originarios',
    };
  }

  if (
    haystack.includes('cerro el plomo') ||
    haystack.includes('el plomo') ||
    haystack.includes('plomo') ||
    haystack.includes('capacocha') ||
    haystack.includes('alta montaña') ||
    haystack.includes('arqueolog')
  ) {
    return {
      ubicacion: 'Cordillera de los Andes, RM',
      categoria: 'Arqueología y Alta Montaña',
    };
  }

  if (
    haystack.includes('torres del paine') ||
    haystack.includes('patagonia') ||
    haystack.includes('magallanes') ||
    haystack.includes('tierra del fuego')
  ) {
    return {
      ubicacion: 'Magallanes / Torres del Paine',
      categoria: 'Naturaleza y Geología',
    };
  }

  if (
    haystack.includes('san pedro') ||
    haystack.includes('atacama') ||
    haystack.includes('el tatio') ||
    haystack.includes('altiplano')
  ) {
    return {
      ubicacion: 'Antofagasta / San Pedro de Atacama',
      categoria: 'Naturaleza y Geología',
    };
  }

  if (haystack.includes('chiloé') || haystack.includes('chiloe') || haystack.includes('minga')) {
    return {
      ubicacion: 'Los Lagos / Chiloé',
      categoria: 'Cultura y Tradiciones',
    };
  }

  if (haystack.includes('valparaíso') || haystack.includes('valparaiso') || haystack.includes('ascensor')) {
    return {
      ubicacion: 'Valparaíso / Litoral Central',
      categoria: 'Cultura y Tradiciones',
    };
  }

  if (
    haystack.includes('enoturismo') ||
    haystack.includes('viña') ||
    haystack.includes('colchagua') ||
    haystack.includes('gastronom')
  ) {
    return {
      ubicacion: "O'Higgins",
      categoria: 'Gastronomía y Enoturismo',
    };
  }

  if (
    haystack.includes('guiado') ||
    haystack.includes('briefing') ||
    haystack.includes('terreno') ||
    haystack.includes('storytelling')
  ) {
    return {
      ubicacion: 'Territorio Nacional (Chile)',
      categoria: 'Técnicas de Guiado en Terreno',
    };
  }

  return {
    ubicacion: 'Chile · Bitácora Territorial',
    categoria: 'Historia y Patrimonio',
  };
}

export function enrichRelatoWithMeta(relato) {
  if (!relato || typeof relato !== 'object') return null;

  const meta = getRelatoEditorialMeta(relato.id);
  const inferred = inferUbicacionYCategoria({ ...relato, ...meta });

  const mergedHook = String(relato.hook ?? meta.hook ?? relato.resumen ?? '').trim();
  const mergedUbicacion =
    String(meta.ubicacion || relato.ubicacion || '').trim() || inferred.ubicacion;
  const mergedCategoria =
    String(meta.categoria || relato.categoria || '').trim() || inferred.categoria;
  const galeriaUrls = normalizeGaleriaUrls(relato.galeria_urls ?? meta.galeria_urls);

  const rawContenido = String(relato.contenido || '').trim();
  const wordCount = rawContenido ? rawContenido.split(/\s+/).filter(Boolean).length : 0;
  const tiempoLecturaMin = Math.max(1, Math.ceil(wordCount / 180));

  const fieldChecks = [
    { key: 'titulo', label: 'Título', val: String(relato.titulo || '').trim() },
    { key: 'autor', label: 'Autor', val: String(relato.autor || '').trim() },
    { key: 'hook', label: 'Gancho (Hook)', val: mergedHook },
    { key: 'contenido', label: 'Contenido', val: rawContenido },
    { key: 'datos_clave', label: 'Datos clave', val: String(relato.datos_clave || '').trim() },
    {
      key: 'como_se_cuenta',
      label: '¿Cómo se cuenta en terreno?',
      val: String(relato.como_se_cuenta || '').trim(),
    },
    { key: 'imagen_url', label: 'Foto de portada', val: String(relato.imagen_url || '').trim() },
  ];

  const faltantes = fieldChecks.filter((f) => !f.val).map((f) => f.label);
  const completitudPct = Math.round(((fieldChecks.length - faltantes.length) / fieldChecks.length) * 100);

  return {
    ...relato,
    ...meta,
    hook: mergedHook,
    ubicacion: mergedUbicacion,
    categoria: mergedCategoria,
    galeria_urls: galeriaUrls,
    destacado: Boolean(meta.destacado ?? relato.destacado),
    guia_id: meta.guia_id ?? relato.guia_id ?? null,
    autor_tipo: meta.autor_tipo || relato.autor_tipo || 'editorial',
    autor_codigo: meta.autor_codigo || relato.autor_codigo || '',
    observacion_admin: meta.observacion_admin ?? relato.observacion_admin ?? '',
    etiquetas: normalizeEtiquetas(meta.etiquetas ?? relato.etiquetas),
    estado: String(relato.estado || 'pendiente').trim() || 'pendiente',
    wordCount,
    tiempo_lectura_min: tiempoLecturaMin,
    completitud_pct: completitudPct,
    faltantes,
  };
}

export function mergeRelatosWithLocal(supabaseRelatos = []) {
  const remoteList = Array.isArray(supabaseRelatos) ? supabaseRelatos : [];
  const localList = getLocalRelatos();
  const mergedMap = new Map();

  for (const r of remoteList) {
    if (r && r.id !== undefined && r.id !== null) {
      mergedMap.set(String(r.id), r);
    }
  }

  for (const local of localList) {
    if (!local || local.id === undefined || local.id === null) continue;
    const key = String(local.id);
    const remote = mergedMap.get(key);
    if (remote) {
      mergedMap.set(key, {
        ...remote,
        ...local,
        comentarios_relatos: remote.comentarios_relatos ?? local.comentarios_relatos,
      });
    } else {
      mergedMap.set(key, local);
    }
  }

  return Array.from(mergedMap.values())
    .map((item) => enrichRelatoWithMeta(item))
    .filter(Boolean)
    .sort((a, b) => new Date(b.fecha || 0).getTime() - new Date(a.fecha || 0).getTime());
}

// ============================================================================
// OPERACIONES CRUD ADMIN DE RELATOS
// ============================================================================

export async function saveRelatoAdmin(draft = {}, existingId = null) {
  const corePayload = {
    titulo: String(draft.titulo || '').trim(),
    autor: String(draft.autor || '').trim(),
    hook: String(draft.hook || '').trim(),
    contenido: String(draft.contenido || '').trim(),
    datos_clave: String(draft.datos_clave || '').trim(),
    como_se_cuenta: String(draft.como_se_cuenta || '').trim(),
    imagen_url: String(draft.imagen_url || '').trim(),
    galeria_urls: normalizeGaleriaUrls(draft.galeria_urls),
    estado: String(draft.estado || 'aprobado').trim() || 'aprobado',
    fecha: normalizeIsoDate(draft.fecha),
  };

  const metaPayload = {
    ubicacion: String(draft.ubicacion || '').trim(),
    categoria: String(draft.categoria || '').trim(),
    destacado: Boolean(draft.destacado),
    guia_id: draft.guia_id || null,
    autor_tipo: draft.autor_tipo || 'editorial',
    autor_codigo: String(draft.autor_codigo || '').trim(),
    observacion_admin: String(draft.observacion_admin || '').trim(),
    etiquetas: normalizeEtiquetas(draft.etiquetas),
  };

  const isEditExisting = Boolean(existingId && existingId !== 'new');
  const isLocalId = isEditExisting && String(existingId).startsWith('local-relato-');

  if (!isLocalId) {
    try {
      const query = isEditExisting
        ? supabase.from('relatos').update(corePayload).eq('id', existingId).select('*').single()
        : supabase.from('relatos').insert([corePayload]).select('*').single();

      const { data, error } = await query;
      if (error) throw error;

      if (data && data.id) {
        deleteLocalRelatoRecord(data.id);
        saveRelatoEditorialMeta(data.id, metaPayload);
        return {
          relato: enrichRelatoWithMeta(data),
          source: 'supabase',
        };
      }
    } catch (err) {
      const fallbackId = isEditExisting ? String(existingId) : `local-relato-${Date.now()}`;
      const localSaved = saveLocalRelatoRecord({
        id: fallbackId,
        ...corePayload,
        ...metaPayload,
        _localFallback: true,
      });
      saveRelatoEditorialMeta(fallbackId, metaPayload);
      return {
        relato: enrichRelatoWithMeta(localSaved),
        source: 'local',
        warning: err?.message || 'Guardado en respaldo local por restricción de Supabase.',
      };
    }
  }

  const localId = isEditExisting ? String(existingId) : `local-relato-${Date.now()}`;
  const localSaved = saveLocalRelatoRecord({
    id: localId,
    ...corePayload,
    ...metaPayload,
    _localFallback: true,
  });
  saveRelatoEditorialMeta(localId, metaPayload);

  return {
    relato: enrichRelatoWithMeta(localSaved),
    source: 'local',
  };
}

export async function updateRelatoStatusAdmin(relatoOrId, newStatus) {
  const isObj = typeof relatoOrId === 'object' && relatoOrId !== null;
  const id = isObj ? relatoOrId.id : relatoOrId;
  if (!id) throw new Error('ID de relato requerido para actualizar estado.');

  const status = String(newStatus || '').trim();
  const idStr = String(id);

  if (!idStr.startsWith('local-relato-')) {
    try {
      const { data, error } = await supabase
        .from('relatos')
        .update({ estado: status })
        .eq('id', id)
        .select('*')
        .single();

      if (error) throw error;

      const localCopy = getLocalRelatos().find((item) => String(item.id) === idStr);
      if (localCopy) {
        saveLocalRelatoRecord({ ...localCopy, estado: status });
      }

      return {
        relato: enrichRelatoWithMeta(data),
        source: 'supabase',
      };
    } catch (err) {
      const existingLocal = getLocalRelatos().find((item) => String(item.id) === idStr);
      const baseRecord = isObj ? relatoOrId : existingLocal || { id };
      const savedLocal = saveLocalRelatoRecord({
        ...baseRecord,
        id: idStr,
        estado: status,
        _localFallback: true,
      });
      return {
        relato: enrichRelatoWithMeta(savedLocal),
        source: 'local',
        warning: err?.message || 'Estado aplicado en respaldo local.',
      };
    }
  }

  const existingLocal = getLocalRelatos().find((item) => String(item.id) === idStr);
  const baseRecord = existingLocal || (isObj ? relatoOrId : { id: idStr });
  const savedLocal = saveLocalRelatoRecord({
    ...baseRecord,
    id: idStr,
    estado: status,
    _localFallback: true,
  });

  return {
    relato: enrichRelatoWithMeta(savedLocal),
    source: 'local',
  };
}

export async function deleteRelatoAdmin(relatoId) {
  if (!relatoId) return { ok: false };
  const idStr = String(relatoId);

  if (!idStr.startsWith('local-relato-')) {
    try {
      await supabase.from('comentarios_relatos').delete().eq('relato_id', relatoId);
    } catch {
      // Silencioso si no hay comentarios o si cascada ya aplica
    }

    try {
      const { error } = await supabase.from('relatos').delete().eq('id', relatoId);
      if (error) {
        console.warn('Error eliminando relato en Supabase:', error);
      }
    } catch (err) {
      console.warn('Excepción eliminando relato en Supabase:', err);
    }
  }

  deleteLocalRelatoRecord(idStr);
  deleteRelatoEditorialMeta(idStr);
  return { ok: true, id: relatoId };
}

// ============================================================================
// DETECCIÓN DE DUPLICADOS
// ============================================================================

export function findDuplicateRelatos(relatosList = []) {
  const list = Array.isArray(relatosList) ? relatosList : [];
  const byTitle = new Map();

  for (const item of list) {
    const normalizedTitle = String(item?.titulo || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ');
    if (!normalizedTitle) continue;
    if (!byTitle.has(normalizedTitle)) {
      byTitle.set(normalizedTitle, []);
    }
    byTitle.get(normalizedTitle).push(item);
  }

  const groups = [];
  const duplicateIds = [];
  const duplicatePendingIds = [];

  const statusRank = (estado) => {
    if (estado === 'aprobado') return 5;
    if (estado === 'correccion') return 4;
    if (estado === 'pendiente') return 3;
    if (estado === 'pausado') return 2;
    return 1;
  };

  for (const [key, items] of byTitle.entries()) {
    if (items.length <= 1) continue;

    const sorted = [...items].sort((a, b) => {
      const rankDiff = statusRank(b.estado) - statusRank(a.estado);
      if (rankDiff !== 0) return rankDiff;

      const compA = a.completitud_pct ?? enrichRelatoWithMeta(a)?.completitud_pct ?? 0;
      const compB = b.completitud_pct ?? enrichRelatoWithMeta(b)?.completitud_pct ?? 0;
      if (compB !== compA) return compB - compA;

      return new Date(b.fecha || 0).getTime() - new Date(a.fecha || 0).getTime();
    });

    const keep = sorted[0];
    const duplicates = sorted.slice(1);

    for (const dup of duplicates) {
      duplicateIds.push(dup.id);
      if (dup.estado === 'pendiente') {
        duplicatePendingIds.push(dup.id);
      }
    }

    groups.push({
      key,
      titulo: keep.titulo,
      keep,
      duplicates,
      items: sorted,
    });
  }

  return {
    groups,
    duplicateIds,
    duplicatePendingIds,
  };
}

// ============================================================================
// MODERACIÓN Y RESPUESTAS EN COMENTARIOS DE COMUNIDAD
// ============================================================================

export async function createAdminEditorialComment({
  relato_id,
  usuario_nombre = 'Equipo Editorial de Guía a la Carta',
  texto,
  estado = 'aprobado',
}) {
  const cleanText = String(texto || '').trim();
  if (!relato_id || !cleanText) {
    throw new Error('Selecciona un relato y escribe el comentario editorial.');
  }

  const payload = {
    relato_id,
    usuario_nombre: String(usuario_nombre || 'Equipo Editorial de Guía a la Carta').trim(),
    texto: cleanText,
    estado: String(estado || 'aprobado').trim(),
    fecha: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('comentarios_relatos')
    .insert([payload])
    .select('*')
    .single();

  if (error) throw error;
  return data;
}

export async function updateAdminEditorialComment(commentId, patch = {}) {
  if (!commentId) throw new Error('ID de comentario requerido.');
  const allowed = {};
  if (patch.usuario_nombre !== undefined) allowed.usuario_nombre = String(patch.usuario_nombre).trim();
  if (patch.texto !== undefined) allowed.texto = String(patch.texto).trim();
  if (patch.estado !== undefined) allowed.estado = String(patch.estado).trim();
  if (patch.fecha !== undefined) allowed.fecha = normalizeIsoDate(patch.fecha);

  const { data, error } = await supabase
    .from('comentarios_relatos')
    .update(allowed)
    .eq('id', commentId)
    .select('*')
    .single();

  if (error) throw error;
  return data;
}

export async function deleteAdminEditorialComment(commentId) {
  if (!commentId) throw new Error('ID de comentario requerido.');
  const { error } = await supabase
    .from('comentarios_relatos')
    .delete()
    .eq('id', commentId);

  if (error) throw error;
  return true;
}

export async function approveAllPendingComments(commentIds = []) {
  const ids = Array.isArray(commentIds) ? commentIds.filter(Boolean) : [];
  if (ids.length === 0) return { updated: 0 };

  const { data, error } = await supabase
    .from('comentarios_relatos')
    .update({ estado: 'aprobado' })
    .in('id', ids)
    .select('id');

  if (error) throw error;
  return { updated: Array.isArray(data) ? data.length : ids.length };
}
