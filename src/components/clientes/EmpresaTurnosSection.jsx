import React from 'react';
import { getSuggestedTariffByLevel } from '../../services/operationsService';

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
  'Magallanes y Antártica Chilena',
];

const EmpresaTurnosSection = ({
  activeTab,
  openShifts,
  shiftForm,
  setShiftForm,
  todayStr,
  regionesChile = DEFAULT_REGIONES_CHILE,
  submittingShift,
  handlePublishOpenShift,
  handleViewApplicantProfile,
  handleAssignApplicant,
}) => {
  const isSosTab = activeTab === 'turnos-sos';
  const filteredShifts = openShifts.filter((s) => (isSosTab ? Boolean(s.es_sos) : !s.es_sos));

  return (
    <section className="portal-full-width-section" style={{ padding: '2rem' }}>
      <div className="b2b-sos-layout">
        <div className="b2b-sos-form-card">
          <span
            className="b2b-method-badge"
            style={
              isSosTab
                ? { background: '#fef2f2', color: '#dc2626' }
                : { background: '#ecfdf5', color: '#0E5B4C' }
            }
          >
            {isSosTab ? '🚨 Respuesta Rápida Red Guía a la Carta' : '📋 Solicitud Planificada'}
          </span>
          <h3>{isSosTab ? 'Publicar Alerta Guía S.O.S' : 'Publicar Solicitud de Guía'}</h3>
          <p>
            {isSosTab
              ? '¿Necesitas un guía de último minuto o reemplazo urgente (<12h)? Publica tu alerta S.O.S para que los guías disponibles postulen en 1 clic.'
              : 'Publica una solicitud de guía programada para tus próximos circuitos o grupos y recibe postulaciones de guías verificados.'}
          </p>

          <form onSubmit={handlePublishOpenShift} className="b2b-compact-form">
            <div className="form-group-portal">
              <label>Título del Servicio / Requerimiento *</label>
              <input
                type="text"
                required
                placeholder="Ej: Guía Bilingüe Inglés para City Tour & Viña Santa Rita"
                value={shiftForm.titulo_servicio}
                onChange={(e) =>
                  setShiftForm({ ...shiftForm, titulo_servicio: e.target.value })
                }
              />
            </div>

            <div className="b2b-form-2col">
              <div className="form-group-portal">
                <label>Fecha Operación *</label>
                <input
                  type="date"
                  required
                  min={todayStr}
                  value={shiftForm.fecha_servicio}
                  onChange={(e) =>
                    setShiftForm({ ...shiftForm, fecha_servicio: e.target.value })
                  }
                />
              </div>
              <div className="form-group-portal">
                <label>Hora Citación *</label>
                <input
                  type="time"
                  required
                  value={shiftForm.hora_citacion}
                  onChange={(e) =>
                    setShiftForm({ ...shiftForm, hora_citacion: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="b2b-form-2col">
              <div className="form-group-portal">
                <label>Idioma Requerido</label>
                <select
                  value={shiftForm.idioma_requerido}
                  onChange={(e) =>
                    setShiftForm({ ...shiftForm, idioma_requerido: e.target.value })
                  }
                >
                  <option value="Español">Español</option>
                  <option value="Inglés">Inglés</option>
                  <option value="Portugués">Portugués</option>
                  <option value="Francés">Francés</option>
                  <option value="Alemán">Alemán</option>
                </select>
              </div>
              <div className="form-group-portal">
                <label>Nivel Sugerido</label>
                <select
                  value={shiftForm.nivel_requerido}
                  onChange={(e) => {
                    const niv = e.target.value;
                    setShiftForm({
                      ...shiftForm,
                      nivel_requerido: niv,
                      tarifa_ofrecida: getSuggestedTariffByLevel(niv),
                    });
                  }}
                >
                  <option value="Junior">Junior</option>
                  <option value="Full">Full</option>
                  <option value="Senior">Senior</option>
                </select>
              </div>
            </div>

            <div className="b2b-form-2col">
              <div className="form-group-portal">
                <label>Región de Operación *</label>
                <select
                  value={shiftForm.region}
                  onChange={(e) =>
                    setShiftForm({ ...shiftForm, region: e.target.value })
                  }
                >
                  {regionesChile.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group-portal">
                <label>Cantidad de Pasajeros (Pax) *</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={shiftForm.cantidad_pax}
                  onChange={(e) =>
                    setShiftForm({ ...shiftForm, cantidad_pax: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="b2b-form-2col">
              <div className="form-group-portal">
                <label>Punto de Encuentro *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Hotel Sheraton Providencia"
                  value={shiftForm.punto_encuentro}
                  onChange={(e) =>
                    setShiftForm({ ...shiftForm, punto_encuentro: e.target.value })
                  }
                />
              </div>
              <div className="form-group-portal">
                <label>Tarifa Ofrecida (CLP)</label>
                <input
                  type="number"
                  required
                  value={shiftForm.tarifa_ofrecida}
                  onChange={(e) =>
                    setShiftForm({ ...shiftForm, tarifa_ofrecida: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="form-group-portal">
              <label>Detalles Operativos</label>
              <input
                type="text"
                placeholder="Pasajeros, transporte, requerimientos especiales..."
                value={shiftForm.descripcion_operativa}
                onChange={(e) =>
                  setShiftForm({ ...shiftForm, descripcion_operativa: e.target.value })
                }
              />
            </div>

            {isSosTab && (
              <div
                style={{
                  marginBottom: '1rem',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#b91c1c',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                }}
              >
                🚨 Prioridad Guía S.O.S activa (Reemplazo o salida urgente &lt;12h)
              </div>
            )}

            <button
              type="submit"
              className="btn-portal-submit"
              disabled={submittingShift}
            >
              {submittingShift
                ? 'Publicando...'
                : isSosTab
                  ? 'Publicar Alerta Guía S.O.S →'
                  : 'Publicar Solicitud de Guía →'}
            </button>
          </form>
        </div>

        <div className="b2b-sos-list-card">
          <h4>
            {isSosTab
              ? `Mis Solicitudes Guía S.O.S (${filteredShifts.length})`
              : `Mis Solicitudes de Guía (${filteredShifts.length})`}
          </h4>
          {filteredShifts.length === 0 ? (
            <div className="portal-empty-state" style={{ padding: '3rem 1rem' }}>
              <p>
                {isSosTab
                  ? 'No tienes solicitudes Guía S.O.S publicadas actualmente.'
                  : 'No tienes solicitudes de guía publicadas actualmente.'}
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {filteredShifts.map((shift) => (
                <div
                  key={shift.id}
                  className={`b2b-shift-item ${shift.es_sos ? 'sos' : ''}`}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '8px',
                      marginBottom: '6px',
                    }}
                  >
                    <span
                      className={`level-tag ${shift.es_sos ? 'senior' : 'full'}`}
                      style={
                        shift.es_sos
                          ? { background: '#fee2e2', color: '#b91c1c' }
                          : undefined
                      }
                    >
                      {shift.es_sos ? '🚨 ALERTA GUÍA SOS' : '📋 TURNO ABIERTO'}
                    </span>
                    <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#0E5B4C' }}>
                      ${Number(shift.tarifa_ofrecida || 78000).toLocaleString('es-CL')} CLP
                    </span>
                  </div>

                  <h5 style={{ margin: '0 0 6px', fontSize: '1rem', color: '#0A3B31' }}>
                    {shift.titulo_servicio}
                  </h5>
                  <p style={{ margin: '0 0 8px', fontSize: '0.84rem', color: '#475569' }}>
                    📅 {shift.fecha_servicio} · ⏰ {shift.hora_citacion} hrs · 📍{' '}
                    {shift.punto_encuentro} · 🌐 {shift.idioma_requerido} (
                    {shift.nivel_requerido})
                  </p>

                  {shift.estado === 'asignado' ? (
                    <div className="badge-confirmed">
                      ✅ Asignado a {shift.guia_asignado_nombre} (Agregado a Mis Reservas)
                    </div>
                  ) : Array.isArray(shift.postulantes) && shift.postulantes.length > 0 ? (
                    <div className="b2b-applicants-box">
                      <strong>
                        🙋‍♂️ Guías Disponibles Postulados ({shift.postulantes.length}):
                      </strong>
                      {shift.postulantes.map((app, idx) => (
                        <div key={idx} className="b2b-applicant-row">
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <strong>{app.guia_nombre}</strong>
                              <span className="guide-code">{app.guia_codigo}</span>
                              {app.guia_nivel && (
                                <span style={{ fontSize: '0.72rem', background: '#e0f2fe', color: '#0369a1', padding: '1px 6px', borderRadius: '4px', fontWeight: 700 }}>
                                  {String(app.guia_nivel).toUpperCase()}
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: '0.78rem', color: '#475569', marginTop: '3px' }}>
                              {app.comentario}
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <button
                              type="button"
                              className="b2b-action-chip"
                              style={{
                                background: '#f1f5f9',
                                color: '#334155',
                                borderColor: '#cbd5e1',
                                fontSize: '0.75rem',
                              }}
                              onClick={() => handleViewApplicantProfile(app)}
                            >
                              👁 Ver Perfil
                            </button>
                            <button
                              type="button"
                              className="b2b-action-chip"
                              style={{
                                background: '#0E5B4C',
                                color: '#fff',
                                borderColor: '#0E5B4C',
                                fontWeight: 700,
                              }}
                              onClick={() => handleAssignApplicant(shift.id, app)}
                            >
                              ✓ Aceptar / Asignar Guía
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                      ⏳ Esperando postulaciones de guías en su panel de disponibilidad...
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default EmpresaTurnosSection;
