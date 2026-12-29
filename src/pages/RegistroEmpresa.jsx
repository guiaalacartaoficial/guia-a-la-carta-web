import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  UserCheck,
  Lock,
  CheckCircle,
  Send,
  AlertCircle,
  Eye,
  EyeOff,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import emailService from '../services/emailService';
import { supabase } from '../services/supabase';
import { validateRut, formatRut } from '../services/migrationService';
import SEOHead from '../components/SEOHead';
import analyticsService from '../services/analyticsService';
import './Postulacion.css';

const REGIONES_CHILE = [
  'Arica y Parinacota',
  'Tarapacá',
  'Antofagasta',
  'Atacama',
  'Coquimbo',
  'Valparaíso',
  'Metropolitana de Santiago',
  "O'Higgins",
  'Maule',
  'Ñuble',
  'Biobío',
  'La Araucanía',
  'Los Ríos',
  'Los Lagos',
  'Aysén',
  'Magallanes y la Antártica Chilena',
];

const TIPOS_OPERADOR = [
  'Tour Operador Receptivo (Incoming)',
  'Agencia de Viajes Nacional',
  'Operador de Giras de Estudio',
  'Agencia de Turismo Corporativo / MICE',
  'Cruceros y Excursiones de Costa',
  'Hotel / Lodge / Enoturismo',
  'Transporte Turístico / otro',
];

