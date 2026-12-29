// ============================================================================
// PASARELA DE PAGO — WEBPAY PLUS (TRANSBANK)  ·  Capa de integración del cliente
// ----------------------------------------------------------------------------
// Modos (VITE_PAYMENTS_MODE):
//   • 'sandbox' (por defecto): simulador interno, NO cobra nada. Sirve para probar
//     todo el flujo (pago aprobado / rechazado) sin credenciales.
//   • 'live': usa las funciones serverless /api/payments/* contra Transbank
//     (ambiente de integración o producción según TRANSBANK_ENV en Vercel).
//
// Para pasar a real SOLO hay que: (1) definir las variables de entorno en Vercel,
// (2) ejecutar setup_paso6_marketplace.sql, (3) poner VITE_PAYMENTS_MODE=live.
// Ver "plan_integracion_webpay.md" para el detalle por fases.
// ============================================================================

import {
  registerSolicitudPayment,
  registerStatementPayment,
} from './marketplaceService';
import { getPlatformPaymentConfig } from './operationsService';

const PENDING_KEY = 'gc_m6_pending_tx_v1';

export const PAYMENTS_MODE = import.meta.env.VITE_PAYMENTS_MODE === 'live' ? 'live' : 'sandbox';

export function getEffectiveWebpayMode() {
  const cfg = getPlatformPaymentConfig();
  if (import.meta.env.VITE_PAYMENTS_MODE === 'live' || cfg.webpay_mode === 'transbank_api') {
    return 'transbank_api';
  }
  if (cfg.webpay_mode === 'portal_link') {
    return 'portal_link';
  }
  return 'sandbox';
}

/** Referencias de pago soportadas: una solicitud (anticipado) o un estado de cuenta semanal. */
export function buildPaymentRef(kind, ...parts) {
  return [kind, ...parts].join('|');
}

export function parsePaymentRef(ref = '') {
  const [kind, a, b] = String(ref).split('|');
  return { kind, a, b };
}

function newBuyOrder() {
  // Transbank: máximo 26 caracteres
  return `GC${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 6).toUpperCase()}`.slice(0, 26);
}

function submitFormToWebpay(url, token) {
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = url;
  const input = document.createElement('input');
  input.type = 'hidden';
  input.name = 'token_ws';
  input.value = token;
  form.appendChild(input);
  document.body.appendChild(form);
  form.submit();
}

/**
 * Inicia un pago.
 *  - 'sandbox'      : abre el simulador interno.
 *  - 'portal_link'  : abre modal con link oficial Webpay.cl / Flow y registro de código auth.
 *  - 'transbank_api': llama /api/payments/webpay-create y redirige a Transbank (fallback controlado en Vite local).
 */
export async function startWebpayPayment({ ref, amount, description, forceMode = null }) {
  const cfg = getPlatformPaymentConfig();
  if (cfg.habilitar_webpay === false) {
    throw new Error('La pasarela de pago Webpay está temporalmente deshabilitada por Administración. Puedes usar Transferencia Bancaria.');
  }

  const buyOrder = newBuyOrder();
  const effectiveMode = forceMode || getEffectiveWebpayMode();

  if (effectiveMode === 'sandbox') {
    return { mode: 'sandbox', buyOrder, ref, amount, description, config: cfg };
  }

  if (effectiveMode === 'portal_link') {
    return { mode: 'portal_link', buyOrder, ref, amount, description, config: cfg };
  }

  const isLocalHost =
    typeof window !== 'undefined' &&
    ['localhost', '127.0.0.1'].includes(window.location.hostname);

  try {
    const resp = await fetch('/api/payments/webpay-create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        buyOrder,
        ref,
        amount: Math.round(amount),
        description,
      }),
    });
    const rawText = await resp.text();
    let data = {};
    try {
      data = JSON.parse(rawText);
    } catch {
      data = {};
    }

    if (!resp.ok || !data.token || !data.url) {
      if (isLocalHost && (resp.status === 404 || !rawText.trim().startsWith('{'))) {
        return {
          mode: 'sandbox',
          buyOrder,
          ref,
          amount,
          description,
          config: cfg,
          localApiFallback: true,
        };
      }
      throw new Error(data.error || 'No se pudo iniciar el pago con Webpay. Intenta nuevamente.');
    }

    localStorage.setItem(PENDING_KEY, JSON.stringify({ ref, amount, buyOrder, token: data.token, at: Date.now() }));
    submitFormToWebpay(data.url, data.token);
    return { mode: 'live', buyOrder };
  } catch (err) {
    if (isLocalHost) {
      return {
        mode: 'sandbox',
        buyOrder,
        ref,
        amount,
        description,
        config: cfg,
        localApiFallback: true,
      };
    }
    throw err;
  }
}

/**
 * Aplica el resultado de un pago aprobado sobre el registro correspondiente.
 * Se usa tanto desde el simulador / portal_link como desde /pago/retorno (live).
 */
export async function applyApprovedPayment({ ref, amount, auth, buyOrder, metodo = 'Webpay Plus (Transbank)', empresaNombre }) {
  const { kind, a, b } = parsePaymentRef(ref);
  if (kind === 'test') {
    return { test: true, ref, amount, auth, buyOrder, metodo };
  }
  if (kind === 'solicitud') {
    return registerSolicitudPayment(a, { metodo, auth, buyOrder, amount });
  }
  if (kind === 'estado') {
    return registerStatementPayment(a, b, { metodo, auth, buyOrder, amount, empresaNombre });
  }
  throw new Error('Referencia de pago desconocida');
}

export function getPendingTransaction() {
  try {
    return JSON.parse(localStorage.getItem(PENDING_KEY) || 'null');
  } catch {
    return null;
  }
}

export function clearPendingTransaction() {
  localStorage.removeItem(PENDING_KEY);
}
