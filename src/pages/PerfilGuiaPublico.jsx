import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Award,
  Star,
  MapPin,
  Globe,
  Calendar,
  GraduationCap,
  Compass,
  CheckCircle2,
  Share2,
  ArrowLeft,
  Briefcase,
  Sparkles,
  Camera,
  Check,
  Clock,
  Lock,
  Volume2,
  VolumeX,
  Video,
  CheckCircle,
  Maximize2,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { supabase, getOptimizedImageUrl } from '../services/supabase';
import {
  formatProtectedGuideName,
  getOfficialGuideCode,
  getRegionDefaultCover,
  enrichProfileRecord,
  fetchStoreServices,
  PUBLIC_GUIDE_COLUMNS,
  PUBLIC_GUIDE_FALLBACK_COLUMNS,
  PUBLIC_STUDENT_FALLBACK_COLUMNS,
} from '../services/profileService';
import { TEST_DEMO_ACCOUNTS, getUnifiedSession } from '../services/authService';
import GuideCredential from '../components/GuideCredential';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { regionesChile } from '../components/ChileMap';
import SEOHead from '../components/SEOHead';
import analyticsService from '../services/analyticsService';
import GuideSocialFeed from '../components/GuideSocialFeed';
import { getLanguageFlagSrc } from '../utils/languageFlags';
import './PerfilGuiaPublico.css';

// Pin personalizado oficial de Guía a la Carta
const guidePinIcon = new L.Icon({
  iconUrl: '/logo.webp',
  iconSize: [42, 42],
  iconAnchor: [21, 42],
  popupAnchor: [0, -42],
  className: 'custom-logo-marker',
});

const DEMO_PITCH_URLS = [
  '/audio/pitch-sample.wav',
  '/audio/pitch-english.wav',
  '/audio/pitch-portuguese.wav',
];

const hasRealPitchUrl = (url) => {
  const clean = String(url || '').trim();
  if (!clean) return false;
  return !DEMO_PITCH_URLS.some((demo) => clean.endsWith(demo));
};