const RegistroEmpresa = () => {
  const [formSubmitted, setFormSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);

  const [formData, setFormData] = useState({
    nombre_empresa: '',
    rut_empresa: '',
    tipo_operador: '',
    region: '',
    ciudad: '',
    sitio_web: '',
    contacto_nombre: '',
    telefono: '',
    email: '',
    password: '',
    confirmPassword: '',
    descripcion: '',
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    const finalVal = name === 'rut_empresa' ? formatRut(value) : value;
    setFormData((prev) => ({ ...prev, [name]: finalVal }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!validateRut(formData.rut_empresa)) {
      setErrorMsg('El RUT de la empresa ingresado no es válido (algoritmo Módulo 11). Verifica el número y dígito verificador.');
      return;
    }

    const cleanPass = formData.password.trim();
    const cleanConfirm = formData.confirmPassword.trim();
    const cleanEmail = formData.email.trim().toLowerCase();

    if (cleanPass.length < 6) {
      setErrorMsg('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    if (cleanPass.toUpperCase().startsWith('GC-')) {
      setErrorMsg('Por favor elige una contraseña personalizada que no comience con "GC-".');
      return;
    }

    if (cleanPass !== cleanConfirm) {
      setErrorMsg('Las contraseñas ingresadas no coinciden.');
      return;
    }

    if (!acceptTerms) {
      setErrorMsg('Debes aceptar las Condiciones Comerciales y Cláusula de No-Elusión.');
      return;
    }

    setIsSubmitting(true);

    try {
      // Verificar si ya existe el correo en empresas
      const { data: existingList } = await supabase
        .from('empresas')
        .select('id, email, estado')
        .ilike('email', cleanEmail);

      if (existingList && existingList.length > 0) {
        setErrorMsg(
          'Ya existe una empresa registrada con este correo electrónico. Puedes ir a Iniciar Sesión.'
        );
        setIsSubmitting(false);
        return;
      }

      // Intentar inserción completa con los nuevos campos corporativos
      const fullPayload = {
        nombre_empresa: formData.nombre_empresa.trim(),
        rut_empresa: formData.rut_empresa.trim(),
        tipo_operador: formData.tipo_operador,
        region: formData.region,
        ciudad: formData.ciudad.trim(),
        sitio_web: formData.sitio_web.trim(),
        contacto_nombre: formData.contacto_nombre.trim(),
        telefono: formData.telefono.trim(),
        email: cleanEmail,
        password: cleanPass,
        descripcion: formData.descripcion.trim(),
        estado: 'pendiente',
        requiere_cambio_clave: false,
        terminos_aceptados_at: new Date().toISOString(),
      };

      const { error: fullErr } = await supabase.from('empresas').insert([fullPayload]);

      if (fullErr) {
        // Respaldo si las columnas nuevas aún no fueron creadas en la tabla empresas
        const basicPayload = {
          nombre_empresa: formData.nombre_empresa.trim(),
          contacto_nombre: `${formData.contacto_nombre.trim()}${
            formData.rut_empresa ? ` (RUT: ${formData.rut_empresa.trim()})` : ''
          }`,
          telefono: formData.telefono.trim(),
          email: cleanEmail,
          password: cleanPass,
          estado: 'pendiente',
        };

        const { error: basicErr } = await supabase.from('empresas').insert([basicPayload]);
        if (basicErr) {
          throw new Error(basicErr.message || 'No se pudo registrar la empresa.');
        }
      }

      // Notificación transaccional al administrador
      try {
        await emailService.send('registro_empresa_b2b', {
          tipo_postulacion: 'Nuevo Registro de Empresa B2B (Pendiente de Aprobación)',
          nombres: formData.nombre_empresa,
          apellidos: `Contacto: ${formData.contacto_nombre}`,
          rut: formData.rut_empresa || 'No indicado',
          email: cleanEmail,
          telefono: formData.telefono,
          nacionalidad: formData.region || 'Chile',
          edad: '-',
          motivacion: `Tipo: ${formData.tipo_operador} | Web: ${
            formData.sitio_web || 'N/A'
          } | Notas: ${formData.descripcion || 'Sin notas'}`,
        });
      } catch {
        // Continuar aunque falle notificación secundaria de correo
      }

      analyticsService.trackCompanyRegistration({
        razonSocial: formData.nombre_empresa,
        rut: formData.rut_empresa,
        region: formData.region,
      });

      setFormSubmitted(true);
      window.scrollTo(0, 0);
    } catch (err) {
      setErrorMsg(
        `Hubo un problema al enviar tu registro: ${err.message || 'Error de conexión'}`
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (formSubmitted) {
    return (
      <div className="postulacion-page">
      <SEOHead
        title="Registro de Empresas y Agencias Turísticas | Guía a la Carta"
        description="Registra tu agencia u operador turístico para contratar guías certificados SERNATUR con facturación consolidada de lunes a lunes."
        canonical="/registro-empresa"
        keywords="registro agencias turismo chile, operadores b2b guias, sernatur empresas"
      />
        <div className="container">
          <div className="success-card">
            <CheckCircle size={64} className="success-icon" />
            <h2>¡Registro de Empresa Recibido!</h2>
            <p>
              Hemos registrado la cuenta de <strong>{formData.nombre_empresa}</strong> con el correo{' '}
              <strong>{formData.email}</strong>.
            </p>
            <p className="success-sub">
              Tu cuenta se encuentra actualmente <strong>pendiente de aprobación</strong> por
              nuestro equipo de administración. Una vez validada, quedarás activo y podrás iniciar
              sesión directamente con tu correo y la contraseña que acabas de elegir.
            </p>
            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link to="/iniciar-sesion" className="btn btn-primary">
                Ir a Iniciar Sesión <ArrowRight size={18} />
              </Link>
              <Link to="/" className="btn btn-secondary">
                Volver al Inicio
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="postulacion-page">
      <div className="postulacion-hero">
        <div className="container">
          <span className="badge-highlight">Portal Empresas y Agencias B2B</span>
          <h1>Registro de Empresas y Operadores Turísticos</h1>
          <p>
            Crea la cuenta corporativa de tu agencia para acceder a nuestro directorio de guías
            verificados, gestionar reservas con respaldo operativo y operar en el Marketplace de
            Guía a la Carta.
          </p>
        </div>
      </div>

      <div className="container">
        <div className="form-container">
          {errorMsg && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '1rem 1.25rem',
                background: '#fef2f2',
                border: '1px solid #fecaca',
                borderRadius: '10px',
                color: '#b91c1c',
                marginBottom: '1.5rem',
                fontWeight: 500,
              }}
            >
              <AlertCircle size={20} />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="postulacion-form">
            {/* SECCIÓN 1: DATOS CORPORATIVOS */}
            <div className="form-section">
              <div className="section-header">
                <Building2 className="section-icon" />
                <h3>1. Datos de la Empresa / Agencia</h3>
              </div>

              <div className="form-grid">
                <div className="form-group">
                  <label>Nombre Comercial / Agencia *</label>
                  <input
                    type="text"
                    name="nombre_empresa"
                    value={formData.nombre_empresa}
                    onChange={handleInputChange}
                    required
                    placeholder="Ej: Andes Patagonia Expeditions"
                  />
                </div>

                <div className="form-group">
                  <label>RUT de la Empresa *</label>
                  <input
                    type="text"
                    name="rut_empresa"
                    value={formData.rut_empresa}
                    onChange={handleInputChange}
                    required
                    placeholder="Ej: 76.123.456-7"
                  />
                </div>

                <div className="form-group">
                  <label>Tipo de Operador / Giro *</label>
                  <select
                    name="tipo_operador"
                    value={formData.tipo_operador}
                    onChange={handleInputChange}
                    required
                  >
                    <option value="">Selecciona una categoría...</option>
                    {TIPOS_OPERADOR.map((tipo) => (
                      <option key={tipo} value={tipo}>
                        {tipo}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>Región Casa Matriz *</label>
                  <select
                    name="region"
                    value={formData.region}
                    onChange={handleInputChange}
                    required
                  >
                    <option value="">Selecciona la región...</option>
                    {REGIONES_CHILE.map((reg) => (
                      <option key={reg} value={reg}>
                        {reg}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>Ciudad / Comuna *</label>
                  <input
                    type="text"
                    name="ciudad"
                    value={formData.ciudad}
                    onChange={handleInputChange}
                    required
                    placeholder="Ej: Santiago / Puerto Varas / San Pedro"
                  />
                </div>

                <div className="form-group">
                  <label>Sitio Web o Instagram Corporativo</label>
                  <input
                    type="text"
                    name="sitio_web"
                    value={formData.sitio_web}
                    onChange={handleInputChange}
                    placeholder="Ej: www.tuagencia.cl o @tuagencia"
                  />
                </div>
              </div>

              <div className="form-group full-width" style={{ marginTop: '1rem' }}>
                <label>Perfil de Operaciones y Servicios que Buscan (Opcional)</label>
                <textarea
                  name="descripcion"
                  rows="3"
                  value={formData.descripcion}
                  onChange={handleInputChange}
                  placeholder="Cuéntanos brevemente en qué regiones operan y qué tipo de guías o coordinadores suelen requerir..."
                ></textarea>
              </div>
            </div>

            {/* SECCIÓN 2: CONTACTO OPERATIVO */}
            <div className="form-section">
              <div className="section-header">
                <UserCheck className="section-icon" />
                <h3>2. Datos del Representante / Contacto Operativo</h3>
              </div>

              <div className="form-grid">
                <div className="form-group">
                  <label>Nombre y Apellido de Contacto *</label>
                  <input
                    type="text"
                    name="contacto_nombre"
                    value={formData.contacto_nombre}
                    onChange={handleInputChange}
                    required
                    placeholder="Ej: Carolina Morales (Jefa de Operaciones)"
                  />
                </div>

                <div className="form-group">
                  <label>Teléfono / WhatsApp de Contacto *</label>
                  <input
                    type="tel"
                    name="telefono"
                    value={formData.telefono}
                    onChange={handleInputChange}
                    required
                    placeholder="+56 9 1234 5678"
                  />
                </div>
              </div>
            </div>

            {/* SECCIÓN 3: CREDENCIALES DE ACCESO */}
            <div className="form-section">
              <div className="section-header">
                <Lock className="section-icon" />
                <h3>3. Credenciales de Acceso a la Plataforma</h3>
              </div>
              <p className="section-desc">
                Con este correo y la contraseña que elijas podrás iniciar sesión apenas nuestro
                equipo apruebe el registro de tu empresa.
              </p>

              <div className="form-grid">
                <div className="form-group full-width">
                  <label>Correo Electrónico Corporativo (Usuario de Acceso) *</label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    required
                    placeholder="operaciones@tuagencia.cl"
                  />
                </div>

                <div className="form-group">
                  <label>Crea tu Contraseña *</label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      value={formData.password}
                      onChange={handleInputChange}
                      required
                      minLength={6}
                      placeholder="Mínimo 6 caracteres"
                      style={{ width: '100%', paddingRight: '2.5rem' }}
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
                  <label>Confirmar Contraseña *</label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="confirmPassword"
                    value={formData.confirmPassword}
                    onChange={handleInputChange}
                    required
                    minLength={6}
                    placeholder="Repite tu contraseña"
                  />
                </div>
              </div>

              <div style={{ marginTop: '1.5rem' }}>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '10px',
                    padding: '1rem',
                    background: '#f8fafc',
                    border: '1px solid #cbd5e1',
                    borderRadius: '10px',
                    cursor: 'pointer',
                    fontSize: '0.88rem',
                    color: '#334155',
                    lineHeight: 1.5,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={acceptTerms}
                    onChange={(e) => setAcceptTerms(e.target.checked)}
                    required
                    style={{ marginTop: '3px', width: '18px', height: '18px', accentColor: '#0E5B4C' }}
                  />
                  <span>
                    <ShieldCheck
                      size={16}
                      style={{ display: 'inline', verticalAlign: 'text-bottom', color: '#0E5B4C', marginRight: '4px' }}
                    />
                    Acepto los <strong>Términos Comerciales y la Cláusula de No-Elusión (No-Bypass)</strong>{' '}
                    de Guía a la Carta, comprometiéndonos a gestionar toda reserva, coordinación y
                    contratación de guías o servicios conocidos en la plataforma a través de los
                    canales oficiales de Guía a la Carta.
                  </span>
                </label>
              </div>
            </div>

            <div className="form-submit-container">
              <button
                type="submit"
                className="btn btn-primary submit-btn"
                disabled={isSubmitting}
              >
                <Send size={20} />
                {isSubmitting ? 'Enviando Registro...' : 'Crear Cuenta de Empresa'}
              </button>
              <p className="submit-note">
                ¿Ya tienes una cuenta registrada?{' '}
                <Link to="/iniciar-sesion" style={{ color: 'var(--c-primary)', fontWeight: 700 }}>
                  Inicia Sesión aquí
                </Link>
              </p>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default RegistroEmpresa;
