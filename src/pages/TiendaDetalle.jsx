import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  MapPin,
  Clock,
  Users,
  Compass,
  Globe,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  UserCheck,
  CheckCircle2,
  Share2,
  Award,
  Check,
  Camera,
  Maximize2,
  X,
  ChevronLeft,
  ChevronRight,
  User,
} from 'lucide-react';
import SEOHead from '../components/SEOHead';
import { fetchStoreServiceById } from '../services/profileService';
import './TiendaDetalle.css';

const TiendaDetalle = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [service, setService] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copiedLink, setCopiedLink] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState(null);

  useEffect(() => {
    let isMounted = true;
    const loadService = async () => {
      setLoading(true);
      try {
        const data = await fetchStoreServiceById(id);
        if (isMounted) {
          setService(data);
        }
      } catch (err) {
        console.error('Error al cargar la experiencia:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    loadService();
    return () => {
      isMounted = false;
    };
  }, [id]);

  // Teclado para lightbox
  useEffect(() => {
    if (lightboxIdx === null) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      if (e.key === 'ArrowRight') {
        setLightboxIdx((prev) => (prev < allPhotos.length - 1 ? prev + 1 : 0));
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIdx((prev) => (prev > 0 ? prev - 1 : allPhotos.length - 1));
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  });

  const handleReserve = () => {
    if (!service) return;
    const params = new URLSearchParams({
      guia_id: service.guia_id || service.autor_id || '',
      guia_nombre: service.autor_nombre_publico || '',
      codigo: service.autor_codigo || '',
      servicio_id: service.id || '',
      servicio: service.titulo || '',
      precio: service.precio_publico ? String(service.precio_publico) : '',
      nivel: service.autor_nivel || '',
      region: service.region || '',
      tipo: service.categoria === 'sos' ? 'sos' : service.categoria === 'giras' ? 'giras' : 'circuito',
      guia: service.autor_nombre_publico ? `${service.autor_nombre_publico} (${service.autor_codigo || ''})` : '',
    });
    navigate(`/reservar?${params.toString()}`);
  };

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 3000);
    }
  };

  if (loading) {
    return (
      <div className="tienda-detalle-page" style={{ textAlign: 'center', paddingTop: '150px' }}>
        <div className="container">
          <div className="skeleton-loader" style={{ height: '40px', width: '280px', margin: '0 auto 1.5rem', borderRadius: '12px' }} />
          <div className="skeleton-loader" style={{ height: '520px', borderRadius: '20px' }} />
        </div>
      </div>
    );
  }

  if (!service) {
    return (
      <div className="tienda-detalle-page" style={{ textAlign: 'center', paddingTop: '150px' }}>
        <div className="container">
          <h2 style={{ color: 'var(--c-primary-dark)', fontSize: '2.2rem', marginBottom: '0.8rem' }}>
            Experiencia no encontrada
          </h2>
          <p style={{ color: '#64748b', marginBottom: '2rem' }}>
            La experiencia o servicio solicitado no se encuentra en el catálogo oficial de la Tienda.
          </p>
          <Link to="/tienda" className="tienda-sidebar-btn-primary" style={{ display: 'inline-flex', width: 'auto' }}>
            <ArrowLeft size={16} /> Volver a la Tienda de Experiencias
          </Link>
        </div>
      </div>
    );
  }

  const heroImage = service.foto_url || service.imagen_portada || '/fondo-hero.webp';
  const galleryExtra = Array.isArray(service.galeria_fotos) && service.galeria_fotos.length > 0
    ? service.galeria_fotos.filter(Boolean)
    : (Array.isArray(service.galeria) ? service.galeria.filter(Boolean) : []);
  const allPhotos = [heroImage, ...galleryExtra];

  const guideProfileLink =
    service.autor_id &&
    !String(service.autor_id).startsWith('demo-') &&
    !String(service.autor_id).startsWith('seed-')
      ? `/guias/${service.autor_id}`
      : '/guias';

  // Texto descriptivo de la operación
  const getOperatorDescription = () => {
    if (service.operador_tipo === 'otro_guia') {
      return {
        badge: 'Operación Asignada en Red',
        title: service.operador_nombre || 'Guía Colega de la Plataforma',
        subtitle: `Guía Acreditado SERNATUR coordinado con ${service.autor_nombre_publico}`,
        mode: 'Operado en terreno por colega acreditado de Guía a la Carta',
      };
    }
    if (service.operador_tipo === 'equipo_red') {
      return {
        badge: 'Operación en Equipo / Multi-Guía',
        title: service.operador_nombre || 'Equipo Oficial de Guías de la Red',
        subtitle: `Coordinación centralizada para grupos y delegaciones`,
        mode: 'Operación asistida por equipo de guías certificados',
      };
    }
    if (service.operador_tipo === 'colaborador') {
      return {
        badge: 'Operador / Guía Colaborador Validado',
        title: service.operador_nombre || 'Colaborador Especializado',
        subtitle: `Operación con supervisión y estándares Guía a la Carta`,
        mode: 'Operado bajo convenio y estándares de seguridad WFR',
      };
    }
    return {
      badge: 'Operado Directamente por el Autor',
      title: service.autor_nombre_publico,
      subtitle: `Código Oficial SERNATUR: ${service.autor_codigo}`,
      mode: 'Guía creador titular a cargo de toda la operación en terreno',
    };
  };

  const opInfo = getOperatorDescription();

  return (
    <div className="tienda-detalle-page">
      <SEOHead
        title={`${service.titulo} - Tour en ${service.region || 'Chile'} | Guía a la Carta`}
        description={service.descripcion ? service.descripcion.substring(0, 155) : 'Experiencia turística oficial en Chile.'}
        canonical={`/tienda/${service.id}`}
        ogImage={heroImage}
      />

      {/* ==================== HERO HEADER INMERSIVO (ESTILO WAMANI) ==================== */}
      <header className="tienda-wamani-hero">
        <div className="tienda-wamani-hero-bg" style={{ backgroundImage: `url(${heroImage})` }} />
        <div className="tienda-wamani-hero-overlay" />

        <div className="container tienda-wamani-hero-content">
          <div className="tienda-wamani-top-nav">
            <Link to="/tienda" className="tienda-wamani-back-pill">
              <ArrowLeft size={15} /> Volver a la Tienda
            </Link>

            <nav className="tienda-wamani-breadcrumbs">
              <Link to="/">Inicio</Link> <span>/</span>
              <Link to="/tienda">Tienda</Link> <span>/</span>
              <span className="current">{service.categoria}</span>
            </nav>
          </div>

          <div className="tienda-wamani-hero-badges">
            <span className="hero-pill-badge category">{service.categoria}</span>
            <span className="hero-pill-badge region"><MapPin size={13} /> {service.region}</span>
            {service.modalidad && (
              <span className="hero-pill-badge modality">{service.modalidad}</span>
            )}
          </div>

          <h1 className="tienda-wamani-hero-title">{service.titulo}</h1>

          {service.subtitulo ? (
            <p className="tienda-wamani-hero-subtitle">{service.subtitulo}</p>
          ) : (
            <p className="tienda-wamani-hero-subtitle">
              Experiencia oficial guiada por profesionales verificados SERNATUR con estándares de seguridad WFR.
            </p>
          )}
        </div>
      </header>

      {/* ==================== CUERPO PRINCIPAL ==================== */}
      <div className="container tienda-wamani-body-container">
        {/* ROW DE 4 CARDS: KEY FACTS (ESTILO WAMANI) */}
        <div className="tienda-key-facts-grid">
          <div className="tienda-key-fact-card">
            <div className="key-fact-icon"><Clock size={22} /></div>
            <span className="key-fact-label">Duración</span>
            <strong className="key-fact-value">{service.duracion || 'Por acordar'}</strong>
          </div>

          <div className="tienda-key-fact-card">
            <div className="key-fact-icon"><Compass size={22} /></div>
            <span className="key-fact-label">Dificultad</span>
            <strong className="key-fact-value">{service.dificultad || 'Media'}</strong>
          </div>

          <div className="tienda-key-fact-card">
            <div className="key-fact-icon"><Users size={22} /></div>
            <span className="key-fact-label">Capacidad Máxima</span>
            <strong className="key-fact-value">Hasta {service.cupo_maximo || service.capacidad_max || 12} personas</strong>
          </div>

          <div className="tienda-key-fact-card">
            <div className="key-fact-icon"><Globe size={22} /></div>
            <span className="key-fact-label">Idiomas del Guiado</span>
            <strong className="key-fact-value">
              {Array.isArray(service.idiomas) && service.idiomas.length > 0 ? service.idiomas.join(', ') : 'Español'}
            </strong>
          </div>
        </div>

        {/* CONTENEDOR 2 COLUMNAS (CONTENIDO + STICKY SIDEBAR) */}
        <div className="tienda-detalle-layout">
          <div className="tienda-detalle-main">
            {/* SECCIÓN 1: GALERÍA FOTOGRÁFICA (PORTADA + 3 FOTOS EN RATIO 4:3) */}
            <div className="tienda-premium-card">
              <h2 className="tienda-card-heading">
                <Camera size={20} color="var(--c-primary)" /> Registro Fotográfico de la Experiencia
              </h2>

              <div className="tienda-gallery-section">
                <div
                  className="tienda-gallery-main-hero"
                  onClick={() => setLightboxIdx(0)}
                  title="Clic para ampliar imagen"
                >
                  <img src={heroImage} alt={service.titulo} />
                  <div className="tienda-gallery-zoom-badge">
                    <Maximize2 size={14} /> Ampliar Fotografía
                  </div>
                </div>

                {galleryExtra.length > 0 && (
                  <div className="tienda-gallery-subgrid">
                    {galleryExtra.map((imgUrl, idx) => (
                      <div
                        key={idx}
                        className="tienda-gallery-thumb-slot"
                        onClick={() => setLightboxIdx(idx + 1)}
                        title={`Ver foto de galería ${idx + 1}`}
                      >
                        <img src={imgUrl} alt={`Detalle ${idx + 1}`} />
                        <div className="tienda-gallery-thumb-overlay">
                          <Maximize2 size={18} color="#ffffff" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* SECCIÓN 2: TARJETA DEL GUÍA CREADOR Y OPERADOR OFICIAL */}
            <div className="tienda-operator-showcase">
              <div className="tienda-operator-left">
                <img
                  src={service.autor_foto || '/logo.webp'}
                  alt={service.autor_nombre_publico}
                  className="tienda-operator-avatar"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = '/logo.webp';
                  }}
                />
                <div>
                  <div className="tienda-operator-tag">
                    <UserCheck size={13} /> {opInfo.badge}
                  </div>
                  <h3 className="tienda-operator-name">
                    {service.operador_tipo === 'mismo'
                      ? service.autor_nombre_publico
                      : `${service.autor_nombre_publico} (Creador)`}
                  </h3>
                  <p className="tienda-operator-meta">
                    Código Oficial: <strong>{service.autor_codigo}</strong> · Guía Profesional SERNATUR
                  </p>
                  <span className="tienda-operator-mode-badge">
                    {opInfo.mode}
                  </span>
                </div>
              </div>

              <Link to={guideProfileLink} className="tienda-btn-guide-profile">
                Ver Perfil y Credencial SERNATUR <ArrowRight size={15} />
              </Link>
            </div>

            {/* SECCIÓN 3: DESCRIPCIÓN COMPLETA */}
            <div className="tienda-premium-card">
              <h2 className="tienda-card-heading">
                <Compass size={20} color="var(--c-primary)" /> Acerca de la Experiencia
              </h2>
              <p className="tienda-desc-text">{service.descripcion}</p>
            </div>

            {/* SECCIÓN 4: QUÉ INCLUYE Y QUÉ NO INCLUYE (CHECKLISTS) */}
            {(service.incluye || service.no_incluye) && (
              <div className="tienda-feature-columns">
                {service.incluye && (
                  <div className="tienda-feature-card included">
                    <h4>
                      <CheckCircle2 size={19} color="#16a34a" /> ¿Qué incluye este servicio?
                    </h4>
                    <p>{service.incluye}</p>
                  </div>
                )}

                {service.no_incluye && (
                  <div className="tienda-feature-card not-included">
                    <h4>
                      <ShieldCheck size={19} color="#64748b" /> No incluye / Qué debes traer
                    </h4>
                    <p>{service.no_incluye}</p>
                  </div>
                )}
              </div>
            )}

            {/* SECCIÓN 5: SELLO OFICIAL DE CONTRATACIÓN PROTEGIDA */}
            <div className="tienda-trust-banner">
              <div className="tienda-trust-icon">
                <ShieldCheck size={28} />
              </div>
              <div>
                <strong>Estándar y Garantía Oficial Guía a la Carta</strong>
                <p>
                  Todas las experiencias publicadas cuentan con acreditación en el Registro Nacional SERNATUR, certificación de primeros auxilios en áreas silvestres (WFR/WAFA), protocolo de respaldo operativo inmediato ante contingencias y emisión formal de boleta/factura electrónica.
                </p>
              </div>
            </div>
          </div>

          {/* ==================== COLUMNA LATERAL: BOOKING STICKY ==================== */}
          <aside className="tienda-booking-sidebar">
            <div className="tienda-sidebar-booking-box">
              <span className="tienda-sidebar-price-label">Tarifa Oficial con Garantía</span>
              <div className="tienda-sidebar-price-value">
                ${Number(service.precio_publico || 0).toLocaleString('es-CL')} <span>CLP</span>
              </div>
              <div className="tienda-sidebar-price-badge">
                <Check size={14} /> Valor oficial final sin costos ocultos
              </div>

              <button
                type="button"
                className="tienda-sidebar-btn-primary"
                onClick={handleReserve}
              >
                Reservar / Solicitar Experiencia <ArrowRight size={17} />
              </button>

              <Link to={guideProfileLink} className="tienda-sidebar-btn-secondary">
                <User size={15} /> Ver Perfil de {service.autor_nombre_publico}
              </Link>

              <button
                type="button"
                className="tienda-sidebar-btn-secondary"
                onClick={handleShare}
              >
                <Share2 size={15} /> {copiedLink ? '¡Enlace copiado!' : 'Compartir esta Experiencia'}
              </button>

              <ul className="tienda-sidebar-check-list">
                <li>
                  <Award size={16} color="#0E5B4C" />
                  <span>Guía verificado en Registro Nacional SERNATUR</span>
                </li>
                <li>
                  <ShieldCheck size={16} color="#0E5B4C" />
                  <span>Garantía de reemplazo operativo 24/7</span>
                </li>
                <li>
                  <CheckCircle2 size={16} color="#0E5B4C" />
                  <span>Pago online seguro con Webpay Plus</span>
                </li>
              </ul>
            </div>

            {/* PORTAL B2B */}
            <div className="tienda-sidebar-b2b-box">
              <strong>¿Eres una Empresa o Agencia de Viajes?</strong>
              <p>
                Puedes contratar guías acreditados, itinerarios privados y logística B2B con facturación unificada.
              </p>
              <Link to="/portal-b2b">
                Ir al Portal Empresas B2B →
              </Link>
            </div>
          </aside>
        </div>
      </div>

      {/* ==================== LIGHTBOX MODAL ==================== */}
      {lightboxIdx !== null && allPhotos[lightboxIdx] && (
        <div
          className="portal-modal-overlay"
          onClick={() => setLightboxIdx(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(5, 20, 15, 0.93)',
            backdropFilter: 'blur(8px)',
            zIndex: 99999,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.25rem',
          }}
        >
          <div
            style={{
              position: 'relative',
              maxWidth: '960px',
              width: '100%',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxIdx(null)}
              style={{
                position: 'absolute',
                top: '-46px',
                right: '0',
                background: 'rgba(255, 255, 255, 0.18)',
                border: 'none',
                color: '#fff',
                width: '40px',
                height: '40px',
                borderRadius: '50%',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
              title="Cerrar (Esc)"
            >
              <X size={22} />
            </button>

            <div style={{ position: 'relative', width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <img
                src={allPhotos[lightboxIdx]}
                alt={`Registro ${lightboxIdx + 1}`}
                style={{
                  maxWidth: '100%',
                  maxHeight: '74vh',
                  objectFit: 'contain',
                  borderRadius: '12px',
                  boxShadow: '0 25px 50px rgba(0,0,0,0.5)',
                }}
              />

              {allPhotos.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxIdx((prev) => (prev > 0 ? prev - 1 : allPhotos.length - 1));
                  }}
                  style={{
                    position: 'absolute',
                    left: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'rgba(0, 0, 0, 0.6)',
                    border: '1px solid rgba(255,255,255,0.25)',
                    color: '#fff',
                    width: '44px',
                    height: '44px',
                    borderRadius: '50%',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                  title="Foto anterior"
                >
                  <ChevronLeft size={24} />
                </button>
              )}

              {allPhotos.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxIdx((prev) => (prev < allPhotos.length - 1 ? prev + 1 : 0));
                  }}
                  style={{
                    position: 'absolute',
                    right: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'rgba(0, 0, 0, 0.6)',
                    border: '1px solid rgba(255,255,255,0.25)',
                    color: '#fff',
                    width: '44px',
                    height: '44px',
                    borderRadius: '50%',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                  title="Foto siguiente"
                >
                  <ChevronRight size={24} />
                </button>
              )}
            </div>

            <div style={{ marginTop: '14px', color: '#e2e8f0', fontSize: '0.9rem', fontWeight: 600, display: 'flex', gap: '8px', alignItems: 'center' }}>
              <Camera size={16} color="var(--c-primary)" />
              <span>
                Registro de la Experiencia · {lightboxIdx + 1} de {allPhotos.length}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TiendaDetalle;
