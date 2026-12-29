import { supabase } from './supabase';
import { getDemoReservationsForCompanyOrGuide, getServiceOrderMeta } from './operationsService';

const LS_KEYS = {
  POSTS: 'gc_guia_social_feed_posts_v1',
  LIKES: 'gc_guia_social_feed_likes_v1',
  COMMENTS: 'gc_guia_social_feed_comments_v1',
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
 * Demo seeds de publicaciones para que los guías siempre muestren contenido dinámico.
 */
function getDemoPostsForGuide(guiaId, guideRecord = {}) {
  const hoyStr = new Date().toISOString().split('T')[0];
  const ayer = new Date(Date.now() - 86400000).toISOString().split('T')[0];
  const hace3dias = new Date(Date.now() - 3 * 86400000).toISOString().split('T')[0];

  return [
    {
      id: `demo-post-auto-${guiaId || '01'}`,
      guia_id: String(guiaId || 'demo-guia-pro-01'),
      guia_nombre: guideRecord?.nombres ? `${guideRecord.nombres} ${guideRecord.apellido_paterno}` : 'Joaquín G.',
      guia_foto: guideRecord?.url_foto || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
      tipo: 'auto_servicio',
      titulo: 'Expedición en Terreno: Glaciar El Morado Full Day',
      contenido: 'Hoy estamos operando una jornada técnica de trekking con un grupo de 8 pasajeros. Excelente visibilidad, viento calmo en el valle y condiciones óptimas para aproximación a la morrena.',
      fotos: [
        'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1000&q=80',
        'https://images.unsplash.com/photo-1486870591958-9b9d0d1dda99?auto=format&fit=crop&w=1000&q=80',
      ],
      region: 'Metropolitana',
      lugar: 'Monumento Natural El Morado, Cajón del Maipo',
      fecha_actividad: hoyStr,
      estado_operativo: 'en_terreno', // 'en_terreno' | 'finalizado'
      cantidad_pax: 8,
      empresa_contratante: 'Andes Expeditions SpA',
      likes_count: 14,
      comentarios_count: 3,
      created_at: new Date(Date.now() - 3 * 3600000).toISOString(),
    },
    {
      id: `demo-post-bitacora-${guiaId || '01'}`,
      guia_id: String(guiaId || 'demo-guia-pro-01'),
      guia_nombre: guideRecord?.nombres ? `${guideRecord.nombres} ${guideRecord.apellido_paterno}` : 'Joaquín G.',
      guia_foto: guideRecord?.url_foto || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
      tipo: 'bitacora',
      titulo: 'Condición de nieve en Cordillera Central y recomendación técnica',
      contenido: 'Ayer estuvimos inspeccionando la ruta sobre los 3.200 msnm. Tras las últimas heladas, se detecta nieve dura y placas de hielo en laderas sur. Bastones telescópicos con roseta de nieve y grampones ligeros son altamente recomendados.',
      fotos: [
        'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1000&q=80',
      ],
      region: 'Metropolitana',
      lugar: 'Valle Nevado / Cerro La Parva',
      fecha_actividad: ayer,
      estado_operativo: 'finalizado',
      cantidad_pax: 4,
      likes_count: 22,
      comentarios_count: 4,
      created_at: new Date(Date.now() - 28 * 3600000).toISOString(),
    },
    {
      id: `demo-post-tienda-${guiaId || '01'}`,
      guia_id: String(guiaId || 'demo-guia-pro-01'),
      guia_nombre: guideRecord?.nombres ? `${guideRecord.nombres} ${guideRecord.apellido_paterno}` : 'Joaquín G.',
      guia_foto: guideRecord?.url_foto || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
      tipo: 'experiencia_tienda',
      titulo: 'Nueva fecha abierta en la Tienda: Ascenso Cerro Pintor (4.180m)',
      contenido: 'Abrimos cupos grupales para este fin de semana en nuestra experiencia técnica de media montaña. Incluye guiado acreditado SERNATUR, radiocomunicación VHF y primeros auxilios en áreas remotas.',
      fotos: [
        'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1000&q=80',
      ],
      servicio_tienda_id: 'serv-demo-01',
      servicio_tienda_titulo: 'Ascenso Técnico Cerro Pintor 4.180m',
      servicio_tienda_precio: 65000,
      fecha_actividad: hace3dias,
      estado_operativo: 'finalizado',
      likes_count: 31,
      comentarios_count: 5,
      created_at: new Date(Date.now() - 72 * 3600000).toISOString(),
    },
  ];
}

/**
 * Demo seeds de comentarios
 */
function getDemoComments(postId) {
  return [
    {
      id: `comm-1-${postId}`,
      post_id: postId,
      autor_nombre: 'Rodrigo M. (Guía PRO)',
      autor_tipo: 'guia',
      autor_badge: 'Guía Verificado PRO',
      autor_foto: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
      comentario: '¡Tremenda foto colega! Buena ruta por El Morado, la vista al cerro Arenas está impecable.',
      created_at: new Date(Date.now() - 2 * 3600000).toISOString(),
    },
    {
      id: `comm-2-${postId}`,
      post_id: postId,
      autor_nombre: 'Turismo Andes SpA',
      autor_tipo: 'empresa',
      autor_badge: 'Empresa Turística Verificada',
      autor_foto: '',
      comentario: 'Excelente servicio con nuestros pasajeros brasileños hoy. Puntualidad y liderazgo en montaña de primer nivel.',
      created_at: new Date(Date.now() - 1 * 3600000).toISOString(),
    },
    {
      id: `comm-3-${postId}`,
      post_id: postId,
      autor_nombre: 'Camila Valenzuela',
      autor_tipo: 'pasajero',
      autor_badge: 'Pasajera',
      autor_foto: '',
      comentario: '¡La mejor experiencia de trekking! Joaquín nos cuidó todo el camino y aprendimos muchísimo sobre geología.',
      created_at: new Date(Date.now() - 30 * 60000).toISOString(),
    },
  ];
}

/**
 * Obtiene todas las publicaciones de un guía, asegurando publicación automática del día
 */
export async function fetchGuideFeed({ guiaId, autoGenerateToday = true, guideRecord = null }) {
  const gId = String(guiaId || '');
  let allStored = readLS(LS_KEYS.POSTS, []);

  // Intentar sincronizar con Supabase si existe tabla
  try {
    const { data, error } = await supabase
      .from('publicaciones_guia')
      .select('*')
      .eq('guia_id', gId)
      .order('created_at', { ascending: false });

    if (!error && Array.isArray(data) && data.length > 0) {
      const ids = new Set(data.map((d) => d.id));
      const locals = allStored.filter((p) => p.guia_id === gId && !ids.has(p.id));
      allStored = [...data, ...locals, ...allStored.filter((p) => p.guia_id !== gId)];
      writeLS(LS_KEYS.POSTS, allStored);
    }
  } catch {
    // Modo local / fallback
  }

  let guidePosts = allStored.filter((p) => String(p.guia_id) === gId);

  // Si no tiene publicaciones, inicializar con demos formativos
  if (guidePosts.length === 0) {
    const seeds = getDemoPostsForGuide(gId, guideRecord);
    allStored = [...seeds, ...allStored];
    writeLS(LS_KEYS.POSTS, allStored);
    guidePosts = seeds;
  }

  // --- PUBLICACIÓN AUTOMÁTICA DEL DÍA ---
  if (autoGenerateToday) {
    const hoyStr = new Date().toISOString().split('T')[0];
    const tieneAutoHoy = guidePosts.some(
      (p) => p.tipo === 'auto_servicio' && p.fecha_actividad === hoyStr
    );

    if (!tieneAutoHoy) {
      // Verificar si el guía tiene una reserva asignada para hoy
      const demoReservas = getDemoReservationsForCompanyOrGuide({ guiaId: gId });
      const reservaHoy = demoReservas.find((r) => r.fecha === hoyStr);

      if (reservaHoy) {
        const meta = getServiceOrderMeta(reservaHoy.id, reservaHoy);
        const autoPost = {
          id: `auto-serv-${gId}-${Date.now()}`,
          guia_id: gId,
          guia_nombre: guideRecord?.nombres
            ? `${guideRecord.nombres} ${guideRecord.apellido_paterno}`
            : 'Guía Titular',
          guia_foto: guideRecord?.url_foto || '',
          tipo: 'auto_servicio',
          titulo: `Operación Oficial en Terreno: ${reservaHoy.nombre_servicio || 'Servicio de Turismo'}`,
          contenido: `En curso hoy: el guía se encuentra en terreno operando este servicio para ${meta?.cantidad_pax || 6} pasajeros en la región ${reservaHoy.region || 'Metropolitana'}. Protocolo de montaña y seguridad activados.`,
          fotos: [
            'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1000&q=80',
          ],
          region: reservaHoy.region || 'Metropolitana',
          lugar: meta?.punto_encuentro || 'Ruta oficial en terreno',
          fecha_actividad: hoyStr,
          estado_operativo: meta?.field_check_in_at ? 'en_terreno' : 'programado',
          cantidad_pax: meta?.cantidad_pax || 6,
          empresa_contratante: reservaHoy.empresa_nombre || 'Agencia Asociada',
          likes_count: 5,
          comentarios_count: 1,
          created_at: new Date().toISOString(),
        };

        allStored = [autoPost, ...allStored];
        writeLS(LS_KEYS.POSTS, allStored);
        guidePosts = [autoPost, ...guidePosts];
      }
    }
  }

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
  let postComments = allComments[postId];

  if (!postComments) {
    postComments = getDemoComments(postId);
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

    if (!error && Array.isArray(data) && data.length > 0) {
      postComments = data;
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
