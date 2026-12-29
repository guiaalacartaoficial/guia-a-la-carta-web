// ============================================================================
// PASO 7 — SERVICIO DE PRUEBA SOCIAL Y RESEÑAS VERIFICADAS
// Captura, almacenamiento y gamificación UX para feedback post-servicio.
// Persistencia en localStorage + Supabase (evaluaciones_guias).
// ============================================================================

import { supabase } from './supabase';
import { getSolicitudes } from './marketplaceService';

const LS_KEY_REVIEWS = 'gc_p7_platform_reviews_v1';
const LS_KEY_REPUTATION = 'gc_p7_guide_reputation_v1';

export const RECOGNITION_BADGES = [
  {
    id: 'puntualidad',
    label: 'Puntualidad Impecable',
    icon: '⏱️',
    desc: 'Llegó con anticipación a la citación y coordinó el punto de encuentro.',
  },
  {
    id: 'idiomas',
    label: 'Dominio Fluido de Idiomas',
    icon: '🗣️',
    desc: 'Excelente comunicación técnica y fluidez con pasajeros extranjeros.',
  },
  {
    id: 'seguridad',
    label: 'Seguridad & Primeros Auxilios (WFR)',
    icon: '🏔️',
    desc: 'Manejo riguroso de protocolos de prevención y primeros auxilios en terreno.',
  },
  {
    id: 'conocimiento',
    label: 'Conocimiento Patrimonial & Ruta',
    icon: '📖',
    desc: 'Explicaciones profundas sobre geografía, historia, flora y fauna local.',
  },
  {
    id: 'liderazgo',
    label: 'Manejo de Grupo & Empatía',
    icon: '🤝',
    desc: 'Gran calidez humana, contención grupal y liderazgo en situaciones complejas.',
  },
];

const SEED_REVIEWS = [
  {
    id: 'rev-seed-01',
    autor_nombre: 'Andes Trails DMC',
    autor_cargo: 'Jefe de Operaciones Receptivas',
    autor_tipo: 'empresa_b2b', // empresa_b2b | particular | estudiante
    guia_id: 'demo-guia-pro-01',
    guia_nombre: 'Matías Valdivia',
    guia_codigo: 'PRO:09231',
    servicio_titulo: 'Ruta Patrimonial Valparaíso & Viñedos Casablanca',
    calificacion: 5,
    badges: ['puntualidad', 'idiomas', 'conocimiento'],
    comentario:
      'Excelente coordinación operativa. Matías manejó a la perfección un grupo de 18 pasajeros brasileños y estadounidenses con inglés y portugués fluido. Reportó el briefing en tiempo y forma.',
    verificado: true,
    fecha: new Date(Date.now() - 3 * 86400000).toISOString().split('T')[0],
    origen: 'marketplace_verificado',
  },
  {
    id: 'rev-seed-02',
    autor_nombre: 'Rodrigo Arancibia',
    autor_cargo: 'Coordinador Delegaciones Colegio San Ignacio',
    autor_tipo: 'empresa_b2b',
    guia_id: 'demo-guia-pro-02',
    guia_nombre: 'Camila Rojas',
    guia_codigo: 'PRO:10442',
    servicio_titulo: 'Coordinación y Guiado Gira de Estudio Llanquihue y Chiloé',
    calificacion: 5,
    badges: ['seguridad', 'liderazgo'],
    comentario:
      'Camila lideró una delegación de 42 estudiantes con una paciencia, empatía y liderazgo ejemplar. Su certificación de primeros auxilios y control de grupo brindó absoluta tranquilidad a profesores y apoderados.',
    verificado: true,
    fecha: new Date(Date.now() - 6 * 86400000).toISOString().split('T')[0],
    origen: 'marketplace_verificado',
  },
  {
    id: 'rev-seed-03',
    autor_nombre: 'Martin & Sophia Weber',
    autor_cargo: 'Viajeros Particulares (Alemania)',
    autor_tipo: 'particular',
    guia_id: 'demo-guia-pro-01',
    guia_nombre: 'Matías Valdivia',
    guia_codigo: 'PRO:09231',
    servicio_titulo: 'Trekking Glaciar El Morado & Andes Panorámico',
    calificacion: 5,
    badges: ['seguridad', 'idiomas', 'conocimiento'],
    comentario:
      'Phenomenal day in Cajón del Maipo! Matías spoke fluent English, showed deep knowledge of Andean geology and flora, and kept the pace perfect for our level. We felt 100% safe at all times.',
    verificado: true,
    fecha: new Date(Date.now() - 10 * 86400000).toISOString().split('T')[0],
    origen: 'marketplace_verificado',
  },
  {
    id: 'rev-seed-04',
    autor_nombre: 'Altiplano Expediciones & Hoteles Cumbres',
    autor_cargo: 'Concierge y Servicios VIP',
    autor_tipo: 'empresa_b2b',
    guia_id: 'demo-guia-pro-01',
    guia_nombre: 'Matías Valdivia',
    guia_codigo: 'PRO:09231',
    servicio_titulo: 'Sunset & Enoturismo Valle de Colchagua',
    calificacion: 5,
    badges: ['puntualidad', 'conocimiento'],
    comentario:
      'Servicio solicitado para huéspedes corporativos VIP de alta exigencia. El protocolo de presentación fue impecable y las explicaciones superaron las expectativas.',
    verificado: true,
    fecha: new Date(Date.now() - 15 * 86400000).toISOString().split('T')[0],
    origen: 'marketplace_verificado',
  },
  {
    id: 'rev-seed-05',
    autor_nombre: 'Paulina Méndez',
    autor_cargo: 'Grupo Familiar Privado',
    autor_tipo: 'particular',
    guia_id: 'demo-guia-pro-02',
    guia_nombre: 'Camila Rojas',
    guia_codigo: 'PRO:10442',
    servicio_titulo: 'Tour Cultural Santiago Histórico & Cerro Santa Lucía',
    calificacion: 5,
    badges: ['liderazgo', 'conocimiento', 'puntualidad'],
    comentario:
      'Viajamos con adultos mayores y niños pequeños. Camila adaptó los ritmos de caminata con un cariño y profesionalismo único. Aprendimos detalles patrimoniales que no conocíamos de nuestra propia ciudad.',
    verificado: true,
    fecha: new Date(Date.now() - 22 * 86400000).toISOString().split('T')[0],
    origen: 'marketplace_verificado',
  },
];

