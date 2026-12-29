// GET|POST /api/payments/webpay-return
// Webpay redirige aquí al terminar. Confirma (commit) la transacción en el servidor y
// luego redirige al navegador a /pago/retorno con el resultado.
//   Flujo normal : llega token_ws            -> commit -> aprobado / rechazado
//   Usuario anula: llega TBK_TOKEN (sin token_ws) -> abortado
import {
  getWebpayConfig,
  tbkHeaders,
  TBK_BASE_PATH,
  persistTransaction,
  findAuthorizedTransactionByToken,
  applyServerSideApprovedPayment,
} from './_webpay.js';

function readParams(req) {
  const fromQuery = req.query || {};
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  return { ...fromQuery, ...body };
}

function redirect(res, location) {
  res.statusCode = 303;
  res.setHeader('Location', location);
  res.setHeader('Cache-Control', 'no-store');
  res.end();
}

export default async function handler(req, res) {
  const cfg = getWebpayConfig();
  const origin = cfg.siteUrl || `https://${req.headers.host}`;
  const p = readParams(req);
  const back = (params) => redirect(res, `${origin}/pago/retorno?${new URLSearchParams(params).toString()}`);

  // Pago anulado por el usuario o tiempo agotado
  if (!p.token_ws && (p.TBK_TOKEN || p.TBK_ORDEN_COMPRA)) {
    return back({ status: 'abortado', buy_order: p.TBK_ORDEN_COMPRA || '', ref: p.TBK_ID_SESION || '' });
  }
  if (!p.token_ws) return back({ status: 'error' });

  try {
    // Idempotencia: si este token_ws ya fue autorizado previamente, reutilizar sus datos sin re-ejecutar PUT
    const existingTx = await findAuthorizedTransactionByToken(p.token_ws);
    if (existingTx) {
      return back({
        status: 'aprobado',
        buy_order: existingTx.buy_order || '',
        ref: existingTx.session_id || '',
        amount: existingTx.amount || '',
        auth: existingTx.authorization_code || '',
        card: existingTx.card_number || '',
        type: existingTx.payment_type_code || '',
        token_ws: p.token_ws,
      });
    }

    const tbk = await fetch(`${cfg.host}${TBK_BASE_PATH}/${encodeURIComponent(p.token_ws)}`, {
      method: 'PUT',
      headers: tbkHeaders(cfg),
    });
    const data = await tbk.json();
    const aprobado = tbk.ok && data.status === 'AUTHORIZED' && Number(data.response_code) === 0;

    const [refKind, refId] = String(data.session_id || '').split('|');
    await persistTransaction({
      buy_order: data.buy_order,
      session_id: data.session_id || '',
      token_ws: p.token_ws,
      amount: data.amount,
      ref_tipo: refKind || 'solicitud',
      ref_id: refId || data.session_id || '',
      status: aprobado ? 'AUTHORIZED' : 'FAILED',
      authorization_code: data.authorization_code || null,
      payment_type_code: data.payment_type_code || null,
      shares_number: data.installments_number ?? 0,
      card_number: data.card_detail?.card_number || null,
      transbank_response: data,
      paid_at: aprobado ? new Date().toISOString() : null,
    });

    if (aprobado) {
      await applyServerSideApprovedPayment({
        ref: data.session_id || '',
        amount: data.amount,
        auth: data.authorization_code || null,
        buyOrder: data.buy_order || '',
        tokenWs: p.token_ws,
      });
    }

    return back({
      status: aprobado ? 'aprobado' : 'rechazado',
      buy_order: data.buy_order || '',
      ref: data.session_id || '',
      amount: data.amount || '',
      auth: data.authorization_code || '',
      card: data.card_detail?.card_number || '',
      type: data.payment_type_code || '',
      token_ws: p.token_ws,
    });
  } catch (e) {
    console.error('Webpay commit exception', e);
    return back({ status: 'error' });
  }
}