const PerfilGuiaPublico = ({
  previewRecord = null,
  previewRole = 'guia',
  isPreview = false,
  onClosePreview = null,
}) => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(!previewRecord);
  const [profile, setProfile] = useState(null);
  const [role, setRole] = useState(previewRole);
  const [services, setServices] = useState([]);
  const [ratingSummary, setRatingSummary] = useState({ avg: 5.0, count: 0 });
  const [copiedLink, setCopiedLink] = useState(false);
  const [showCredentialModal, setShowCredentialModal] = useState(false);
  const [activePitchModal, setActivePitchModal] = useState(null);
  const [activePhotoIndex, setActivePhotoIndex] = useState(null);
  const touchStartXRef = useRef(null);
  const isTouchDevice = typeof window !== 'undefined' && Boolean(L.Browser.mobile || window.matchMedia?.('(pointer: coarse)')?.matches);

  useEffect(() => {
    if (previewRecord) {
      const enriched = enrichProfileRecord(previewRecord, previewRole);
      setProfile(enriched);
      setRole(previewRole);
      setLoading(false);
      fetchStoreServices({ onlyApproved: false, autorId: previewRecord.id }).then((res) =>
        setServices(res || [])
      );
      return;
    }

    const loadPublicProfile = async () => {
      setLoading(true);
      try {
        let found = null;
        let foundRole = 'guia';
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          String(id || '').trim()
        );

        if (isUuid) {
          // 1A. Si el parámetro id es UUID, filtrar directamente en PostgreSQL
          let { data: guiaRow, error: guiaErr } = await supabase
            .from('postulaciones_guias')
            .select(PUBLIC_GUIDE_COLUMNS)
            .eq('estado', 'aprobado')
            .eq('id', id)
            .maybeSingle();

          if (guiaErr) {
            const fallbackGuia = await supabase
              .from('postulaciones_guias')
              .select(PUBLIC_GUIDE_FALLBACK_COLUMNS)
              .eq('estado', 'aprobado')
              .eq('id', id)
              .maybeSingle();
            guiaRow = fallbackGuia.data;
          }

          if (guiaRow) {
            found = guiaRow;
            foundRole = 'guia';
          } else {
            let { data: estRow, error: estErr } = await supabase
              .from('postulaciones_estudiantes')
              .select(PUBLIC_GUIDE_COLUMNS)
              .eq('estado', 'aprobado')
              .eq('id', id)
              .maybeSingle();

            if (estErr) {
              const fallbackEst = await supabase
                .from('postulaciones_estudiantes')
                .select(PUBLIC_STUDENT_FALLBACK_COLUMNS)
                .eq('estado', 'aprobado')
                .eq('id', id)
                .maybeSingle();
              estRow = fallbackEst.data;
            }

            if (estRow) {
              found = estRow;
              foundRole = 'estudiante';
            }
          }
        } else {
          // 1B. Si el parámetro id es un código (PRO:XXXXX o EST:XXXXX), consultar solo columnas públicas
          let { data: guiasList, error: guiasErr } = await supabase
            .from('postulaciones_guias')
            .select(PUBLIC_GUIDE_COLUMNS)
            .eq('estado', 'aprobado');

          if (guiasErr) {
            const fallbackGuias = await supabase
              .from('postulaciones_guias')
              .select(PUBLIC_GUIDE_FALLBACK_COLUMNS)
              .eq('estado', 'aprobado');
            guiasList = fallbackGuias.data;
          }

          if (guiasList && guiasList.length > 0) {
            found = guiasList.find(
              (g) =>
                String(g.id) === String(id) ||
                String(g.codigo || '').toUpperCase() === String(id).toUpperCase() ||
                `PRO:${String(g.id).substring(0, 5).toUpperCase()}` === String(id).toUpperCase()
            );
          }

          // 2. Si no está en guías, buscar en estudiantes aprobados (solo columnas públicas)
          if (!found) {
            let { data: estList, error: estsErr } = await supabase
              .from('postulaciones_estudiantes')
              .select(PUBLIC_GUIDE_COLUMNS)
              .eq('estado', 'aprobado');

            if (estsErr) {
              const fallbackEsts = await supabase
                .from('postulaciones_estudiantes')
                .select(PUBLIC_STUDENT_FALLBACK_COLUMNS)
                .eq('estado', 'aprobado');
              estList = fallbackEsts.data;
            }

            if (estList && estList.length > 0) {
              found = estList.find(
                (e) =>
                  String(e.id) === String(id) ||
                  String(e.codigo || '').toUpperCase() === String(id).toUpperCase() ||
                  `EST:${String(e.id).substring(0, 5).toUpperCase()}` === String(id).toUpperCase()
              );
              if (found) foundRole = 'estudiante';
            }
          }
        }

        // 3. Respaldo de cuentas demo locales aprobadas (solo en desarrollo)
        if (!found && import.meta.env.DEV) {
          const demoMatch = Object.values(TEST_DEMO_ACCOUNTS).find(
            (acc) =>
              acc.estado === 'aprobado' &&
              (String(acc.id) === String(id) ||
                String(acc.codigo || '').toUpperCase() === String(id).toUpperCase())
          );
          if (demoMatch) {
            found = demoMatch;
            foundRole = demoMatch.role === 'estudiante' ? 'estudiante' : 'guia';
          }
        }

        if (found) {
          // IMPORTANTE: En la vista pública SIEMPRE mostramos la versión aprobada (found),
          // ignorando cualquier modificación que aún esté en cambios_pendientes.
          const enrichedPublic = enrichProfileRecord(found, foundRole);
          setProfile(enrichedPublic);
          setRole(foundRole);

          // Track vista de perfil en motor de analítica
          analyticsService.trackGuideProfileView(
            enrichedPublic.id,
            formatProtectedGuideName(enrichedPublic),
            enrichedPublic.ubicacion || enrichedPublic.ciudad_residencia
          );

          // Cargar servicios aprobados de este guía en la Tienda
          const srvList = await fetchStoreServices({
            onlyApproved: true,
            autorId: found.id,
          });
          setServices(srvList || []);

          // Cargar promedio de evaluaciones B2B si existen
          try {
            const { data: evals } = await supabase
              .from('evaluaciones_servicios')
              .select('estrellas')
              .eq('guia_id', found.id);
            if (evals && evals.length > 0) {
              const sum = evals.reduce((acc, cur) => acc + (cur.estrellas || 5), 0);
              setRatingSummary({
                avg: Number((sum / evals.length).toFixed(1)),
                count: evals.length,
              });
            }
          } catch {
            // ignore
          }
        }
      } catch (err) {
        console.error('Error al cargar perfil público:', err);
      } finally {
        setLoading(false);
      }
    };

    loadPublicProfile();
  }, [id, previewRecord, previewRole]);

  const galleryPhotos = Array.isArray(profile?.galeria_fotos)
    ? profile.galeria_fotos.filter(
        (url) =>
          typeof url === 'string' &&
          url.trim() !== '' &&
          !url.includes('/gallery/temporada-2026-')
      )
    : [];

  useEffect(() => {
    if (activePhotoIndex === null) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setActivePhotoIndex(null);
      if (e.key === 'ArrowRight') {
        setActivePhotoIndex((prev) => (prev < galleryPhotos.length - 1 ? prev + 1 : 0));
      }
      if (e.key === 'ArrowLeft') {
        setActivePhotoIndex((prev) => (prev > 0 ? prev - 1 : galleryPhotos.length - 1));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activePhotoIndex, galleryPhotos.length]);

  const handleLightboxTouchStart = (e) => {
    if (e.touches && e.touches.length === 1) {
      touchStartXRef.current = e.touches[0].clientX;
    }
  };

  const handleLightboxTouchEnd = (e) => {
    if (touchStartXRef.current === null || galleryPhotos.length <= 1) {
      touchStartXRef.current = null;
      return;
    }
    const endX = e.changedTouches?.[0]?.clientX;
    if (typeof endX === 'number') {
      const deltaX = endX - touchStartXRef.current;
      if (Math.abs(deltaX) > 45) {
        if (deltaX < 0) {
          setActivePhotoIndex((prev) => (prev < galleryPhotos.length - 1 ? prev + 1 : 0));
        } else {
          setActivePhotoIndex((prev) => (prev > 0 ? prev - 1 : galleryPhotos.length - 1));
        }
      }
    }
    touchStartXRef.current = null;
  };

  if (loading) {
    return (
      <div className={`public-profile-page profile-state-loading${isPreview ? ' is-preview' : ''}`}>
        <p className="profile-state-loading-text">Cargando perfil oficial del guía...</p>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="public-profile-page profile-state-empty">
        <div className="container">
          <h2 className="profile-state-empty-title">Perfil no encontrado o en proceso de validación</h2>
          <p className="profile-state-empty-desc">
            Este perfil aún no se encuentra publicado o el enlace no es válido.
          </p>
          <Link to="/guias" className="btn btn-primary">
            Volver a Nuestros Guías
          </Link>
        </div>
      </div>
    );
  }

  const protectedName = formatProtectedGuideName(profile);
  const officialCode = getOfficialGuideCode(profile, role);
  const activeSession = getUnifiedSession();
  const isOwner = Boolean(activeSession && profile && String(activeSession.id) === String(profile.id));
  const rawNivel = role === 'estudiante' ? 'junior' : String(profile.nivel || 'full').toLowerCase();
  const levelLabel =
    rawNivel === 'senior' ? 'Guía Senior' : rawNivel === 'junior' ? 'Guía Junior' : 'Guía Full';

  const regionBase = profile.ciudad_trabajo || profile.ciudad_residencia || 'Chile';
  const guideRegionCoord =
    regionesChile.find(
      (r) =>
        r.nombre.toLowerCase().includes(regionBase.toLowerCase()) ||
        regionBase.toLowerCase().includes(r.nombre.toLowerCase())
    ) || { lat: -33.4489, lng: -70.6693, nombre: 'Metropolitana' };
  const coverUrl = profile.portada_url || getRegionDefaultCover(regionBase);
  const avatarUrl = profile.url_foto
    ? getOptimizedImageUrl(profile.url_foto, 400, 400, 82)
    : '/guias/guia1.webp';

  const headline = String(profile.titular_profesional || '').trim();

  const idiomasArray = Array.isArray(profile.idiomas)
    ? profile.idiomas
        .map((i) => {
          const idioma = typeof i === 'object' ? String(i.idioma || '').trim() : String(i || '').trim();
          if (!idioma) return null;
          const nivel = typeof i === 'object' ? i.nivel || '' : '';
          const rawPitchUrl = typeof i === 'object' ? i.pitch_url || '' : '';
          const hasAudio = hasRealPitchUrl(rawPitchUrl);
          const pitch_url = hasAudio ? rawPitchUrl : '';
          const pitch_tipo = typeof i === 'object' ? i.pitch_tipo || 'audio' : 'audio';
          const pitch_nombre = typeof i === 'object' ? i.pitch_nombre || '' : '';

          return { idioma, nivel, pitch_url, pitch_tipo, pitch_nombre, hasAudio };
        })
        .filter(Boolean)
    : [];

  const educationItems = String(profile.educacion || '')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);

  const rawExp = profile.rutas_experiencia || profile.experiencia_terreno || '';
  const experienceItems = String(rawExp)
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const tiposSlugs = Array.isArray(profile.tipos_guia) ? profile.tipos_guia : [];
  const tiposOtros = Array.isArray(profile.tipos_guia_otros) ? profile.tipos_guia_otros : [];
  const equipamientoList = Array.isArray(profile.equipamiento)
    ? profile.equipamiento.filter((item) => typeof item === 'string' && item.trim() !== '')
    : [];

  const modalidadesList = Array.isArray(profile.modalidades)
    ? profile.modalidades.filter((item) => typeof item === 'string' && item.trim() !== '')
    : [];

  const handleShareProfile = () => {
    const shareUrl = `${window.location.origin}/guias/${profile.id}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 3000);
    }
  };

  return (
    <div className={`public-profile-page${isPreview ? ' is-preview' : ''}`}>
      {profile && (
        <SEOHead
          title={`${protectedName} - ${profile.titular || 'Guía Certificado'} | ${profile.ubicacion || 'Chile'}`}
          description={profile.biografia ? `${profile.biografia.substring(0, 155)}...` : `Perfil profesional de ${protectedName}, guía verificado SERNATUR.`}
          canonical={`/guias/${id}`}
          ogImage={profile.imagen || 'https://guiaalacarta.cl/logo.webp'}
          ogType="profile"
          keywords={`guía turístico, ${protectedName}, guía ${profile.ubicacion}, sernatur, ${profile.titular}`}
          schemaJson={{
            "@context": "https://schema.org",
            "@type": "Person",
            "name": protectedName,
            "jobTitle": profile.titular || "Guía de Turismo Certificado",
            "image": profile.imagen,
            "description": profile.biografia,
            "worksFor": {
              "@type": "Organization",
              "name": "Guía a la Carta Chile",
              "url": "https://guiaalacarta.cl"
            },
            "address": {
              "@type": "PostalAddress",
              "addressCountry": "CL",
              "addressLocality": profile.ubicacion || "Chile"
            },
            "aggregateRating": {
              "@type": "AggregateRating",
              "ratingValue": String(ratingSummary.avg || 4.9),
              "reviewCount": String(ratingSummary.count || 12),
              "bestRating": "5"
            }
          }}
        />
      )}
      {/* HERO CON PORTADA */}
      <div
        className={`profile-hero-banner${isPreview ? ' is-preview' : ''}`}
        style={{
          backgroundImage: `url(${coverUrl})`,
        }}
      >
        {!isPreview && (
          <div className="container profile-hero-top-nav">
            <Link to="/guias" className="profile-back-link">
              <ArrowLeft size={16} /> Volver al Directorio de Guías
            </Link>
          </div>
        )}
      </div>

      <div className="container">
        {isPreview && (
          <div className="public-profile-preview-banner">
            <div className="preview-banner-info">
              <Sparkles size={20} color="#9FC05A" className="preview-banner-icon" />
              <div>
                <strong className="preview-banner-title">
                  Modo Vista Previa del Perfil Público
                </strong>
                <span className="preview-banner-desc">
                  Así es exactamente como las empresas y visitantes ven este perfil en la sección Nuestros Guías (con tu apellido y contacto personal protegidos).
                </span>
              </div>
            </div>
            {onClosePreview && (
              <button
                type="button"
                onClick={onClosePreview}
                className="btn btn-secondary preview-banner-close-btn"
              >
                Cerrar Vista Previa
              </button>
            )}
          </div>
        )}

        {/* TARJETA CABECERA */}
        <div className="profile-header-card">
          <div className="profile-header-main">
            <div className="profile-identity-left">
              <div className="profile-avatar-wrap">
                <img src={avatarUrl} alt={protectedName} />
                <div className="profile-verified-tick" title="Perfil Verificado por Guía a la Carta">
                  <ShieldCheck size={16} />
                </div>
              </div>

              <div className="profile-title-block">
                <div className="profile-badges-row">
                  <span className="profile-code-pill">{officialCode}</span>
                  <span className={`profile-level-pill ${rawNivel}`}>
                    {rawNivel === 'senior' ? <Star size={13} fill="currentColor" /> : <Award size={13} />}
                    {levelLabel}
                  </span>
                  <span className="profile-available-pill">
                    <Check size={13} strokeWidth={3} /> Verificado Guía a la Carta
                  </span>
                </div>

                <h1 className="profile-name-heading">{protectedName}</h1>
                {headline && <p className="profile-headline">{headline}</p>}

                <div className="profile-meta-row">
                  <span className="profile-meta-item">
                    <MapPin size={15} color="#0E5B4C" />
                    <strong>Región Base:</strong> {regionBase}
                    {profile.localidades_extra ? ` (${profile.localidades_extra})` : ''}
                  </span>
                  {profile.edad && (
                    <span className="profile-meta-item">
                      <Calendar size={15} color="#0E5B4C" />
                      {profile.edad} años
                    </span>
                  )}
                  {idiomasArray.length > 0 && (
                    <span className="profile-meta-item">
                      <Globe size={15} color="#0E5B4C" />
                      {idiomasArray.map((i) => i.idioma).join(' · ')}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className={`profile-header-actions${isPreview ? ' is-preview' : ''}`}>
              {!isPreview && (
                <button
                  type="button"
                  className="profile-btn-book"
                  onClick={() =>
                    navigate(
                      `/reservar?guia_id=${profile.id}&guia_nombre=${encodeURIComponent(protectedName)}&codigo=${encodeURIComponent(officialCode)}&nivel=${encodeURIComponent(profile.nivel || '')}&tipo=guiado`
                    )
                  }
                >
                  <Calendar size={17} /> Solicitar / Reservar Guía
                </button>
              )}

              <button
                type="button"
                className="profile-btn-secondary"
                onClick={() => setShowCredentialModal(true)}
                title="Ver e imprimir la credencial oficial con código QR y certificación"
              >
                <Award size={16} /> <span>Ver Credencial Oficial</span>
              </button>

              {!isPreview && (
                <button
                  type="button"
                  className="profile-btn-secondary"
                  onClick={handleShareProfile}
                >
                  <Share2 size={16} />
                  <span>{copiedLink ? '¡Enlace Oficial Copiado!' : 'Compartir Perfil Oficial'}</span>
                </button>
              )}
            </div>
          </div>

          {/* BARRA DE SELLOS Y CONFIANZA */}
          <div className="profile-trust-strip">
            <div className="profile-trust-item">
              <div className="profile-trust-icon">
                <ShieldCheck size={20} />
              </div>
              <div>
                <strong>{profile.url_sernatur ? 'Registro SERNATUR Vigente' : 'Validación Institucional'}</strong>
                <span>Documentación auditada por Guía a la Carta</span>
              </div>
            </div>

            <div className="profile-trust-item">
              <div className="profile-trust-icon">
                <Award size={20} />
              </div>
              <div>
                <strong>
                  {profile.url_primeros_auxilios
                    ? 'Certificación WFR / WAFA'
                    : 'Protocolo de Seguridad en Terreno'}
                </strong>
                <span>Primeros auxilios y manejo de contingencias</span>
              </div>
            </div>

            <div className="profile-trust-item">
              <div className="profile-trust-icon">
                <Star size={20} />
              </div>
              <div>
                <strong>
                  {ratingSummary.count > 0
                    ? `${ratingSummary.avg.toFixed(1)} ★ Calificación B2B`
                    : 'Sin evaluaciones B2B aún'}
                </strong>
                <span>
                  {ratingSummary.count > 0
                    ? `${ratingSummary.count} evaluaciones de agencias`
                    : 'Aún no registra evaluaciones de agencias'}
                </span>
              </div>
            </div>

            <div className="profile-trust-item">
              <div className="profile-trust-icon">
                <Lock size={20} />
              </div>
              <div>
                <strong>Contratación Protegida</strong>
                <span>Incluye cobertura de reemplazo Guía SOS</span>
              </div>
            </div>
          </div>
        </div>

        {/* CUERPO EN 2 COLUMNAS */}
        <div className="profile-body-grid">
          {/* COLUMNA PRINCIPAL */}
          <div className="profile-main-col">
            {/* SOBRE MÍ */}
            <div className="profile-section-card profile-card-bio">
              <h3 className="profile-section-title">
                <Compass size={20} /> Presentación y Perfil Profesional
              </h3>
              {profile.biografia && String(profile.biografia).trim() ? (
                <p className="profile-bio-text">{profile.biografia}</p>
              ) : (
                <p className="profile-empty-note">
                  Sin presentación registrada por este guía aún.
                </p>
              )}

              {/* ESPECIALIDADES */}
              {(tiposSlugs.length > 0 || tiposOtros.length > 0) && (
                <div className="profile-specialties-block">
                  <h4 className="profile-subheading">
                    Especialidades de Guiado
                  </h4>
                  <div className="profile-chips-wrap">
                    {tiposSlugs.map((slug) => (
                      <span key={slug} className="profile-specialty-chip">
                        <CheckCircle2 size={14} color="#0E5B4C" />
                        {slug}
                      </span>
                    ))}
                    {tiposOtros.map((otro, idx) => (
                      <span key={`otro-${idx}`} className="profile-specialty-chip">
                        <CheckCircle2 size={14} color="#0E5B4C" />
                        {otro}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* RUTAS Y EXPERIENCIA EN TERRENO */}
            <div className="profile-section-card profile-card-routes">
              <h3 className="profile-section-title">
                <MapPin size={20} /> Experiencia en Terreno y Destinos Dominados
              </h3>
              {experienceItems.length > 0 ? (
                <div className="profile-chips-wrap">
                  {experienceItems.map((exp, idx) => (
                    <span key={idx} className="profile-route-chip">
                      <Check size={14} color="#0E5B4C" /> {exp}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="profile-empty-note">
                  Sin rutas ni experiencia en terreno registradas aún.
                </p>
              )}

              {/* MINI-MAPA DE COBERTURA GEOGRÁFICA Y RUTAS DEL GUÍA */}
              <div className="profile-minimap-box">
                <div className="profile-minimap-header">
                  <span className="profile-minimap-title">
                    🗺️ Base Operativa y Rutas Verificadas: {regionBase}
                  </span>
                  <span className="profile-minimap-badge">
                    Sello Oficial Guía a la Carta
                  </span>
                </div>
                <div className="profile-minimap-canvas">
                  <MapContainer
                    center={[guideRegionCoord.lat, guideRegionCoord.lng]}
                    zoom={7}
                    scrollWheelZoom={false}
                    dragging={!isTouchDevice}
                    tap={false}
                    className="profile-leaflet-map"
                  >
                    <TileLayer
                      attribution='&copy; OpenStreetMap contributors &copy; Esri'
                      url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
                    />
                    <TileLayer
                      url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}"
                    />
                    <Marker position={[guideRegionCoord.lat, guideRegionCoord.lng]} icon={guidePinIcon}>
                      <Popup>
                        <div className="profile-map-popup">
                          <strong>{protectedName}</strong>
                          <span>Base Operativa en {regionBase}</span>
                        </div>
                      </Popup>
                    </Marker>
                  </MapContainer>
                </div>
              </div>

              {/* FORMACIÓN ACADÉMICA */}
              <div className="profile-education-block">
                <h3 className="profile-section-title">
                  <GraduationCap size={20} /> Formación Académica y Certificaciones
                </h3>
                {educationItems.length > 0 ? (
                  <ul className="profile-education-list">
                    {educationItems.map((ed, idx) => (
                      <li key={idx}>{ed}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="profile-empty-note">
                    Sin formación académica registrada aún.
                  </p>
                )}
              </div>
            </div>

            {/* SERVICIOS PUBLICADOS EN LA TIENDA */}
            {services.length > 0 && (
              <div className="profile-section-card profile-card-services">
                <div className="profile-section-header-row">
                  <h3 className="profile-section-title">
                    <Briefcase size={20} /> Servicios y Experiencias que Presta ({services.length})
                  </h3>
                  {!isPreview && (
                    <Link to="/tienda" className="profile-section-link">
                      Ver toda la Tienda →
                    </Link>
                  )}
                </div>

                <div className="profile-services-grid">
                  {services.map((srv) => (
                    <div key={srv.id} className="profile-service-card">
                      <img
                        src={srv.imagen_portada || coverUrl}
                        alt={srv.titulo}
                        className="profile-service-img"
                      />
                      <div className="profile-service-body">
                        <span className="profile-service-cat">
                          {srv.categoria} · {srv.region}
                        </span>
                        <h4>{srv.titulo}</h4>
                        <p>{srv.descripcion}</p>
                        <div className="profile-service-footer">
                          <div className="profile-service-price-wrap">
                            <span className="profile-service-price-label">
                              Tarifa Oficial ({srv.duracion})
                            </span>
                            <span className="profile-service-price">
                              ${Number(srv.precio_publico || 0).toLocaleString('es-CL')} CLP
                            </span>
                          </div>
                          {!isPreview && (
                            <Link
                              to={`/reservar?guia_id=${profile.id}&guia_nombre=${encodeURIComponent(protectedName)}&codigo=${encodeURIComponent(officialCode)}&servicio_id=${srv.id || ''}&servicio=${encodeURIComponent(srv.titulo)}&precio=${srv.precio_publico || srv.precio || ''}&nivel=${encodeURIComponent(profile.nivel || '')}&tipo=circuito`}
                              className="btn btn-primary profile-service-btn"
                            >
                              Solicitar
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* GALERÍA DE FOTOS EN TERRENO */}
            <div className="profile-section-card profile-card-gallery">
              <div className="profile-section-header-row">
                <h3 className="profile-section-title">
                  <Camera size={20} /> Galería de Fotos en Terreno
                </h3>
                {galleryPhotos.length > 0 && (
                  <span className="profile-gallery-count-pill">
                    {galleryPhotos.length} {galleryPhotos.length === 1 ? 'foto' : 'fotos'} · Toca para ampliar
                  </span>
                )}
              </div>

              {galleryPhotos.length > 0 ? (
                <div className="profile-gallery-grid">
                  {galleryPhotos.map((imgUrl, idx) => (
                    <div
                      key={idx}
                      className="profile-gallery-item"
                      onClick={() => setActivePhotoIndex(idx)}
                      role="button"
                      tabIndex={0}
                      title="Clic para ampliar foto"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          setActivePhotoIndex(idx);
                        }
                      }}
                    >
                      <img src={imgUrl} alt={`Registro en terreno ${idx + 1}`} loading="lazy" />
                      <div className="profile-gallery-overlay">
                        <Maximize2 size={22} color="#ffffff" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="profile-gallery-empty">
                  <div className="profile-gallery-empty-icon">
                    <Camera size={22} />
                  </div>
                  <p className="profile-gallery-empty-title">
                    Sin fotos en terreno
                  </p>
                  <p className="profile-gallery-empty-desc">
                    Aún no hay fotos disponibles de este guía.
                  </p>
                </div>
              )}
            </div>

            {/* BITÁCORA EN TERRENO Y COMUNIDAD SOCIAL */}
            <div className="profile-card-feed">
              <GuideSocialFeed
                guiaId={profile.id}
                guideRecord={profile}
                canPost={isPreview || isOwner}
                storeServices={services}
              />
            </div>
          </div>

          {/* COLUMNA LATERAL DERECHA */}
          <aside className="profile-aside-col">
            {/* IDIOMAS CON PITCH DE PRESENTACIÓN */}
            <div className="profile-section-card profile-card-languages">
              <h3 className="profile-section-title">
                <Globe size={20} /> Idiomas de Guiado
              </h3>
              <div className="profile-lang-list">
                {idiomasArray.length > 0 ? idiomasArray.map((item, idx) => {
                  const flagSrc = getLanguageFlagSrc(item.idioma);
                  return (
                    <div key={idx} className="profile-lang-row">
                      <div className="profile-lang-info">
                        {flagSrc && (
                          <img
                            src={flagSrc}
                            alt={item.idioma}
                            className="profile-lang-flag"
                          />
                        )}
                        <div className="profile-lang-text">
                          <strong className="profile-lang-name">{item.idioma}</strong>
                          {item.nivel && (
                            <span className="profile-lang-level">
                              {item.nivel}
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        className={`profile-lang-pitch-btn${item.hasAudio ? '' : ' is-unavailable'}`}
                        onClick={() =>
                          setActivePitchModal({
                            ...item,
                            guiaNombre: protectedName,
                          })
                        }
                        title={
                          item.hasAudio
                            ? `Reproducir pitch de presentación en ${item.idioma}`
                            : 'Aún no se encuentra disponible audio o video para este guía.'
                        }
                      >
                        {item.hasAudio && item.pitch_tipo === 'video' ? (
                          <>
                            <Video size={13} />
                            <span>Ver Pitch</span>
                          </>
                        ) : (
                          <>
                            {item.hasAudio ? <Volume2 size={13} /> : <VolumeX size={13} />}
                            <span>Escuchar</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                }) : (
                  <p className="profile-empty-note">
                    Sin idiomas registrados por este guía aún.
                  </p>
                )}
              </div>
              <div className="profile-pitch-audit-note">
                <CheckCircle size={15} color="#16a34a" className="profile-pitch-audit-icon" />
                <span>
                  Pitches orales auditados por Guía a la Carta para validar acento y fluidez en terreno.
                </span>
              </div>
            </div>

            {/* MODALIDADES Y EQUIPAMIENTO */}
            <div className="profile-section-card profile-card-modalities">
              <h3 className="profile-section-title">
                <ShieldCheck size={20} /> Modalidades y Equipamiento
              </h3>
              <p className="profile-subheading">
                Modalidades Operativas
              </p>
              {modalidadesList.length > 0 ? (
                <div className="profile-chips-wrap profile-chips-spaced">
                  {modalidadesList.map((mod, idx) => (
                    <span key={idx} className="profile-specialty-chip profile-specialty-chip-sm">
                      <Clock size={13} /> {mod}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="profile-empty-note profile-empty-note-spaced">
                  Sin modalidades operativas registradas aún.
                </p>
              )}

              <p className="profile-subheading">
                Respaldo y Equipamiento Verificado
              </p>
              {equipamientoList.length > 0 ? (
                <ul className="profile-equipment-list">
                  {equipamientoList.map((eq, idx) => (
                    <li key={idx}>{eq}</li>
                  ))}
                </ul>
              ) : (
                <p className="profile-empty-note">
                  Sin equipamiento registrado aún.
                </p>
              )}
            </div>

            {!isPreview && (
              <div className="profile-b2b-cta-wrap">
                <Link
                  to="/portal-b2b"
                  className="profile-btn-secondary profile-b2b-cta-btn"
                >
                  Ir al Portal Empresas B2B
                </Link>
              </div>
            )}
          </aside>
        </div>
      </div>

      {/* MODAL DE CREDENCIAL OFICIAL DESCARGABLE */}
      {showCredentialModal && (
        <div
          className="profile-credential-modal-overlay"
          onClick={() => setShowCredentialModal(false)}
        >
          <div
            className="profile-credential-modal-box"
            onClick={(e) => e.stopPropagation()}
          >
            <GuideCredential
              guia={{
                ...profile,
                nombre: protectedName,
                codigo: officialCode,
                nivel: rawNivel,
                imagen: avatarUrl,
                url_foto: avatarUrl,
                idiomas: idiomasArray.map((i) => i.idioma),
                formacion: educationItems,
                experiencia: experienceItems,
                certificaciones: {
                  sernatur: Boolean(profile.url_sernatur || role === 'guia'),
                  wfr: Boolean(profile.url_primeros_auxilios),
                },
              }}
              onClose={() => setShowCredentialModal(false)}
            />
          </div>
        </div>
      )}

      {/* MODAL DE PITCH DE AUDIO / VIDEO POR IDIOMA */}
      {activePitchModal && (
        <div
          className="profile-pitch-modal-overlay"
          onClick={() => setActivePitchModal(null)}
        >
          <div
            className="profile-pitch-modal-box"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="profile-pitch-modal-header">
              <div className="profile-pitch-modal-title-wrap">
                <span className="profile-pitch-modal-eyebrow">
                  Pitch de Presentación Oral
                </span>
                <h3 className="profile-pitch-modal-title">
                  {activePitchModal.idioma} · {activePitchModal.nivel}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActivePitchModal(null)}
                className="profile-pitch-modal-close"
                aria-label="Cerrar reproductor"
              >
                <X size={18} />
              </button>
            </div>

            {activePitchModal.hasAudio && activePitchModal.pitch_url ? (
              <>
                <p className="profile-pitch-modal-desc">
                  Grabación oficial de <strong>{activePitchModal.guiaNombre || 'el guía'}</strong> para validar pronunciación, dicción y vocabulario turístico en <strong>{activePitchModal.idioma}</strong>.
                </p>

                <div className="profile-pitch-player-box">
                  {activePitchModal.pitch_tipo === 'video' ? (
                    <video
                      controls
                      autoPlay
                      src={activePitchModal.pitch_url}
                      className="profile-pitch-video"
                    />
                  ) : (
                    <div>
                      <div className="profile-pitch-audio-icon">
                        <Volume2 size={28} color="#9FC05A" />
                      </div>
                      <p className="profile-pitch-audio-label">
                        Reproduciendo pitch en <strong>{activePitchModal.idioma}</strong>
                      </p>
                      <audio
                        controls
                        autoPlay
                        src={activePitchModal.pitch_url}
                        className="profile-pitch-audio"
                      />
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="profile-pitch-empty-box">
                <div className="profile-pitch-empty-icon">
                  <VolumeX size={28} color="#64748b" />
                </div>
                <p className="profile-pitch-empty-text">
                  Aún no se encuentra disponible audio o video para este guía.
                </p>
              </div>
            )}

            <div className="profile-pitch-seal-note">
              <ShieldCheck size={18} color="#16a34a" className="profile-pitch-seal-icon" />
              <span>
                <strong>Estándar Sello Guía a la Carta:</strong> Este audio o video respalda la verificación de guías bilingües.
              </span>
            </div>

            <button
              type="button"
              className="btn btn-primary profile-pitch-done-btn"
              onClick={() => setActivePitchModal(null)}
            >
              Cerrar Reproductor
            </button>
          </div>
        </div>
      )}

      {/* LIGHTBOX / MODAL DE FOTO EN TAMAÑO COMPLETO */}
      {activePhotoIndex !== null && galleryPhotos[activePhotoIndex] && (
        <div
          className="profile-lightbox-overlay"
          onClick={() => setActivePhotoIndex(null)}
          onTouchStart={handleLightboxTouchStart}
          onTouchEnd={handleLightboxTouchEnd}
        >
          {/* Botón cerrar fijo arriba a la derecha con safe-area */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setActivePhotoIndex(null);
            }}
            className="profile-lightbox-close"
            title="Cerrar (Esc)"
            aria-label="Cerrar galería"
          >
            <X size={22} />
          </button>

          <div
            className="profile-lightbox-content"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Imagen principal */}
            <div className="profile-lightbox-stage">
              <img
                src={galleryPhotos[activePhotoIndex]}
                alt={`Registro en terreno ${activePhotoIndex + 1}`}
                className="profile-lightbox-img"
              />

              {/* Botón anterior */}
              {galleryPhotos.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActivePhotoIndex((prev) => (prev > 0 ? prev - 1 : galleryPhotos.length - 1));
                  }}
                  className="profile-lightbox-nav prev"
                  title="Foto anterior (←)"
                  aria-label="Foto anterior"
                >
                  <ChevronLeft size={24} />
                </button>
              )}

              {/* Botón siguiente */}
              {galleryPhotos.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActivePhotoIndex((prev) => (prev < galleryPhotos.length - 1 ? prev + 1 : 0));
                  }}
                  className="profile-lightbox-nav next"
                  title="Foto siguiente (→)"
                  aria-label="Foto siguiente"
                >
                  <ChevronRight size={24} />
                </button>
              )}
            </div>

            {/* Pie de foto / Indicador */}
            <div className="profile-lightbox-caption">
              <Camera size={16} color="#9FC05A" />
              <span>
                Registro fotográfico en terreno · {activePhotoIndex + 1} de {galleryPhotos.length}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* BARRA FLOTANTE FIJA INFERIOR PARA DISPOSITIVOS MÓVILES */}
      {!isPreview && (
        <div className="profile-mobile-sticky-dock">
          <div className="dock-guide-info">
            <img
              src={avatarUrl}
              alt={protectedName}
              className="dock-avatar"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = '/logo.webp';
              }}
            />
            <div className="dock-text">
              <span className="dock-name">{protectedName}</span>
              <span className="dock-level">{levelLabel}</span>
            </div>
          </div>

          <div className="dock-actions">
            <button
              type="button"
              className="dock-btn-secondary"
              onClick={() => setShowCredentialModal(true)}
              title="Ver Credencial Oficial"
            >
              <ShieldCheck size={15} /> <span>Credencial</span>
            </button>
            <button
              type="button"
              className="dock-btn-primary"
              onClick={() =>
                navigate(
                  `/reservar?guia_id=${profile.id}&guia_nombre=${encodeURIComponent(protectedName)}&codigo=${encodeURIComponent(officialCode)}&nivel=${encodeURIComponent(profile.nivel || '')}&tipo=guiado`
                )
              }
            >
              <Calendar size={15} /> <span>Solicitar</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default PerfilGuiaPublico;