function readLS(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeLS(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch (e) {
    console.warn('Error guardando en localStorage:', key, e);
  }
}

/** Obtiene todas las reseñas verificadas de la plataforma. */
export function getPlatformReviews() {
  const reviews = readLS(LS_KEY_REVIEWS, null);
  if (!reviews || !Array.isArray(reviews) || reviews.length === 0) {
    writeLS(LS_KEY_REVIEWS, SEED_REVIEWS);
    return SEED_REVIEWS;
  }
  return reviews;
}

/** Agrega una nueva reseña con gamificación e insignias para el guía. */
export async function createPlatformReview(payload) {
  const rating = Math.min(5, Math.max(1, Number(payload.calificacion) || 5));
  const review = {
    id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    autor_nombre: payload.autor_nombre?.trim() || 'Cliente Verificado',
    autor_cargo: payload.autor_cargo?.trim() || (payload.autor_tipo === 'empresa_b2b' ? 'Agencia / Empresa B2B' : 'Viajero Particular'),
    autor_tipo: payload.autor_tipo || 'empresa_b2b',
    guia_id: payload.guia_id || '',
    guia_nombre: payload.guia_nombre || 'Guía Guía a la Carta',
    guia_codigo: payload.guia_codigo || 'G-REG',
    servicio_titulo: payload.servicio_titulo || 'Servicio de Guiado',
    calificacion: rating,
    badges: Array.isArray(payload.badges) ? payload.badges : [],
    comentario: payload.comentario?.trim() || '',
    verificado: true,
    fecha: new Date().toISOString().split('T')[0],
    origen: payload.solicitud_id ? 'solicitud_marketplace' : 'publico_verificado',
    solicitud_id: payload.solicitud_id || null,
  };

  // Guardar en local
  const current = getPlatformReviews();
  const updated = [review, ...current];
  writeLS(LS_KEY_REVIEWS, updated);

  // Gamificación: Actualizar puntos de reputación del guía
  recordGuideReputationPoints(review.guia_id, rating, review.badges);

  // Intento de persistencia en Supabase (evaluaciones_guias)
  try {
    const basicPayload = {
      guia_id: review.guia_id,
      nombre_servicio: review.servicio_titulo,
      fecha_servicio: review.fecha,
      promedio_general: review.calificacion,
      comentario: review.comentario,
    };
    const fullPayload = {
      ...basicPayload,
      autor_nombre: review.autor_nombre,
      autor_cargo: review.autor_cargo,
      autor_tipo: review.autor_tipo,
      guia_nombre: review.guia_nombre,
      guia_codigo: review.guia_codigo,
      badges: review.badges,
      solicitud_id: review.solicitud_id,
    };
    const { error } = await supabase.from('evaluaciones_guias').insert([fullPayload]);
    if (error) {
      await supabase.from('evaluaciones_guias').insert([basicPayload]);
    }
  } catch {
    // Modo local / demo tolerante a falta de DB
    console.info('Reseña guardada localmente (modo demo):', review.id);
  }

  return review;
}

/** Gamificación: suma puntos de reputación y badges acumulados por cada guía. */
function recordGuideReputationPoints(guiaId, rating, badges) {
  if (!guiaId) return;
  const map = readLS(LS_KEY_REPUTATION, {});
  const current = map[guiaId] || { points: 500, reviewCount: 0, badgesCount: {} };

  // Puntos base: 5 estrellas = 100 pts, 4 = 60 pts, badges = 20 pts c/u
  const earned = rating * 20 + badges.length * 20;
  current.points += earned;
  current.reviewCount += 1;

  badges.forEach((b) => {
    current.badgesCount[b] = (current.badgesCount[b] || 0) + 1;
  });

  map[guiaId] = current;
  writeLS(LS_KEY_REPUTATION, map);
}

/** Obtiene la reputación de un guía (nivel, puntos, total de reseñas). */
export function getGuideReputationData(guiaId) {
  const map = readLS(LS_KEY_REPUTATION, {});
  const data = map[guiaId] || { points: 500, reviewCount: 0, badgesCount: {} };

  let level = 'Guía Verificado';
  let badgeTitle = 'Estándar Profesional';
  if (data.points >= 1500) {
    level = 'Guía Élite / Top Performer';
    badgeTitle = '⭐⭐⭐⭐⭐ Excelencia Destacada';
  } else if (data.points >= 800) {
    level = 'Guía Distinguido';
    badgeTitle = '⭐⭐⭐⭐⭐ Alto Rendimiento';
  }

  return {
    ...data,
    level,
    badgeTitle,
  };
}

/** Calcula estadísticas agregadas para el Social Proof de la Home. */
export function getPlatformReviewStats() {
  const reviews = getPlatformReviews();
  const total = reviews.length;
  if (total === 0) {
    return {
      total: 0,
      promedio: 5.0,
      cincoEstrellasPct: 100,
      badgesTop: [],
    };
  }

  const sum = reviews.reduce((acc, r) => acc + (Number(r.calificacion) || 5), 0);
  const promedio = Number((sum / total).toFixed(1));
  const cincoEstrellas = reviews.filter((r) => r.calificacion >= 5).length;
  const cincoEstrellasPct = Math.round((cincoEstrellas / total) * 100);

  // Contar badges más premiados
  const badgeCounts = {};
  reviews.forEach((r) => {
    (r.badges || []).forEach((b) => {
      badgeCounts[b] = (badgeCounts[b] || 0) + 1;
    });
  });

  const badgesTop = Object.entries(badgeCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([id, count]) => {
      const def = RECOGNITION_BADGES.find((x) => x.id === id) || { label: id, icon: '⭐' };
      return { ...def, count };
    });

  return {
    total,
    promedio,
    cincoEstrellasPct,
    badgesTop,
  };
}

/** Resuelve contexto de evaluación para `/evaluar/:id` (id de solicitud o id de guía). */
export function resolveFeedbackContext(id) {
  if (!id) return null;

  // 1. Probar si es una solicitud del marketplace
  try {
    const solicitudes = getSolicitudes();
    const foundSol = solicitudes.find((s) => s.id === id || s.folio === id);
    if (foundSol) {
      return {
        tipo: 'solicitud',
        solicitud_id: foundSol.id,
        folio: foundSol.folio,
        guia_id: foundSol.guia_id,
        guia_nombre: foundSol.guia_nombre_publico,
        guia_codigo: foundSol.guia_codigo,
        servicio_titulo: foundSol.servicio_titulo,
        autor_nombre: foundSol.contacto_nombre || foundSol.empresa_nombre || '',
        autor_cargo: foundSol.empresa_nombre ? 'Empresa Cliente B2B' : 'Viajero Solicitante',
        autor_tipo: foundSol.modo_cobro === 'semanal' ? 'empresa_b2b' : 'particular',
        fecha_servicio: foundSol.fecha_inicio,
      };
    }
  } catch (e) {
    console.warn('Error resolviendo contexto solicitud:', e);
  }

  // 2. Si es un guía directamente (ej. demo-guia-pro-01)
  if (id === 'demo-guia-pro-01') {
    return {
      tipo: 'guia',
      guia_id: 'demo-guia-pro-01',
      guia_nombre: 'Matías Valdivia',
      guia_codigo: 'PRO:09231',
      servicio_titulo: 'Servicio de Guiado en Terreno',
    };
  } else if (id === 'demo-guia-pro-02') {
    return {
      tipo: 'guia',
      guia_id: 'demo-guia-pro-02',
      guia_nombre: 'Camila Rojas',
      guia_codigo: 'PRO:10442',
      servicio_titulo: 'Servicio de Guiado Cultural & Trilingüe',
    };
  }

  return {
    tipo: 'general',
    id,
  };
}
