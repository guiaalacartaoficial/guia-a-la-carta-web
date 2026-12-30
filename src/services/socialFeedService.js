import { supabase } from './supabase';

const LS_KEYS = {
  POSTS: 'gc_guia_social_feed_posts_v1',
  LIKES: 'gc_guia_social_feed_likes_v1',
  COMMENTS: 'gc_guia_social_feed_comments_v1',
};

const isDemoPost = (post) => {
  const id = String(post?.id || '');
  return id.startsWith('demo-post-') || id.startsWith('auto-serv-');
};

const isDemoComment = (comment) => {
  const id = String(comment?.id || '');
  return /^comm-[123]-/.test(id);
};

function readLS(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeLS(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn('Error escribiendo en localStorage:', key, e);
  }
}

/**
 * Sanitiza texto para comentarios públicos de pasajeros y anónimos,
 * enmascarando teléfonos y emails para proteger la reserva dentro de la plataforma.
 */
export function sanitizePublicComment(text) {
  if (!text) return '';
  let sanitized = String(text);
  // Email
  sanitized = sanitized.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[correo protegido]');
  // Teléfono chileno / internacional
  sanitized = sanitized.replace(/(?:\+?56\s?9|\b9)\s?\d{4}\s?\d{4}\b/g, '[teléfono protegido]');
  sanitized = sanitized.replace(/\b\d{8,11}\b/g, '[número protegido]');
  return sanitized.trim();
}

/**
 * Obtiene solo las publicaciones reales de un guía (sin posts de prueba ni autogenerados)
 */
export async function fetchGuideFeed({ guiaId }) {
  const gId = String(guiaId || '');
  const rawStored = readLS(LS_KEYS.POSTS, []);
  let allStored = Array.isArray(rawStored) ? rawStored.filter((p) => !isDemoPost(p)) : [];

  // Limpiar cualquier post demo residual guardado previamente en localStorage
  if (Array.isArray(rawStored) && allStored.length !== rawStored.length) {
    writeLS(LS_KEYS.POSTS, allStored);
  }

  // Sincronizar publicaciones reales desde Supabase si existe la tabla
  try {
    const { data, error } = await supabase
      .from('publicaciones_guia')
      .select('*')
      .eq('guia_id', gId)
      .order('created_at', { ascending: false });

    if (!error && Array.isArray(data)) {
      const realRemote = data.filter((p) => !isDemoPost(p));
      const ids = new Set(realRemote.map((d) => d.id));
      const locals = allStored.filter((p) => String(p.guia_id) === gId && !ids.has(p.id));
      allStored = [...realRemote, ...locals, ...allStored.filter((p) => String(p.guia_id) !== gId)];
      writeLS(LS_KEYS.POSTS, allStored);
    }
  } catch {
    // Modo local / fallback
  }

  const guidePosts = allStored.filter((p) => String(p.guia_id) === gId);
  return guidePosts.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}

/**
 * Crea una nueva publicación manual del guía (bitácora o experiencia de la tienda)
 */
export async function createGuidePost(payload) {
  const newPost = {
    id: `post-${Date.now()}`,
    guia_id: String(payload.guia_id || ''),
    guia_nombre: payload.guia_nombre || 'Guía Titular',
    guia_foto: payload.guia_foto || '',
    tipo: payload.tipo || 'bitacora', // 'bitacora' | 'experiencia_tienda' | 'auto_servicio'
    titulo: payload.titulo || 'Actualización desde Terreno',
    contenido: payload.contenido || '',
    fotos: Array.isArray(payload.fotos) ? payload.fotos.filter(Boolean) : [],
    region: payload.region || 'Metropolitana',
    lugar: payload.lugar || '',
    servicio_tienda_id: payload.servicio_tienda_id || null,
    servicio_tienda_titulo: payload.servicio_tienda_titulo || null,
    servicio_tienda_precio: payload.servicio_tienda_precio || null,
    fecha_actividad: payload.fecha_actividad || new Date().toISOString().split('T')[0],
    estado_operativo: payload.estado_operativo || 'finalizado',
    cantidad_pax: payload.cantidad_pax || null,
    empresa_contratante: payload.empresa_contratante || null,
    likes_count: 0,
    comentarios_count: 0,
    created_at: new Date().toISOString(),
  };

  const current = readLS(LS_KEYS.POSTS, []);
  const updated = [newPost, ...current];
  writeLS(LS_KEYS.POSTS, updated);

  try {
    await supabase.from('publicaciones_guia').insert([newPost]);
  } catch {
    // Local fallback
  }

  return newPost;
}

