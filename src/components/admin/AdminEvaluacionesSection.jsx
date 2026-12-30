import React from 'react';
import * as XLSX from 'xlsx';
import {
  Copy,
  ExternalLink,
  Download,
  RefreshCw,
  Search,
  Star,
  Save,
  X as CloseIcon,
  Edit,
  Trash2,
  Building2,
} from 'lucide-react';
import {
  RECOGNITION_BADGES,
  getGuideReputationData,
} from '../../services/reviewService';

export const exportarEvaluacionesExcel = (
  unifiedEvaluations = [],
  guideToCompanyReviews = [],
  platformReviews = []
) => {
  if (
    unifiedEvaluations.length === 0 &&
    guideToCompanyReviews.length === 0 &&
    platformReviews.length === 0
  ) {
    alert('No hay evaluaciones ni reseñas registradas para exportar.');
    return;
  }

  const libro = XLSX.utils.book_new();

  if (unifiedEvaluations.length > 0) {
    const rowsA = unifiedEvaluations.map((ev) => ({
      'Guía': ev.guiaNombre,
      'Código': ev.guiaCodigo,
      'Empresa / Cliente': ev.empresaNombre,
      'Servicio': ev.nombre_servicio || 'Servicio de Guiado',
      'Fecha Servicio': ev.fecha_servicio || 'N/D',
      'Promedio': ev.rating,
      'Puntualidad': ev.dimensiones?.puntualidad ?? 'N/A',
      'Conocimiento': ev.dimensiones?.conocimiento ?? 'N/A',
      'Presentación': ev.dimensiones?.presentacion ?? 'N/A',
      'Manejo de Grupo': ev.dimensiones?.manejo_grupo ?? 'N/A',
      'Comentario': ev.comentario || 'Sin comentarios',
      'Origen': ev._sourceTable === 'evaluaciones_guias' ? 'Portal B2B / Cierre' : 'Evaluación Directa',
      'Fecha Registro': ev.createdAt ? new Date(ev.createdAt).toLocaleDateString('es-CL') : 'N/D',
    }));
    XLSX.utils.book_append_sheet(libro, XLSX.utils.json_to_sheet(rowsA), 'Empresas_a_Guias');
  }

  if (guideToCompanyReviews.length > 0) {
    const rowsB = guideToCompanyReviews.map((r) => ({
      'Empresa Evaluada': r.empresa_nombre || 'Agencia B2B',
      'Guía Evaluador': r.guia_nombre || 'Guía',
      'Servicio': r.nombre_servicio || 'Operación B2B',
      'Fecha Servicio': r.fecha_servicio || 'N/D',
      'Promedio': r.promedio || 5,
      'Logística': r.nota_logistica || 5,
      'Trato': r.nota_trato || 5,
      'Briefing': r.nota_informacion || 5,
      'Comentario Confidencial': r.comentario_privado || 'Sin comentarios',
    }));
    XLSX.utils.book_append_sheet(libro, XLSX.utils.json_to_sheet(rowsB), 'Guias_a_Empresas');
  }

  if (platformReviews.length > 0) {
    const rowsC = platformReviews.map((pr) => ({
      'Autor': pr.autor_nombre,
      'Cargo / Tipo': `${pr.autor_cargo || ''} (${pr.autor_tipo || 'cliente'})`,
      'Guía': pr.guia_nombre,
      'Código': pr.guia_codigo,
      'Servicio': pr.servicio_titulo,
      'Calificación': pr.calificacion,
      'Insignias': (pr.badges || []).join(', '),
      'Comentario': pr.comentario,
      'Fecha': pr.fecha || 'N/D',
    }));
    XLSX.utils.book_append_sheet(libro, XLSX.utils.json_to_sheet(rowsC), 'Resenas_y_Badges');
  }

  const fechaStr = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(libro, `Reporte_Calidad_Evaluaciones_${fechaStr}.xlsx`);
};

