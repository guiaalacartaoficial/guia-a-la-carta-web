import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Building2,
  UserCheck,
  AlertTriangle,
  X as CloseIcon,
  Search,
  CheckCircle,
  Clock,
  ShieldAlert,
} from 'lucide-react';
import {
  TIPOS_SERVICIO,
  getTipoServicio,
  getDailyPublicPrice,
  computePricing,
  buildDateRange,
  getToday,
  formatCLP,
  isCompanyBlocked,
} from '../../services/marketplaceService';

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

const IDIOMAS_OPCIONES = [
  'Español',
  'Inglés',
  'Portugués',
  'Francés',
  'Alemán',
  'Italiano',
  'Chino Mandarín',
];

const formatGuideLanguages = (idiomas) => {
  if (!Array.isArray(idiomas) || idiomas.length === 0) return 'Español';
  return idiomas
    .map((i) => (typeof i === 'object' ? i.idioma || i.nombre || '' : String(i)))
    .filter(Boolean)
    .join(', ');
};

const AdminEmpresaSolicitudModal = ({
  isOpen,
  initialEmpresa = null,
  empresas = [],
  postulacionesGuias = [],
  postulacionesEstudiantes = [],
  disponibilidad = [],
  loading = false,
  onClose,
  onSubmit,
}) => {
  const hoy = getToday();

  const [empresaId, setEmpresaId] = useState(initialEmpresa?.id || (empresas[0]?.id ?? ''));
  const [tipoServicio, setTipoServicio] = useState('guiado');
  const [servicioTitulo, setServicioTitulo] = useState('');
  const [fechaInicio, setFechaInicio] = useState(hoy);
  const [fechaFin, setFechaFin] = useState('');
  const [horaCitacion, setHoraCitacion] = useState('08:30');
  const [region, setRegion] = useState(initialEmpresa?.region || 'Metropolitana');
  const [puntoEncuentro, setPuntoEncuentro] = useState('');
  const [pax, setPax] = useState(10);
  const [idioma, setIdioma] = useState('Español');
  const [nivelGuia, setNivelGuia] = useState('full');
  const [precioManual, setPrecioManual] = useState('');
  const [briefing, setBriefing] = useState('');

  // Asignación manual
  const [modoAsignacion, setModoAsignacion] = useState('manual_confirmada'); // 'manual_confirmada' | 'solicitar_guia' | 'sin_guia'
  const [selectedGuideKey, setSelectedGuideKey] = useState(''); // 'guia:<id>' | 'estudiante:<id>'
  const [guideSearch, setGuideSearch] = useState('');
  const [bloquearAgenda, setBloquearAgenda] = useState(true);
  const [crearChatOperativo, setCrearChatOperativo] = useState(true);
  const [formError, setFormError] = useState('');

  const precioDia =
    precioManual !== ''
      ? Number(precioManual)
      : getDailyPublicPrice({ tipo: tipoServicio, nivel: nivelGuia });

  const selectedEmpresa = useMemo(
    () => empresas.find((e) => String(e.id) === String(empresaId)) || initialEmpresa || null,
    [empresas, empresaId, initialEmpresa]
  );

  const companyBlockInfo = useMemo(() => {
    if (!selectedEmpresa?.id) return { blocked: false };
    return isCompanyBlocked(selectedEmpresa.id);
  }, [selectedEmpresa]);

  const fechas = useMemo(
    () => buildDateRange(fechaInicio, fechaFin || fechaInicio),
    [fechaInicio, fechaFin]
  );

  const pricing = useMemo(
    () => computePricing({ precioDia: Number(precioDia || 0), dias: Math.max(1, fechas.length) }),
    [precioDia, fechas.length]
  );

  const tipoObj = getTipoServicio(tipoServicio);

  // Catálogo unificado de guías aprobados con cruce de disponibilidad para las fechas elegidas
  const approvedGuides = useMemo(() => {
    const fechasSet = new Set(fechas);
    const buildEntry = (rec, isStudent) => {
      const tipoGuia = isStudent ? 'estudiante' : 'guia';
      const rows = disponibilidad.filter(
        (d) => String(d.guia_id) === String(rec.id) && fechasSet.has(d.fecha)
      );
      const blockedDates = rows
        .filter((d) => d.estado_bloqueo === 'bloqueado')
        .map((d) => d.fecha);
      const freeDates = rows
        .filter((d) => d.estado_bloqueo !== 'bloqueado')
        .map((d) => d.fecha);

      const nombreCompleto = `${rec.nombres || ''} ${rec.apellidos || ''}`.trim() || rec.email || 'Guía';
      const nombrePublico =
        `${rec.nombre_visual || rec.nombres || ''} ${rec.apellido_visual || rec.apellidos || ''}`.trim() ||
        nombreCompleto;
      const codigo =
        rec.codigo ||
        `${isStudent ? 'EST' : 'PRO'}:${String(rec.id).substring(0, 5).toUpperCase()}`;
      const nivel = isStudent ? 'junior' : String(rec.nivel || 'full').toLowerCase();
      const idiomasStr = formatGuideLanguages(rec.idiomas);

      return {
        key: `${tipoGuia}:${rec.id}`,
        id: rec.id,
        tipoGuia,
        isStudent,
        nombreCompleto,
        nombrePublico,
        codigo,
        nivel,
        idiomasStr,
        ciudad: rec.ciudad_trabajo || rec.ciudad_residencia || '',
        blockedDates,
        freeDates,
        hasConflict: blockedDates.length > 0,
        allFreeInCalendar: fechas.length > 0 && freeDates.length === fechas.length,
        raw: rec,
      };
    };

    const pros = postulacionesGuias
      .filter((g) => g.estado === 'aprobado')
      .map((g) => buildEntry(g, false));
    const ests = postulacionesEstudiantes
      .filter((e) => e.estado === 'aprobado')
      .map((e) => buildEntry(e, true));

    return [...pros, ...ests];
  }, [postulacionesGuias, postulacionesEstudiantes, disponibilidad, fechas]);

  const filteredGuides = useMemo(() => {
    const q = guideSearch.trim().toLowerCase();
    if (!q) return approvedGuides;
    return approvedGuides.filter((g) => {
      const hay = [g.nombreCompleto, g.nombrePublico, g.codigo, g.nivel, g.idiomasStr, g.ciudad]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [approvedGuides, guideSearch]);

  const selectedGuide = useMemo(
    () => approvedGuides.find((g) => g.key === selectedGuideKey) || null,
    [approvedGuides, selectedGuideKey]
  );

  if (!isOpen) return null;

  const handleSubmitForm = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!selectedEmpresa?.id) {
      setFormError('Debes seleccionar una empresa registrada.');
      return;
    }
    if (!fechaInicio) {
      setFormError('Debes indicar la fecha de inicio del servicio.');
      return;
    }
    if (fechaFin && fechaFin < fechaInicio) {
      setFormError('La fecha de término no puede ser anterior a la fecha de inicio.');
      return;
    }
    if (modoAsignacion !== 'sin_guia' && !selectedGuide) {
      setFormError('Selecciona un guía aprobado o elige "Crear sin guía (asignar después)".');
      return;
    }

    await onSubmit({
      empresa: selectedEmpresa,
      guide: modoAsignacion === 'sin_guia' ? null : selectedGuide,
      modoAsignacion,
      bloquearAgenda: modoAsignacion === 'manual_confirmada' && Boolean(selectedGuide) && bloquearAgenda,
      crearChatOperativo: modoAsignacion !== 'sin_guia' && Boolean(selectedGuide) && crearChatOperativo,
      data: {
        tipo_servicio: tipoServicio,
        servicio_titulo: servicioTitulo.trim() || tipoObj.label,
        fecha_inicio: fechaInicio,
        fecha_fin: fechaFin || fechaInicio,
        hora_citacion: horaCitacion || '08:30',
        region: region || selectedEmpresa.region || 'Metropolitana',
        punto_encuentro: puntoEncuentro.trim() || 'Por coordinar con operaciones',
        pax: Math.max(1, Number(pax || 1)),
        idioma,
        nivel_guia: nivelGuia,
        precio_dia: Number(precioDia || 0),
        briefing: briefing.trim(),
      },
    });
  };

  const proFiltered = filteredGuides.filter((g) => !g.isStudent);
  const estFiltered = filteredGuides.filter((g) => g.isStudent);

  return (
    <div className="modal-backdrop adm-modal-backdrop">
      <div
        className="adm-modal"
        style={{
          border: '1px solid var(--border, #e2e8f0)',
        }}
      >
        {/* HEADER */}
        <div className="adm-modal-header">
          <div>
            <h3
              style={{
                margin: 0,
                color: '#0A3B31',
                fontSize: '1.18rem',
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <Calendar size={20} color="#0E5B4C" />
              Agendar Servicio y Asignar Guía (Admin B2B)
            </h3>
            <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--text-muted, #64748b)' }}>
              Crea una solicitud oficial para una empresa registrada y asigna un guía de forma manual desde Administración.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: '#f1f5f9',
              border: '1px solid #cbd5e1',
              borderRadius: '8px',
              width: '32px',
              height: '32px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: '#475569',
              flexShrink: 0,
            }}
          >
            <CloseIcon size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmitForm} className="adm-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* 1. EMPRESA REGISTRADA */}
          <div
            style={{
              background: 'var(--admin-bg, #f8fafc)',
              border: '1px solid var(--border, #e2e8f0)',
              borderRadius: '12px',
              padding: '0.9rem 1rem',
            }}
          >
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '0.82rem',
                fontWeight: 700,
                marginBottom: '6px',
                color: '#0A3B31',
              }}
            >
              <Building2 size={15} /> Empresa B2B Registrada *
            </label>
            <select
              value={empresaId}
              onChange={(e) => {
                setEmpresaId(e.target.value);
                const emp = empresas.find((x) => String(x.id) === String(e.target.value));
                if (emp?.region) setRegion(emp.region);
              }}
              className="form-control"
              style={{ width: '100%', padding: '9px 12px', borderRadius: '9px', fontSize: '0.88rem' }}
              required
            >
              <option value="">-- Seleccionar Empresa Registrada --</option>
              {empresas.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.nombre_empresa} {emp.rut_empresa ? `(${emp.rut_empresa})` : ''} ·{' '}
                  {emp.estado === 'activo' ? 'Activa' : emp.estado === 'pendiente' ? 'Pendiente' : 'Pausada'}
                </option>
              ))}
            </select>

            {selectedEmpresa && (
              <div
                style={{
                  marginTop: '8px',
                  fontSize: '0.78rem',
                  color: 'var(--text-muted, #64748b)',
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '6px 14px',
                }}
              >
                <span>
                  <strong>Contacto:</strong> {selectedEmpresa.contacto_operaciones || selectedEmpresa.contacto_nombre || 'S/N'}
                </span>
                <span>
                  <strong>Email:</strong> {selectedEmpresa.email_facturacion || selectedEmpresa.email || 'S/N'}
                </span>
                <span>
                  <strong>Cobro:</strong> Convenio semanal lunes a lunes
                </span>
              </div>
            )}

            {selectedEmpresa && selectedEmpresa.estado !== 'activo' && (
              <div
                style={{
                  marginTop: '8px',
                  padding: '8px 10px',
                  borderRadius: '8px',
                  background: '#fffbeb',
                  border: '1px solid #fde68a',
                  color: '#92400e',
                  fontSize: '0.78rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <AlertTriangle size={15} style={{ flexShrink: 0 }} />
                <span>
                  Esta empresa está actualmente en estado <strong>{selectedEmpresa.estado}</strong>. Como Administrador puedes agendar igual si lo autorizas.
                </span>
              </div>
            )}

            {companyBlockInfo.blocked && (
              <div
                style={{
                  marginTop: '8px',
                  padding: '8px 10px',
                  borderRadius: '8px',
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#991b1b',
                  fontSize: '0.78rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <ShieldAlert size={15} style={{ flexShrink: 0 }} />
                <span>
                  <strong>Atención Finanzas:</strong> Esta empresa registra un ciclo semanal vencido. Puedes continuar bajo autorización administrativa.
                </span>
              </div>
            )}
          </div>

          {/* 2. DATOS DEL SERVICIO Y FECHAS */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(210px, 100%), 1fr))',
              gap: '0.75rem',
            }}
          >
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>
                Tipo de Servicio *
              </label>
              <select
                value={tipoServicio}
                onChange={(e) => setTipoServicio(e.target.value)}
                className="form-control"
                style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', fontSize: '0.86rem' }}
              >
                {TIPOS_SERVICIO.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.icon} {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>
                Nombre / Título del Servicio *
              </label>
              <input
                type="text"
                value={servicioTitulo}
                onChange={(e) => setServicioTitulo(e.target.value)}
                placeholder="Ej: City Tour Santiago VIP + Viña"
                className="form-control"
                style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', fontSize: '0.86rem' }}
                required
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>
                Fecha Inicio *
              </label>
              <input
                type="date"
                value={fechaInicio}
                onChange={(e) => {
                  setFechaInicio(e.target.value);
                  if (fechaFin && fechaFin < e.target.value) setFechaFin(e.target.value);
                }}
                className="form-control"
                style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', fontSize: '0.86rem' }}
                required
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>
                Fecha Término (opcional multi-día)
              </label>
              <input
                type="date"
                value={fechaFin}
                min={fechaInicio || undefined}
                onChange={(e) => setFechaFin(e.target.value)}
                className="form-control"
                style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', fontSize: '0.86rem' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>
                Hora de Citación
              </label>
              <input
                type="time"
                value={horaCitacion}
                onChange={(e) => setHoraCitacion(e.target.value)}
                className="form-control"
                style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', fontSize: '0.86rem' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>
                Región
              </label>
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="form-control"
                style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', fontSize: '0.86rem' }}
              >
                {REGIONES_CHILE.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>
                Idioma de Operación
              </label>
              <select
                value={idioma}
                onChange={(e) => setIdioma(e.target.value)}
                className="form-control"
                style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', fontSize: '0.86rem' }}
              >
                {IDIOMAS_OPCIONES.map((id) => (
                  <option key={id} value={id}>
                    {id}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>
                Pasajeros (Pax)
              </label>
              <input
                type="number"
                min="1"
                max="200"
                value={pax}
                onChange={(e) => setPax(e.target.value)}
                className="form-control"
                style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', fontSize: '0.86rem' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>
                Nivel de Guía
              </label>
              <select
                value={nivelGuia}
                onChange={(e) => {
                  setNivelGuia(e.target.value);
                  setPrecioManual('');
                }}
                className="form-control"
                style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', fontSize: '0.86rem' }}
              >
                <option value="junior">Junior / Asistencia ($45.000 ref.)</option>
                <option value="full">Full / Operativo ($78.000 ref.)</option>
                <option value="senior">Senior / Especialista ($98.000 ref.)</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>
                Tarifa por Día (CLP)
              </label>
              <input
                type="number"
                min="0"
                step="1000"
                value={precioDia}
                onChange={(e) => {
                  setPrecioManual(e.target.value);
                }}
                className="form-control"
                style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', fontSize: '0.86rem' }}
              />
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(240px, 100%), 1fr))',
              gap: '0.75rem',
            }}
          >
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>
                Punto de Encuentro
              </label>
              <input
                type="text"
                value={puntoEncuentro}
                onChange={(e) => setPuntoEncuentro(e.target.value)}
                placeholder="Ej: Lobby Hotel Mandarin Oriental / Aeropuerto SCL"
                className="form-control"
                style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', fontSize: '0.86rem' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>
                Briefing / Observaciones Operativas
              </label>
              <input
                type="text"
                value={briefing}
                onChange={(e) => setBriefing(e.target.value)}
                placeholder="Transporte, requerimientos especiales, dieta, etc."
                className="form-control"
                style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', fontSize: '0.86rem' }}
              />
            </div>
          </div>

          {/* RESUMEN ECONÓMICO */}
          <div
            style={{
              background: '#ecfdf5',
              border: '1px solid #a7f3d0',
              borderRadius: '10px',
              padding: '0.7rem 1rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '8px',
              fontSize: '0.82rem',
              color: '#065f46',
            }}
          >
            <span>
              <strong>{Math.max(1, fechas.length)}</strong>{' '}
              {Math.max(1, fechas.length) === 1 ? 'día' : 'días'} × {formatCLP(precioDia)}
            </span>
            <span>
              Honorario Guía est.: <strong>{formatCLP(pricing.honorario_guia)}</strong> · Fee ({pricing.fee_pct}%):{' '}
              <strong>{formatCLP(pricing.fee_plataforma)}</strong>
            </span>
            <span style={{ fontSize: '0.92rem', fontWeight: 800 }}>
              Total: {formatCLP(pricing.total)}
            </span>
          </div>

          {/* 3. ASIGNACIÓN MANUAL DE GUÍA */}
          <div
            style={{
              background: 'var(--admin-bg, #f8fafc)',
              border: '1.5px solid #0E5B4C',
              borderRadius: '12px',
              padding: '1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.75rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#0A3B31', fontWeight: 800, fontSize: '0.9rem' }}>
              <UserCheck size={17} color="#0E5B4C" />
              Asignación Manual de Guía
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {[
                {
                  id: 'manual_confirmada',
                  label: 'Asignar y Confirmar Ahora',
                  icon: <CheckCircle size={14} />,
                },
                {
                  id: 'solicitar_guia',
                  label: 'Enviar al Guía (por confirmar)',
                  icon: <Clock size={14} />,
                },
                {
                  id: 'sin_guia',
                  label: 'Crear sin Guía (asignar después)',
                  icon: <Calendar size={14} />,
                },
              ].map((opt) => {
                const active = modoAsignacion === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setModoAsignacion(opt.id)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '7px 12px',
                      borderRadius: '9px',
                      border: `1.5px solid ${active ? '#0E5B4C' : '#cbd5e1'}`,
                      background: active ? '#0E5B4C' : '#ffffff',
                      color: active ? '#ffffff' : '#334155',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {opt.icon} {opt.label}
                  </button>
                );
              })}
            </div>

            {modoAsignacion !== 'sin_guia' && (
              <>
                <div style={{ position: 'relative' }}>
                  <Search
                    size={15}
                    style={{
                      position: 'absolute',
                      left: '10px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: '#64748b',
                    }}
                  />
                  <input
                    type="text"
                    value={guideSearch}
                    onChange={(e) => setGuideSearch(e.target.value)}
                    placeholder="Filtrar guía por nombre, código, idioma o ciudad..."
                    className="form-control"
                    style={{
                      width: '100%',
                      padding: '7px 10px 7px 32px',
                      borderRadius: '8px',
                      fontSize: '0.82rem',
                    }}
                  />
                </div>

                <select
                  value={selectedGuideKey}
                  onChange={(e) => {
                    const key = e.target.value;
                    setSelectedGuideKey(key);
                    const found = approvedGuides.find((g) => g.key === key);
                    if (found && precioManual === '') {
                      setNivelGuia(found.nivel);
                    }
                  }}
                  className="form-control"
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '9px', fontSize: '0.86rem' }}
                  required={modoAsignacion !== 'sin_guia'}
                >
                  <option value="">
                    -- Seleccionar Guía Aprobado ({filteredGuides.length} disponibles en catálogo) --
                  </option>
                  {proFiltered.length > 0 && (
                    <optgroup label={`Guías Profesionales PRO (${proFiltered.length})`}>
                      {proFiltered.map((g) => (
                        <option key={g.key} value={g.key}>
                          {g.hasConflict ? '⚠️ [OCUPADO] ' : g.allFreeInCalendar ? '✅ [LIBRE] ' : ''}
                          {g.nombreCompleto} ({g.nivel.toUpperCase()}) · {g.codigo} · {g.idiomasStr}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {estFiltered.length > 0 && (
                    <optgroup label={`Guías Junior / Estudiantes (${estFiltered.length})`}>
                      {estFiltered.map((g) => (
                        <option key={g.key} value={g.key}>
                          {g.hasConflict ? '⚠️ [OCUPADO] ' : g.allFreeInCalendar ? '✅ [LIBRE] ' : ''}
                          {g.nombreCompleto} (JUNIOR) · {g.codigo} · {g.idiomasStr}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>

                {selectedGuide?.hasConflict && (
                  <div
                    style={{
                      padding: '8px 10px',
                      borderRadius: '8px',
                      background: '#fff7ed',
                      border: '1px solid #fdba74',
                      color: '#9a3412',
                      fontSize: '0.78rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <AlertTriangle size={15} style={{ flexShrink: 0 }} />
                    <span>
                      <strong>Conflicto de calendario:</strong> {selectedGuide.nombreCompleto} ya tiene reserva bloqueada el{' '}
                      <strong>{selectedGuide.blockedDates.join(', ')}</strong>. Verifica antes de confirmar.
                    </span>
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.8rem' }}>
                  {modoAsignacion === 'manual_confirmada' && (
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={bloquearAgenda}
                        onChange={(e) => setBloquearAgenda(e.target.checked)}
                      />
                      <span>
                        Bloquear fecha(s) automáticamente en la agenda del guía (<code>disponibilidad_guias</code>)
                      </span>
                    </label>
                  )}
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={crearChatOperativo}
                      onChange={(e) => setCrearChatOperativo(e.target.checked)}
                    />
                    <span>Abrir/vincular sala de chat operativo entre la empresa y el guía</span>
                  </label>
                </div>
              </>
            )}
          </div>

          {formError && (
            <div
              style={{
                padding: '9px 12px',
                borderRadius: '8px',
                background: '#fef2f2',
                border: '1px solid #fca5a5',
                color: '#991b1b',
                fontSize: '0.82rem',
                fontWeight: 600,
              }}
            >
              {formError}
            </div>
          )}

          {/* ACCIONES */}
          <div className="adm-modal-footer" style={{ margin: '0 -1.35rem -1.25rem' }}>
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              style={{
                padding: '9px 16px',
                borderRadius: '9px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#334155',
                cursor: 'pointer',
                fontWeight: 600,
                fontSize: '0.86rem',
              }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              style={{
                padding: '9px 18px',
                borderRadius: '9px',
                border: 'none',
                background: '#0E5B4C',
                color: '#ffffff',
                cursor: loading ? 'not-allowed' : 'pointer',
                fontWeight: 700,
                fontSize: '0.86rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Calendar size={15} />
              {loading
                ? 'Guardando...'
                : modoAsignacion === 'manual_confirmada'
                  ? 'Crear Solicitud y Asignar Guía'
                  : modoAsignacion === 'solicitar_guia'
                    ? 'Crear y Enviar al Guía'
                    : 'Crear Solicitud Pendiente'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AdminEmpresaSolicitudModal;
