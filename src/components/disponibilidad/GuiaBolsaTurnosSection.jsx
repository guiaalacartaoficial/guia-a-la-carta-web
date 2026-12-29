import React, { useState } from 'react';
import {
  AlertCircle,
  FileText,
  RefreshCw,
  Filter,
  Briefcase,
  Building2,
} from 'lucide-react';
import { applyToOpenShift } from '../../services/operationsService';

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

const GuiaBolsaTurnosSection = ({
  activeTab = 'bolsa-b2b',
  setActiveTab = () => {},
  guideData,
  openShiftsBoard = [],
  refreshGuideOperations = () => {},
  ensureDocsNotExpired = () => true,
  addToast = () => {},
  REGIONES_CHILE = DEFAULT_REGIONES_CHILE,
}) => {
  const [b2bFilterRegion, setB2bFilterRegion] = useState('todas');
  const [b2bFilterStatus, setB2bFilterStatus] = useState('todos'); // 'todos' | 'abiertos' | 'mis_postulaciones' | 'mis_asignados'
  const [b2bApplyModalShift, setB2bApplyModalShift] = useState(null);
  const [b2bApplyNote, setB2bApplyNote] = useState('');
  const [b2bSubmittingApply, setB2bSubmittingApply] = useState(false);

  const handleOpenB2bApplyModal = (shift) => {
    if (!ensureDocsNotExpired()) return;
    setB2bApplyModalShift(shift);
    setB2bApplyNote('¡Hola! Cuento con total disponibilidad, credenciales al día y excelente experiencia en esta ruta.');
  };

  const handleConfirmB2bApply = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!ensureDocsNotExpired()) return;
    if (!guideData || !b2bApplyModalShift) return;
    setB2bSubmittingApply(true);
    try {
      await applyToOpenShift(b2bApplyModalShift.id, {
        guia_id: guideData.original_id,
        guia_nombre:
          guideData.nombre_mostrar ||
          `${guideData.nombres || ''} ${guideData.apellidos || ''}`.trim() ||
          'Guía Verificado',
        guia_codigo: guideData.codigo || 'PRO',
        guia_nivel: guideData.tipo === 'estudiante' ? 'junior' : guideData.nivel || 'senior',
        guia_idiomas: Array.isArray(guideData.idiomas) ? guideData.idiomas : ['Español'],
        guia_email: guideData.email || '',
        guia_telefono: guideData.telefono || '',
        comentario: b2bApplyNote.trim() || '¡Estoy disponible con equipo técnico y documentación al día!',
      });
      await refreshGuideOperations();
      addToast('🚀 ¡Postulación enviada exitosamente! Estado: Postulado - En evaluación.', 'success');
      setB2bApplyModalShift(null);
    } catch (err) {
      console.error('Error al postular a turno B2B:', err);
      addToast('Hubo un error al enviar tu postulación.', 'error');
    } finally {
      setB2bSubmittingApply(false);
    }
  };

  return (
    <div className="social-tab-pane">
      <div className="social-form-section">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
          <div>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0, color: '#0A3B31' }}>
              {activeTab === 'bolsa-sos' ? (
                <>
                  <AlertCircle size={22} color="#0E5B4C" /> Solicitudes Guía S.O.S (&lt;12h)
                </>
              ) : (
                <>
                  <FileText size={22} color="#0E5B4C" /> Solicitudes de Guía de Empresas
                </>
              )}
            </h3>
            <p className="social-section-subtitle" style={{ margin: '6px 0 0' }}>
              {activeTab === 'bolsa-sos'
                ? 'Requerimientos urgentes o reemplazos de último minuto publicados por agencias B2B. Postula en 1 clic.'
                : 'Solicitudes planificadas de guía publicadas por agencias y operadores turísticos. Revisa tarifa en CLP y postula con 1 clic.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => refreshGuideOperations()}
            className="btn btn-outline"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 12px', fontSize: '0.85rem' }}
          >
            <RefreshCw size={14} /> Actualizar Bolsa
          </button>
        </div>

        {/* BARRA DE FILTROS */}
        <div
          style={{
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '12px',
            padding: '1rem',
            marginBottom: '1.5rem',
            display: 'flex',
            flexWrap: 'wrap',
            gap: '1rem',
            alignItems: 'center',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#475569', fontWeight: 600, fontSize: '0.88rem' }}>
            <Filter size={16} /> Filtros:
          </div>

          {/* Filtro por Región */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <label style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: 600 }}>Región:</label>
            <select
              value={b2bFilterRegion}
              onChange={(e) => setB2bFilterRegion(e.target.value)}
              style={{
                padding: '6px 10px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                fontSize: '0.85rem',
                background: '#fff',
              }}
            >
              <option value="todas">Todas las regiones</option>
              {REGIONES_CHILE.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          {/* Filtro Estado / Mis Postulaciones */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <label style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: 600 }}>Estado:</label>
            <select
              value={b2bFilterStatus}
              onChange={(e) => setB2bFilterStatus(e.target.value)}
              style={{
                padding: '6px 10px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                fontSize: '0.85rem',
                background: '#fff',
              }}
            >
              <option value="todos">Todos los estados</option>
              <option value="abiertos">🟢 Abiertos para postular</option>
              <option value="mis_postulaciones">🟡 Mis postulaciones (En evaluación)</option>
              <option value="mis_asignados">✅ Asignados a mí</option>
            </select>
          </div>
        </div>

        {/* LISTA DE SERVICIOS B2B */}
        {(() => {
          const myGuideId = String(guideData?.original_id || '');
          const filtered = openShiftsBoard.filter((shift) => {
            if (b2bFilterRegion !== 'todas') {
              if (shift.region !== b2bFilterRegion) return false;
            }
            if (activeTab === 'bolsa-sos' && !shift.es_sos) return false;
            if (activeTab === 'bolsa-b2b' && shift.es_sos) return false;

            const alreadyApplied =
              Array.isArray(shift.postulantes) &&
              shift.postulantes.some((p) => String(p.guia_id) === myGuideId);
            const isAssignedToMe = String(shift.guia_asignado_id) === myGuideId;

            if (b2bFilterStatus === 'abiertos') {
              return shift.estado === 'abierto' && !alreadyApplied;
            }
            if (b2bFilterStatus === 'mis_postulaciones') {
              return alreadyApplied && !isAssignedToMe;
            }
            if (b2bFilterStatus === 'mis_asignados') {
              return isAssignedToMe;
            }
            return true;
          });

          if (filtered.length === 0) {
            return (
              <div
                style={{
                  textAlign: 'center',
                  padding: '3rem 1rem',
                  background: '#f8fafc',
                  borderRadius: '12px',
                  border: '1px dashed #cbd5e1',
                }}
              >
                <Briefcase size={36} color="#94a3b8" style={{ margin: '0 auto 12px' }} />
                <h4 style={{ margin: '0 0 6px', color: '#475569' }}>No se encontraron servicios B2B</h4>
                <p style={{ margin: 0, fontSize: '0.88rem', color: '#64748b' }}>
                  Prueba ajustando los filtros de región o tipo de servicio.
                </p>
              </div>
            );
          }

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {filtered.map((shift) => {
                const alreadyApplied =
                  Array.isArray(shift.postulantes) &&
                  shift.postulantes.some((p) => String(p.guia_id) === myGuideId);
                const isAssignedToMe = String(shift.guia_asignado_id) === myGuideId;
                const isAssignedOther = shift.estado === 'asignado' && !isAssignedToMe;

                return (
                  <div
                    key={shift.id}
                    style={{
                      border: isAssignedToMe
                        ? '2px solid #0E5B4C'
                        : shift.es_sos
                          ? '2px solid #9FC05A'
                          : '1px solid #e2e8f0',
                      background: isAssignedToMe
                        ? '#f0fdf4'
                        : shift.es_sos
                          ? '#f9fcf5'
                          : '#ffffff',
                      borderRadius: '14px',
                      padding: '1.25rem',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
                      transition: 'all 0.2s ease',
                    }}
                  >
                    {/* Header del item */}
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '8px',
                        marginBottom: '8px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '4px 11px',
                            borderRadius: '999px',
                            fontSize: '0.75rem',
                            fontWeight: 800,
                            letterSpacing: '0.2px',
                            background: shift.es_sos ? '#0A3B31' : '#ecfdf5',
                            color: shift.es_sos ? '#9FC05A' : '#0E5B4C',
                            border: shift.es_sos ? '1px solid #9FC05A' : '1px solid #ccebe0',
                          }}
                        >
                          {shift.es_sos ? '🚨 Solicitud Guía S.O.S' : '📋 Solicitud de Guía'}
                        </span>

                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '3px 10px',
                            borderRadius: '999px',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            background: '#f1f5f9',
                            color: '#334155',
                          }}
                        >
                          <Building2 size={13} /> {shift.empresa_nombre || 'Empresa B2B'}
                        </span>

                        {shift.region && (
                          <span
                            style={{
                              fontSize: '0.75rem',
                              fontWeight: 600,
                              color: '#64748b',
                              background: '#f8fafc',
                              padding: '2px 8px',
                              borderRadius: '6px',
                              border: '1px solid #e2e8f0',
                            }}
                          >
                            📍 {shift.region}
                          </span>
                        )}
                      </div>

                      {/* Estado / Badge */}
                      <div>
                        {isAssignedToMe ? (
                          <span
                            style={{
                              background: '#16a34a',
                              color: '#fff',
                              padding: '4px 12px',
                              borderRadius: '999px',
                              fontSize: '0.8rem',
                              fontWeight: 800,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                            }}
                          >
                            ✓ Asignado a ti (Confirmado)
                          </span>
                        ) : isAssignedOther ? (
                          <span
                            style={{
                              background: '#94a3b8',
                              color: '#fff',
                              padding: '4px 12px',
                              borderRadius: '999px',
                              fontSize: '0.8rem',
                              fontWeight: 700,
                            }}
                          >
                            Asignado a otro guía
                          </span>
                        ) : alreadyApplied ? (
                          <span
                            style={{
                              background: '#fef3c7',
                              color: '#b45309',
                              border: '1px solid #fde68a',
                              padding: '4px 12px',
                              borderRadius: '999px',
                              fontSize: '0.8rem',
                              fontWeight: 800,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                            }}
                          >
                            ⏳ Postulado - En evaluación
                          </span>
                        ) : (
                          <span
                            style={{
                              background: '#dcfce7',
                              color: '#15803d',
                              padding: '4px 12px',
                              borderRadius: '999px',
                              fontSize: '0.8rem',
                              fontWeight: 800,
                            }}
                          >
                            🟢 Vacante Abierta
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Título de la solicitud */}
                    <h4 style={{ margin: '0 0 8px', fontSize: '1.15rem', color: '#0A3B31', fontWeight: 800 }}>
                      {shift.titulo_servicio}
                    </h4>

                    {/* Fila de Detalles Operativos */}
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                        gap: '0.75rem',
                        background: '#f8fafc',
                        border: '1px solid #f1f5f9',
                        borderRadius: '10px',
                        padding: '0.85rem',
                        marginBottom: '0.85rem',
                        fontSize: '0.85rem',
                        color: '#334155',
                      }}
                    >
                      <div>
                        <strong style={{ color: '#64748b', display: 'block', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                          Fecha & Citación
                        </strong>
                        📅 {shift.fecha_servicio} · ⏰ {shift.hora_citacion} hrs
                      </div>

                      <div>
                        <strong style={{ color: '#64748b', display: 'block', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                          Punto de Encuentro
                        </strong>
                        📍 {shift.punto_encuentro}
                      </div>

                      <div>
                        <strong style={{ color: '#64748b', display: 'block', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                          Idioma & Nivel Guía
                        </strong>
                        🌐 {shift.idioma_requerido || 'Español'} · Nivel {shift.nivel_requerido || 'Full'}
                      </div>

                      <div>
                        <strong style={{ color: '#64748b', display: 'block', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                          Pasajeros (Pax)
                        </strong>
                        👥 {shift.cantidad_pax || 1} personas
                      </div>

                      <div>
                        <strong style={{ color: '#64748b', display: 'block', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                          Tarifa Ofrecida (CLP)
                        </strong>
                        <span style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0E5B4C' }}>
                          ${Number(shift.tarifa_ofrecida || 78000).toLocaleString('es-CL')} CLP
                        </span>
                      </div>
                    </div>

                    {/* Instrucciones / Descripción Operativa */}
                    {shift.descripcion_operativa && (
                      <div
                        style={{
                          fontSize: '0.85rem',
                          color: '#475569',
                          background: '#ffffff',
                          borderLeft: '3px solid #0E5B4C',
                          padding: '8px 12px',
                          borderRadius: '0 8px 8px 0',
                          marginBottom: '1rem',
                        }}
                      >
                        <strong>Instrucciones de la Empresa:</strong> {shift.descripcion_operativa}
                      </div>
                    )}

                    {/* Botón de Acción / Postulación */}
                    <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '10px' }}>
                      {isAssignedToMe ? (
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => setActiveTab('operaciones')}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                        >
                          <FileText size={16} /> Ver en Mis Operaciones & Check-in
                        </button>
                      ) : alreadyApplied ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontSize: '0.84rem', color: '#64748b', fontStyle: 'italic' }}>
                            Postulaste a este requerimiento. Esperando decisión de la empresa.
                          </span>
                          <button
                            type="button"
                            className="btn btn-outline"
                            style={{ fontSize: '0.8rem', padding: '4px 10px' }}
                            onClick={() => handleOpenB2bApplyModal(shift)}
                          >
                            ✏️ Editar Nota
                          </button>
                        </div>
                      ) : isAssignedOther ? (
                        <span style={{ fontSize: '0.84rem', color: '#94a3b8' }}>
                          Convocatoria cerrada (Guía asignado)
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => handleOpenB2bApplyModal(shift)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            fontWeight: 700,
                            padding: '9px 18px',
                          }}
                        >
                          🙋‍♂️ Postularme a este Servicio
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })()}
      </div>

      {/* MODAL DE POSTULACIÓN A SERVICIO B2B */}
      {b2bApplyModalShift && (
        <div
          className="portal-modal-overlay"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.55)',
            zIndex: 9000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
          }}
        >
          <div
            style={{
              background: 'white',
              borderRadius: '16px',
              maxWidth: '560px',
              width: '100%',
              padding: '2rem',
              boxShadow: '0 20px 40px rgba(0,0,0,0.2)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
              <div>
                <span
                  style={{
                    background: b2bApplyModalShift.es_sos ? '#0A3B31' : '#ecfdf5',
                    color: b2bApplyModalShift.es_sos ? '#9FC05A' : '#0E5B4C',
                    border: b2bApplyModalShift.es_sos ? '1px solid #9FC05A' : '1px solid #ccebe0',
                    padding: '4px 11px',
                    borderRadius: '999px',
                    fontSize: '0.75rem',
                    fontWeight: 800,
                    display: 'inline-block',
                  }}
                >
                  {b2bApplyModalShift.es_sos ? '🚨 Solicitud Guía S.O.S' : '📋 Solicitud de Guía'}
                </span>
                <h3 style={{ margin: '8px 0 4px', color: '#0A3B31', fontSize: '1.2rem' }}>
                  Postularme a Requerimiento
                </h3>
                <p style={{ margin: 0, fontSize: '0.86rem', color: '#64748b' }}>
                  Empresa solicitante: <strong>{b2bApplyModalShift.empresa_nombre}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setB2bApplyModalShift(null)}
                style={{ border: 'none', background: 'transparent', fontSize: '1.2rem', cursor: 'pointer', color: '#94a3b8' }}
              >
                ✕
              </button>
            </div>

            <div
              style={{
                background: '#f8fafc',
                padding: '1rem',
                borderRadius: '10px',
                border: '1px solid #e2e8f0',
                fontSize: '0.85rem',
                marginBottom: '1.25rem',
              }}
            >
              <h4 style={{ margin: '0 0 6px', color: '#0f172a', fontSize: '0.95rem' }}>
                {b2bApplyModalShift.titulo_servicio}
              </h4>
              <div style={{ color: '#475569', lineHeight: 1.5 }}>
                📅 Fecha: <strong>{b2bApplyModalShift.fecha_servicio}</strong> · ⏰ Hora: <strong>{b2bApplyModalShift.hora_citacion} hrs</strong><br />
                📍 Punto: <strong>{b2bApplyModalShift.punto_encuentro}</strong><br />
                🌐 Idioma: <strong>{b2bApplyModalShift.idioma_requerido}</strong> (Nivel {b2bApplyModalShift.nivel_requerido})<br />
                💰 Honorario ofrecido: <strong style={{ color: '#0E5B4C' }}>${Number(b2bApplyModalShift.tarifa_ofrecida || 78000).toLocaleString('es-CL')} CLP</strong>
                {b2bApplyModalShift.descripcion_operativa && (
                  <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px solid #e2e8f0', color: '#334155', fontSize: '0.82rem' }}>
                    <strong>Instrucciones Operativas:</strong> {b2bApplyModalShift.descripcion_operativa}
                  </div>
                )}
              </div>
            </div>

            <form onSubmit={handleConfirmB2bApply}>
              <div className="disp-form-group" style={{ marginBottom: '1.25rem' }}>
                <label style={{ fontWeight: 600, fontSize: '0.88rem', color: '#1e293b' }}>
                  Mensaje / Nota para la Empresa:
                </label>
                <textarea
                  rows={4}
                  value={b2bApplyNote}
                  onChange={(e) => setB2bApplyNote(e.target.value)}
                  placeholder="Indica tu experiencia en la ruta, equipo técnico que portas, idiomas o comentarios adicionales..."
                  style={{
                    width: '100%',
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.88rem',
                    resize: 'vertical',
                  }}
                />
                <span style={{ fontSize: '0.78rem', color: '#64748b', display: 'block', marginTop: '4px' }}>
                  La empresa revisará tu perfil verificado (credenciales, idiomas y valoraciones) y podrá asignarte de inmediato.
                </span>
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setB2bApplyModalShift(null)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={b2bSubmittingApply}
                  style={{ fontWeight: 700 }}
                >
                  {b2bSubmittingApply ? 'Enviando postulación...' : '✓ Confirmar Postulación'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default GuiaBolsaTurnosSection;
