import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Search,
  MapPin,
  Clock,
  Users,
  Globe,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  UserCheck,
  Layers,
  Filter,
} from 'lucide-react';
import { fetchStoreServices } from '../services/profileService';
import { getUnifiedSession } from '../services/authService';
import SEOHead from '../components/SEOHead';
import './Tienda.css';

const CATEGORIAS_TIENDA = [
  'Todas',
  'Trekking y Montaña',
  'City Tour y Patrimonio',
  'Vinos y Gastronomía',
  'Naturaleza y Avistamiento',
  'Giras de Estudio',
  'Asistencia / Transfer / Check-in',
  'Expedición a Medida',
];

const Tienda = () => {
  const navigate = useNavigate();
  const session = getUnifiedSession();

  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Todas');
  const [selectedRegion, setSelectedRegion] = useState('');
  const [selectedModality, setSelectedModality] = useState('');

  useEffect(() => {
    const loadServices = async () => {
      setLoading(true);
      try {
        const allServices = await fetchStoreServices({ onlyApproved: false });
        const visibleServices = (allServices || []).filter(
          (s) =>
            (s.estado === 'aprobado' &&
              s.autor_rol !== 'estudiante' &&
              !String(s.autor_codigo || '').startsWith('EST:')) ||
            (session && String(s.autor_id) === String(session.id)) ||
            (session && session.role === 'admin')
        );
        setServices(visibleServices);
      } catch (e) {
        console.error('Error cargando tienda:', e);
        setServices([]);
      } finally {
        setLoading(false);
      }
    };
    loadServices();
  }, []);

  const filteredServices = services.filter((srv) => {
    const q = searchTerm.toLowerCase();
    const matchSearch =
      !searchTerm ||
      (srv.titulo || '').toLowerCase().includes(q) ||
      (srv.descripcion || '').toLowerCase().includes(q) ||
      (srv.autor_nombre_publico || '').toLowerCase().includes(q) ||
      (srv.autor_codigo || '').toLowerCase().includes(q);

    const matchCat = selectedCategory === 'Todas' || srv.categoria === selectedCategory;
    const matchRegion = !selectedRegion || srv.region === selectedRegion;
    const matchModality = !selectedModality || srv.modalidad === selectedModality;

    return matchSearch && matchCat && matchRegion && matchModality;
  });

  const handleReserveService = (srv) => {
    const params = new URLSearchParams({
      guia_id: srv.guia_id || srv.autor_id || '',
      guia_nombre: srv.autor_nombre_publico || '',
      codigo: srv.autor_codigo || '',
      servicio_id: srv.id || '',
      servicio: srv.titulo || '',
      precio: srv.precio_publico ? String(srv.precio_publico) : srv.precio ? String(srv.precio) : '',
      nivel: srv.nivel || srv.autor_nivel || '',
      region: srv.region || '',
      tipo: srv.categoria === 'sos' ? 'sos' : srv.categoria === 'giras' ? 'giras' : (srv.tipo || 'circuito'),
      guia: srv.autor_nombre_publico ? `${srv.autor_nombre_publico} (${srv.autor_codigo || ''})` : '',
    });
    navigate(`/reservar?${params.toString()}`);
  };

  return (
    <div className="tienda-page">
      <SEOHead
        title="Tienda de Servicios y Tours con Guías Certificados | Guía a la Carta"
        description="Explora y contrata guiados técnicos, rutas de autor y servicios turísticos en Chile con guías certificados SERNATUR. Cotización inmediata y pago online."
        canonical="/tienda"
        keywords="servicios turisticos chile, contratar tour atacama, trekking santiago guia, tours privados chile, sernatur guiados"
        schemaJson={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          "name": "Tienda de Servicios y Guiados de Guía a la Carta Chile",
          "itemListElement": [
            {
              "@type": "Service",
              "position": 1,
              "name": "Guiado Técnico y Rutas de Autor",
              "provider": {
                "@type": "Organization",
                "name": "Guía a la Carta Chile"
              }
            },
            {
              "@type": "Service",
              "position": 2,
              "name": "Coordinación y Logística Operativa de Turismo",
              "provider": {
                "@type": "Organization",
                "name": "Guía a la Carta Chile"
              }
            }
          ]
        }}
      />
      {/* HERO TIENDA */}
      <section className="tienda-hero">
        <div className="tienda-hero-bg" />
        <div className="container tienda-hero-content">
          <span className="tienda-hero-pill">
            <Sparkles size={14} /> Catálogo Oficial de Experiencias y Servicios Operativos
          </span>
          <h1>Tienda de Servicios Guía a la Carta</h1>
          <p>
            Explora guiados especializados, rutas de autor, experiencias privadas y servicios de asistencia operativa B2B publicados por nuestros guías profesionales y Red Junior verificados.
          </p>

          <div className="tienda-hero-trust-row">
            <span>
              <ShieldCheck size={16} /> Garantía de Reemplazo Operativo
            </span>
            <span>
              <UserCheck size={16} /> Profesionales Verificados SERNATUR / WFR
            </span>
            <span>
              <Layers size={16} /> Facturación y Contratación Centralizada
            </span>
          </div>
        </div>
      </section>

      <div className="footer-accent-bar" />

      {/* BARRA DE CATEGORÍAS Y FILTROS */}
      <section className="tienda-catalog-section">
        <div className="container">
          {/* CATEGORÍAS PILLS */}
          <div className="tienda-categories-bar">
            {CATEGORIAS_TIENDA.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`tienda-cat-pill ${selectedCategory === cat ? 'active' : ''}`}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* BUSCADOR Y FILTROS */}
          <div className="tienda-filters-box">
            <div className="tienda-search-input-wrap">
              <Search size={18} className="tienda-filter-icon" />
              <input
                type="text"
                placeholder="Buscar por ruta, título del servicio, nombre o código del guía..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <div className="tienda-select-wrap">
              <MapPin size={17} className="tienda-filter-icon" />
              <select value={selectedRegion} onChange={(e) => setSelectedRegion(e.target.value)}>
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

            <div className="tienda-select-wrap">
              <Filter size={17} className="tienda-filter-icon" />
              <select value={selectedModality} onChange={(e) => setSelectedModality(e.target.value)}>
                <option value="">Todas las Modalidades</option>
                <option value="Solo Guiado Profesional">Solo Guiado Profesional</option>
                <option value="Tour Completo (Todo Incluido)">Tour Completo (Todo Incluido)</option>
                <option value="Apoyo Operativo B2B">Apoyo Operativo B2B</option>
              </select>
            </div>
          </div>

          {/* CTA EXCLUSIVO PARA GUÍAS */}
          {session && session.role === 'guia' && (
            <div className="tienda-author-banner">
              <div>
                <strong>¿Eres Guía y quieres publicar un nuevo servicio o experiencia en la Tienda?</strong>
                <p>Créalo desde tu Panel en la pestaña &ldquo;Mis Servicios (Tienda)&rdquo; y aparecerá vinculado a tu perfil oficial.</p>
              </div>
              <Link to="/disponibilidad" className="btn btn-primary">
                Ir a Mis Servicios en mi Panel
              </Link>
            </div>
          )}

          {/* LISTADO DE SERVICIOS */}
          {loading ? (
            <div className="tienda-grid">
              {[1, 2, 3].map((n) => (
                <div key={n} className="skeleton-loader" style={{ height: '420px' }} />
              ))}
            </div>
          ) : filteredServices.length > 0 ? (
            <div className="tienda-grid">
              {filteredServices.map((srv) => (
                <article key={srv.id} className="tienda-card">
                  <div
                    className="tienda-card-media"
                    onClick={() => navigate(`/tienda/${srv.id}`)}
                    style={{ cursor: 'pointer' }}
                    title={`Ver experiencia: ${srv.titulo}`}
                  >
                    <img
                      src={srv.foto_url || srv.imagen_portada || '/fondo-hero.webp'}
                      alt={srv.titulo}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = '/fondo-hero.webp';
                      }}
                    />
                    <div className="tienda-card-top-badges">
                      <span className="tienda-badge-cat">{srv.categoria}</span>
                      {srv.estado !== 'aprobado' && (
                        <span className="tienda-badge-pending">En Revisión Admin</span>
                      )}
                    </div>
                    <div className="tienda-card-modality-tag">{srv.modalidad}</div>
                  </div>

                  <div className="tienda-card-body">
                    <div className="tienda-card-meta-row">
                      <span>
                        <MapPin size={14} /> {srv.region}
                      </span>
                      <span>
                        <Clock size={14} /> {srv.duracion}
                      </span>
                      <span>
                        <Users size={14} /> Máx. {srv.cupo_maximo || srv.capacidad_max || 12} pax
                      </span>
                    </div>

                    <h3
                      className="tienda-card-title"
                      onClick={() => navigate(`/tienda/${srv.id}`)}
                      style={{ cursor: 'pointer' }}
                      title={`Ver experiencia: ${srv.titulo}`}
                    >
                      {srv.titulo}
                    </h3>

                    <p className="tienda-card-desc">
                      {(srv.descripcion || '').length > 130
                        ? `${srv.descripcion.substring(0, 130)}...`
                        : srv.descripcion}
                    </p>

                    {Array.isArray(srv.idiomas) && srv.idiomas.length > 0 && (
                      <div className="tienda-card-langs">
                        <Globe size={13} /> Idiomas: <strong>{srv.idiomas.join(', ')}</strong>
                      </div>
                    )}

                    {/* TARJETA DESTACADA DEL GUÍA AUTOR */}
                    <div className="tienda-author-box">
                      <img
                        src={srv.autor_foto || '/logo.webp'}
                        alt={srv.autor_nombre_publico}
                        className="tienda-author-avatar"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = '/logo.webp';
                        }}
                      />
                      <div className="tienda-author-info">
                        <span
                          className="tienda-author-badge-label"
                          style={{
                            fontSize: '0.68rem',
                            textTransform: 'uppercase',
                            color: '#0E5B4C',
                            fontWeight: 800,
                            letterSpacing: '0.04em',
                            display: 'block',
                            marginBottom: '2px',
                          }}
                        >
                          Experiencia creada por el Guía
                        </span>
                        <strong>{srv.autor_nombre_publico}</strong>
                        <span>
                          Código {srv.autor_codigo} · Guía Verificado SERNATUR
                        </span>
                      </div>
                      {!String(srv.autor_id).startsWith('demo-') && !String(srv.autor_id).startsWith('seed-') ? (
                        <Link
                          to={`/guias/${srv.autor_id}`}
                          className="tienda-author-link"
                          onClick={(e) => e.stopPropagation()}
                        >
                          Ver Perfil
                        </Link>
                      ) : (
                        <Link
                          to="/guias"
                          className="tienda-author-link"
                          onClick={(e) => e.stopPropagation()}
                        >
                          Ver Perfil
                        </Link>
                      )}
                    </div>

                    {/* PRECIO Y BOTÓN DE CONTRATACIÓN PROTEGIDA */}
                    <div className="tienda-card-footer">
                      <div className="tienda-price-block">
                        <span className="tienda-price-label">Tarifa Oficial c/ Garantía</span>
                        <strong className="tienda-price-value">
                          ${Number(srv.precio_publico || 0).toLocaleString('es-CL')} <span>CLP</span>
                        </strong>
                      </div>

                      <div className="tienda-card-cta-group">
                        <button
                          type="button"
                          className="tienda-btn-details"
                          onClick={() => navigate(`/tienda/${srv.id}`)}
                        >
                          Ver Detalles
                        </button>
                        <button
                          type="button"
                          className="btn btn-primary tienda-btn-book"
                          onClick={() => handleReserveService(srv)}
                        >
                          Solicitar <ArrowRight size={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="tienda-empty-state">
              <ShoppingBag size={44} color="#0e5b4c" />
              <h3>No encontramos servicios con esos filtros</h3>
              <p>Prueba seleccionando otra categoría o región, o solicita una operación a medida.</p>
              <Link to="/reservar" className="btn btn-primary">
                Solicitar Servicio a Medida
              </Link>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export default Tienda;
