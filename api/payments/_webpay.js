// ============================================================================
// Utilidades compartidas para las funciones serverless de Webpay Plus.
// (El prefijo "_" evita que Vercel lo exponga como ruta pública.)
//
// Variables de entorno (Vercel → Settings → Environment Variables, SIN prefijo VITE_):
//   TRANSBANK_ENV            integration (por defecto) | production
//   TRANSBANK_COMMERCE_CODE  Código de comercio (integración: 597055555532)
//   TRANSBANK_API_KEY        Llave secreta del comercio
//   PUBLIC_SITE_URL          https://guiaalacarta.cl  (para armar la URL de retorno)
//   SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY   (verificación de montos y persistencia)
// ============================================================================

const INTEGRATION_COMMERCE_CODE = '597055555532';
const INTEGRATION_API_KEY = '579B532A7440BB0C9079DED94D31EA1615BACEB56610332264630D42D0A36B1C';

export function getWebpayConfig() {
  const isProduction =
    process.env.TRANSBANK_ENV === 'production' ||
    process.env.TBK_ENVIRONMENT === 'PRODUCCION' ||
    process.env.TBK_ENVIRONMENT === 'production';
  return {
    isProduction,
    host: isProduction ? 'https://webpay3g.transbank.cl' : 'https://webpay3gint.transbank.cl',
    commerceCode:
      process.env.TRANSBANK_COMMERCE_CODE ||
      process.env.TBK_COMMERCE_CODE ||
      (isProduction ? '' : INTEGRATION_COMMERCE_CODE),
    apiKey:
      process.env.TRANSBANK_API_KEY ||
      process.env.TBK_API_KEY ||
      (isProduction ? '' : INTEGRATION_API_KEY),
    siteUrl: (process.env.PUBLIC_SITE_URL || process.env.PUBLIC_URL || '').replace(/\/$/, ''),
    returnPath: process.env.TRANSBANK_RETURN_PATH || '/api/payments/webpay-return',
  };
}

export function tbkHeaders(cfg) {
  return {
    'Tbk-Api-Key-Id': cfg.commerceCode,
    'Tbk-Api-Key-Secret': cfg.apiKey,
    'Content-Type': 'application/json',
  };
}

export const TBK_BASE_PATH = '/rswebpaytransaction/api/webpay/v1.2/transactions';

export function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function supabaseRest() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !key) return null;
  return { url, headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' } };
}

/**
 * Verifica en el SERVIDOR que el monto a cobrar coincide con el de la solicitud o estado de cuenta.
 *  - Integración: si no hay Supabase configurado se permite (solo pruebas).
 *  - Producción: si no se puede verificar, SE RECHAZA (nunca confiar en el monto del navegador).
 */
export async function verifyAmountServerSide(ref, amount, cfg) {
  const rest = supabaseRest();
  if (!rest) return !cfg.isProduction;

  const [kind, a] = String(ref).split('|');
  try {
    if (kind === 'solicitud') {
      const r = await fetch(`${rest.url}/rest/v1/solicitudes_servicio?id=eq.${encodeURIComponent(a)}&select=*`, {
        headers: rest.headers,
      });
      const rows = await r.json();
      if (!Array.isArray(rows) || rows.length === 0) return !cfg.isProduction;
      const rowTotal = Number(rows[0].total ?? rows[0].precio?.total ?? rows[0].datos?.precio?.total ?? 0);
      return (
        rowTotal === Number(amount) &&
        ['aceptada', 'aceptada_esperando_pago', 'solicitada'].includes(rows[0].estado)
      );
    }
    if (kind === 'estado') {
      const b = String(ref).split('|')[2];
      const r = await fetch(
        `${rest.url}/rest/v1/estados_cuenta_b2b?empresa_id=eq.${encodeURIComponent(a)}&semana_id=eq.${encodeURIComponent(b)}&select=total,estado`,
        { headers: rest.headers }
      );
      const rows = await r.json();
      if (!Array.isArray(rows) || rows.length === 0) return !cfg.isProduction;
      return Number(rows[0].total) === Number(amount) && rows[0].estado !== 'pagado';
    }
  } catch (e) {
    console.error('verifyAmountServerSide error', e);
  }
  return !cfg.isProduction;
}

