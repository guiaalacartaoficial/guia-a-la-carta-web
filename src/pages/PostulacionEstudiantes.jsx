import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  User,
  Mail,
  Phone,
  MapPin,
  Calendar,
  ShieldCheck,
  Loader2,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Sparkles,
  GraduationCap,
} from 'lucide-react';
import './Postulacion.css';
import { supabase } from '../services/supabase';
import { saveUnifiedSession } from '../services/authService';

const REGIONES_CHILE = [
  'Arica y Parinacota',
  'Tarapacá',
  'Antofagasta',
  'Atacama',
  'Coquimbo',
  'Valparaíso',
  'Metropolitana',
  "O'Higgins",
  'Maule',
  'Ñuble',
  'Biobío',
  'Araucanía',
  'Los Ríos',
  'Los Lagos',
  'Aysén',
  'Magallanes',
];

const SAFE_STUDENT_RETURN_COLUMNS = 'id, email, nombres, apellidos, codigo, estado, url_foto';
const SAFE_STUDENT_MIN_RETURN_COLUMNS = 'id, email, nombres, apellidos, codigo, estado';

const PostulacionEstudiantes = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptNoBypass, setAcceptNoBypass] = useState(false);

  const [formData, setFormData] = useState({
    nombres: '',
    apellidos: '',
    email: '',
    telefono: '',
    password: '',
    confirmPassword: '',
    nacionalidad: 'Chilena',
    edad: '',
    ciudad_residencia: '',
    educacion: '',
  });

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const cleanPass = String(formData.password || '').trim();
    const cleanConfirm = String(formData.confirmPassword || '').trim();
    const cleanEmail = String(formData.email || '').trim().toLowerCase();

    if (cleanPass.length < 6) {
      setFormError('Tu contraseña de acceso debe tener al menos 6 caracteres.');
      return;
    }

    if (cleanPass.toUpperCase().startsWith('GC-')) {
      setFormError('Por seguridad, elige una contraseña personal que no comience con el prefijo "GC-".');
      return;
    }

    if (cleanPass !== cleanConfirm) {
      setFormError('Las contraseñas ingresadas no coinciden.');
      return;
    }

    if (!acceptNoBypass) {
      setFormError('Debes aceptar los Términos de Uso y la Cláusula de No-Elusión Comercial para crear tu cuenta.');
      return;
    }

    setLoading(true);

    try {
      const { data: existing } = await supabase
        .from('postulaciones_estudiantes')
        .select('id, email')
        .ilike('email', cleanEmail);

      if (existing && existing.length > 0) {
        setFormError('Ya existe una cuenta de estudiante con este correo electrónico. Puedes ir directamente a Iniciar Sesión.');
        setLoading(false);
        return;
      }

      const autoCode = `EST-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

      const insertPayload = {
        nombres: formData.nombres.trim(),
        apellidos: formData.apellidos.trim(),
        email: cleanEmail,
        telefono: formData.telefono.trim(),
        password: cleanPass,
        nacionalidad: formData.nacionalidad.trim() || 'Chilena',
        edad: formData.edad ? parseInt(formData.edad, 10) : null,
        ciudad_residencia: formData.ciudad_residencia,
        educacion: formData.educacion.trim(),
        idiomas: [{ idioma: 'Español', nivel: 'Nativo' }],
        codigo: autoCode,
        estado: 'borrador',
        requiere_cambio_clave: false,
        terminos_aceptados_at: new Date().toISOString(),
      };

      let { data: createdRows, error } = await supabase
        .from('postulaciones_estudiantes')
        .insert([insertPayload])
        .select(SAFE_STUDENT_RETURN_COLUMNS);

      if (error && error.code !== '23505') {
        const {
          requiere_cambio_clave: _reqCambio,
          terminos_aceptados_at: _termAt,
          ...basePayload
        } = insertPayload;
        const retry = await supabase
          .from('postulaciones_estudiantes')
          .insert([{ ...basePayload, estado: 'pendiente' }])
          .select(SAFE_STUDENT_MIN_RETURN_COLUMNS);
        createdRows = retry.data;
        error = retry.error;
      }

      if (error || !createdRows || createdRows.length === 0) {
        throw new Error(error?.message || 'No se pudo crear tu cuenta de estudiante.');
      }

      const createdEst = createdRows[0];

      saveUnifiedSession({
        role: 'estudiante',
        tipo_guia: 'estudiante',
        id: createdEst.id,
        email: createdEst.email,
        nombres: createdEst.nombres,
        apellidos: createdEst.apellidos,
        nombre: `${createdEst.nombres || ''} ${createdEst.apellidos || ''}`.trim(),
        codigo: `EST:${String(createdEst.id).substring(0, 5).toUpperCase()}`,
        codigo_publico: createdEst.codigo || autoCode,
        telefono: formData.telefono.trim(),
        edad: formData.edad ? parseInt(formData.edad, 10) : '',
        nacionalidad: formData.nacionalidad.trim() || 'Chilena',
        ciudad_residencia: formData.ciudad_residencia,
        educacion: formData.educacion.trim(),
        nivel: 'Junior',
        url_foto: createdEst.url_foto || '',
        estado: createdEst.estado || 'borrador',
        requiere_cambio_clave: false,
      });

      navigate('/disponibilidad');
    } catch (err) {
      console.error('Error al crear cuenta de estudiante:', err);
      setFormError(err.message || 'Hubo un problema al registrar tu cuenta. Intenta nuevamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="postulacion-page">
      <section className="postulacion-header">
        <div className="container text-center">
          <span className="badge-highlight" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', marginBottom: '0.75rem' }}>
            <Sparkles size={15} /> Registro Ágil para Estudiantes
          </span>
          <h1>Crea tu Cuenta de Estudiante / Guía Junior</h1>
          <p>
            Regístrate en menos de 1 minuto. Una vez dentro de tu panel personal podrás completar tu
            perfil, subir tu CV y certificados, previsualizar cómo se verá tu página pública y
            enviarla a aprobación.
          </p>
        </div>
      </section>

      <div className="footer-accent-bar" />

      <section className="section">
        <div className="container max-w-3xl postulacion-form-container">
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '1rem',
              marginBottom: '2rem',
            }}
          >
            <div style={{ background: '#f0fdf4', border: '1.5px solid #86efac', borderRadius: '12px', padding: '1rem 1.15rem' }}>
              <strong style={{ color: '#0E5B4C', display: 'block', fontSize: '0.88rem', marginBottom: '4px' }}>
                Paso 1 · Ahora (30 seg)
              </strong>
              <span style={{ fontSize: '0.83rem', color: '#334155' }}>
                Crea tu cuenta de estudiante con tu correo y tu contraseña personal.
              </span>
            </div>
            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1rem 1.15rem' }}>
              <strong style={{ color: '#0A3B31', display: 'block', fontSize: '0.88rem', marginBottom: '4px' }}>
                Paso 2 · En tu Panel Social
              </strong>
              <span style={{ fontSize: '0.83rem', color: '#475569' }}>
                Completa tu biografía, experiencia, sube tu CV/foto y mira la vista previa de tu perfil.
              </span>
            </div>
            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1rem 1.15rem' }}>
              <strong style={{ color: '#0A3B31', display: 'block', fontSize: '0.88rem', marginBottom: '4px' }}>
                Paso 3 · Aprobación y Vitrina
              </strong>
              <span style={{ fontSize: '0.83rem', color: '#475569' }}>
                Al completar todo, envías a revisión y tu perfil Junior se publica en Nuestros Guías.
              </span>
            </div>
          </div>

          {formError && (
            <div
              style={{
                backgroundColor: '#FEF2F2',
                border: '1px solid #F87171',
                borderRadius: '12px',
                padding: '1rem 1.5rem',
                marginBottom: '1.5rem',
                color: '#991B1B',
              }}
            >
              <strong>Atención:</strong> {formError}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="form-card">
              <div className="form-section-header">
                <div className="form-section-icon">
                  <GraduationCap size={24} />
                </div>
                <h3>1. Datos Básicos y de Acceso</h3>
              </div>

              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Nombres *</label>
                  <div className="input-icon-wrapper">
                    <User className="input-icon" size={18} />
                    <input
                      type="text"
                      name="nombres"
                      value={formData.nombres}
                      onChange={handleInputChange}
                      className="form-control"
                      placeholder="Ej: Camila Andrea"
                      required
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Apellidos *</label>
                  <div className="input-icon-wrapper">
                    <User className="input-icon" size={18} />
                    <input
                      type="text"
                      name="apellidos"
                      value={formData.apellidos}
                      onChange={handleInputChange}
                      className="form-control"
                      placeholder="Ej: Soto Gómez"
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Correo Electrónico (Tu usuario de acceso) *</label>
                  <div className="input-icon-wrapper">
                    <Mail className="input-icon" size={18} />
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleInputChange}
                      className="form-control"
                      placeholder="tucorreo@ejemplo.cl"
                      required
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Teléfono / WhatsApp *</label>
                  <div className="input-icon-wrapper">
                    <Phone className="input-icon" size={18} />
                    <input
                      type="tel"
                      name="telefono"
                      value={formData.telefono}
                      onChange={handleInputChange}
                      className="form-control"
                      placeholder="+56 9 0000 0000"
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Crea tu Contraseña *</label>
                  <div className="input-icon-wrapper" style={{ position: 'relative' }}>
                    <Lock className="input-icon" size={18} />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      value={formData.password}
                      onChange={handleInputChange}
                      className="form-control"
                      placeholder="Mínimo 6 caracteres"
                      minLength={6}
                      required
                      style={{ paddingRight: '2.5rem' }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      style={{
                        position: 'absolute',
                        right: '10px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        color: '#64748b',
                        cursor: 'pointer',
                      }}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Confirmar Contraseña *</label>
                  <div className="input-icon-wrapper">
                    <Lock className="input-icon" size={18} />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      name="confirmPassword"
                      value={formData.confirmPassword}
                      onChange={handleInputChange}
                      className="form-control"
                      placeholder="Repite tu contraseña"
                      minLength={6}
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Región de Residencia *</label>
                  <div className="input-icon-wrapper">
                    <MapPin className="input-icon" size={18} />
                    <select
                      name="ciudad_residencia"
                      value={formData.ciudad_residencia}
                      onChange={handleInputChange}
                      className="form-control"
                      required
                    >
                      <option value="">Selecciona tu región...</option>
                      {REGIONES_CHILE.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Edad *</label>
                  <div className="input-icon-wrapper">
                    <Calendar className="input-icon" size={18} />
                    <input
                      type="number"
                      name="edad"
                      value={formData.edad}
                      onChange={handleInputChange}
                      className="form-control"
                      placeholder="Ej: 22"
                      min="18"
                      max="99"
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Carrera e Institución Educativa Actual *</label>
                <div className="input-icon-wrapper">
                  <GraduationCap className="input-icon" size={18} />
                  <input
                    type="text"
                    name="educacion"
                    value={formData.educacion}
                    onChange={handleInputChange}
                    className="form-control"
                    placeholder="Ej: 3er año Administración en Ecoturismo — Duoc UC"
                    required
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginTop: '1.25rem' }}>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '10px',
                    padding: '1rem',
                    background: '#F8FAFC',
                    border: '1px solid #CBD5E1',
                    borderRadius: '10px',
                    cursor: 'pointer',
                    fontSize: '0.88rem',
                    color: '#334155',
                    lineHeight: 1.5,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={acceptNoBypass}
                    onChange={(e) => setAcceptNoBypass(e.target.checked)}
                    required
                    style={{ marginTop: '3px', width: '18px', height: '18px', accentColor: '#0E5B4C' }}
                  />
                  <span>
                    <ShieldCheck
                      size={16}
                      style={{ display: 'inline', verticalAlign: 'text-bottom', color: '#0E5B4C', marginRight: '4px' }}
                    />
                    Acepto los <strong>Términos de Uso y la Cláusula de No-Elusión Comercial</strong>{' '}
                    de Guía a la Carta, comprometiéndome a mantener toda coordinación y prestación de
                    servicios originada en la plataforma a través de los canales oficiales.
                  </span>
                </label>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-submit-premium"
              disabled={loading}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', width: '100%' }}
            >
              {loading ? (
                <>
                  <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} />
                  Creando tu cuenta y abriendo tu panel...
                </>
              ) : (
                <>
                  Crear Mi Cuenta e Ir a Completar Mi Perfil <ArrowRight size={18} />
                </>
              )}
            </button>

            <p style={{ textAlign: 'center', marginTop: '1.25rem', fontSize: '0.92rem', color: '#475569' }}>
              ¿Ya tienes cuenta en Guía a la Carta?{' '}
              <Link to="/iniciar-sesion" style={{ color: 'var(--c-primary)', fontWeight: 700 }}>
                Inicia Sesión aquí
              </Link>
            </p>
          </form>
        </div>
      </section>
    </div>
  );
};

export default PostulacionEstudiantes;
