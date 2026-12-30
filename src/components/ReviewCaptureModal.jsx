import React, { useState } from 'react';
import {
  Star,
  X,
  CheckCircle,
  Award,
  Sparkles,
  ShieldCheck,
  Building,
  User,
  Heart,
} from 'lucide-react';
import {
  RECOGNITION_BADGES,
  createPlatformReview,
} from '../services/reviewService';
import './CommunityReviews.css';

const RATING_LABELS = {
  1: '1 Estrella · Insuficiente',
  2: '2 Estrellas · Regular',
  3: '3 Estrellas · Bueno',
  4: '4 Estrellas · Muy Bueno',
  5: '5 Estrellas · ¡Experiencia Excepcional!',
};

const ReviewCaptureModal = ({
  isOpen,
  onClose,
  initialData = {},
  onReviewCreated,
}) => {
  const [calificacion, setCalificacion] = useState(initialData.calificacion || 5);
  const [hoverRating, setHoverRating] = useState(0);
  const [selectedBadges, setSelectedBadges] = useState(initialData.badges || ['puntualidad', 'conocimiento']);
  const [autorNombre, setAutorNombre] = useState(initialData.autor_nombre || '');
  const [autorCargo, setAutorCargo] = useState(initialData.autor_cargo || '');
  const [autorTipo, setAutorTipo] = useState(initialData.autor_tipo || 'empresa_b2b');
  const [guiaNombre, setGuiaNombre] = useState(initialData.guia_nombre || '');
  const [servicioTitulo, setServicioTitulo] = useState(initialData.servicio_titulo || '');
  const [comentario, setComentario] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const toggleBadge = (badgeId) => {
    setSelectedBadges((prev) =>
      prev.includes(badgeId)
        ? prev.filter((id) => id !== badgeId)
        : [...prev, badgeId]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!autorNombre.trim()) {
      setError('Por favor indica tu nombre o el de tu empresa.');
      return;
    }
    if (!guiaNombre.trim()) {
      setError('Por favor indica el nombre del guía que te atendió.');
      return;
    }
    if (!comentario.trim() || comentario.trim().length < 15) {
      setError('Por favor escribe un comentario de al menos 15 caracteres sobre tu experiencia.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createPlatformReview({
        autor_nombre: autorNombre,
        autor_cargo: autorCargo,
        autor_tipo: autorTipo,
        guia_nombre: guiaNombre,
        guia_id: initialData.guia_id || '',
        guia_codigo: initialData.guia_codigo || 'G-OFICIAL',
        servicio_titulo: servicioTitulo || 'Servicio de Guiado Profesional',
        calificacion,
        badges: selectedBadges,
        comentario,
        solicitud_id: initialData.solicitud_id || null,
      });

      setSuccess(true);
      if (onReviewCreated) onReviewCreated(created);
    } catch {
      setError('No se pudo guardar la reseña. Inténtalo nuevamente.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    setSuccess(false);
    setError('');
    onClose();
  };

  return (
    <div className="cr-modal-overlay rcm-overlay" onClick={handleClose}>
      <style>{`
        .cr-modal-card.rcm-card {
          width: min(100%, 620px);
          max-height: 90dvh;
          overflow-y: auto;
          box-sizing: border-box;
        }
        .rcm-card .cr-modal-close {
          min-width: 40px;
          min-height: 40px;
        }
        .rcm-card .cr-modal-footer {
          position: sticky;
          bottom: 0;
          background: #fff;
          padding: 0.9rem 0 0.25rem;
          flex-wrap: wrap;
          z-index: 4;
        }
        .rcm-card .cr-modal-footer .btn {
          min-height: 44px;
        }
        @media (max-width: 600px) {
          .cr-modal-overlay.rcm-overlay {
            padding: 0.75rem;
          }
          .cr-modal-card.rcm-card {
            padding: 1.25rem 1rem 1rem;
            border-radius: 16px;
          }
          .rcm-card .cr-input,
          .rcm-card .cr-textarea {
            font-size: 16px;
          }
          .rcm-card .cr-modal-footer {
            flex-direction: column-reverse;
          }
          .rcm-card .cr-modal-footer .btn {
            width: 100%;
            justify-content: center;
          }
        }
      `}</style>
      <div className="cr-modal-card rcm-card" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="cr-modal-close"
          onClick={handleClose}
          aria-label="Cerrar modal"
        >
          <X size={20} />
        </button>

        {success ? (
          <div className="cr-modal-success text-center">
            <div className="cr-success-icon-badge">
              <Sparkles size={36} color="#0E5B4C" />
            </div>
            <h3>¡Gracias por tu Opinión Verificada!</h3>
            <p>
              Tu evaluación ha sido registrada y publicada en la plataforma con el sello oficial de
              <strong> Experiencia Verificada Guía a la Carta</strong>.
            </p>
            <div className="cr-success-gamification-box">
              <Award size={24} color="#0E5B4C" />
              <div>
                <strong>+100 Puntos de Reputación para el Guía</strong>
                <span>Has reconocido su profesionalismo e impulsado su visibilidad nacional.</span>
              </div>
            </div>
            <button type="button" className="btn btn-primary mt-4" onClick={handleClose}>
              Cerrar y Ver Reseñas
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="cr-modal-form">
            <div className="cr-modal-header">
              <span className="cr-pill-badge">
                <ShieldCheck size={14} /> Evaluación Verificada
              </span>
              <h2>Evaluar Servicio & Dejar Reseña</h2>
              <p>
                Tu retroalimentación premia el buen desempeño de los guías y ayuda a agencias y viajeros a tomar mejores decisiones operativas.
              </p>
            </div>

            {error && <div className="cr-modal-alert-error">{error}</div>}

            {/* SECCIÓN 1: TIPO DE CLIENTE */}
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
                  <span>Viajero / Grupo Particular</span>
                </button>
              </div>
            </div>

            {/* SECCIÓN 2: CALIFICACIÓN INTERACTIVA (GAMIFICACIÓN REACT) */}
            <div className="cr-form-group text-center cr-stars-rating-box">
              <label className="cr-label">Calificación General de la Experiencia</label>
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
                      aria-label={`Calificar con ${star} estrellas`}
                    >
                      <Star
                        size={34}
                        fill={active ? '#FBBC04' : 'none'}
                        stroke={active ? '#FBBC04' : '#CBD5E1'}
                      />
                    </button>
                  );
                })}
              </div>
              <span className="cr-rating-caption">
                {RATING_LABELS[hoverRating || calificacion]}
              </span>
            </div>

            {/* SECCIÓN 3: INSIGNIAS DE RECONOCIMIENTO (GAMIFICACIÓN) */}
            <div className="cr-form-group">
              <label className="cr-label">
                Otorga insignias de mérito al guía (selecciona las que correspondan):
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

            {/* SECCIÓN 4: DATOS DEL EVALUADOR Y DEL GUÍA */}
            <div className="cr-form-row-2col">
              <div className="cr-form-group">
                <label className="cr-label">Tu Nombre o Razón Social *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: TurisAndes DMC o Carlos Soto"
                  value={autorNombre}
                  onChange={(e) => setAutorNombre(e.target.value)}
                  className="cr-input"
                />
              </div>

              <div className="cr-form-group">
                <label className="cr-label">Cargo / Detalle de Pasajero</label>
                <input
                  type="text"
                  placeholder="Ej: Jefe de Operaciones o Viajero"
                  value={autorCargo}
                  onChange={(e) => setAutorCargo(e.target.value)}
                  className="cr-input"
                />
              </div>
            </div>

            <div className="cr-form-row-2col">
              <div className="cr-form-group">
                <label className="cr-label">Guía que prestó el servicio *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Matías Valdivia o Camila Rojas"
                  value={guiaNombre}
                  onChange={(e) => setGuiaNombre(e.target.value)}
                  className="cr-input"
                />
              </div>

              <div className="cr-form-group">
                <label className="cr-label">Servicio o Ruta Operada</label>
                <input
                  type="text"
                  placeholder="Ej: Tour Viña y Valparaíso o Glaciar El Morado"
                  value={servicioTitulo}
                  onChange={(e) => setServicioTitulo(e.target.value)}
                  className="cr-input"
                />
              </div>
            </div>

            {/* SECCIÓN 5: COMENTARIO */}
            <div className="cr-form-group">
              <label className="cr-label">Tu Opinión y Detalles del Servicio *</label>
              <textarea
                required
                rows={4}
                placeholder="Cuéntanos cómo fue el desempeño en terreno, puntualidad, manejo de pasajeros, trato y resolución operativa..."
                value={comentario}
                onChange={(e) => setComentario(e.target.value)}
                className="cr-textarea"
              />
            </div>

            <div className="cr-modal-footer">
              <button type="button" className="btn btn-secondary" onClick={handleClose}>
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="btn btn-primary cr-btn-submit"
              >
                {submitting ? 'Publicando...' : '⭐ Publicar Reseña Verificada'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default ReviewCaptureModal;
