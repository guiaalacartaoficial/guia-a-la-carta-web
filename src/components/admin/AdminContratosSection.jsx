import React from 'react';
import {
  FileText,
  RefreshCw,
  Search,
  Upload,
  Bell,
  Eye,
  Edit,
} from 'lucide-react';

const AdminContratosSection = React.memo(function AdminContratosSection(props) {
  const {
    postulacionesGuias = [],
    postulacionesEstudiantes = [],
    empresas = [],
    getDocExpiryInfo,
    getRecordExpirySummary,
    getContractSummary,
    contratosSearch = '',
    setContratosSearch,
    contratosSubTab = 'guias',
    setContratosSubTab,
    contratosFilter = 'todos',
    setContratosFilter,
    radarFilter = 'todos',
    setRadarFilter,
    fetchData,
    loading = false,
    genericGuideContract,
    handleUploadGenericContract,
    handleRemoveGenericContract,
    handleRequestCorrectionAdmin,
    handleOpenTalentFromCompliance,
    handleUploadRecordContract,
    handleRemoveRecordContract,
    handleRequestEmpresaCorrectionAdmin,
    handleUpdateRadarExpiryDate,
  } = props.ctx || props;

  const allTalentRecords = [
    ...postulacionesGuias.map((g) => ({ ...g, _isStudent: false, _table: 'postulaciones_guias', _roleLabel: 'Guía PRO' })),
    ...postulacionesEstudiantes.map((e) => ({ ...e, _isStudent: true, _table: 'postulaciones_estudiantes', _roleLabel: 'Guía Junior' })),
  ];
  const signedTalentCount = allTalentRecords.filter((r) => Boolean(r.contrato_firmado_at)).length;
  const signedEmpCount = empresas.filter((e) => Boolean(e.contrato_firmado_at)).length;

  const analyzeRadarRecord = (rec) => {
    const isStu = rec._isStudent;
    const serExp = !isStu ? getDocExpiryInfo(rec.sernatur_vencimiento || rec.fecha_vencimiento_sernatur) : null;
    const wfrExp = !isStu ? getDocExpiryInfo(rec.primeros_auxilios_vencimiento || rec.fecha_vencimiento_wfr) : null;
    const carExp = getDocExpiryInfo(rec.carnet_vencimiento);
    const licExp = getDocExpiryInfo(rec.licencia_conducir_vencimiento);

    const docsWithStatus = [
      !isStu ? { hasFile: Boolean(rec.url_sernatur), exp: serExp, required: true } : null,
      !isStu ? { hasFile: Boolean(rec.url_primeros_auxilios), exp: wfrExp, required: true } : null,
      { hasFile: Boolean(rec.url_carnet || rec.url_carnet_reverso), exp: carExp, required: true },
      { hasFile: Boolean(rec.url_licencia_conducir || rec.url_licencia_conducir_reverso), exp: licExp, required: false },
    ].filter(Boolean);

    const hasExpired = docsWithStatus.some((d) => d.exp.status === 'expired');
    const hasExpiring = docsWithStatus.some((d) => d.exp.status === 'expiring');
    const hasFileNoDate = docsWithStatus.some((d) => d.hasFile && !d.exp.hasDate);
    const missingRequiredFile = docsWithStatus.some((d) => d.required && !d.hasFile);
    const allValid = docsWithStatus.filter((d) => d.required).every((d) => d.hasFile && d.exp.status === 'valid');

    return { hasExpired, hasExpiring, hasFileNoDate, missingRequiredFile, allValid };
  };

  const radarAnalyzed = allTalentRecords.map((rec) => ({
    rec,
    flags: analyzeRadarRecord(rec),
  }));
  const radarExpiredCount = radarAnalyzed.filter((x) => x.flags.hasExpired).length;
  const radarExpiringCount = radarAnalyzed.filter((x) => x.flags.hasExpiring).length;
  const radarNoDateCount = radarAnalyzed.filter((x) => x.flags.hasFileNoDate).length;
  const radarMissingFileCount = radarAnalyzed.filter((x) => x.flags.missingRequiredFile).length;
  const radarValidCount = radarAnalyzed.filter((x) => x.flags.allValid).length;
  const qCon = contratosSearch.trim().toLowerCase();

  return (
    <div className="empresas-admin-container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px', color: '#0A3B31' }}>
            <FileText size={24} color="#0E5B4C" /> Contratos de Mutuo Acuerdo &amp; Cumplimiento Documental
          </h3>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.88rem', color: '#64748b' }}>
            Sube o reemplaza Contratos PDF en un clic, verifica Firmas Electrónicas Online, edita fechas de vencimiento y solicita renovaciones.
          </p>
        </div>
        <button
          type="button"
          onClick={fetchData}
          className="btn-portal-refresh"
          style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', background: '#ecfdf5', color: '#059669', border: '1px solid #10b981', borderRadius: '8px', cursor: 'pointer', fontWeight: 700, fontSize: '0.84rem' }}
        >
          <RefreshCw size={15} /> Actualizar Radar
        </button>
      </div>

      {/* KPI SUMMARY DE CUMPLIMIENTO */}
      <div className="admin-stats-summary" style={{ marginBottom: '1.25rem' }}>
        <div className="stat-card-mini">
          <span className="stat-val" style={{ color: '#0E5B4C' }}>{signedTalentCount} / {allTalentRecords.length}</span>
          <span className="stat-label">Contratos Guías / Junior Firmados</span>
        </div>
        <div className="stat-card-mini">
          <span className="stat-val" style={{ color: '#0369a1' }}>{signedEmpCount} / {empresas.length}</span>
          <span className="stat-label">Contratos Empresas B2B Firmados</span>
        </div>
        <div className="stat-card-mini">
          <span className="stat-val" style={{ color: radarExpiredCount > 0 ? '#dc2626' : '#d97706' }}>
            {radarExpiredCount + radarExpiringCount}
          </span>
          <span className="stat-label">Alertas Vencimiento ({radarExpiredCount} venc. / {radarExpiringCount} pronto)</span>
        </div>
        <div className="stat-card-mini">
          <span className="stat-val" style={{ color: '#b45309' }}>{radarNoDateCount}</span>
          <span className="stat-label">Archivos Subidos Sin Fecha</span>
        </div>
      </div>

      <div className="admin-subtabs-bar" style={{ marginBottom: '1rem' }}>
        <button
          type="button"
          className={`admin-subtab-btn ${contratosSubTab === 'guias' ? 'active' : ''}`}
          onClick={() => setContratosSubTab('guias')}
        >
          📄 Contratos Guías y Estudiantes ({allTalentRecords.length})
        </button>
        <button
          type="button"
          className={`admin-subtab-btn ${contratosSubTab === 'empresas' ? 'active' : ''}`}
          onClick={() => setContratosSubTab('empresas')}
        >
          🏢 Contratos Empresas B2B ({empresas.length})
        </button>
        <button
          type="button"
          className={`admin-subtab-btn ${contratosSubTab === 'vencimientos' ? 'active' : ''}`}
          onClick={() => setContratosSubTab('vencimientos')}
        >
          🛡️ Radar de Vencimientos ({radarExpiredCount + radarExpiringCount} alertas · {radarNoDateCount} sin fecha)
        </button>
      </div>

      {/* BUSCADOR GLOBAL DE CONTRATOS Y RADAR */}
      <div className="admin-controls-bar" style={{ marginBottom: '1rem', gap: '0.75rem', flexWrap: 'wrap' }}>
        <div className="admin-search-box" style={{ flex: '1 1 260px', maxWidth: '400px' }}>
          <Search size={18} />
          <input
            type="text"
            placeholder={contratosSubTab === 'empresas' ? 'Buscar empresa por nombre, email o RUT...' : 'Buscar guía o estudiante por nombre o correo...'}
            value={contratosSearch}
            onChange={(e) => setContratosSearch(e.target.value)}
          />
        </div>

        {(contratosSubTab === 'guias' || contratosSubTab === 'empresas') ? (
          <div className="status-summary-bar" style={{ margin: 0 }}>
            {[
              { id: 'todos', label: 'Todos' },
              { id: 'sin_pdf', label: contratosSubTab === 'guias' ? 'Sin PDF Genérico' : 'Sin PDF Personalizado' },
              { id: 'pendiente_firma', label: '⏳ Pendiente Firma' },
              { id: 'firmados', label: '✅ Firmados Online' },
            ].map((fOpt) => (
              <button
                key={fOpt.id}
                type="button"
                onClick={() => setContratosFilter(fOpt.id)}
                className={`summary-filter-btn ${contratosFilter === fOpt.id ? 'active' : ''}`}
              >
                {fOpt.label}
              </button>
            ))}
          </div>
        ) : (
          <div className="status-summary-bar" style={{ margin: 0 }}>
            {[
              { id: 'todos', label: `Todos (${allTalentRecords.length})` },
              { id: 'vencidos', label: `⛔ Vencidos (${radarExpiredCount})` },
              { id: 'por_vencer', label: `⚠️ Por vencer ≤30d (${radarExpiringCount})` },
              { id: 'sin_fecha', label: `📅 PDF sin fecha (${radarNoDateCount})` },
              { id: 'sin_archivo', label: `📁 Faltan docs (${radarMissingFileCount})` },
              { id: 'vigentes', label: `✅ Vigentes (${radarValidCount})` },
            ].map((rOpt) => (
              <button
                key={rOpt.id}
                type="button"
                onClick={() => setRadarFilter(rOpt.id)}
                className={`summary-filter-btn ${radarFilter === rOpt.id ? 'active' : ''}`}
              >
                {rOpt.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {contratosSubTab === 'guias' && (
        <div className="admin-contract-card" style={{ marginBottom: '1.25rem' }}>
          <div className="admin-contract-main">
            <div className="admin-contract-info">
              <div className="admin-contract-header-row">
                <h5 style={{ margin: 0 }}>
                  📄 Contrato de Mutuo Acuerdo Genérico — Todos los Guías PRO y Estudiantes
                </h5>
                <span className={`doc-badge ${genericGuideContract?.url ? 'doc-badge-valid' : 'doc-badge-warning'}`}>
                  {genericGuideContract?.url ? 'PDF Genérico Publicado' : 'Pendiente de carga'}
                </span>
              </div>
              {genericGuideContract?.url ? (
                <div className="admin-contract-file-row">
                  <span>
                    📄 <strong>{genericGuideContract.nombre}</strong>
                  </span>
                  {genericGuideContract.subido_at && (
                    <span className="admin-muted-xs">
                      Publicado: {new Date(genericGuideContract.subido_at).toLocaleDateString('es-CL')}
                    </span>
                  )}
                  <a
                    href={genericGuideContract.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-view-doc"
                  >
                    Ver PDF Genérico Actual
                  </a>
                </div>
              ) : (
                <p className="admin-contract-empty" style={{ margin: 0 }}>
                  Sube aquí un único PDF genérico. Se asignará automáticamente para lectura y firma online de todos los guías PRO y estudiantes.
                </p>
              )}
            </div>
            <div className="admin-contract-actions">
              <label className="admin-contract-upload-btn">
                <Upload size={14} />
                {genericGuideContract?.url ? 'Reemplazar PDF Genérico' : 'Subir PDF Genérico'}
                <input
                  type="file"
                  accept="application/pdf"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadGenericContract('guias', f);
                    e.target.value = '';
                  }}
                />
              </label>
              {genericGuideContract?.url && (
                <button
                  type="button"
                  onClick={() => handleRemoveGenericContract('guias')}
                  className="admin-contract-remove-btn"
                >
                  Quitar PDF
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {contratosSubTab === 'guias' && (() => {
        const filteredTalentContracts = allTalentRecords.filter((rec) => {
          const cs = getContractSummary(rec, false);
          if (contratosFilter === 'sin_pdf' && cs.status !== 'sin_pdf') return false;
          if (contratosFilter === 'pendiente_firma' && cs.status !== 'pendiente_firma') return false;
          if (contratosFilter === 'firmados' && cs.status !== 'firmado') return false;
          if (!qCon) return true;
          const hay = `${rec.nombres || ''} ${rec.apellidos || ''} ${rec.email || ''} ${rec._roleLabel || ''}`.toLowerCase();
          return hay.includes(qCon);
        });

        return (
          <div className="table-wrapper">
            <table className="pro-table">
              <thead>
                <tr>
                  <th>Profesional / Rol</th>
                  <th>Estado Firma</th>
                  <th>Contrato Vigente (Genérico)</th>
                  <th>Comprobante de Firma Electrónica Online</th>
                  <th className="text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredTalentContracts.map((rec) => {
                  const fullName = `${rec.nombres || ''} ${rec.apellidos || ''}`.trim() || rec.email;
                  const cs = getContractSummary(rec, false);
                  const pdfHref = genericGuideContract?.url || rec.contrato_pdf_url;
                  return (
                    <tr key={`${rec._table}-${rec.id}`}>
                      <td>
                        <div className="main-text">{fullName}</div>
                        <div className="sub-text">{rec._roleLabel} · {rec.email}</div>
                      </td>
                      <td><span className={`doc-badge ${cs.badgeClass}`}>{cs.label}</span></td>
                      <td>
                        {pdfHref ? (
                          <a href={pdfHref} target="_blank" rel="noopener noreferrer" className="btn-view-doc">
                            Ver PDF Genérico
                          </a>
                        ) : (
                          <span className="admin-muted-xs">Sin PDF genérico</span>
                        )}
                      </td>
                      <td>
                        {rec.contrato_firmado_at ? (
                          <div className="admin-contract-cell-sign">
                            <div>
                              <div style={{ fontWeight: 700, fontSize: '0.82rem', color: '#166534' }}>
                                {rec.contrato_firmante_nombre || fullName}
                              </div>
                              <div className="admin-muted-xs">
                                {rec.contrato_firmante_rut ? `RUT: ${rec.contrato_firmante_rut} · ` : ''}
                                {rec.contrato_firmante_cargo ? `${rec.contrato_firmante_cargo} · ` : ''}
                                {new Date(rec.contrato_firmado_at).toLocaleDateString('es-CL')}
                              </div>
                            </div>
                            {rec.contrato_firma_data_url && (
                              <a href={rec.contrato_firma_data_url} target="_blank" rel="noreferrer" title="Ver firma">
                                <img src={rec.contrato_firma_data_url} alt="Firma" className="admin-signature-mini" />
                              </a>
                            )}
                          </div>
                        ) : (
                          <span className="admin-muted-xs">Pendiente de firma</span>
                        )}
                      </td>
                      <td className="text-right">
                        <div className="admin-actions">
                          {!rec.contrato_firmado_at && (
                            <button
                              type="button"
                              onClick={() => handleRequestCorrectionAdmin(rec._table, rec)}
                              className="btn-action"
                              title="Enviar Recordatorio de Firma y Faltantes"
                              style={{ background: '#fffbeb', color: '#b45309', border: '1px solid #fde68a' }}
                            >
                              <Bell size={15} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleOpenTalentFromCompliance(rec, false)}
                            className="btn-action view"
                            title="Ver Ficha Completa en Talento"
                          >
                            <Eye size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      })()}

      {contratosSubTab === 'empresas' && (() => {
        const filteredEmpContracts = empresas.filter((emp) => {
          const cs = getContractSummary(emp, true);
          if (contratosFilter === 'sin_pdf' && cs.status !== 'sin_pdf') return false;
          if (contratosFilter === 'pendiente_firma' && cs.status !== 'pendiente_firma') return false;
          if (contratosFilter === 'firmados' && cs.status !== 'firmado') return false;
          if (!qCon) return true;
          const hay = `${emp.nombre_empresa || ''} ${emp.email || ''} ${emp.rut_empresa || ''}`.toLowerCase();
          return hay.includes(qCon);
        });

        return (
          <div className="table-wrapper">
            <table className="pro-table">
              <thead>
                <tr>
                  <th>Empresa B2B</th>
                  <th>Estado Contrato</th>
                  <th>Contrato Personalizado (PDF)</th>
                  <th>Firma Electrónica Online</th>
                  <th className="text-right">Subir / Recordar</th>
                </tr>
              </thead>
              <tbody>
                {filteredEmpContracts.map((emp) => {
                  const cs = getContractSummary(emp, true);
                  return (
                    <tr key={emp.id}>
                      <td>
                        <div className="main-text">{emp.nombre_empresa}</div>
                        <div className="sub-text">{emp.email}{emp.rut_empresa ? ` · RUT: ${emp.rut_empresa}` : ''}</div>
                      </td>
                      <td><span className={`doc-badge ${cs.badgeClass}`}>{cs.label}</span></td>
                      <td>
                        {emp.contrato_pdf_url ? (
                          <a href={emp.contrato_pdf_url} target="_blank" rel="noopener noreferrer" className="btn-view-doc">
                            Ver PDF
                          </a>
                        ) : (
                          <span className="admin-muted-xs">Sin PDF</span>
                        )}
                      </td>
                      <td>
                        {emp.contrato_firmado_at ? (
                          <div className="admin-contract-cell-sign">
                            <div>
                              <div style={{ fontWeight: 700, fontSize: '0.82rem', color: '#166534' }}>
                                {emp.contrato_firmante_nombre || emp.contacto_nombre || emp.nombre_empresa}
                              </div>
                              <div className="admin-muted-xs">
                                {emp.contrato_firmante_rut ? `RUT: ${emp.contrato_firmante_rut} · ` : ''}
                                {emp.contrato_firmante_cargo ? `${emp.contrato_firmante_cargo} · ` : ''}
                                {new Date(emp.contrato_firmado_at).toLocaleDateString('es-CL')}
                              </div>
                            </div>
                            {emp.contrato_firma_data_url && (
                              <a href={emp.contrato_firma_data_url} target="_blank" rel="noreferrer" title="Ver firma">
                                <img src={emp.contrato_firma_data_url} alt="Firma empresa" className="admin-signature-mini" />
                              </a>
                            )}
                          </div>
                        ) : (
                          <span className="admin-muted-xs">Pendiente de firma</span>
                        )}
                      </td>
                      <td className="text-right">
                        <div className="admin-contract-cell-actions">
                          <label className="admin-contract-upload-btn" style={{ padding: '0.4rem 0.75rem', fontSize: '0.78rem' }}>
                            <Upload size={13} />
                            {emp.contrato_pdf_url ? 'Reemplazar PDF' : 'Subir PDF'}
                            <input
                              type="file"
                              accept="application/pdf"
                              style={{ display: 'none' }}
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) handleUploadRecordContract('empresas', emp, f, emp.nombre_empresa);
                                e.target.value = '';
                              }}
                            />
                          </label>
                          {emp.contrato_pdf_url && (
                            <button
                              type="button"
                              onClick={() => handleRemoveRecordContract('empresas', emp, emp.nombre_empresa)}
                              className="admin-contract-remove-btn"
                              style={{ padding: '0.4rem 0.65rem', fontSize: '0.78rem' }}
                            >
                              Quitar
                            </button>
                          )}
                          {!emp.contrato_firmado_at && (
                            <button
                              type="button"
                              onClick={() => handleRequestEmpresaCorrectionAdmin(emp)}
                              className="btn-action"
                              title="Enviar Recordatorio de Firma por Chat y Email"
                              style={{ background: '#fffbeb', color: '#b45309', border: '1px solid #fde68a' }}
                            >
                              <Bell size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      })()}

      {contratosSubTab === 'vencimientos' && (() => {
        const filteredRadar = radarAnalyzed
          .filter(({ rec, flags }) => {
            if (radarFilter === 'vencidos' && !flags.hasExpired) return false;
            if (radarFilter === 'por_vencer' && !flags.hasExpiring) return false;
            if (radarFilter === 'sin_fecha' && !flags.hasFileNoDate) return false;
            if (radarFilter === 'sin_archivo' && !flags.missingRequiredFile) return false;
            if (radarFilter === 'vigentes' && !flags.allValid) return false;
            if (!qCon) return true;
            const hay = `${rec.nombres || ''} ${rec.apellidos || ''} ${rec.email || ''} ${rec._roleLabel || ''}`.toLowerCase();
            return hay.includes(qCon);
          })
          .sort((a, b) => {
            const rank = { expired: 0, expiring: 1, valid: 2, none: 3 };
            return rank[getRecordExpirySummary(a.rec, a.rec._isStudent).status] - rank[getRecordExpirySummary(b.rec, b.rec._isStudent).status];
          });

        const renderDocCell = (rec, displayName, urlA, urlB, expStr, dateFieldName) => {
          const info = getDocExpiryInfo(expStr);
          const hasAnyFile = Boolean(urlA || urlB);
          const rawDateVal = expStr ? String(expStr).slice(0, 10) : '';

          return (
            <div className="admin-radar-doc-cell" style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                {info.hasDate ? (
                  <span className={`doc-badge ${info.badgeClass}`}>
                    {info.badgeText} ({info.formattedDate})
                  </span>
                ) : hasAnyFile ? (
                  <span className="doc-badge doc-badge-warning">📅 PDF sin fecha</span>
                ) : (
                  <span className="doc-badge doc-badge-neutral">Sin archivo</span>
                )}
              </div>
              {hasAnyFile && (
                <div className="admin-radar-links">
                  {urlA && <a href={urlA} target="_blank" rel="noreferrer" className="admin-radar-link">Lado A / PDF</a>}
                  {urlB && <a href={urlB} target="_blank" rel="noreferrer" className="admin-radar-link">Lado B</a>}
                </div>
              )}
              <input
                type="date"
                value={rawDateVal}
                disabled={loading}
                onChange={(e) => handleUpdateRadarExpiryDate(rec._table, rec.id, dateFieldName, e.target.value, displayName)}
                title="Asignar o actualizar fecha de vencimiento directamente"
                style={{
                  fontSize: '0.72rem',
                  padding: '2px 5px',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  background: '#fff',
                  color: '#334155',
                  maxWidth: '132px',
                }}
              />
            </div>
          );
        };

        return (
          <div className="table-wrapper">
            <table className="pro-table">
              <thead>
                <tr>
                  <th>Profesional</th>
                  <th>SERNATUR</th>
                  <th>WFR / WAFA</th>
                  <th>Carnet (Lado A y B)</th>
                  <th>Licencia Conducir (A y B)</th>
                  <th className="text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredRadar.length === 0 ? (
                  <tr>
                    <td colSpan="6" style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                      No hay registros documentales que coincidan con el filtro seleccionado.
                    </td>
                  </tr>
                ) : (
                  filteredRadar.map(({ rec }) => {
                    const fullName = `${rec.nombres || ''} ${rec.apellidos || ''}`.trim() || rec.email;
                    return (
                      <tr key={`radar-${rec._roleLabel}-${rec.id}`}>
                        <td>
                          <div className="main-text">{fullName}</div>
                          <div className="sub-text">{rec._roleLabel} · {rec.email}</div>
                        </td>
                        <td>
                          {rec._isStudent
                            ? <span className="admin-muted-xs">N/A (Junior)</span>
                            : renderDocCell(rec, fullName, rec.url_sernatur, null, rec.sernatur_vencimiento || rec.fecha_vencimiento_sernatur, 'sernatur_vencimiento')}
                        </td>
                        <td>
                          {rec._isStudent
                            ? <span className="admin-muted-xs">N/A (Junior)</span>
                            : renderDocCell(rec, fullName, rec.url_primeros_auxilios, null, rec.primeros_auxilios_vencimiento || rec.fecha_vencimiento_wfr, 'primeros_auxilios_vencimiento')}
                        </td>
                        <td>
                          {renderDocCell(rec, fullName, rec.url_carnet, rec.url_carnet_reverso, rec.carnet_vencimiento, 'carnet_vencimiento')}
                        </td>
                        <td>
                          {renderDocCell(rec, fullName, rec.url_licencia_conducir, rec.url_licencia_conducir_reverso, rec.licencia_conducir_vencimiento, 'licencia_conducir_vencimiento')}
                        </td>
                        <td className="text-right">
                          <div className="admin-actions">
                            <button
                              type="button"
                              onClick={() => handleRequestCorrectionAdmin(rec._table, rec)}
                              className="btn-action"
                              title="Enviar Recordatorio de Renovación o Docs Faltantes"
                              style={{ background: '#fffbeb', color: '#b45309', border: '1px solid #fde68a' }}
                            >
                              <Bell size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenTalentFromCompliance(rec, true)}
                              className="btn-action edit"
                              title="Abrir Editor Completo del Perfil"
                            >
                              <Edit size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        );
      })()}
    </div>
  );
});

export default AdminContratosSection;
