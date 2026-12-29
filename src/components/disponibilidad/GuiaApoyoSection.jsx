import React, { useState } from 'react';
import {
  ShieldCheck,
  Plus,
  MessageCircle,
  Users,
  Truck,
  Ticket,
  Backpack,
  Utensils,
  Store,
  RefreshCw,
  HelpCircle,
  Check,
  Sparkles,
  Send,
  LifeBuoy,
} from 'lucide-react';
import {
  TIPOS_APOYO_EXPERIENCIA,
  createGuideSupportRequest,
  updateGuideSupportRequestStatus,
} from '../../services/operationsService';
import { formatCLP } from '../../services/marketplaceService';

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

const SUPPORT_DETAIL_TEMPLATES = {
  guias: '• Guía de apoyo: Idioma requerido [Inglés/Español], certificación [WFR/SERNATUR], horario y punto de encuentro.',
  transporte: '• Transporte: Origen [ej. Metro Baquedano], Destino, tipo de vehículo [Van/Sprinter], hora ida y retorno.',
  tickets: '• Tickets / Entradas: Parque o atractivo [ej. CONAF], cantidad adultos/niños y bloque horario.',
  rental: '• Rental Técnico: Equipos requeridos [bastones/casco/crampones/radios], cantidades y tallas.',
  alimentacion: '• Alimentación en marcha: Cantidad de raciones/box lunch y restricciones (vegano, sin gluten, etc.).',
  restaurantes: '• Reserva gastronómica: Zona, hora estimada de almuerzo y menú o presupuesto por pax.',
  tercerizar: '• Tercerizar tour: Tarifa ofrecida al colega, entrega de nómina/itinerario y detalles de contacto.',
  otros: '• Otro apoyo operativo: Detalle específico requerido.',
};

