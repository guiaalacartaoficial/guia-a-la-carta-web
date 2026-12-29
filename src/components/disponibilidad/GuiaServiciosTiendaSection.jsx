import React, { useState } from 'react';
import {
  Lock,
  Camera,
  Upload,
  Plus,
  Edit3,
  Trash2,
} from 'lucide-react';
import {
  saveStoreService,
  deleteStoreService,
} from '../../services/profileService';

const DEFAULT_REGIONES_CHILE = [
  'Arica y Parinacota',
  'Tarapacá',
  'Antofagasta',
  'Atacama',
  'Coquimbo',
  'Valparaíso',
  'Metropolitana',
  "O'Higgins",
  'Maule',
  'Ñuble',
  'Biobío',
  'Araucanía',
  'Los Ríos',
  'Los Lagos',
  'Aysén',
  'Magallanes',
];

const DEFAULT_CATEGORIAS_SERVICIO = [
  'Trekking y Montaña',
  'Naturaleza, Flora y Fauna',
  'City Tour, Historia y Patrimonio',
  'Vinos, Gastronomía y Enoturismo',
  'Astroturismo y Rutas Nocturnas',
  'Aventura, Escalada y Deportes Extremos',
  'Turismo Náutico y Costero',
  'Geoturismo, Volcanes y Termas',
  'Rutas Culturales y Pueblos Originarios',
  'Giras de Estudio y Delegaciones',
  'Asistencia en Ruta, Transfer y Check-in',
  'Expedición a Medida',
  'Otro',
];

const DEFAULT_IDIOMAS_COMUNES = ['Español', 'Inglés', 'Portugués', 'Francés', 'Alemán', 'Italiano'];

