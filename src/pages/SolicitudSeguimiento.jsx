import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, Calendar, Clock, CreditCard, MapPin, ShieldCheck, Users, XCircle, Star } from 'lucide-react';
import OrderTimeline from '../components/OrderTimeline';
import WebpayPayButton from '../components/WebpayPayButton';
import {
  getSolicitudById,
  syncSolicitudesFromSupabase,
  processSlaEscalations,
  getEstadoVisible,
  answerCounterOffer,
  cancelSolicitud,
  buildBillingNote,
  formatCLP,
  formatFechaLarga,
  getTipoServicio,
} from '../services/marketplaceService';
import { buildPaymentRef } from '../services/paymentService';
import '../components/Marketplace.css';

function useCountdown(targetISO) {
  const [left, setLeft] = useState('');
  useEffect(() => {
    if (!targetISO) return undefined;
    const tick = () => {
      const ms = new Date(targetISO).getTime() - Date.now();
      if (ms <= 0) return setLeft('vencido');
      const h = Math.floor(ms / 3600000);
      const m = Math.floor((ms % 3600000) / 60000);
      setLeft(`${h} h ${m} min`);
    };
    tick();
    const t = setInterval(tick, 30000);
    return () => clearInterval(t);
  }, [targetISO]);
  return left;
}

