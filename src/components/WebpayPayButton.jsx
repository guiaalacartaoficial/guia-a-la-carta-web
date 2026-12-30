import React, { useState } from 'react';
import { CreditCard, ShieldCheck, X, AlertTriangle, CheckCircle, ExternalLink } from 'lucide-react';
import {
  startWebpayPayment,
  applyApprovedPayment,
  PAYMENTS_MODE,
  getEffectiveWebpayMode,
} from '../services/paymentService';
import { getPlatformPaymentConfig } from '../services/operationsService';
import { formatCLP } from '../services/marketplaceService';
import './Marketplace.css';

const TEST_CARDS = [
  { id: 'ok', label: 'VISA terminada en 6623', hint: 'Tarjeta de prueba APROBADA', approved: true },
  { id: 'ko', label: 'Mastercard terminada en 0568', hint: 'Tarjeta de prueba RECHAZADA', approved: false },
];

/**
 * Botón de pago Webpay Plus reutilizable.
 *  - sandbox     : abre un simulador (no cobra nada).
 *  - portal_link : abre el portal de pago Webpay.cl / Flow configurado y registra autorización.
 *  - transbank_api: redirige a Transbank y el resultado vuelve por /pago/retorno.
 */
const WebpayPayButton = ({
  refStr,
  amount,
  description,
  label,
  empresaNombre,
  onPaid,
  onBeforeStart,
  disabled = false,
  className = 'btn btn-primary',
}) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sandbox, setSandbox] = useState(null);
  const [card, setCard] = useState('ok');
  const [authCodeInput, setAuthCodeInput] = useState('');
  const [result, setResult] = useState(null);

  const cfg = getPlatformPaymentConfig();
  const effectiveMode = getEffectiveWebpayMode();

  const handleStart = async () => {
    setError('');
    setBusy(true);
    try {
      if (typeof onBeforeStart === 'function') {
        await onBeforeStart();
      }
      const started = await startWebpayPayment({ ref: refStr, amount, description });
      if (started.mode === 'sandbox' || started.mode === 'portal_link') {
        setAuthCodeInput('');
        setSandbox(started);
      }
    } catch (e) {
      setError(e.message || 'No se pudo iniciar el pago.');
    } finally {
      setBusy(false);
    }
  };

  const handleSandboxPay = async () => {
    const selected = TEST_CARDS.find((c) => c.id === card);
    setBusy(true);
    await new Promise((r) => setTimeout(r, 900)); // simula la espera del banco
    if (!selected.approved) {
      setResult({ ok: false });
      setBusy(false);
      return;
    }
    const auth = String(Math.floor(100000 + Math.random() * 900000));
    try {
      await applyApprovedPayment({
        ref: refStr,
        amount,
        auth,
        buyOrder: sandbox.buyOrder,
        metodo: 'Webpay Plus (modo pruebas)',
        empresaNombre,
      });
      setResult({ ok: true, auth });
      if (onPaid) onPaid();
    } catch (e) {
      setError(e.message);
      setResult({ ok: false });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmPortalLinkPay = async () => {
    const cleanAuth = String(authCodeInput || '').trim() || `WP-${Math.floor(100000 + Math.random() * 900000)}`;
    setBusy(true);
    setError('');
    try {
      await applyApprovedPayment({
        ref: refStr,
        amount,
        auth: cleanAuth,
        buyOrder: sandbox.buyOrder,
        metodo: 'Portal Webpay.cl / Link Online',
        empresaNombre,
      });
      setResult({ ok: true, auth: cleanAuth });
      if (onPaid) onPaid();
    } catch (e) {
      setError(e.message || 'No se pudo registrar la confirmación de pago.');
      setResult({ ok: false });
    } finally {
      setBusy(false);
    }
  };

  const closeSandbox = () => {
    setSandbox(null);
    setResult(null);
    setError('');
  };

  return (
    <>
      <button type="button" className={className} disabled={disabled || busy} onClick={handleStart}>
        <CreditCard size={16} /> {busy && !sandbox ? 'Conectando con Webpay…' : label || `Pagar ${formatCLP(amount)} con Webpay`}
      </button>
      {error && !sandbox && <p className="m6-inline-error">{error}</p>}

      {sandbox && (
        <div className="m6-modal-overlay" onClick={closeSandbox}>
          <div className="m6-modal m6-webpay" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="m6-modal-close" onClick={closeSandbox} aria-label="Cerrar">
              <X size={18} />
            </button>

            <div className="m6-webpay-head">
              <span className="m6-webpay-logo">
                Webpay<small>{sandbox.mode === 'portal_link' ? 'Portal' : 'Plus'}</small>
              </span>
              <span className="m6-webpay-badge">
                <ShieldCheck size={13} />{' '}
                {sandbox.mode === 'portal_link'
                  ? 'LINK OFICIAL'
                  : (cfg.webpay_env === 'production' || PAYMENTS_MODE === 'live') && !sandbox.localApiFallback
                    ? 'PRODUCCIÓN'
                    : 'INTEGRACIÓN / PRUEBAS'}
              </span>
            </div>

            {!result ? (
              sandbox.mode === 'portal_link' ? (
                <>
                  <div className="m6-webpay-amount">
                    <span>Total a pagar a {(sandbox.config || cfg).razon_social || 'Guía a la Carta'}</span>
                    <strong>{formatCLP(amount)}</strong>
                    <small>{description}</small>
                    <small>Orden de compra {sandbox.buyOrder}</small>
                  </div>

                  <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 12px', fontSize: '0.8rem', color: '#334155', marginBottom: '12px' }}>
                    <strong>Paso 1:</strong> Abre el portal oficial de pago en una nueva pestaña y completa el pago por <strong>{formatCLP(amount)}</strong>.
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '14px' }}>
                    {(sandbox.config || cfg).link_pago_online && (
                      <a
                        href={(sandbox.config || cfg).link_pago_online}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-primary m6-full"
                        style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', textDecoration: 'none' }}
                      >
                        <ExternalLink size={15} /> Ir a Portal Webpay.cl / Pago Online ↗
                      </a>
                    )}
                    {(sandbox.config || cfg).link_pago_alternativo && (
                      <a
                        href={(sandbox.config || cfg).link_pago_alternativo}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-outline m6-full"
                        style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', textDecoration: 'none' }}
                      >
                        <ExternalLink size={15} /> Abrir Link Alternativo (Flow / Khipu) ↗
                      </a>
                    )}
                  </div>

                  <div style={{ marginBottom: '12px' }}>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '5px', color: '#0A3B31' }}>
                      Paso 2: Código de Autorización / N° Comprobante Webpay
                    </label>
                    <input
                      type="text"
                      value={authCodeInput}
                      onChange={(e) => setAuthCodeInput(e.target.value)}
                      placeholder="Ej: 482910 (opcional para generar comprobante)"
                      style={{ width: '100%', padding: '9px 11px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '16px', boxSizing: 'border-box' }}
                    />
                  </div>

                  {error && <p className="m6-inline-error">{error}</p>}

                  <button type="button" className="btn btn-primary m6-full" disabled={busy} onClick={handleConfirmPortalLinkPay}>
                    {busy ? 'Registrando pago…' : `Confirmar Pago Realizado (${formatCLP(amount)})`}
                  </button>
                </>
              ) : (
                <>
                  <div className="m6-webpay-amount">
                    <span>Total a pagar · {(sandbox.config || cfg).razon_social || 'Guía a la Carta SpA'}</span>
                    <strong>{formatCLP(amount)}</strong>
                    <small>{description}</small>
                    <small>
                      Orden {sandbox.buyOrder} · Comercio {(sandbox.config || cfg).webpay_commerce_code || '597055555532'} (
                      {(sandbox.config || cfg).webpay_env === 'production' ? 'Producción' : 'Integración'})
                    </small>
                  </div>

                  <div className="m6-webpay-warning">
                    <AlertTriangle size={15} />{' '}
                    {sandbox.localApiFallback
                      ? 'Servidor local Vite: ruta /api/payments/webpay-create simulada con tus credenciales configuradas.'
                      : effectiveMode === 'sandbox'
                        ? 'Simulador interno configurado por Administración: no se realiza ningún cobro real.'
                        : 'Ambiente de pruebas activo.'}
                  </div>

                  <div className="m6-webpay-cards">
                    {TEST_CARDS.map((c) => (
                      <label key={c.id} className={`m6-webpay-card ${card === c.id ? 'active' : ''}`}>
                        <input type="radio" name="tbk-card" checked={card === c.id} onChange={() => setCard(c.id)} />
                        <div>
                          <strong>{c.label}</strong>
                          <small>{c.hint}</small>
                        </div>
                      </label>
                    ))}
                  </div>

                  <button type="button" className="btn btn-primary m6-full" disabled={busy} onClick={handleSandboxPay}>
                    {busy ? 'Procesando pago…' : `Pagar ${formatCLP(amount)}`}
                  </button>
                </>
              )
            ) : result.ok ? (
              <div className="m6-webpay-result ok">
                <CheckCircle size={44} />
                <h3>¡Pago aprobado!</h3>
                <p>Código de autorización <strong>{result.auth}</strong></p>
                <button type="button" className="btn btn-primary m6-full" onClick={closeSandbox}>
                  Continuar
                </button>
              </div>
            ) : (
              <div className="m6-webpay-result ko">
                <AlertTriangle size={44} />
                <h3>Pago rechazado</h3>
                <p>{error || 'La tarjeta fue rechazada por el emisor. Puedes intentar con otro medio de pago.'}</p>
                <button type="button" className="btn btn-outline m6-full" onClick={() => setResult(null)}>
                  Volver a intentar
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};

export default WebpayPayButton;
