import React, { useState } from 'react';
import {
  Building,
  ShieldCheck,
  CheckCircle,
  X,
  CreditCard,
  FileText,
  Sparkles,
  ArrowRight,
  AlertTriangle,
} from 'lucide-react';
import {
  formatRut,
  cleanRut,
  completeCompanyMigration,
} from '../services/migrationService';
import './LegacyMigration.css';

const LegacyCompanyMigrationModal = ({
  isOpen,
  company,
  onClose,
  onMigrationComplete,
}) => {
  const [rutEmpresa, setRutEmpresa] = useState(
    company?.rut_empresa ? formatRut(company.rut_empresa) : ''
  );
  const [razonSocial, setRazonSocial] = useState(
    company?.razon_social || company?.nombre_empresa || ''
  );
  const [giroComercial, setGiroComercial] = useState(
    company?.giro_comercial || 'Operador Turístico / Agencia de Viajes'
  );
  const [direccionTributaria, setDireccionTributaria] = useState(
    company?.direccion_tributaria || company?.ciudad || 'Santiago, Chile'
  );
  const [emailFacturacion, setEmailFacturacion] = useState(
    company?.email_facturacion || company?.email || ''
  );
  const [politicaAceptada, setPoliticaAceptada] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const clean = cleanRut(rutEmpresa);
    if (!clean || clean.length < 8) {
      setError('Por favor ingresa un RUT de empresa válido.');
      return;
    }
    if (!razonSocial.trim()) {
      setError('Por favor indica la Razón Social de tu empresa.');
      return;
    }
    if (!politicaAceptada) {
      setError('Debes aceptar la política de cobro semanal acumulado para continuar.');
      return;
    }

    setSaving(true);
    try {
      const empresaId = company.id;
      const result = await completeCompanyMigration(empresaId, {
        rut_empresa: rutEmpresa,
        razon_social: razonSocial.trim(),
        giro_comercial: giroComercial.trim(),
        direccion_tributaria: direccionTributaria.trim(),
        email_facturacion: emailFacturacion.trim(),
        politica_semanal_ok: true,
      });

      setSuccess(true);
      if (onMigrationComplete) onMigrationComplete(result);
    } catch {
      setError('No se pudo guardar la información. Inténtalo nuevamente.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mig-modal-overlay">
      <div className="mig-modal-card">
        {!success && (
          <button
            type="button"
            className="mig-modal-close"
            onClick={onClose}
            aria-label="Cerrar modal"
          >
            <X size={20} />
          </button>
        )}

        {success ? (
          <div className="mig-modal-success text-center">
            <div className="mig-success-badge">
              <Sparkles size={40} color="#0E5B4C" />
            </div>
            <h2>¡Cuenta B2B Habilitada para el Marketplace!</h2>
            <p>
              Tus datos tributarios ante el SII y el acuerdo de cobro semanal consolidado han sido registrados con éxito. Ahora puedes reservar y cotizar guías certificados en línea.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              style={{ padding: '0.8rem 2rem', marginTop: '1.5rem', fontWeight: 800 }}
              onClick={onClose}
            >
              Ir a Mis Operaciones B2B →
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mig-form">
            <div className="mig-header">
              <span className="mig-pill">
                <Building size={14} /> Facturación SII & Marketplace B2B
              </span>
              <h2>Actualiza los Datos Tributarios de tu Agencia</h2>
              <p>
                Para emitir tus Facturas Electrónicas SII contra servicios ejecutados y habilitar la contratación directa de guías, completa la siguiente información legal.
              </p>
            </div>

            {error && <div className="mig-alert-error">{error}</div>}

            <div className="mig-form-row-2col">
              <div className="mig-form-group">
                <label className="mig-label">RUT Empresa / Agencia *</label>
                <input
                  type="text"
                  required
                  placeholder="76.123.456-7"
                  value={rutEmpresa}
                  onChange={(e) => setRutEmpresa(formatRut(e.target.value))}
                  className="mig-input"
                />
              </div>

              <div className="mig-form-group">
                <label className="mig-label">Razón Social *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Turismo Andes SpA"
                  value={razonSocial}
                  onChange={(e) => setRazonSocial(e.target.value)}
                  className="mig-input"
                />
              </div>
            </div>

            <div className="mig-form-row-2col">
              <div className="mig-form-group">
                <label className="mig-label">Giro Comercial</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Operador Turístico / Agencia de Viajes"
                  value={giroComercial}
                  onChange={(e) => setGiroComercial(e.target.value)}
                  className="mig-input"
                />
              </div>

              <div className="mig-form-group">
                <label className="mig-label">Dirección Tributaria</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Av. Providencia 1234, Of. 601, Santiago"
                  value={direccionTributaria}
                  onChange={(e) => setDireccionTributaria(e.target.value)}
                  className="mig-input"
                />
              </div>
            </div>

            <div className="mig-form-group">
              <label className="mig-label">Correo Electrónico para Facturación Electrónica SII</label>
              <input
                type="email"
                required
                placeholder="facturas@tuempresa.cl"
                value={emailFacturacion}
                onChange={(e) => setEmailFacturacion(e.target.value)}
                className="mig-input"
              />
            </div>

            {/* ACUERDO DE COBRO SEMANAL ACUMULADO */}
            <div className="mig-policy-box">
              <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                <ShieldCheck size={22} color="#0E5B4C" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <strong style={{ color: '#0A3B31', fontSize: '0.92rem', display: 'block', marginBottom: '4px' }}>
                    Términos de Cobro Semanal Acumulado (Lunes a Lunes)
                  </strong>
                  <p style={{ margin: 0, fontSize: '0.84rem', color: '#475569', lineHeight: 1.5 }}>
                    Los servicios operados por tus guías se consolidan de lunes a domingo. El pago vence al corte del ciclo (lunes) y cuentas con <strong>3 días de holgura / gracia (hasta el jueves a las 23:59 hrs)</strong> para liquidar el estado de cuenta vía Webpay o transferencia bancaria. Al superar este plazo de gracia, la cuenta quedará temporalmente suspendida para nuevas reservas hasta regularizar el saldo pendiente.
                  </p>
                </div>
              </div>

              <label className="mig-checkbox-label">
                <input
                  type="checkbox"
                  required
                  checked={politicaAceptada}
                  onChange={(e) => setPoliticaAceptada(e.target.checked)}
                />
                <span>
                  He leído y acepto la política de cobro semanal acumulado y los términos operativos de Guía a la Carta.
                </span>
              </label>
            </div>

            <div className="mig-footer">
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                Completar Después
              </button>
              <button
                type="submit"
                disabled={saving || !politicaAceptada}
                className="btn btn-primary"
                style={{ padding: '0.8rem 1.8rem', fontWeight: 800 }}
              >
                {saving ? 'Guardando...' : '⭐ Habilitar Cuenta B2B para Marketplace'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default LegacyCompanyMigrationModal;