/**
 * Sistema de Likes con persistencia y toggle
 */
export async function togglePostLike(postId, userFingerprint) {
  const allLikes = readLS(LS_KEYS.LIKES, {});
  const userKey = `${postId}_${userFingerprint}`;
  const alreadyLiked = Boolean(allLikes[userKey]);

  if (alreadyLiked) {
    delete allLikes[userKey];
  } else {
    allLikes[userKey] = {
      postId,
      userFingerprint,
      liked_at: new Date().toISOString(),
    };
  }
  writeLS(LS_KEYS.LIKES, allLikes);

  // Actualizar conteo en el post
  const allPosts = readLS(LS_KEYS.POSTS, []);
  let updatedCount = 0;
  const nextPosts = allPosts.map((p) => {
    if (p.id === postId) {
      const currentCount = Number(p.likes_count || 0);
      updatedCount = alreadyLiked ? Math.max(0, currentCount - 1) : currentCount + 1;
      return { ...p, likes_count: updatedCount };
    }
    return p;
  });
  writeLS(LS_KEYS.POSTS, nextPosts);

  return { liked: !alreadyLiked, likesCount: updatedCount };
}

export function isPostLikedByUser(postId, userFingerprint) {
  const allLikes = readLS(LS_KEYS.LIKES, {});
  return Boolean(allLikes[`${postId}_${userFingerprint}`]);
}

/**
 * Obtener comentarios de una publicación
 */
export async function fetchPostComments(postId) {
  const allComments = readLS(LS_KEYS.COMMENTS, {});
  const rawList = Array.isArray(allComments[postId]) ? allComments[postId] : [];
  let postComments = rawList.filter((c) => !isDemoComment(c));

  if (postComments.length !== rawList.length) {
    allComments[postId] = postComments;
    writeLS(LS_KEYS.COMMENTS, allComments);
  }

  // Intentar cargar de Supabase si existe
  try {
    const { data, error } = await supabase
      .from('publicaciones_comentarios')
      .select('*')
      .eq('post_id', postId)
      .order('created_at', { ascending: true });

    if (!error && Array.isArray(data)) {
      postComments = data.filter((c) => !isDemoComment(c));
    }
  } catch {
    // Local fallback
  }

  return postComments;
}

/**
 * Agregar un comentario público a una publicación
 */
export async function addPostComment(postId, {
  autor_nombre,
  autor_tipo = 'anonimo', // 'guia' | 'empresa' | 'pasajero' | 'anonimo'
  autor_badge = 'Viajero',
  autor_foto = '',
  comentario,
}) {
  const cleanText = sanitizePublicComment(comentario);
  if (!cleanText) throw new Error('El comentario no puede estar vacío.');

  const newComment = {
    id: `comm-${Date.now()}`,
    post_id: postId,
    autor_nombre: autor_nombre?.trim() || 'Viajero Anónimo',
    autor_tipo,
    autor_badge,
    autor_foto: autor_foto || '',
    comentario: cleanText,
    created_at: new Date().toISOString(),
  };

  const allComments = readLS(LS_KEYS.COMMENTS, {});
  const list = allComments[postId] || [];
  allComments[postId] = [...list, newComment];
  writeLS(LS_KEYS.COMMENTS, allComments);

  // Incrementar contador en el post
  const allPosts = readLS(LS_KEYS.POSTS, []);
  const nextPosts = allPosts.map((p) => {
    if (p.id === postId) {
      return { ...p, comentarios_count: (Number(p.comentarios_count || 0)) + 1 };
    }
    return p;
  });
  writeLS(LS_KEYS.POSTS, nextPosts);

  try {
    await supabase.from('publicaciones_comentarios').insert([newComment]);
  } catch {
    // Local fallback
  }

  return newComment;
}
