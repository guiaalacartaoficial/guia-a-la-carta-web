import React, { useState, useEffect, useRef } from 'react';
import { CheckCircle, AlertTriangle, FileText, ExternalLink } from 'lucide-react';
import { supabase } from '../../services/supabase';
import { saveUnifiedSession } from '../../services/authService';
import { checkCompanyMigrationStatus } from '../../services/migrationService';

const EmpresaContratoSection = ({
  empresaUser,
  setEmpresaUser,
  companyMigrationStatus,
  setCompanyMigrationStatus,
  setCompanyMigrationModalOpen,
}) => {
  const [contractSignForm, setContractSignForm] = useState({
    nombre: '',
    rut: '',
    cargo: 'Representante Legal',
    aceptado: false,
  });
  const [signingContract, setSigningContract] = useState(false);
  const [signatureHasStroke, setSignatureHasStroke] = useState(false);
  const signatureCanvasRef = useRef(null);
  const isDrawingSignatureRef = useRef(false);

  // Sincronizar contrato PDF y firma electrónica cuando se abre Acuerdo Marketplace
  useEffect(() => {
    if (!empresaUser?.id) return;
    const isDemo = String(empresaUser.id).startsWith('demo-');
    if (isDemo) {
      try {
        const raw = localStorage.getItem(`gac_demo_contrato_firma_${empresaUser.id}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.contrato_firmado_at && !empresaUser.contrato_firmado_at) {
            setEmpresaUser((prev) => ({ ...prev, ...parsed }));
          }
        }
      } catch {
        // ignore
      }
      return;
    }

    let cancelled = false;
    const contractFullCols =
      'contrato_pdf_url, contrato_pdf_nombre, contrato_pdf_subido_at, contrato_firmado_at, contrato_firmante_nombre, contrato_firmante_rut, contrato_firmante_cargo, contrato_firma_data_url';
    const contractAnonCols =
      'contrato_pdf_nombre, contrato_pdf_subido_at, contrato_firmado_at, contrato_firmante_nombre, contrato_firmante_rut, contrato_firmante_cargo';

    (async () => {
      let { data, error: contractErr } = await supabase
        .from('empresas')
        .select(contractFullCols)
        .eq('id', empresaUser.id)
        .maybeSingle();

      if (contractErr) {
        const fallbackRes = await supabase
          .from('empresas')
          .select(contractAnonCols)
          .eq('id', empresaUser.id)
          .maybeSingle();
        data = fallbackRes.data;
      }

      if (!cancelled && data) {
        setEmpresaUser((prev) => {
          if (
            prev?.contrato_pdf_url === data.contrato_pdf_url &&
            prev?.contrato_firmado_at === data.contrato_firmado_at &&
            prev?.contrato_pdf_nombre === data.contrato_pdf_nombre
          ) {
            return prev;
          }
          const merged = { ...prev, ...data };
          saveUnifiedSession({ ...merged, role: 'empresa' });
          return merged;
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [empresaUser?.id]);

  const getCanvasPoint = (e, canvas) => {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const startSignatureDraw = (e) => {
    const canvas = signatureCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const pt = getCanvasPoint(e, canvas);
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0A3B31';
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    isDrawingSignatureRef.current = true;
    setSignatureHasStroke(true);
  };

  const moveSignatureDraw = (e) => {
    if (!isDrawingSignatureRef.current) return;
    const canvas = signatureCanvasRef.current;
    if (!canvas) return;
    if (e.cancelable) e.preventDefault();
    const ctx = canvas.getContext('2d');
    const pt = getCanvasPoint(e, canvas);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const endSignatureDraw = () => {
    isDrawingSignatureRef.current = false;
  };

  const clearSignatureCanvas = () => {
    const canvas = signatureCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setSignatureHasStroke(false);
  };

  const handleSignEmpresaContract = async (e) => {
    e.preventDefault();
    if (!empresaUser) return;
    if (!contractSignForm.nombre.trim() || !contractSignForm.rut.trim()) {
      alert('Completa tu nombre completo y RUT del firmante.');
      return;
    }
    if (!signatureHasStroke || !signatureCanvasRef.current) {
      alert('Por favor dibuja tu firma digital en el recuadro antes de confirmar.');
      return;
    }
    if (!contractSignForm.aceptado) {
      alert('Debes confirmar que leíste íntegramente el contrato PDF.');
      return;
    }

    setSigningContract(true);
    try {
      const nowIso = new Date().toISOString();
      const firmaDataUrl = signatureCanvasRef.current.toDataURL('image/png');
      const signaturePayload = {
        contrato_firmado_at: nowIso,
        contrato_firmante_nombre: contractSignForm.nombre.trim(),
        contrato_firmante_rut: contractSignForm.rut.trim(),
        contrato_firmante_cargo: (contractSignForm.cargo || 'Representante Legal').trim(),
        contrato_firma_data_url: firmaDataUrl,
        terminos_aceptados_at: empresaUser.terminos_aceptados_at || nowIso,
        acuerdo_semanal_aceptado_at: empresaUser.acuerdo_semanal_aceptado_at || nowIso,
      };

      const isDemo = String(empresaUser.id).startsWith('demo-');
      if (isDemo) {
        try {
          localStorage.setItem(
            `gac_demo_contrato_firma_${empresaUser.id}`,
            JSON.stringify(signaturePayload)
          );
        } catch {
          // ignore storage quota
        }
      } else {
        const { error } = await supabase
          .from('empresas')
          .update(signaturePayload)
          .eq('id', empresaUser.id);
        if (error) throw error;
      }

      const updatedEmpresa = { ...empresaUser, ...signaturePayload };
      setEmpresaUser(updatedEmpresa);
      saveUnifiedSession({ role: 'empresa', user: updatedEmpresa });
      setCompanyMigrationStatus(checkCompanyMigrationStatus(updatedEmpresa));
      alert('✅ Contrato comercial firmado electrónicamente con éxito.');
    } catch (err) {
      console.error('Error al firmar contrato online:', err);
      alert('No se pudo guardar la firma electrónica: ' + (err.message || 'Intenta nuevamente.'));
    } finally {
      setSigningContract(false);
    }
  };

  const isDemoEmpresa = String(empresaUser.id).startsWith('demo-');
  const hasRealPdf = Boolean(empresaUser.contrato_pdf_url);
  const canReadAndSign = hasRealPdf || isDemoEmpresa;

  return (
    <section
      className="portal-full-width-section"
      style={{
        padding: '1.75rem',
        borderLeft: `4px solid ${companyMigrationStatus?.completo ? '#0E5B4C' : '#d97706'}`,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '1.25rem',
          flexWrap: 'wrap',
          marginBottom: '1.5rem',
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '4px 12px',
                borderRadius: '999px',
                fontSize: '0.78rem',
                fontWeight: 800,
                background: companyMigrationStatus?.completo ? '#dcfce7' : '#fef3c7',
                color: companyMigrationStatus?.completo ? '#166534' : '#92400e',
              }}
            >
              {companyMigrationStatus?.completo ? (
                <>
                  <CheckCircle size={14} /> Acuerdo Marketplace B2B Activo
                </>
              ) : (
                <>
                  <AlertTriangle size={14} /> Ficha al {companyMigrationStatus?.porcentaje || 0}% · Pendiente de Acuerdo
                </>
              )}
            </span>
            {(empresaUser.terminos_aceptados_at || empresaUser.acuerdo_semanal_aceptado_at) && (
              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                Aceptado el{' '}
                {new Date(
                  empresaUser.terminos_aceptados_at || empresaUser.acuerdo_semanal_aceptado_at
                ).toLocaleDateString('es-CL')}
              </span>
            )}
          </div>

          <h3 style={{ margin: '0 0 0.4rem', color: '#0A3B31', fontSize: '1.2rem' }}>
            Contrato de Mutuo Acuerdo
          </h3>
          <p style={{ margin: 0, color: '#475569', fontSize: '0.9rem', lineHeight: 1.55 }}>
            Habilita la contratación directa de guías certificados, facturación consolidada lunes a lunes (con 3 días de gracia), emisión de DTE ante el SII y protocolo de protección operativa (&lt;48h).
          </p>
        </div>

        <button
          type="button"
          className="btn-portal-submit"
          style={{ width: 'auto', marginTop: 0, padding: '0.7rem 1.35rem', whiteSpace: 'nowrap' }}
          onClick={() => setCompanyMigrationModalOpen(true)}
        >
          <FileText size={15} />{' '}
          {companyMigrationStatus?.completo
            ? 'Ver / Actualizar Acuerdo Marketplace →'
            : 'Completar Datos y Firmar Acuerdo →'}
        </button>
      </div>

      <div className="b2b-form-3col" style={{ gap: '1rem' }}>
        <div style={{ padding: '1rem', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
          <strong style={{ display: 'block', color: '#0A3B31', marginBottom: '4px', fontSize: '0.88rem' }}>
            Facturación Consolidada
          </strong>
          <span style={{ fontSize: '0.82rem', color: '#475569', lineHeight: 1.45 }}>
            Ciclo semanal de lunes a lunes con emisión de Factura Electrónica SII y 3 días hábiles de gracia.
          </span>
        </div>
        <div style={{ padding: '1rem', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
          <strong style={{ display: 'block', color: '#0A3B31', marginBottom: '4px', fontSize: '0.88rem' }}>
            Protección Operativa (&lt;48h)
          </strong>
          <span style={{ fontSize: '0.82rem', color: '#475569', lineHeight: 1.45 }}>
            Respaldo de reemplazo ante contingencias y trazabilidad completa mediante Orden de Servicio PDF.
          </span>
        </div>
        <div style={{ padding: '1rem', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
          <strong style={{ display: 'block', color: '#0A3B31', marginBottom: '4px', fontSize: '0.88rem' }}>
            Datos Tributarios DTE
          </strong>
          <span style={{ fontSize: '0.82rem', color: '#475569', lineHeight: 1.45 }}>
            Puedes actualizar tu RUT, razón social y correo de facturación en la pestaña Perfil de Empresa.
          </span>
        </div>
      </div>

      {/* BLOQUE 2: VISOR DE CONTRATO PDF + FIRMA ELECTRÓNICA ONLINE */}
      <div style={{ marginTop: '1.75rem', borderTop: '1px solid #e2e8f0', paddingTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <div>
            <h4 style={{ margin: '0 0 4px 0', color: '#0A3B31', fontSize: '1.05rem' }}>
              Documento Contractual en PDF
            </h4>
            <span style={{ fontSize: '0.83rem', color: '#64748b' }}>
              {hasRealPdf
                ? `Archivo cargado por Administración: ${empresaUser.contrato_pdf_nombre || 'Contrato_Comercial_B2B.pdf'}`
                : isDemoEmpresa
                  ? 'Vista previa interactiva del Contrato Comercial B2B (Modo Demostración)'
                  : 'El administrador cargará tu contrato personalizado en formato PDF para lectura y firma online.'}
            </span>
          </div>

          {hasRealPdf && (
            <a
              href={empresaUser.contrato_pdf_url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-portal-outline"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', textDecoration: 'none' }}
            >
              <ExternalLink size={14} /> Abrir / Descargar PDF
            </a>
          )}
        </div>

        {hasRealPdf ? (
          <iframe
            src={empresaUser.contrato_pdf_url}
            title="Contrato Comercial B2B PDF"
            style={{
              width: '100%',
              height: 'min(520px, 65dvh)',
              border: '1px solid #cbd5e1',
              borderRadius: '12px',
              background: '#f8fafc',
            }}
          />
        ) : isDemoEmpresa ? (
          <div
            style={{
              border: '1px solid #cbd5e1',
              borderRadius: '12px',
              background: '#ffffff',
              padding: '1.75rem 2rem',
              maxHeight: '360px',
              overflowY: 'auto',
              boxShadow: 'inset 0 1px 4px rgba(15,23,42,0.05)',
              color: '#1e293b',
              fontSize: '0.88rem',
              lineHeight: 1.65,
            }}
          >
            <div style={{ borderBottom: '2px solid #0A3B31', paddingBottom: '0.75rem', marginBottom: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <strong style={{ color: '#0A3B31', fontSize: '1rem' }}>
                CONTRATO DE PRESTACIÓN DE SERVICIOS MARKETPLACE B2B — GUÍA A LA CARTA
              </strong>
              <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700 }}>
                DOCUMENTO PDF DE MUESTRA
              </span>
            </div>
            <p>
              Entre <strong>Guía a la Carta SpA</strong> y <strong>{empresaUser.nombre_empresa}</strong> (RUT {empresaUser.rut_empresa || '76.123.456-7'}), se acuerdan las condiciones comerciales para la contratación de guías de turismo certificados a través de la plataforma B2B.
            </p>
            <p>
              <strong>PRIMERO (Objeto y Alcance):</strong> La Agencia podrá buscar, solicitar y contratar guías certificados (Junior, Full, Senior) y experiencias publicadas en Tienda mediante Órdenes de Servicio trazables.
            </p>
            <p>
              <strong>SEGUNDO (Facturación Semanal Consolidada):</strong> Los servicios ejecutados se consolidarán semanalmente de lunes a lunes, emitiéndose la Factura Electrónica SII (DTE) correspondiente con un plazo de 3 días hábiles para su liquidación vía Webpay Plus o transferencia bancaria verificada.
            </p>
            <p>
              <strong>TERCERO (Protección Operativa y No Evasión):</strong> Toda coordinación con el guía asignado se realizará dentro de los canales oficiales de la plataforma, contando con respaldo de reemplazo operativo en contingencias (&lt;48h).
            </p>
          </div>
        ) : (
          <div
            className="cp-section-pad"
            style={{
              borderRadius: '12px',
              background: '#f8fafc',
              border: '1px dashed #cbd5e1',
              textAlign: 'center',
              color: '#64748b',
              fontSize: '0.9rem',
            }}
          >
            📄 Tu contrato comercial en PDF aún no ha sido cargado desde el Panel de Administración. Apenas esté disponible podrás visualizarlo y firmarlo online en esta sección.
          </div>
        )}

        {/* BLOQUE DE FIRMA ELECTRÓNICA ONLINE */}
        {empresaUser.contrato_firmado_at ? (
          <div
            style={{
              padding: '1.25rem 1.5rem',
              borderRadius: '12px',
              background: '#f0fdf4',
              border: '1px solid #bbf7d0',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '1.25rem',
              flexWrap: 'wrap',
            }}
          >
            <div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#166534', fontWeight: 800, fontSize: '0.92rem', marginBottom: '6px' }}>
                <CheckCircle size={16} /> Contrato Firmado Electrónicamente
              </div>
              <div style={{ fontSize: '0.84rem', color: '#334155', lineHeight: 1.5 }}>
                <div>
                  <strong>Firmante:</strong> {empresaUser.contrato_firmante_nombre} ({empresaUser.contrato_firmante_cargo || 'Representante Legal'})
                </div>
                <div>
                  <strong>RUT Firmante:</strong> {empresaUser.contrato_firmante_rut} · <strong>Fecha:</strong>{' '}
                  {new Date(empresaUser.contrato_firmado_at).toLocaleString('es-CL')}
                </div>
              </div>
            </div>
            {empresaUser.contrato_firma_data_url && (
              <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '0.5rem 0.75rem', textAlign: 'center' }}>
                <img
                  src={empresaUser.contrato_firma_data_url}
                  alt="Firma electrónica registrada"
                  style={{ maxHeight: '68px', maxWidth: '200px', display: 'block' }}
                />
                <span style={{ fontSize: '0.7rem', color: '#64748b' }}>Firma digital registrada</span>
              </div>
            )}
          </div>
        ) : (
          canReadAndSign && (
            <form
              onSubmit={handleSignEmpresaContract}
              style={{
                padding: '1.4rem 1.5rem',
                borderRadius: '12px',
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
              }}
            >
              <h4 style={{ margin: '0 0 0.35rem 0', color: '#0A3B31', fontSize: '1rem' }}>
                Firma Electrónica Online del Contrato
              </h4>
              <p style={{ margin: '0 0 1rem 0', fontSize: '0.84rem', color: '#64748b' }}>
                Ingresa los datos del representante legal y dibuja tu firma digital para validar el contrato en línea.
              </p>

              <div className="b2b-form-3col" style={{ marginBottom: '1rem' }}>
                <div className="form-group-portal">
                  <label>Nombre Completo del Firmante *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej: Rodrigo Andrés Vega"
                    value={contractSignForm.nombre}
                    onChange={(e) =>
                      setContractSignForm({ ...contractSignForm, nombre: e.target.value })
                    }
                  />
                </div>
                <div className="form-group-portal">
                  <label>RUT del Firmante *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej: 15.234.567-8"
                    value={contractSignForm.rut}
                    onChange={(e) =>
                      setContractSignForm({ ...contractSignForm, rut: e.target.value })
                    }
                  />
                </div>
                <div className="form-group-portal">
                  <label>Cargo</label>
                  <input
                    type="text"
                    placeholder="Representante Legal"
                    value={contractSignForm.cargo}
                    onChange={(e) =>
                      setContractSignForm({ ...contractSignForm, cargo: e.target.value })
                    }
                  />
                </div>
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0A3B31' }}>
                    Dibuja tu firma aquí *
                  </label>
                  <button
                    type="button"
                    onClick={clearSignatureCanvas}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#0E5B4C',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                      textDecoration: 'underline',
                    }}
                  >
                    Limpiar firma
                  </button>
                </div>
                <canvas
                  ref={signatureCanvasRef}
                  width={520}
                  height={140}
                  onMouseDown={startSignatureDraw}
                  onMouseMove={moveSignatureDraw}
                  onMouseUp={endSignatureDraw}
                  onMouseLeave={endSignatureDraw}
                  onTouchStart={startSignatureDraw}
                  onTouchMove={moveSignatureDraw}
                  onTouchEnd={endSignatureDraw}
                  style={{
                    width: '100%',
                    maxWidth: '520px',
                    height: '140px',
                    background: '#ffffff',
                    border: '1.5px dashed #94a3b8',
                    borderRadius: '10px',
                    cursor: 'crosshair',
                    touchAction: 'none',
                    display: 'block',
                  }}
                />
              </div>

              <label style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '0.84rem', color: '#334155', marginBottom: '1rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={contractSignForm.aceptado}
                  onChange={(e) =>
                    setContractSignForm({ ...contractSignForm, aceptado: e.target.checked })
                  }
                  style={{ marginTop: '3px' }}
                />
                <span>
                  Declaro haber leído íntegramente el contrato en PDF y lo firmo electrónicamente en representación de <strong>{empresaUser.nombre_empresa}</strong>.
                </span>
              </label>

              <button
                type="submit"
                className="btn-portal-submit"
                style={{ width: 'auto', minWidth: 'min(230px, 100%)', marginTop: 0 }}
                disabled={signingContract}
              >
                {signingContract ? 'Registrando firma...' : 'Firmar Contrato Online →'}
              </button>
            </form>
          )
        )}
      </div>
    </section>
  );
};

export default EmpresaContratoSection;
