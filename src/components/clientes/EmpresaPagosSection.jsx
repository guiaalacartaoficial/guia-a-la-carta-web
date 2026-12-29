import React, { useState } from 'react';
import {
  Upload,
  Calendar,
  CreditCard,
  FileText,
  ShieldCheck,
  Clock,
  Check,
  Copy,
  ExternalLink,
  Eye,
} from 'lucide-react';
import WebpayPayButton from '../WebpayPayButton';
import { formatCLP, formatFechaLarga } from '../../services/marketplaceService';
import { buildPaymentRef } from '../../services/paymentService';

const EmpresaPagosSection = ({
  empresaUser,
  pagosSubTab,
  setPagosSubTab,
  companyBlockInfo,
  statementsSemanales,
  expandedStatementWeek: externalExpandedWeek,
  setExpandedStatementWeek: externalSetExpandedWeek,
  fetchPortalData,
  companyBilling,
  setCompanyBilling,
  handleSaveCompanyBilling,
  savingBilling,
  totalMontoReservas,
  totalPendientePago,
  totalEnValidacion,
  totalPagadoVerificado,
  misReservas,
  paymentConfig,
  copiedBankData,
  handleCopyBankDetails,
  openPaymentModalForReservations,
  pagosB2B,
}) => {
  const [internalExpandedWeek, setInternalExpandedWeek] = useState(null);
  const expandedStatementWeek =
    externalExpandedWeek !== undefined ? externalExpandedWeek : internalExpandedWeek;
  const setExpandedStatementWeek =
    externalSetExpandedWeek || setInternalExpandedWeek;

  return (
    <section className="portal-full-width-section" style={{ padding: '2rem' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '1rem',
          marginBottom: '1.25rem',
          paddingBottom: '1.25rem',
          borderBottom: '2px solid #f0f4f1',
        }}
      >
        <div>
          <h3 style={{ margin: 0, fontSize: '1.35rem', color: '#0A3B31', fontWeight: 800 }}>
            💳 Centro de Pagos, Comprobantes y Facturación B2B
          </h3>
          <p style={{ margin: '6px 0 0', color: '#5a7a74', fontSize: '0.95rem' }}>
            Paga tus servicios reservados por transferencia bancaria, botón de pago online o adjunta tu comprobante / Orden de Compra para recibir tu Factura Electrónica SII.
          </p>
        </div>

        {pagosSubTab === 'pagos' && (
          <button
            type="button"
            className="btn-book-guide"
            style={{ width: 'auto', padding: '0.85rem 1.5rem' }}
            onClick={() => openPaymentModalForReservations([])}
          >
            <Upload size={17} /> Adjuntar Comprobante de Pago / OC
          </button>
        )}
      </div>

      {/* SUB-PESTAÑAS LIMPIAS: PAGOS Y COMPROBANTES VS FACTURACIÓN SII */}
      <div className="b2b-section-tabs-bar">
        <button
          type="button"
          className={`b2b-subtab-btn ${pagosSubTab === 'semanal' ? 'active' : ''}`}
          onClick={() => setPagosSubTab('semanal')}
        >
          <Calendar size={15} />
          <span>Estados de Cuenta Semanales (Lunes a Lunes)</span>
          {companyBlockInfo?.blocked && (
            <span className="tab-badge tab-badge-danger" style={{ marginLeft: '6px' }}>Bloqueo</span>
          )}
        </button>
        <button
          type="button"
          className={`b2b-subtab-btn ${pagosSubTab === 'pagos' ? 'active' : ''}`}
          onClick={() => setPagosSubTab('pagos')}
        >
          <CreditCard size={15} />
          <span>Comprobantes y Transferencias</span>
        </button>
        <button
          type="button"
          className={`b2b-subtab-btn ${pagosSubTab === 'facturacion' ? 'active' : ''}`}
          onClick={() => setPagosSubTab('facturacion')}
        >
          <FileText size={15} />
          <span>Datos Tributarios y Facturación SII</span>
        </button>
      </div>

      {pagosSubTab === 'semanal' ? (
        <div style={{ marginTop: '1.5rem' }}>
          {/* POLÍTICA CLARA DE COBRO */}
          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '1.25rem', marginBottom: '1.5rem', display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
            <ShieldCheck size={26} color="#0E5B4C" style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <h4 style={{ margin: '0 0 4px', color: '#0A3B31', fontSize: '1.05rem', fontWeight: 800 }}>
                Modelo de Cobro Semanal Acumulado (Lunes a Lunes)
              </h4>
              <p style={{ margin: 0, fontSize: '0.88rem', color: '#475569', lineHeight: 1.5 }}>
                Los servicios ejecutados por tus guías se consolidan de <strong>lunes a domingo</strong>. El estado de cuenta cierra cada <strong>lunes</strong> y cuentas con <strong>3 días de gracia (hasta el jueves a las 23:59 hrs)</strong> para liquidar el saldo. Si se supera el período de gracia, la cuenta queda temporalmente suspendida para nuevas reservas hasta regularizar vía Webpay o adjuntar el comprobante de transferencia.
              </p>
            </div>
          </div>

          {/* KPIS DE COBRO SEMANAL */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1.2rem' }}>
              <span style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: 700 }}>Estado de la Cuenta</span>
              <div style={{ fontSize: '1.3rem', fontWeight: 900, marginTop: '4px', color: companyBlockInfo?.blocked ? '#dc2626' : '#0E5B4C' }}>
                {companyBlockInfo?.blocked ? '⛔ Suspendida' : '✅ Al Día'}
              </div>
            </div>

            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1.2rem' }}>
              <span style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: 700 }}>Deuda Vencida (Fuera de Gracia)</span>
              <div style={{ fontSize: '1.3rem', fontWeight: 900, marginTop: '4px', color: companyBlockInfo?.deudaVencida > 0 ? '#dc2626' : '#0A3B31' }}>
                {formatCLP(companyBlockInfo?.deudaVencida || 0)}
              </div>
            </div>

            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1.2rem' }}>
              <span style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: 700 }}>Ciclos Registrados</span>
              <div style={{ fontSize: '1.3rem', fontWeight: 900, marginTop: '4px', color: '#0A3B31' }}>
                {statementsSemanales.length}
              </div>
            </div>
          </div>

          {/* LISTADO DE ESTADOS DE CUENTA */}
          {statementsSemanales.length === 0 ? (
            <div className="portal-empty-state">
              <Clock size={32} />
              <h4>Sin ciclos semanales registrados aún</h4>
              <p>Cuando solicites servicios confirmados con cobro semanal, se consolidarán automáticamente en esta sección.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {statementsSemanales.map((st) => {
                const isExpanded = expandedStatementWeek === st.semana_id;
                const isOverdue = st.estado === 'vencido';
                const isGrace = st.en_gracia;
                const isPaid = st.estado === 'pagado';

                return (
                  <div key={st.id} style={{
                    background: '#fff',
                    border: isOverdue ? '2px solid #ef4444' : isGrace ? '2px solid #f59e0b' : '1px solid #e2e8f0',
                    borderRadius: '16px',
                    padding: '1.4rem',
                    boxShadow: '0 2px 10px rgba(0,0,0,0.02)'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                          <h4 style={{ margin: 0, color: '#0A3B31', fontSize: '1.15rem', fontWeight: 800 }}>
                            {st.label || `Semana ${formatFechaLarga(st.inicio)} → ${formatFechaLarga(st.cierre)}`}
                          </h4>
                          <span style={{
                            fontSize: '0.78rem',
                            fontWeight: 800,
                            padding: '3px 10px',
                            borderRadius: '999px',
                            background: isPaid ? '#dcfce7' : isOverdue ? '#fee2e2' : isGrace ? '#fef3c7' : '#e0f2fe',
                            color: isPaid ? '#15803d' : isOverdue ? '#b91c1c' : isGrace ? '#b45309' : '#0369a1'
                          }}>
                            {isPaid ? '✅ Pagado' : isOverdue ? '⛔ Vencido (Mora)' : isGrace ? '⚠️ En Gracia (3 días)' : '🕒 En Curso'}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.85rem', color: '#64748b' }}>
                          Corte de ciclo: <strong>{formatFechaLarga(st.cierre)}</strong> · Plazo de gracia hasta: <strong>{formatFechaLarga(st.ultimo_dia_gracia)} (23:59 hrs)</strong>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                        <div style={{ textAlign: 'right' }}>
                          <span style={{ fontSize: '0.78rem', color: '#64748b', display: 'block' }}>Monto Total Consolidado</span>
                          <strong style={{ fontSize: '1.35rem', color: '#0E5B4C' }}>{formatCLP(st.total)}</strong>
                        </div>

                        {!isPaid && (
                          <WebpayPayButton
                            refStr={buildPaymentRef('estado', empresaUser.id, st.semana_id)}
                            amount={st.total}
                            description={'Pago ciclo semanal ' + (st.label || `${st.inicio} a ${st.cierre}`)}
                            label="Pagar vía Webpay"
                            empresaNombre={empresaUser.nombre_empresa}
                            onPaid={() => fetchPortalData()}
                            className="btn btn-primary"
                          />
                        )}
                      </div>
                    </div>

                    {/* TOGGLE DETALLE DE SERVICIOS */}
                    <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <button
                        type="button"
                        onClick={() => setExpandedStatementWeek(isExpanded ? null : st.semana_id)}
                        style={{ background: 'none', border: 'none', color: '#0E5B4C', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                      >
                        {isExpanded ? 'Ocultar desglose de servicios ▲' : `Ver ${st.items.length} servicios incluidos en este ciclo ▼`}
                      </button>
                      {isPaid && st.pago && (
                        <span style={{ fontSize: '0.82rem', color: '#15803d' }}>
                          Aprobado: {st.pago.metodo || 'Webpay'} · Código Auth: {st.pago.auth || 'TBK-OK'}
                        </span>
                      )}
                    </div>

                    {isExpanded && (
                      <div style={{ marginTop: '1rem', background: '#f8fafc', borderRadius: '12px', padding: '1rem', border: '1px solid #e2e8f0', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
                        <table className="portal-table" style={{ margin: 0, minWidth: '460px' }}>
                          <thead>
                            <tr>
                              <th>Fecha</th>
                              <th>Servicio</th>
                              <th>Guía</th>
                              <th>Monto</th>
                            </tr>
                          </thead>
                          <tbody>
                            {st.items.map((it, idx) => (
                              <tr key={idx}>
                                <td>{formatFechaLarga(it.fecha)}</td>
                                <td><strong>{it.servicio}</strong></td>
                                <td>{it.guia}</td>
                                <td style={{ fontWeight: 800, color: '#0E5B4C' }}>{formatCLP(it.monto)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : pagosSubTab === 'facturacion' ? (
        <div style={{ marginTop: '1.5rem', background: '#fff', padding: '2rem', borderRadius: '16px', border: '1px solid #e2e8f0' }}>
          <h4 style={{ margin: '0 0 0.5rem', color: '#0A3B31', fontSize: '1.2rem', fontWeight: 800 }}>
            🏢 Datos Tributarios de la Agencia (Facturación Electrónica SII)
          </h4>
          <p style={{ color: '#64748b', marginBottom: '1.75rem', fontSize: '0.95rem' }}>
            Mantén actualizados los datos tributarios de tu empresa para la emisión automática de tus Facturas Electrónicas SII contra comprobantes aprobados.
          </p>

          <form onSubmit={handleSaveCompanyBilling} style={{ maxWidth: '780px' }}>
            <div className="b2b-form-2col">
              <div className="form-group-portal">
                <label>Razón Social / Nombre Agencia</label>
                <input
                  type="text"
                  required
                  value={companyBilling.nombre_empresa || ''}
                  onChange={(e) =>
                    setCompanyBilling({ ...companyBilling, nombre_empresa: e.target.value })
                  }
                />
              </div>
              <div className="form-group-portal">
                <label>RUT Empresa (Facturación SII)</label>
                <input
                  type="text"
                  required
                  placeholder="76.000.000-0"
                  value={companyBilling.rut_empresa || ''}
                  onChange={(e) =>
                    setCompanyBilling({ ...companyBilling, rut_empresa: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="b2b-form-2col">
              <div className="form-group-portal">
                <label>Giro Comercial</label>
                <input
                  type="text"
                  value={companyBilling.giro_empresa || ''}
                  onChange={(e) =>
                    setCompanyBilling({ ...companyBilling, giro_empresa: e.target.value })
                  }
                />
              </div>
              <div className="form-group-portal">
                <label>Dirección Tributaria / Comuna</label>
                <input
                  type="text"
                  value={companyBilling.direccion_facturacion || ''}
                  onChange={(e) =>
                    setCompanyBilling({
                      ...companyBilling,
                      direccion_facturacion: e.target.value,
                    })
                  }
                />
              </div>
            </div>

            <div className="b2b-form-2col">
              <div className="form-group-portal">
                <label>Correo Recepción de Facturas (DTE)</label>
                <input
                  type="email"
                  value={companyBilling.email_facturacion || ''}
                  onChange={(e) =>
                    setCompanyBilling({
                      ...companyBilling,
                      email_facturacion: e.target.value,
                    })
                  }
                />
              </div>
              <div className="form-group-portal">
                <label>Coordinador de Tráfico & Teléfono 24/7</label>
                <input
                  type="text"
                  value={companyBilling.telefono_operaciones || ''}
                  onChange={(e) =>
                    setCompanyBilling({
                      ...companyBilling,
                      telefono_operaciones: e.target.value,
                    })
                  }
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn-portal-submit"
              style={{ maxWidth: '320px', marginTop: '1rem' }}
              disabled={savingBilling}
            >
              {savingBilling ? 'Guardando...' : 'Guardar Datos de Facturación'}
            </button>
          </form>
        </div>
      ) : (
        <>
          {/* TARJETAS FINANCIERAS */}
          <div className="b2b-finance-summary-grid">
            <div className="b2b-finance-card">
              <span>Total Servicios Reservados</span>
              <strong>${totalMontoReservas.toLocaleString('es-CL')} CLP</strong>
              <small>{misReservas.length} operaciones registradas</small>
            </div>
            <div className="b2b-finance-card warning">
              <span>Saldo Pendiente de Pago</span>
              <strong>${totalPendientePago.toLocaleString('es-CL')} CLP</strong>
              <small>Selecciona servicios y sube tu comprobante</small>
            </div>
            <div className="b2b-finance-card info">
              <span>Comprobantes en Validación</span>
              <strong>${totalEnValidacion.toLocaleString('es-CL')} CLP</strong>
              <small>En revisión por Finanzas Guía a la Carta</small>
            </div>
            <div className="b2b-finance-card success">
              <span>Total Pagado y Verificado</span>
              <strong>${totalPagadoVerificado.toLocaleString('es-CL')} CLP</strong>
              <small>Respaldado con Factura SII</small>
            </div>
          </div>

          {/* DATOS BANCARIOS Y OPCIONES DE PAGO */}
          <div className="b2b-payment-methods-grid">
            <div className="b2b-bank-box">
              <div className="b2b-bank-box-header">
                <div>
                  <span className="b2b-method-badge">Opción 1 · Transferencia Corporativa</span>
                  <h4>Datos Bancarios Oficiales Guía a la Carta</h4>
                </div>
                <button
                  type="button"
                  className="btn-copy-bank"
                  onClick={handleCopyBankDetails}
                >
                  {copiedBankData ? (
                    <>
                      <Check size={15} /> ¡Datos Copiados!
                    </>
                  ) : (
                    <>
                      <Copy size={15} /> Copiar Datos
                    </>
                  )}
                </button>
              </div>

              <div className="b2b-bank-details-list">
                <div>
                  <span>Razón Social:</span>
                  <strong>{paymentConfig.razon_social}</strong>
                </div>
                <div>
                  <span>RUT Empresa:</span>
                  <strong>{paymentConfig.rut_empresa}</strong>
                </div>
                <div>
                  <span>Banco:</span>
                  <strong>{paymentConfig.banco}</strong>
                </div>
                <div>
                  <span>Tipo de Cuenta:</span>
                  <strong>{paymentConfig.tipo_cuenta}</strong>
                </div>
                <div>
                  <span>N° de Cuenta:</span>
                  <strong>{paymentConfig.numero_cuenta}</strong>
                </div>
                <div>
                  <span>Correo Finanzas:</span>
                  <strong>{paymentConfig.email_finanzas}</strong>
                </div>
                {paymentConfig.telefono_finanzas && (
                  <div>
                    <span>Teléfono / WhatsApp Finanzas:</span>
                    <strong>{paymentConfig.telefono_finanzas}</strong>
                  </div>
                )}
                {paymentConfig.glosa_transferencia && (
                  <div>
                    <span>Glosa Sugerida:</span>
                    <strong>{paymentConfig.glosa_transferencia}</strong>
                  </div>
                )}
              </div>

              {paymentConfig.cuenta_secundaria_activa &&
                paymentConfig.banco_secundario &&
                paymentConfig.numero_cuenta_secundaria && (
                  <div
                    style={{
                      marginTop: '0.85rem',
                      padding: '0.75rem 0.9rem',
                      borderRadius: '10px',
                      background: '#f8fafc',
                      border: '1px dashed #cbd5e1',
                      fontSize: '0.82rem',
                    }}
                  >
                    <strong style={{ display: 'block', color: '#0A3B31', marginBottom: '4px' }}>
                      Cuenta Bancaria Secundaria / Respaldo:
                    </strong>
                    <div>
                      {paymentConfig.banco_secundario} ·{' '}
                      {paymentConfig.tipo_cuenta_secundaria || 'Cuenta Corriente Corporativa'} · N°{' '}
                      <strong>{paymentConfig.numero_cuenta_secundaria}</strong>
                    </div>
                  </div>
                )}
            </div>

            <div className="b2b-online-pay-box">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span className="b2b-method-badge accent">
                  Opción 2 · Pago Online / Orden de Compra
                </span>
                <span
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: 800,
                    padding: '2px 8px',
                    borderRadius: '999px',
                    background: paymentConfig.habilitar_webpay === false ? '#fee2e2' : '#ecfdf5',
                    color: paymentConfig.habilitar_webpay === false ? '#991b1b' : '#065f46',
                    border: `1px solid ${paymentConfig.habilitar_webpay === false ? '#fecaca' : '#a7f3d0'}`,
                  }}
                >
                  {paymentConfig.habilitar_webpay === false
                    ? 'Webpay Pausado'
                    : paymentConfig.webpay_mode === 'transbank_api'
                      ? 'Webpay API Transbank'
                      : paymentConfig.webpay_mode === 'portal_link'
                        ? 'Portal Webpay.cl'
                        : 'Webpay Plus Sandbox'}
                </span>
              </div>
              <h4>Pago con Tarjeta (Webpay / Flow) u Orden de Compra</h4>
              <p>{paymentConfig.instrucciones_pago}</p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: 'auto' }}>
                {paymentConfig.habilitar_webpay !== false && paymentConfig.link_pago_online && (
                  <a
                    href={paymentConfig.link_pago_online}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-webpay-link"
                  >
                    <CreditCard size={17} /> Ir al Portal de Pago Online (Webpay) ↗
                  </a>
                )}
                {paymentConfig.habilitar_webpay !== false && paymentConfig.link_pago_alternativo && (
                  <a
                    href={paymentConfig.link_pago_alternativo}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-upload-receipt-secondary"
                    style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                  >
                    <ExternalLink size={16} /> Link Alternativo (Flow / Khipu / Mercado Pago) ↗
                  </a>
                )}
                <button
                  type="button"
                  className="btn-upload-receipt-secondary"
                  onClick={() => openPaymentModalForReservations([])}
                >
                  <Upload size={16} /> Ya realicé el pago: Subir Comprobante aquí
                </button>
              </div>
            </div>
          </div>

          {/* HISTORIAL DE COMPROBANTES SUBIDOS Y FACTURAS SII */}
          <h4 style={{ margin: '2rem 0 1rem', color: '#0A3B31', fontWeight: 800 }}>
            📄 Historial de Pagos, Comprobantes Adjuntos y Facturas SII
          </h4>

          {pagosB2B.length === 0 ? (
            <div className="portal-empty-state" style={{ padding: '3rem 1.5rem' }}>
              <h4>Aún no has subido comprobantes de pago</h4>
              <p>
                Haz clic en <strong>&ldquo;Adjuntar Comprobante de Pago / OC&rdquo;</strong> para registrar tu primera transferencia o pago online.
              </p>
            </div>
          ) : (
            <div className="booking-table-wrapper">
              <table className="portal-table">
                <thead>
                  <tr>
                    <th>Fecha Registro</th>
                    <th>Concepto & Reservas Cubiertas</th>
                    <th>Método / N° Operación</th>
                    <th>Monto Total</th>
                    <th>Comprobante Adjunto</th>
                    <th>Estado Validación</th>
                    <th>Factura SII</th>
                  </tr>
                </thead>
                <tbody>
                  {pagosB2B.map((pago) => (
                    <tr key={pago.id}>
                      <td>
                        {new Date(pago.created_at).toLocaleDateString('es-CL', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td>
                        <div style={{ fontWeight: 800, color: '#0A3B31' }}>{pago.concepto}</div>
                        {pago.notas_empresa && (
                          <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                            {pago.notas_empresa}
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ fontWeight: 700 }}>{pago.metodo_pago}</div>
                        {pago.numero_operacion && (
                          <span className="guide-code">Op: {pago.numero_operacion}</span>
                        )}
                      </td>
                      <td>
                        <strong style={{ color: '#0A3B31', fontSize: '1rem' }}>
                          ${Number(pago.monto_total || 0).toLocaleString('es-CL')} CLP
                        </strong>
                      </td>
                      <td>
                        {pago.comprobante_url ? (
                          <a
                            href={pago.comprobante_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="b2b-action-chip"
                            style={{ textDecoration: 'none', display: 'inline-flex' }}
                          >
                            <Eye size={13} /> Ver Comprobante
                          </a>
                        ) : (
                          <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                            Solo N° Operación
                          </span>
                        )}
                      </td>
                      <td>
                        {pago.estado_pago === 'pagado_verificado' ? (
                          <span className="badge-confirmed">✅ Pagado y Verificado</span>
                        ) : pago.estado_pago === 'observado' ? (
                          <div>
                            <span
                              className="b2b-badge-payment-review"
                              style={{ background: '#fee2e2', color: '#b91c1c' }}
                            >
                              ⚠️ Observado
                            </span>
                            {pago.observacion_admin && (
                              <div style={{ fontSize: '0.75rem', color: '#b91c1c', marginTop: '4px' }}>
                                {pago.observacion_admin}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="b2b-badge-payment-review">
                            ⏳ En Verificación Admin
                          </span>
                        )}
                      </td>
                      <td>
                        {pago.factura_sii_url ? (
                          <a
                            href={pago.factura_sii_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="b2b-action-chip"
                            style={{
                              background: '#dcfce7',
                              color: '#166534',
                              borderColor: '#86efac',
                              textDecoration: 'none',
                            }}
                          >
                            <FileText size={13} /> Descargar Factura{' '}
                            {pago.factura_sii_numero ? `#${pago.factura_sii_numero}` : 'SII'}
                          </a>
                        ) : (
                          <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                            {pago.estado_pago === 'pagado_verificado'
                              ? 'Factura emitida'
                              : 'Se emite al validar'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
};

export default EmpresaPagosSection;
