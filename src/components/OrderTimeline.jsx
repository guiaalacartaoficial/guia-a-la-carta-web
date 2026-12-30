import React from 'react';
import { Check, Clock, X, AlertTriangle } from 'lucide-react';
import { getEstadoVisible, ESTADO_LABEL } from '../services/marketplaceService';
import './Marketplace.css';

/** Pasos del embudo según el modo de cobro. */
function buildSteps(sol) {
  return [
    { key: 'solicitada', label: 'Solicitada' },
    { key: 'aceptada', label: 'Aceptada por el guía' },
    { key: 'pago', label: sol.modo_cobro === 'semanal' ? 'Cobro semanal' : 'Pago anticipado' },
    { key: 'confirmada', label: 'Confirmada' },
    { key: 'ejecutada', label: 'Ejecutada' },
  ];
}

/** Devuelve índice del paso actual (0-4) y si la solicitud terminó mal. */
function getProgress(sol) {
  const estado = getEstadoVisible(sol);
  switch (estado) {
    case 'solicitada':
    case 'contraoferta':
    case 'escalada':
      return { current: 0, failed: false };
    case 'aceptada':
      return { current: 2, failed: false };
    case 'confirmada':
      return { current: 3, failed: false };
    case 'ejecutada':
      return { current: 5, failed: false };
    default:
      return { current: 0, failed: true };
  }
}

const OrderTimeline = ({ sol, showEvents = true }) => {
  if (!sol) return null;
  const steps = buildSteps(sol);
  const { current, failed } = getProgress(sol);
  const estado = getEstadoVisible(sol);

  return (
    <div className="m6-timeline ot-timeline">
      <style>{`
        @media (max-width: 640px) {
          .m6-steps.ot-steps {
            grid-template-columns: 1fr;
            gap: 12px;
          }
          .m6-steps.ot-steps .m6-step {
            flex-direction: row;
            text-align: left;
            align-items: center;
            gap: 10px;
            font-size: 0.82rem;
          }
          .m6-steps.ot-steps .m6-step::before {
            top: -12px;
            left: 13px;
            width: 3px;
            height: 12px;
          }
          .ot-timeline .m6-events li {
            flex-direction: column;
            gap: 2px;
          }
        }
      `}</style>
      <div className={`m6-timeline-status ${failed ? 'failed' : ''}`}>
        {failed ? <X size={15} /> : estado === 'escalada' || estado === 'contraoferta' ? <AlertTriangle size={15} /> : <Clock size={15} />}
        <strong>{ESTADO_LABEL[estado] || estado}</strong>
      </div>

      <ol className="m6-steps ot-steps">
        {steps.map((s, i) => {
          const done = !failed && i < current;
          const active = !failed && i === current;
          // En cobro semanal el paso de pago se considera "acumulado" una vez confirmada
          const isSemanalPago = s.key === 'pago' && sol.modo_cobro === 'semanal';
          return (
            <li key={s.key} className={`m6-step ${done ? 'done' : ''} ${active ? 'active' : ''}`}>
              <span className="m6-step-dot">{done ? <Check size={13} /> : i + 1}</span>
              <span className="m6-step-label">{s.label}</span>
              {isSemanalPago && done && <small>Acumulado en tu estado de cuenta</small>}
            </li>
          );
        })}
      </ol>

      {showEvents && (sol.timeline || []).length > 0 && (
        <ul className="m6-events">
          {[...sol.timeline].reverse().map((ev, i) => (
            <li key={i}>
              <span className="m6-event-time">
                {new Date(ev.at).toLocaleString('es-CL', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
              </span>
              <span className="m6-event-text">
                <strong>{ev.actor}</strong>
                {ev.nota ? ` — ${ev.nota}` : ''}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default OrderTimeline;