const SolicitudSeguimiento = () => {
  const { id } = useParams();
  const [sol, setSol] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [msg, setMsg] = useState('');

  const refresh = useCallback(async () => {
    await syncSolicitudesFromSupabase({ id });
    processSlaEscalations();
    setSol(getSolicitudById(id));
    setLoaded(true);
  }, [id]);

  useEffect(() => {
    let active = true;
    const run = async () => {
      await syncSolicitudesFromSupabase({ id });
      processSlaEscalations();
      if (active) {
        setSol(getSolicitudById(id));
        setLoaded(true);
      }
    };
    run();
    const t = setInterval(run, 8000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, [id]);

  const payLeft = useCountdown(sol?.pago?.vence_at);
  const slaLeft = useCountdown(sol?.estado === 'solicitada' ? sol.sla_expira_at : null);

  if (!loaded) return null;
  if (!sol) {
    return (
      <div className="m6-page">
        <div className="container m6-container">
          <div className="m6-card m6-success">
            <XCircle size={44} color="#b91c1c" />
            <h2>No encontramos esa solicitud</h2>
            <p className="m6-muted">Revisa el enlace o crea una nueva solicitud.</p>
            <Link to="/reservar" className="btn btn-primary">Nueva solicitud</Link>
          </div>
        </div>
      </div>
    );
  }

  const estado = getEstadoVisible(sol);
  const tipo = getTipoServicio(sol.tipo_servicio);
  const terminal = ['cancelada', 'expirada', 'rechazada', 'ejecutada'].includes(estado);

  const handleCounter = async (accept) => {
    await answerCounterOffer(sol.id, accept);
    refresh();
  };

  const handleCancel = async () => {
    if (!window.confirm('¿Seguro que deseas cancelar esta solicitud?')) return;
    const { pendienteAdmin } = await cancelSolicitud(sol.id, { actor: sol.empresa_nombre || 'Solicitante' });
    setMsg(
      pendienteAdmin
        ? 'Faltan menos de 48 h: enviamos tu cancelación a Administración, que te responderá a la brevedad.'
        : 'Solicitud cancelada.'
    );
    refresh();
  };

  return (
    <div className="m6-page">
      <section className="m6-hero small">
        <div className="container">
          <span className="m6-code">{sol.id}</span>
          <h1>{sol.servicio_titulo || tipo.label}</h1>
        </div>
      </section>

      <section className="container m6-container m6-two-col">
        <div>
          <div className="m6-card">
            <h3>Estado de tu solicitud</h3>
            <OrderTimeline sol={sol} />
            {estado === 'solicitada' && slaLeft && (
              <p className="m6-muted"><Clock size={13} /> El guía puede responder durante las próximas <strong>{slaLeft}</strong>.</p>
            )}
          </div>

          {msg && <div className="m6-alert info"><ShieldCheck size={18} /><div><span>{msg}</span></div></div>}

          {estado === 'contraoferta' && sol.contraoferta && (
            <div className="m6-card m6-highlight">
              <h3><AlertTriangle size={18} /> El guía propone otra fecha</h3>
              <p>
                Nueva fecha de inicio: <strong>{formatFechaLarga(sol.contraoferta.fecha_inicio)}</strong>
                {sol.contraoferta.nota ? ` — “${sol.contraoferta.nota}”` : ''}
              </p>
              <div className="m6-actions">
                <button type="button" className="btn btn-primary" onClick={() => handleCounter(true)}>Aceptar nueva fecha</button>
                <button type="button" className="btn btn-outline" onClick={() => handleCounter(false)}>Rechazar y cancelar</button>
              </div>
            </div>
          )}

          {estado === 'aceptada' && sol.modo_cobro === 'anticipado' && (
            <div className="m6-card m6-highlight">
              <h3><CreditCard size={18} /> Paga para confirmar tu reserva</h3>
              <p>
                El guía aceptó tu solicitud. Tienes <strong>{payLeft || '—'}</strong> para realizar el pago anticipado; luego la fecha se libera.
              </p>
              <div className="m6-pay-box">
                <div>
                  <small>Total a pagar</small>
                  <strong>{formatCLP(sol.precio.total)}</strong>
                </div>
                <WebpayPayButton
                  refStr={buildPaymentRef('solicitud', sol.id)}
                  amount={sol.precio.total}
                  description={`Servicio ${sol.id}`}
                  empresaNombre={sol.empresa_nombre}
                  onPaid={refresh}
                />
              </div>
            </div>
          )}

          {estado === 'escalada' && (
            <div className="m6-alert warning">
              <AlertTriangle size={18} />
              <div>
                <strong>Administración está asignando tu guía</strong>
                <span>Te avisaremos aquí mismo en cuanto haya un guía confirmado. Esta página se actualiza sola.</span>
              </div>
            </div>
          )}

          {sol.estado === 'confirmada' && (
            <>
              <div className="m6-alert success">
                <ShieldCheck size={18} />
                <div>
                  <strong>Servicio confirmado</strong>
                  <span>{buildBillingNote(sol)}</span>
                </div>
              </div>
              <div style={{ marginTop: '0.75rem', marginBottom: '1rem' }}>
                <Link
                  to={`/evaluar/${sol.id}`}
                  className="btn btn-primary"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '0.75rem 1.25rem', textDecoration: 'none', fontWeight: 800 }}
                >
                  <Star size={16} fill="#FBBC04" stroke="#FBBC04" />
                  <span>Evaluar Servicio y Otorgar Insignias al Guía →</span>
                </Link>
              </div>
            </>
          )}

          {sol.solicitud_cancelacion?.estado === 'pendiente' && (
            <div className="m6-alert warning">
              <AlertTriangle size={18} />
              <div><strong>Cancelación en revisión</strong><span>Administración está evaluando tu solicitud de cancelación.</span></div>
            </div>
          )}
        </div>

        <aside>
          <div className="m6-card">
            <h3>Resumen</h3>
            <ul className="m6-list">
              <li><Calendar size={14} /> {sol.fechas.length} {sol.fechas.length === 1 ? 'día' : 'días'}: {formatFechaLarga(sol.fechas[0])}{sol.fechas.length > 1 ? ` → ${formatFechaLarga(sol.fechas[sol.fechas.length - 1])}` : ''}</li>
              <li><Clock size={14} /> Citación {sol.hora_citacion} hrs</li>
              <li><Users size={14} /> {sol.pax} pasajeros · {sol.idioma}</li>
              <li><MapPin size={14} /> {sol.punto_encuentro}</li>
              <li><ShieldCheck size={14} /> {sol.guia_nombre_publico ? `${sol.guia_nombre_publico} (${sol.guia_codigo})` : 'Guía por asignar'}</li>
            </ul>
            <div className="m6-price compact">
              <div className="m6-price-row"><span>{formatCLP(sol.precio.precio_dia)} × {sol.precio.dias}</span><strong>{formatCLP(sol.precio.subtotal)}</strong></div>
              <div className="m6-price-row total"><span>Total</span><strong>{formatCLP(sol.precio.total)}</strong></div>
              <small className="m6-muted">Modo de cobro: {sol.modo_cobro === 'semanal' ? 'acumulado semanal' : 'pago anticipado'}</small>
              {sol.pago?.estado === 'pagado' && (
                <small className="m6-paid">✔ Pagado · autorización {sol.pago.auth}</small>
              )}
            </div>
            {!terminal && (
              <button type="button" className="btn btn-outline m6-full" onClick={handleCancel}>Cancelar solicitud</button>
            )}
          </div>
        </aside>
      </section>
    </div>
  );
};

export default SolicitudSeguimiento;
