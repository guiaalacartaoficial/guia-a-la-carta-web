import React, { useState } from 'react';
import {
  ShieldCheck,
  CheckCircle,
  X,
  CreditCard,
  User,
  Globe,
  Upload,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  Volume2,
  Video,
} from 'lucide-react';
import {
  BANCOS_CHILE,
  TIPOS_CUENTA_BANCARIA,
  formatRut,
  validateRut,
  completeGuideMigration,
  normalizeLegacyLanguages,
} from '../services/migrationService';
import { supabase } from '../services/supabase';
import './LegacyMigration.css';

const LegacyGuideMigrationModal = ({
  isOpen,
  profile,
  onClose,
  onMigrationComplete,
}) => {
  const [step, setStep] = useState(1);
  const [rut, setRut] = useState(profile?.rut ? formatRut(profile.rut) : '');
  const [rutTouched, setRutTouched] = useState(false);

  // Datos Bancarios
  const [banco, setBanco] = useState(profile?.datos_bancarios?.banco || BANCOS_CHILE[0]);
  const [tipoCuenta, setTipoCuenta] = useState(profile?.datos_bancarios?.tipo_cuenta || 'corriente');
  const [numeroCuenta, setNumeroCuenta] = useState(profile?.datos_bancarios?.numero_cuenta || '');
  const [titularCuenta, setTitularCuenta] = useState(
    profile?.datos_bancarios?.titular ||
      `${profile?.nombres || ''} ${profile?.apellidos || ''}`.trim()
  );

  // Nivel e Idiomas
  const [nivel, setNivel] = useState(profile?.nivel || 'full');
  const [idiomas, setIdiomas] = useState(() => normalizeLegacyLanguages(profile?.idiomas));
  const [uploadingPitchIdx, setUploadingPitchIdx] = useState(null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  if (!isOpen) return null;

  const rutValido = validateRut(rut);

  const handleRutChange = (e) => {
    setRutTouched(true);
    setRut(formatRut(e.target.value));
  };

  const handleNextStep1 = (e) => {
    e.preventDefault();
    if (!rutValido) {
      setError('Por favor ingresa un RUT chileno válido con dígito verificador.');
      return;
    }
    setError('');
    setStep(2);
  };

  const handleNextStep2 = (e) => {
    e.preventDefault();
    if (!numeroCuenta.trim()) {
      setError('Por favor ingresa tu número de cuenta bancaria.');
      return;
    }
    setError('');
    setStep(3);
  };

  const handlePitchChange = (index, pitchUrl, pitchTipo = 'audio', pitchNombre = null) => {
    setIdiomas((prev) => {
      const copy = [...prev];
      copy[index] = {
        ...copy[index],
        pitch_url: pitchUrl,
        pitch_tipo: pitchTipo,
        pitch_nombre:
          pitchNombre || `Pitch_${copy[index].idioma}.${pitchTipo === 'video' ? 'mp4' : 'wav'}`,
      };
      return copy;
    });
  };

  const handleUploadPitchFile = async (idx, file, idiomaName = 'idioma') => {
    if (!file) return;
    setError('');
    setUploadingPitchIdx(idx);
    const mediaType = file.type?.startsWith('video') ? 'video' : 'audio';
    const ext = file.name ? file.name.split('.').pop() : mediaType === 'video' ? 'mp4' : 'wav';
    const guiaId = profile?.original_id || profile?.id || 'guia';
    const safeLang = String(idiomaName)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]/g, '_')
      .toLowerCase();
    const storagePath = `pitches_idiomas/pitch_${guiaId}_${safeLang}_${Date.now()}.${ext}`;

    try {
      const { error: upErr } = await supabase.storage
        .from('documentos')
        .upload(storagePath, file, { upsert: true });
      if (upErr) throw upErr;

      const { data: pubData } = supabase.storage
        .from('documentos')
        .getPublicUrl(storagePath);

      handlePitchChange(idx, pubData.publicUrl, mediaType, file.name);
    } catch (err) {
      console.error('Error subiendo pitch a Supabase Storage:', err);
      setError('No se pudo subir el archivo de audio/video a Supabase Storage. Inténtalo nuevamente.');
    } finally {
      setUploadingPitchIdx(null);
    }
  };

  const handleComplete = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);

    try {
      const guiaId = profile.original_id || profile.id;
      const result = await completeGuideMigration(guiaId, {
        rut,
        datos_bancarios: {
          banco,
          tipo_cuenta: tipoCuenta,
          numero_cuenta: numeroCuenta.trim(),
          titular: titularCuenta.trim(),
          rut_titular: rut,
        },
        nivel,
        idiomas,
      });

      setSuccess(true);
      if (onMigrationComplete) onMigrationComplete(result);
    } catch {
      setError('Error al actualizar tu ficha. Inténtalo nuevamente.');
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
            <h2>¡Tu Ficha está 100% Lista para Operar!</h2>
            <p>
              Tus datos bancarios para transferencias, RUT verificado e idiomas estructurados han sido actualizados con éxito en el nuevo Marketplace de <strong>Guía a la Carta</strong>.
            </p>
            <div className="mig-success-summary-box">
              <div className="mig-summary-item">
                <CheckCircle size={16} color="#15803d" />
                <span>RUT Personal: <strong>{rut}</strong></span>
              </div>
              <div className="mig-summary-item">
                <CheckCircle size={16} color="#15803d" />
                <span>Cuenta para Honorarios: <strong>{banco} ({tipoCuenta})</strong></span>
              </div>
              <div className="mig-summary-item">
                <CheckCircle size={16} color="#15803d" />
                <span>Nivel Tarifario: <strong>Guía {nivel.toUpperCase()}</strong></span>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              style={{ padding: '0.8rem 2rem', marginTop: '1.5rem', fontWeight: 800 }}
              onClick={onClose}
            >
              Comenzar a Operar en el Panel →
            </button>
          </div>
        ) : (
          <div>
            {/* ENCABEZADO Y STEPPER */}
            <div className="mig-header">
              <span className="mig-pill">
                <ShieldCheck size={14} /> Actualización de Ficha Legacy
              </span>
              <h2>Habilita tu Perfil en el Nuevo Marketplace</h2>
              <p>
                Para asignarte servicios directos y transferir tus honorarios tras cada tour, completa estos 3 datos requeridos por las agencias B2B.
              </p>

              <div className="mig-stepper">
                <div className={`mig-step-item ${step === 1 ? 'active' : step > 1 ? 'done' : ''}`}>
                  <span className="mig-step-num">{step > 1 ? '✓' : '1'}</span>
                  <span className="mig-step-title">RUT Verificado</span>
                </div>
                <div className="mig-step-line" />
                <div className={`mig-step-item ${step === 2 ? 'active' : step > 2 ? 'done' : ''}`}>
                  <span className="mig-step-num">{step > 2 ? '✓' : '2'}</span>
                  <span className="mig-step-title">Cuenta Bancaria</span>
                </div>
                <div className="mig-step-line" />
                <div className={`mig-step-item ${step === 3 ? 'active' : ''}`}>
                  <span className="mig-step-num">3</span>
                  <span className="mig-step-title">Idiomas & Pitch</span>
                </div>
              </div>
            </div>

            {error && <div className="mig-alert-error">{error}</div>}

            {/* PASO 1: RUT Y CONFIRMACIÓN */}
            {step === 1 && (
              <form onSubmit={handleNextStep1} className="mig-form">
                <div className="mig-form-group">
                  <label className="mig-label">RUT Personal (Con dígito verificador) *</label>
                  <div className="mig-input-wrap">
                    <input
                      type="text"
                      required
                      placeholder="12.345.678-9"
                      value={rut}
                      onChange={handleRutChange}
                      className={`mig-input ${rutTouched && !rutValido ? 'error' : rutValido ? 'valid' : ''}`}
                    />
                    {rutValido && (
                      <span className="mig-input-icon valid">
                        <CheckCircle size={18} />
                      </span>
                    )}
                  </div>
                  <span className="mig-hint">
                    {rutTouched && !rutValido
                      ? 'RUT inválido. Verifica los números y el dígito verificador (Módulo 11).'
                      : 'El RUT es indispensable para respaldar tus Órdenes de Servicio y Boletas SII.'}
                  </span>
                </div>

                <div className="mig-form-group">
                  <label className="mig-label">Nivel Profesional de Tarifas</label>
                  <select
                    value={nivel}
                    onChange={(e) => setNivel(e.target.value)}
                    className="mig-select"
                  >
                    <option value="junior">Guía Junior (Apoyo logístico y traslados)</option>
                    <option value="full">Guía Full (Autónomo en ruta, estándar más solicitado)</option>
                    <option value="senior">Guía Senior (Alta montaña, bilingüe VIP, sommelier)</option>
                  </select>
                </div>

                <div className="mig-footer">
                  <button type="button" className="btn btn-secondary" onClick={onClose}>
                    Completar Después
                  </button>
                  <button
                    type="submit"
                    disabled={!rutValido}
                    className="btn btn-primary"
                    style={{ padding: '0.75rem 1.5rem', fontWeight: 800 }}
                  >
                    Siguiente: Datos Bancarios <ArrowRight size={16} />
                  </button>
                </div>
              </form>
            )}

            {/* PASO 2: DATOS BANCARIOS */}
            {step === 2 && (
              <form onSubmit={handleNextStep2} className="mig-form">
                <div className="mig-alert-info">
                  <CreditCard size={18} />
                  <span>
                    Tus datos bancarios son privados y se utilizan exclusivamente para abonarte los honorarios de tus servicios y turnos SOS ejecutados.
                  </span>
                </div>

                <div className="mig-form-group">
                  <label className="mig-label">Banco de Destino *</label>
                  <select
                    value={banco}
                    onChange={(e) => setBanco(e.target.value)}
                    className="mig-select"
                  >
                    {BANCOS_CHILE.map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>

                <div className="mig-form-row-2col">
                  <div className="mig-form-group">
                    <label className="mig-label">Tipo de Cuenta *</label>
                    <select
                      value={tipoCuenta}
                      onChange={(e) => setTipoCuenta(e.target.value)}
                      className="mig-select"
                    >
                      {TIPOS_CUENTA_BANCARIA.map((tc) => (
                        <option key={tc.id} value={tc.id}>{tc.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="mig-form-group">
                    <label className="mig-label">Número de Cuenta *</label>
                    <input
                      type="text"
                      required
                      placeholder="Ej: 0012345678"
                      value={numeroCuenta}
                      onChange={(e) => setNumeroCuenta(e.target.value)}
                      className="mig-input"
                    />
                  </div>
                </div>

                <div className="mig-form-group">
                  <label className="mig-label">Nombre del Titular de la Cuenta</label>
                  <input
                    type="text"
                    required
                    value={titularCuenta}
                    onChange={(e) => setTitularCuenta(e.target.value)}
                    className="mig-input"
                  />
                </div>

                <div className="mig-footer">
                  <button type="button" className="btn btn-secondary" onClick={() => setStep(1)}>
                    <ArrowLeft size={16} /> Volver
                  </button>
                  <button
                    type="submit"
                    disabled={!numeroCuenta.trim()}
                    className="btn btn-primary"
                    style={{ padding: '0.75rem 1.5rem', fontWeight: 800 }}
                  >
                    Siguiente: Idiomas & Pitch <ArrowRight size={16} />
                  </button>
                </div>
              </form>
            )}

            {/* PASO 3: IDIOMAS Y PITCH */}
            {step === 3 && (
              <form onSubmit={handleComplete} className="mig-form">
                <p style={{ margin: '0 0 1rem', fontSize: '0.88rem', color: '#64748b' }}>
                  Para dar confianza a las agencias internacionales, cada idioma registrado debe contar con un <strong>pitch breve</strong> (un audio o video donde te presentes y saludes en ese idioma).
                </p>

                <div className="mig-languages-list">
                  {idiomas.map((item, idx) => {
                    const isSpanish = item.idioma.toLowerCase() === 'español';
                    return (
                      <div key={idx} className="mig-lang-card">
                        <div className="mig-lang-head">
                          <Globe size={18} color="#0E5B4C" />
                          <div>
                            <strong>{item.idioma}</strong>
                            <span style={{ fontSize: '0.8rem', color: '#64748b', marginLeft: '6px' }}>({item.nivel})</span>
                          </div>
                        </div>

                        <div className="mig-pitch-control">
                          {item.pitch_url ? (
                            <div className="mig-pitch-ready">
                              <CheckCircle size={14} color="#15803d" />
                              <span>Pitch registrado ({item.pitch_tipo || 'audio'})</span>
                            </div>
                          ) : isSpanish ? (
                            <span style={{ fontSize: '0.8rem', color: '#15803d' }}>
                              ✔ Idioma nativo verificado
                            </span>
                          ) : (
                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                              <button
                                type="button"
                                className="mig-btn-pitch-sample"
                                onClick={() => handlePitchChange(idx, '/audio/pitch-sample.wav', 'audio')}
                              >
                                <Volume2 size={13} /> Cargar Pitch Demo
                              </button>
                                <label
                                  className="mig-btn-pitch-upload"
                                  style={{
                                    opacity: uploadingPitchIdx === idx ? 0.6 : 1,
                                    pointerEvents: uploadingPitchIdx === idx ? 'none' : 'auto',
                                  }}
                                >
                                  <Upload size={13} />{' '}
                                  {uploadingPitchIdx === idx ? 'Subiendo...' : 'Subir Audio/Video'}
                                  <input
                                    type="file"
                                    accept="audio/*,video/*"
                                    style={{ display: 'none' }}
                                    disabled={uploadingPitchIdx !== null}
                                    onChange={(e) => {
                                      if (e.target.files?.[0]) {
                                        handleUploadPitchFile(idx, e.target.files[0], item.idioma);
                                      }
                                    }}
                                  />
                                </label>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mig-footer">
                  <button type="button" className="btn btn-secondary" onClick={() => setStep(2)}>
                    <ArrowLeft size={16} /> Volver
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="btn btn-primary"
                    style={{ padding: '0.8rem 1.8rem', fontWeight: 800 }}
                  >
                    {saving ? 'Guardando Ficha...' : '⭐ Finalizar y Activar Perfil'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default LegacyGuideMigrationModal;