/** Guarda la transacción en Supabase (best effort; requiere SUPABASE_SERVICE_ROLE_KEY). */
export async function persistTransaction(record) {
  const rest = supabaseRest();
  if (!rest) return false;
  try {
    const r = await fetch(`${rest.url}/rest/v1/pagos_webpay`, {
      method: 'POST',
      headers: { ...rest.headers, Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify(record),
    });
    return r.ok;
  } catch (e) {
    console.error('persistTransaction error', e);
    return false;
  }
}

/**
 * Consulta si un token_ws ya fue procesado con status = 'AUTHORIZED' en pagos_webpay
 * para garantizar idempotencia ante recargas en /api/payments/webpay-return.
 */
export async function findAuthorizedTransactionByToken(tokenWs) {
  const rest = supabaseRest();
  if (!rest || !tokenWs) return null;
  try {
    const r = await fetch(
      `${rest.url}/rest/v1/pagos_webpay?token_ws=eq.${encodeURIComponent(tokenWs)}&status=eq.AUTHORIZED&select=*&limit=1`,
      { headers: rest.headers }
    );
    if (!r.ok) return null;
    const rows = await r.json();
    return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
  } catch (e) {
    console.error('findAuthorizedTransactionByToken error', e);
    return null;
  }
}

/**
 * Actualiza directamente en el servidor el registro asociado (solicitud o estado de cuenta B2B)
 * cuando Transbank autoriza la transacción.
 */
export async function applyServerSideApprovedPayment({ ref, amount, auth, buyOrder, tokenWs }) {
  const rest = supabaseRest();
  if (!rest || !ref) return false;

  const nowISO = new Date().toISOString();
  const [kind, a, b] = String(ref).split('|');
  const pagoPayload = {
    estado: 'pagado',
    metodo: 'Webpay Plus (Transbank)',
    auth: auth || null,
    buy_order: buyOrder || null,
    token_ws: tokenWs || null,
    monto: Number(amount) || 0,
    pagado_at: nowISO,
  };

  try {
    if (kind === 'solicitud' && a) {
      const getRes = await fetch(
        `${rest.url}/rest/v1/solicitudes_servicio?id=eq.${encodeURIComponent(a)}&select=*`,
        { headers: rest.headers }
      );
      const rows = getRes.ok ? await getRes.json() : [];
      const row = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
      const prevPago = row?.pago && typeof row.pago === 'object' ? row.pago : {};
      const pago = { ...prevPago, ...pagoPayload };

      const patchPayload = {
        estado: 'confirmada',
        pago,
        updated_at: nowISO,
      };
      if (row && typeof row.datos === 'object' && row.datos !== null) {
        patchPayload.datos = {
          ...row.datos,
          estado: 'confirmada',
          pago: { ...(row.datos.pago || {}), ...pago },
          updated_at: nowISO,
        };
      } else {
        patchPayload.datos = {
          ...(row || { id: a }),
          estado: 'confirmada',
          pago,
          updated_at: nowISO,
        };
      }

      const patchRes = await fetch(
        `${rest.url}/rest/v1/solicitudes_servicio?id=eq.${encodeURIComponent(a)}`,
        {
          method: 'PATCH',
          headers: rest.headers,
          body: JSON.stringify(patchPayload),
        }
      );
      if (!patchRes.ok) {
        const fallbackRes = await fetch(
          `${rest.url}/rest/v1/solicitudes_servicio?id=eq.${encodeURIComponent(a)}`,
          {
            method: 'PATCH',
            headers: rest.headers,
            body: JSON.stringify({ estado: 'confirmada', updated_at: nowISO }),
          }
        );
        return fallbackRes.ok;
      }
      return true;
    }

    if (kind === 'estado' && a && b) {
      const empresaId = a;
      const semanaId = b;
      const statementId = `${empresaId}|${semanaId}`;
      const postRes = await fetch(`${rest.url}/rest/v1/estados_cuenta_b2b`, {
        method: 'POST',
        headers: { ...rest.headers, Prefer: 'resolution=merge-duplicates' },
        body: JSON.stringify({
          id: statementId,
          empresa_id: empresaId,
          semana_id: semanaId,
          total: Number(amount) || 0,
          estado: 'pagado',
          pago_info: pagoPayload,
          updated_at: nowISO,
        }),
      });
      if (!postRes.ok) {
        const patchRes = await fetch(
          `${rest.url}/rest/v1/estados_cuenta_b2b?id=eq.${encodeURIComponent(statementId)}`,
          {
            method: 'PATCH',
            headers: rest.headers,
            body: JSON.stringify({
              total: Number(amount) || 0,
              estado: 'pagado',
              pago_info: pagoPayload,
              updated_at: nowISO,
            }),
          }
        );
        return patchRes.ok;
      }
      return true;
    }
  } catch (e) {
    console.error('applyServerSideApprovedPayment error', e);
  }
  return false;
}