const AdminEvaluacionesSection = React.memo(function AdminEvaluacionesSection(props) {
  const {
    getUnifiedGuideEvaluations,
    guideReviewsToCompanies = [],
    platformReviewsAdmin = [],
    evalSearchTerm = '',
    setEvalSearchTerm,
    evalStarFilter = 'todas',
    setEvalStarFilter,
    evalSubTab = 'empresas_a_guias',
    setEvalSubTab,
    handleCopyFeedbackLink,
    fetchData,
    loading = false,
    editingEvalKey,
    setEditingEvalKey,
    editingEvalScore,
    setEditingEvalScore,
    editingEvalText,
    setEditingEvalText,
    handleSaveEditEvaluacion,
    handleStartEditEvaluacion,
    handleDeleteEvaluacionGuia,
    handleDeleteGuideToCompanyReview,
    handleDeletePlatformReview,
  } = props.ctx || props;

  const allGuideEvaluations = typeof getUnifiedGuideEvaluations === 'function' ? getUnifiedGuideEvaluations() : [];
  const avgGuides = allGuideEvaluations.length > 0
    ? (allGuideEvaluations.reduce((s, r) => s + Number(r.rating || 5), 0) / allGuideEvaluations.length).toFixed(1)
    : '—';
  const pct5Stars = allGuideEvaluations.length > 0
    ? Math.round((allGuideEvaluations.filter((r) => r.rating >= 4.5).length / allGuideEvaluations.length) * 100)
    : 0;
  const avgCompanies = guideReviewsToCompanies.length > 0
    ? (guideReviewsToCompanies.reduce((s, r) => s + Number(r.promedio || 5), 0) / guideReviewsToCompanies.length).toFixed(1)
    : '—';
  const totalBadgesAwarded = (platformReviewsAdmin || []).reduce(
    (acc, r) => acc + (Array.isArray(r.badges) ? r.badges.length : 0),
    0
  );

  const qEval = evalSearchTerm.trim().toLowerCase();
  const filterByStar = (score) => {
    if (evalStarFilter === '5') return Number(score) >= 4.5;
    if (evalStarFilter === '4') return Number(score) >= 3.5 && Number(score) < 4.5;
    if (evalStarFilter === 'bajas') return Number(score) < 3.5;
    return true;
  };

  const filteredGuideEvals = allGuideEvaluations.filter((ev) => {
    if (!filterByStar(ev.rating)) return false;
    if (!qEval) return true;
    return [ev.guiaNombre, ev.guiaCodigo, ev.empresaNombre, ev.nombre_servicio, ev.comentario]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(qEval);
  });

  const filteredCompanyReviews = (guideReviewsToCompanies || []).filter((r) => {
    if (!filterByStar(r.promedio)) return false;
    if (!qEval) return true;
    return [r.empresa_nombre, r.guia_nombre, r.nombre_servicio, r.comentario_privado]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(qEval);
  });

  const filteredPlatformReviews = (platformReviewsAdmin || []).filter((r) => {
    if (!filterByStar(r.calificacion)) return false;
    if (!qEval) return true;
    return [r.autor_nombre, r.autor_cargo, r.guia_nombre, r.guia_codigo, r.servicio_titulo, r.comentario]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(qEval);
  });

  return (
    <div className="evaluaciones-admin-container">
      <div className="admin-header-panel" style={{ flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h3 style={{ margin: 0 }}>Centro de Calidad, Evaluaciones Bidireccionales e Insignias</h3>
          <p style={{ color: '#64748b', fontSize: '0.9rem', margin: '4px 0 0' }}>
            Supervisa evaluaciones de Empresas a Guías (4 dimensiones), evaluaciones confidenciales de Guías a Empresas, reseñas verificadas (/evaluar) y puntos de reputación.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => handleCopyFeedbackLink('')}
            className="admin-quick-pill"
            style={{ fontSize: '0.82rem', padding: '8px 12px' }}
          >
            <Copy size={14} /> Copiar Link /evaluar
          </button>
          <a
            href="/evaluar"
            target="_blank"
            rel="noreferrer"
            className="admin-quick-pill"
            style={{ fontSize: '0.82rem', padding: '8px 12px', textDecoration: 'none' }}
          >
            <ExternalLink size={14} /> Abrir Formulario Público
          </a>
          <button
            type="button"
            onClick={() => exportarEvaluacionesExcel(allGuideEvaluations, guideReviewsToCompanies, platformReviewsAdmin)}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', background: '#16a34a', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '700', fontSize: '0.84rem' }}
          >
            <Download size={16} /> Exportar Excel Completo
          </button>
          <button
            type="button"
            className="btn-portal-refresh"
            onClick={fetchData}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', background: '#ecfdf5', color: '#059669', border: '1px solid #10b981', borderRadius: '8px', cursor: 'pointer', fontWeight: '700', fontSize: '0.84rem' }}
          >
            <RefreshCw size={15} />
            <span>Actualizar</span>
          </button>
        </div>
      </div>

      {/* KPI SUMMARY CARDS */}
      <div className="admin-stats-summary" style={{ marginBottom: '1.25rem' }}>
        <div className="stat-card-mini">
          <span className="stat-val" style={{ color: '#eab308' }}>★ {avgGuides}</span>
          <span className="stat-label">Promedio Global Guías ({pct5Stars}% ≥ 4.5★)</span>
        </div>
        <div className="stat-card-mini">
          <span className="stat-val" style={{ color: '#0E5B4C' }}>{allGuideEvaluations.length}</span>
          <span className="stat-label">Evaluaciones B2B a Guías</span>
        </div>
        <div className="stat-card-mini">
          <span className="stat-val" style={{ color: '#0369a1' }}>{guideReviewsToCompanies.length} (★ {avgCompanies})</span>
          <span className="stat-label">Evaluaciones a Agencias B2B</span>
        </div>
        <div className="stat-card-mini">
          <span className="stat-val" style={{ color: '#7c3aed' }}>{platformReviewsAdmin.length} · {totalBadgesAwarded}🏅</span>
          <span className="stat-label">Reseñas Públicas &amp; Insignias</span>
        </div>
      </div>

      {/* SUBTABS DE CALIDAD Y REPUTACIÓN */}
      <div className="admin-subtabs-bar" style={{ marginBottom: '1rem' }}>
        <button
          type="button"
          className={`admin-subtab-btn ${evalSubTab === 'empresas_a_guias' ? 'active' : ''}`}
          onClick={() => setEvalSubTab('empresas_a_guias')}
        >
          🏢 Empresas → Guías ({allGuideEvaluations.length})
        </button>
        <button
          type="button"
          className={`admin-subtab-btn ${evalSubTab === 'guias_a_empresas' ? 'active' : ''}`}
          onClick={() => setEvalSubTab('guias_a_empresas')}
        >
          🔒 Guías → Empresas B2B ({guideReviewsToCompanies.length})
        </button>
        <button
          type="button"
          className={`admin-subtab-btn ${evalSubTab === 'resenas_insignias' ? 'active' : ''}`}
          onClick={() => setEvalSubTab('resenas_insignias')}
        >
          🏅 Reseñas Verificadas &amp; Insignias ({platformReviewsAdmin.length})
        </button>
      </div>

      {/* BUSCADOR Y FILTRO POR ESTRELLAS */}
      <div className="admin-controls-bar" style={{ marginBottom: '1.25rem', gap: '0.75rem', flexWrap: 'wrap' }}>
        <div className="admin-search-box" style={{ flex: '1 1 260px', maxWidth: '400px' }}>
          <Search size={18} />
          <input
            type="text"
            placeholder="Buscar por guía, código, empresa, servicio o comentario..."
            value={evalSearchTerm}
            onChange={(e) => setEvalSearchTerm(e.target.value)}
          />
        </div>
        <div className="status-summary-bar" style={{ margin: 0 }}>
          {[
            { id: 'todas', label: 'Todas las notas' },
            { id: '5', label: '⭐ Excelentes (4.5–5.0)' },
            { id: '4', label: '👍 Buenas (3.5–4.4)' },
            { id: 'bajas', label: '⚠️ Con Observación (<3.5)' },
          ].map((stOpt) => (
            <button
              key={stOpt.id}
              type="button"
              onClick={() => setEvalStarFilter(stOpt.id)}
              className={`summary-filter-btn ${evalStarFilter === stOpt.id ? 'active' : ''}`}
            >
              {stOpt.label}
            </button>
          ))}
        </div>
      </div>

      {/* ======================================================
          SUBTAB 1: EVALUACIONES DE EMPRESAS HACIA GUÍAS
         ====================================================== */}
      {evalSubTab === 'empresas_a_guias' && (
        <>
          {allGuideEvaluations.length > 0 && (() => {
            const promedioPorGuia = (() => {
              const map = {};
              allGuideEvaluations.forEach((ev) => {
                const key = `${ev.guia_id || ev.guiaNombre}`;
                if (!map[key]) {
                  map[key] = {
                    guia_id: ev.guia_id,
                    nombre: ev.guiaNombre,
                    codigo: ev.guiaCodigo,
                    suma: 0,
                    count: 0,
                    dimSums: { puntualidad: 0, conocimiento: 0, presentacion: 0, manejo_grupo: 0 },
                    dimCount: 0,
                  };
                }
                map[key].suma += Number(ev.rating || 5);
                map[key].count += 1;
                if (ev.dimensiones) {
                  map[key].dimSums.puntualidad += ev.dimensiones.puntualidad;
                  map[key].dimSums.conocimiento += ev.dimensiones.conocimiento;
                  map[key].dimSums.presentacion += ev.dimensiones.presentacion;
                  map[key].dimSums.manejo_grupo += ev.dimensiones.manejo_grupo;
                  map[key].dimCount += 1;
                }
              });
              return Object.values(map).map((item) => {
                const rep = getGuideReputationData(item.guia_id);
                return {
                  ...item,
                  promedio: item.suma / item.count,
                  rep,
                  dimAvg: item.dimCount > 0
                    ? {
                        puntualidad: (item.dimSums.puntualidad / item.dimCount).toFixed(1),
                        conocimiento: (item.dimSums.conocimiento / item.dimCount).toFixed(1),
                        presentacion: (item.dimSums.presentacion / item.dimCount).toFixed(1),
                        manejo_grupo: (item.dimSums.manejo_grupo / item.dimCount).toFixed(1),
                      }
                    : null,
                };
              });
            })();

            return (
              <div className="admin-grid-stats" style={{ marginBottom: '1.5rem' }}>
                {promedioPorGuia.map((p) => (
                  <div key={`${p.guia_id}_${p.codigo}`} className="admin-rating-card" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                      <div>
                        <h4 style={{ margin: 0 }}>{p.nombre}</h4>
                        <span className="guide-code">{p.codigo}</span>
                      </div>
                      <span style={{ fontSize: '0.72rem', fontWeight: 800, padding: '3px 8px', borderRadius: '999px', background: '#ecfdf5', color: '#0E5B4C', border: '1px solid #9FC05A' }}>
                        {p.rep.level}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <div style={{ display: 'flex', gap: '2px', color: '#fbbf24' }}>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            size={17}
                            fill={star <= Math.round(p.promedio) ? '#fbbf24' : 'none'}
                            stroke="#fbbf24"
                          />
                        ))}
                      </div>
                      <span className="average-value">{p.promedio.toFixed(1)}</span>
                      <span className="rating-count" style={{ marginLeft: 'auto' }}>
                        {p.count} eval. · {p.rep.points} pts
                      </span>
                    </div>

                    {p.dimAvg && (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 8px', fontSize: '0.74rem', color: '#475569', background: '#f8fafc', padding: '6px 8px', borderRadius: '8px' }}>
                        <span>⏱️ Puntualidad: <strong>{p.dimAvg.puntualidad}</strong></span>
                        <span>📖 Conocimiento: <strong>{p.dimAvg.conocimiento}</strong></span>
                        <span>👔 Presentación: <strong>{p.dimAvg.presentacion}</strong></span>
                        <span>🤝 Grupo: <strong>{p.dimAvg.manejo_grupo}</strong></span>
                      </div>
                    )}

                    {p.guia_id && (
                      <button
                        type="button"
                        onClick={() => handleCopyFeedbackLink(p.guia_id)}
                        className="admin-quick-pill"
                        style={{ fontSize: '0.74rem', marginTop: 'auto', alignSelf: 'flex-start' }}
                      >
                        <Copy size={12} /> Copiar link /evaluar de este guía
                      </button>
                    )}
                  </div>
                ))}
              </div>
            );
          })()}

          {filteredGuideEvals.length === 0 ? (
            <div className="portal-empty-state admin-empty-state-box">
              <div className="empty-icon" style={{ margin: '0 auto 1rem auto', width: '50px', height: '50px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fef3c7', borderRadius: '50%', color: '#d97706' }}>
                <Star size={24} />
              </div>
              <h4>No hay evaluaciones que coincidan</h4>
              <p style={{ color: '#64748b' }}>
                Aquí aparecen tanto las calificaciones históricas como las evaluaciones B2B de 4 dimensiones enviadas desde el Portal de Empresas.
              </p>
            </div>
          ) : (
            <div className="table-wrapper">
              <table className="pro-table">
                <thead>
                  <tr>
                    <th>Guía</th>
                    <th>Empresa / Servicio</th>
                    <th>Calificación &amp; Dimensiones</th>
                    <th>Comentario</th>
                    <th>Fecha</th>
                    <th className="text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredGuideEvals.map((ev) => {
                    const isEditing = editingEvalKey === ev._rowKey;
                    return (
                      <tr key={ev._rowKey}>
                        <td>
                          <div className="main-text" style={{ fontWeight: 700 }}>{ev.guiaNombre}</div>
                          <div className="sub-text">{ev.guiaCodigo}</div>
                        </td>
                        <td>
                          <div className="main-text" style={{ fontWeight: 600 }}>{ev.empresaNombre}</div>
                          <div className="sub-text">{ev.nombre_servicio}{ev.fecha_servicio ? ` · ${ev.fecha_servicio}` : ''}</div>
                        </td>
                        <td>
                          {isEditing ? (
                            <select
                              value={editingEvalScore}
                              onChange={(e) => setEditingEvalScore(Number(e.target.value))}
                              className="form-control"
                              style={{ width: 'auto', fontSize: '0.82rem', padding: '4px 8px' }}
                            >
                              {[5, 4, 3, 2, 1].map((n) => (
                                <option key={n} value={n}>{n} ★</option>
                              ))}
                            </select>
                          ) : (
                            <>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#fbbf24' }}>
                                {[1, 2, 3, 4, 5].map((star) => (
                                  <Star
                                    key={star}
                                    size={15}
                                    fill={star <= Math.round(ev.rating) ? '#fbbf24' : 'none'}
                                    stroke={star <= Math.round(ev.rating) ? '#fbbf24' : '#d1d5db'}
                                  />
                                ))}
                                <strong style={{ color: '#0A3B31', fontSize: '0.82rem', marginLeft: '4px' }}>
                                  {Number(ev.rating).toFixed(1)}
                                </strong>
                              </div>
                              {ev.dimensiones && (
                                <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '3px' }}>
                                  Punt {ev.dimensiones.puntualidad} · Con {ev.dimensiones.conocimiento} · Pres {ev.dimensiones.presentacion} · Gpo {ev.dimensiones.manejo_grupo}
                                </div>
                              )}
                            </>
                          )}
                        </td>
                        <td>
                          {isEditing ? (
                            <textarea
                              rows={2}
                              value={editingEvalText}
                              onChange={(e) => setEditingEvalText(e.target.value)}
                              className="form-control"
                              style={{ minWidth: '220px', fontSize: '0.82rem' }}
                              placeholder="Comentario corregido..."
                            />
                          ) : (
                            <div className="main-text" style={{ fontStyle: ev.comentario ? 'normal' : 'italic', color: ev.comentario ? 'var(--text-main)' : 'var(--text-muted)', maxWidth: '340px', whiteSpace: 'normal', wordBreak: 'break-word' }}>
                              {ev.comentario || 'Sin comentarios adicionales'}
                            </div>
                          )}
                        </td>
                        <td>
                          <div className="sub-text">
                            {ev.createdAt
                              ? new Date(ev.createdAt).toLocaleDateString('es-CL', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : 'N/D'}
                          </div>
                          <span className="doc-badge doc-badge-neutral" style={{ fontSize: '0.68rem', marginTop: '3px', display: 'inline-block' }}>
                            {ev._sourceTable === 'evaluaciones_guias' ? 'Portal B2B 4D' : 'Servicio B2B'}
                          </span>
                        </td>
                        <td className="text-right">
                          <div className="admin-actions">
                            {isEditing ? (
                              <>
                                <button
                                  type="button"
                                  disabled={loading}
                                  onClick={() => handleSaveEditEvaluacion(ev)}
                                  className="btn-action approve"
                                  title="Guardar Cambios"
                                >
                                  <Save size={15} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingEvalKey(null)}
                                  className="btn-action"
                                  title="Cancelar"
                                >
                                  <CloseIcon size={15} />
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleStartEditEvaluacion(ev)}
                                className="btn-action edit"
                                title="Editar Comentario / Nota"
                              >
                                <Edit size={15} />
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={loading}
                              onClick={() => handleDeleteEvaluacionGuia(ev)}
                              className="btn-action delete"
                              title="Eliminar Evaluación (útil para quitar pruebas)"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* ======================================================
          SUBTAB 2: EVALUACIONES CONFIDENCIALES GUÍAS → EMPRESAS
         ====================================================== */}
      {evalSubTab === 'guias_a_empresas' && (
        <>
          {filteredCompanyReviews.length === 0 ? (
            <div className="portal-empty-state admin-empty-state-box">
              <div className="empty-icon" style={{ margin: '0 auto 1rem auto', width: '50px', height: '50px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#e0f2fe', borderRadius: '50%', color: '#0369a1' }}>
                <Building2 size={24} />
              </div>
              <h4>Sin evaluaciones confidenciales a empresas en este filtro</h4>
              <p style={{ color: '#64748b' }}>
                Cuando un guía envía su Boleta SII y Reporte de Cierre en el Panel del Guía, evalúa de forma privada la logística, el trato y el briefing de la agencia.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {filteredCompanyReviews.map((rev) => (
                <div
                  key={rev.id}
                  style={{
                    background: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '14px',
                    padding: '1.15rem 1.3rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '12px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ flex: '1 1 320px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                      <strong style={{ color: '#0A3B31', fontSize: '1rem' }}>
                        🏢 {rev.empresa_nombre}
                      </strong>
                      <span className="doc-badge doc-badge-neutral">
                        Evaluada por: {rev.guia_nombre}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.84rem', color: '#475569' }}>
                      Servicio: <strong>{rev.nombre_servicio}</strong> ({rev.fecha_servicio})
                    </div>
                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '8px', fontSize: '0.78rem' }}>
                      <span className="doc-badge doc-badge-valid">🚌 Logística: {rev.nota_logistica}/5</span>
                      <span className="doc-badge doc-badge-valid">🤝 Trato Agencia: {rev.nota_trato}/5</span>
                      <span className="doc-badge doc-badge-valid">📋 Info / Briefing: {rev.nota_informacion}/5</span>
                    </div>
                    {rev.comentario_privado && (
                      <p style={{ margin: '8px 0 0', fontSize: '0.86rem', fontStyle: 'italic', color: '#0f172a', background: '#f8fafc', padding: '8px 10px', borderRadius: '8px', borderLeft: '3px solid #0E5B4C' }}>
                        &ldquo;{rev.comentario_privado}&rdquo;
                      </p>
                    )}
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '8px' }}>
                    <strong style={{ color: '#eab308', fontSize: '1.1rem' }}>★ {Number(rev.promedio || 5).toFixed(1)} / 5.0</strong>
                    <button
                      type="button"
                      onClick={() => handleDeleteGuideToCompanyReview(rev.id)}
                      className="btn-action delete"
                      title="Eliminar evaluación interna"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* ======================================================
          SUBTAB 3: RESEÑAS VERIFICADAS E INSIGNIAS (/evaluar)
         ====================================================== */}
      {evalSubTab === 'resenas_insignias' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* CONTADOR DE INSIGNIAS OTORGADAS */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(190px, 100%), 1fr))', gap: '10px' }}>
            {RECOGNITION_BADGES.map((badge) => {
              const count = (platformReviewsAdmin || []).filter(
                (r) => Array.isArray(r.badges) && r.badges.includes(badge.id)
              ).length;
              return (
                <div
                  key={badge.id}
                  style={{
                    background: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '12px',
                    padding: '12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '1.2rem' }}>{badge.icon}</span>
                    <span className="doc-badge doc-badge-valid">{count} otorgadas</span>
                  </div>
                  <strong style={{ fontSize: '0.84rem', color: '#0A3B31' }}>{badge.label}</strong>
                  <span style={{ fontSize: '0.74rem', color: '#64748b', lineHeight: 1.35 }}>{badge.desc}</span>
                </div>
              );
            })}
          </div>

          {filteredPlatformReviews.length === 0 ? (
            <div className="portal-empty-state admin-empty-state-box">
              <h4>Sin reseñas verificadas en este filtro</h4>
              <p style={{ color: '#64748b' }}>
                Comparte el enlace público <code>/evaluar</code> con clientes y agencias para acumular reseñas e insignias en el Home.
              </p>
            </div>
          ) : (
            <div className="table-wrapper">
              <table className="pro-table">
                <thead>
                  <tr>
                    <th>Autor / Tipo</th>
                    <th>Guía</th>
                    <th>Servicio &amp; Nota</th>
                    <th>Insignias</th>
                    <th>Comentario</th>
                    <th className="text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPlatformReviews.map((pr) => (
                    <tr key={pr.id}>
                      <td>
                        <div className="main-text" style={{ fontWeight: 700 }}>{pr.autor_nombre}</div>
                        <div className="sub-text">{pr.autor_cargo} · {pr.fecha}</div>
                      </td>
                      <td>
                        <div className="main-text">{pr.guia_nombre}</div>
                        <div className="sub-text">{pr.guia_codigo}</div>
                      </td>
                      <td>
                        <div className="main-text" style={{ fontWeight: 600 }}>{pr.servicio_titulo}</div>
                        <div style={{ color: '#eab308', fontWeight: 800, fontSize: '0.84rem' }}>
                          {'★'.repeat(Math.round(pr.calificacion || 5))} ({pr.calificacion}.0)
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', maxWidth: '210px' }}>
                          {(pr.badges || []).map((bId) => {
                            const bInfo = RECOGNITION_BADGES.find((x) => x.id === bId);
                            return (
                              <span key={bId} className="doc-badge doc-badge-valid" style={{ fontSize: '0.7rem' }}>
                                {bInfo ? `${bInfo.icon} ${bInfo.label.split(' ')[0]}` : bId}
                              </span>
                            );
                          })}
                        </div>
                      </td>
                      <td>
                        <div className="main-text" style={{ maxWidth: '300px', whiteSpace: 'normal', fontSize: '0.84rem' }}>
                          {pr.comentario}
                        </div>
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          onClick={() => handleDeletePlatformReview(pr.id)}
                          className="btn-action delete"
                          title="Eliminar Reseña"
                        >
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
});

export default AdminEvaluacionesSection;
