import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle,
  Clock,
  CreditCard,
  Lock,
  MapPin,
  Search,
  ShieldCheck,
  Users,
  AlertTriangle,
  Copy,
} from 'lucide-react';
import emailService from '../services/emailService';
import { supabase } from '../services/supabase';
import { getCompanyBillingProfile } from '../services/operationsService';
import {
  TIPOS_SERVICIO,
  getTipoServicio,
  getDailyPublicPrice,
  computePricing,
  buildDateRange,
  createSolicitud,
  findAvailableGuides,
  validateCheckoutTexts,
  getBillingMode,
  getBillingWeek,
  getMarketplaceConfig,
  isCompanyBlocked,
  getToday,
  formatCLP,
  formatFechaLarga,
} from '../services/marketplaceService';
import analyticsService from '../services/analyticsService';
import './Marketplace.css';

const REGIONES = [
  'Arica y Parinacota', 'Tarapacá', 'Antofagasta', 'Atacama', 'Coquimbo', 'Valparaíso',
  'Metropolitana', "O'Higgins", 'Maule', 'Ñuble', 'Biobío', 'La Araucanía', 'Los Ríos',
  'Los Lagos', 'Aysén', 'Magallanes',
];
const IDIOMAS = ['Español', 'Inglés', 'Portugués', 'Francés', 'Alemán'];
const STEPS = ['Servicio', 'Fechas y grupo', 'Tus datos', 'Resumen'];

