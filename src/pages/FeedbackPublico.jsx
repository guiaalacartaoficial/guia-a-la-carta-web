import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Star,
  CheckCircle,
  ShieldCheck,
  Building,
  User,
  Sparkles,
  Award,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import {
  RECOGNITION_BADGES,
  createPlatformReview,
  resolveFeedbackContext,
} from '../services/reviewService';
import SEOHead from '../components/SEOHead';
import analyticsService from '../services/analyticsService';
import '../components/CommunityReviews.css';

const RATING_DESCRIPTIONS = {
  1: '1 Estrella · Insuficiente',
  2: '2 Estrellas · Regular',
  3: '3 Estrellas · Bueno',
  4: '4 Estrellas · Muy Bueno',
  5: '5 Estrellas · ¡Experiencia Excepcional!',
};

const FeedbackPublico = () => {
  const { id } = useParams();

  const [calificacion, setCalificacion] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [selectedBadges, setSelectedBadges] = useState(['puntualidad', 'conocimiento']);
  const [autorNombre, setAutorNombre] = useState('');
  const [autorCargo, setAutorCargo] = useState('');
  const [autorTipo, setAutorTipo] = useState('empresa_b2b');
  const [guiaNombre, setGuiaNombre] = useState('');
  const [guiaId, setGuiaId] = useState('');
  const [guiaCodigo, setGuiaCodigo] = useState('');
  const [servicioTitulo, setServicioTitulo] = useState('');
  const [comentario, setComentario] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  // Carga automática del contexto si viene un id en la URL
  useEffect(() => {
    if (id) {
      const ctx = resolveFeedbackContext(id);
      if (ctx) {
        if (ctx.guia_nombre) setGuiaNombre(ctx.guia_nombre);
        if (ctx.guia_id) setGuiaId(ctx.guia_id);
        if (ctx.guia_codigo) setGuiaCodigo(ctx.guia_codigo);
        if (ctx.servicio_titulo) setServicioTitulo(ctx.servicio_titulo);
        if (ctx.autor_nombre) setAutorNombre(ctx.autor_nombre);
        if (ctx.autor_cargo) setAutorCargo(ctx.autor_cargo);
        if (ctx.autor_tipo) setAutorTipo(ctx.autor_tipo);
      }
    }
  }, [id]);

  const toggleBadge = (badgeId) => {
    setSelectedBadges((prev) =>
      prev.includes(badgeId)
        ? prev.filter((b) => b !== badgeId)
        : [...prev, badgeId]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!autorNombre.trim()) {
      setError('Indica tu nombre o el de tu agencia.');
      return;
    }
    if (!guiaNombre.trim()) {
      setError('Indica el nombre del guía que operó el servicio.');
      return;
    }
    if (!comentario.trim() || comentario.trim().length < 15) {
      setError('Por favor redacta un breve comentario de al menos 15 caracteres sobre el servicio.');
      return;
    }

    setSubmitting(true);
    try {
      await createPlatformReview({
        autor_nombre: autorNombre,
        autor_cargo: autorCargo,
        autor_tipo: autorTipo,
        guia_nombre: guiaNombre,
        guia_id: guiaId,
        guia_codigo: guiaCodigo,
        servicio_titulo: servicioTitulo || 'Servicio de Guiado Profesional',
        calificacion,
        badges: selectedBadges,
        comentario,
        solicitud_id: id || null,
      });

      // Analítica: Registro de Reseña
      analyticsService.trackReviewSubmitted({
        guideId: guiaId || 'general',
        rating: calificacion,
        badgesCount: selectedBadges.length,
      });

      setSuccess(true);
    } catch {
      setError('Hubo un error al registrar tu evaluación. Inténtalo nuevamente.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="feedback-page" style={{ background: '#f8fafc', minHeight: '85vh', padding: 'calc(var(--nav-height, 74px) + 2rem) 1rem 4rem' }}>
      <div className="container" style={{ maxWidth: '680px', margin: '0 auto' }}>
        <Link
          to="/"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            color: '#0E5B4C',
            fontWeight: 700,
            textDecoration: 'none',
            fontSize: '0.88rem',
            marginBottom: '1.5rem',
          }}
        >
          <ArrowLeft size={16} /> Volver al Inicio
        </Link>

        <div
          style={{
            background: '#fff',
            borderRadius: '20px',
            padding: '2.5rem',
            boxShadow: '0 8px 30px rgba(0, 0, 0, 0.05)',
            border: '1px solid #e2e8f0',
          }}
        >
          {success ? (
            <div className="text-center" style={{ padding: '2rem 1rem' }}>
              <div
                style={{
                  width: '80px',
                  height: '80px',
                  borderRadius: '50%',
                  background: '#e6f4f1',
                  color: '#0E5B4C',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 1.5rem',
                }}
              >
                <Sparkles size={40} />
              </div>

              <h2 style={{ color: '#0A3B31', fontSize: '1.8rem', fontWeight: 900, margin: '0 0 0.5rem' }}>
                ¡Evaluación Publicada con Éxito!
              </h2>

              <p style={{ color: '#475569', fontSize: '1.02rem', lineHeight: 1.6, maxWidth: '480px', margin: '0 auto 2rem' }}>
                Muchas gracias por tu tiempo. Tu opinión ya forma parte de nuestras <strong>Experiencias Verificadas</strong> y aporta transparencia y reconocimiento a la industria turística en Chile.
              </p>

              <div
                style={{
                  background: '#f0fdf4',
                  border: '1px solid #bbf7d0',
                  borderRadius: '14px',
                  padding: '1.25rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '14px',
                  textAlign: 'left',
                  maxWidth: '480px',
                  margin: '0 auto 2.5rem',
                }}
              >
                <Award size={32} color="#15803d" style={{ flexShrink: 0 }} />
                <div>
                  <strong style={{ color: '#166534', fontSize: '0.95rem', display: 'block' }}>
                    +100 Puntos de Reputación Asignados
                  </strong>
                  <span style={{ color: '#15803d', fontSize: '0.85rem' }}>
                    Has premiado el profesionalismo de tu guía con medallas de excelencia operativa.
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
                <Link to="/" className="btn btn-primary" style={{ padding: '0.75rem 1.75rem' }}>
                  Ir al Inicio y Ver Reseñas
                </Link>
                <Link to="/guias" className="btn btn-secondary" style={{ padding: '0.75rem 1.5rem' }}>
                  Explorar Otros Guías
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
                <span className="cr-pill-badge" style={{ marginBottom: '0.75rem' }}>
                  <ShieldCheck size={14} /> Feedback Post-Servicio
                </span>
                <h1 style={{ color: '#0A3B31', fontSize: '1.85rem', fontWeight: 900, margin: '0 0 0.5rem' }}>
                  {guiaNombre ? `Evalúa tu experiencia con ${guiaNombre}` : 'Evalúa tu Servicio con Guía a la Carta'}
                </h1>
                <p style={{ color: '#64748b', fontSize: '0.95rem', margin: 0 }}>
                  {servicioTitulo ? `Servicio: ${servicioTitulo}` : 'Tu evaluación impulsa a los mejores profesionales y ayuda a otros clientes a contratar con confianza.'}
                </p>
              </div>

              {!id && (
                <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '12px', padding: '12px 16px', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.86rem', color: '#166534' }}>
                    💡 ¿Contrataste a través de la plataforma? Si tienes el enlace directo de tu servicio, ingresa desde él para asociar tu reseña automáticamente.
                  </span>
                  <Link to="/guias" style={{ fontSize: '0.84rem', fontWeight: 700, color: '#0E5B4C', textDecoration: 'underline' }}>
                    Explorar Guías Verificados →
                  </Link>
                </div>
              )}

              {error && <div className="cr-modal-alert-error">{error}</div>}

              {/* TIPO DE EVALUADOR */}
              <div className="cr-form-group">
                <label className="cr-label">¿En qué calidad evaluaste el servicio?</label>
                <div className="cr-role-selector">
                  <button
                    type="button"
                    className={`cr-role-btn ${autorTipo === 'empresa_b2b' ? 'active' : ''}`}
                    onClick={() => setAutorTipo('empresa_b2b')}
                  >
                    <Building size={16} />
                    <span>Agencia / Empresa B2B</span>
                  </button>
                  <button
                    type="button"
                    className={`cr-role-btn ${autorTipo === 'particular' ? 'active' : ''}`}
                    onClick={() => setAutorTipo('particular')}
                  >
                    <User size={16} />
                    <span>Viajero / Pasajero</span>
                  </button>
                </div>
              </div>

              {/* CALIFICACIÓN EN ESTRELLAS */}
              <div className="cr-form-group text-center cr-stars-rating-box" style={{ margin: '1.5rem 0' }}>
                <label className="cr-label" style={{ fontSize: '1rem' }}>
                  ¿Cómo calificarías el desempeño general?
                </label>
                <div
                  className="cr-stars-interactive-row"
                  onMouseLeave={() => setHoverRating(0)}
                >
                  {[1, 2, 3, 4, 5].map((star) => {
                    const active = star <= (hoverRating || calificacion);
                    return (
                      <button
                        key={star}
                        type="button"
                        className={`cr-star-btn ${active ? 'active' : ''}`}
                        onMouseEnter={() => setHoverRating(star)}
                        onClick={() => setCalificacion(star)}
                        aria-label={`Calificar ${star} estrellas`}
                      >
                        <Star
                          size={40}
                          fill={active ? '#FBBC04' : 'none'}
                          stroke={active ? '#FBBC04' : '#CBD5E1'}
                        />
                      </button>
                    );
                  })}
                </div>
                <span className="cr-rating-caption" style={{ fontSize: '1rem', marginTop: '6px' }}>
                  {RATING_DESCRIPTIONS[hoverRating || calificacion]}
                </span>
              </div>

              {/* INSIGNIAS DE RECONOCIMIENTO */}
              <div className="cr-form-group">
                <label className="cr-label">
                  Otorga insignias de reconocimiento al guía (selecciona las destacadas):
                </label>
                <div className="cr-badges-grid">
                  {RECOGNITION_BADGES.map((b) => {
                    const selected = selectedBadges.includes(b.id);
                    return (
                      <button
                        key={b.id}
                        type="button"
                        className={`cr-badge-chip ${selected ? 'selected' : ''}`}
                        onClick={() => toggleBadge(b.id)}
                        title={b.desc}
                      >
                        <span className="cr-badge-icon">{b.icon}</span>
                        <span className="cr-badge-txt">{b.label}</span>
                        {selected && <CheckCircle size={14} className="cr-badge-check" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* DATOS DEL EVALUADOR */}
              <div className="cr-form-row-2col">
                <div className="cr-form-group">
                  <label className="cr-label">Tu Nombre o Nombre de Agencia *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej: TurisAndes o Marcela Morales"
                    value={autorNombre}
                    onChange={(e) => setAutorNombre(e.target.value)}
                    className="cr-input"
                  />
                </div>

                <div className="cr-form-group">
                  <label className="cr-label">Cargo o Procedencia</label>
                  <input
                    type="text"
                    placeholder="Ej: Operaciones o Pasajero de Santiago"
                    value={autorCargo}
                    onChange={(e) => setAutorCargo(e.target.value)}
                    className="cr-input"
                  />
                </div>
              </div>

              {/* DATOS DEL SERVICIO (SI NO VIENEN FIJOS) */}
              <div className="cr-form-row-2col">
                <div className="cr-form-group">
                  <label className="cr-label">Nombre del Guía *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej: Matías Valdivia"
                    value={guiaNombre}
                    onChange={(e) => setGuiaNombre(e.target.value)}
                    className="cr-input"
                  />
                </div>

                <div className="cr-form-group">
                  <label className="cr-label">Servicio o Destino Operado</label>
                  <input
                    type="text"
                    placeholder="Ej: Tour Cordillera o Ruta Viñas"
                    value={servicioTitulo}
                    onChange={(e) => setServicioTitulo(e.target.value)}
                    className="cr-input"
                  />
                </div>
              </div>

              {/* COMENTARIO */}
              <div className="cr-form-group">
                <label className="cr-label">Tu Opinión sobre el Servicio *</label>
                <textarea
                  required
                  rows={4}
                  placeholder="Detalla qué fue lo que más valoraste: puntualidad, dominio de idiomas, atención con el grupo, resolución de imprevistos..."
                  value={comentario}
                  onChange={(e) => setComentario(e.target.value)}
                  className="cr-textarea"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn btn-primary"
                style={{
                  width: '100%',
                  padding: '0.85rem',
                  fontSize: '1rem',
                  fontWeight: 800,
                  justifyContent: 'center',
                  marginTop: '1rem',
                }}
              >
                {submitting ? 'Enviando Evaluación...' : '⭐ Publicar Evaluación Verificada'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default FeedbackPublico;
