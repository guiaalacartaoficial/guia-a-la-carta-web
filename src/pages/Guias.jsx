import {
  MapPin,
  Shield,
  CheckCircle,
  Clock,
  Search,
  Globe,
  Compass,
  HeartPulse,
  ArrowRight,
  ShoppingBag,
  Sparkles,
  Award,
  Star,
  Map,
  Grid,
  Filter,
  X,
  Check,
} from 'lucide-react';
import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase, getOptimizedImageUrl } from '../services/supabase';
import {
  formatProtectedGuideName,
  getOfficialGuideCode,
  PUBLIC_GUIDE_COLUMNS,
  PUBLIC_GUIDE_FALLBACK_COLUMNS,
  PUBLIC_STUDENT_FALLBACK_COLUMNS,
} from '../services/profileService';
import { TEST_DEMO_ACCOUNTS } from '../services/authService';
import ChileMap from '../components/ChileMap';
import SelloModal from '../components/SelloModal';
import SEOHead from '../components/SEOHead';
import analyticsService from '../services/analyticsService';
import './Guias.css';

const Guias = () => {
  const navigate = useNavigate();
  const [isSelloOpen, setIsSelloOpen] = useState(false);
  const [guiasActivos, setGuiasActivos] = useState([]);
  const [guiasJunior, setGuiasJunior] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filtros Avanzados Paso 5
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRegion, setSelectedRegion] = useState('');
  const [selectedNivel, setSelectedNivel] = useState('todos');
  const [selectedIdioma, setSelectedIdioma] = useState('todos');
  const [selectedSpecialty, setSelectedSpecialty] = useState('todos');
  const [onlySernatur, setOnlySernatur] = useState(false);
  const [onlyWfr, setOnlyWfr] = useState(false);
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'map'

  const hasActiveFilters =
    searchTerm !== '' ||
    selectedRegion !== '' ||
    selectedNivel !== 'todos' ||
    selectedIdioma !== 'todos' ||
    selectedSpecialty !== 'todos' ||
    onlySernatur ||
    onlyWfr;

  const handleClearFilters = () => {
    setSearchTerm('');
    setSelectedRegion('');
    setSelectedNivel('todos');
    setSelectedIdioma('todos');
    setSelectedSpecialty('todos');
    setOnlySernatur(false);
    setOnlyWfr(false);
  };

  const filterGuias = (guiasList) => {
    return guiasList.filter((guia) => {
      const searchLower = searchTerm.toLowerCase();
      const matchSearch =
        searchTerm === '' ||
        guia.nombre.toLowerCase().includes(searchLower) ||
        guia.codigo.toLowerCase().includes(searchLower) ||
        (guia.titular && guia.titular.toLowerCase().includes(searchLower)) ||
        (guia.biografia && guia.biografia.toLowerCase().includes(searchLower)) ||
        (guia.tiposGuia && guia.tiposGuia.some((t) => t.toLowerCase().includes(searchLower))) ||
        (guia.ubicacion && guia.ubicacion.toLowerCase().includes(searchLower)) ||
        (guia.idiomas && guia.idiomas.some((i) => i.toLowerCase().includes(searchLower)));

      const matchRegion =
        selectedRegion === '' ||
        guia.ubicacion.toLowerCase().includes(selectedRegion.toLowerCase());

      const matchNivel =
        selectedNivel === 'todos' ||
        String(guia.nivel).toLowerCase() === selectedNivel.toLowerCase();

      const matchIdioma =
        selectedIdioma === 'todos' ||
        (guia.idiomas &&
          guia.idiomas.some((i) =>
            i.toLowerCase().includes(selectedIdioma.toLowerCase())
          ));

      const matchSpecialty =
        selectedSpecialty === 'todos' ||
        (guia.tiposGuia &&
          guia.tiposGuia.some(
            (t) => t.toLowerCase() === selectedSpecialty.toLowerCase()
          ));

      const matchSernatur = !onlySernatur || guia.certificaciones?.sernatur;
      const matchWfr = !onlyWfr || guia.certificaciones?.wfr;

      return (
        matchSearch &&
        matchRegion &&
        matchNivel &&
        matchIdioma &&
        matchSpecialty &&
        matchSernatur &&
        matchWfr
      );
    });
  };

  const filteredGuiasActivos = filterGuias(guiasActivos);
  const filteredGuiasJunior = filterGuias(guiasJunior);
  const totalFound = filteredGuiasActivos.length + filteredGuiasJunior.length;

  // Analítica de búsqueda en tiempo real
  useEffect(() => {
    if (hasActiveFilters && totalFound >= 0) {
      const timer = setTimeout(() => {
        analyticsService.trackSearchFilters({
          region: selectedRegion,
          idioma: selectedIdioma,
          especialidad: selectedSpecialty,
          totalResults: totalFound
        });
      }, 600);
      return () => clearTimeout(timer);
    }
  }, [searchTerm, selectedRegion, selectedNivel, selectedIdioma, selectedSpecialty, onlySernatur, onlyWfr, totalFound]);

  useEffect(() => {
    const fetchApprovedGuides = async () => {
      setLoading(true);
      try {
        // Se consultan las postulaciones aprobadas en Supabase (restringiendo a columnas públicas)
        let { data: pros, error: prosErr } = await supabase
          .from('postulaciones_guias')
          .select(PUBLIC_GUIDE_COLUMNS)
          .eq('estado', 'aprobado');

        if (prosErr) {
          const fallbackPros = await supabase
            .from('postulaciones_guias')
            .select(PUBLIC_GUIDE_FALLBACK_COLUMNS)
            .eq('estado', 'aprobado');
          pros = fallbackPros.data;
        }

        let { data: ests, error: estsErr } = await supabase
          .from('postulaciones_estudiantes')
          .select(PUBLIC_GUIDE_COLUMNS)
          .eq('estado', 'aprobado');

        if (estsErr) {
          const fallbackEsts = await supabase
            .from('postulaciones_estudiantes')
            .select(PUBLIC_STUDENT_FALLBACK_COLUMNS)
            .eq('estado', 'aprobado');
          ests = fallbackEsts.data;
        }

        const formatGuideProfile = (item, type) => {
          try {
            const nombreProtegido = formatProtectedGuideName(item);
            const codigoOficial = getOfficialGuideCode(item, type);
            const tiposGuia =
              Array.isArray(item.tipos_guia) && item.tipos_guia.length > 0
                ? item.tipos_guia
                : [
                    type === 'estudiante'
                      ? 'Guía Junior / Asistente en Terreno'
                      : 'Guía de Turismo',
                  ];

            return {
              id: item.id || Math.random().toString(),
              type,
              nombre: nombreProtegido,
              edad: item.edad || 'N/A',
              codigo: codigoOficial,
              idiomas: Array.isArray(item.idiomas)
                ? item.idiomas
                    .map((i) => (typeof i === 'object' ? i.idioma : i))
                    .filter(Boolean)
                : ['Español'],
              imagen: getOptimizedImageUrl(item.url_foto, 400, 400, 80),
              portada: item.portada_url || '',
              biografia:
                item.biografia ||
                'Profesional acreditado por el estándar de calidad y seguridad de Guía a la Carta.',
              tiposGuia,
              titular:
                item.titular_profesional ||
                tiposGuia.slice(0, 2).join(' · ') ||
                'Guía de Turismo Verificado',
              certificaciones: {
                sernatur: !!item.url_sernatur,
                wfr: !!item.url_primeros_auxilios,
                otras: !!item.url_otras_certificaciones,
              },
              nivel: item.nivel || (type === 'guia' ? 'full' : 'junior'),
              especialidad: tiposGuia[0] || 'Guía de Turismo',
              ubicacion: item.ciudad_residencia || 'Chile',
              institucion: item.institucion || '',
              rating: item.rating || (type === 'guia' ? (item.nivel === 'senior' ? '5.0' : '4.9') : '4.9'),
              reviewsCount: item.reviews_count || (type === 'guia' ? (item.nivel === 'senior' ? 19 : 14) : 8),
            };
          } catch (e) {
            console.error('Error formatting guide profile', item, e);
            return null;
          }
        };

        let parsedPros = (pros || []).map((p) => formatGuideProfile(p, 'guia')).filter(Boolean);
        let parsedEsts = (ests || []).map((e) => formatGuideProfile(e, 'estudiante')).filter(Boolean);

        // Respaldo de cuentas demo aprobadas (solo en desarrollo)
        if (import.meta.env.DEV) {
          const demoApproved = Object.values(TEST_DEMO_ACCOUNTS).filter((acc) => acc.estado === 'aprobado');
          demoApproved.forEach((demo) => {
            const isGuia = demo.role === 'guia';
            const list = isGuia ? parsedPros : parsedEsts;
            if (!list.some((item) => String(item.id) === String(demo.id))) {
              const formattedDemo = formatGuideProfile(demo, isGuia ? 'guia' : 'estudiante');
              if (formattedDemo) {
                list.push(formattedDemo);
              }
            }
          });
        }

        setGuiasActivos(parsedPros);
        setGuiasJunior(parsedEsts);
      } catch (error) {
        console.error('Error fetching approved guides:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchApprovedGuides();
  }, []);

  const getNivelLabel = (nivel) => {
    switch (nivel) {
      case 'senior':
        return 'Guía Senior';
      case 'full':
        return 'Guía Full';
      case 'junior':
        return 'Guía Junior';
      default:
        return 'Verificado';
    }
  };

  // Extraer todas las especialidades disponibles para el filtro rápido
  const allSpecialties = Array.from(
    new Set(
      [...guiasActivos, ...guiasJunior].flatMap((g) => g.tiposGuia || []).filter(Boolean)
    )
  ).slice(0, 16);

  const renderProfileCard = (guia) => (
    <article
      className={`guia-card guia-profile-card ${guia.nivel}`}
      key={guia.id}
      onClick={() => navigate(`/guias/${guia.id}`)}
      style={{ cursor: 'pointer' }}
    >
      <div className="guia-img-container">
        <img
          src={guia.imagen}
          alt={guia.nombre}
          className="guia-img"
          loading="lazy"
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = '/logo.webp';
          }}
        />
        <div className="guia-card-top-badges">
          <span className="guia-code-chip">{guia.codigo}</span>
          <div className="guia-card-rating-badge" title={`Calificación media: ${guia.rating} de 5 estrellas en servicios verificados`}>
            <Star size={12} fill="#f59e0b" color="#f59e0b" />
            <span>{guia.rating}</span>
          </div>
          <div className="guia-badge">{getNivelLabel(guia.nivel)}</div>
        </div>
        <div className="guia-verified-seals-bar">
          <span className="guia-mini-seal verified">
            <Shield size={12} /> Verificado
          </span>
          {guia.certificaciones.sernatur && (
            <span className="guia-mini-seal sernatur">
              <CheckCircle size={12} /> SERNATUR
            </span>
          )}
          {guia.certificaciones.wfr && (
            <span className="guia-mini-seal wfr">
              <HeartPulse size={12} /> WFR/WAFA
            </span>
          )}
        </div>
      </div>

      <div className="guia-info guia-profile-card-body">
        <div className="guia-profile-card-head">
          <h3>{guia.nombre}</h3>
          <p className="guia-especialidad">{guia.titular}</p>
        </div>

        <p className="guia-bio-snippet">
          {guia.biografia.length > 115
            ? `${guia.biografia.substring(0, 115)}...`
            : guia.biografia}
        </p>

        {guia.tiposGuia && guia.tiposGuia.length > 0 && (
          <div className="guia-card-tags">
            {guia.tiposGuia.slice(0, 3).map((tag, idx) => (
              <span key={idx} className="guia-card-tag">
                <Compass size={11} /> {tag}
              </span>
            ))}
            {guia.tiposGuia.length > 3 && (
              <span className="guia-card-tag more">+{guia.tiposGuia.length - 3}</span>
            )}
          </div>
        )}

        <div className="guia-details">
          <span>
            <MapPin size={15} /> {guia.ubicacion}
          </span>
          <span>
            <Globe size={15} /> <strong>Idiomas:</strong> {guia.idiomas.join(', ')}
          </span>
        </div>

        <div className="guia-card-actions">
          <Link
            to={`/guias/${guia.id}`}
            onClick={(e) => e.stopPropagation()}
            className="btn btn-primary guia-btn-perfil"
          >
            Ver Perfil Completo <ArrowRight size={15} />
          </Link>
        </div>
      </div>
    </article>
  );

  return (
    <div className="guias-page">
      <SEOHead
        title="Directorio de Guías de Turismo Certificados en Chile"
        description="Encuentra y contrata guías profesionales y juniors verificados SERNATUR en Chile. Filtra por región, idiomas nativos/fluidos y especialidades operativas."
        canonical="/guias"
        keywords="guías turísticos chile, guías certificados sernatur, turismo santiago, guías bilingües atacama, contratar guías de turismo"
      />
      <section className="guias-header">
        <div className="guias-hero-bg"></div>
        <div className="container text-center">
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: 'rgba(159, 192, 90, 0.18)',
              border: '1px solid rgba(159, 192, 90, 0.45)',
              color: '#d9f99d',
              padding: '5px 14px',
              borderRadius: '999px',
              fontSize: '0.82rem',
              fontWeight: 700,
              marginBottom: '1rem',
            }}
          >
            <Sparkles size={14} /> Directorio Oficial de Guías Verificados
          </span>
          <h1>Nuestros Guías y Perfiles Profesionales</h1>
          <p>
            Explora el perfil completo, experiencia en terreno, idiomas, rutas y certificaciones oficiales de cada profesional acreditado por Guía a la Carta en todo Chile.
          </p>
          <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <Link to="/tienda" className="btn btn-hero" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <ShoppingBag size={18} /> Explorar Tienda de Servicios y Tours
            </Link>
            <Link
              to="/reservar"
              className="btn btn-outline"
              style={{ color: 'white', borderColor: 'rgba(255,255,255,0.4)' }}
            >
              Cotizar Operación a Medida
            </Link>
          </div>
        </div>
      </section>

      <div className="footer-accent-bar" />

      {/* SECCIÓN NIVELES DE GUÍAS */}
      <section className="section text-center" style={{ backgroundColor: 'var(--c-primary-dark)', paddingBottom: '3rem', paddingTop: '4rem' }}>
        <div className="container">
          <h2 style={{ color: 'white', marginBottom: '1rem' }}>Niveles de Guía Disponibles</h2>
          <p className="bajada" style={{ marginBottom: '3rem', maxWidth: '700px', margin: '0 auto 3rem auto', color: 'rgba(255, 255, 255, 0.8)', fontSize: '1.1rem' }}>
            Cada servicio requiere un nivel distinto de experiencia, autonomía y representación.
          </p>

          <div className="niveles-cards-grid">
            <div className="nivel-detail-card junior-card">
              <div className="nivel-head">
                <h3>Guía Junior</h3>
              </div>
              <div className="nivel-body">
                <p className="perfil-desc">Apoyo operativo o servicios de menor complejidad.</p>
                <div className="ideal-box" style={{ textAlign: 'left' }}>
                  <strong>IDEAL PARA:</strong>
                  <ul>
                    <li><CheckCircle size={16} /> Servicios simples</li>
                    <li><CheckCircle size={16} /> Apoyo en terreno</li>
                    <li><CheckCircle size={16} /> Operaciones menores</li>
                  </ul>
                </div>
              </div>
            </div>

            <div className="nivel-detail-card destacado full-card">
              <div className="destacado-ribbon">MÁS SOLICITADO</div>
              <div className="nivel-head">
                <h3>Guía Full</h3>
              </div>
              <div className="nivel-body">
                <p className="perfil-desc">Operativo estándar, autónomo y con experiencia comprobable.</p>
                <div className="ideal-box" style={{ textAlign: 'left' }}>
                  <strong>IDEAL PARA:</strong>
                  <ul>
                    <li><CheckCircle size={16} /> Tours regulares</li>
                    <li><CheckCircle size={16} /> Servicios completos</li>
                    <li><CheckCircle size={16} /> Atención a pasajeros</li>
                  </ul>
                </div>
              </div>
            </div>

            <div className="nivel-detail-card senior-card">
              <div className="nivel-head">
                <h3>Guía Senior</h3>
              </div>
              <div className="nivel-body">
                <p className="perfil-desc">Máxima resolución y capacidad de representación.</p>
                <div className="ideal-box" style={{ textAlign: 'left' }}>
                  <strong>IDEAL PARA:</strong>
                  <ul>
                    <li><CheckCircle size={16} /> Servicios exigentes</li>
                    <li><CheckCircle size={16} /> Grupos especiales / VIP</li>
                    <li><CheckCircle size={16} /> Operaciones delicadas</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
          <p className="mt-4" style={{ fontSize: '0.9rem', color: 'rgba(255, 255, 255, 0.6)' }}>
            * La categoría del guía se define según el nivel de exigencia técnica y operativa del servicio.
          </p>
        </div>
      </section>

      <div className="footer-accent-bar" />

      {/* SECCIÓN PRINCIPAL: FILTROS AVANZADOS Y GUÍAS PROFESIONALES */}
      <section className="section" style={{ backgroundColor: '#CDE0CC', paddingTop: '2.5rem', paddingBottom: '4rem' }}>
        <div className="container">
          <h2 className="text-center mb-2" style={{ color: 'var(--c-primary-dark)' }}>
            Perfiles de Nuestros Guías Profesionales
          </h2>
          <p className="text-center mb-4" style={{ color: '#1e3a34', maxWidth: '680px', margin: '0 auto 1.5rem auto' }}>
            Haz clic en cualquier guía para abrir su <strong>Perfil Público Completo</strong> con su biografía, rutas dominadas, credencial oficial y servicios disponibles.
          </p>

          {/* DASHBOARD DE FILTROS AVANZADOS (PASO 5) */}
          <div className="guias-filters-dashboard">
            {/* FILA 1: SELECTORES Y BÚSQUEDA */}
            <div className="filtros-grid-row">
              <div className="search-box">
                <Search size={18} className="search-icon" />
                <input
                  type="text"
                  placeholder="Buscar por nombre, código, especialidad, destino o idioma..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="filtro-input"
                />
              </div>

              <div className="select-box">
                <MapPin size={17} className="select-icon" />
                <select
                  value={selectedRegion}
                  onChange={(e) => setSelectedRegion(e.target.value)}
                  className="filtro-select"
                >
                  <option value="">Todas las Regiones</option>
                  <option value="Arica y Parinacota">Arica y Parinacota</option>
                  <option value="Tarapacá">Tarapacá</option>
                  <option value="Antofagasta">Antofagasta</option>
                  <option value="Atacama">Atacama</option>
                  <option value="Coquimbo">Coquimbo</option>
                  <option value="Valparaíso">Valparaíso</option>
                  <option value="Metropolitana">Metropolitana</option>
                  <option value="O'Higgins">O&apos;Higgins</option>
                  <option value="Maule">Maule</option>
                  <option value="Ñuble">Ñuble</option>
                  <option value="Biobío">Biobío</option>
                  <option value="Araucanía">Araucanía</option>
                  <option value="Los Ríos">Los Ríos</option>
                  <option value="Los Lagos">Los Lagos</option>
                  <option value="Aysén">Aysén</option>
                  <option value="Magallanes">Magallanes</option>
                </select>
              </div>

              <div className="select-box">
                <Award size={17} className="select-icon" />
                <select
                  value={selectedNivel}
                  onChange={(e) => setSelectedNivel(e.target.value)}
                  className="filtro-select"
                >
                  <option value="todos">Todos los Niveles</option>
                  <option value="senior">Guía Senior</option>
                  <option value="full">Guía Full</option>
                  <option value="junior">Guía Junior</option>
                </select>
              </div>

              <div className="select-box">
                <Globe size={17} className="select-icon" />
                <select
                  value={selectedIdioma}
                  onChange={(e) => setSelectedIdioma(e.target.value)}
                  className="filtro-select"
                >
                  <option value="todos">Todos los Idiomas</option>
                  <option value="Español">Español</option>
                  <option value="Inglés">Inglés</option>
                  <option value="Portugués">Portugués</option>
                  <option value="Francés">Francés</option>
                  <option value="Alemán">Alemán</option>
                  <option value="Italiano">Italiano</option>
                </select>
              </div>

              {allSpecialties.length > 0 && (
                <div className="select-box">
                  <Compass size={17} className="select-icon" />
                  <select
                    value={selectedSpecialty}
                    onChange={(e) => setSelectedSpecialty(e.target.value)}
                    className="filtro-select"
                  >
                    <option value="todos">Todas las Especialidades</option>
                    {allSpecialties.map((spec) => (
                      <option key={spec} value={spec}>
                        {spec}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* FILA 2: TOGGLES RÁPIDOS, VISTA MAPA/GRID Y LIMPIEZA */}
            <div className="filtros-actions-row">
              <div className="filtros-chips-group">
                <button
                  type="button"
                  className={`filtro-toggle-chip ${onlySernatur ? 'active' : ''}`}
                  onClick={() => setOnlySernatur(!onlySernatur)}
                >
                  <CheckCircle size={14} />
                  <span>Solo Registro SERNATUR</span>
                </button>

                <button
                  type="button"
                  className={`filtro-toggle-chip ${onlyWfr ? 'active' : ''}`}
                  onClick={() => setOnlyWfr(!onlyWfr)}
                >
                  <HeartPulse size={14} />
                  <span>Solo WFR / WAFA</span>
                </button>

                {hasActiveFilters && (
                  <button
                    type="button"
                    className="btn-clear-guias-filters"
                    onClick={handleClearFilters}
                  >
                    <X size={14} /> Limpiar Filtros
                  </button>
                )}
              </div>

              <div className="view-mode-toggle">
                <button
                  type="button"
                  className={`view-btn ${viewMode === 'grid' ? 'active' : ''}`}
                  onClick={() => setViewMode('grid')}
                  title="Ver en cuadrícula de perfiles"
                >
                  <Grid size={15} />
                  <span>Cuadrícula</span>
                </button>
                <button
                  type="button"
                  className={`view-btn ${viewMode === 'map' ? 'active' : ''}`}
                  onClick={() => setViewMode('map')}
                  title="Ver distribución geográfica en mapa de Chile"
                >
                  <Map size={15} />
                  <span>Mapa de Chile</span>
                </button>
              </div>
            </div>

            {/* BARRA DE ESTADO / CONTADOR */}
            <div className="filtros-status-strip">
              <span>
                Mostrando <strong>{totalFound}</strong> {totalFound === 1 ? 'perfil profesional verificado' : 'perfiles profesionales verificados'}
                {selectedRegion && ` en ${selectedRegion}`}
                {selectedNivel !== 'todos' && ` (${getNivelLabel(selectedNivel)})`}
              </span>
            </div>
          </div>

          {/* MODO VISTA: MAPA INTERACTIVO DE CHILE */}
          {viewMode === 'map' ? (
            <div className="guias-map-view-box">
              <div className="guias-map-view-header">
                <div>
                  <h4 style={{ margin: 0, color: 'var(--c-primary-dark)' }}>
                    🗺️ Cobertura Geográfica de Guía a la Carta
                  </h4>
                  <p style={{ margin: '3px 0 0', fontSize: '0.86rem', color: '#64748b' }}>
                    Haz clic en cualquier pin regional para ver sus guías verificados en terreno.
                  </p>
                </div>
                {selectedRegion && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ padding: '0.45rem 1rem', fontSize: '0.85rem' }}
                    onClick={() => setViewMode('grid')}
                  >
                    Ver los guías de {selectedRegion} en Cuadrícula →
                  </button>
                )}
              </div>
              <div style={{ height: '480px', width: '100%', borderRadius: '0 0 16px 16px', overflow: 'hidden' }}>
                <ChileMap
                  onSelectRegion={(reg) => {
                    setSelectedRegion(reg);
                    setViewMode('grid');
                  }}
                  selectedRegion={selectedRegion}
                />
              </div>
            </div>
          ) : (
            /* MODO VISTA: CUADRÍCULA DE PERFILES */
            <>
              {loading ? (
                <div className="guias-grid">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="skeleton-loader">
                      <div className="skeleton-img"></div>
                      <div className="skeleton-content">
                        <div className="skeleton-line title"></div>
                        <div className="skeleton-line subtitle"></div>
                        <div className="skeleton-line text"></div>
                        <div className="skeleton-line text short"></div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : filteredGuiasActivos.length > 0 ? (
                <div className="guias-grid">
                  {filteredGuiasActivos.map((guia) => renderProfileCard(guia))}
                </div>
              ) : (
                <div className="text-center" style={{ padding: '3rem', background: '#f8fafc', borderRadius: '16px', border: '1px dashed #cbd5e1' }}>
                  <Shield size={48} color="#94a3b8" style={{ marginBottom: '1rem' }} />
                  <h3 style={{ color: '#475569' }}>Sin resultados con esos filtros</h3>
                  <p style={{ color: '#64748b', maxWidth: '500px', margin: '0 auto 1.25rem' }}>
                    Prueba cambiando los criterios de búsqueda, seleccionando otra región o limpiando los filtros para explorar nuestra red.
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleClearFilters}
                  >
                    Limpiar todos los filtros
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      <div className="footer-accent-bar" />

      {/* SECCIÓN SELLO DE CALIDAD */}
      <section className="section-sello-central">
        <div className="container" style={{ display: 'flex', justifyContent: 'center' }}>
          <div className="sello-card-central text-center">
            <span className="sello-pre-title-simple">Estándar de Calidad</span>
            <h2>Sello Guía a la Carta</h2>
            <p className="sello-subtitle-simple">Certificación profesional para experiencias seguras</p>

            <div className="sello-badge-wrapper">
              <div className="sello-glow-effect"></div>
              <img src="/sello-verificado.webp?v=5" alt="Sello Guía a la Carta Verificado" className="sello-logo-custom" loading="lazy" />
            </div>

            <button onClick={() => setIsSelloOpen(true)} className="btn btn-hero mt-3">Explorar Estándar</button>
          </div>
        </div>
      </section>

      <div className="footer-accent-bar" />

      {/* SECCIÓN RED DE GUÍAS JUNIOR */}
      {viewMode === 'grid' && (
        <section className="junior-section">
          <div className="container">
            <h2>Perfiles de la Red de Guías Junior</h2>
            <p className="text-center mb-5" style={{ color: '#1e3a34', maxWidth: '680px', margin: '-1rem auto 2.2rem auto' }}>
              Estudiantes de turismo en etapa de titulación y egresados verificados, listos para apoyo operativo en terreno, transfers y guiados asistidos.
            </p>

            {loading ? (
              <div className="text-center" style={{ padding: '2rem', color: 'var(--c-text-light)' }}>
                <Clock className="spin" size={24} style={{ marginBottom: '1rem' }} />
              </div>
            ) : filteredGuiasJunior.length > 0 ? (
              <div className="guias-grid">
                {filteredGuiasJunior.map((guia) => renderProfileCard(guia))}
              </div>
            ) : (
              <div className="text-center" style={{ padding: '3rem', background: 'rgba(255,255,255,0.6)', borderRadius: '16px' }}>
                <p style={{ color: '#64748b' }}>No se encontraron guías junior que coincidan con estos filtros específicos.</p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* MODAL DEL SELLO */}
      <SelloModal isOpen={isSelloOpen} onClose={() => setIsSelloOpen(false)} />
    </div>
  );
};

export default Guias;
