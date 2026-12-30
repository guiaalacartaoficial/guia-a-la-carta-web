import React, { useState, useEffect, useRef } from 'react';
import {
  CheckCircle,
  AlertCircle,
  FileText,
} from 'lucide-react';
import { supabase } from '../../services/supabase';

const GuiaContratoSection = ({
  guideData,
  setGuideData = () => {},
  isStudent = false,
  migrationStatus = null,
  setMigrationModalOpen = () => {},
  addToast = () => {},
}) => {
  const [guideContractSignForm, setGuideContractSignForm] = useState({
    nombre: '',
    rut: '',
    cargo: 'Guía Titular / Prestador',
    aceptado: false,
  });
  const [signingGuideContract, setSigningGuideContract] = useState(false);
  const [guideSignatureHasStroke, setGuideSignatureHasStroke] = useState(false);
  const guideSignatureCanvasRef = useRef(null);
  const isDrawingGuideSigRef = useRef(false);

  const getGuideCanvasPoint = (e, canvas) => {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const startGuideSigDraw = (e) => {
    const canvas = guideSignatureCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const pt = getGuideCanvasPoint(e, canvas);
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0A3B31';
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    isDrawingGuideSigRef.current = true;
    setGuideSignatureHasStroke(true);
  };

  const moveGuideSigDraw = (e) => {
    if (!isDrawingGuideSigRef.current) return;
    const canvas = guideSignatureCanvasRef.current;
    if (!canvas) return;
    if (e.cancelable) e.preventDefault();
    const ctx = canvas.getContext('2d');
    const pt = getGuideCanvasPoint(e, canvas);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const endGuideSigDraw = () => {
    isDrawingGuideSigRef.current = false;
  };

  const clearGuideSigCanvas = () => {
    const canvas = guideSignatureCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setGuideSignatureHasStroke(false);
  };

  const handleSignGuideContract = async (e) => {
    e.preventDefault();
    if (!guideData?.original_id) return;
    if (!guideContractSignForm.nombre.trim() || !guideContractSignForm.rut.trim()) {
      addToast('Completa tu nombre completo y RUT antes de firmar.', 'error');
      return;
    }
    if (!guideSignatureHasStroke || !guideSignatureCanvasRef.current) {
      addToast('Por favor dibuja tu firma digital en el recuadro.', 'error');
      return;
    }
    if (!guideContractSignForm.aceptado) {
      addToast('Debes confirmar que leíste el contrato en PDF.', 'error');
      return;
    }

    setSigningGuideContract(true);
    try {
      const nowIso = new Date().toISOString();
      const firmaDataUrl = guideSignatureCanvasRef.current.toDataURL('image/png');
      const signaturePayload = {
        contrato_firmado_at: nowIso,
        contrato_firmante_nombre: guideContractSignForm.nombre.trim(),
        contrato_firmante_rut: guideContractSignForm.rut.trim(),
        contrato_firmante_cargo: (
          guideContractSignForm.cargo || (isStudent ? 'Estudiante / Guía Junior' : 'Guía PRO')
        ).trim(),
        contrato_firma_data_url: firmaDataUrl,
      };

      const isDemo = String(guideData.original_id).startsWith('demo-');
      if (isDemo) {
        try {
          localStorage.setItem(
            `gac_demo_guia_contrato_firma_${guideData.original_id}`,
            JSON.stringify(signaturePayload)
          );
        } catch {
          // ignore
        }
      } else {
        const tableName = isStudent ? 'postulaciones_estudiantes' : 'postulaciones_guias';
        const { error } = await supabase
          .from(tableName)
          .update(signaturePayload)
          .eq('id', guideData.original_id);
        if (error) throw error;
      }

      setGuideData((prev) => ({
        ...prev,
        ...signaturePayload,
        raw: { ...(prev?.raw || {}), ...signaturePayload },
      }));
      addToast('✅ Contrato de Mutuo Acuerdo firmado electrónicamente.', 'success');
    } catch (err) {
      console.error('Error firmando contrato guía:', err);
      addToast('No se pudo guardar la firma electrónica: ' + (err.message || 'Intenta nuevamente.'), 'error');
    } finally {
      setSigningGuideContract(false);
    }
  };

  useEffect(() => {
    if (!guideData?.original_id) return;
    const isDemo = String(guideData.original_id).startsWith('demo-');
    if (isDemo) {
      try {
        const raw = localStorage.getItem(`gac_demo_guia_contrato_firma_${guideData.original_id}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.contrato_firmado_at && !guideData?.raw?.contrato_firmado_at) {
            setGuideData((prev) => ({
              ...prev,
              ...parsed,
              raw: { ...(prev?.raw || {}), ...parsed },
            }));
          }
        }
      } catch {
        // ignore
      }
      return;
    }

    let cancelled = false;
    const tableName = isStudent ? 'postulaciones_estudiantes' : 'postulaciones_guias';
    (async () => {
      try {
        const contractFullCols =
          'contrato_pdf_url, contrato_pdf_nombre, contrato_pdf_subido_at, contrato_firmado_at, contrato_firmante_nombre, contrato_firmante_rut, contrato_firmante_cargo, contrato_firma_data_url';
        const contractAnonCols =
          'contrato_pdf_nombre, contrato_pdf_subido_at, contrato_firmado_at, contrato_firmante_nombre, contrato_firmante_rut, contrato_firmante_cargo';

        let { data, error: contractErr } = await supabase
          .from(tableName)
          .select(contractFullCols)
          .eq('id', guideData.original_id)
          .maybeSingle();

        if (contractErr) {
          const fallbackRes = await supabase
            .from(tableName)
            .select(contractAnonCols)
            .eq('id', guideData.original_id)
            .maybeSingle();
          data = fallbackRes.data;
        }

        let resolvedData = data ? { ...data } : {};

        if (!resolvedData.contrato_pdf_url) {
          const { data: genericRow } = await supabase
            .from('postulaciones_guias')
            .select('contrato_pdf_url, contrato_pdf_nombre, contrato_pdf_subido_at')
            .not('contrato_pdf_url', 'is', null)
            .order('contrato_pdf_subido_at', { ascending: false })
            .limit(1)
            .maybeSingle();

          if (genericRow?.contrato_pdf_url) {
            resolvedData = { ...resolvedData, ...genericRow };
          } else {
            try {
              const rawGen = localStorage.getItem('gac_generic_contract_guias');
              if (rawGen) {
                const parsedGen = JSON.parse(rawGen);
                if (parsedGen?.url) {
                  resolvedData.contrato_pdf_url = parsedGen.url;
                  resolvedData.contrato_pdf_nombre =
                    parsedGen.nombre || 'Contrato_Mutuo_Acuerdo_Generico.pdf';
                  resolvedData.contrato_pdf_subido_at = parsedGen.subido_at || null;
                }
              }
            } catch {
              // ignore
            }
          }
        }

        if (!cancelled && Object.keys(resolvedData).length > 0) {
          setGuideData((prev) => ({
            ...prev,
            ...resolvedData,
            raw: { ...(prev?.raw || {}), ...resolvedData },
          }));
        }
      } catch {
        // ignore
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [guideData?.original_id, isStudent]);

  const rawGuide = guideData?.raw || guideData || {};
  const isDemoGuide = String(guideData?.original_id || '').startsWith('demo-');
  let localGenPdf = null;
  try {
    const rawGen = localStorage.getItem('gac_generic_contract_guias');
    if (rawGen) localGenPdf = JSON.parse(rawGen);
  } catch {
    // ignore
  }
  const contractPdfUrl =
    rawGuide.contrato_pdf_url || guideData?.contrato_pdf_url || localGenPdf?.url || '';
  const contractPdfName =
    rawGuide.contrato_pdf_nombre ||
    guideData?.contrato_pdf_nombre ||
    localGenPdf?.nombre ||
    'Contrato_Mutuo_Acuerdo_Guia.pdf';
  const signedAt = rawGuide.contrato_firmado_at || guideData?.contrato_firmado_at || null;
  const signerName = rawGuide.contrato_firmante_nombre || guideData?.contrato_firmante_nombre || '';
  const signerRut = rawGuide.contrato_firmante_rut || guideData?.contrato_firmante_rut || '';
  const signerCargo = rawGuide.contrato_firmante_cargo || guideData?.contrato_firmante_cargo || '';
  const signerImg = rawGuide.contrato_firma_data_url || guideData?.contrato_firma_data_url || '';
  const canReadAndSign = Boolean(contractPdfUrl) || isDemoGuide;

  return (
    <div className="social-tab-pane">
      <div
        className="social-form-section"
        style={{
          borderLeft: `4px solid ${signedAt ? '#0E5B4C' : '#d97706'}`,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '1.25rem',
            flexWrap: 'wrap',
            marginBottom: '1.25rem',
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
                  background: signedAt ? '#dcfce7' : '#fef3c7',
                  color: signedAt ? '#166534' : '#92400e',
                }}
              >
                {signedAt ? (
                  <>
                    <CheckCircle size={14} /> Contrato de Mutuo Acuerdo Firmado
                  </>
                ) : (
                  <>
                    <AlertCircle size={14} /> Pendiente de Lectura y Firma Online
                  </>
                )}
              </span>
              {signedAt && (
                <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                  Firmado el {new Date(signedAt).toLocaleDateString('es-CL')}
                </span>
              )}
            </div>

            <h3 style={{ margin: '0 0 0.35rem', color: '#0A3B31' }}>
              Contrato de Mutuo Acuerdo
            </h3>
            <p style={{ margin: 0, color: '#475569', fontSize: '0.88rem', lineHeight: 1.55 }}>
              Regula la prestación de servicios turísticos entre tú y Guía a la Carta, el ciclo de liquidación contra Boleta de Honorarios SII y las garantías operativas de la red.
            </p>
          </div>

          {!migrationStatus?.completo && (
            <button
              type="button"
              className="btn btn-primary"
              style={{ whiteSpace: 'nowrap' }}
              onClick={() => setMigrationModalOpen(true)}
            >
              Completar Datos Bancarios y Ficha →
            </button>
          )}
        </div>

        <div className="social-grid-3" style={{ gap: '0.9rem', marginBottom: '1.5rem' }}>
          <div style={{ padding: '0.9rem 1rem', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
            <strong style={{ display: 'block', color: '#0A3B31', marginBottom: '4px', fontSize: '0.86rem' }}>
              Liquidación & Boleta SII
            </strong>
            <span style={{ fontSize: '0.8rem', color: '#475569', lineHeight: 1.45 }}>
              Pago directo a tu cuenta bancaria registrada tras cierre operativo y emisión de boleta.
            </span>
          </div>
          <div style={{ padding: '0.9rem 1rem', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
            <strong style={{ display: 'block', color: '#0A3B31', marginBottom: '4px', fontSize: '0.86rem' }}>
              Protección Operativa
            </strong>
            <span style={{ fontSize: '0.8rem', color: '#475569', lineHeight: 1.45 }}>
              Respaldo ante cancelaciones tardías de agencias y trazabilidad mediante Orden de Servicio PDF.
            </span>
          </div>
          <div style={{ padding: '0.9rem 1rem', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
            <strong style={{ display: 'block', color: '#0A3B31', marginBottom: '4px', fontSize: '0.86rem' }}>
              Trazabilidad & No Evasión
            </strong>
            <span style={{ fontSize: '0.8rem', color: '#475569', lineHeight: 1.45 }}>
              Toda coordinación con agencias B2B se realiza dentro de los canales oficiales de la plataforma.
            </span>
          </div>
        </div>

        {/* VISOR DE CONTRATO PDF + FIRMA ELECTRÓNICA */}
        <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '1.4rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <div>
              <h4 style={{ margin: '0 0 4px 0', color: '#0A3B31', fontSize: '1.02rem' }}>
                Documento Contractual en PDF
              </h4>
              <span style={{ fontSize: '0.82rem', color: '#64748b' }}>
                {contractPdfUrl
                  ? `Archivo cargado por Administración: ${contractPdfName}`
                  : isDemoGuide
                    ? 'Vista previa interactiva del Contrato de Mutuo Acuerdo (Modo Demostración)'
                    : 'Administración cargará tu contrato personalizado en PDF para lectura y firma online.'}
              </span>
            </div>
            {contractPdfUrl && (
              <a
                href={contractPdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', textDecoration: 'none' }}
              >
                <FileText size={14} /> Abrir / Descargar PDF
              </a>
            )}
          </div>

          {contractPdfUrl ? (
            <iframe
              src={contractPdfUrl}
              title="Contrato de Mutuo Acuerdo PDF"
              style={{
                width: '100%',
                height: 'min(500px, 65dvh)',
                border: '1px solid #cbd5e1',
                borderRadius: '12px',
                background: '#f8fafc',
              }}
            />
          ) : isDemoGuide ? (
            <div
              style={{
                border: '1px solid #cbd5e1',
                borderRadius: '12px',
                background: '#ffffff',
                padding: '1.6rem 1.85rem',
                maxHeight: '340px',
                overflowY: 'auto',
                color: '#1e293b',
                fontSize: '0.87rem',
                lineHeight: 1.65,
              }}
            >
              <div style={{ borderBottom: '2px solid #0A3B31', paddingBottom: '0.7rem', marginBottom: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <strong style={{ color: '#0A3B31', fontSize: '0.98rem' }}>
                  CONTRATO DE MUTUO ACUERDO — GUÍA A LA CARTA
                </strong>
                <span style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 700 }}>
                  DOCUMENTO PDF DE MUESTRA
                </span>
              </div>
              <p>
                Entre <strong>Guía a la Carta SpA</strong> y <strong>{guideData?.nombre_mostrar || 'Guía Certificado'}</strong> ({guideData?.codigo || 'PRO'}), se establecen los términos de colaboración para la prestación de servicios de guiado y experiencias turísticas.
              </p>
              <p>
                <strong>PRIMERO (Servicios y Postulaciones):</strong> El Guía podrá aceptar reservas directas de agencias B2B, postular a Solicitudes de Guía y S.O.S., y publicar experiencias propias en Tienda con tarifa informada.
              </p>
              <p>
                <strong>SEGUNDO (Honorarios y Boleta SII):</strong> Al cierre operativo de cada servicio, el Guía emitirá su Boleta de Honorarios Electrónica SII para recibir la transferencia en su cuenta bancaria registrada.
              </p>
              <p>
                <strong>TERCERO (Estándar y Canal Oficial):</strong> Las coordinaciones logísticas se realizarán dentro de la plataforma para resguardar ambas partes y asegurar el pago garantizado.
              </p>
            </div>
          ) : (
            <div
              className="disp-card-pad"
              style={{
                borderRadius: '12px',
                background: '#f8fafc',
                border: '1px dashed #cbd5e1',
                textAlign: 'center',
                color: '#64748b',
                fontSize: '0.88rem',
              }}
            >
              📄 Tu Contrato de Mutuo Acuerdo en PDF aún no ha sido cargado desde el Panel de Administración. Apenas esté disponible podrás leerlo y firmarlo online aquí mismo.
            </div>
          )}

          {signedAt ? (
            <div
              style={{
                padding: '1.2rem 1.4rem',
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
                    <strong>Firmante:</strong> {signerName} ({signerCargo || 'Guía'})
                  </div>
                  <div>
                    <strong>RUT:</strong> {signerRut} · <strong>Fecha:</strong>{' '}
                    {new Date(signedAt).toLocaleString('es-CL')}
                  </div>
                </div>
              </div>
              {signerImg && (
                <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '0.5rem 0.75rem', textAlign: 'center' }}>
                  <img
                    src={signerImg}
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
                onSubmit={handleSignGuideContract}
                style={{
                  padding: '1.35rem 1.5rem',
                  borderRadius: '12px',
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                }}
              >
                <h4 style={{ margin: '0 0 0.35rem 0', color: '#0A3B31', fontSize: '1rem' }}>
                  Firma Electrónica Online del Contrato
                </h4>
                <p style={{ margin: '0 0 1rem 0', fontSize: '0.84rem', color: '#64748b' }}>
                  Ingresa tus datos y dibuja tu firma digital para suscribir el Contrato de Mutuo Acuerdo.
                </p>

                <div className="social-grid-3" style={{ marginBottom: '1rem' }}>
                  <div className="disp-form-group" style={{ marginBottom: 0 }}>
                    <label>Nombre Completo *</label>
                    <input
                      type="text"
                      required
                      placeholder="Ej: Matías Fuentes"
                      value={guideContractSignForm.nombre}
                      onChange={(e) =>
                        setGuideContractSignForm({ ...guideContractSignForm, nombre: e.target.value })
                      }
                      style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                    />
                  </div>
                  <div className="disp-form-group" style={{ marginBottom: 0 }}>
                    <label>RUT *</label>
                    <input
                      type="text"
                      required
                      placeholder="Ej: 17.654.321-K"
                      value={guideContractSignForm.rut}
                      onChange={(e) =>
                        setGuideContractSignForm({ ...guideContractSignForm, rut: e.target.value })
                      }
                      style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                    />
                  </div>
                  <div className="disp-form-group" style={{ marginBottom: 0 }}>
                    <label>Rol / Categoría</label>
                    <input
                      type="text"
                      placeholder={isStudent ? 'Estudiante / Guía Junior' : 'Guía PRO'}
                      value={guideContractSignForm.cargo}
                      onChange={(e) =>
                        setGuideContractSignForm({ ...guideContractSignForm, cargo: e.target.value })
                      }
                      style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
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
                      onClick={clearGuideSigCanvas}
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
                    ref={guideSignatureCanvasRef}
                    width={520}
                    height={140}
                    onMouseDown={startGuideSigDraw}
                    onMouseMove={moveGuideSigDraw}
                    onMouseUp={endGuideSigDraw}
                    onMouseLeave={endGuideSigDraw}
                    onTouchStart={startGuideSigDraw}
                    onTouchMove={moveGuideSigDraw}
                    onTouchEnd={endGuideSigDraw}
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
                    checked={guideContractSignForm.aceptado}
                    onChange={(e) =>
                      setGuideContractSignForm({ ...guideContractSignForm, aceptado: e.target.checked })
                    }
                    style={{ marginTop: '3px' }}
                  />
                  <span>
                    Declaro haber leído íntegramente el Contrato de Mutuo Acuerdo en PDF y acepto suscribirlo electrónicamente.
                  </span>
                </label>

                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={signingGuideContract}
                >
                  {signingGuideContract ? 'Registrando firma...' : 'Firmar Contrato Online →'}
                </button>
              </form>
            )
          )}
        </div>
      </div>
    </div>
  );
};

export default GuiaContratoSection;
