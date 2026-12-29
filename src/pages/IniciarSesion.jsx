import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  UserCheck,
  GraduationCap,
  Building2,
  AlertCircle,
  KeyRound,
  Clock,
  HelpCircle,
  MessageSquare,
} from 'lucide-react';
import {
  unifiedLogin,
  updateAccountPassword,
  saveUnifiedSession,
  getUnifiedSession,
  getDashboardPathForRole,
} from '../services/authService';
import './IniciarSesion.css';

const IniciarSesion = () => {
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showHelp, setShowHelp] = useState(false);

  // Modos: 'login' | 'force_change_password' | 'pending_approval'
  const [viewMode, setViewMode] = useState('login');
  const [pendingSession, setPendingSession] = useState(null);
  const [pendingInfo, setPendingInfo] = useState(null);

  // Estado para cambio obligatorio de contraseña
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [acceptNoBypass, setAcceptNoBypass] = useState(false);

  useEffect(() => {
    const existing = getUnifiedSession();
    if (existing) {
      if (existing.requiere_cambio_clave) {
        setPendingSession(existing);
        setViewMode('force_change_password');
      }
    }
  }, []);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);

    try {
      const result = await unifiedLogin(identifier, password);

      if (result.status === 'pendiente') {
        setPendingInfo({
          nombre: result.nombre,
          role: result.role,
        });
        setViewMode('pending_approval');
        setLoading(false);
        return;
      }

      if (result.status === 'inactivo') {
        setErrorMsg(
          'Tu cuenta figura actualmente como inactiva o no aprobada. Si crees que es un error, escríbenos a soporte.'
        );
        setLoading(false);
        return;
      }

      if (result.status === 'ok' && result.session) {
        // Si es un usuario inscrito con clave temporal (GC-...) o requiere_cambio_clave = true,
        // lo enviamos de inmediato a crear su propia contraseña personal.
        if (result.mustChangePassword) {
          saveUnifiedSession(result.session);
          setPendingSession(result.session);
          setViewMode('force_change_password');
          setLoading(false);
          return;
        }

        // Usuario con contraseña definitiva activa -> redirigir directo a su portal
        saveUnifiedSession(result.session);
        const targetPath = getDashboardPathForRole(result.session.role);
        navigate(targetPath);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Error al iniciar sesión. Verifica tus credenciales.');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordChangeSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanNew = newPassword.trim();
    const cleanConfirm = confirmNewPassword.trim();

    if (cleanNew.length < 6) {
      setErrorMsg('Tu nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }

    if (cleanNew.toUpperCase().startsWith('GC-')) {
      setErrorMsg('Tu nueva contraseña personal no puede comenzar con el código temporal "GC-".');
      return;
    }

    if (cleanNew !== cleanConfirm) {
      setErrorMsg('Las contraseñas ingresadas no coinciden. Verifica ambos campos.');
      return;
    }

    if (!acceptNoBypass) {
      setErrorMsg(
        'Debes aceptar los Términos de Uso y la Cláusula de Hermeticidad / No-Elusión Comercial para activar tu cuenta.'
      );
      return;
    }

    setLoading(true);
    try {
      await updateAccountPassword({
        role: pendingSession.role,
        id: pendingSession.id,
        newPassword: cleanNew,
      });

      const updatedSession = {
        ...pendingSession,
        requiere_cambio_clave: false,
      };
      saveUnifiedSession(updatedSession);

      const targetPath = getDashboardPathForRole(updatedSession.role);
      navigate(targetPath);
    } catch (err) {
      setErrorMsg(err.message || 'No se pudo actualizar la contraseña. Inténtalo de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  const getRoleLabel = (role) => {
    if (role === 'guia') return 'Guía Profesional';
    if (role === 'estudiante') return 'Estudiante en Práctica';
    if (role === 'empresa') return 'Empresa / Agencia B2B';
    if (role === 'admin') return 'Administrador';
    return 'Usuario';
  };

  return (
    <div className="auth-unified-page">
      <div className="container">
        <div className="auth-unified-grid">
          {/* COLUMNA IZQUIERDA: IDENTIDAD Y REGISTRO POR PERFIL */}
          <div className="auth-brand-panel">
            <div>
              <div className="auth-brand-badge">
                <ShieldCheck size={15} />
                <span>Red Oficial Guía a la Carta</span>
              </div>
              <h1>
                Un solo acceso para toda nuestra <span>comunidad turística</span>
              </h1>
              <p className="auth-brand-lead">
                Ingresa con tu correo electrónico a tu espacio profesional: gestiona tu perfil,
                disponibilidad, servicios y coordinación protegida con respaldo operativo en todo Chile.
              </p>

              <div className="auth-Security-highlight">
                <KeyRound size={20} />
                <p>
                  <strong>¿Ya estabas inscrito como Guía, Estudiante o Empresa?</strong> Ingresa con
                  tu correo registrado y tu clave temporal (<code>GC-XXXXXX</code>). El sistema te
                  pedirá crear tu contraseña personal definitiva de forma inmediata.
                </p>
              </div>
            </div>

            <div>
              <p className="auth-register-section-title">
                ¿Aún no tienes cuenta? Regístrate según tu perfil:
              </p>
              <div className="auth-register-cards">
                <Link to="/postular-guia" className="auth-register-card">
                  <div className="auth-register-card-left">
                    <div className="auth-register-icon">
                      <UserCheck size={20} />
                    </div>
                    <div>
                      <h3>Soy Guía Profesional</h3>
                      <p>Postula a la red creando tu contraseña de acceso</p>
                    </div>
                  </div>
                  <ArrowRight size={18} />
                </Link>

                <Link to="/postular-estudiante" className="auth-register-card">
                  <div className="auth-register-card-left">
                    <div className="auth-register-icon">
                      <GraduationCap size={20} />
                    </div>
                    <div>
                      <h3>Soy Estudiante en Práctica</h3>
                      <p>Únete como Guía Junior para pasantías y terreno</p>
                    </div>
                  </div>
                  <ArrowRight size={18} />
                </Link>

                <Link to="/registro-empresa" className="auth-register-card">
                  <div className="auth-register-card-left">
                    <div className="auth-register-icon">
                      <Building2 size={20} />
                    </div>
                    <div>
                      <h3>Soy Empresa / Operador Turístico</h3>
                      <p>Registra tu agencia para reservar guías verificados</p>
                    </div>
                  </div>
                  <ArrowRight size={18} />
                </Link>
              </div>
            </div>
          </div>

          {/* COLUMNA DERECHA: FORMULARIO DINÁMICO */}
          <div className="auth-form-card">
            {viewMode === 'login' && (
              <>
                <div className="auth-form-header">
                  <span className="auth-form-kicker">
                    <Lock size={14} /> Acceso Seguro
                  </span>
                  <h2>Iniciar Sesión</h2>
                  <p>
                    Ingresa tu correo electrónico y tu contraseña para acceder a tu panel de Guía,
                    Estudiante, Empresa o Administración.
                  </p>
                </div>

                {errorMsg && (
                  <div className="auth-alert-error" style={{ marginBottom: '1.15rem' }}>
                    <AlertCircle size={18} />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <form onSubmit={handleLoginSubmit} className="auth-form-body">
                  <div className="auth-field">
                    <label htmlFor="auth-identifier">Correo Electrónico</label>
                    <div className="auth-input-wrap">
                      <Mail size={18} className="auth-input-icon" />
                      <input
                        id="auth-identifier"
                        type="text"
                        placeholder="tucorreo@ejemplo.cl"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        required
                        autoComplete="username"
                      />
                    </div>
                    <span className="auth-field-hint">
                      Usa el correo con el que te registraste (también compatible con tu código{' '}
                      <code>PRO:</code> o <code>EST:</code>).
                    </span>
                  </div>

                  <div className="auth-field">
                    <label htmlFor="auth-password">Contraseña</label>
                    <div className="auth-input-wrap">
                      <Lock size={18} className="auth-input-icon" />
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        placeholder="Ingresa tu contraseña"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        autoComplete="current-password"
                      />
                      <button
                        type="button"
                        className="auth-eye-btn"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label="Mostrar u ocultar contraseña"
                      >
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>

                  <button type="submit" className="auth-submit-btn" disabled={loading}>
                    {loading ? 'Verificando acceso...' : 'Ingresar a Mi Cuenta'}
                    {!loading && <ArrowRight size={18} />}
                  </button>
                </form>

                <div className="auth-help-box">
                  <button
                    type="button"
                    className="auth-help-toggle"
                    onClick={() => setShowHelp(!showHelp)}
                  >
                    <HelpCircle size={16} />
                    <span>¿Ya estás inscrito y no tienes o no recuerdas tu contraseña?</span>
                  </button>

                  {showHelp && (
                    <div className="auth-help-content">
                      <p>
                        <strong>1. Usuarios inscritos anteriormente:</strong> Puedes ingresar con tu
                        correo y la clave temporal <code>GC-XXXXXX</code> que recibiste por correo al
                        ser aprobado. Al entrar, el sistema te llevará de inmediato a crear tu
                        contraseña definitiva.
                      </p>
                      <p>
                        <strong>2. ¿Necesitas que te generemos una nueva clave temporal?</strong>{' '}
                        Solicítala directamente a nuestro equipo de soporte y te la activaremos en
                        minutos:
                      </p>
                      <a
                        href="https://wa.me/56956048293?text=Hola%20Gu%C3%ADa%20a%20la%20Carta%2C%20necesito%20mi%20contrase%C3%B1a%20temporal%20para%20iniciar%20sesi%C3%B3n%20con%20mi%20correo."
                        target="_blank"
                        rel="noreferrer"
                        className="auth-help-whatsapp"
                      >
                        <MessageSquare size={15} /> Solicitar clave temporal por WhatsApp
                      </a>
                    </div>
                  )}
                </div>

                {/* ACCESO RÁPIDO PARA PRUEBAS LOCALES (solo en DEV) */}
                {import.meta.env.DEV && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') && (
                  <div
                    style={{
                      marginTop: '1.25rem',
                      padding: '0.95rem 1.1rem',
                      background: '#f0fdf4',
                      border: '1.5px dashed #86efac',
                      borderRadius: '12px',
                    }}
                  >
                    <p
                      style={{
                        margin: '0 0 0.6rem 0',
                        fontSize: '0.78rem',
                        fontWeight: 800,
                        color: '#065f46',
                        textTransform: 'uppercase',
                        letterSpacing: '0.03em',
                      }}
                    >
                      🧪 Usuarios de Prueba Local (Haz clic para autorrellenar):
                    </p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={() => {
                          setIdentifier('guia.prueba@guiaalacarta.cl');
                          setPassword('Guia2026!');
                        }}
                        style={{
                          background: '#0E5B4C',
                          color: '#fff',
                          border: 'none',
                          borderRadius: '8px',
                          padding: '6px 10px',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        👤 Guía Aprobado (Panel Social)
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIdentifier('borrador.prueba@guiaalacarta.cl');
                          setPassword('Guia2026!');
                        }}
                        style={{
                          background: '#fff',
                          color: '#0A3B31',
                          border: '1px solid #86efac',
                          borderRadius: '8px',
                          padding: '6px 10px',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        📝 Guía en Armado (Borrador)
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIdentifier('inscrito.prueba@guiaalacarta.cl');
                          setPassword('GC-PRUEBA');
                        }}
                        style={{
                          background: '#fff',
                          color: '#92400e',
                          border: '1px solid #fde68a',
                          borderRadius: '8px',
                          padding: '6px 10px',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        🔑 Guía con Clave Temporal (GC-PRUEBA)
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIdentifier('empresa.prueba@guiaalacarta.cl');
                          setPassword('Empresa2026!');
                        }}
                        style={{
                          background: '#fff',
                          color: '#1e293b',
                          border: '1px solid #cbd5e1',
                          borderRadius: '8px',
                          padding: '6px 10px',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        🏢 Empresa B2B
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}

            {viewMode === 'force_change_password' && pendingSession && (
              <>
                <div className="auth-form-header">
                  <span className="auth-form-kicker">
                    <KeyRound size={14} /> Actualización Obligatoria de Seguridad
                  </span>
                  <h2>Crea tu Contraseña Personal</h2>
                  <p>
                    ¡Hola, <strong>{pendingSession.nombre}</strong> ({getRoleLabel(pendingSession.role)})!
                    Como ingresaste con una contraseña temporal, debes definir ahora tu contraseña
                    definitiva para acceder a tu panel.
                  </p>
                </div>

                {errorMsg && (
                  <div className="auth-alert-error" style={{ marginBottom: '1.15rem' }}>
                    <AlertCircle size={18} />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <form onSubmit={handlePasswordChangeSubmit} className="auth-form-body">
                  <div className="auth-field">
                    <label htmlFor="new-password">Nueva Contraseña Definitiva</label>
                    <div className="auth-input-wrap">
                      <Lock size={18} className="auth-input-icon" />
                      <input
                        id="new-password"
                        type={showNewPassword ? 'text' : 'password'}
                        placeholder="Mínimo 6 caracteres (no usar GC-...)"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        required
                        minLength={6}
                      />
                      <button
                        type="button"
                        className="auth-eye-btn"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        aria-label="Mostrar u ocultar contraseña"
                      >
                        {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>

                  <div className="auth-field">
                    <label htmlFor="confirm-new-password">Confirmar Nueva Contraseña</label>
                    <div className="auth-input-wrap">
                      <Lock size={18} className="auth-input-icon" />
                      <input
                        id="confirm-new-password"
                        type={showNewPassword ? 'text' : 'password'}
                        placeholder="Repite tu nueva contraseña"
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        required
                        minLength={6}
                      />
                    </div>
                  </div>

                  <label className="auth-legal-checkbox">
                    <input
                      type="checkbox"
                      checked={acceptNoBypass}
                      onChange={(e) => setAcceptNoBypass(e.target.checked)}
                      required
                    />
                    <span>
                      Acepto los <strong>Términos de Uso y la Cláusula de No-Elusión Comercial</strong>{' '}
                      de Guía a la Carta, comprometiéndome a mantener toda comunicación, reserva y
                      contratación de servicios dentro de la plataforma oficial.
                    </span>
                  </label>

                  <button type="submit" className="auth-submit-btn" disabled={loading}>
                    {loading ? 'Guardando nueva contraseña...' : 'Guardar Contraseña y Continuar'}
                    {!loading && <ArrowRight size={18} />}
                  </button>
                </form>
              </>
            )}

            {viewMode === 'pending_approval' && pendingInfo && (
              <div className="auth-status-box">
                <div className="auth-status-icon">
                  <Clock size={32} />
                </div>
                <h3>Tu cuenta está en proceso de aprobación</h3>
                <p>
                  Hola <strong>{pendingInfo.nombre}</strong>, hemos recibido correctamente tu
                  registro como <strong>{getRoleLabel(pendingInfo.role)}</strong>.
                </p>
                <div className="auth-alert-info" style={{ textAlign: 'left', marginBottom: '1.5rem' }}>
                  <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>
                    Nuestro equipo de administración está validando tus antecedentes. Apenas tu
                    cuenta sea aprobada, recibirás un correo de confirmación y podrás iniciar sesión
                    con este mismo correo y la contraseña que elegiste.
                  </span>
                </div>
                <button
                  type="button"
                  className="auth-submit-btn"
                  onClick={() => {
                    setViewMode('login');
                    setPendingInfo(null);
                  }}
                >
                  Volver al Inicio de Sesión
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default IniciarSesion;
