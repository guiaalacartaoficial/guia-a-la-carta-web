import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Clock,
  CheckCircle,
  ExternalLink,
} from 'lucide-react';
import {
  respondSolicitud,
  formatCLP,
  formatFechaLarga,
  ESTADO_LABEL,
} from '../../services/marketplaceService';
import {
  confirmGuideAttendance24h,
  registerGuideFieldCheckIn,
  submitGuideServiceClosureAndBoleta,
  uploadOperationsDocument,
  submitGuideToCompanyReview,
  buildGoogleCalendarUrl,
} from '../../services/operationsService';
import { printServiceOrderPdf } from '../../utils/printDocument';

const GuiaOperacionesSection = ({
  guideData,
  solicitudesMarketplace = [],
  assignedOrders = [],
  refreshGuideOperations = () => {},
  ensureDocsNotExpired = () => true,
  addToast = () => {},
}) => {
  const [counterOfferModal, setCounterOfferModal] = useState(null);
  const [m6ActionLoading, setM6ActionLoading] = useState(false);
  const [closureModal, setClosureModal] = useState(null);
  const [closureForm, setClosureForm] = useState({
    numero_boleta_sii: '',
    boleta_file: null,
    reporte_cierre_guia: '',
    nota_logistica: 5,
    nota_trato: 5,
    nota_informacion: 5,
    comentario_privado: '',
  });
  const [submittingClosure, setSubmittingClosure] = useState(false);

  const handleAcceptMarketplaceSolicitud = async (solId) => {
    setM6ActionLoading(true);
    try {
      await respondSolicitud(solId, {
        accion: 'aceptar',
        actor: guideData?.nombre_mostrar || 'Guía',
      });
      addToast('✅ Solicitud aceptada con éxito. Ya forma parte de tus operaciones.', 'success');
      await refreshGuideOperations();
    } catch (err) {
      addToast(err.message || 'Error al aceptar solicitud', 'error');
    } finally {
      setM6ActionLoading(false);
    }
  };

  const handleCounterOfferSubmit = async (solId, fechaAlt, nota) => {
    if (!fechaAlt) {
      addToast('Debes seleccionar la fecha alternativa propuesta.', 'error');
      return;
    }
    setM6ActionLoading(true);
    try {
      await respondSolicitud(solId, {
        accion: 'contraoferta',
        fecha_alternativa: fechaAlt,
        nota: nota || 'Propongo esta fecha alternativa por disponibilidad en ruta.',
        actor: guideData?.nombre_mostrar || 'Guía',
      });
      addToast('🔄 Contraoferta enviada al solicitante.', 'success');
      setCounterOfferModal(null);
      await refreshGuideOperations();
    } catch (err) {
      addToast(err.message || 'Error al enviar contraoferta', 'error');
    } finally {
      setM6ActionLoading(false);
    }
  };

  const handleRejectMarketplaceSolicitud = async (solId) => {
    const motivo = window.prompt('Indica el motivo del rechazo para escalamiento o cancelación:');
    if (motivo === null) return;
    setM6ActionLoading(true);
    try {
      await respondSolicitud(solId, {
        accion: 'rechazar',
        nota: motivo || 'No disponible para las fechas solicitadas.',
        actor: guideData?.nombre_mostrar || 'Guía',
      });
      addToast('Solicitud rechazada.', 'info');
      await refreshGuideOperations();
    } catch (err) {
      addToast(err.message || 'Error al rechazar solicitud', 'error');
    } finally {
      setM6ActionLoading(false);
    }
  };

  const handleConfirm24h = async (ordId) => {
    if (!ensureDocsNotExpired()) return;
    await confirmGuideAttendance24h(ordId);
    await refreshGuideOperations();
    addToast('✅ Asistencia 24h confirmada. La agencia ya ve tu confirmación.', 'success');
  };

  const handleFieldCheckIn = async (ordId) => {
    if (!ensureDocsNotExpired()) return;
    await registerGuideFieldCheckIn(ordId);
    await refreshGuideOperations();
    addToast('📍 Check-in en punto de encuentro registrado.', 'success');
  };

  const handleOpenClosureModal = (ord) => {
    setClosureModal(ord);
    setClosureForm({
      numero_boleta_sii: ord.numero_boleta_sii || '',
      boleta_file: null,
      reporte_cierre_guia: ord.reporte_cierre_guia || '',
      nota_logistica: 5,
      nota_trato: 5,
      nota_informacion: 5,
      comentario_privado: '',
    });
  };

  const handleSubmitClosureAndBoleta = async (e) => {
    e.preventDefault();
    if (!closureModal || !guideData) return;
    setSubmittingClosure(true);

    try {
      let boletaUrl = closureModal.boleta_sii_url || '';
      if (closureForm.boleta_file) {
        boletaUrl = await uploadOperationsDocument(closureForm.boleta_file, 'boletas_sii_guias');
      }

      await submitGuideServiceClosureAndBoleta(closureModal.id, {
        numero_boleta_sii: closureForm.numero_boleta_sii,
        boleta_sii_url: boletaUrl,
        reporte_cierre_guia: closureForm.reporte_cierre_guia,
      });

      if (closureForm.comentario_privado.trim() || closureForm.nota_logistica) {
        await submitGuideToCompanyReview({
          disponibilidad_id: closureModal.id,
          guia_id: guideData.original_id,
          guia_nombre: guideData.nombre_mostrar,
          empresa_id: closureModal.empresa_id || closureModal.reservado_por || 'agencia',
          empresa_nombre:
            closureModal.empresa_nombre ||
            closureModal.empresas_clientes?.nombre_empresa ||
            'Agencia B2B',
          nombre_servicio: closureModal.nombre_servicio,
          fecha_servicio: closureModal.fecha,
          nota_logistica: closureForm.nota_logistica,
          nota_trato: closureForm.nota_trato,
          nota_informacion: closureForm.nota_informacion,
          comentario_privado: closureForm.comentario_privado,
        });
      }

      setClosureModal(null);
      await refreshGuideOperations();
      addToast('📄 Boleta de Honorarios SII, reporte de cierre y evaluación enviados a Finanzas.', 'success');
    } catch {
      addToast('Error al enviar el cierre de servicio.', 'error');
    } finally {
      setSubmittingClosure(false);
    }
  };

  return (
    <div className="social-tab-pane">
      {/* ========================================================= */}
      {/* MARKETPLACE PASO 6: SOLICITUDES ENTRANTES CON SLA 12H     */}
      {/* ========================================================= */}
      {solicitudesMarketplace.length > 0 && (
        <div
          style={{
            background: '#fff',
            border: '1px solid #e2e8f0',
            borderRadius: '16px',
            padding: '1.5rem',
            marginBottom: '2rem',
            boxShadow: '0 4px 14px rgba(0,0,0,0.03)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <h3 style={{ margin: 0, color: '#0A3B31', fontSize: '1.25rem', fontWeight: 800 }}>
                📥 Solicitudes Entrantes del Marketplace ({solicitudesMarketplace.length})
              </h3>
              <p style={{ margin: '4px 0 0', fontSize: '0.88rem', color: '#64748b' }}>
                Tienes solicitudes asignadas que requieren tu aceptación en un plazo de 12 horas (SLA).
              </p>
            </div>
            <button type="button" onClick={() => refreshGuideOperations()} className="social-action-btn" style={{ fontSize: '0.82rem', padding: '6px 12px' }}>
              <Clock size={14} /> Actualizar
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: '1.2rem' }}>
            {solicitudesMarketplace.map((sol) => {
              const isPending = sol.estado === 'pendiente_guia' || sol.estado === 'solicitada';
              const estadoTexto =
                typeof ESTADO_LABEL[sol.estado] === 'string'
                  ? ESTADO_LABEL[sol.estado]
                  : ESTADO_LABEL[sol.estado]?.label || sol.estado || 'Solicitada';
              const estadoColorMap = {
                solicitada: { color: '#0E5B4C', bg: '#e6f4f1' },
                pendiente_guia: { color: '#0E5B4C', bg: '#e6f4f1' },
                contraoferta: { color: '#b45309', bg: '#fef3c7' },
                aceptada: { color: '#15803d', bg: '#dcfce7' },
                escalada: { color: '#b91c1c', bg: '#fee2e2' },
                confirmada: { color: '#0284c7', bg: '#e0f2fe' },
                ejecutada: { color: '#4338ca', bg: '#e0e7ff' },
                rechazada: { color: '#b91c1c', bg: '#fee2e2' },
                cancelada: { color: '#64748b', bg: '#f1f5f9' },
                expirada: { color: '#94a3b8', bg: '#f8fafc' },
              };
              const stCfg = estadoColorMap[sol.estado] || { color: '#64748b', bg: '#f1f5f9' };

              return (
                <div
                  key={sol.id}
                  style={{
                    border: isPending ? '2px solid #0E5B4C' : '1px solid #e2e8f0',
                    borderRadius: '14px',
                    padding: '1.25rem',
                    background: isPending ? '#f7fdfa' : '#fafbfc',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
                      <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#0E5B4C', fontFamily: 'monospace' }}>
                        #{sol.folio || sol.id}
                      </span>
                      <span style={{ fontSize: '0.78rem', fontWeight: 700, padding: '3px 9px', borderRadius: '999px', background: stCfg.bg, color: stCfg.color }}>
                        {estadoTexto}
                      </span>
                    </div>

                    <h4 style={{ margin: '0 0 0.5rem', fontSize: '1.1rem', color: '#0A3B31', fontWeight: 800 }}>
                      {sol.servicio_titulo || 'Servicio de Guiado'}
                    </h4>

                    <div style={{ fontSize: '0.86rem', color: '#475569', display: 'flex', flexDirection: 'column', gap: '5px', marginBottom: '0.9rem' }}>
                      <div>📅 <strong>Fechas:</strong> {sol.fechas?.map((f) => formatFechaLarga(f)).join(' · ') || sol.fecha_inicio} ({sol.fechas?.length || 1} días)</div>
                      <div>📍 <strong>Punto Encuentro:</strong> {sol.punto_encuentro || 'A convenir con cliente'}</div>
                      <div>👥 <strong>Pax:</strong> {sol.pax} personas · {sol.idioma}</div>
                      <div>🏢 <strong>Solicitante:</strong> {sol.empresa_nombre || sol.contacto_nombre || 'Cliente'}</div>
                      <div style={{ background: '#e6f4f1', padding: '8px 12px', borderRadius: '8px', marginTop: '6px' }}>
                        <span style={{ fontSize: '0.78rem', color: '#0E5B4C', fontWeight: 700, display: 'block' }}>Tus Honorarios Netos a Recibir</span>
                        <strong style={{ fontSize: '1.25rem', color: '#0A3B31' }}>{formatCLP(sol.precio?.subtotalGuia || sol.precio?.total)}</strong>
                      </div>
                    </div>

                    {isPending && (
                      <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '8px', padding: '8px 10px', fontSize: '0.82rem', color: '#92400e', marginBottom: '0.9rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Clock size={15} />
                        <span>Plazo de respuesta: <strong>12 horas</strong> (SLA activo).</span>
                      </div>
                    )}
                  </div>

                  <div>
                    {isPending && (
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '0.8rem' }}>
                        <button
                          type="button"
                          disabled={m6ActionLoading}
                          onClick={() => handleAcceptMarketplaceSolicitud(sol.id)}
                          className="btn btn-primary"
                          style={{ flex: 1, padding: '7px 12px', fontSize: '0.84rem', justifyContent: 'center' }}
                        >
                          <CheckCircle size={15} /> Aceptar
                        </button>
                        <button
                          type="button"
                          disabled={m6ActionLoading}
                          onClick={() => setCounterOfferModal({ solId: sol.id, fechaAlt: '', nota: '' })}
                          className="btn btn-secondary"
                          style={{ padding: '7px 12px', fontSize: '0.84rem' }}
                          title="Proponer otra fecha al cliente"
                        >
                          🔄 Contraoferta
                        </button>
                        <button
                          type="button"
                          disabled={m6ActionLoading}
                          onClick={() => handleRejectMarketplaceSolicitud(sol.id)}
                          style={{ background: '#fee2e2', color: '#b91c1c', border: '1px solid #fca5a5', borderRadius: '8px', padding: '7px 10px', fontSize: '0.84rem', cursor: 'pointer', fontWeight: 700 }}
                        >
                          Rechazar
                        </button>
                      </div>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '0.7rem', borderTop: '1px solid #e2e8f0' }}>
                      <Link to={'/solicitud/' + sol.id} style={{ fontSize: '0.82rem', color: '#0E5B4C', textDecoration: 'none', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <ExternalLink size={13} /> Ficha y Línea de Tiempo
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECCIÓN A: MIS SERVICIOS ASIGNADOS, BRIEFING DIGITAL Y CIERRE DE BOLETA SII */}
      <div className="social-form-section">
        <h3>📋 Mis Servicios Asignados, Briefing Digital y Boletas de Honorarios SII</h3>
        <p className="social-section-subtitle">
          Revisa la Orden de Servicio enviada por cada agencia, confirma tu asistencia 24h antes, agrega el tour a tu Google Calendar y, una vez ejecutado, sube tu Boleta de Honorarios SII para liberar tu pago.
        </p>

        {assignedOrders.length === 0 ? (
          <div
            style={{
              padding: '2rem',
              textAlign: 'center',
              background: '#f8fafc',
              borderRadius: '14px',
              border: '1px dashed #cbd5e1',
            }}
          >
            <p style={{ margin: 0, color: '#64748b' }}>
              No tienes órdenes de servicio asignadas en este momento. Mantén tu calendario al día o postula en la Bolsa de Turnos SOS más abajo.
            </p>
          </div>
        ) : (
          <div className="social-my-services-list">
            {assignedOrders.map((ord) => {
              const agenciaNombre =
                ord.empresa_nombre ||
                ord.empresas_clientes?.nombre_empresa ||
                'Agencia B2B';
              const calUrl = buildGoogleCalendarUrl({
                titulo: ord.nombre_servicio,
                fecha: ord.fecha,
                horaCitacion: ord.hora_citacion,
                puntoEncuentro: ord.punto_encuentro,
                agenciaNombre,
                cantidadPax: ord.cantidad_pax,
                idioma: ord.idioma_operacion,
                datosTransporte: ord.datos_transporte,
                observaciones: ord.observaciones_operativas,
              });

              return (
                <div
                  key={ord.id}
                  className="social-my-service-item"
                  style={{
                    flexDirection: 'column',
                    alignItems: 'stretch',
                    gap: '0.85rem',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      flexWrap: 'wrap',
                      gap: '10px',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                        <span className="social-code-pill">📅 {ord.fecha}</span>
                        <span className="social-role-pill">
                          ⏰ Citación: {ord.hora_citacion || '08:30'} hrs
                        </span>
                        <span className="social-status-pill approved">
                          🏢 {agenciaNombre}
                        </span>
                        {ord.estado_pago_guia === 'pagado' ? (
                          <span className="social-status-pill approved">
                            💳 Boleta Pagada
                          </span>
                        ) : ord.boleta_sii_url || ord.numero_boleta_sii ? (
                          <span className="social-status-pill pending">
                            📄 Boleta #{ord.numero_boleta_sii || 'SII'} Enviada
                          </span>
                        ) : null}
                      </div>
                      <h4 style={{ margin: '0 0 4px', fontSize: '1.1rem', color: '#0A3B31' }}>
                        {ord.nombre_servicio || 'Operación Guiada B2B'}
                      </h4>
                      <p style={{ margin: 0, fontSize: '0.88rem', color: '#334155' }}>
                        📍 <strong>Punto de Encuentro:</strong> {ord.punto_encuentro} · 👥{' '}
                        <strong>{ord.cantidad_pax || 10} pax</strong> · 🌐{' '}
                        <strong>{ord.idioma_operacion || 'Español'}</strong>
                      </p>
                      {ord.datos_transporte && (
                        <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: '#475569' }}>
                          🚐 <strong>Transporte / Chofer:</strong> {ord.datos_transporte}
                        </p>
                      )}
                      {ord.observaciones_operativas && (
                        <p
                          style={{
                            margin: '6px 0 0',
                            padding: '8px 12px',
                            background: '#f0fdf4',
                            borderRadius: '8px',
                            fontSize: '0.83rem',
                            color: '#166534',
                          }}
                        >
                          📝 <strong>Briefing Operativo:</strong>{' '}
                          {ord.observaciones_operativas}
                        </p>
                      )}
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block' }}>
                        Honorario Referencial
                      </span>
                      <strong style={{ fontSize: '1.15rem', color: '#0E5B4C' }}>
                        ${Number(ord.tarifa_servicio || 78000).toLocaleString('es-CL')} CLP
                      </strong>
                    </div>
                  </div>

                  {/* ACCIONES OPERATIVAS DEL GUÍA */}
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '8px',
                      paddingTop: '0.75rem',
                      borderTop: '1px solid #e2e8f0',
                    }}
                  >
                    <a
                      href={calUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-outline"
                      style={{ fontSize: '0.8rem', padding: '6px 12px' }}
                    >
                      📅 Agregar a Google Calendar
                    </a>

                    <button
                      type="button"
                      className="btn btn-outline"
                      style={{ fontSize: '0.8rem', padding: '6px 12px' }}
                      onClick={() =>
                        printServiceOrderPdf(
                          {
                            ...ord,
                            guia_nombre: guideData?.nombre_mostrar || guideData?.nombres,
                            guia_codigo: guideData?.codigo,
                          },
                          ord.empresa_nombre
                        )
                      }
                    >
                      📄 Orden de Servicio PDF
                    </button>

                    {!ord.confirmado_24h_guia ? (
                      <button
                        type="button"
                        className="btn btn-primary"
                        style={{ fontSize: '0.8rem', padding: '6px 12px' }}
                        onClick={() => handleConfirm24h(ord.id)}
                      >
                        ✅ Confirmar Asistencia (24h antes)
                      </button>
                    ) : (
                      <span
                        className="social-status-pill approved"
                        style={{ padding: '6px 12px' }}
                      >
                        ✓ Asistencia 24h Confirmada
                      </span>
                    )}

                    {!ord.checkin_terreno_at ? (
                      <button
                        type="button"
                        className="btn btn-outline"
                        style={{ fontSize: '0.8rem', padding: '6px 12px' }}
                        onClick={() => handleFieldCheckIn(ord.id)}
                      >
                        📍 Check-In en Punto de Encuentro
                      </button>
                    ) : (
                      <span
                        className="social-status-pill approved"
                        style={{ padding: '6px 12px' }}
                      >
                        📍 Check-In en Terreno OK
                      </span>
                    )}

                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{
                        fontSize: '0.8rem',
                        padding: '6px 14px',
                        marginLeft: 'auto',
                        background: '#0A3B31',
                      }}
                      onClick={() => handleOpenClosureModal(ord)}
                    >
                      📄 {ord.numero_boleta_sii ? 'Editar Cierre / Boleta SII' : 'Cerrar Servicio y Subir Boleta SII'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* MODAL DE CONTRAOFERTA MARKETPLACE */}
      {counterOfferModal && (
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
          onClick={() => !m6ActionLoading && setCounterOfferModal(null)}
        >
          <div
            style={{
              background: 'white',
              borderRadius: '16px',
              maxWidth: '480px',
              width: '100%',
              padding: '1.5rem',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ marginTop: 0, color: '#0A3B31' }}>🔄 Proponer Fecha Alternativa</h3>
            <div className="disp-form-group">
              <label>Fecha Alternativa Propuesta *</label>
              <input
                type="date"
                value={counterOfferModal.fechaAlt}
                onChange={(e) =>
                  setCounterOfferModal((prev) => ({ ...prev, fechaAlt: e.target.value }))
                }
              />
            </div>
            <div className="disp-form-group">
              <label>Nota para el Cliente / Agencia</label>
              <textarea
                rows={3}
                className="social-textarea"
                placeholder="Explica brevemente tu propuesta de fecha alternativa..."
                value={counterOfferModal.nota}
                onChange={(e) =>
                  setCounterOfferModal((prev) => ({ ...prev, nota: e.target.value }))
                }
              />
            </div>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setCounterOfferModal(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={m6ActionLoading}
                onClick={() =>
                  handleCounterOfferSubmit(
                    counterOfferModal.solId,
                    counterOfferModal.fechaAlt,
                    counterOfferModal.nota
                  )
                }
              >
                {m6ActionLoading ? 'Enviando...' : 'Enviar Contraoferta'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE CIERRE OPERATIVO, BOLETA DE HONORARIOS SII Y EVALUACIÓN PRIVADA A EMPRESA */}
      {closureModal && (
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
          onClick={() => !submittingClosure && setClosureModal(null)}
        >
          <div
            style={{
              background: 'white',
              borderRadius: '16px',
              maxWidth: '580px',
              width: '100%',
              padding: '1.5rem',
              maxHeight: '90vh',
              overflowY: 'auto',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ marginTop: 0, color: '#0A3B31' }}>
              📄 Cierre de Servicio y Boleta de Honorarios SII
            </h3>
            <p style={{ fontSize: '0.88rem', color: '#475569' }}>
              Servicio: <strong>{closureModal.nombre_servicio}</strong> ({closureModal.fecha})
            </p>

            <form onSubmit={handleSubmitClosureAndBoleta}>
              <div className="disp-form-group">
                <label>N° de Boleta de Honorarios SII *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: BH-00512"
                  value={closureForm.numero_boleta_sii}
                  onChange={(e) =>
                    setClosureForm({
                      ...closureForm,
                      numero_boleta_sii: e.target.value,
                    })
                  }
                />
              </div>

              <div className="disp-form-group">
                <label>Adjuntar PDF o Imagen de Boleta SII</label>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={(e) =>
                    setClosureForm({
                      ...closureForm,
                      boleta_file: e.target.files?.[0] || null,
                    })
                  }
                />
              </div>

              <div className="disp-form-group">
                <label>Reporte Operativo Post-Tour (Opcional)</label>
                <textarea
                  rows={3}
                  className="social-textarea"
                  placeholder="Indica cómo estuvo el grupo, horarios cumplidos o cualquier novedad relevante..."
                  value={closureForm.reporte_cierre_guia}
                  onChange={(e) =>
                    setClosureForm({
                      ...closureForm,
                      reporte_cierre_guia: e.target.value,
                    })
                  }
                />
              </div>

              <div
                style={{
                  background: '#f8fafc',
                  padding: '1rem',
                  borderRadius: '12px',
                  border: '1px solid #e2e8f0',
                  marginBottom: '1rem',
                }}
              >
                <strong style={{ display: 'block', color: '#0A3B31', marginBottom: '6px' }}>
                  🔒 Evaluación Interna de la Agencia (Confidencial para Administración)
                </strong>
                <div className="social-grid-3">
                  <div className="disp-form-group" style={{ marginBottom: 0 }}>
                    <label>Logística (1-5)</label>
                    <input
                      type="number"
                      min="1"
                      max="5"
                      value={closureForm.nota_logistica}
                      onChange={(e) =>
                        setClosureForm({
                          ...closureForm,
                          nota_logistica: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="disp-form-group" style={{ marginBottom: 0 }}>
                    <label>Trato al Guía (1-5)</label>
                    <input
                      type="number"
                      min="1"
                      max="5"
                      value={closureForm.nota_trato}
                      onChange={(e) =>
                        setClosureForm({
                          ...closureForm,
                          nota_trato: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="disp-form-group" style={{ marginBottom: 0 }}>
                    <label>Claridad Briefing (1-5)</label>
                    <input
                      type="number"
                      min="1"
                      max="5"
                      value={closureForm.nota_informacion}
                      onChange={(e) =>
                        setClosureForm({
                          ...closureForm,
                          nota_informacion: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>
                <input
                  type="text"
                  placeholder="Comentario privado sobre la agencia o transporte (solo lo ve Admin)..."
                  value={closureForm.comentario_privado}
                  onChange={(e) =>
                    setClosureForm({
                      ...closureForm,
                      comentario_privado: e.target.value,
                    })
                  }
                  style={{
                    width: '100%',
                    marginTop: '8px',
                    padding: '0.6rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                  }}
                />
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setClosureModal(null)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={submittingClosure}
                >
                  {submittingClosure
                    ? 'Enviando...'
                    : '✓ Enviar Boleta SII y Cerrar Servicio'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default GuiaOperacionesSection;
