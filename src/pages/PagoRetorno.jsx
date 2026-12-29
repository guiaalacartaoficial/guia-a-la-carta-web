import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle, XCircle } from 'lucide-react';
import { applyApprovedPayment, getPendingTransaction, clearPendingTransaction, parsePaymentRef } from '../services/paymentService';
import { formatCLP } from '../services/marketplaceService';
import { supabase } from '../services/supabase';
import SEOHead from '../components/SEOHead';
import analyticsService from '../services/analyticsService';
import '../components/Marketplace.css';

/**
 * /pago/retorno — Destino al que /api/payments/webpay-return redirige al navegador
 * una vez que Webpay Plus terminó (la confirmación con Transbank ya se hizo en el servidor).
 */
const PagoRetorno = () => {
  const [params] = useSearchParams();
  const status = params.get('status') || 'error';
  const ref = params.get('ref') || '';
  const amount = Number(params.get('amount') || 0);
  const auth = params.get('auth') || '';
  const buyOrder = params.get('buy_order') || '';
  const tokenWs = params.get('token_ws') || '';
  const [applied, setApplied] = useState(status !== 'aprobado');
  const [error, setError] = useState('');
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    done.current = true;

    // Analítica para todos los resultados de transacción Webpay Plus
    analyticsService.trackWebpayTransaction({
      token: auth || 'TBK-NO-AUTH',
      orderId: buyOrder,
      status: status === 'aprobado' ? 'AUTHORIZED' : (status === 'rechazado' ? 'REJECTED' : 'ABORTED'),
      amount: amount,
    });

    if (status !== 'aprobado') {
      clearPendingTransaction();
      return;
    }

    const pending = getPendingTransaction();
    const matches = Boolean(
      pending &&
      buyOrder &&
      ref &&
      pending.buyOrder === buyOrder &&
      pending.ref === ref &&
      (!pending.token || pending.token === tokenWs)
    );

    (async () => {
      try {
        // a) Verificar si existe registro AUTHORIZED real en pagos_webpay de Supabase
        let verifiedInSupabase = false;
        if ((buyOrder || tokenWs) && amount > 0) {
          try {
            let query = supabase
              .from('pagos_webpay')
              .select('buy_order, token_ws, session_id, amount, status')
              .eq('status', 'AUTHORIZED');

            if (tokenWs) {
              query = query.eq('token_ws', tokenWs);
            } else {
              query = query.eq('buy_order', buyOrder);
            }

            const { data: rows, error: dbErr } = await query.limit(1);
            if (!dbErr && Array.isArray(rows) && rows.length > 0) {
              const row = rows[0];
              const sameAmount = Number(row.amount) === Number(amount);
              const sameOrder = !buyOrder || row.buy_order === buyOrder;
              verifiedInSupabase = sameAmount && sameOrder;
            } else if (!dbErr && tokenWs && buyOrder) {
              const { data: rowsByOrder, error: errByOrder } = await supabase
                .from('pagos_webpay')
                .select('buy_order, token_ws, session_id, amount, status')
                .eq('status', 'AUTHORIZED')
                .eq('buy_order', buyOrder)
                .limit(1);
              if (!errByOrder && Array.isArray(rowsByOrder) && rowsByOrder.length > 0) {
                verifiedInSupabase = Number(rowsByOrder[0].amount) === Number(amount);
              }
            }
          } catch {
            verifiedInSupabase = false;
          }
        }

        // b) Si pagos_webpay no responde en entorno local sin Service Role Key, exigir estrictamente matches === true
        if (!verifiedInSupabase && !matches) {
          setError('No se pudo verificar la autenticidad de la transacción en los registros de Webpay');
          setApplied(true);
          return;
        }

        await applyApprovedPayment({ ref, amount, auth, buyOrder, metodo: 'Webpay Plus (Transbank)' });
        clearPendingTransaction();
        setApplied(true);
      } catch (e) {
        setError(e.message || 'El pago fue aprobado pero no pudimos actualizar la orden.');
        setApplied(true);
      }
    })();
  }, [status, ref, amount, auth, buyOrder, tokenWs]);

  const { kind, a } = parsePaymentRef(ref);
  const backLink = kind === 'solicitud' ? `/solicitud/${a}` : '/portal-b2b';
  const backLabel = kind === 'solicitud' ? 'Ver seguimiento de mi solicitud' : 'Volver a mi Portal B2B';

  return (
    <div className="m6-page">
      <SEOHead
        title="Confirmación de Pago Webpay Plus | Guía a la Carta"
        description="Resultado y comprobante de la transacción de pago mediante Webpay Plus para Guía a la Carta Chile."
        canonical="/pago/retorno"
      />
      <div className="container m6-container" style={{ paddingTop: 'calc(var(--nav-height, 74px) + 2.5rem)', marginTop: 0 }}>
        <div className="m6-card m6-success">
          {status === 'aprobado' && (
            <>
              <div className="m6-success-icon"><CheckCircle size={46} /></div>
              <h2>¡Pago aprobado!</h2>
              <p>Monto <strong>{formatCLP(amount)}</strong> · Autorización <strong>{auth || '—'}</strong></p>
              <p className="m6-muted">Orden de compra {buyOrder}</p>
              {!applied && <p className="m6-muted">Actualizando tu orden…</p>}
              {error && <div className="m6-alert warning"><AlertTriangle size={16} /><span>{error}</span></div>}
            </>
          )}
          {status === 'rechazado' && (
            <>
              <XCircle size={46} color="#b91c1c" />
              <h2>Pago rechazado</h2>
              <p className="m6-muted">El emisor de la tarjeta rechazó la transacción. No se realizó ningún cargo. Puedes intentar nuevamente.</p>
            </>
          )}
          {status === 'abortado' && (
            <>
              <AlertTriangle size={46} color="#d97706" />
              <h2>Pago cancelado</h2>
              <p className="m6-muted">Anulaste el pago o se agotó el tiempo en Webpay. No se realizó ningún cargo.</p>
            </>
          )}
          {!['aprobado', 'rechazado', 'abortado'].includes(status) && (
            <>
              <AlertTriangle size={46} color="#d97706" />
              <h2>No pudimos confirmar el pago</h2>
              <p className="m6-muted">Si te cargaron el monto, escríbenos a Administración con tu orden de compra y lo regularizamos.</p>
            </>
          )}
          <div className="m6-actions-center">
            <Link to={backLink} className="btn btn-primary">{backLabel}</Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PagoRetorno;
