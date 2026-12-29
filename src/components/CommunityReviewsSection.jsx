import React, { useState } from 'react';
import {
  Star,
  ShieldCheck,
  CheckCircle,
  Building,
  User,
  Quote,
  PenLine,
  ChevronLeft,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import {
  getPlatformReviews,
  getPlatformReviewStats,
  RECOGNITION_BADGES,
} from '../services/reviewService';
import ReviewCaptureModal from './ReviewCaptureModal';
import './CommunityReviews.css';

const StarsDisplay = ({ value, size = 16 }) => (
  <span className="cr-stars-row" aria-label={`${value} de 5 estrellas`}>
    {[1, 2, 3, 4, 5].map((i) => (
      <Star
        key={i}
        size={size}
        fill={i <= Math.round(value) ? '#FBBC04' : 'none'}
        stroke={i <= Math.round(value) ? '#FBBC04' : '#CBD5E1'}
      />
    ))}
  </span>
);

const ReviewCard = ({ r }) => {
  const [expanded, setExpanded] = useState(false);
  const isLong = r.comentario && r.comentario.length > 200;

  return (
    <article className="cr-card">
      <Quote className="cr-card-quote" size={32} />

      <header className="cr-card-header">
        <div className="cr-author-avatar">
          {r.autor_tipo === 'empresa_b2b' ? (
            <Building size={20} color="#0E5B4C" />
          ) : (
            <User size={20} color="#0E5B4C" />
          )}
        </div>
        <div className="cr-author-meta">
          <div className="cr-author-name-row">
            <strong className="cr-author-name">{r.autor_nombre}</strong>
            <span className="cr-verified-badge" title="Reseña verificada tras operación en terreno">
              <ShieldCheck size={13} /> Verificado
            </span>
          </div>
          <span className="cr-author-role">{r.autor_cargo}</span>
        </div>
      </header>

      <div className="cr-card-rating-row">
        <StarsDisplay value={r.calificacion} size={17} />
        <span className="cr-service-date">
          {r.fecha ? new Date(r.fecha + 'T00:00:00').toLocaleDateString('es-CL', { month: 'short', year: 'numeric' }) : ''}
        </span>
      </div>

      <div className="cr-card-service-meta">
        <div className="cr-service-title">{r.servicio_titulo}</div>
        <div className="cr-guide-badge">
          <span>Guía:</span> <strong>{r.guia_nombre}</strong>
        </div>
      </div>

      {/* INSIGNIAS DE RECONOCIMIENTO OTORGADAS */}
      {r.badges && r.badges.length > 0 && (
        <div className="cr-card-badges-row">
          {r.badges.map((bId) => {
            const def = RECOGNITION_BADGES.find((b) => b.id === bId);
            if (!def) return null;
            return (
              <span key={bId} className="cr-card-badge-pill" title={def.desc}>
                <span>{def.icon}</span> {def.label}
              </span>
            );
          })}
        </div>
      )}

      <p className={`cr-card-text ${expanded ? 'expanded' : ''}`}>
        "{r.comentario}"
      </p>

      {isLong && (
        <button
          type="button"
          className="cr-card-expand-btn"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? 'Ver menos ▲' : 'Leer reseña completa ▼'}
        </button>
      )}
    </article>
  );
};

