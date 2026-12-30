import React from 'react';
import * as XLSX from 'xlsx';
import {
  Award,
  X as CloseIcon,
  Plus,
  Download,
  ExternalLink,
  RefreshCw,
  Search,
  Eye,
  Save,
  Edit,
  Bell,
  MessageCircle,
  Pause,
  Check,
  XCircle,
  Trash2,
} from 'lucide-react';
import { deleteStoreService } from '../../services/profileService';

const CATEGORIAS_TIENDA_ADMIN = [
  'Trekking y Montaña',
  'City Tour y Patrimonio',
  'Vinos y Gastronomía',
  'Naturaleza y Avistamiento',
  'Giras de Estudio',
  'Asistencia / Transfer / Check-in',
  'Expedición a Medida',
  'Naturaleza y Aventura',
  'Gastronómico y Enoturismo',
];

const REGIONES_ADMIN_CHILE = [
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

export const exportarServiciosTiendaExcel = (servicesList = []) => {
  if (!servicesList || servicesList.length === 0) {
    alert('No hay experiencias de la Tienda para exportar.');
    return;
  }
  const rows = servicesList.map((srv) => ({
    'ID': srv.id || '',
    'Título': srv.titulo || '',
    'Subtítulo': srv.subtitulo || '',
    'Categoría': srv.categoria || '',
    'Región': srv.region || '',
    'Destino Específico': srv.destino_especifico || '',
    'Duración': srv.duracion || '',
    'Modalidad': srv.modalidad || '',
    'Dificultad': srv.dificultad || '',
    'Cupo Máx': srv.cupo_maximo || srv.capacidad_max || '',
    'Idiomas': Array.isArray(srv.idiomas) ? srv.idiomas.join(', ') : (srv.idiomasText || ''),
    'Autor': srv.autor_nombre_publico || '',
    'Código Autor': srv.autor_codigo || '',
    'Tipo Operador': srv.operador_tipo || 'mismo',
    'Tarifa Líquida Guía (CLP)': Number(srv.tarifa_guia ?? srv.tarifa_liquida_guia ?? 0),
    'Comisión (%)': Number(srv.comision_porcentaje ?? srv.porcentaje_comision ?? 0),
    'Precio Público Tienda (CLP)': Number(srv.precio_publico || 0),
    'Estado': srv.estado || 'pendiente',
    'Observación Admin': srv.observacion_admin || '',
    'Fecha Creación': srv.created_at ? new Date(srv.created_at).toLocaleDateString('es-CL') : '',
  }));
  const hoja = XLSX.utils.json_to_sheet(rows);
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, hoja, 'Catalogo_Tienda');
  XLSX.writeFile(libro, `Servicios_Tienda_${new Date().toISOString().slice(0, 10)}.xlsx`);
};