const GuiaServiciosTiendaSection = ({
  guideData,
  myServices = [],
  setMyServices,
  uploadFileToStorage,
  addToast = () => {},
  REGIONES_CHILE = DEFAULT_REGIONES_CHILE,
  CATEGORIAS_SERVICIO = DEFAULT_CATEGORIAS_SERVICIO,
  IDIOMAS_COMUNES = DEFAULT_IDIOMAS_COMUNES,
}) => {
  const [serviceForm, setServiceForm] = useState({
    id: null,
    titulo: '',
    subtitulo: '',
    categoria: 'Trekking y Montaña',
    categoria_custom: '',
    region: guideData?.ciudad_residencia || 'Metropolitana',
    duracion: 'Día Completo (8 hrs)',
    modalidad: 'Solo Guiado Profesional',
    dificultad: 'Media',
    cupo_maximo: 12,
    idiomasSeleccionados: ['Español', 'Inglés'],
    idiomasOtros: '',
    operador_tipo: 'mismo', // 'mismo' | 'otro_guia' | 'equipo_red' | 'colaborador'
    operador_nombre: '',
    descripcion: '',
    incluye: '',
    no_incluye: '',
    tarifa_guia: 65000,
    comision_porcentaje: 18,
    foto_url: '',
    galeria_fotos: ['', '', ''],
  });
  const [savingService, setSavingService] = useState(false);
  const [uploadingField, setUploadingField] = useState('');

  const calculatedPublicPrice = Math.round(
    Number(serviceForm.tarifa_guia || 0) * (1 + Number(serviceForm.comision_porcentaje || 18) / 100)
  );

  const handleUploadServicePortada = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !uploadFileToStorage) return;
    setUploadingField('service_portada');
    try {
      const publicUrl = await uploadFileToStorage(file, 'portada_servicio');
      setServiceForm((prev) => ({ ...prev, foto_url: publicUrl }));
      addToast('Imagen de portada cargada correctamente.', 'success');
    } catch {
      addToast('Error al subir la imagen de portada.', 'error');
    } finally {
      setUploadingField('');
    }
  };

  const handleUploadServiceGallery = async (index, e) => {
    const file = e.target.files?.[0];
    if (!file || !uploadFileToStorage) return;
    setUploadingField(`service_galeria_${index}`);
    try {
      const publicUrl = await uploadFileToStorage(file, `galeria_servicio_${index + 1}`);
      setServiceForm((prev) => {
        const nextGallery = [...(prev.galeria_fotos || ['', '', ''])];
        nextGallery[index] = publicUrl;
        return { ...prev, galeria_fotos: nextGallery };
      });
      addToast(`Foto ${index + 1} de galería cargada.`, 'success');
    } catch {
      addToast('Error al subir la imagen.', 'error');
    } finally {
      setUploadingField('');
    }
  };

  const handleToggleLanguage = (lang) => {
    setServiceForm((prev) => {
      const current = prev.idiomasSeleccionados || [];
      const next = current.includes(lang)
        ? current.filter((l) => l !== lang)
        : [...current, lang];
      return { ...prev, idiomasSeleccionados: next };
    });
  };

  const handleEditMyService = (srv) => {
    const isStandardCat = CATEGORIAS_SERVICIO.includes(srv.categoria);
    const srvLangs = Array.isArray(srv.idiomas)
      ? srv.idiomas
      : (srv.idiomasText || '').split(',').map((s) => s.trim()).filter(Boolean);
    const standardLangs = srvLangs.filter((l) => IDIOMAS_COMUNES.includes(l));
    const otherLangs = srvLangs.filter((l) => !IDIOMAS_COMUNES.includes(l));
    const gallery = Array.isArray(srv.galeria_fotos) ? [...srv.galeria_fotos] : [];
    while (gallery.length < 3) gallery.push('');

    setServiceForm({
      id: srv.id,
      titulo: srv.titulo || '',
      subtitulo: srv.subtitulo || '',
      categoria: isStandardCat ? srv.categoria : 'Otro',
      categoria_custom: isStandardCat ? '' : srv.categoria,
      region: srv.region || 'Metropolitana',
      duracion: srv.duracion || 'Día Completo (8 hrs)',
      modalidad: srv.modalidad || 'Solo Guiado Profesional',
      dificultad: srv.dificultad || 'Media',
      cupo_maximo: srv.cupo_maximo || 12,
      idiomasSeleccionados: standardLangs.length > 0 ? standardLangs : ['Español'],
      idiomasOtros: otherLangs.join(', '),
      operador_tipo: srv.operador_tipo || 'mismo',
      operador_nombre: srv.operador_nombre || '',
      descripcion: srv.descripcion || '',
      incluye: srv.incluye || '',
      no_incluye: srv.no_incluye || '',
      tarifa_guia: srv.tarifa_guia || 65000,
      comision_porcentaje: srv.comision_porcentaje || 18,
      foto_url: srv.foto_url || srv.imagen_portada || '',
      galeria_fotos: gallery.slice(0, 3),
    });
    addToast('Servicio cargado en el formulario para editar.', 'info');
  };

  const handleSaveMyService = async (e) => {
    e.preventDefault();
    if (!guideData) return;
    if (guideData.tipo === 'estudiante' || guideData.role === 'estudiante') {
      addToast('Solo los Guías Profesionales certificados pueden publicar servicios en la Tienda.', 'error');
      return;
    }
    setSavingService(true);
    try {
      const catFinal =
        serviceForm.categoria === 'Otro'
          ? (serviceForm.categoria_custom || 'Experiencia Personalizada').trim()
          : serviceForm.categoria;

      const finalIdiomas = [
        ...(serviceForm.idiomasSeleccionados || ['Español']),
        ...((serviceForm.idiomasOtros || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)),
      ];

      const srvPayload = {
        ...serviceForm,
        categoria: catFinal,
        idiomas: Array.from(new Set(finalIdiomas)),
        foto_url: serviceForm.foto_url || '/fondo-hero.webp',
        imagen_portada: serviceForm.foto_url || '/fondo-hero.webp',
        galeria_fotos: (serviceForm.galeria_fotos || []).filter(Boolean),
        operador_tipo: serviceForm.operador_tipo || 'mismo',
        operador_nombre: serviceForm.operador_nombre || '',
      };
      const wasEditing = Boolean(serviceForm.id);
      const saved = await saveStoreService(srvPayload, {
        ...guideData,
        role: guideData.tipo,
      });

      if (setMyServices) {
        setMyServices((prev) => {
          const exists = prev.some((x) => String(x.id) === String(saved.id));
          return exists
            ? prev.map((x) => (String(x.id) === String(saved.id) ? saved : x))
            : [saved, ...prev];
        });
      }

      setServiceForm({
        id: null,
        titulo: '',
        subtitulo: '',
        categoria: 'Trekking y Montaña',
        categoria_custom: '',
        region: guideData.ciudad_residencia || 'Metropolitana',
        duracion: 'Día Completo (8 hrs)',
        modalidad: 'Solo Guiado Profesional',
        dificultad: 'Media',
        cupo_maximo: 12,
        idiomasSeleccionados: ['Español', 'Inglés'],
        idiomasOtros: '',
        operador_tipo: 'mismo',
        operador_nombre: '',
        descripcion: '',
        incluye: '',
        no_incluye: '',
        tarifa_guia: 65000,
        comision_porcentaje: 18,
        foto_url: '',
        galeria_fotos: ['', '', ''],
      });

      addToast(
        saved.estado === 'aprobado'
          ? '¡Servicio publicado en la Tienda y en tu Perfil Público!'
          : wasEditing
            ? '¡Corrección enviada! Tu experiencia quedó en revisión por Administración.'
            : '¡Servicio enviado a revisión! Administración lo aprobará para publicarse en /tienda.',
        'success'
      );
    } catch (err) {
      addToast(err.message || 'Error al guardar el servicio.', 'error');
    } finally {
      setSavingService(false);
    }
  };

  const handleDeleteMyService = async (serviceId) => {
    try {
      await deleteStoreService(serviceId);
      if (setMyServices) {
        setMyServices((prev) => prev.filter((s) => String(s.id) !== String(serviceId)));
      }
      addToast('Servicio eliminado de tu catálogo.', 'success');
    } catch {
      addToast('No se pudo eliminar el servicio.', 'error');
    }
  };

  return (
    <div className="social-tab-pane">
      {guideData?.tipo === 'estudiante' ? (
        <div className="social-form-section" style={{ textAlign: 'center', padding: '3rem 1.5rem' }}>
          <div style={{ width: '60px', height: '60px', borderRadius: '50%', background: '#fef3c7', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem' }}>
            <Lock size={28} color="#d97706" />
          </div>
          <h3 style={{ color: '#1e293b', marginBottom: '0.5rem' }}>Publicación Exclusiva para Guías Profesionales</h3>
          <p style={{ maxWidth: '580px', margin: '0 auto 1.5rem', color: '#64748b', fontSize: '0.92rem', lineHeight: 1.6 }}>
            La publicación y venta de servicios en la <strong>Tienda oficial de Guía a la Carta</strong> está reservada exclusivamente para <strong>Guías Profesionales certificados</strong> con acreditación SERNATUR.
          </p>
          <p style={{ maxWidth: '580px', margin: '0 auto', color: '#0E5B4C', fontSize: '0.88rem', fontWeight: 600 }}>
            Como Guía Junior / Estudiante, estás habilitado para postular y ser asignado en operaciones B2B, giras de estudio y coordinaciones en ruta por operadores turísticos.
          </p>
        </div>
      ) : (
        <>
          <div className="social-form-section">
            <h3>Publicar un Servicio o Experiencia en la Tienda</h3>
            <p className="social-section-subtitle">
              Los servicios que publiques aquí aparecerán en la <strong>Tienda de Servicios (/tienda)</strong> y dentro de tu <strong>Perfil Público</strong>. El precio público se calcula automáticamente sumando el margen de gestión y garantía de Guía a la Carta.
            </p>

            <form onSubmit={handleSaveMyService} className="social-service-form">
              {/* SECCIÓN 1: FOTOGRAFÍAS (PORTADA + 3 FOTOS EN GALERÍA) */}
              <div className="experience-images-section">
                <div className="experience-images-section-title">
                  <Camera size={18} color="var(--c-primary)" />
                  <span>Fotografías de la Experiencia (Portada + 3 de Galería)</span>
                </div>
                <p className="experience-images-section-desc">
                  Sube una imagen principal de portada y hasta 3 fotografías reales en terreno para la galería de la experiencia.
                </p>

                <div className="experience-images-grid">
                  {/* PORTADA */}
                  <div className={`experience-img-card ${serviceForm.foto_url ? 'has-image' : ''}`}>
                    <span className="experience-img-badge">Portada Principal</span>
                    {serviceForm.foto_url ? (
                      <>
                        <img src={serviceForm.foto_url} alt="Portada" className="experience-img-preview" />
                        <div className="experience-img-actions">
                          <label className="experience-img-btn-action" title="Cambiar portada">
                            <Upload size={12} /> Cambiar
                            <input type="file" accept="image/*" onChange={handleUploadServicePortada} hidden />
                          </label>
                          <button
                            type="button"
                            className="experience-img-btn-action danger"
                            onClick={() => setServiceForm((prev) => ({ ...prev, foto_url: '' }))}
                            title="Quitar portada"
                          >
                            ✕
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="experience-empty-upload-wrap">
                        <Camera size={26} color="#94a3b8" />
                        <span className="label">Foto de Portada</span>
                        <span className="hint">Vista previa principal</span>
                        <label className="btn btn-outline social-upload-label" style={{ marginTop: '6px' }}>
                          <Upload size={14} />
                          {uploadingField === 'service_portada' ? 'Subiendo...' : 'Subir Portada'}
                          <input type="file" accept="image/*" onChange={handleUploadServicePortada} hidden />
                        </label>
                      </div>
                    )}
                  </div>

                  {/* FOTO GALERÍA 1..3 */}
                  {[0, 1, 2].map((slotIdx) => {
                    const photoUrl = (serviceForm.galeria_fotos || [])[slotIdx];
                    const isUploadingThis = uploadingField === `service_galeria_${slotIdx}`;
                    return (
                      <div key={slotIdx} className={`experience-img-card ${photoUrl ? 'has-image' : ''}`}>
                        <span className="experience-img-badge">Galería #{slotIdx + 1}</span>
                        {photoUrl ? (
                          <>
                            <img src={photoUrl} alt={`Galería ${slotIdx + 1}`} className="experience-img-preview" />
                            <div className="experience-img-actions">
                              <label className="experience-img-btn-action" title="Cambiar imagen">
                                <Upload size={12} />
                                <input type="file" accept="image/*" onChange={(e) => handleUploadServiceGallery(slotIdx, e)} hidden />
                              </label>
                              <button
                                type="button"
                                className="experience-img-btn-action danger"
                                onClick={() => {
                                  setServiceForm((prev) => {
                                    const nextGallery = [...(prev.galeria_fotos || ['', '', ''])];
                                    nextGallery[slotIdx] = '';
                                    return { ...prev, galeria_fotos: nextGallery };
                                  });
                                }}
                                title="Eliminar"
                              >
                                ✕
                              </button>
                            </div>
                          </>
                        ) : (
                          <div className="experience-empty-upload-wrap">
                            <Upload size={22} color="#94a3b8" />
                            <span className="label">Foto #{slotIdx + 1}</span>
                            <span className="hint">Puntos clave de la ruta</span>
                            <label className="btn btn-outline social-upload-label" style={{ marginTop: '4px' }}>
                              <Upload size={13} />
                              {isUploadingThis ? 'Subiendo...' : 'Subir'}
                              <input type="file" accept="image/*" onChange={(e) => handleUploadServiceGallery(slotIdx, e)} hidden />
                            </label>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* SECCIÓN 2: TÍTULOS Y CATEGORÍA */}
              <div className="social-grid-2">
                <div className="disp-form-group">
                  <label>Título del Servicio o Experiencia *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej: Guiado Técnico Trekking Glaciar El Morado Full Day"
                    value={serviceForm.titulo}
                    onChange={(e) => setServiceForm({ ...serviceForm, titulo: e.target.value })}
                  />
                </div>

                <div className="disp-form-group">
                  <label>Categoría de la Experiencia *</label>
                  <select
                    className="social-select"
                    value={serviceForm.categoria}
                    onChange={(e) => setServiceForm({ ...serviceForm, categoria: e.target.value })}
                  >
                    {CATEGORIAS_SERVICIO.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* CAMPO CONDICIONAL SI ELIGE CATEGORÍA "OTRO" */}
              {serviceForm.categoria === 'Otro' && (
                <div className="disp-form-group" style={{ marginTop: '-6px', marginBottom: '14px' }}>
                  <label style={{ color: 'var(--c-primary-dark)', fontWeight: 700 }}>
                    Especifica tu Categoría Personalizada *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej: Kayak de Travesía en Fiordos, Observación Ornitológica, Senderismo Geológico"
                    value={serviceForm.categoria_custom}
                    onChange={(e) => setServiceForm({ ...serviceForm, categoria_custom: e.target.value })}
                  />
                </div>
              )}

              <div className="disp-form-group">
                <label>Subtítulo o Frase Resumen (Opcional)</label>
                <input
                  type="text"
                  placeholder="Ej: Recorrido geológico de alta montaña con avistamiento de cóndores y seguridad WFR"
                  value={serviceForm.subtitulo}
                  onChange={(e) => setServiceForm({ ...serviceForm, subtitulo: e.target.value })}
                />
              </div>

              {/* SECCIÓN 3: DETALLES LOGÍSTICOS Y OPERATIVOS */}
              <div className="social-grid-3">
                <div className="disp-form-group">
                  <label>Región *</label>
                  <select
                    className="social-select"
                    value={serviceForm.region}
                    onChange={(e) => setServiceForm({ ...serviceForm, region: e.target.value })}
                  >
                    {REGIONES_CHILE.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="disp-form-group">
                  <label>Duración Estimada *</label>
                  <input
                    type="text"
                    placeholder="Ej: Día Completo (8 hrs) o Medio Día (4 hrs)"
                    value={serviceForm.duracion}
                    onChange={(e) => setServiceForm({ ...serviceForm, duracion: e.target.value })}
                  />
                </div>
                <div className="disp-form-group">
                  <label>Modalidad de Operación *</label>
                  <select
                    className="social-select"
                    value={serviceForm.modalidad}
                    onChange={(e) => setServiceForm({ ...serviceForm, modalidad: e.target.value })}
                  >
                    <option value="Solo Guiado Profesional">Solo Guiado Profesional</option>
                    <option value="Tour Completo (Todo Incluido)">Tour Completo (Todo Incluido)</option>
                    <option value="Apoyo Operativo B2B">Apoyo Operativo B2B</option>
                  </select>
                </div>
              </div>

              <div className="social-grid-2">
                <div className="disp-form-group">
                  <label>Dificultad Técnica / Física</label>
                  <select
                    className="social-select"
                    value={serviceForm.dificultad}
                    onChange={(e) => setServiceForm({ ...serviceForm, dificultad: e.target.value })}
                  >
                    <option value="Baja / Familiar">Baja / Familiar</option>
                    <option value="Media">Media</option>
                    <option value="Alta / Exigente">Alta / Exigente</option>
                    <option value="Técnica Avanzada">Técnica Avanzada</option>
                  </select>
                </div>
                <div className="disp-form-group">
                  <label>Cupo Máximo de Pasajeros</label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={serviceForm.cupo_maximo}
                    onChange={(e) => setServiceForm({ ...serviceForm, cupo_maximo: e.target.value })}
                  />
                </div>
              </div>

              {/* SECCIÓN 4: IDIOMAS (MULTI-OPCIÓN + OTROS) */}
              <div className="disp-form-group" style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                <label className="social-check-group-title" style={{ margin: 0, marginBottom: '6px' }}>
                  Idiomas Disponibles para el Guiado (Selecciona uno o más)
                </label>
                <div className="social-check-pills" style={{ marginBottom: '10px' }}>
                  {IDIOMAS_COMUNES.map((lang) => {
                    const isChecked = (serviceForm.idiomasSeleccionados || []).includes(lang);
                    return (
                      <button
                        type="button"
                        key={lang}
                        className={`social-check-pill ${isChecked ? 'active' : ''}`}
                        onClick={() => handleToggleLanguage(lang)}
                      >
                        {isChecked ? '✓ ' : '+ '} {lang}
                      </button>
                    );
                  })}
                </div>
                <div>
                  <input
                    type="text"
                    placeholder="Otros idiomas adicionales (separados por coma, ej: Lengua de Señas, Ruso, Chino)"
                    value={serviceForm.idiomasOtros}
                    onChange={(e) => setServiceForm({ ...serviceForm, idiomasOtros: e.target.value })}
                  />
                </div>
              </div>

              {/* SECCIÓN 5: OPERADOR DEL SERVICIO (QUIÉN REALIZA EL GUIADO EN TERRENO) */}
              <div className="experience-operator-card">
                <label className="social-check-group-title" style={{ margin: 0, marginBottom: '4px' }}>
                  ¿Quién opera y guía esta experiencia en terreno?
                </label>
                <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b' }}>
                  Indica si realizarás el guiado personalmente o si será operado por otro colega o equipo certificado de la red.
                </p>

                <div className="experience-operator-grid">
                  <button
                    type="button"
                    className={`experience-operator-btn ${serviceForm.operador_tipo === 'mismo' ? 'active' : ''}`}
                    onClick={() => setServiceForm({ ...serviceForm, operador_tipo: 'mismo' })}
                  >
                    <strong>👤 Operado por mí</strong>
                    <span>Guía creador titular a cargo de toda la operación en terreno.</span>
                  </button>

                  <button
                    type="button"
                    className={`experience-operator-btn ${serviceForm.operador_tipo === 'otro_guia' ? 'active' : ''}`}
                    onClick={() => setServiceForm({ ...serviceForm, operador_tipo: 'otro_guia' })}
                  >
                    <strong>🤝 Otro Guía de la plataforma</strong>
                    <span>Asignado a un colega certificado de la red Guía a la Carta.</span>
                  </button>

                  <button
                    type="button"
                    className={`experience-operator-btn ${serviceForm.operador_tipo === 'equipo_red' ? 'active' : ''}`}
                    onClick={() => setServiceForm({ ...serviceForm, operador_tipo: 'equipo_red' })}
                  >
                    <strong>👥 Equipo de Guías de la Red</strong>
                    <span>Operación mixta o multi-guía para grupos grandes y expediciones.</span>
                  </button>

                  <button
                    type="button"
                    className={`experience-operator-btn ${serviceForm.operador_tipo === 'colaborador' ? 'active' : ''}`}
                    onClick={() => setServiceForm({ ...serviceForm, operador_tipo: 'colaborador' })}
                  >
                    <strong>🛡️ Operador o Guía Colaborador</strong>
                    <span>Operador externo validado bajo estándares de Guía a la Carta.</span>
                  </button>
                </div>

                {serviceForm.operador_tipo !== 'mismo' && (
                  <div style={{ marginTop: '12px' }}>
                    <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#0f172a', display: 'block', marginBottom: '4px' }}>
                      Nombre o detalle del Guía / Equipo asignado *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ej: Operado por Guía Matías V. (PRO:A91F2) / Equipo de Guías Cordillera Central"
                      value={serviceForm.operador_nombre}
                      onChange={(e) => setServiceForm({ ...serviceForm, operador_nombre: e.target.value })}
                    />
                  </div>
                )}
              </div>

              {/* SECCIÓN 6: DESCRIPCIÓN E ITINERARIO */}
              <div className="disp-form-group">
                <label>Descripción Detallada del Servicio * (Sin datos de contacto directo)</label>
                <textarea
                  rows={4}
                  required
                  className="social-textarea"
                  placeholder="Detalla el enfoque de la experiencia, paradas interpretativas, protocolos de seguridad, requisitos físicos y qué valor diferencial entrega el guiado profesional."
                  value={serviceForm.descripcion}
                  onChange={(e) => setServiceForm({ ...serviceForm, descripcion: e.target.value })}
                />
              </div>

              <div className="social-grid-2">
                <div className="disp-form-group">
                  <label>¿Qué incluye tu servicio?</label>
                  <input
                    type="text"
                    placeholder="Ej: Guiado certificado SERNATUR, botiquín WFR, bastones, picnic local..."
                    value={serviceForm.incluye}
                    onChange={(e) => setServiceForm({ ...serviceForm, incluye: e.target.value })}
                  />
                </div>
                <div className="disp-form-group">
                  <label>¿Qué NO incluye / Qué debe traer el pasajero?</label>
                  <input
                    type="text"
                    placeholder="Ej: Entradas a parques, ropa térmica, calzado de trekking..."
                    value={serviceForm.no_incluye}
                    onChange={(e) => setServiceForm({ ...serviceForm, no_incluye: e.target.value })}
                  />
                </div>
              </div>

              {/* CALCULADORA AUTOMÁTICA DE COMISIÓN Y PRECIO PÚBLICO */}
              <div className="social-commission-calculator">
                <div>
                  <label>Monto Líquido para Ti (CLP) *</label>
                  <input
                    type="number"
                    min={10000}
                    step={1000}
                    value={serviceForm.tarifa_guia}
                    onChange={(e) => setServiceForm({ ...serviceForm, tarifa_guia: e.target.value })}
                  />
                </div>
                <div className="social-calc-operator">+</div>
                <div>
                  <span>Gestión y Garantía Guía a la Carta ({serviceForm.comision_porcentaje}%)</span>
                  <strong>
                    ${Math.round(Number(serviceForm.tarifa_guia || 0) * (serviceForm.comision_porcentaje / 100)).toLocaleString('es-CL')} CLP
                  </strong>
                </div>
                <div className="social-calc-operator">=</div>
                <div className="social-calc-total">
                  <span>Precio Público en Tienda</span>
                  <strong>${calculatedPublicPrice.toLocaleString('es-CL')} CLP</strong>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginTop: '10px' }}>
                <button type="submit" className="btn btn-primary" disabled={savingService}>
                  <Plus size={16} /> {savingService ? 'Guardando...' : serviceForm.id ? 'Actualizar Experiencia en la Tienda' : 'Publicar Servicio en la Tienda'}
                </button>

                {serviceForm.id && (
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() =>
                      setServiceForm({
                        id: null,
                        titulo: '',
                        subtitulo: '',
                        categoria: 'Trekking y Montaña',
                        categoria_custom: '',
                        region: guideData?.ciudad_residencia || 'Metropolitana',
                        duracion: 'Día Completo (8 hrs)',
                        modalidad: 'Solo Guiado Profesional',
                        dificultad: 'Media',
                        cupo_maximo: 12,
                        idiomasSeleccionados: ['Español', 'Inglés'],
                        idiomasOtros: '',
                        operador_tipo: 'mismo',
                        operador_nombre: '',
                        descripcion: '',
                        incluye: '',
                        no_incluye: '',
                        tarifa_guia: 65000,
                        comision_porcentaje: 18,
                        foto_url: '',
                        galeria_fotos: ['', '', ''],
                      })
                    }
                  >
                    Cancelar Edición
                  </button>
                )}
              </div>
            </form>
          </div>

          {/* LISTADO DE MIS SERVICIOS CREADOS */}
          <div className="social-form-section">
            <h3>Mis Servicios Publicados ({myServices.length})</h3>
            {myServices.length === 0 ? (
              <div>
                <p style={{ color: '#64748b', marginBottom: '14px' }}>
                  Aún no has creado servicios personalizados. Usa el formulario superior para publicar tu primer servicio en la Tienda.
                </p>
                <div className="social-my-services-list">
                  <div
                    className="social-my-service-item"
                    style={{
                      border: '1.5px dashed #94a3b8',
                      background: '#f8fafc',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', marginBottom: '6px' }}>
                        <span className="social-code-pill">Trekking y Montaña</span>
                        <span
                          style={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: '999px',
                            background: '#e0f2fe',
                            color: '#0369a1',
                            letterSpacing: '0.03em',
                          }}
                        >
                          EJEMPLO DE SERVICIO CREADO
                        </span>
                      </div>
                      <h4>Ascenso al Cerro El Plomo — Ruta Tradicional</h4>
                      <p>
                        Metropolitana · Día Completo / 2 Días · Tu tarifa líquida:{' '}
                        <strong>$140.000</strong> · Precio Tienda:{' '}
                        <strong>$165.200 CLP</strong> · Dificultad: Alta · Cupo máx: 6 pers.
                      </p>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <button
                        type="button"
                        className="btn btn-outline"
                        style={{ padding: '6px 12px', fontSize: '0.8rem', whiteSpace: 'nowrap' }}
                        onClick={() => {
                          setServiceForm((prev) => ({
                            ...prev,
                            id: null,
                            titulo: 'Ascenso al Cerro El Plomo — Ruta Tradicional',
                            subtitulo: 'Expedición guiada de alta montaña con aclimatación y campamento base en Federación',
                            categoria: 'Trekking y Montaña',
                            categoria_custom: '',
                            region: 'Metropolitana',
                            duracion: '2 Días / 1 Noche',
                            modalidad: 'Solo Guiado Profesional',
                            dificultad: 'Alta',
                            cupo_maximo: 6,
                            idiomasSeleccionados: ['Español', 'Inglés'],
                            idiomasOtros: '',
                            operador_tipo: 'mismo',
                            operador_nombre: '',
                            descripcion:
                              'Ascenso guiado por la ruta tradicional desde Tres Puntas hacia el campamento base Federación y cumbre del Cerro El Plomo (5.424 m). Incluye planificación técnica, control de ritmo y monitoreo de altura.',
                            incluye: 'Guía certificado WFR/SERNATUR, equipo grupal de seguridad, radio VHF, botiquín de montaña y planificación de ruta.',
                            no_incluye: 'Tickets de acceso/andarivel, transporte 4x4, alimentación personal ni equipo técnico individual.',
                            tarifa_guia: 140000,
                          }));
                          window.scrollTo({ top: 220, behavior: 'smooth' });
                        }}
                      >
                        <Edit3 size={15} /> Usar como plantilla
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <>
                {(() => {
                  const obsCount = myServices.filter((s) => s.estado === 'correccion' || Boolean(s.observacion_admin)).length;
                  if (obsCount === 0) return null;
                  return (
                    <div
                      style={{
                        marginBottom: '14px',
                        padding: '12px 14px',
                        borderRadius: '10px',
                        background: '#fffbeb',
                        border: '1px solid #fcd34d',
                        borderLeft: '4px solid #d97706',
                        color: '#92400e',
                        fontSize: '0.88rem',
                        fontWeight: 600,
                      }}
                    >
                      ⚠️ Tienes <strong>{obsCount}</strong> {obsCount === 1 ? 'experiencia con observaciones pendientes' : 'experiencias con observaciones pendientes'} de Administración. Revisa el detalle y corrígela para volver a enviarla a revisión.
                    </div>
                  );
                })()}
                <div className="social-my-services-list">
                  {myServices.map((srv) => {
                    const srvEstado = srv.estado || 'pendiente';
                    const statusMeta = {
                      aprobado: { label: '🟢 Publicado en /tienda', bg: '#ecfdf5', color: '#065f46', border: '#a7f3d0' },
                      pendiente: { label: '🟡 En Revisión Admin', bg: '#fefce8', color: '#854d0e', border: '#fde047' },
                      correccion: { label: '🟠 Requiere Corrección', bg: '#fff7ed', color: '#c2410c', border: '#fdba74' },
                      pausado: { label: '⏸️ Pausado por Admin', bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' },
                      rechazado: { label: '🔴 Rechazado / Oculto', bg: '#fef2f2', color: '#b91c1c', border: '#fecaca' },
                    }[srvEstado] || { label: '🟡 En Revisión Admin', bg: '#fefce8', color: '#854d0e', border: '#fde047' };

                    const thumbUrl = srv.foto_url || srv.imagen_portada;
                    const cupoVal = srv.cupo_maximo || srv.capacidad_max || 12;
                    const idiomasLabel = Array.isArray(srv.idiomas) && srv.idiomas.length > 0 ? srv.idiomas.join(', ') : '';

                    return (
                      <div key={srv.id} className="social-my-service-item" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '12px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '14px', flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', flex: '1 1 320px' }}>
                            {thumbUrl && (
                              <img
                                src={thumbUrl}
                                alt={srv.titulo}
                                style={{
                                  width: '74px',
                                  height: '74px',
                                  objectFit: 'cover',
                                  borderRadius: '10px',
                                  border: '1px solid #e2e8f0',
                                  flexShrink: 0,
                                }}
                              />
                            )}
                            <div>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center', marginBottom: '6px' }}>
                                <span className="social-code-pill">{srv.categoria}</span>
                                <span
                                  style={{
                                    fontSize: '0.74rem',
                                    fontWeight: 700,
                                    padding: '2px 9px',
                                    borderRadius: '999px',
                                    background: statusMeta.bg,
                                    color: statusMeta.color,
                                    border: `1px solid ${statusMeta.border}`,
                                  }}
                                >
                                  {statusMeta.label}
                                </span>
                              </div>
                              <h4 style={{ margin: '0 0 4px 0' }}>{srv.titulo}</h4>
                              <p style={{ margin: 0, fontSize: '0.86rem' }}>
                                {srv.region} · {srv.duracion} · Tu tarifa líquida:{' '}
                                <strong>${Number(srv.tarifa_guia || 0).toLocaleString('es-CL')}</strong> · Precio Tienda:{' '}
                                <strong>${Number(srv.precio_publico || 0).toLocaleString('es-CL')} CLP</strong>
                              </p>
                              <p style={{ margin: '4px 0 0', fontSize: '0.8rem', color: '#64748b' }}>
                                Cupo máx: <strong>{cupoVal} pers.</strong>
                                {srv.dificultad ? ` · Dificultad: ${srv.dificultad}` : ''}
                                {idiomasLabel ? ` · Idiomas: ${idiomasLabel}` : ''}
                              </p>
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                            <button
                              type="button"
                              className="btn btn-outline"
                              style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                              onClick={() => window.open(`/tienda/${srv.id}`, '_blank')}
                              title="Ver experiencia en /tienda"
                            >
                              Ver en /tienda
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline"
                              style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                              onClick={() => handleEditMyService(srv)}
                              title="Editar servicio"
                            >
                              <Edit3 size={15} /> Editar
                            </button>
                            <button
                              type="button"
                              className="social-btn-icon-danger"
                              onClick={() => handleDeleteMyService(srv.id)}
                              title="Eliminar servicio"
                            >
                              <Trash2 size={17} />
                            </button>
                          </div>
                        </div>

                        {srv.observacion_admin && (
                          <div
                            style={{
                              padding: '10px 12px',
                              borderRadius: '8px',
                              background: '#fff7ed',
                              border: '1px solid #fdba74',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: '10px',
                              flexWrap: 'wrap',
                            }}
                          >
                            <div style={{ fontSize: '0.84rem', color: '#9a3412' }}>
                              <strong>Observación de Administración:</strong> {srv.observacion_admin}
                            </div>
                            <button
                              type="button"
                              className="btn btn-primary"
                              style={{ padding: '6px 12px', fontSize: '0.8rem', background: '#ea580c', borderColor: '#c2410c' }}
                              onClick={() => {
                                handleEditMyService(srv);
                                window.scrollTo({ top: 220, behavior: 'smooth' });
                              }}
                            >
                              Corregir Experiencia Ahora
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default GuiaServiciosTiendaSection;
