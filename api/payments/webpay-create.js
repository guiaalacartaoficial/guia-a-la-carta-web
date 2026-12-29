// POST /api/payments/webpay-create
// Crea la transacción en Webpay Plus y devuelve { token, url } para redirigir al usuario.
import { getWebpayConfig, tbkHeaders, TBK_BASE_PATH, sendJson, verifyAmountServerSide } from './_webpay.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Método no permitido' });

  const { buyOrder, ref, amount, description } = req.body || {};
  const cfg = getWebpayConfig();
  if (!cfg.commerceCode || !cfg.apiKey) {
    return sendJson(res, 503, { error: 'Webpay no está configurado en el servidor (faltan credenciales).' });
  }

  const monto = Math.round(Number(amount));
  if (!buyOrder || !ref || !Number.isInteger(monto) || monto <= 0) {
    return sendJson(res, 400, { error: 'Datos de pago inválidos.' });
  }

  const montoOk = await verifyAmountServerSide(ref, monto, cfg);
  if (!montoOk) {
    return sendJson(res, 409, { error: 'El monto no coincide con la orden registrada o la orden no está disponible para pago.' });
  }

  const origin = cfg.siteUrl || `https://${req.headers.host}`;
  const rawReturnPath = String(cfg.returnPath || '/api/payments/webpay-return');
  const finalReturnUrl = /^https?:\/\//i.test(rawReturnPath)
    ? rawReturnPath
    : `${origin}${rawReturnPath.startsWith('/') ? '' : '/'}${rawReturnPath}`;

  try {
    const tbk = await fetch(`${cfg.host}${TBK_BASE_PATH}`, {
      method: 'POST',
      headers: tbkHeaders(cfg),
      body: JSON.stringify({
        buy_order: String(buyOrder).slice(0, 26),
        session_id: String(ref).slice(0, 61),
        amount: monto,
        return_url: finalReturnUrl,
      }),
    });
    const data = await tbk.json();
    if (!tbk.ok || !data.token) {
      console.error('Webpay create error', data);
      return sendJson(res, 502, { error: 'Transbank rechazó la creación de la transacción.' });
    }
    return sendJson(res, 200, { token: data.token, url: data.url, description });
  } catch (e) {
    console.error('Webpay create exception', e);
    return sendJson(res, 502, { error: 'No se pudo contactar a Transbank.' });
  }
}