const CommunityReviewsSection = () => {
  const [reviews, setReviews] = useState(() => getPlatformReviews());
  const [stats, setStats] = useState(() => getPlatformReviewStats());
  const [filtroTipo, setFiltroTipo] = useState('todas'); // todas | empresa_b2b | particular
  const [page, setPage] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);

  const loadData = () => {
    const list = getPlatformReviews();
    setReviews(list);
    setStats(getPlatformReviewStats());
  };

  const filtered = reviews.filter((r) => {
    if (filtroTipo === 'todas') return true;
    return r.autor_tipo === filtroTipo;
  });

  const perPage = 3;
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const visibleReviews = filtered.slice(page * perPage, page * perPage + perPage);

  return (
    <section className="section-community-reviews">
      <div className="container">
        {/* HEADER DE LA SECCIÓN */}
        <div className="cr-section-header text-center">
          <span className="cr-section-pill">
            <Sparkles size={14} /> Prueba Social de Nuestra Red
          </span>
          <h2>Experiencias Verificadas en Terreno</h2>
          <p className="cr-section-bajada">
            Opiniones y evaluaciones directas de agencias receptivas, operadores turísticos B2B y viajeros que confían en nuestros guías y coordinadores en todo Chile.
          </p>
        </div>

        {/* KPI Y TRUST BAR CON ACCIÓN DE EVALUAR */}
        <div className="cr-kpi-bar">
          <div className="cr-kpi-item">
            <div className="cr-kpi-score">
              <span className="cr-kpi-number">{stats.promedio.toFixed(1)}</span>
              <StarsDisplay value={stats.promedio} size={20} />
            </div>
            <span className="cr-kpi-label">Calificación promedio sobre 5.0</span>
          </div>

          <div className="cr-kpi-item">
            <div className="cr-kpi-score">
              <span className="cr-kpi-number">{stats.cincoEstrellasPct}%</span>
              <span className="cr-kpi-badge-txt">Excelente</span>
            </div>
            <span className="cr-kpi-label">Servicios calificados con 5 estrellas</span>
          </div>

          <div className="cr-kpi-item cr-kpi-action">
            <button
              type="button"
              className="btn btn-primary cr-btn-cta-review"
              onClick={() => setModalOpen(true)}
            >
              <PenLine size={16} />
              <span>Evaluar Servicio / Dejar Reseña</span>
            </button>
            <span className="cr-kpi-action-hint">Verificado tras cada operación</span>
          </div>
        </div>

        {/* FILTROS POR TIPO DE CLIENTE */}
        <div className="cr-filters-bar">
          <button
            type="button"
            className={`cr-filter-btn ${filtroTipo === 'todas' ? 'active' : ''}`}
            onClick={() => { setFiltroTipo('todas'); setPage(0); }}
          >
            Todas ({reviews.length})
          </button>
          <button
            type="button"
            className={`cr-filter-btn ${filtroTipo === 'empresa_b2b' ? 'active' : ''}`}
            onClick={() => { setFiltroTipo('empresa_b2b'); setPage(0); }}
          >
            <Building size={14} />
            <span>Agencias & Empresas B2B ({reviews.filter(r => r.autor_tipo === 'empresa_b2b').length})</span>
          </button>
          <button
            type="button"
            className={`cr-filter-btn ${filtroTipo === 'particular' ? 'active' : ''}`}
            onClick={() => { setFiltroTipo('particular'); setPage(0); }}
          >
            <User size={14} />
            <span>Viajeros Particulares ({reviews.filter(r => r.autor_tipo === 'particular').length})</span>
          </button>
        </div>

        {/* GRID DE RESEÑAS */}
        {visibleReviews.length === 0 ? (
          <div className="cr-empty-state">
            <p>No hay reseñas en esta categoría aún.</p>
          </div>
        ) : (
          <div className="cr-reviews-grid">
            {visibleReviews.map((rev) => (
              <ReviewCard key={rev.id} r={rev} />
            ))}
          </div>
        )}

        {/* PAGINACIÓN ELEGANTE */}
        {totalPages > 1 && (
          <div className="cr-pagination-row">
            <button
              type="button"
              className="cr-page-arrow"
              disabled={page === 0}
              onClick={() => setPage(page - 1)}
              aria-label="Página anterior"
            >
              <ChevronLeft size={18} />
            </button>
            <span className="cr-page-indicator">
              Página {page + 1} de {totalPages}
            </span>
            <button
              type="button"
              className="cr-page-arrow"
              disabled={page >= totalPages - 1}
              onClick={() => setPage(page + 1)}
              aria-label="Página siguiente"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        )}
      </div>

      {/* MODAL DE CAPTURA DE RESEÑAS */}
      <ReviewCaptureModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onReviewCreated={() => {
          loadData();
        }}
      />
    </section>
  );
};

export default CommunityReviewsSection;