const GuiaApoyoSection = ({
  guideData,
  profileForm = {},
  myServices = [],
  supportRequests = [],
  loadingSupportRequests = false,
  refreshGuideSupportRequests = () => {},
  setActiveTab = () => {},
  setActiveChatChannel = () => {},
  setMobileChatOpen = () => {},
  addToast = () => {},
  REGIONES_CHILE = DEFAULT_REGIONES_CHILE,
}) => {
  const [showSupportForm, setShowSupportForm] = useState(false);
  const [supportFilter, setSupportFilter] = useState('todas'); // 'todas' | 'pendientes' | 'en_gestion' | 'confirmadas'
  const [submittingSupport, setSubmittingSupport] = useState(false);
  const [supportForm, setSupportForm] = useState({
    tipos_apoyo: ['transporte'],
    servicio_origen: 'propio', // 'propio' | 'personalizado'
    servicio_id: '',
    nombre_servicio: '',
    fecha_servicio: '',
    hora_requerida: '08:30',
    region: 'Metropolitana',
    lugar_detalle: '',
    cantidad_pax: 6,
    nivel_urgencia: 'normal', // 'normal' | 'moderada' | 'urgente' | 'sos'
    presupuesto_estimado: '',
    detalles: '',
    guia_telefono: '',
  });

  const handleToggleSupportType = (typeId) => {
    setSupportForm((prev) => {
      const exists = prev.tipos_apoyo.includes(typeId);
      let updated;
      if (exists) {
        updated = prev.tipos_apoyo.filter((t) => t !== typeId);
      } else {
        updated = [...prev.tipos_apoyo, typeId];
      }
      return {
        ...prev,
        tipos_apoyo: updated.length > 0 ? updated : [typeId],
      };
    });
  };

  const handleApplySupportTemplate = () => {
    const lines = (supportForm.tipos_apoyo || [])
      .map((id) => SUPPORT_DETAIL_TEMPLATES[id])
      .filter(Boolean);
    if (lines.length === 0) return;
    setSupportForm((prev) => ({
      ...prev,
      detalles: prev.detalles?.trim()
        ? `${prev.detalles.trim()}\n\n${lines.join('\n')}`
        : lines.join('\n'),
    }));
  };

  const handleSubmitSupportRequest = async (e) => {
    e?.preventDefault();
    if (!supportForm.tipos_apoyo || supportForm.tipos_apoyo.length === 0) {
      addToast('Selecciona al menos una categoría de apoyo que necesitas.', 'error');
      return;
    }

    const tourTitle =
      supportForm.servicio_origen === 'propio' && supportForm.servicio_id
        ? myServices.find((s) => String(s.id) === String(supportForm.servicio_id))?.titulo || supportForm.nombre_servicio
        : supportForm.nombre_servicio;

    if (!tourTitle || !tourTitle.trim()) {
      addToast('Ingresa o selecciona el nombre de la experiencia / tour.', 'error');
      return;
    }

    if (!supportForm.fecha_servicio) {
      addToast('Indica la fecha en que se realizará el servicio.', 'error');
      return;
    }

    setSubmittingSupport(true);
    try {
      const payload = {
        ...supportForm,
        nombre_servicio: tourTitle.trim(),
        guia_id: guideData?.original_id || guideData?.id || 'guia-actual',
        guia_nombre:
          guideData?.nombre_mostrar ||
          `${profileForm.nombres || ''} ${profileForm.apellido_paterno || ''}`.trim() ||
          'Guía Titular',
        guia_codigo_pro: guideData?.codigo || '',
        guia_telefono: supportForm.guia_telefono || profileForm.telefono || '',
        guia_email: guideData?.email || '',
      };

      const created = await createGuideSupportRequest(payload);
      addToast(
        `¡Solicitud #${created.codigo_seguimiento} enviada! La mesa de operaciones ya está al tanto.`,
        'success'
      );
      setShowSupportForm(false);
      setSupportForm((prev) => ({
        ...prev,
        servicio_id: '',
        nombre_servicio: '',
        fecha_servicio: '',
        lugar_detalle: '',
        detalles: '',
        presupuesto_estimado: '',
      }));
      await refreshGuideSupportRequests(guideData?.original_id);
    } catch {
      addToast('Error al enviar la solicitud de apoyo.', 'error');
    } finally {
      setSubmittingSupport(false);
    }
  };

  const handleCancelSupportRequest = async (requestId) => {
    if (!window.confirm('¿Seguro que deseas cancelar esta solicitud de apoyo?')) return;
    try {
      await updateGuideSupportRequestStatus(requestId, 'cancelada');
      addToast('Solicitud cancelada.', 'info');
      await refreshGuideSupportRequests(guideData?.original_id);
    } catch {
      addToast('No se pudo cancelar la solicitud.', 'error');
    }
  };

  return (
    <div className="social-tab-pane">
      {/* HERO BANNER DE LA CENTRAL DE APOYO */}
      <div className="support-desk-hero">
        <span className="support-desk-badge">
          <ShieldCheck size={14} /> Red Operativa Guía a la Carta
        </span>
        <h2 className="support-desk-title">
          Central de Apoyo Logístico y Operativo para Guías
        </h2>
        <p className="support-desk-desc">
          ¿Tienes una experiencia o tour por ejecutar y necesitas refuerzos? Como plataforma te respaldamos:
          solicita transporte de turismo con conductor profesional, guías de apoyo o co-guías bilingües,
          compra anticipada de tickets CONAF, rental de equipamiento técnico, raciones de alimentación de marcha,
          reservas gastronómicas o terceriza tu tour vendido con colegas certificados si no puedes operarlo.
        </p>
        <div className="support-desk-actions">
          <button
            type="button"
            className="btn btn-primary"
            style={{
              background: '#ffffff',
              color: '#0A3B31',
              fontWeight: '800',
              border: 'none',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: '0 4px 14px rgba(0,0,0,0.15)',
            }}
            onClick={() => setShowSupportForm(!showSupportForm)}
          >
            <Plus size={18} />
            {showSupportForm ? 'Cerrar Formulario' : 'Nueva Solicitud de Apoyo'}
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('mensajes');
              setActiveChatChannel('ADMIN');
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '0.68rem 1.15rem',
              borderRadius: '999px',
              border: '1px solid rgba(255,255,255,0.35)',
              background: 'rgba(255,255,255,0.12)',
              color: '#ffffff',
              fontWeight: 700,
              fontSize: '0.86rem',
              cursor: 'pointer',
            }}
          >
            <MessageCircle size={15} /> Chat Interno con Operaciones
          </button>
        </div>
      </div>

      {/* FORMULARIO DESPLEGABLE */}
      {(showSupportForm || supportRequests.length === 0) && (
        <form onSubmit={handleSubmitSupportRequest} className="support-form-card">
          <div className="support-step-header">
            <div className="support-step-num">1</div>
            <div>
              <h3 className="support-step-title">¿Qué tipo de apoyo necesitas para tu experiencia?</h3>
              <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b' }}>
                Puedes seleccionar uno o varios requerimientos para la misma fecha o servicio.
              </p>
            </div>
          </div>

          <div className="support-types-grid">
            {TIPOS_APOYO_EXPERIENCIA.map((item) => {
              const isSelected = supportForm.tipos_apoyo.includes(item.id);
              return (
                <div
                  key={item.id}
                  className={`support-type-card ${isSelected ? 'selected' : ''}`}
                  onClick={() => handleToggleSupportType(item.id)}
                >
                  <div className="support-type-top">
                    <div className="support-type-icon">
                      {item.id === 'guias' && <Users size={17} />}
                      {item.id === 'transporte' && <Truck size={17} />}
                      {item.id === 'tickets' && <Ticket size={17} />}
                      {item.id === 'rental' && <Backpack size={17} />}
                      {item.id === 'alimentacion' && <Utensils size={17} />}
                      {item.id === 'restaurantes' && <Store size={17} />}
                      {item.id === 'tercerizar' && <RefreshCw size={17} />}
                      {item.id === 'otros' && <HelpCircle size={17} />}
                    </div>
                    <div className="support-type-check">
                      {isSelected && <Check size={12} strokeWidth={3} />}
                    </div>
                  </div>
                  <h4 className="support-type-title">{item.titulo}</h4>
                  <p className="support-type-desc">{item.descripcion}</p>
                </div>
              );
            })}
          </div>

          <div className="support-step-header" style={{ marginTop: '1.5rem' }}>
            <div className="support-step-num">2</div>
            <div>
              <h3 className="support-step-title">Datos del Tour o Servicio</h3>
              <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b' }}>
                Indica qué actividad vas a realizar y dónde.
              </p>
            </div>
          </div>

          <div className="social-grid-2" style={{ marginBottom: '1rem' }}>
            <div className="social-field-group">
              <label>¿Es una experiencia tuya ya publicada?</label>
              <select
                value={supportForm.servicio_origen}
                onChange={(e) => {
                  const val = e.target.value;
                  setSupportForm((prev) => ({
                    ...prev,
                    servicio_origen: val,
                    servicio_id: val === 'propio' && myServices[0] ? myServices[0].id : '',
                    nombre_servicio: val === 'propio' && myServices[0] ? myServices[0].titulo : '',
                  }));
                }}
              >
                <option value="propio">Sí, seleccionar de Mis Servicios</option>
                <option value="personalizado">No, es un tour privado / a medida</option>
              </select>
            </div>

            {supportForm.servicio_origen === 'propio' && myServices.length > 0 ? (
              <div className="social-field-group">
                <label>Selecciona tu Servicio *</label>
                <select
                  value={supportForm.servicio_id}
                  onChange={(e) => {
                    const s = myServices.find((item) => String(item.id) === e.target.value);
                    setSupportForm((prev) => ({
                      ...prev,
                      servicio_id: e.target.value,
                      nombre_servicio: s ? s.titulo : prev.nombre_servicio,
                      region: s?.region || prev.region,
                    }));
                  }}
                >
                  <option value="">-- Elige un servicio publicado --</option>
                  {myServices.map((serv) => (
                    <option key={serv.id} value={serv.id}>
                      {serv.titulo} ({serv.categoria})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="social-field-group">
                <label>Nombre del Tour o Experiencia *</label>
                <input
                  type="text"
                  placeholder="Ej: Trekking Glaciar El Morado Full Day o Tour Privado Viñas"
                  value={supportForm.nombre_servicio}
                  onChange={(e) =>
                    setSupportForm((prev) => ({ ...prev, nombre_servicio: e.target.value }))
                  }
                  required
                />
              </div>
            )}
          </div>

          <div className="social-grid-3" style={{ marginBottom: '1rem' }}>
            <div className="social-field-group">
              <label>Fecha de la Actividad *</label>
              <input
                type="date"
                value={supportForm.fecha_servicio}
                onChange={(e) =>
                  setSupportForm((prev) => ({ ...prev, fecha_servicio: e.target.value }))
                }
                required
              />
            </div>

            <div className="social-field-group">
              <label>Hora de Inicio / Citación</label>
              <input
                type="time"
                value={supportForm.hora_requerida}
                onChange={(e) =>
                  setSupportForm((prev) => ({ ...prev, hora_requerida: e.target.value }))
                }
              />
            </div>

            <div className="social-field-group">
              <label>Cantidad de Pasajeros (PAX) *</label>
              <input
                type="number"
                min="1"
                max="60"
                value={supportForm.cantidad_pax}
                onChange={(e) =>
                  setSupportForm((prev) => ({
                    ...prev,
                    cantidad_pax: Math.max(1, parseInt(e.target.value, 10) || 1),
                  }))
                }
                required
              />
            </div>
          </div>

          <div className="social-grid-2" style={{ marginBottom: '1rem' }}>
            <div className="social-field-group">
              <label>Región *</label>
              <select
                value={supportForm.region}
                onChange={(e) => setSupportForm((prev) => ({ ...prev, region: e.target.value }))}
              >
                {REGIONES_CHILE.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div className="social-field-group">
              <label>Punto de Encuentro / Lugar de Destino</label>
              <input
                type="text"
                placeholder="Ej: Salida Metro Baquedano hacia Monumento Natural El Morado"
                value={supportForm.lugar_detalle}
                onChange={(e) =>
                  setSupportForm((prev) => ({ ...prev, lugar_detalle: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="support-step-header" style={{ marginTop: '1.5rem' }}>
            <div className="support-step-num">3</div>
            <div>
              <h3 className="support-step-title">Nivel de Urgencia y Requerimiento Específico</h3>
              <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b' }}>
                Cuéntanos los detalles para coordinar la mejor alternativa técnica o cotización.
              </p>
            </div>
          </div>

          <div style={{ marginBottom: '1rem' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: '700', color: '#1e293b' }}>
              Nivel de Urgencia:
            </label>
            <div className="support-urgency-grid">
              <div
                className={`support-urgency-card ${supportForm.nivel_urgencia === 'normal' ? 'active' : ''}`}
                onClick={() => setSupportForm((prev) => ({ ...prev, nivel_urgencia: 'normal' }))}
              >
                <span className="support-urgency-dot normal" />
                <div>
                  <strong style={{ fontSize: '0.84rem' }}>Planificación</strong>
                  <p style={{ margin: 0, fontSize: '0.72rem', color: '#64748b' }}>Más de 5 días</p>
                </div>
              </div>

              <div
                className={`support-urgency-card ${supportForm.nivel_urgencia === 'moderada' ? 'active' : ''}`}
                onClick={() => setSupportForm((prev) => ({ ...prev, nivel_urgencia: 'moderada' }))}
              >
                <span className="support-urgency-dot moderada" />
                <div>
                  <strong style={{ fontSize: '0.84rem' }}>Moderada</strong>
                  <p style={{ margin: 0, fontSize: '0.72rem', color: '#64748b' }}>3 a 5 días</p>
                </div>
              </div>

              <div
                className={`support-urgency-card ${supportForm.nivel_urgencia === 'urgente' ? 'active' : ''}`}
                onClick={() => setSupportForm((prev) => ({ ...prev, nivel_urgencia: 'urgente' }))}
              >
                <span className="support-urgency-dot urgente" />
                <div>
                  <strong style={{ fontSize: '0.84rem' }}>Urgente</strong>
                  <p style={{ margin: 0, fontSize: '0.72rem', color: '#64748b' }}>Menos de 48 hrs</p>
                </div>
              </div>

              <div
                className={`support-urgency-card ${supportForm.nivel_urgencia === 'sos' ? 'active' : ''}`}
                onClick={() => setSupportForm((prev) => ({ ...prev, nivel_urgencia: 'sos' }))}
              >
                <span className="support-urgency-dot sos" />
                <div>
                  <strong style={{ fontSize: '0.84rem', color: '#dc2626' }}>SOS Operativo</strong>
                  <p style={{ margin: 0, fontSize: '0.72rem', color: '#64748b' }}>Menos de 24 hrs</p>
                </div>
              </div>
            </div>
          </div>

          <div className="social-field-group" style={{ marginBottom: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
              <label style={{ margin: 0 }}>Detalles del Requerimiento *</label>
              <button
                type="button"
                onClick={handleApplySupportTemplate}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '4px 10px',
                  borderRadius: '8px',
                  border: '1px solid #0E5B4C',
                  background: '#ecfdf5',
                  color: '#0A3B31',
                  fontWeight: 700,
                  fontSize: '0.78rem',
                  cursor: 'pointer',
                }}
              >
                <Sparkles size={13} /> Insertar plantilla según apoyo elegido
              </button>
            </div>
            <textarea
              rows={4}
              placeholder="Usa el botón de plantilla arriba o describe qué requieres con exactitud (origen, destino, cantidades, horarios o indicaciones)."
              value={supportForm.detalles}
              onChange={(e) => setSupportForm((prev) => ({ ...prev, detalles: e.target.value }))}
              required
            />
          </div>

          <div className="social-grid-2" style={{ marginBottom: '1.25rem' }}>
            <div className="social-field-group">
              <label>Presupuesto Máximo o Estimado (CLP) (Opcional)</label>
              <input
                type="number"
                placeholder="Ej: 120000"
                value={supportForm.presupuesto_estimado}
                onChange={(e) =>
                  setSupportForm((prev) => ({ ...prev, presupuesto_estimado: e.target.value }))
                }
              />
              <span style={{ fontSize: '0.74rem', color: '#64748b' }}>
                Déjalo vacío si prefieres recibir la cotización de los proveedores de la red.
              </span>
            </div>

            <div className="social-field-group">
              <label>WhatsApp / Teléfono de Contacto para Coordinar *</label>
              <input
                type="tel"
                placeholder="+56 9 1234 5678"
                value={supportForm.guia_telefono || profileForm.telefono || ''}
                onChange={(e) =>
                  setSupportForm((prev) => ({ ...prev, guia_telefono: e.target.value }))
                }
                required
              />
            </div>
          </div>

          {/* RESUMEN ANTES DE ENVIAR */}
          <div
            style={{
              padding: '10px 14px',
              borderRadius: '10px',
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              marginBottom: '1rem',
              display: 'flex',
              flexWrap: 'wrap',
              gap: '12px',
              alignItems: 'center',
              fontSize: '0.8rem',
              color: '#334155',
            }}
          >
            <span>
              <strong>Apoyos:</strong>{' '}
              {supportForm.tipos_apoyo
                .map((id) => TIPOS_APOYO_EXPERIENCIA.find((t) => t.id === id)?.titulo || id)
                .join(', ')}
            </span>
            {supportForm.fecha_servicio && (
              <span>
                <strong>Fecha:</strong> {supportForm.fecha_servicio} ({supportForm.hora_requerida || '08:00'})
              </span>
            )}
            <span>
              <strong>Pax:</strong> {supportForm.cantidad_pax || 1}
            </span>
            <span>
              <strong>Prioridad:</strong> {supportForm.nivel_urgencia?.toUpperCase()}
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            {supportRequests.length > 0 && (
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setShowSupportForm(false)}
              >
                Cancelar
              </button>
            )}
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submittingSupport}
              style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
            >
              <Send size={16} />
              {submittingSupport ? 'Enviando a Mesa Operativa...' : 'Enviar Solicitud a Guía a la Carta'}
            </button>
          </div>
        </form>
      )}

      {/* BARRA DE FILTRO Y CONTEO */}
      <div className="support-toggle-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '800', color: '#0f172a' }}>
            Mis Solicitudes de Apoyo ({supportRequests.length})
          </h3>
          {loadingSupportRequests && (
            <span style={{ fontSize: '0.78rem', color: '#64748b' }}>Actualizando...</span>
          )}
        </div>

        <div className="support-toggle-pills">
          <button
            type="button"
            className={`support-pill-btn ${supportFilter === 'todas' ? 'active' : ''}`}
            onClick={() => setSupportFilter('todas')}
          >
            Todas ({supportRequests.length})
          </button>
          <button
            type="button"
            className={`support-pill-btn ${supportFilter === 'pendientes' ? 'active' : ''}`}
            onClick={() => setSupportFilter('pendientes')}
          >
            En Gestión ({supportRequests.filter((r) => r.estado === 'recibida' || r.estado === 'en_gestion').length})
          </button>
          <button
            type="button"
            className={`support-pill-btn ${supportFilter === 'confirmadas' ? 'active' : ''}`}
            onClick={() => setSupportFilter('confirmadas')}
          >
            Confirmadas ({supportRequests.filter((r) => r.estado === 'confirmada').length})
          </button>
        </div>
      </div>

      {/* LISTA DE SOLICITUDES ENVIADAS */}
      {supportRequests.length === 0 ? (
        <div
          style={{
            padding: '2.5rem 1.5rem',
            textAlign: 'center',
            background: '#f8fafc',
            borderRadius: '16px',
            border: '1.5px dashed #cbd5e1',
          }}
        >
          <LifeBuoy size={42} color="#0E5B4C" style={{ marginBottom: '10px', opacity: 0.8 }} />
          <h4 style={{ margin: '0 0 6px', color: '#0f172a', fontWeight: '800' }}>
            Aún no tienes solicitudes de apoyo enviadas
          </h4>
          <p style={{ margin: '0 auto 1.25rem', color: '#64748b', fontSize: '0.84rem', maxWidth: '520px' }}>
            Cuando necesites van, co-guías, tickets, arriendo de bastones o tercerizar un tour vendido,
            completa el formulario de arriba y nuestro equipo te gestionará la solución.
          </p>
        </div>
      ) : (
        <div className="support-requests-list">
          {supportRequests
            .filter((req) => {
              if (supportFilter === 'pendientes')
                return req.estado === 'recibida' || req.estado === 'en_gestion';
              if (supportFilter === 'confirmadas') return req.estado === 'confirmada';
              return true;
            })
            .map((req) => (
              <div key={req.id} className="support-request-card">
                <div className="support-request-header">
                  <div className="support-request-title-area">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className="support-request-code">{req.codigo_seguimiento}</span>
                      <span style={{ fontSize: '0.74rem', color: '#64748b' }}>
                        Enviada el {new Date(req.created_at).toLocaleDateString('es-CL')}
                      </span>
                    </div>
                    <h4 className="support-request-title">{req.nombre_servicio}</h4>
                  </div>

                  <div className="support-request-badges">
                    <span className={`support-status-chip ${req.estado}`}>
                      {req.estado === 'recibida' && '🟡 Recibida - En Evaluación'}
                      {req.estado === 'en_gestion' && '🔵 En Gestión con Proveedor'}
                      {req.estado === 'confirmada' && '🟢 Confirmada & Coordinada'}
                      {req.estado === 'cancelada' && '⚪ Cancelada'}
                    </span>

                    {req.nivel_urgencia === 'sos' && (
                      <span className="support-status-chip" style={{ background: '#fee2e2', color: '#dc2626' }}>
                        🚨 SOS Operativo
                      </span>
                    )}
                    {req.nivel_urgencia === 'urgente' && (
                      <span className="support-status-chip" style={{ background: '#ffedd5', color: '#c2410c' }}>
                        ⚡ Urgente 48h
                      </span>
                    )}
                  </div>
                </div>

                {/* PILLS DE TIPOS DE APOYO SOLICITADOS */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
                  {(req.tipos_apoyo || []).map((tId) => {
                    const def = TIPOS_APOYO_EXPERIENCIA.find((item) => item.id === tId);
                    return (
                      <span
                        key={tId}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          background: '#ecfdf5',
                          color: '#065f46',
                          border: '1px solid #a7f3d0',
                          padding: '3px 10px',
                          borderRadius: '999px',
                          fontSize: '0.76rem',
                          fontWeight: '700',
                        }}
                      >
                        {tId === 'guias' && <Users size={12} />}
                        {tId === 'transporte' && <Truck size={12} />}
                        {tId === 'tickets' && <Ticket size={12} />}
                        {tId === 'rental' && <Backpack size={12} />}
                        {tId === 'alimentacion' && <Utensils size={12} />}
                        {tId === 'restaurantes' && <Store size={12} />}
                        {tId === 'tercerizar' && <RefreshCw size={12} />}
                        {tId === 'otros' && <HelpCircle size={12} />}
                        {def?.badge || tId}
                      </span>
                    );
                  })}
                </div>

                {/* GRILLA DE DETALLES */}
                <div className="support-request-details-grid">
                  <div>
                    <strong>Fecha Operación</strong>
                    <span>📅 {req.fecha_servicio} ({req.hora_requerida || '08:30'} hrs)</span>
                  </div>
                  <div>
                    <strong>Pasajeros (PAX)</strong>
                    <span>👥 {req.cantidad_pax} personas</span>
                  </div>
                  <div>
                    <strong>Región / Punto</strong>
                    <span>📍 {req.region} {req.lugar_detalle ? `• ${req.lugar_detalle}` : ''}</span>
                  </div>
                  <div>
                    <strong>Presupuesto Ref.</strong>
                    <span>{req.presupuesto_estimado ? formatCLP(req.presupuesto_estimado) : 'A cotizar'}</span>
                  </div>
                </div>

                {/* DESCRIPCIÓN DEL REQUERIMIENTO */}
                <p style={{ margin: '0 0 10px 0', fontSize: '0.84rem', color: '#334155', lineHeight: 1.45 }}>
                  <strong>Requerimiento:</strong> {req.detalles}
                </p>

                {/* RESPUESTA O ESTADO DE LA MESA OPERATIVA */}
                {req.respuesta_operaciones && (
                  <div className="support-ops-reply-box">
                    <strong>
                      <ShieldCheck size={14} /> Respuesta Mesa Operativa Guía a la Carta:
                    </strong>
                    <span>{req.respuesta_operaciones}</span>
                  </div>
                )}

                {/* ACCIONES */}
                <div className="support-request-actions">
                  {req.estado !== 'cancelada' && (
                    <button
                      type="button"
                      className="btn btn-outline"
                      style={{ fontSize: '0.78rem', padding: '6px 12px' }}
                      onClick={() => handleCancelSupportRequest(req.id)}
                    >
                      Cancelar Solicitud
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ fontSize: '0.78rem', padding: '6px 14px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    onClick={() => {
                      setActiveTab('mensajes');
                      setActiveChatChannel('ADMIN');
                      setMobileChatOpen(true);
                    }}
                  >
                    <MessageCircle size={14} /> Consultar por Chat Interno ({req.codigo_seguimiento})
                  </button>
                </div>
              </div>
            ))}
        </div>
      )}

      {/* PILARES DE CONFIANZA Y GARANTÍA INSTITUCIONAL */}
      <div className="support-trust-grid">
        <div className="support-trust-card">
          <div className="support-trust-icon">
            <Truck size={20} />
          </div>
          <div>
            <strong>Flotas y Proveedores con Tarifa B2B</strong>
            <p>
              Accede a convenios de transporte con conductor profesional, arriendos de equipo y tickets
              con mejores precios para optimizar tus márgenes de guiado.
            </p>
          </div>
        </div>

        <div className="support-trust-card">
          <div className="support-trust-icon">
            <Users size={20} />
          </div>
          <div>
            <strong>Red de Guías Verificados SERNATUR</strong>
            <p>
              Si necesitas co-guías por cupo o tercerizar un tour por imprevisto, la red asigna
              guías certificados protegiendo tu reputación y la satisfacción de tus clientes.
            </p>
          </div>
        </div>

        <div className="support-trust-card">
          <div className="support-trust-icon">
            <ShieldCheck size={20} />
          </div>
          <div>
            <strong>Respaldo Operativo & Rescate SOS</strong>
            <p>
              No estás solo en ruta: soporte logístico de contingencia ante problemas climáticos,
              fallas mecánicas o emergencias médicas durante la actividad.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GuiaApoyoSection;