const SolicitudWizard = ({ session, initial = {} }) => {
  const modo = getBillingMode(session);
  const cfg = getMarketplaceConfig();
  const blocked = useMemo(
    () => (modo === 'semanal' ? isCompanyBlocked(session.id) : { blocked: false }),
    [modo, session]
  );

  const [step, setStep] = useState(1);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState(null);
  const [copied, setCopied] = useState(false);

  // Analítica: Medición de avance en el embudo
  useEffect(() => {
    analyticsService.trackFunnelStep(step, STEPS[step - 1] || ('Paso ' + step), {
      modo_cobro: modo,
      servicio: form.servicio_titulo || form.tipo_servicio,
    });
  }, [step]);

  const [form, setForm] = useState({
    tipo_servicio: initial.tipo || 'guiado',
    guia_id: initial.guia_id || '',
    guia_nombre_publico: initial.guia_nombre || '',
    guia_codigo: initial.codigo || '',
    servicio_id: initial.servicio_id || '',
    servicio_titulo: initial.servicio || '',
    precio_servicio: initial.precio ? Number(initial.precio) : 0,
    asignacion: initial.guia_id ? 'elegido' : 'buscar', // elegido | buscar | admin
    nivel_guia: initial.nivel || 'Full',
    region: initial.region || '',
    fecha_inicio: initial.fecha || '',
    fecha_fin: '',
    hora_citacion: '08:30',
    punto_encuentro: '',
    pax: 10,
    idioma: 'Español',
    briefing: '',
    solicitante_tipo: 'empresa_no_registrada',
    empresa: '',
    contacto_nombre: '',
    email: '',
    telefono: '',
    rut: '',
    politicas_aceptadas: false,
  });

  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState(null);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const tipo = getTipoServicio(form.tipo_servicio);
  const hoy = getToday();

  // Datos corporativos autocompletados para empresas registradas
  useEffect(() => {
    if (modo === 'semanal') {
      const b = getCompanyBillingProfile(session.id, session.raw || session) || {};
      setForm((f) => ({
        ...f,
        empresa: b.nombre_empresa || session.nombre_empresa || session.nombre || f.empresa,
        contacto_nombre: b.contacto_operaciones || session.contacto_nombre || f.contacto_nombre,
        email: b.email_facturacion || session.email || f.email,
        telefono: b.telefono_operaciones || session.telefono || f.telefono,
        rut: b.rut_empresa || f.rut,
      }));
    }
  }, [modo, session]);

  const fechas = useMemo(() => buildDateRange(form.fecha_inicio, form.fecha_fin), [form.fecha_inicio, form.fecha_fin]);
  const precioDia = getDailyPublicPrice({ tipo: form.tipo_servicio, nivel: form.nivel_guia, precioServicio: form.precio_servicio });
  const pricing = computePricing({ precioDia, dias: fechas.length || 1 });
  const semana = fechas[0] ? getBillingWeek(fechas[0]) : null;

  const runSearch = async () => {
    if (!form.fecha_inicio) {
      setError('Indica la fecha de inicio para buscar guías libres.');
      return;
    }
    setError('');
    setSearching(true);
    try {
      const res = await findAvailableGuides({
        fechas,
        idioma: form.idioma,
        region: form.region,
        nivel: tipo.usaNivel ? form.nivel_guia : '',
      });
      setSearchResults(res);
    } finally {
      setSearching(false);
    }
  };

  const pickGuide = (g) => {
    setForm((f) => ({
      ...f,
      guia_id: g.id,
      guia_nombre_publico: g.nombre_publico,
      guia_codigo: g.codigo,
      nivel_guia: g.nivel.charAt(0).toUpperCase() + g.nivel.slice(1),
      asignacion: 'elegido',
    }));
  };

  const clearGuide = () => {
    setForm((f) => ({ ...f, guia_id: '', guia_nombre_publico: '', guia_codigo: '', asignacion: 'buscar' }));
  };

  const validateStep = (n) => {
    if (n === 1) {
      if (!tipo.urgente && form.asignacion === 'elegido' && !form.guia_id) return 'Selecciona un guía o elige otra opción de asignación.';
    }
    if (n === 2) {
      if (!form.fecha_inicio) return 'Indica la fecha de inicio del servicio.';
      if (form.fecha_inicio < hoy) return 'La fecha de inicio no puede ser anterior a hoy.';
      if (form.fecha_fin && form.fecha_fin < form.fecha_inicio) return 'La fecha de término no puede ser anterior al inicio.';
      if (fechas.length >= 21 && form.fecha_fin && form.fecha_fin > fechas[fechas.length - 1]) return 'El máximo por solicitud es de 21 días.';
      if (!form.punto_encuentro.trim()) return 'Indica el punto de encuentro.';
      if (!form.pax || Number(form.pax) < 1) return 'Indica la cantidad de pasajeros.';
      const shield = validateCheckoutTexts(
        [
          { text: form.punto_encuentro, label: 'Punto de encuentro' },
          { text: form.briefing, label: 'Briefing / requerimientos' },
        ],
        { autorNombre: form.empresa || 'Solicitante', tipo: modo === 'semanal' ? 'empresa' : 'cliente' }
      );
      if (!shield.valid) return shield.reason;
    }
    if (n === 3) {
      if (!form.empresa.trim() || !form.contacto_nombre.trim()) return 'Completa el nombre y el contacto operativo.';
      if (!/^\S+@\S+\.\S+$/.test(form.email)) return 'Ingresa un correo válido.';
      if (!form.telefono.trim()) return 'Ingresa un teléfono de contacto (solo lo ve Administración).';
      if (form.solicitante_tipo === 'empresa_no_registrada' && modo !== 'semanal' && !form.rut.trim()) {
        return 'Ingresa el RUT de la empresa para emitir la factura.';
      }
    }
    return '';
  };

  const goNext = () => {
    const msg = validateStep(step);
    if (msg) {
      setError(msg);
      return;
    }
    setError('');
    setStep((s) => Math.min(4, s + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goBack = () => {
    setError('');
    setStep((s) => Math.max(1, s - 1));
  };

  const handleSubmit = async () => {
    for (const n of [1, 2, 3]) {
      const msg = validateStep(n);
      if (msg) {
        setError(msg);
        setStep(n);
        return;
      }
    }
    if (!form.politicas_aceptadas) {
      setError('Debes aceptar las políticas de cancelación y garantía de reemplazo para continuar.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const sol = await createSolicitud(
        {
          ...form,
          guia_id: tipo.urgente || form.asignacion === 'admin' ? '' : form.guia_id,
          fecha_fin: form.fecha_fin || form.fecha_inicio,
        },
        session
      );

      // Compatibilidad con el panel Admin existente (tabla 'reservas')
      try {
        await supabase.from('reservas').insert([
          {
            empresa: form.empresa,
            contacto_nombre: form.contacto_nombre,
            email: form.email,
            telefono: form.telefono,
            fecha_servicio: form.fecha_inicio,
            pax: String(form.pax),
            destino: form.servicio_titulo || tipo.label,
            idioma: form.idioma,
            nivel_guia: form.nivel_guia,
            comentarios: `Solicitud ${sol.id} · ${tipo.label} · ${fechas.length} día(s) · ${form.guia_nombre_publico || 'Asignación por Administración'} · ${form.briefing}`,
          },
        ]);
      } catch {
        // respaldo local ya guardado
      }

      try {
        await emailService.send('solicitud_reserva', {
          tipo_solicitud: `Nueva solicitud ${sol.id} (${tipo.label})`,
          nombre: form.empresa,
          email: form.email,
          mensaje: `Solicitud ${sol.id}: ${form.servicio_titulo || tipo.label}, ${fechas[0]}${fechas.length > 1 ? ` a ${fechas[fechas.length - 1]}` : ''}, ${form.pax} pax, total ${formatCLP(sol.precio.total)}. Modo de cobro: ${sol.modo_cobro}.`,
        });
      } catch {
        // notificación opcional
      }

      // Analítica: Conversión de Solicitud
      analyticsService.trackBookingSubmission({
        orderId: sol.id,
        totalAmount: sol.precio?.total || 0,
        clientType: sol.modo_cobro === 'semanal' ? 'b2b_empresa' : 'particular',
        paymentType: sol.modo_cobro === 'semanal' ? 'facturacion_semanal' : 'webpay',
        guideCount: 1,
      });

      setCreated(sol);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      setError(e.message || 'No se pudo registrar la solicitud.');
    } finally {
      setSubmitting(false);
    }
  };

  // -------------------------------------------------------------------------
  // Pantalla de éxito
  // -------------------------------------------------------------------------
  if (created) {
    const link = `${window.location.origin}/solicitud/${created.id}`;
    return (
      <div className="m6-card m6-success">
        <div className="m6-success-icon"><CheckCircle size={46} /></div>
        <h2>¡Solicitud enviada!</h2>
        <p className="m6-code">{created.id}</p>
        <p>
          {created.estado === 'escalada'
            ? 'Administración asignará el guía más adecuado y te avisaremos en este mismo seguimiento.'
            : `El guía tiene ${cfg.sla_horas_aceptacion} horas para responder. Si no lo hace, Administración te propondrá un reemplazo.`}
        </p>
        <p className="m6-muted">
          {created.modo_cobro === 'semanal'
            ? 'Al confirmarse, el servicio se acumulará en tu estado de cuenta semanal.'
            : `Cuando el guía acepte tendrás ${cfg.plazo_pago_anticipado_horas} horas para pagar con Webpay y confirmar la reserva.`}
        </p>
        <div className="m6-link-box">
          <code>{link}</code>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              navigator.clipboard?.writeText(link);
              setCopied(true);
              setTimeout(() => setCopied(false), 2500);
            }}
          >
            <Copy size={14} /> {copied ? '¡Copiado!' : 'Copiar'}
          </button>
        </div>
        <p className="m6-muted">Guarda este enlace: es tu seguimiento y desde ahí se realiza el pago si corresponde.</p>
        <div className="m6-actions-center">
          <Link to={`/solicitud/${created.id}`} className="btn btn-primary">Ver seguimiento <ArrowRight size={16} /></Link>
          {session?.role === 'empresa' && <Link to="/portal-b2b" className="btn btn-outline">Ir a mi Portal B2B</Link>}
          <Link to="/tienda" className="btn btn-outline">Volver a la Tienda</Link>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Wizard
  // -------------------------------------------------------------------------
  return (
    <div className="m6-wizard">
      {/* Barra de progreso */}
      <ol className="m6-progress">
        {STEPS.map((label, i) => (
          <li key={label} className={`${step === i + 1 ? 'active' : ''} ${step > i + 1 ? 'done' : ''}`}>
            <span>{step > i + 1 ? <CheckCircle size={15} /> : i + 1}</span>
            <em>{label}</em>
          </li>
        ))}
      </ol>

      {modo === 'semanal' && blocked.blocked && (
        <div className="m6-alert danger">
          <Lock size={18} />
          <div>
            <strong>Cuenta bloqueada por estado de cuenta vencido ({formatCLP(blocked.deudaVencida)}).</strong>
            <span>Regulariza el pago en tu Portal B2B para volver a solicitar servicios.</span>
          </div>
          <Link to="/portal-b2b" className="btn btn-primary">Ir a Pagos</Link>
        </div>
      )}

      <div className="m6-card">
        {/* PASO 1 */}
        {step === 1 && (
          <div>
            <h2>¿Qué servicio necesitas?</h2>
            <div className="m6-tipos">
              {TIPOS_SERVICIO.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`m6-tipo ${form.tipo_servicio === t.id ? 'active' : ''}`}
                  onClick={() => set('tipo_servicio', t.id)}
                >
                  <span className="m6-tipo-icon">{t.icon}</span>
                  <strong>{t.label}</strong>
                  <small>{t.desc}</small>
                </button>
              ))}
            </div>

            <div className="m6-field">
              <label>Nombre del tour o servicio</label>
              <input
                type="text"
                value={form.servicio_titulo}
                placeholder="Ej: Trekking Glaciar El Morado o City Tour privado"
                onChange={(e) => set('servicio_titulo', e.target.value)}
              />
            </div>

            {tipo.urgente ? (
              <div className="m6-alert warning">
                <AlertTriangle size={18} />
                <div>
                  <strong>Servicio SOS</strong>
                  <span>Se publica en la Bolsa de Turnos y Administración asigna el guía en menos de {cfg.sla_horas_sos} h.</span>
                </div>
              </div>
            ) : form.guia_id ? (
              <div className="m6-guide-chosen">
                <ShieldCheck size={20} />
                <div>
                  <small>Guía seleccionado</small>
                  <strong>{form.guia_nombre_publico} · {form.guia_codigo}</strong>
                </div>
                <button type="button" className="btn btn-outline" onClick={clearGuide}>Cambiar</button>
              </div>
            ) : (
              <>
                <div className="m6-field">
                  <label>¿Cómo quieres asignar al guía?</label>
                  <div className="m6-segment">
                    <button type="button" className={form.asignacion === 'buscar' ? 'active' : ''} onClick={() => set('asignacion', 'buscar')}>
                      <Search size={14} /> Buscar guías libres en mi fecha
                    </button>
                    <button type="button" className={form.asignacion === 'admin' ? 'active' : ''} onClick={() => set('asignacion', 'admin')}>
                      <ShieldCheck size={14} /> Que Administración asigne
                    </button>
                  </div>
                </div>

                {form.asignacion === 'buscar' && (
                  <div className="m6-search">
                    <div className="m6-grid-4">
                      <div className="m6-field">
                        <label>Desde</label>
                        <input type="date" min={hoy} value={form.fecha_inicio} onChange={(e) => set('fecha_inicio', e.target.value)} />
                      </div>
                      <div className="m6-field">
                        <label>Hasta (opcional)</label>
                        <input type="date" min={form.fecha_inicio || hoy} value={form.fecha_fin} onChange={(e) => set('fecha_fin', e.target.value)} />
                      </div>
                      <div className="m6-field">
                        <label>Idioma</label>
                        <select value={form.idioma} onChange={(e) => set('idioma', e.target.value)}>
                          {IDIOMAS.map((i) => <option key={i}>{i}</option>)}
                        </select>
                      </div>
                      <div className="m6-field">
                        <label>Región</label>
                        <select value={form.region} onChange={(e) => set('region', e.target.value)}>
                          <option value="">Cualquiera</option>
                          {REGIONES.map((r) => <option key={r}>{r}</option>)}
                        </select>
                      </div>
                    </div>
                    {tipo.usaNivel && (
                      <div className="m6-field m6-inline">
                        <label>Nivel</label>
                        <select value={form.nivel_guia} onChange={(e) => set('nivel_guia', e.target.value)}>
                          <option>Junior</option><option>Full</option><option>Senior</option>
                        </select>
                      </div>
                    )}
                    <button type="button" className="btn btn-primary" onClick={runSearch} disabled={searching}>
                      <Search size={16} /> {searching ? 'Buscando…' : 'Buscar guías libres'}
                    </button>

                    {searchResults && (
                      <div className="m6-results">
                        {searchResults.length === 0 ? (
                          <p className="m6-muted">No hay guías libres con esos criterios. Prueba otra fecha/idioma o elige “Que Administración asigne”.</p>
                        ) : (
                          searchResults.map((g) => (
                            <div key={g.id} className="m6-result">
                              <img src={g.foto} alt={g.nombre_publico} onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = '/logo.webp'; }} />
                              <div>
                                <strong>{g.nombre_publico}</strong>
                                <small>{g.codigo} · {g.nivel.toUpperCase()} · {g.region}</small>
                                <small>Idiomas: {g.idiomas.join(', ') || '—'} {g.tiene_pitch ? '· 🎙️ con pitch' : ''}</small>
                              </div>
                              <div className="m6-result-actions">
                                <Link to={`/guias/${g.id}`} target="_blank" className="btn btn-outline">Ver perfil</Link>
                                <button type="button" className="btn btn-primary" onClick={() => pickGuide(g)}>Elegir</button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* PASO 2 */}
        {step === 2 && (
          <div>
            <h2>Fechas y detalles de la operación</h2>
            <div className="m6-grid-2">
              <div className="m6-field">
                <label><Calendar size={14} /> Fecha de inicio *</label>
                <input type="date" min={hoy} value={form.fecha_inicio} onChange={(e) => set('fecha_inicio', e.target.value)} />
              </div>
              <div className="m6-field">
                <label><Calendar size={14} /> Fecha de término {tipo.multiDia ? '*' : '(si son varios días)'}</label>
                <input type="date" min={form.fecha_inicio || hoy} value={form.fecha_fin} onChange={(e) => set('fecha_fin', e.target.value)} />
              </div>
              <div className="m6-field">
                <label><Clock size={14} /> Hora de citación *</label>
                <input type="time" value={form.hora_citacion} onChange={(e) => set('hora_citacion', e.target.value)} />
              </div>
              <div className="m6-field">
                <label><Users size={14} /> Pasajeros (pax) *</label>
                <input type="number" min="1" value={form.pax} onChange={(e) => set('pax', e.target.value)} />
              </div>
              <div className="m6-field m6-span-2">
                <label><MapPin size={14} /> Punto de encuentro exacto *</label>
                <input type="text" value={form.punto_encuentro} placeholder="Ej: Lobby Hotel Sheraton / Puerta 4 Aeropuerto SCL" onChange={(e) => set('punto_encuentro', e.target.value)} />
              </div>
              <div className="m6-field">
                <label>Idioma requerido</label>
                <select value={form.idioma} onChange={(e) => set('idioma', e.target.value)}>
                  {IDIOMAS.map((i) => <option key={i}>{i}</option>)}
                </select>
              </div>
              <div className="m6-field">
                <label>Región de la operación</label>
                <select value={form.region} onChange={(e) => set('region', e.target.value)}>
                  <option value="">Seleccionar…</option>
                  {REGIONES.map((r) => <option key={r}>{r}</option>)}
                </select>
              </div>
              {tipo.usaNivel && !form.guia_id && (
                <div className="m6-field">
                  <label>Nivel de guía</label>
                  <select value={form.nivel_guia} onChange={(e) => set('nivel_guia', e.target.value)}>
                    <option value="Junior">Junior (asistencia)</option>
                    <option value="Full">Full (operativo estándar)</option>
                    <option value="Senior">Senior (especializado / VIP)</option>
                  </select>
                </div>
              )}
              <div className="m6-field m6-span-2">
                <label>Briefing, transporte o requerimientos especiales</label>
                <textarea
                  rows="3"
                  value={form.briefing}
                  placeholder="Ej: Van Sprinter patente PPKL-82, grupo con 2 personas con movilidad reducida…"
                  onChange={(e) => set('briefing', e.target.value)}
                />
                <small className="m6-muted">
                  <ShieldCheck size={12} /> Por seguridad comercial no se permiten teléfonos, correos ni redes sociales en este campo.
                </small>
              </div>
            </div>
            {fechas.length > 0 && (
              <p className="m6-chip-row">
                <span className="m6-chip"><Calendar size={13} /> {fechas.length} {fechas.length === 1 ? 'día' : 'días'}: {formatFechaLarga(fechas[0])}{fechas.length > 1 ? ` → ${formatFechaLarga(fechas[fechas.length - 1])}` : ''}</span>
              </p>
            )}
          </div>
        )}

        {/* PASO 3 */}
        {step === 3 && (
          <div>
            <h2>Tus datos de contacto y facturación</h2>
            {modo === 'semanal' ? (
              <div className="m6-alert success">
                <ShieldCheck size={18} />
                <div>
                  <strong>Empresa registrada: {form.empresa}</strong>
                  <span>Tus datos fueron autocompletados desde tu perfil corporativo.</span>
                </div>
              </div>
            ) : (
              <div className="m6-alert info">
                <CreditCard size={18} />
                <div>
                  <strong>Pago anticipado con Webpay</strong>
                  <span>
                    Las empresas con cuenta pagan en un estado de cuenta semanal.{' '}
                    <Link to="/registro-empresa">Registra tu empresa</Link> o <Link to="/iniciar-sesion">inicia sesión</Link>.
                  </span>
                </div>
              </div>
            )}

            {modo !== 'semanal' && (
              <div className="m6-field">
                <label>Soy…</label>
                <div className="m6-segment">
                  <button type="button" className={form.solicitante_tipo === 'empresa_no_registrada' ? 'active' : ''} onClick={() => set('solicitante_tipo', 'empresa_no_registrada')}>Empresa / agencia</button>
                  <button type="button" className={form.solicitante_tipo === 'particular' ? 'active' : ''} onClick={() => set('solicitante_tipo', 'particular')}>Particular / grupo</button>
                </div>
              </div>
            )}

            <div className="m6-grid-2">
              <div className="m6-field">
                <label>{form.solicitante_tipo === 'particular' ? 'Nombre del solicitante' : 'Empresa / agencia'} *</label>
                <input type="text" value={form.empresa} disabled={modo === 'semanal'} onChange={(e) => set('empresa', e.target.value)} />
              </div>
              <div className="m6-field">
                <label>Contacto operativo *</label>
                <input type="text" value={form.contacto_nombre} onChange={(e) => set('contacto_nombre', e.target.value)} />
              </div>
              <div className="m6-field">
                <label>Correo *</label>
                <input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} />
              </div>
              <div className="m6-field">
                <label>Teléfono 24/7 * <small>(solo Administración)</small></label>
                <input type="tel" value={form.telefono} onChange={(e) => set('telefono', e.target.value)} />
              </div>
              <div className="m6-field">
                <label>RUT {form.solicitante_tipo === 'particular' ? '(opcional)' : 'empresa *'}</label>
                <input type="text" value={form.rut} placeholder="12.345.678-9" onChange={(e) => set('rut', e.target.value)} />
              </div>
            </div>
          </div>
        )}

        {/* PASO 4 */}
        {step === 4 && (
          <div>
            <h2>Resumen y confirmación</h2>
            <div className="m6-summary">
              <div className="m6-summary-block">
                <h4>{tipo.icon} {form.servicio_titulo || tipo.label}</h4>
                <ul>
                  <li><Calendar size={14} /> {fechas.length} {fechas.length === 1 ? 'día' : 'días'} · {formatFechaLarga(fechas[0])}{fechas.length > 1 ? ` → ${formatFechaLarga(fechas[fechas.length - 1])}` : ''}</li>
                  <li><Clock size={14} /> Citación {form.hora_citacion} hrs · {form.pax} pax · {form.idioma}</li>
                  <li><MapPin size={14} /> {form.punto_encuentro}</li>
                  <li><ShieldCheck size={14} /> {form.guia_nombre_publico ? `${form.guia_nombre_publico} (${form.guia_codigo})` : 'Asignación por Administración'}</li>
                </ul>
              </div>

              <div className="m6-price">
                <h4>Desglose de la tarifa</h4>
                <div className="m6-price-row"><span>{formatCLP(pricing.precio_dia)} × {pricing.dias} {pricing.dias === 1 ? 'día' : 'días'}</span><strong>{formatCLP(pricing.subtotal)}</strong></div>
                {pricing.recargos.map((r) => (
                  <div className="m6-price-row" key={r.label}><span>{r.label}</span><strong>{formatCLP(r.monto)}</strong></div>
                ))}
                <div className="m6-price-row total"><span>Total a pagar</span><strong>{formatCLP(pricing.total)}</strong></div>
                <div className="m6-price-note">
                  Incluye honorarios del guía (~{formatCLP(pricing.honorario_guia)}) y fee de coordinación Guía a la Carta ({pricing.fee_pct}% · ~{formatCLP(pricing.fee_plataforma)}). Garantía de reemplazo operativo incluida.
                </div>
              </div>
            </div>

            {modo === 'semanal' ? (
              <div className="m6-alert info">
                <CreditCard size={18} />
                <div>
                  <strong>Cobro acumulado semanal (lunes a lunes)</strong>
                  <span>
                    Este servicio se facturará en el estado de cuenta que cierra el <b>{semana ? formatFechaLarga(semana.cierre) : '—'}</b>.
                    Debes pagarlo hasta esa fecha; tienes {cfg.gracia_dias_cobro} días de gracia ({semana ? `hasta el ${formatFechaLarga(semana.ultimo_dia_gracia)}` : ''}) y luego la cuenta se bloquea hasta regularizar.
                  </span>
                </div>
              </div>
            ) : (
              <div className="m6-alert info">
                <CreditCard size={18} />
                <div>
                  <strong>Pago anticipado</strong>
                  <span>Cuando el guía acepte, tendrás {cfg.plazo_pago_anticipado_horas} h para pagar {formatCLP(pricing.total)} con Webpay. Sin pago, la reserva se libera.</span>
                </div>
              </div>
            )}

            <label className="m6-check">
              <input type="checkbox" checked={form.politicas_aceptadas} onChange={(e) => set('politicas_aceptadas', e.target.checked)} />
              <span>
                Acepto las políticas: cancelaciones con menos de 48 h pasan por Administración (puede aplicar cargo de gestión), garantía de reemplazo operativo y cláusula de no-elusión de Guía a la Carta.
              </span>
            </label>
          </div>
        )}

        {error && (
          <div className="m6-alert danger m6-error">
            <AlertTriangle size={16} /> <span>{error}</span>
          </div>
        )}

        <div className="m6-nav">
          {step > 1 ? (
            <button type="button" className="btn btn-outline" onClick={goBack}><ArrowLeft size={16} /> Atrás</button>
          ) : <span />}
          {step < 4 ? (
            <button type="button" className="btn btn-primary" onClick={goNext}>Continuar <ArrowRight size={16} /></button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={handleSubmit} disabled={submitting || blocked.blocked}>
              {submitting ? 'Enviando…' : 'Enviar solicitud'} <ArrowRight size={16} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default SolicitudWizard;