const AdminTiendaSection = React.memo(function AdminTiendaSection(props) {
  const {
    tiendaSearch = '',
    setTiendaSearch,
    tiendaServices = [],
    setTiendaServices,
    tiendaFilter = 'todas',
    setTiendaFilter,
    editingStoreServiceId,
    setEditingStoreServiceId,
    storeServiceDraft = {},
    setStoreServiceDraft,
    handleOpenNewStoreService,
    fetchData,
    loading = false,
    addToast,
    expandedId,
    setExpandedId,
    setPreviewStoreServiceModal,
    calculateStoreServiceCompleteness,
    handleSaveStoreServiceAdmin,
    handleStartEditStoreService,
    handleRequestStoreServiceCorrectionAdmin,
    handleOpenGuideChatFromStoreService,
    handleTogglePauseStoreService,
    handleModerateStoreService,
    postulacionesGuias = [],
    postulacionesEstudiantes = [],
  } = props.ctx || props;

  const renderStoreServiceForm = (isNew = false) => {
    const tarifaNum = Math.max(0, Number(storeServiceDraft.tarifa_guia || 0));
    const comisionNum = Math.max(0, Number(storeServiceDraft.comision_porcentaje ?? 20));
    const precioCalculado = Math.round(tarifaNum * (1 + comisionNum / 100));
    const approvedPros = postulacionesGuias.filter((g) => g.estado === 'aprobado');
    const approvedEst = postulacionesEstudiantes.filter((e) => e.estado === 'aprobado');

    const handleAuthorSelectChange = (selectedId) => {
      if (!selectedId) return;
      const gPro = approvedPros.find((g) => String(g.id) === String(selectedId));
      const gEst = !gPro ? approvedEst.find((e) => String(e.id) === String(selectedId)) : null;
      const guide = gPro || gEst;
      if (!guide) return;
      const firstName = String(guide.nombre_visual || guide.nombres || '').trim();
      const lastInitial = String(guide.apellido_visual || guide.apellidos || '').trim().charAt(0);
      const publicName = lastInitial ? `${firstName} ${lastInitial}.` : firstName;
      const prefix = gEst ? 'EST:' : 'PRO:';
      const code = guide.codigo || `${prefix}${String(guide.id).substring(0, 5).toUpperCase()}`;
      setStoreServiceDraft((prev) => ({
        ...prev,
        autor_id: guide.id,
        autor_rol: gEst ? 'estudiante' : 'guia',
        autor_nombre_publico: publicName || prev.autor_nombre_publico,
        autor_codigo: code,
        autor_foto: guide.url_foto || prev.autor_foto || '/logo.webp',
        autor_nivel: gEst ? 'Junior' : (guide.nivel || 'Full'),
      }));
    };

    return (
      <div
        style={{
          background: 'var(--card-bg, #ffffff)',
          border: isNew ? '2px solid #0E5B4C' : '1px solid #cbd5e1',
          borderRadius: '14px',
          padding: '1.25rem 1.4rem',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '8px' }}>
          <div>
            <h4 style={{ margin: 0, color: '#0A3B31', display: 'flex', alignItems: 'center', gap: '8px' }}>
              {isNew ? <Plus size={18} /> : <Edit size={18} />}
              {isNew ? 'Crear Nueva Experiencia en /tienda' : `Editando Experiencia: ${storeServiceDraft.titulo || ''}`}
            </h4>
            <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: '#64748b' }}>
              Configura la ficha comercial, fotos, tarifa líquida del guía, porcentaje de comisión y estado en Tienda.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingStoreServiceId(null);
              setStoreServiceDraft({});
            }}
            className="btn btn-cancel"
          >
            <CloseIcon size={15} /> Cerrar
          </button>
        </div>

        <div className="edit-form-grid">
          <div className="form-group">
            <label>Título de la Experiencia *</label>
            <input
              value={storeServiceDraft.titulo || ''}
              onChange={(e) => setStoreServiceDraft((p) => ({ ...p, titulo: e.target.value }))}
              placeholder="Ej: Trekking Geológico Embalse El Yeso..."
              className="form-control"
            />
          </div>
          <div className="form-group">
            <label>Subtítulo Comercial</label>
            <input
              value={storeServiceDraft.subtitulo || ''}
              onChange={(e) => setStoreServiceDraft((p) => ({ ...p, subtitulo: e.target.value }))}
              placeholder="Resumen corto atractivo para el cliente"
              className="form-control"
            />
          </div>

          <div className="form-group">
            <label>Categoría</label>
            <select
              value={storeServiceDraft.categoria || 'Trekking y Montaña'}
              onChange={(e) => setStoreServiceDraft((p) => ({ ...p, categoria: e.target.value }))}
              className="form-control"
            >
              {Array.from(new Set([...CATEGORIAS_TIENDA_ADMIN, storeServiceDraft.categoria].filter(Boolean))).map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Región</label>
            <select
              value={storeServiceDraft.region || 'Metropolitana'}
              onChange={(e) => setStoreServiceDraft((p) => ({ ...p, region: e.target.value }))}
              className="form-control"
            >
              {Array.from(new Set([...REGIONES_ADMIN_CHILE, storeServiceDraft.region].filter(Boolean))).map((reg) => (
                <option key={reg} value={reg}>{reg}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Destino / Sector Específico</label>
            <input
              value={storeServiceDraft.destino_especifico || ''}
              onChange={(e) => setStoreServiceDraft((p) => ({ ...p, destino_especifico: e.target.value }))}
              placeholder="Ej: Cajón del Maipo, Casablanca y Cerros"
              className="form-control"
            />
          </div>

          <div className="form-group">
            <label>Duración</label>
            <input
              value={storeServiceDraft.duracion || ''}
              onChange={(e) => setStoreServiceDraft((p) => ({ ...p, duracion: e.target.value }))}
              placeholder="Ej: Full Day (8 horas)"
              className="form-control"
            />
          </div>

          <div className="form-group">
            <label>Modalidad Operativa</label>
            <input
              value={storeServiceDraft.modalidad || ''}
              onChange={(e) => setStoreServiceDraft((p) => ({ ...p, modalidad: e.target.value }))}
              placeholder="Ej: Solo Guiado Profesional"
              className="form-control"
            />
          </div>

          <div className="form-group">
            <label>Dificultad</label>
            <select
              value={storeServiceDraft.dificultad || 'Moderado'}
              onChange={(e) => setStoreServiceDraft((p) => ({ ...p, dificultad: e.target.value }))}
              className="form-control"
            >
              <option value="Básico / Familiar">Básico / Familiar</option>
              <option value="Baja">Baja</option>
              <option value="Moderado">Moderado</option>
              <option value="Media">Media</option>
              <option value="Alta">Alta</option>
              <option value="Exigente / Técnico">Exigente / Técnico</option>
            </select>
          </div>

          <div className="form-group">
            <label>Cupo Máximo (Pax)</label>
            <input
              type="number"
              min="1"
              value={storeServiceDraft.cupo_maximo ?? 12}
              onChange={(e) => setStoreServiceDraft((p) => ({ ...p, cupo_maximo: Number(e.target.value || 1) }))}
              className="form-control"
            />
          </div>

          <div className="form-group">
            <label>Idiomas (separados por coma)</label>
            <input
              value={storeServiceDraft.idiomasText || ''}
              onChange={(e) => setStoreServiceDraft((p) => ({ ...p, idiomasText: e.target.value }))}
              placeholder="Español, Inglés, Portugués"
              className="form-control"
            />
          </div>

          <div className="form-group">
            <label>Vincular a Guía Aprobado (Opcional)</label>
            <select
              value={storeServiceDraft.autor_id || ''}
              onChange={(e) => handleAuthorSelectChange(e.target.value)}
              className="form-control"
            >
              <option value="">-- Mantener autor actual / manual --</option>
              <optgroup label="Guías PRO Aprobados">
                {approvedPros.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.nombres} {g.apellidos} · PRO:{String(g.id).substring(0, 5).toUpperCase()}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Guías Junior / Estudiantes">
                {approvedEst.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nombres} {e.apellidos} · EST:{String(e.id).substring(0, 5).toUpperCase()}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div className="form-group">
            <label>Nombre Público Autor / Código</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(140px, 100%), 1fr))', gap: '6px' }}>
              <input
                value={storeServiceDraft.autor_nombre_publico || ''}
                onChange={(e) => setStoreServiceDraft((p) => ({ ...p, autor_nombre_publico: e.target.value }))}
                placeholder="Ej: Benjamín M."
                className="form-control"
              />
              <input
                value={storeServiceDraft.autor_codigo || ''}
                onChange={(e) => setStoreServiceDraft((p) => ({ ...p, autor_codigo: e.target.value }))}
                placeholder="PRO:001BM"
                className="form-control"
              />
            </div>
          </div>

          <div className="form-group">
            <label>Tarifa Líquida Guía (CLP)</label>
            <input
              type="number"
              min="0"
              step="1000"
              value={storeServiceDraft.tarifa_guia ?? 0}
              onChange={(e) => setStoreServiceDraft((p) => ({ ...p, tarifa_guia: Number(e.target.value || 0) }))}
              className="form-control"
            />
          </div>

          <div className="form-group">
            <label>Comisión Plataforma (%) & Precio Público</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <input
                type="number"
                min="0"
                max="100"
                value={storeServiceDraft.comision_porcentaje ?? 20}
                onChange={(e) => setStoreServiceDraft((p) => ({ ...p, comision_porcentaje: Number(e.target.value || 0) }))}
                className="form-control"
                style={{ width: '90px' }}
              />
              <span style={{ fontSize: '0.84rem', fontWeight: 800, color: '#0E5B4C', whiteSpace: 'nowrap' }}>
                → Tienda: ${precioCalculado.toLocaleString('es-CL')} CLP
              </span>
            </div>
          </div>

          <div className="form-group">
            <label>Operación en Terreno</label>
            <select
              value={storeServiceDraft.operador_tipo || 'mismo'}
              onChange={(e) => setStoreServiceDraft((p) => ({ ...p, operador_tipo: e.target.value }))}
              className="form-control"
            >
              <option value="mismo">Operado por el mismo autor</option>
              <option value="otro_guia">Asignado a colega de la red</option>
              <option value="equipo_red">Equipo Multi-Guía de la red</option>
              <option value="colaborador">Colaborador Especializado</option>
            </select>
          </div>

          <div className="form-group">
            <label>Estado de Publicación</label>
            <select
              value={storeServiceDraft.estado || 'pendiente'}
              onChange={(e) => setStoreServiceDraft((p) => ({ ...p, estado: e.target.value }))}
              className="form-control"
            >
              <option value="aprobado">🟢 Aprobado (Publicado en /tienda)</option>
              <option value="pendiente">🟡 Pendiente de Revisión</option>
              <option value="correccion">🟠 En Corrección</option>
              <option value="pausado">⏸️ Pausado Temporalmente</option>
              <option value="rechazado">🔴 Rechazado / Oculto</option>
            </select>
          </div>

          <div className="form-group">
            <label>Foto de Portada (URL o Subir Archivo)</label>
            <input
              value={storeServiceDraft.foto_url || ''}
              onChange={(e) => setStoreServiceDraft((p) => ({ ...p, foto_url: e.target.value }))}
              placeholder="https://... o /gallery/..."
              className="form-control"
              style={{ marginBottom: '6px' }}
            />
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setStoreServiceDraft((p) => ({ ...p, file_foto_portada: e.target.files?.[0] || null }))}
              style={{ fontSize: '0.76rem' }}
            />
          </div>

          <div className="form-group">
            <label>Fotos Adicionales de Galería (hasta 3 URLs)</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <input
                value={storeServiceDraft.galeria_1 || ''}
                onChange={(e) => setStoreServiceDraft((p) => ({ ...p, galeria_1: e.target.value }))}
                placeholder="Foto galería #1 (URL)"
                className="form-control"
              />
              <input
                value={storeServiceDraft.galeria_2 || ''}
                onChange={(e) => setStoreServiceDraft((p) => ({ ...p, galeria_2: e.target.value }))}
                placeholder="Foto galería #2 (URL)"
                className="form-control"
              />
              <input
                value={storeServiceDraft.galeria_3 || ''}
                onChange={(e) => setStoreServiceDraft((p) => ({ ...p, galeria_3: e.target.value }))}
                placeholder="Foto galería #3 (URL)"
                className="form-control"
              />
            </div>
          </div>

          <div className="full-width">
            <label>Descripción Completa e Itinerario</label>
            <textarea
              value={storeServiceDraft.descripcion || ''}
              onChange={(e) => setStoreServiceDraft((p) => ({ ...p, descripcion: e.target.value }))}
              className="form-control"
              style={{ height: '95px' }}
            />
          </div>

          <div className="form-group">
            <label>Qué Incluye</label>
            <textarea
              value={storeServiceDraft.incluye || ''}
              onChange={(e) => setStoreServiceDraft((p) => ({ ...p, incluye: e.target.value }))}
              className="form-control"
              style={{ height: '75px' }}
            />
          </div>

          <div className="form-group">
            <label>Qué No Incluye</label>
            <textarea
              value={storeServiceDraft.no_incluye || ''}
              onChange={(e) => setStoreServiceDraft((p) => ({ ...p, no_incluye: e.target.value }))}
              className="form-control"
              style={{ height: '75px' }}
            />
          </div>

          <div className="full-width">
            <label>Observación Interna / Nota de Corrección para el Guía (opcional)</label>
            <textarea
              value={storeServiceDraft.observacion_admin || ''}
              onChange={(e) => setStoreServiceDraft((p) => ({ ...p, observacion_admin: e.target.value }))}
              placeholder="Si lo deseas, deja una nota visible al guía cuando esté en corrección o pausa..."
              className="form-control"
              style={{ height: '65px' }}
            />
          </div>

          <div className="edit-actions">
            <button type="button" disabled={loading} onClick={handleSaveStoreServiceAdmin} className="btn btn-save">
              <Save size={16} /> {loading ? 'Guardando...' : isNew ? 'Crear Experiencia en Tienda' : 'Guardar Cambios'}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingStoreServiceId(null);
                setStoreServiceDraft({});
              }}
              className="btn btn-cancel"
            >
              <CloseIcon size={16} /> Cancelar
            </button>
          </div>
        </div>
      </div>
    );
  };

  const normSearch = tiendaSearch.trim().toLowerCase();
  const totalTienda = tiendaServices.length;
  const aprobadosCount = tiendaServices.filter((s) => s.estado === 'aprobado').length;
  const pendientesCount = tiendaServices.filter((s) => (s.estado || 'pendiente') === 'pendiente').length;
  const correccionCount = tiendaServices.filter((s) => s.estado === 'correccion').length;
  const pausadosCount = tiendaServices.filter((s) => s.estado === 'pausado').length;
  const rechazadosCount = tiendaServices.filter((s) => s.estado === 'rechazado').length;
  const regionesUnicas = new Set(tiendaServices.map((s) => s.region).filter(Boolean)).size;

  const avgPrecioTienda =
    totalTienda > 0
      ? Math.round(
          tiendaServices.reduce((acc, s) => acc + Number(s.precio_publico || 0), 0) / totalTienda
        )
      : 0;
  const avgComisionClp =
    totalTienda > 0
      ? Math.round(
          tiendaServices.reduce(
            (acc, s) =>
              acc +
              Math.max(
                0,
                Number(s.precio_publico || 0) - Number(s.tarifa_guia ?? s.tarifa_liquida_guia ?? 0)
              ),
            0
          ) / totalTienda
        )
      : 0;

  const filteredTienda = tiendaServices.filter((srv) => {
    const st = srv.estado || 'pendiente';
    if (tiendaFilter !== 'todas' && st !== tiendaFilter) return false;
    if (!normSearch) return true;
    const langsStr = Array.isArray(srv.idiomas) ? srv.idiomas.join(' ') : (srv.idiomasText || '');
    const haystack = [
      srv.id,
      srv.titulo,
      srv.subtitulo,
      srv.categoria,
      srv.region,
      srv.destino_especifico,
      srv.modalidad,
      srv.autor_nombre_publico,
      srv.autor_codigo,
      langsStr,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(normSearch);
  });

  const estadoLabelMap = {
    aprobado: '🟢 Publicado',
    pendiente: '🟡 Pendiente',
    correccion: '🟠 En Corrección',
    pausado: '⏸️ Pausado',
    rechazado: '🔴 Rechazado',
  };

  const operadorLabelMap = {
    mismo: 'Operado por el autor',
    otro_guia: 'Colega asignado en red',
    equipo_red: 'Equipo Multi-Guía',
    colaborador: 'Colaborador validado',
  };

  return (
    <div className="tienda-admin-container">
      <div className="admin-header-panel-box" style={{ flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h3 style={{ margin: '0 0 0.25rem 0', fontSize: '1.2rem', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Award size={20} color="#0E5B4C" /> Moderación & Catálogo de Experiencias (/tienda)
          </h3>
          <p style={{ fontSize: '0.85rem', margin: 0 }}>
            Revisa fotos e itinerario, previsualiza la ficha pública, envía correcciones automáticas al guía, edita tarifas/comisión o pausa publicaciones.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={handleOpenNewStoreService}
            className="btn"
            style={{
              background: editingStoreServiceId === 'new' ? '#64748b' : '#0E5B4C',
              color: '#fff',
              border: 'none',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '9px 14px',
              borderRadius: '10px',
              fontWeight: 700,
              fontSize: '0.83rem',
              cursor: 'pointer',
            }}
          >
            {editingStoreServiceId === 'new' ? <CloseIcon size={16} /> : <Plus size={16} />}
            {editingStoreServiceId === 'new' ? 'Cerrar Formulario' : 'Nueva Experiencia'}
          </button>
          <button
            type="button"
            onClick={() => exportarServiciosTiendaExcel(filteredTienda.length ? filteredTienda : tiendaServices)}
            className="btn"
            style={{
              background: '#ecfdf5',
              color: '#065f46',
              border: '1px solid #a7f3d0',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '9px 14px',
              borderRadius: '10px',
              fontWeight: 700,
              fontSize: '0.83rem',
              cursor: 'pointer',
            }}
          >
            <Download size={16} /> Exportar Catálogo (.xlsx)
          </button>
          <button
            type="button"
            onClick={() => window.open('/tienda', '_blank', 'noopener,noreferrer')}
            className="btn"
            style={{
              background: '#eff6ff',
              color: '#1d4ed8',
              border: '1px solid #bfdbfe',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '9px 14px',
              borderRadius: '10px',
              fontWeight: 700,
              fontSize: '0.83rem',
              cursor: 'pointer',
            }}
          >
            <ExternalLink size={15} /> Ver /tienda Pública
          </button>
          <button
            type="button"
            onClick={fetchData}
            className="btn"
            style={{
              background: 'var(--card-bg, #fff)',
              color: 'var(--text-main, #1e293b)',
              border: '1px solid var(--border-color, #cbd5e1)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '9px 14px',
              borderRadius: '10px',
              fontWeight: 600,
              fontSize: '0.83rem',
              cursor: 'pointer',
            }}
          >
            <RefreshCw size={15} /> Actualizar
          </button>
        </div>
      </div>

      {/* 5 TARJETAS KPI INTERACTIVAS */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
          gap: '12px',
          marginBottom: '1.25rem',
        }}
      >
        <div
          onClick={() => setTiendaFilter('todas')}
          style={{
            background: 'var(--card-bg, #fff)',
            border: tiendaFilter === 'todas' ? '2px solid #0E5B4C' : '1px solid var(--border-color, #e2e8f0)',
            borderRadius: '14px',
            padding: '14px 16px',
            cursor: 'pointer',
          }}
        >
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted, #64748b)', fontWeight: 600 }}>Total Experiencias</span>
          <div style={{ fontSize: '1.5rem', fontWeight: 900, color: '#0A3B31', margin: '4px 0 2px' }}>{totalTienda}</div>
          <small style={{ fontSize: '0.74rem', color: 'var(--text-muted, #64748b)' }}>{regionesUnicas} regiones activas</small>
        </div>

        <div
          onClick={() => setTiendaFilter('aprobado')}
          style={{
            background: 'var(--card-bg, #fff)',
            border: tiendaFilter === 'aprobado' ? '2px solid #16a34a' : '1px solid var(--border-color, #e2e8f0)',
            borderRadius: '14px',
            padding: '14px 16px',
            cursor: 'pointer',
          }}
        >
          <span style={{ fontSize: '0.78rem', color: '#15803d', fontWeight: 700 }}>Publicadas en /tienda</span>
          <div style={{ fontSize: '1.5rem', fontWeight: 900, color: '#16a34a', margin: '4px 0 2px' }}>{aprobadosCount}</div>
          <small style={{ fontSize: '0.74rem', color: 'var(--text-muted, #64748b)' }}>Visibles para clientes</small>
        </div>

        <div
          onClick={() => setTiendaFilter('pendiente')}
          style={{
            background: 'var(--card-bg, #fff)',
            border: tiendaFilter === 'pendiente' ? '2px solid #ca8a04' : '1px solid var(--border-color, #e2e8f0)',
            borderRadius: '14px',
            padding: '14px 16px',
            cursor: 'pointer',
          }}
        >
          <span style={{ fontSize: '0.78rem', color: '#a16207', fontWeight: 700 }}>Pendientes Revisión</span>
          <div style={{ fontSize: '1.5rem', fontWeight: 900, color: '#ca8a04', margin: '4px 0 2px' }}>{pendientesCount}</div>
          <small style={{ fontSize: '0.74rem', color: 'var(--text-muted, #64748b)' }}>Esperando moderación</small>
        </div>

        <div
          onClick={() => setTiendaFilter(correccionCount >= pausadosCount ? 'correccion' : 'pausado')}
          style={{
            background: 'var(--card-bg, #fff)',
            border:
              tiendaFilter === 'correccion' || tiendaFilter === 'pausado'
                ? '2px solid #d97706'
                : '1px solid var(--border-color, #e2e8f0)',
            borderRadius: '14px',
            padding: '14px 16px',
            cursor: 'pointer',
          }}
        >
          <span style={{ fontSize: '0.78rem', color: '#b45309', fontWeight: 700 }}>Corrección / Pausadas</span>
          <div style={{ fontSize: '1.5rem', fontWeight: 900, color: '#d97706', margin: '4px 0 2px' }}>
            {correccionCount + pausadosCount}
          </div>
          <small style={{ fontSize: '0.74rem', color: 'var(--text-muted, #64748b)' }}>
            {correccionCount} corrección · {pausadosCount} pausadas
          </small>
        </div>

        <div
          style={{
            background: 'var(--card-bg, #fff)',
            border: '1px solid var(--border-color, #e2e8f0)',
            borderRadius: '14px',
            padding: '14px 16px',
          }}
        >
          <span style={{ fontSize: '0.78rem', color: '#0369a1', fontWeight: 700 }}>Ticket Promedio Tienda</span>
          <div style={{ fontSize: '1.4rem', fontWeight: 900, color: '#0284c7', margin: '4px 0 2px' }}>
            ${avgPrecioTienda.toLocaleString('es-CL')}
          </div>
          <small style={{ fontSize: '0.74rem', color: 'var(--text-muted, #64748b)' }}>
            Comisión prom: ${avgComisionClp.toLocaleString('es-CL')} CLP
          </small>
        </div>
      </div>

      {/* BUSCADOR Y FILTROS */}
      <div
        style={{
          background: 'var(--card-bg, #fff)',
          border: '1px solid var(--border-color, #e2e8f0)',
          borderRadius: '14px',
          padding: '12px 16px',
          marginBottom: '1.25rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: '1 1 280px' }}>
            <Search
              size={16}
              style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }}
            />
            <input
              type="text"
              value={tiendaSearch}
              onChange={(e) => setTiendaSearch(e.target.value)}
              placeholder="Buscar por experiencia, guía, código PRO:/EST:, categoría, región o idioma..."
              className="form-control"
              style={{ paddingLeft: '36px', paddingRight: tiendaSearch ? '34px' : '12px' }}
            />
            {tiendaSearch && (
              <button
                type="button"
                onClick={() => setTiendaSearch('')}
                title="Limpiar búsqueda"
                style={{
                  position: 'absolute',
                  right: '8px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  border: 'none',
                  background: 'transparent',
                  color: '#64748b',
                  cursor: 'pointer',
                  display: 'inline-flex',
                }}
              >
                <CloseIcon size={15} />
              </button>
            )}
          </div>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted, #64748b)', fontWeight: 600 }}>
            Mostrando {filteredTienda.length} de {totalTienda}
          </span>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {[
            { id: 'todas', label: `Todas (${totalTienda})` },
            { id: 'aprobado', label: `🟢 Aprobadas (${aprobadosCount})` },
            { id: 'pendiente', label: `🟡 Pendientes (${pendientesCount})` },
            { id: 'correccion', label: `🟠 En Corrección (${correccionCount})` },
            { id: 'pausado', label: `⏸️ Pausadas (${pausadosCount})` },
            { id: 'rechazado', label: `🔴 Rechazadas (${rechazadosCount})` },
          ].map((pill) => {
            const active = tiendaFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setTiendaFilter(pill.id)}
                style={{
                  padding: '6px 12px',
                  borderRadius: '999px',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: active ? '1px solid #0E5B4C' : '1px solid var(--border-color, #cbd5e1)',
                  background: active ? '#0E5B4C' : 'var(--card-bg, #f8fafc)',
                  color: active ? '#fff' : 'var(--text-main, #334155)',
                }}
              >
                {pill.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* FORMULARIO CREACIÓN NUEVA EXPERIENCIA */}
      {editingStoreServiceId === 'new' && (
        <div style={{ marginBottom: '1.5rem' }}>{renderStoreServiceForm(true)}</div>
      )}

      <div className="table-wrapper">
        {filteredTienda.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '3rem 2rem',
              background: 'var(--card-bg, white)',
              borderRadius: '12px',
              border: '1px solid var(--border-color, #e2e8f0)',
              color: 'var(--text-muted, #64748b)',
            }}
          >
            {tiendaServices.length === 0
              ? 'Aún no hay servicios enviados por guías para moderación en la Tienda.'
              : 'No se encontraron experiencias que coincidan con el filtro o búsqueda actual.'}
          </div>
        ) : (
          <table className="pro-table">
            <thead>
              <tr>
                <th>Experiencia / Categoría</th>
                <th>Autor & Operación</th>
                <th>Estructura Comercial</th>
                <th>Estado & Revisión</th>
                <th className="text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filteredTienda.map((srv) => {
                const rowExpandKey = `tienda-${srv.id}`;
                const isExpanded = expandedId === rowExpandKey;
                const isEditingRow = editingStoreServiceId === srv.id;
                const coverImg = srv.foto_url || srv.imagen_portada || '/fondo-hero.webp';
                const galleryList = (
                  Array.isArray(srv.galeria_fotos)
                    ? srv.galeria_fotos
                    : Array.isArray(srv.galeria)
                      ? srv.galeria
                      : []
                ).filter(Boolean);
                const comp = calculateStoreServiceCompleteness(srv);
                const tarifaGuia = Number(srv.tarifa_guia ?? srv.tarifa_liquida_guia ?? 0);
                const precioPublico = Number(srv.precio_publico || 0);
                const comisionClp = Math.max(0, precioPublico - tarifaGuia);
                const comisionPct =
                  srv.comision_porcentaje ??
                  srv.porcentaje_comision ??
                  (tarifaGuia > 0 ? Math.round((comisionClp / tarifaGuia) * 100) : 0);
                const st = srv.estado || 'pendiente';
                const totalFotos = (srv.foto_url || srv.imagen_portada ? 1 : 0) + galleryList.length;

                return (
                  <React.Fragment key={srv.id}>
                    <tr className={isExpanded ? 'row-expanded' : ''}>
                      <td data-label="Experiencia / Categoría">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <img
                            src={coverImg}
                            alt={srv.titulo || 'Experiencia'}
                            onClick={() => setPreviewStoreServiceModal({ ...srv, _activePhoto: coverImg })}
                            title="Clic para previsualizar la experiencia"
                            style={{
                              width: '62px',
                              height: '48px',
                              objectFit: 'cover',
                              borderRadius: '8px',
                              border: '1px solid #cbd5e1',
                              flexShrink: 0,
                              cursor: 'pointer',
                            }}
                          />
                          <div>
                            <div className="main-text">{srv.titulo}</div>
                            {srv.subtitulo && (
                              <div style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: '3px', maxWidth: '330px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {srv.subtitulo}
                              </div>
                            )}
                            <div className="sub-text">
                              {srv.categoria} · {srv.region} · {srv.duracion}
                            </div>
                            <div style={{ display: 'flex', gap: '6px', marginTop: '4px', flexWrap: 'wrap', alignItems: 'center' }}>
                              <span
                                style={{
                                  fontSize: '0.68rem',
                                  fontWeight: 700,
                                  padding: '2px 7px',
                                  borderRadius: '999px',
                                  background: comp.percent === 100 ? '#dcfce7' : comp.percent >= 70 ? '#fef9c3' : '#fee2e2',
                                  color: comp.percent === 100 ? '#166534' : comp.percent >= 70 ? '#854d0e' : '#991b1b',
                                }}
                              >
                                Ficha {comp.percent}%
                              </span>
                              <span style={{ fontSize: '0.7rem', color: '#64748b' }}>
                                📷 {totalFotos} foto(s) · 👥 Máx {srv.cupo_maximo || srv.capacidad_max || 12}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td data-label="Autor & Operación">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          {srv.autor_foto && (
                            <img
                              src={srv.autor_foto}
                              alt={srv.autor_nombre_publico || 'Guía'}
                              style={{ width: '32px', height: '32px', borderRadius: '50%', objectFit: 'cover', border: '1px solid #cbd5e1' }}
                            />
                          )}
                          <div>
                            <div className="main-text">{srv.autor_nombre_publico || 'Guía Verificado'}</div>
                            <div className="sub-text">{srv.autor_codigo || 'PRO'}</div>
                            <div style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '2px' }}>
                              {operadorLabelMap[srv.operador_tipo] || 'Operado por autor'}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td data-label="Estructura Comercial">
                        <div className="main-text" style={{ color: '#0E5B4C' }}>
                          Tienda: ${precioPublico.toLocaleString('es-CL')} CLP
                        </div>
                        <div className="sub-text">Líquido Guía: ${tarifaGuia.toLocaleString('es-CL')} CLP</div>
                        <div style={{ fontSize: '0.71rem', color: '#64748b', marginTop: '2px' }}>
                          Comisión {comisionPct}% (${comisionClp.toLocaleString('es-CL')} CLP)
                        </div>
                      </td>

                      <td data-label="Estado & Revisión">
                        <span
                          className={`status-badge ${st}`}
                          style={
                            st === 'pausado'
                              ? { background: '#fef3c7', color: '#92400e', border: '1px solid #fcd34d' }
                              : st === 'correccion'
                                ? { background: '#ffedd5', color: '#c2410c', border: '1px solid #fdba74' }
                                : undefined
                          }
                        >
                          {estadoLabelMap[st] || st}
                        </span>
                        {srv.observacion_admin && (
                          <div
                            style={{
                              marginTop: '5px',
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              color: '#b45309',
                              background: '#fffbeb',
                              border: '1px solid #fde68a',
                              padding: '2px 7px',
                              borderRadius: '6px',
                              display: 'inline-block',
                            }}
                          >
                            🔔 Con observación
                          </div>
                        )}
                      </td>

                      <td className="text-right">
                        <div className="admin-actions" style={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            onClick={() => setExpandedId(isExpanded ? null : rowExpandKey)}
                            className="btn-action view"
                            title={isExpanded ? 'Ocultar Ficha Completa' : 'Ver Ficha e Itinerario Completo'}
                          >
                            <Eye size={16} />
                          </button>

                          <button
                            type="button"
                            onClick={() => setPreviewStoreServiceModal({ ...srv, _activePhoto: coverImg })}
                            className="btn-action"
                            title="Previsualizar Experiencia (/tienda)"
                            style={{ background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1d4ed8' }}
                          >
                            <ExternalLink size={15} />
                          </button>

                          {isEditingRow ? (
                            <>
                              <button
                                type="button"
                                disabled={loading}
                                onClick={handleSaveStoreServiceAdmin}
                                className="btn-action"
                                title="Guardar Cambios"
                                style={{
                                  background: '#0E5B4C',
                                  border: '1px solid #0A3B31',
                                  color: '#fff',
                                  width: 'auto',
                                  padding: '0 10px',
                                  gap: '4px',
                                  fontSize: '0.75rem',
                                  fontWeight: 800,
                                }}
                              >
                                <Save size={14} /> Guardar
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingStoreServiceId(null);
                                  setStoreServiceDraft({});
                                }}
                                className="btn-action"
                                title="Cancelar Edición"
                              >
                                <CloseIcon size={15} />
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleStartEditStoreService(srv)}
                              className="btn-action edit"
                              title="Editar Experiencia, Tarifas y Fotos"
                            >
                              <Edit size={15} />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleRequestStoreServiceCorrectionAdmin(srv)}
                            className="btn-action"
                            title="Enviar Correcciones / Faltantes al Usuario"
                            style={{ background: '#fffbeb', border: '1px solid #fcd34d', color: '#b45309' }}
                          >
                            <Bell size={15} />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenGuideChatFromStoreService(srv)}
                            className="btn-action whatsapp"
                            title="Abrir Chat de Soporte con el Guía Autor"
                          >
                            <MessageCircle size={15} />
                          </button>

                          {st === 'aprobado' ? (
                            <button
                              type="button"
                              onClick={() => handleTogglePauseStoreService(srv)}
                              className="btn-action"
                              title="Pausar Experiencia Temporalmente"
                              style={{ background: '#f8fafc', border: '1px solid #cbd5e1', color: '#475569' }}
                            >
                              <Pause size={15} />
                            </button>
                          ) : st === 'pausado' ? (
                            <button
                              type="button"
                              onClick={() => handleTogglePauseStoreService(srv)}
                              className="btn-action approve"
                              title="Reactivar y Publicar en /tienda"
                            >
                              <Check size={16} />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleModerateStoreService(srv.id, 'aprobado')}
                              className="btn-action approve"
                              title="Aprobar y Publicar en /tienda"
                            >
                              <Check size={16} />
                            </button>
                          )}

                          {st !== 'rechazado' && (
                            <button
                              type="button"
                              onClick={() => handleModerateStoreService(srv.id, 'rechazado')}
                              className="btn-action reject"
                              title="Ocultar / Rechazar"
                            >
                              <XCircle size={16} />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={async () => {
                              if (!window.confirm(`¿Eliminar permanentemente la experiencia "${srv.titulo}"?`)) return;
                              await deleteStoreService(srv.id);
                              setTiendaServices((prev) => prev.filter((x) => x.id !== srv.id));
                              addToast('Experiencia eliminada del catálogo.', 'info');
                            }}
                            className="btn-action delete"
                            title="Eliminar"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr className="detail-row">
                        <td colSpan="5">
                          <div className="detail-content">
                            {isEditingRow ? (
                              renderStoreServiceForm(false)
                            ) : (
                              <div className="card-dashboard" style={{ maxWidth: '1040px' }}>
                                <div
                                  className="card-header-pro"
                                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}
                                >
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                    <Award size={20} />
                                    <h4 style={{ margin: 0 }}>{srv.titulo}</h4>
                                    <span
                                      style={{
                                        fontSize: '0.72rem',
                                        fontWeight: 800,
                                        padding: '3px 9px',
                                        borderRadius: '999px',
                                        background: comp.percent === 100 ? '#dcfce7' : '#fffbeb',
                                        color: comp.percent === 100 ? '#166534' : '#b45309',
                                      }}
                                    >
                                      Completitud: {comp.percent}%
                                    </span>
                                  </div>
                                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                    <button
                                      type="button"
                                      onClick={() => setPreviewStoreServiceModal({ ...srv, _activePhoto: coverImg })}
                                      className="btn"
                                      style={{
                                        background: '#eff6ff',
                                        border: '1px solid #bfdbfe',
                                        color: '#1d4ed8',
                                        padding: '6px 12px',
                                        borderRadius: '8px',
                                        fontSize: '0.78rem',
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '5px',
                                      }}
                                    >
                                      <ExternalLink size={14} /> Vista Previa Completa
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleStartEditStoreService(srv)}
                                      className="btn"
                                      style={{
                                        background: '#f8fafc',
                                        border: '1px solid #cbd5e1',
                                        color: '#0A3B31',
                                        padding: '6px 12px',
                                        borderRadius: '8px',
                                        fontSize: '0.78rem',
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '5px',
                                      }}
                                    >
                                      <Edit size={14} /> Editar Experiencia
                                    </button>
                                  </div>
                                </div>

                                <div className="card-body-pro">
                                  {/* GALERÍA VISUAL */}
                                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '14px' }}>
                                    {[coverImg, ...galleryList].filter(Boolean).map((photoUrl, pIdx) => (
                                      <img
                                        key={`${srv.id}-p-${pIdx}`}
                                        src={photoUrl}
                                        alt={`${srv.titulo} foto ${pIdx + 1}`}
                                        onClick={() => setPreviewStoreServiceModal({ ...srv, _activePhoto: photoUrl })}
                                        style={{
                                          width: pIdx === 0 ? '180px' : '118px',
                                          height: '92px',
                                          objectFit: 'cover',
                                          borderRadius: '10px',
                                          border: pIdx === 0 ? '2px solid #0E5B4C' : '1px solid #cbd5e1',
                                          cursor: 'pointer',
                                        }}
                                      />
                                    ))}
                                  </div>

                                  {/* FICHA TÉCNICA */}
                                  <div className="info-grid-pro">
                                    <div className="field-pro">
                                      <span className="field-label">Destino Específico</span>
                                      <span className="field-value">{srv.destino_especifico || srv.region || 'Por definir'}</span>
                                    </div>
                                    <div className="field-pro">
                                      <span className="field-label">Modalidad Operativa</span>
                                      <span className="field-value">{srv.modalidad || 'Solo Guiado Profesional'}</span>
                                    </div>
                                    <div className="field-pro">
                                      <span className="field-label">Dificultad & Cupo</span>
                                      <span className="field-value">
                                        {srv.dificultad || 'Moderado'} · Máx {srv.cupo_maximo || srv.capacidad_max || 12} pax
                                      </span>
                                    </div>
                                    <div className="field-pro">
                                      <span className="field-label">Idiomas de Guiado</span>
                                      <span className="field-value">
                                        {Array.isArray(srv.idiomas) && srv.idiomas.length > 0
                                          ? srv.idiomas.join(', ')
                                          : srv.idiomasText || 'Español'}
                                      </span>
                                    </div>
                                  </div>

                                  <div style={{ marginTop: '12px', display: 'grid', gap: '10px' }}>
                                    <div style={{ background: '#f8fafc', padding: '10px 14px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                                      <strong style={{ fontSize: '0.78rem', color: '#0A3B31', display: 'block', marginBottom: '4px' }}>
                                        Descripción e Itinerario:
                                      </strong>
                                      <p style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>
                                        {srv.descripcion || 'Sin descripción registrada.'}
                                      </p>
                                    </div>

                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(260px, 100%), 1fr))', gap: '10px' }}>
                                      <div style={{ background: '#f0fdf4', padding: '10px 14px', borderRadius: '10px', border: '1px solid #bbf7d0' }}>
                                        <strong style={{ fontSize: '0.78rem', color: '#166534', display: 'block', marginBottom: '4px' }}>
                                          ✅ Qué Incluye:
                                        </strong>
                                        <p style={{ margin: 0, fontSize: '0.84rem', lineHeight: 1.45 }}>{srv.incluye || 'No especificado'}</p>
                                      </div>
                                      <div style={{ background: '#fef2f2', padding: '10px 14px', borderRadius: '10px', border: '1px solid #fecaca' }}>
                                        <strong style={{ fontSize: '0.78rem', color: '#991b1b', display: 'block', marginBottom: '4px' }}>
                                          ❌ Qué No Incluye:
                                        </strong>
                                        <p style={{ margin: 0, fontSize: '0.84rem', lineHeight: 1.45 }}>{srv.no_incluye || 'No especificado'}</p>
                                      </div>
                                    </div>
                                  </div>

                                  {/* CHECKLIST AUTOMÁTICO DE COMPLETITUD */}
                                  <div style={{ marginTop: '12px', display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                    {comp.items.map((it) => (
                                      <span
                                        key={it.id}
                                        style={{
                                          fontSize: '0.72rem',
                                          fontWeight: 700,
                                          padding: '3px 9px',
                                          borderRadius: '999px',
                                          background: it.done ? '#dcfce7' : '#fee2e2',
                                          color: it.done ? '#166534' : '#991b1b',
                                        }}
                                      >
                                        {it.done ? '✅' : '⛔ Falta:'} {it.label}
                                      </span>
                                    ))}
                                  </div>

                                  {srv.observacion_admin && (
                                    <div
                                      style={{
                                        marginTop: '12px',
                                        padding: '10px 14px',
                                        borderRadius: '10px',
                                        background: '#fffbeb',
                                        border: '1px solid #fde68a',
                                        color: '#92400e',
                                        fontSize: '0.84rem',
                                        whiteSpace: 'pre-wrap',
                                      }}
                                    >
                                      <strong style={{ display: 'block', marginBottom: '4px' }}>
                                        🔔 Última Observación / Corrección enviada al Guía:
                                      </strong>
                                      {srv.observacion_admin}
                                    </div>
                                  )}

                                  {/* ACCIONES RÁPIDAS 1-CLIC */}
                                  <div
                                    style={{
                                      marginTop: '14px',
                                      paddingTop: '12px',
                                      borderTop: '1px solid #e2e8f0',
                                      display: 'flex',
                                      flexWrap: 'wrap',
                                      gap: '8px',
                                      alignItems: 'center',
                                    }}
                                  >
                                    <button
                                      type="button"
                                      onClick={() => handleRequestStoreServiceCorrectionAdmin(srv)}
                                      className="btn"
                                      style={{
                                        background: '#fffbeb',
                                        color: '#b45309',
                                        border: '1px solid #fcd34d',
                                        padding: '8px 13px',
                                        borderRadius: '9px',
                                        fontSize: '0.8rem',
                                        fontWeight: 700,
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        cursor: 'pointer',
                                      }}
                                    >
                                      <Bell size={15} /> Enviar Correcciones al Guía
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => window.open(`/tienda/${srv.id}`, '_blank', 'noopener,noreferrer')}
                                      className="btn"
                                      style={{
                                        background: '#eff6ff',
                                        color: '#1d4ed8',
                                        border: '1px solid #bfdbfe',
                                        padding: '8px 13px',
                                        borderRadius: '9px',
                                        fontSize: '0.8rem',
                                        fontWeight: 700,
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        cursor: 'pointer',
                                      }}
                                    >
                                      <ExternalLink size={15} /> Ver Página en /tienda/{srv.id}
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => handleOpenGuideChatFromStoreService(srv)}
                                      className="btn"
                                      style={{
                                        background: '#ecfdf5',
                                        color: '#065f46',
                                        border: '1px solid #a7f3d0',
                                        padding: '8px 13px',
                                        borderRadius: '9px',
                                        fontSize: '0.8rem',
                                        fontWeight: 700,
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        cursor: 'pointer',
                                      }}
                                    >
                                      <MessageCircle size={15} /> Chatear con Guía Autor
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() =>
                                        st === 'aprobado' || st === 'pausado'
                                          ? handleTogglePauseStoreService(srv)
                                          : handleModerateStoreService(srv.id, 'aprobado')
                                      }
                                      className="btn"
                                      style={{
                                        background: st === 'aprobado' ? '#f8fafc' : '#0E5B4C',
                                        color: st === 'aprobado' ? '#334155' : '#fff',
                                        border: st === 'aprobado' ? '1px solid #cbd5e1' : 'none',
                                        padding: '8px 13px',
                                        borderRadius: '9px',
                                        fontSize: '0.8rem',
                                        fontWeight: 700,
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        cursor: 'pointer',
                                      }}
                                    >
                                      {st === 'aprobado' ? <Pause size={15} /> : <Check size={15} />}
                                      {st === 'aprobado'
                                        ? 'Pausar Experiencia'
                                        : st === 'pausado'
                                          ? 'Reactivar en Tienda'
                                          : 'Aprobar y Publicar'}
                                    </button>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
});

export default AdminTiendaSection;
