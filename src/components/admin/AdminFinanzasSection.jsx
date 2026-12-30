import React from 'react';
import * as XLSX from 'xlsx';
import {
  Building2,
  Plus,
  Download,
  Bell,
  Search,
  X as CloseIcon,
  Eye,
  Mail,
  MessageCircle,
  CreditCard,
  RefreshCw,
  Copy,
  FileText,
  Check,
  Phone,
  Trash2,
  Key,
  Save,
  Edit,
} from 'lucide-react';
import WebpayPayButton from '../WebpayPayButton';
import {
  seedDemoWeeklyBillingData,
  clearDemoWeeklyBillingData,
  addDaysISO,
  getToday,
  setFakeToday,
  formatCLP,
  formatFechaLarga,
} from '../../services/marketplaceService';
import {
  DEFAULT_PLATFORM_PAYMENT_CONFIG,
  savePlatformPaymentConfig,
  uploadOperationsDocument,
  updateB2BPaymentStatusAdmin,
  resolveCancellationRequestAdmin,
  markGuideBoletaPaid,
  getCompanyBillingProfile,
} from '../../services/operationsService';
import { formatRut } from '../../services/migrationService';

const computeSiiTaxBreakdownLocal = (montoTotal = 0, tipoDte = '') => {
  const total = Math.max(0, Math.round(Number(montoTotal || 0)));
  const isExenta = /exent/i.test(String(tipoDte || ''));
  if (isExenta) {
    return { total, neto: total, iva: 0, isExenta: true };
  }
  const neto = Math.round(total / 1.19);
  const iva = Math.max(0, total - neto);
  return { total, neto, iva, isExenta: false };
};

export const exportarPagosFacturasB2BExcel = (pagosList = []) => {
  if (!pagosList || pagosList.length === 0) {
    alert('No hay comprobantes ni facturas B2B registradas para exportar.');
    return;
  }
  const rows = pagosList.map((p) => {
    const tax = computeSiiTaxBreakdownLocal(p.monto_total, p.tipo_dte_sii);
    return {
      'ID Pago': p.id || '',
      'Fecha Registro': p.created_at ? new Date(p.created_at).toLocaleDateString('es-CL') : '',
      'Empresa B2B': p.empresa_nombre || '',
      'RUT Empresa': p.rut_empresa || '',
      'Concepto': p.concepto || '',
      'Monto Neto Ref. (CLP)': tax.neto,
      'IVA 19% Ref. (CLP)': tax.iva,
      'Monto Total (CLP)': tax.total,
      'Método de Pago': p.metodo_pago || '',
      'N° Operación / OC': p.numero_operacion || '',
      'Estado': p.estado_pago || 'comprobante_enviado',
      'Tipo DTE SII': p.tipo_dte_sii || 'Factura Electrónica Afecta (19% IVA)',
      'N° Factura SII': p.factura_sii_numero || '',
      'Fecha Factura': p.factura_sii_fecha || '',
      'URL Comprobante': p.comprobante_url || '',
      'URL Factura PDF': p.factura_sii_url || '',
      'Glosa Cliente': p.notas_empresa || '',
      'Observación Admin': p.observacion_admin || '',
    };
  });
  const hoja = XLSX.utils.json_to_sheet(rows);
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, hoja, 'Libro_Pagos_Facturas_B2B');
  XLSX.writeFile(libro, `Libro_Facturacion_B2B_${new Date().toISOString().slice(0, 10)}.xlsx`);
};

export const exportarCobroSemanalB2BExcel = (billingList = []) => {
  if (!billingList || billingList.length === 0) {
    alert('No hay empresas en cobro semanal para exportar.');
    return;
  }
  const summaryRows = billingList.map((c) => ({
    'Empresa': c.empresa_nombre || '',
    'ID Empresa': c.empresa_id || '',
    'Estado Cuenta': c.bloqueada
      ? 'Bloqueada por Mora'
      : c.desbloqueo_hasta
        ? 'Con Prórroga Activa'
        : c.deuda_total > 0
          ? 'Saldo en Curso / Gracia'
          : 'Al Día',
    'Deuda por Pagar (CLP)': Number(c.deuda_total || 0),
    'Deuda Vencida (CLP)': Number(c.deuda_vencida || 0),
    'Acumulado Semana Abierta (CLP)': Number(c.abierto_total || 0),
    'Total Histórico Pagado (CLP)': Number(c.pagado_total || 0),
    'Prórroga Hasta': c.desbloqueo_hasta || '',
    'Cantidad Ciclos': (c.statements || []).length,
  }));

  const detailRows = [];
  billingList.forEach((c) => {
    (c.statements || []).forEach((st) => {
      detailRows.push({
        'Empresa': c.empresa_nombre || '',
        'Semana Inicio': st.inicio || '',
        'Cierre (Lunes)': st.cierre || '',
        'Límite Gracia (Jueves)': st.ultimo_dia_gracia || '',
        'Estado Ciclo': st.estado || '',
        'Total Ciclo (CLP)': Number(st.total || 0),
        'Servicios Incluidos': (st.items || []).length,
        'Método Pago': st.pago?.metodo || '',
        'Auth / Operación': st.pago?.auth || '',
      });
    });
  });

  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, XLSX.utils.json_to_sheet(summaryRows), 'Resumen_Cobro_Semanal');
  if (detailRows.length > 0) {
    XLSX.utils.book_append_sheet(libro, XLSX.utils.json_to_sheet(detailRows), 'Detalle_Ciclos');
  }
  XLSX.writeFile(libro, `Cobro_Semanal_B2B_${new Date().toISOString().slice(0, 10)}.xlsx`);
};

const AdminFinanzasSection = React.memo(function AdminFinanzasSection(props) {
  const {
    finanzasSubTab = 'cobro_semanal',
    setFinanzasSubTab,
    companiesBillingAdmin = [],
    b2bPayments = [],
    serviceOrdersList = [],
    weeklyBillingSearch = '',
    setWeeklyBillingSearch,
    weeklyBillingFilter = 'todas',
    setWeeklyBillingFilter,
    setNewWeeklyChargeModal,
    loading = false,
    fetchData,
    addToast,
    refreshM6Admin,
    handleBulkInsistAllDebtCompanies,
    fakeTodayInput = '',
    setFakeTodayInput,
    handleSetFakeTodayClick,
    expandedWeeklyCompanyId,
    setExpandedWeeklyCompanyId,
    handleInsistWeeklyDebtCompany,
    handlePrepareCompanyInReminderCenter,
    findEmpresaRecordForBilling,
    openFinanzasSupportChat,
    handleUnlockCompanyClick,
    handleRevokeUnlockClick,
    handlePrintWeeklyStatementPdf,
    handleMarkWeeklyCyclePaidAdmin,
    b2bPaySearch = '',
    setB2bPaySearch,
    b2bPayFilter = 'todos',
    setB2bPayFilter,
    b2bPayMethodFilter = 'todos',
    setB2bPayMethodFilter,
    editingB2BPaymentId,
    setEditingB2BPaymentId,
    b2bPaymentDraft = {},
    setB2bPaymentDraft,
    handleOpenNewB2BPayment,
    handleLoadSampleB2BPayments,
    handleSaveB2BPaymentAdmin,
    resolveEmpresaBillingSummary,
    computeSiiTaxBreakdown = computeSiiTaxBreakdownLocal,
    handleCopyCompanySiiBillingBlock,
    setPreviewB2BReceiptModal,
    handleStartEditB2BPayment,
    handlePrintB2BPaymentVoucher,
    handleNotifyB2BPaymentReceipt,
    handleDeleteB2BPaymentAdmin,
    findGuideForOrder,
    getBankingSummary,
    handleCopyTransferData,
    handleInsistGuideBoletaOrBank,
    guideReviewsToCompanies = [],
    platformPayConfig = {},
    setPlatformPayConfig,
    copiedAdminBankData = false,
    setCopiedAdminBankData,
    showWebpayApiKey = false,
    setShowWebpayApiKey,
    paymentReminderDraft = {},
    setPaymentReminderDraft,
    buildPaymentReminderText,
    handleSendPaymentReminder,
    empresas = [],
  } = props.ctx || props;

  const renderB2BPaymentForm = (isNew = false) => {
    const taxPreview = computeSiiTaxBreakdown(b2bPaymentDraft.monto_total, b2bPaymentDraft.tipo_dte_sii);
    return (
      <div
        style={{
          background: 'var(--card-bg, #ffffff)',
          border: isNew ? '2px solid #0E5B4C' : '1.5px solid #93c5fd',
          borderRadius: '14px',
          padding: '1.25rem 1.4rem',
          marginTop: isNew ? 0 : '0.9rem',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem', flexWrap: 'wrap', gap: '8px' }}>
          <div>
            <h4 style={{ margin: 0, color: '#0A3B31', display: 'flex', alignItems: 'center', gap: '7px' }}>
              {isNew ? <Plus size={18} /> : <Edit size={17} />}
              {isNew
                ? 'Registrar Pago B2B / Emisión de Factura Manual'
                : `Gestión Contable y Facturación SII — ${b2bPaymentDraft.empresa_nombre || ''}`}
            </h4>
            <p style={{ margin: '2px 0 0', fontSize: '0.79rem', color: '#64748b' }}>
              Desglose automático SII: <strong>Neto ${taxPreview.neto.toLocaleString('es-CL')}</strong> ·{' '}
              <strong>{taxPreview.isExenta ? 'Exento IVA $0' : `IVA 19% $${taxPreview.iva.toLocaleString('es-CL')}`}</strong> ·{' '}
              <strong>Total ${taxPreview.total.toLocaleString('es-CL')} CLP</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingB2BPaymentId(null);
              setB2bPaymentDraft({});
            }}
            className="btn btn-cancel"
          >
            <CloseIcon size={15} /> Cerrar
          </button>
        </div>

        <div className="edit-form-grid">
          {isNew && (
            <div className="form-group">
              <label>Vincular Agencia B2B Registrada (Opcional)</label>
              <select
                value={b2bPaymentDraft.empresa_id || ''}
                onChange={(e) => {
                  const chosen = empresas.find((emp) => String(emp.id) === String(e.target.value));
                  if (!chosen) {
                    setB2bPaymentDraft((p) => ({ ...p, empresa_id: '' }));
                    return;
                  }
                  const billing = getCompanyBillingProfile(chosen.id, chosen);
                  setB2bPaymentDraft((p) => ({
                    ...p,
                    empresa_id: chosen.id,
                    empresa_nombre: chosen.nombre_empresa || billing?.nombre_empresa || '',
                    rut_empresa: chosen.rut_empresa || billing?.rut_empresa || '',
                  }));
                }}
                className="form-control"
              >
                <option value="">-- Ingreso manual / Seleccionar agencia --</option>
                {empresas.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.nombre_empresa} ({emp.rut_empresa || emp.email})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="form-group">
            <label>Nombre Empresa / Agencia *</label>
            <input
              value={b2bPaymentDraft.empresa_nombre || ''}
              onChange={(e) => setB2bPaymentDraft((p) => ({ ...p, empresa_nombre: e.target.value }))}
              placeholder="Ej: Andes Trails DMC"
              className="form-control"
            />
          </div>

          <div className="form-group">
            <label>RUT Receptor SII</label>
            <input
              value={b2bPaymentDraft.rut_empresa || ''}
              onChange={(e) => setB2bPaymentDraft((p) => ({ ...p, rut_empresa: formatRut(e.target.value) }))}
              placeholder="76.543.210-8"
              className="form-control"
            />
          </div>

          <div className="form-group">
            <label>Concepto / Servicios Cubiertos</label>
            <input
              value={b2bPaymentDraft.concepto || ''}
              onChange={(e) => setB2bPaymentDraft((p) => ({ ...p, concepto: e.target.value }))}
              className="form-control"
            />
          </div>

          <div className="form-group">
            <label>Monto Total (CLP)</label>
            <input
              type="number"
              min="0"
              value={b2bPaymentDraft.monto_total ?? 0}
              onChange={(e) => setB2bPaymentDraft((p) => ({ ...p, monto_total: Number(e.target.value || 0) }))}
              className="form-control"
            />
          </div>

          <div className="form-group">
            <label>Método de Pago</label>
            <select
              value={b2bPaymentDraft.metodo_pago || 'Transferencia Bancaria'}
              onChange={(e) => setB2bPaymentDraft((p) => ({ ...p, metodo_pago: e.target.value }))}
              className="form-control"
            >
              <option value="Transferencia Bancaria">Transferencia Bancaria</option>
              <option value="Pago Online Webpay / Flow">Pago Online Webpay / Flow</option>
              <option value="Orden de Compra (OC)">Orden de Compra (OC)</option>
              <option value="Depósito / Vale Vista">Depósito / Vale Vista</option>
            </select>
          </div>

          <div className="form-group">
            <label>N° Operación Bancaria / Auth Webpay / OC</label>
            <input
              value={b2bPaymentDraft.numero_operacion || ''}
              onChange={(e) => setB2bPaymentDraft((p) => ({ ...p, numero_operacion: e.target.value }))}
              placeholder="TRF-9948120 / TBK-..."
              className="form-control"
            />
          </div>

          <div className="form-group">
            <label>Estado de Validación Contable</label>
            <select
              value={b2bPaymentDraft.estado_pago || 'comprobante_enviado'}
              onChange={(e) => setB2bPaymentDraft((p) => ({ ...p, estado_pago: e.target.value }))}
              className="form-control"
            >
              <option value="comprobante_enviado">⏳ Comprobante en Revisión</option>
              <option value="pagado_verificado">✅ Pagado y Verificado</option>
              <option value="observado">⚠️ Observado (Requiere Corrección)</option>
            </select>
          </div>

          <div className="form-group">
            <label>Tipo Documento Tributario (DTE SII)</label>
            <select
              value={b2bPaymentDraft.tipo_dte_sii || 'Factura Electrónica Afecta (19% IVA)'}
              onChange={(e) => setB2bPaymentDraft((p) => ({ ...p, tipo_dte_sii: e.target.value }))}
              className="form-control"
            >
              <option value="Factura Electrónica Afecta (19% IVA)">Factura Electrónica Afecta (19% IVA)</option>
              <option value="Factura Exenta de IVA">Factura Exenta de IVA</option>
              <option value="Factura de Exportación">Factura de Exportación</option>
              <option value="Nota de Crédito / Ajuste">Nota de Crédito / Ajuste</option>
            </select>
          </div>

          <div className="form-group">
            <label>N° Folio Factura SII</label>
            <input
              value={b2bPaymentDraft.factura_sii_numero || ''}
              onChange={(e) => setB2bPaymentDraft((p) => ({ ...p, factura_sii_numero: e.target.value }))}
              placeholder="Ej: FE-1092"
              className="form-control"
            />
          </div>

          <div className="form-group">
            <label>Fecha Emisión Factura SII</label>
            <input
              type="date"
              value={b2bPaymentDraft.factura_sii_fecha ? String(b2bPaymentDraft.factura_sii_fecha).slice(0, 10) : ''}
              onChange={(e) => setB2bPaymentDraft((p) => ({ ...p, factura_sii_fecha: e.target.value }))}
              className="form-control"
            />
          </div>

          <div className="form-group">
            <label>Comprobante de Pago (Archivo o URL)</label>
            <input
              type="file"
              accept=".pdf,image/*"
              onChange={(e) => setB2bPaymentDraft((p) => ({ ...p, file_comprobante: e.target.files?.[0] || null }))}
              style={{ fontSize: '0.76rem' }}
            />
          </div>

          <div className="form-group">
            <label>PDF Factura Electrónica SII (para Portal B2B)</label>
            <input
              type="file"
              accept=".pdf,image/*"
              onChange={(e) => setB2bPaymentDraft((p) => ({ ...p, file_factura_sii: e.target.files?.[0] || null }))}
              style={{ fontSize: '0.76rem' }}
            />
          </div>

          <div className="full-width">
            <label>Observación de Finanzas / Motivo Rápido</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '6px' }}>
              {[
                'Comprobante ilegible o recortado, favor reenviar completo.',
                'Diferencia entre monto transferido y total liquidado.',
                'Falta N° de operación bancaria o timbre de Orden de Compra.',
                'Abono verificado en cartola bancaria y Factura SII adjunta.',
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setB2bPaymentDraft((p) => ({ ...p, observacion_admin: preset }))}
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '3px 9px',
                    borderRadius: '999px',
                    border: '1px solid #cbd5e1',
                    background: '#f8fafc',
                    color: '#334155',
                    cursor: 'pointer',
                  }}
                >
                  + {preset}
                </button>
              ))}
            </div>
            <textarea
              rows={2}
              value={b2bPaymentDraft.observacion_admin || ''}
              onChange={(e) => setB2bPaymentDraft((p) => ({ ...p, observacion_admin: e.target.value }))}
              placeholder="Notas contables o motivo si el comprobante queda observado..."
              className="form-control"
            />
          </div>

          <div className="full-width">
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: 700, fontSize: '0.82rem', color: '#0A3B31' }}>
              <input
                type="checkbox"
                checked={Boolean(b2bPaymentDraft.notificar_cliente)}
                onChange={(e) => setB2bPaymentDraft((p) => ({ ...p, notificar_cliente: e.target.checked }))}
                style={{ accentColor: '#0E5B4C' }}
              />
              📧 Enviar notificación automática por Correo (EmailJS) y Chat B2B al guardar
            </label>
          </div>

          <div className="edit-actions">
            <button type="button" disabled={loading} onClick={handleSaveB2BPaymentAdmin} className="btn btn-save">
              <Save size={16} /> {loading ? 'Guardando...' : isNew ? 'Registrar Pago / Factura' : 'Guardar Gestión Contable'}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingB2BPaymentId(null);
                setB2bPaymentDraft({});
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', padding: '0.5rem 0' }}>
      <div className="admin-subtabs-bar">
        <button
          type="button"
          className={`admin-subtab-btn ${finanzasSubTab === 'cobro_semanal' ? 'active' : ''}`}
          onClick={() => setFinanzasSubTab('cobro_semanal')}
        >
          🏢 Cobro Semanal B2B ({companiesBillingAdmin.length})
        </button>
        <button
          type="button"
          className={`admin-subtab-btn ${finanzasSubTab === 'validacion_b2b' ? 'active' : ''}`}
          onClick={() => setFinanzasSubTab('validacion_b2b')}
        >
          💳 Validación Pagos &amp; Facturas SII ({b2bPayments.length})
        </button>
        <button
          type="button"
          className={`admin-subtab-btn ${finanzasSubTab === 'liquidacion_guias' ? 'active' : ''}`}
          onClick={() => setFinanzasSubTab('liquidacion_guias')}
        >
          📄 Liquidación Boletas Guías ({serviceOrdersList.length})
        </button>
        <button
          type="button"
          className={`admin-subtab-btn ${finanzasSubTab === 'cuenta_plataforma' ? 'active' : ''}`}
          onClick={() => setFinanzasSubTab('cuenta_plataforma')}
        >
          🏦 Cuenta Bancaria Plataforma
        </button>
      </div>

      {/* ======================================================== */}
      {/* CONTROL DE COBRO SEMANAL LUNES A LUNES & BLOQUEOS (PASO 6) */}
      {/* ======================================================== */}
      {finanzasSubTab === 'cobro_semanal' && (() => {
        const normSearch = weeklyBillingSearch.trim().toLowerCase();
        const totalEmp = companiesBillingAdmin.length;
        const bloqueadasList = companiesBillingAdmin.filter((c) => c.bloqueada);
        const conDeudaList = companiesBillingAdmin.filter((c) => Number(c.deuda_total || 0) > 0);
        const conProrrogaList = companiesBillingAdmin.filter((c) => Boolean(c.desbloqueo_hasta));
        const alDiaList = companiesBillingAdmin.filter((c) => !c.bloqueada && Number(c.deuda_total || 0) === 0);

        const totalVencidoClp = companiesBillingAdmin.reduce((a, c) => a + Number(c.deuda_vencida || 0), 0);
        const totalPorCobrarClp = companiesBillingAdmin.reduce((a, c) => a + Number(c.deuda_total || 0), 0);
        const totalAbiertoClp = companiesBillingAdmin.reduce((a, c) => a + Number(c.abierto_total || 0), 0);
        const totalPagadoClp = companiesBillingAdmin.reduce((a, c) => a + Number(c.pagado_total || 0), 0);

        const filteredBilling = companiesBillingAdmin.filter((comp) => {
          if (weeklyBillingFilter === 'bloqueadas' && !comp.bloqueada) return false;
          if (weeklyBillingFilter === 'con_deuda' && Number(comp.deuda_total || 0) === 0) return false;
          if (weeklyBillingFilter === 'con_prorroga' && !comp.desbloqueo_hasta) return false;
          if (weeklyBillingFilter === 'al_dia' && (comp.bloqueada || Number(comp.deuda_total || 0) > 0)) return false;

          if (!normSearch) return true;
          const servicesTxt = (comp.statements || [])
            .flatMap((st) => (st.items || []).map((it) => `${it.servicio} ${it.guia}`))
            .join(' ');
          return [comp.empresa_nombre, comp.empresa_id, comp.contacto_email, servicesTxt]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
            .includes(normSearch);
        });

        const hasDemoRows = companiesBillingAdmin.some((c) => String(c.empresa_id || '').startsWith('DEMO-BILL-'));

        const stmtStatusBadge = (st) => {
          if (st.estado === 'pagado') {
            return { label: '🟢 Pagado', bg: '#dcfce7', color: '#166534', border: '#86efac' };
          }
          if (st.estado === 'vencido') {
            return { label: `🔴 Vencido (Bloquea desde ${st.bloqueo_desde})`, bg: '#fee2e2', color: '#b91c1c', border: '#fecaca' };
          }
          if (st.estado === 'por_pagar') {
            return {
              label: st.en_gracia
                ? `🟡 En Gracia (Límite ${st.ultimo_dia_gracia})`
                : `🟡 Por Pagar (Hasta ${st.ultimo_dia_gracia})`,
              bg: '#fef3c7',
              color: '#b45309',
              border: '#fde68a',
            };
          }
          return { label: `🔵 Semana Abierta (Cierra Lunes ${st.cierre})`, bg: '#dbeafe', color: '#1e40af', border: '#bfdbfe' };
        };

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginBottom: '2rem' }}>
            {/* CABECERA OPERATIVA + HERRAMIENTAS + SIMULADOR DE FECHA */}
            <div className="admin-header-panel-box" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                  <h3 style={{ margin: 0, color: 'var(--primary)', fontSize: '1.18rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Building2 size={20} color="#0E5B4C" /> Cobro Semanal B2B (Lunes a Lunes) y Control de Bloqueos ({totalEmp} Empresas)
                  </h3>
                  <p style={{ color: '#64748b', fontSize: '0.85rem', margin: '4px 0 0' }}>
                    Políticas aplicadas: acumulado semanal, corte los lunes, 3 días de gracia (hasta jueves 23:59). Al vencer la gracia, la empresa queda bloqueada para solicitar nuevos guías hasta liquidar o recibir prórroga.
                  </p>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                  <button
                    type="button"
                    onClick={() =>
                      setNewWeeklyChargeModal({
                        empresa_id: companiesBillingAdmin[0]?.empresa_id || '',
                        empresa_nombre: companiesBillingAdmin[0]?.empresa_nombre || '',
                        email: companiesBillingAdmin[0]?.contacto_email || '',
                        telefono: companiesBillingAdmin[0]?.contacto_telefono || '',
                        servicio_titulo: 'Servicio Guiado B2B',
                        guia_nombre: 'Guía Certificado',
                        fecha: getToday(),
                        monto: 78000,
                      })
                    }
                    style={{
                      padding: '8px 13px',
                      borderRadius: '10px',
                      border: 'none',
                      background: '#0E5B4C',
                      color: '#fff',
                      fontWeight: 700,
                      fontSize: '0.81rem',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                  >
                    <Plus size={15} /> Imputar Servicio Semanal
                  </button>

                  <button
                    type="button"
                    onClick={() => exportarCobroSemanalB2BExcel(filteredBilling.length ? filteredBilling : companiesBillingAdmin)}
                    style={{
                      padding: '8px 13px',
                      borderRadius: '10px',
                      border: '1px solid #a7f3d0',
                      background: '#ecfdf5',
                      color: '#065f46',
                      fontWeight: 700,
                      fontSize: '0.81rem',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                  >
                    <Download size={14} /> Exportar Estados (.xlsx)
                  </button>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleBulkInsistAllDebtCompanies}
                    style={{
                      padding: '8px 13px',
                      borderRadius: '10px',
                      border: 'none',
                      background: '#b45309',
                      color: '#fff',
                      fontWeight: 800,
                      fontSize: '0.81rem',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                  >
                    <Bell size={14} /> Insistir a Todas con Deuda
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      seedDemoWeeklyBillingData(true);
                      refreshM6Admin();
                      addToast('🧪 4 ejemplos semanales (Mora, Gracia, Prórroga y Al Día) cargados.', 'success');
                    }}
                    style={{
                      padding: '8px 12px',
                      borderRadius: '10px',
                      border: '1px solid #fcd34d',
                      background: '#fffbeb',
                      color: '#b45309',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                    }}
                  >
                    🧪 Cargar / Restaurar Ejemplos
                  </button>

                  {hasDemoRows && (
                    <button
                      type="button"
                      onClick={() => {
                        clearDemoWeeklyBillingData();
                        refreshM6Admin();
                        addToast('🧹 Ejemplos de cobro semanal limpiados.', 'info');
                      }}
                      style={{
                        padding: '8px 12px',
                        borderRadius: '10px',
                        border: '1px solid #cbd5e1',
                        background: '#f8fafc',
                        color: '#475569',
                        fontWeight: 700,
                        fontSize: '0.8rem',
                        cursor: 'pointer',
                      }}
                    >
                      🧹 Limpiar Demo
                    </button>
                  )}
                </div>
              </div>

              {/* SIMULADOR DE FECHA DEL SISTEMA PARA PROBAR CORTES Y MORAS */}
              <div style={{ background: '#f8fafc', padding: '10px 14px', borderRadius: '12px', border: '1px solid #cbd5e1', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#0A3B31' }}>
                    🗓️ Simulador de Fecha del Sistema:
                  </span>
                  <span style={{ fontSize: '0.78rem', color: '#475569' }}>
                    (Hoy efectivo: <strong>{getToday()}</strong>)
                  </span>
                  <input
                    type="date"
                    value={fakeTodayInput}
                    onChange={(e) => setFakeTodayInput(e.target.value)}
                    style={{ padding: '5px 8px', borderRadius: '7px', border: '1px solid #94a3b8', fontSize: '0.82rem' }}
                  />
                  <button type="button" onClick={handleSetFakeTodayClick} className="btn btn-primary" style={{ padding: '5px 11px', fontSize: '0.79rem' }}>
                    Aplicar Fecha
                  </button>
                </div>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => {
                      const d = addDaysISO(getToday(), 4);
                      setFakeTodayInput(d);
                      setFakeToday(d);
                      refreshM6Admin();
                      addToast(`📅 Simulando +4 días (${d}): vencen las fechas de gracia.`, 'info');
                    }}
                    style={{ padding: '5px 10px', borderRadius: '7px', border: '1px solid #fecaca', background: '#fef2f2', color: '#b91c1c', fontWeight: 700, fontSize: '0.76rem', cursor: 'pointer' }}
                  >
                    ⚡ +4 días (Simular Mora)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const d = addDaysISO(getToday(), 8);
                      setFakeTodayInput(d);
                      setFakeToday(d);
                      refreshM6Admin();
                      addToast(`📅 Simulando cierre próximo lunes +8 días (${d}).`, 'info');
                    }}
                    style={{ padding: '5px 10px', borderRadius: '7px', border: '1px solid #bfdbfe', background: '#eff6ff', color: '#1d4ed8', fontWeight: 700, fontSize: '0.76rem', cursor: 'pointer' }}
                  >
                    📆 +8 días (Nuevo Cierre)
                  </button>
                  {fakeTodayInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setFakeTodayInput('');
                        setFakeToday(null);
                        refreshM6Admin();
                        addToast('Fecha del sistema restablecida a hoy.', 'info');
                      }}
                      className="btn btn-secondary"
                      style={{ padding: '5px 10px', fontSize: '0.76rem' }}
                    >
                      Restablecer Hoy
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* 5 TARJETAS KPI CLICABLES */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
              <div
                onClick={() => setWeeklyBillingFilter('todas')}
                style={{
                  background: 'var(--card-bg, #fff)',
                  border: weeklyBillingFilter === 'todas' ? '2px solid #0E5B4C' : '1px solid var(--border-color, #e2e8f0)',
                  borderRadius: '14px',
                  padding: '13px 15px',
                  cursor: 'pointer',
                }}
              >
                <span style={{ fontSize: '0.76rem', color: '#64748b', fontWeight: 600 }}>Convenios Semanales</span>
                <div style={{ fontSize: '1.4rem', fontWeight: 900, color: '#0A3B31', margin: '4px 0 2px' }}>{totalEmp}</div>
                <small style={{ fontSize: '0.73rem', color: '#64748b' }}>Empresas en facturación semanal</small>
              </div>

              <div
                onClick={() => setWeeklyBillingFilter('bloqueadas')}
                style={{
                  background: 'var(--card-bg, #fff)',
                  border: weeklyBillingFilter === 'bloqueadas' ? '2px solid #dc2626' : '1px solid var(--border-color, #e2e8f0)',
                  borderRadius: '14px',
                  padding: '13px 15px',
                  cursor: 'pointer',
                }}
              >
                <span style={{ fontSize: '0.76rem', color: '#b91c1c', fontWeight: 700 }}>⛔ Bloqueadas por Mora</span>
                <div style={{ fontSize: '1.4rem', fontWeight: 900, color: '#dc2626', margin: '4px 0 2px' }}>{bloqueadasList.length}</div>
                <small style={{ fontSize: '0.73rem', color: '#64748b' }}>Mora vencida: {formatCLP(totalVencidoClp)}</small>
              </div>

              <div
                onClick={() => setWeeklyBillingFilter('con_deuda')}
                style={{
                  background: 'var(--card-bg, #fff)',
                  border: weeklyBillingFilter === 'con_deuda' ? '2px solid #d97706' : '1px solid var(--border-color, #e2e8f0)',
                  borderRadius: '14px',
                  padding: '13px 15px',
                  cursor: 'pointer',
                }}
              >
                <span style={{ fontSize: '0.76rem', color: '#b45309', fontWeight: 700 }}>⚠️ Total por Cobrar</span>
                <div style={{ fontSize: '1.32rem', fontWeight: 900, color: '#d97706', margin: '4px 0 2px' }}>{formatCLP(totalPorCobrarClp)}</div>
                <small style={{ fontSize: '0.73rem', color: '#64748b' }}>{conDeudaList.length} empresa(s) con saldo</small>
              </div>

              <div
                onClick={() => setWeeklyBillingFilter('con_prorroga')}
                style={{
                  background: 'var(--card-bg, #fff)',
                  border: weeklyBillingFilter === 'con_prorroga' ? '2px solid #0284c7' : '1px solid var(--border-color, #e2e8f0)',
                  borderRadius: '14px',
                  padding: '13px 15px',
                  cursor: 'pointer',
                }}
              >
                <span style={{ fontSize: '0.76rem', color: '#0369a1', fontWeight: 700 }}>🛡️ Prórrogas Activas</span>
                <div style={{ fontSize: '1.4rem', fontWeight: 900, color: '#0284c7', margin: '4px 0 2px' }}>{conProrrogaList.length}</div>
                <small style={{ fontSize: '0.73rem', color: '#64748b' }}>Desbloqueo temporal +7 días</small>
              </div>

              <div
                onClick={() => setWeeklyBillingFilter('al_dia')}
                style={{
                  background: 'var(--card-bg, #fff)',
                  border: weeklyBillingFilter === 'al_dia' ? '2px solid #16a34a' : '1px solid var(--border-color, #e2e8f0)',
                  borderRadius: '14px',
                  padding: '13px 15px',
                  cursor: 'pointer',
                }}
              >
                <span style={{ fontSize: '0.76rem', color: '#15803d', fontWeight: 700 }}>🗓️ Semana Abierta + Pagos</span>
                <div style={{ fontSize: '1.32rem', fontWeight: 900, color: '#16a34a', margin: '4px 0 2px' }}>{formatCLP(totalAbiertoClp)}</div>
                <small style={{ fontSize: '0.73rem', color: '#64748b' }}>Ya liquidado: {formatCLP(totalPagadoClp)}</small>
              </div>
            </div>

            {/* BUSCADOR Y PÍLDORAS DE FILTRO */}
            <div style={{ background: 'var(--card-bg, #fff)', border: '1px solid var(--border-color, #e2e8f0)', borderRadius: '14px', padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ position: 'relative', flex: '1 1 260px' }}>
                  <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                  <input
                    type="text"
                    value={weeklyBillingSearch}
                    onChange={(e) => setWeeklyBillingSearch(e.target.value)}
                    placeholder="Buscar por empresa, ID, servicio o guía..."
                    className="form-control"
                    style={{ paddingLeft: '36px', paddingRight: weeklyBillingSearch ? '34px' : '12px' }}
                  />
                  {weeklyBillingSearch && (
                    <button
                      type="button"
                      onClick={() => setWeeklyBillingSearch('')}
                      style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', border: 'none', background: 'transparent', color: '#64748b', cursor: 'pointer', display: 'inline-flex' }}
                    >
                      <CloseIcon size={15} />
                    </button>
                  )}
                </div>
                <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>
                  Mostrando {filteredBilling.length} de {totalEmp}
                </span>
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {[
                  { id: 'todas', label: `Todas (${totalEmp})` },
                  { id: 'bloqueadas', label: `⛔ Bloqueadas (${bloqueadasList.length})` },
                  { id: 'con_deuda', label: `⚠️ Con Saldo por Pagar (${conDeudaList.length})` },
                  { id: 'con_prorroga', label: `🛡️ Con Prórroga (${conProrrogaList.length})` },
                  { id: 'al_dia', label: `✅ Al Día (${alDiaList.length})` },
                ].map((pill) => {
                  const active = weeklyBillingFilter === pill.id;
                  return (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setWeeklyBillingFilter(pill.id)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '999px',
                        fontSize: '0.77rem',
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

            {/* TABLA PRINCIPAL CON FILA EXPANDIBLE DE CICLOS SEMANALES */}
            <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--border)', borderRadius: '16px', padding: '1.25rem' }}>
              {filteredBilling.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>
                  <p style={{ margin: '0 0 12px' }}>No hay empresas que coincidan o aún no hay servicios semanales registrados.</p>
                  <button
                    type="button"
                    onClick={() => {
                      seedDemoWeeklyBillingData(true);
                      setWeeklyBillingFilter('todas');
                      setWeeklyBillingSearch('');
                      refreshM6Admin();
                    }}
                    className="btn btn-primary"
                  >
                    🧪 Cargar 4 Ejemplos de Cobro Semanal
                  </button>
                </div>
              ) : (
                <div className="table-wrapper">
                  <table className="pro-table">
                    <thead>
                      <tr>
                        <th>Empresa B2B &amp; Ciclos</th>
                        <th>Semana Abierta</th>
                        <th>Deuda por Pagar</th>
                        <th>Mora Vencida</th>
                        <th>Estado &amp; Prórroga</th>
                        <th className="text-right">Acciones Admin</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredBilling.map((comp) => {
                        const isExp = expandedWeeklyCompanyId === comp.empresa_id;
                        return (
                          <React.Fragment key={comp.empresa_id}>
                            <tr style={{ background: comp.bloqueada ? '#fef2f2' : isExp ? '#f8fafc' : 'transparent' }}>
                              <td>
                                <strong>{comp.empresa_nombre}</strong>
                                <div style={{ fontSize: '0.76rem', color: '#64748b' }}>
                                  ID: {comp.empresa_id} · {(comp.statements || []).length} ciclo(s)
                                </div>
                                {comp.contacto_email && (
                                  <div style={{ fontSize: '0.73rem', color: '#64748b' }}>{comp.contacto_email}</div>
                                )}
                              </td>
                              <td style={{ fontWeight: 700, color: '#0369a1' }}>{formatCLP(comp.abierto_total || 0)}</td>
                              <td style={{ fontWeight: 800, color: '#0f172a' }}>{formatCLP(comp.deuda_total || 0)}</td>
                              <td style={{ fontWeight: 800, color: comp.deuda_vencida > 0 ? '#dc2626' : '#15803d' }}>
                                {formatCLP(comp.deuda_vencida || 0)}
                              </td>
                              <td>
                                <span
                                  style={{
                                    display: 'inline-block',
                                    fontSize: '0.75rem',
                                    fontWeight: 800,
                                    padding: '3px 9px',
                                    borderRadius: '999px',
                                    background: comp.bloqueada
                                      ? '#fee2e2'
                                      : comp.desbloqueo_hasta
                                        ? '#dbeafe'
                                        : comp.deuda_total > 0
                                          ? '#fef3c7'
                                          : '#dcfce7',
                                    color: comp.bloqueada
                                      ? '#b91c1c'
                                      : comp.desbloqueo_hasta
                                        ? '#1e40af'
                                        : comp.deuda_total > 0
                                          ? '#b45309'
                                          : '#15803d',
                                  }}
                                >
                                  {comp.bloqueada
                                    ? '⛔ Bloqueada por Mora'
                                    : comp.desbloqueo_hasta
                                      ? '🛡️ Prórroga Activa'
                                      : comp.deuda_total > 0
                                        ? '⚠️ En Gracia / Saldo'
                                        : '✅ Al Día'}
                                </span>
                                {comp.desbloqueo_hasta && (
                                  <div style={{ fontSize: '0.72rem', color: '#0369a1', fontWeight: 700, marginTop: '3px' }}>
                                    Hasta {formatFechaLarga(comp.desbloqueo_hasta)}
                                  </div>
                                )}
                              </td>
                              <td className="text-right">
                                <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                                  <button
                                    type="button"
                                    onClick={() => setExpandedWeeklyCompanyId(isExp ? null : comp.empresa_id)}
                                    style={{
                                      padding: '5px 10px',
                                      fontSize: '0.76rem',
                                      borderRadius: '8px',
                                      border: '1px solid #cbd5e1',
                                      background: isExp ? '#0E5B4C' : '#ffffff',
                                      color: isExp ? '#ffffff' : '#0A3B31',
                                      fontWeight: 800,
                                      cursor: 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '4px',
                                    }}
                                    title="Ver desglose semanal de servicios y registrar pago del ciclo"
                                  >
                                    <Eye size={13} /> {isExp ? 'Ocultar Ciclos' : `Ver Ciclos (${(comp.statements || []).length})`}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      setNewWeeklyChargeModal({
                                        empresa_id: comp.empresa_id,
                                        empresa_nombre: comp.empresa_nombre,
                                        email: comp.contacto_email || '',
                                        telefono: comp.contacto_telefono || '',
                                        servicio_titulo: 'Servicio Guiado B2B',
                                        guia_nombre: 'Guía Certificado',
                                        fecha: getToday(),
                                        monto: 78000,
                                      })
                                    }
                                    style={{
                                      padding: '5px 9px',
                                      fontSize: '0.76rem',
                                      borderRadius: '8px',
                                      border: '1px solid #cbd5e1',
                                      background: '#f8fafc',
                                      color: '#0A3B31',
                                      fontWeight: 700,
                                      cursor: 'pointer',
                                    }}
                                    title="Imputar un nuevo servicio a la cuenta semanal"
                                  >
                                    ➕ Cargo
                                  </button>

                                  <button
                                    type="button"
                                    disabled={loading}
                                    onClick={() => handleInsistWeeklyDebtCompany(comp)}
                                    style={{
                                      padding: '5px 10px',
                                      fontSize: '0.76rem',
                                      borderRadius: '8px',
                                      border: '1px solid #fcd34d',
                                      background: '#fffbeb',
                                      color: '#b45309',
                                      fontWeight: 800,
                                      cursor: 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '4px',
                                    }}
                                    title="Enviar recordatorio de pago por Correo (EmailJS) y Chat B2B"
                                  >
                                    <Bell size={13} /> Insistir Pago
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handlePrepareCompanyInReminderCenter(comp)}
                                    style={{
                                      padding: '5px 10px',
                                      fontSize: '0.76rem',
                                      borderRadius: '8px',
                                      border: '1px solid #bfdbfe',
                                      background: '#eff6ff',
                                      color: '#1d4ed8',
                                      fontWeight: 700,
                                      cursor: 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '4px',
                                    }}
                                  >
                                    <Mail size={13} /> Preparar Cobro
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      const empRec = findEmpresaRecordForBilling(comp.empresa_id, comp.empresa_nombre);
                                      openFinanzasSupportChat({
                                        actorTipo: 'empresa',
                                        actorId: empRec?.id || comp.empresa_id,
                                        actorNombre: comp.empresa_nombre || empRec?.nombre_empresa || 'Empresa B2B',
                                        filter: 'soporte_empresa',
                                      });
                                    }}
                                    style={{
                                      padding: '5px 10px',
                                      fontSize: '0.76rem',
                                      borderRadius: '8px',
                                      border: '1px solid #86efac',
                                      background: '#ecfdf5',
                                      color: '#065f46',
                                      fontWeight: 700,
                                      cursor: 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '4px',
                                    }}
                                  >
                                    <MessageCircle size={13} /> Chat B2B
                                  </button>

                                  {comp.bloqueada ? (
                                    <button
                                      type="button"
                                      onClick={() => handleUnlockCompanyClick(comp.empresa_id)}
                                      className="btn btn-primary"
                                      style={{ padding: '4px 10px', fontSize: '0.78rem', background: '#0284c7', borderColor: '#0369a1' }}
                                    >
                                      🔓 Desbloquear (7d)
                                    </button>
                                  ) : comp.desbloqueo_hasta ? (
                                    <button
                                      type="button"
                                      onClick={() => handleRevokeUnlockClick(comp.empresa_id)}
                                      className="btn btn-secondary"
                                      style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                                    >
                                      Revocar Prórroga
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => handleUnlockCompanyClick(comp.empresa_id)}
                                      className="btn btn-secondary"
                                      style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                                    >
                                      + Prórroga 7d
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>

                            {isExp && (
                              <tr className="detail-row">
                                <td colSpan="6" style={{ background: '#f8fafc', padding: '1rem 1.25rem' }}>
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                                      <strong style={{ color: '#0A3B31', fontSize: '0.94rem' }}>
                                        📅 Estados de Cuenta Semanales de {comp.empresa_nombre}
                                      </strong>
                                      <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                                        Total Pagado Histórico: <strong>{formatCLP(comp.pagado_total || 0)} CLP</strong>
                                      </span>
                                    </div>

                                    {(comp.statements || []).map((st) => {
                                      const stBadge = stmtStatusBadge(st);
                                      return (
                                        <div
                                          key={st.id}
                                          style={{
                                            background: '#ffffff',
                                            border: '1px solid #cbd5e1',
                                            borderRadius: '12px',
                                            padding: '12px 14px',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: '10px',
                                          }}
                                        >
                                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                              <strong style={{ color: '#0A3B31', fontSize: '0.92rem' }}>
                                                Semana {st.inicio} → {st.cierre}
                                              </strong>
                                              <span
                                                style={{
                                                  fontSize: '0.72rem',
                                                  fontWeight: 800,
                                                  padding: '2px 9px',
                                                  borderRadius: '999px',
                                                  background: stBadge.bg,
                                                  color: stBadge.color,
                                                  border: `1px solid ${stBadge.border}`,
                                                }}
                                              >
                                                {stBadge.label}
                                              </span>
                                            </div>
                                            <div style={{ fontSize: '1.05rem', fontWeight: 900, color: '#0E5B4C' }}>
                                              Total Ciclo: {formatCLP(st.total)} CLP
                                            </div>
                                          </div>

                                          {/* DETALLE DE SERVICIOS DEL CICLO */}
                                          <div style={{ display: 'grid', gap: '5px', fontSize: '0.82rem', background: '#f8fafc', padding: '8px 10px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                            {(st.items || []).map((it, idx) => (
                                              <div key={`${st.id}-it-${idx}`} style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap', borderBottom: idx < st.items.length - 1 ? '1px dashed #e2e8f0' : 'none', paddingBottom: idx < st.items.length - 1 ? '4px' : 0 }}>
                                                <span>
                                                  <strong>{it.fecha}</strong> · {it.servicio} <span style={{ color: '#64748b' }}>({it.guia || 'Guía Red'})</span>
                                                </span>
                                                <strong style={{ color: '#0f172a' }}>{formatCLP(it.monto)} CLP</strong>
                                              </div>
                                            ))}
                                          </div>

                                          {st.pago && (
                                            <div style={{ fontSize: '0.78rem', color: '#166534', background: '#ecfdf5', padding: '6px 10px', borderRadius: '8px', border: '1px solid #a7f3d0' }}>
                                              ✅ Pagado vía <strong>{st.pago.metodo}</strong> · Auth: <strong>{st.pago.auth || 'OK'}</strong> · Fecha:{' '}
                                              {st.pago.pagado_at ? new Date(st.pago.pagado_at).toLocaleDateString('es-CL') : ''}
                                            </div>
                                          )}

                                          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                                            <button
                                              type="button"
                                              onClick={() => handlePrintWeeklyStatementPdf(comp, st)}
                                              style={{
                                                padding: '6px 12px',
                                                borderRadius: '8px',
                                                border: '1px solid #bfdbfe',
                                                background: '#eff6ff',
                                                color: '#1d4ed8',
                                                fontWeight: 700,
                                                fontSize: '0.78rem',
                                                cursor: 'pointer',
                                              }}
                                            >
                                              🧾 Imprimir Estado de Cuenta PDF
                                            </button>
                                            {st.estado !== 'pagado' && (
                                              <button
                                                type="button"
                                                disabled={loading}
                                                onClick={() => handleMarkWeeklyCyclePaidAdmin(comp, st)}
                                                style={{
                                                  padding: '6px 13px',
                                                  borderRadius: '8px',
                                                  border: 'none',
                                                  background: '#16a34a',
                                                  color: '#fff',
                                                  fontWeight: 800,
                                                  fontSize: '0.78rem',
                                                  cursor: 'pointer',
                                                }}
                                              >
                                                ✅ Registrar Pago de este Ciclo
                                              </button>
                                            )}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* 1. COMPROBANTES DE PAGO B2B Y EMISIÓN DE FACTURAS SII */}
      {finanzasSubTab === 'validacion_b2b' && (() => {
        const normSearch = b2bPaySearch.trim().toLowerCase();
        const totalCount = b2bPayments.length;
        const sumAmount = (arr) => arr.reduce((acc, p) => acc + Number(p.monto_total || 0), 0);

        const enRevisionList = b2bPayments.filter(
          (p) => p.estado_pago !== 'pagado_verificado' && p.estado_pago !== 'observado'
        );
        const verificadosList = b2bPayments.filter((p) => p.estado_pago === 'pagado_verificado');
        const observadosList = b2bPayments.filter((p) => p.estado_pago === 'observado');
        const sinFacturaList = b2bPayments.filter((p) => !String(p.factura_sii_numero || '').trim());
        const conFacturaList = b2bPayments.filter((p) => Boolean(String(p.factura_sii_numero || '').trim()));

        const filteredB2BPayments = b2bPayments.filter((pay) => {
          if (b2bPayFilter === 'comprobante_enviado' && (pay.estado_pago === 'pagado_verificado' || pay.estado_pago === 'observado')) {
            return false;
          }
          if (b2bPayFilter === 'pagado_verificado' && pay.estado_pago !== 'pagado_verificado') return false;
          if (b2bPayFilter === 'observado' && pay.estado_pago !== 'observado') return false;
          if (b2bPayFilter === 'sin_factura' && String(pay.factura_sii_numero || '').trim()) return false;
          if (b2bPayFilter === 'con_factura' && !String(pay.factura_sii_numero || '').trim()) return false;

          if (b2bPayMethodFilter !== 'todos') {
            const mNorm = String(pay.metodo_pago || '').toLowerCase();
            if (b2bPayMethodFilter === 'transferencia' && !mNorm.includes('transfer')) return false;
            if (b2bPayMethodFilter === 'webpay' && !mNorm.includes('webpay') && !mNorm.includes('flow')) return false;
            if (b2bPayMethodFilter === 'oc' && !mNorm.includes('orden') && !mNorm.includes('oc')) return false;
          }

          if (!normSearch) return true;
          const haystack = [
            pay.empresa_nombre,
            pay.rut_empresa,
            pay.concepto,
            pay.numero_operacion,
            pay.factura_sii_numero,
            pay.notas_empresa,
            pay.observacion_admin,
            pay.metodo_pago,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          return haystack.includes(normSearch);
        });

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {/* CABECERA CONTABLE */}
            <div className="admin-header-panel-box" style={{ flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <h3 style={{ margin: '0 0 0.25rem 0', fontSize: '1.18rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <CreditCard size={20} color="#0E5B4C" /> Comprobantes de Pago B2B y Emisión de Facturas SII ({totalCount})
                </h3>
                <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted, #64748b)' }}>
                  Concilia transferencias, pagos Webpay y Órdenes de Compra; calcula Neto/IVA, copia datos SII para sii.cl, emite folios PDF y notifica a la agencia.
                </p>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={handleOpenNewB2BPayment}
                  className="btn"
                  style={{
                    background: editingB2BPaymentId === 'new' ? '#64748b' : '#0E5B4C',
                    color: '#fff',
                    border: 'none',
                    padding: '8px 14px',
                    borderRadius: '10px',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    cursor: 'pointer',
                  }}
                >
                  {editingB2BPaymentId === 'new' ? <CloseIcon size={15} /> : <Plus size={15} />}
                  {editingB2BPaymentId === 'new' ? 'Cerrar Registro' : 'Registrar Pago / Factura Manual'}
                </button>

                <button
                  type="button"
                  onClick={() => exportarPagosFacturasB2BExcel(filteredB2BPayments.length ? filteredB2BPayments : b2bPayments)}
                  className="btn"
                  style={{
                    background: '#ecfdf5',
                    color: '#065f46',
                    border: '1px solid #a7f3d0',
                    padding: '8px 13px',
                    borderRadius: '10px',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    cursor: 'pointer',
                  }}
                >
                  <Download size={15} /> Exportar Libro Facturación (.xlsx)
                </button>

                <button
                  type="button"
                  onClick={handleLoadSampleB2BPayments}
                  className="btn"
                  style={{
                    background: '#fffbeb',
                    color: '#b45309',
                    border: '1px solid #fcd34d',
                    padding: '8px 13px',
                    borderRadius: '10px',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                  }}
                >
                  🧪 Cargar Ejemplos Contables
                </button>

                <button
                  type="button"
                  onClick={fetchData}
                  className="btn"
                  style={{
                    background: 'var(--card-bg, #fff)',
                    color: 'var(--text-main, #1e293b)',
                    border: '1px solid var(--border-color, #cbd5e1)',
                    padding: '8px 13px',
                    borderRadius: '10px',
                    fontWeight: 600,
                    fontSize: '0.82rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    cursor: 'pointer',
                  }}
                >
                  <RefreshCw size={14} /> Actualizar
                </button>
              </div>
            </div>

            {/* 5 TARJETAS KPI CLICABLES */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '12px' }}>
              <div
                onClick={() => setB2bPayFilter('todos')}
                style={{
                  background: 'var(--card-bg, #fff)',
                  border: b2bPayFilter === 'todos' ? '2px solid #0E5B4C' : '1px solid var(--border-color, #e2e8f0)',
                  borderRadius: '14px',
                  padding: '13px 15px',
                  cursor: 'pointer',
                }}
              >
                <span style={{ fontSize: '0.76rem', color: '#64748b', fontWeight: 600 }}>Total Registrado B2B</span>
                <div style={{ fontSize: '1.35rem', fontWeight: 900, color: '#0A3B31', margin: '4px 0 2px' }}>
                  ${sumAmount(b2bPayments).toLocaleString('es-CL')}
                </div>
                <small style={{ fontSize: '0.73rem', color: '#64748b' }}>{totalCount} operación(es)</small>
              </div>

              <div
                onClick={() => setB2bPayFilter('comprobante_enviado')}
                style={{
                  background: 'var(--card-bg, #fff)',
                  border: b2bPayFilter === 'comprobante_enviado' ? '2px solid #2563eb' : '1px solid var(--border-color, #e2e8f0)',
                  borderRadius: '14px',
                  padding: '13px 15px',
                  cursor: 'pointer',
                }}
              >
                <span style={{ fontSize: '0.76rem', color: '#1d4ed8', fontWeight: 700 }}>⏳ En Revisión</span>
                <div style={{ fontSize: '1.35rem', fontWeight: 900, color: '#2563eb', margin: '4px 0 2px' }}>
                  ${sumAmount(enRevisionList).toLocaleString('es-CL')}
                </div>
                <small style={{ fontSize: '0.73rem', color: '#64748b' }}>{enRevisionList.length} por validar</small>
              </div>

              <div
                onClick={() => setB2bPayFilter('pagado_verificado')}
                style={{
                  background: 'var(--card-bg, #fff)',
                  border: b2bPayFilter === 'pagado_verificado' ? '2px solid #16a34a' : '1px solid var(--border-color, #e2e8f0)',
                  borderRadius: '14px',
                  padding: '13px 15px',
                  cursor: 'pointer',
                }}
              >
                <span style={{ fontSize: '0.76rem', color: '#15803d', fontWeight: 700 }}>✅ Verificados</span>
                <div style={{ fontSize: '1.35rem', fontWeight: 900, color: '#16a34a', margin: '4px 0 2px' }}>
                  ${sumAmount(verificadosList).toLocaleString('es-CL')}
                </div>
                <small style={{ fontSize: '0.73rem', color: '#64748b' }}>{verificadosList.length} conciliados</small>
              </div>

              <div
                onClick={() => setB2bPayFilter('observado')}
                style={{
                  background: 'var(--card-bg, #fff)',
                  border: b2bPayFilter === 'observado' ? '2px solid #dc2626' : '1px solid var(--border-color, #e2e8f0)',
                  borderRadius: '14px',
                  padding: '13px 15px',
                  cursor: 'pointer',
                }}
              >
                <span style={{ fontSize: '0.76rem', color: '#b91c1c', fontWeight: 700 }}>⚠️ Observados</span>
                <div style={{ fontSize: '1.35rem', fontWeight: 900, color: '#dc2626', margin: '4px 0 2px' }}>
                  ${sumAmount(observadosList).toLocaleString('es-CL')}
                </div>
                <small style={{ fontSize: '0.73rem', color: '#64748b' }}>{observadosList.length} con reparos</small>
              </div>

              <div
                onClick={() => setB2bPayFilter('sin_factura')}
                style={{
                  background: 'var(--card-bg, #fff)',
                  border: b2bPayFilter === 'sin_factura' ? '2px solid #d97706' : '1px solid var(--border-color, #e2e8f0)',
                  borderRadius: '14px',
                  padding: '13px 15px',
                  cursor: 'pointer',
                }}
              >
                <span style={{ fontSize: '0.76rem', color: '#b45309', fontWeight: 700 }}>🧾 Sin Factura SII</span>
                <div style={{ fontSize: '1.35rem', fontWeight: 900, color: '#d97706', margin: '4px 0 2px' }}>
                  {sinFacturaList.length}
                </div>
                <small style={{ fontSize: '0.73rem', color: '#64748b' }}>{conFacturaList.length} con folio SII</small>
              </div>
            </div>

            {/* BARRA DE BÚSQUEDA Y FILTROS */}
            <div
              style={{
                background: 'var(--card-bg, #fff)',
                border: '1px solid var(--border-color, #e2e8f0)',
                borderRadius: '14px',
                padding: '12px 16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                <div style={{ position: 'relative', flex: '1 1 260px' }}>
                  <Search
                    size={16}
                    style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }}
                  />
                  <input
                    type="text"
                    value={b2bPaySearch}
                    onChange={(e) => setB2bPaySearch(e.target.value)}
                    placeholder="Buscar por empresa, RUT, concepto, TRF-..., folio FE-... o glosa..."
                    className="form-control"
                    style={{ paddingLeft: '36px', paddingRight: b2bPaySearch ? '34px' : '12px' }}
                  />
                  {b2bPaySearch && (
                    <button
                      type="button"
                      onClick={() => setB2bPaySearch('')}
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

                <select
                  value={b2bPayMethodFilter}
                  onChange={(e) => setB2bPayMethodFilter(e.target.value)}
                  className="form-control"
                  style={{ width: 'auto', minWidth: '210px' }}
                >
                  <option value="todos">Todos los Métodos de Pago</option>
                  <option value="transferencia">🏦 Transferencia Bancaria</option>
                  <option value="webpay">💳 Webpay Plus / Flow</option>
                  <option value="oc">📄 Orden de Compra (OC)</option>
                </select>

                <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>
                  Mostrando {filteredB2BPayments.length} de {totalCount}
                </span>
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {[
                  { id: 'todos', label: `Todos (${totalCount})` },
                  { id: 'comprobante_enviado', label: `⏳ En Revisión (${enRevisionList.length})` },
                  { id: 'pagado_verificado', label: `✅ Verificados (${verificadosList.length})` },
                  { id: 'observado', label: `⚠️ Observados (${observadosList.length})` },
                  { id: 'sin_factura', label: `🧾 Sin Factura SII (${sinFacturaList.length})` },
                  { id: 'con_factura', label: `📄 Con Factura Emitida (${conFacturaList.length})` },
                ].map((pill) => {
                  const active = b2bPayFilter === pill.id;
                  return (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setB2bPayFilter(pill.id)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '999px',
                        fontSize: '0.77rem',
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

            {/* FORMULARIO REGISTRO MANUAL */}
            {editingB2BPaymentId === 'new' && renderB2BPaymentForm(true)}

            {/* LISTADO DE COMPROBANTES Y FACTURACIÓN SII */}
            {filteredB2BPayments.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2.5rem', background: 'var(--panel-bg, #fff)', borderRadius: '14px', border: '1px solid #e2e8f0', color: '#64748b' }}>
                {b2bPayments.length === 0
                  ? 'No hay comprobantes registrados aún. Usa "+ Registrar Pago / Factura Manual" o "🧪 Cargar Ejemplos Contables".'
                  : 'Ningún comprobante coincide con los filtros o búsqueda actual.'}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {filteredB2BPayments.map((pay) => {
                  const empRec = findEmpresaRecordForBilling(pay.empresa_id, pay.empresa_nombre);
                  const billing = resolveEmpresaBillingSummary(pay, empRec);
                  const tax = computeSiiTaxBreakdown(pay.monto_total, pay.tipo_dte_sii);
                  const isEditingPay = editingB2BPaymentId === pay.id;
                  const cleanWaPhone = String(billing.telefono || empRec?.telefono || '').replace(/[^\d]/g, '');

                  return (
                    <div
                      key={pay.id}
                      style={{
                        border: isEditingPay ? '1.5px solid #0E5B4C' : '1px solid #e2e8f0',
                        borderRadius: '14px',
                        padding: '1.25rem',
                        background: '#fff',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.95rem',
                      }}
                    >
                      {/* ENCABEZADO DE TARJETA */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.7rem' }}>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                          <strong style={{ color: '#0A3B31', fontSize: '1.04rem' }}>
                            🏢 {pay.empresa_nombre}
                          </strong>
                          {(pay.rut_empresa || billing.rut_empresa) && (
                            <span style={{ fontSize: '0.76rem', background: '#f1f5f9', padding: '2px 8px', borderRadius: '6px', fontWeight: 700, color: '#334155' }}>
                              RUT: {pay.rut_empresa || billing.rut_empresa}
                            </span>
                          )}
                          <span
                            style={{
                              fontSize: '0.74rem',
                              fontWeight: 800,
                              padding: '3px 10px',
                              borderRadius: '20px',
                              background:
                                pay.estado_pago === 'pagado_verificado'
                                  ? '#dcfce7'
                                  : pay.estado_pago === 'observado'
                                    ? '#fee2e2'
                                    : '#dbeafe',
                              color:
                                pay.estado_pago === 'pagado_verificado'
                                  ? '#166534'
                                  : pay.estado_pago === 'observado'
                                    ? '#b91c1c'
                                    : '#1e40af',
                            }}
                          >
                            {pay.estado_pago === 'pagado_verificado'
                              ? '✅ Pagado y Verificado'
                              : pay.estado_pago === 'observado'
                                ? '⚠️ Observado'
                                : '⏳ Comprobante en Revisión'}
                          </span>
                          <span
                            style={{
                              fontSize: '0.74rem',
                              fontWeight: 800,
                              padding: '3px 10px',
                              borderRadius: '20px',
                              background: pay.factura_sii_numero ? '#ecfdf5' : '#fffbeb',
                              color: pay.factura_sii_numero ? '#065f46' : '#b45309',
                              border: `1px solid ${pay.factura_sii_numero ? '#a7f3d0' : '#fde68a'}`,
                            }}
                          >
                            {pay.factura_sii_numero
                              ? `🧾 Factura SII: ${pay.factura_sii_numero}`
                              : '🧾 Pendiente Factura SII'}
                          </span>
                        </div>
                        <span style={{ fontSize: '0.76rem', color: '#64748b' }}>
                          Ref: {pay.id} · {pay.created_at ? new Date(pay.created_at).toLocaleDateString('es-CL') : ''}
                        </span>
                      </div>

                      {/* CUERPO EN 2 COLUMNAS: OPERACIÓN / IMPUESTOS + FICHA TRIBUTARIA SII */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(290px, 100%), 1fr))', gap: '1rem' }}>
                        <div>
                          <p style={{ margin: '0 0 6px', fontWeight: 700, color: '#1e293b', fontSize: '0.96rem' }}>
                            {pay.concepto}
                          </p>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', marginBottom: '6px' }}>
                            <span style={{ fontSize: '1.15rem', fontWeight: 900, color: '#0E5B4C' }}>
                              ${tax.total.toLocaleString('es-CL')} CLP
                            </span>
                            <span style={{ fontSize: '0.75rem', background: '#f8fafc', border: '1px solid #e2e8f0', padding: '2px 8px', borderRadius: '6px', color: '#475569' }}>
                              Neto: ${tax.neto.toLocaleString('es-CL')} · {tax.isExenta ? 'Exenta IVA' : `IVA 19%: $${tax.iva.toLocaleString('es-CL')}`}
                            </span>
                          </div>
                          <p style={{ margin: 0, fontSize: '0.83rem', color: '#475569' }}>
                            Método: <strong>{pay.metodo_pago}</strong> · N° Op / OC:{' '}
                            <strong>{pay.numero_operacion || 'S/N'}</strong>
                          </p>
                          {pay.tipo_dte_sii && (
                            <p style={{ margin: '3px 0 0', fontSize: '0.79rem', color: '#64748b' }}>
                              DTE: {pay.tipo_dte_sii} {pay.factura_sii_fecha ? `· Emitida: ${pay.factura_sii_fecha}` : ''}
                            </p>
                          )}
                          {pay.notas_empresa && (
                            <p style={{ margin: '5px 0 0', fontSize: '0.8rem', color: '#475569', background: '#f8fafc', padding: '6px 9px', borderRadius: '7px', border: '1px solid #e2e8f0' }}>
                              <strong>Glosa Cliente:</strong> {pay.notas_empresa}
                            </p>
                          )}
                          {pay.observacion_admin && (
                            <p style={{ margin: '5px 0 0', fontSize: '0.8rem', color: pay.estado_pago === 'observado' ? '#b91c1c' : '#065f46', background: pay.estado_pago === 'observado' ? '#fef2f2' : '#f0fdf4', padding: '6px 9px', borderRadius: '7px', border: `1px solid ${pay.estado_pago === 'observado' ? '#fecaca' : '#bbf7d0'}` }}>
                              <strong>Nota Finanzas:</strong> {pay.observacion_admin}
                            </p>
                          )}
                        </div>

                        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 12px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '8px' }}>
                          <div style={{ fontSize: '0.78rem', color: '#334155', display: 'grid', gap: '3px' }}>
                            <div style={{ fontWeight: 800, color: '#0A3B31', marginBottom: '2px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span>🧾 Ficha Tributaria SII Receptor</span>
                            </div>
                            <div><strong>Razón Social:</strong> {billing.razon_social}</div>
                            <div><strong>RUT:</strong> {billing.rut_empresa} · <strong>Giro:</strong> {billing.giro_comercial}</div>
                            <div><strong>Dirección:</strong> {billing.direccion_tributaria}</div>
                            <div><strong>Email DTE:</strong> {billing.email_facturacion}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyCompanySiiBillingBlock(pay, empRec)}
                            style={{
                              alignSelf: 'flex-start',
                              padding: '5px 10px',
                              borderRadius: '7px',
                              border: '1px solid #cbd5e1',
                              background: '#ffffff',
                              color: '#0A3B31',
                              fontWeight: 700,
                              fontSize: '0.75rem',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                            }}
                          >
                            <Copy size={13} /> Copiar Datos SII para Facturar
                          </button>
                        </div>
                      </div>

                      {/* BARRA DE ACCIONES CONTABLES Y DE COMUNICACIÓN */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', paddingTop: '8px', borderTop: '1px solid #f1f5f9' }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px', alignItems: 'center' }}>
                          {pay.comprobante_url && (
                            <button
                              type="button"
                              onClick={() => setPreviewB2BReceiptModal({ pay, viewMode: 'comprobante' })}
                              style={{
                                padding: '6px 11px',
                                borderRadius: '8px',
                                background: '#f8fafc',
                                border: '1px solid #cbd5e1',
                                color: '#0A3B31',
                                fontWeight: 700,
                                fontSize: '0.79rem',
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px',
                              }}
                            >
                              <Eye size={14} /> Ver Comprobante
                            </button>
                          )}

                          {pay.factura_sii_url && (
                            <button
                              type="button"
                              onClick={() => window.open(pay.factura_sii_url, '_blank', 'noopener,noreferrer')}
                              style={{
                                padding: '6px 11px',
                                borderRadius: '8px',
                                background: '#ecfdf5',
                                border: '1px solid #a7f3d0',
                                color: '#065f46',
                                fontWeight: 700,
                                fontSize: '0.79rem',
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px',
                              }}
                            >
                              <FileText size={14} /> Ver Factura SII PDF
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleStartEditB2BPayment(pay, 'pagado_verificado')}
                            style={{
                              padding: '6px 12px',
                              borderRadius: '8px',
                              background: '#16a34a',
                              color: '#fff',
                              border: 'none',
                              fontWeight: 800,
                              fontSize: '0.79rem',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                            }}
                          >
                            <Check size={14} /> Validar / Emitir Factura SII
                          </button>

                          <button
                            type="button"
                            onClick={() => handleStartEditB2BPayment(pay, 'observado')}
                            style={{
                              padding: '6px 11px',
                              borderRadius: '8px',
                              background: '#fef2f2',
                              color: '#dc2626',
                              border: '1px solid #fecaca',
                              fontWeight: 700,
                              fontSize: '0.79rem',
                              cursor: 'pointer',
                            }}
                          >
                            ⚠️ Observar
                          </button>

                          <button
                            type="button"
                            onClick={() => handlePrintB2BPaymentVoucher(pay, empRec)}
                            style={{
                              padding: '6px 11px',
                              borderRadius: '8px',
                              background: '#eff6ff',
                              color: '#1d4ed8',
                              border: '1px solid #bfdbfe',
                              fontWeight: 700,
                              fontSize: '0.79rem',
                              cursor: 'pointer',
                            }}
                          >
                            🧾 Imprimir Voucher / PDF
                          </button>

                          <button
                            type="button"
                            disabled={loading}
                            onClick={() => handleNotifyB2BPaymentReceipt(pay)}
                            style={{
                              padding: '6px 11px',
                              borderRadius: '8px',
                              background: '#fffbeb',
                              color: '#b45309',
                              border: '1px solid #fcd34d',
                              fontWeight: 700,
                              fontSize: '0.79rem',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                            }}
                            title="Enviar correo y mensaje por Chat B2B sobre este comprobante"
                          >
                            <Mail size={14} /> {pay.estado_pago === 'observado' ? 'Insistir (Correo + Chat)' : 'Notificar (Correo + Chat)'}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              openFinanzasSupportChat({
                                actorTipo: 'empresa',
                                actorId: empRec?.id || pay.empresa_id,
                                actorNombre: pay.empresa_nombre || empRec?.nombre_empresa || 'Empresa B2B',
                                filter: 'soporte_empresa',
                              })
                            }
                            style={{
                              padding: '6px 11px',
                              borderRadius: '8px',
                              background: '#ecfdf5',
                              color: '#065f46',
                              border: '1px solid #86efac',
                              fontWeight: 700,
                              fontSize: '0.79rem',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                            }}
                          >
                            <MessageCircle size={14} /> Chat Agencia
                          </button>

                          {cleanWaPhone && (
                            <a
                              href={`https://wa.me/${cleanWaPhone}?text=${encodeURIComponent(
                                `Hola ${pay.empresa_nombre}, te contactamos desde Finanzas de Guía a la Carta por el comprobante "${pay.concepto}" ($${tax.total.toLocaleString('es-CL')} CLP).`
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                padding: '6px 11px',
                                borderRadius: '8px',
                                background: '#f0fdf4',
                                color: '#15803d',
                                border: '1px solid #86efac',
                                fontWeight: 700,
                                fontSize: '0.79rem',
                                textDecoration: 'none',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                              }}
                            >
                              <Phone size={13} /> WhatsApp
                            </a>
                          )}
                        </div>

                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <label
                            style={{
                              fontSize: '0.75rem',
                              color: '#0E5B4C',
                              fontWeight: 700,
                              cursor: 'pointer',
                              textDecoration: 'underline',
                            }}
                          >
                            📎 Subir PDF Factura SII
                            <input
                              type="file"
                              accept=".pdf,image/*"
                              hidden
                              onChange={async (e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                const url = await uploadOperationsDocument(f, 'facturas_sii');
                                await updateB2BPaymentStatusAdmin(pay.id, {
                                  estado_pago: 'pagado_verificado',
                                  factura_sii_url: url,
                                });
                                addToast('Factura SII adjuntada al cliente B2B.', 'success');
                                fetchData();
                              }}
                            />
                          </label>

                          <button
                            type="button"
                            onClick={() => handleDeleteB2BPaymentAdmin(pay)}
                            className="btn-action delete"
                            title="Eliminar comprobante"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>

                      {/* PANEL DESPLEGABLE DE GESTIÓN CONTABLE Y FACTURACIÓN SII */}
                      {isEditingPay && renderB2BPaymentForm(false)}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })()}

      {/* 2. BOLETAS DE HONORARIOS SII DE GUÍAS Y SOLICITUDES DE CANCELACIÓN (<48H) */}
      {finanzasSubTab === 'liquidacion_guias' && (
      <>
      <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--border)', borderRadius: '16px', padding: '1.5rem' }}>
        <h3 style={{ marginTop: 0, color: 'var(--primary)' }}>
          📄 Boletas de Honorarios SII de Guías y Cierres Operativos
        </h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {serviceOrdersList.map((ord) => {
            const guideRec = findGuideForOrder(ord);
            const bankInfo = guideRec ? getBankingSummary(guideRec) : null;
            return (
            <div
              key={ord.disponibilidad_id}
              style={{
                border: '1px solid #e2e8f0',
                borderRadius: '12px',
                padding: '1rem 1.2rem',
                background: '#fff',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '1rem',
              }}
            >
              <div style={{ flex: '1 1 380px' }}>
                <strong>
                  {ord.nombre_servicio || 'Operación B2B'} ({ord.fecha})
                </strong>
                <div style={{ fontSize: '0.84rem', color: '#475569', marginTop: '3px' }}>
                  Guía: <strong>{ord.guia_nombre || 'Guía Asignado'}</strong> · Agencia:{' '}
                  <strong>{ord.empresa_nombre || 'Empresa B2B'}</strong> · Tarifa: $
                  {Number(ord.tarifa_servicio || 78000).toLocaleString('es-CL')}
                </div>
                {ord.reporte_cierre_guia && (
                  <div style={{ fontSize: '0.8rem', color: '#166534', marginTop: '4px' }}>
                    📝 Reporte Guía: &ldquo;{ord.reporte_cierre_guia}&rdquo;
                  </div>
                )}
                {ord.solicitud_cancelacion?.estado === 'pendiente_admin' && (
                  <div
                    style={{
                      marginTop: '6px',
                      padding: '6px 10px',
                      background: '#fffbeb',
                      border: '1px solid #fde68a',
                      borderRadius: '8px',
                      fontSize: '0.8rem',
                      color: '#92400e',
                    }}
                  >
                    ⚠️ <strong>Solicitud de Cancelación (&lt;48h):</strong>{' '}
                    {ord.solicitud_cancelacion.motivo}
                    <button
                      type="button"
                      onClick={async () => {
                        await resolveCancellationRequestAdmin(
                          ord.disponibilidad_id,
                          'aprobada'
                        );
                        addToast('Cancelación aprobada y bloque liberado.', 'success');
                        fetchData();
                      }}
                      style={{
                        marginLeft: '10px',
                        padding: '3px 8px',
                        background: '#16a34a',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                      }}
                    >
                      Aprobar Baja
                    </button>
                  </div>
                )}

                {bankInfo ? (
                  <div className="admin-payout-bank-box">
                    <div className="admin-payout-bank-info">
                      <span><strong>RUT:</strong> {bankInfo.rut || 'N/D'}</span>
                      <span><strong>Banco:</strong> {bankInfo.banco || 'N/D'}</span>
                      <span><strong>Cuenta:</strong> {bankInfo.tipoCuenta || 'N/D'} · {bankInfo.numeroCuenta || 'N/D'}</span>
                      <span><strong>Titular:</strong> {bankInfo.titularNombre || 'N/D'}</span>
                      <span><strong>Email:</strong> {bankInfo.emailPagos || 'N/D'}</span>
                    </div>
                    <button
                      type="button"
                      className="admin-copy-bank-btn"
                      onClick={() => handleCopyTransferData(bankInfo, ord.guia_nombre)}
                    >
                      📋 Copiar Datos Transferencia
                    </button>
                  </div>
                ) : (
                  <div className="admin-muted-xs" style={{ marginTop: '6px' }}>
                    ⚠️ Guía sin ficha bancaria vinculada en Talento.
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                {ord.boleta_sii_url && (
                  <a
                    href={ord.boleta_sii_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      padding: '6px 10px',
                      borderRadius: '8px',
                      background: '#f8fafc',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      color: '#0A3B31',
                      textDecoration: 'none',
                    }}
                  >
                    📄 Ver Boleta SII {ord.numero_boleta_sii ? `#${ord.numero_boleta_sii}` : ''}
                  </a>
                )}

                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleInsistGuideBoletaOrBank(ord, guideRec, bankInfo)}
                  style={{
                    padding: '6px 11px',
                    borderRadius: '8px',
                    background: '#fffbeb',
                    color: '#b45309',
                    border: '1px solid #fcd34d',
                    fontWeight: 700,
                    fontSize: '0.78rem',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                  }}
                  title="Insistir por Correo y Chat al guía para subir Boleta SII o completar ficha bancaria"
                >
                  <Bell size={14} /> Insistir Boleta / Datos (Correo + Chat)
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const isEst = Boolean(guideRec?._isStudent || String(ord.guia_codigo || '').startsWith('EST:'));
                    openFinanzasSupportChat({
                      actorTipo: isEst ? 'estudiante' : 'guia',
                      actorId: guideRec?.id || ord.guia_id || ord.disponibilidad_id,
                      actorNombre: ord.guia_nombre || `${guideRec?.nombres || ''} ${guideRec?.apellidos || ''}`.trim() || 'Guía',
                      filter: 'soporte_guia',
                    });
                  }}
                  style={{
                    padding: '6px 11px',
                    borderRadius: '8px',
                    background: '#ecfdf5',
                    color: '#065f46',
                    border: '1px solid #86efac',
                    fontWeight: 700,
                    fontSize: '0.78rem',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                  }}
                  title="Abrir Chat con el Guía"
                >
                  <MessageCircle size={14} /> Chat Guía
                </button>

                {ord.estado_pago_guia === 'pagado' ? (
                  <span
                    style={{
                      background: '#dcfce7',
                      color: '#166534',
                      padding: '5px 12px',
                      borderRadius: '20px',
                      fontSize: '0.78rem',
                      fontWeight: 800,
                    }}
                  >
                    ✅ Honorario Guía Pagado
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={async () => {
                      await markGuideBoletaPaid(ord.disponibilidad_id);
                      addToast('Boleta de honorarios del guía marcada como pagada.', 'success');
                      fetchData();
                    }}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '8px',
                      background: '#0E5B4C',
                      color: '#fff',
                      border: 'none',
                      fontWeight: 800,
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                    }}
                  >
                    💸 Marcar Honorario Pagado
                  </button>
                )}
              </div>
            </div>
            );
          })}
        </div>
      </div>

      {/* 3. EVALUACIONES INTERNAS DE GUÍAS HACIA EMPRESAS (CONFIDENCIAL ADMIN) */}
      <div style={{ background: 'var(--panel-bg)', border: '1px solid var(--border)', borderRadius: '16px', padding: '1.5rem' }}>
        <h3 style={{ marginTop: 0, color: 'var(--primary)' }}>
          🔒 Evaluaciones Internas de Guías hacia Agencias B2B ({guideReviewsToCompanies.length})
        </h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {guideReviewsToCompanies.map((rev) => (
            <div
              key={rev.id}
              style={{
                background: '#fff',
                border: '1px solid #e2e8f0',
                borderRadius: '10px',
                padding: '1rem',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <strong>
                  🏢 {rev.empresa_nombre} — Evaluada por {rev.guia_nombre}
                </strong>
                <strong style={{ color: '#eab308' }}>★ {rev.promedio} / 5.0</strong>
              </div>
              <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: '#475569' }}>
                Servicio: {rev.nombre_servicio} ({rev.fecha_servicio}) · Logística:{' '}
                {rev.nota_logistica}/5 · Trato: {rev.nota_trato}/5 · Briefing:{' '}
                {rev.nota_informacion}/5
              </p>
              {rev.comentario_privado && (
                <p style={{ margin: '6px 0 0', fontSize: '0.85rem', fontStyle: 'italic', color: '#0f172a' }}>
                  &ldquo;{rev.comentario_privado}&rdquo;
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
      </>
      )}

      {/* 4. CONFIGURACIÓN DE PASARELA WEBPAY Y DATOS BANCARIOS DE TRANSFERENCIA B2B */}
      {finanzasSubTab === 'cuenta_plataforma' && (() => {
        const isTransferEnabled = platformPayConfig.habilitar_transferencia !== false;
        const isWebpayEnabled = platformPayConfig.habilitar_webpay !== false;
        const isOcEnabled = platformPayConfig.habilitar_orden_compra !== false;
        const currentMode = platformPayConfig.webpay_mode || 'sandbox';
        const currentEnv = platformPayConfig.webpay_env || 'integration';

        const modeLabels = {
          sandbox: 'Simulador Webpay Plus (Sandbox)',
          portal_link: 'Portal Webpay.cl / Flow (Link)',
          transbank_api: 'API REST Transbank Webpay Plus',
        };

        const handleCopyAdminBankData = () => {
          const lines = [
            `Razón Social: ${platformPayConfig.razon_social || ''}`,
            `RUT: ${platformPayConfig.rut_empresa || ''}`,
            `Banco: ${platformPayConfig.banco || ''}`,
            `Tipo de Cuenta: ${platformPayConfig.tipo_cuenta || ''}`,
            `N° de Cuenta: ${platformPayConfig.numero_cuenta || ''}`,
            `Email Finanzas: ${platformPayConfig.email_finanzas || ''}`,
          ];
          if (platformPayConfig.telefono_finanzas) {
            lines.push(`Teléfono / WhatsApp Finanzas: ${platformPayConfig.telefono_finanzas}`);
          }
          if (platformPayConfig.glosa_transferencia) {
            lines.push(`Glosa Sugerida: ${platformPayConfig.glosa_transferencia}`);
          }
          if (
            platformPayConfig.cuenta_secundaria_activa &&
            platformPayConfig.banco_secundario &&
            platformPayConfig.numero_cuenta_secundaria
          ) {
            lines.push(
              '',
              `Cuenta Secundaria (${platformPayConfig.banco_secundario}):`,
              `Tipo: ${platformPayConfig.tipo_cuenta_secundaria || 'Cuenta Corriente Corporativa'}`,
              `N° de Cuenta: ${platformPayConfig.numero_cuenta_secundaria}`
            );
          }
          navigator.clipboard?.writeText(lines.join('\n'));
          setCopiedAdminBankData(true);
          setTimeout(() => setCopiedAdminBankData(false), 3000);
          addToast('📋 Datos de transferencia copiados al portapapeles.', 'info');
        };

        const handleLoadIntegrationCreds = () => {
          const nextCfg = {
            ...platformPayConfig,
            webpay_env: 'integration',
            webpay_commerce_code: DEFAULT_PLATFORM_PAYMENT_CONFIG.webpay_commerce_code,
            webpay_api_key: DEFAULT_PLATFORM_PAYMENT_CONFIG.webpay_api_key,
            webpay_return_url: '/api/payments/webpay-return',
          };
          setPlatformPayConfig(nextCfg);
          addToast('🧪 Credenciales oficiales de Integración Transbank cargadas (recuerda Guardar).', 'info');
        };

        const handleSavePayConfig = () => {
          if (isTransferEnabled && (!String(platformPayConfig.razon_social || '').trim() || !String(platformPayConfig.numero_cuenta || '').trim())) {
            addToast('Completa al menos Razón Social y N° de Cuenta para Transferencia Bancaria.', 'warning');
            return;
          }
          if (isWebpayEnabled && currentMode === 'portal_link' && !String(platformPayConfig.link_pago_online || '').trim()) {
            addToast('Ingresa el Link de Pago Online oficial para usar el modo Portal Webpay.cl / Flow.', 'warning');
            return;
          }
          if (
            isWebpayEnabled &&
            currentMode === 'transbank_api' &&
            (!String(platformPayConfig.webpay_commerce_code || '').trim() || !String(platformPayConfig.webpay_api_key || '').trim())
          ) {
            addToast('Ingresa Código de Comercio y Tbk-Api-Key-Secret para el modo API REST Transbank.', 'warning');
            return;
          }
          const saved = savePlatformPaymentConfig(platformPayConfig);
          setPlatformPayConfig(saved);
          addToast('✅ Pasarela Webpay y Datos de Transferencia guardados y aplicados al Portal B2B.', 'success');
        };

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <datalist id="bancos-chile-list">
              <option value="Banco de Chile / Edwards" />
              <option value="Banco Santander" />
              <option value="BCI (Banco de Crédito e Inversiones)" />
              <option value="BancoEstado" />
              <option value="Scotiabank" />
              <option value="Itaú" />
              <option value="Banco BICE" />
              <option value="Banco Security" />
              <option value="Banco Falabella" />
              <option value="Banco Consorcio" />
              <option value="Mercado Pago / Tenpo" />
            </datalist>

            {/* CABECERA CON ACCIONES RÁPIDAS */}
            <div className="admin-header-panel-box" style={{ flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <h3 style={{ margin: '0 0 0.25rem 0', fontSize: '1.18rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <CreditCard size={20} color="#0E5B4C" /> Pasarela Webpay Plus & Datos de Transferencia B2B
                </h3>
                <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted, #64748b)' }}>
                  Configura los medios de recaudación visibles en el Portal de Empresas B2B, cuentas de transferencia bancaria y credenciales Transbank Webpay.
                </p>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={handleCopyAdminBankData}
                  className="btn"
                  style={{
                    background: '#f8fafc',
                    color: '#0A3B31',
                    border: '1px solid #cbd5e1',
                    padding: '8px 13px',
                    borderRadius: '10px',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    cursor: 'pointer',
                  }}
                >
                  {copiedAdminBankData ? <Check size={15} /> : <Copy size={15} />}
                  {copiedAdminBankData ? '¡Datos Copiados!' : 'Copiar Datos Bancarios'}
                </button>

                <button
                  type="button"
                  onClick={handleLoadIntegrationCreds}
                  className="btn"
                  style={{
                    background: '#fffbeb',
                    color: '#b45309',
                    border: '1px solid #fcd34d',
                    padding: '8px 13px',
                    borderRadius: '10px',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    cursor: 'pointer',
                  }}
                >
                  <Key size={15} /> Cargar Credenciales Transbank Integración
                </button>

                <button
                  type="button"
                  onClick={handleSavePayConfig}
                  className="btn"
                  style={{
                    background: '#0E5B4C',
                    color: '#ffffff',
                    border: 'none',
                    padding: '9px 16px',
                    borderRadius: '10px',
                    fontWeight: 800,
                    fontSize: '0.84rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    cursor: 'pointer',
                  }}
                >
                  <Save size={15} /> Guardar Configuración de Pagos B2B
                </button>
              </div>
            </div>

            {/* 3 TARJETAS KPI DE ESTADO */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))', gap: '12px' }}>
              <div style={{ background: 'var(--card-bg, #fff)', border: `1px solid ${isTransferEnabled ? '#86efac' : '#fecaca'}`, borderRadius: '14px', padding: '14px 16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b' }}>Transferencia Bancaria</span>
                  <span style={{ fontSize: '0.7rem', fontWeight: 800, padding: '2px 8px', borderRadius: '999px', background: isTransferEnabled ? '#dcfce7' : '#fee2e2', color: isTransferEnabled ? '#166534' : '#991b1b' }}>
                    {isTransferEnabled ? '🟢 Activa' : '🔴 Deshabilitada'}
                  </span>
                </div>
                <div style={{ fontSize: '1rem', fontWeight: 800, color: '#0A3B31' }}>
                  {platformPayConfig.banco || 'Sin banco'}
                </div>
                <small style={{ fontSize: '0.75rem', color: '#64748b' }}>
                  Cta: {platformPayConfig.numero_cuenta || '—'}
                  {platformPayConfig.cuenta_secundaria_activa ? ' · +2ª cuenta activa' : ''}
                </small>
              </div>

              <div style={{ background: 'var(--card-bg, #fff)', border: `1px solid ${isWebpayEnabled ? '#93c5fd' : '#fecaca'}`, borderRadius: '14px', padding: '14px 16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b' }}>Pasarela Webpay Plus</span>
                  <span style={{ fontSize: '0.7rem', fontWeight: 800, padding: '2px 8px', borderRadius: '999px', background: isWebpayEnabled ? '#dbeafe' : '#fee2e2', color: isWebpayEnabled ? '#1e40af' : '#991b1b' }}>
                    {isWebpayEnabled ? '🟢 Activa' : '⏸️ Pausada'}
                  </span>
                </div>
                <div style={{ fontSize: '0.96rem', fontWeight: 800, color: '#0A3B31' }}>
                  {modeLabels[currentMode] || currentMode}
                </div>
                <small style={{ fontSize: '0.75rem', color: '#64748b' }}>
                  Ambiente: {currentEnv === 'production' ? 'Producción' : 'Integración'} · Cód: {platformPayConfig.webpay_commerce_code || '597055555532'}
                </small>
              </div>

              <div style={{ background: 'var(--card-bg, #fff)', border: '1px solid var(--border-color, #e2e8f0)', borderRadius: '14px', padding: '14px 16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b' }}>Orden de Compra & Finanzas</span>
                  <span style={{ fontSize: '0.7rem', fontWeight: 800, padding: '2px 8px', borderRadius: '999px', background: isOcEnabled ? '#ecfdf5' : '#f1f5f9', color: isOcEnabled ? '#065f46' : '#64748b' }}>
                    {isOcEnabled ? '🟢 Habilitada' : 'Inactiva'}
                  </span>
                </div>
                <div style={{ fontSize: '0.96rem', fontWeight: 800, color: '#0A3B31', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {platformPayConfig.email_finanzas || 'Sin correo'}
                </div>
                <small style={{ fontSize: '0.75rem', color: '#64748b' }}>
                  Receptor de comprobantes y Facturas SII
                </small>
              </div>
            </div>

            {/* GRID PRINCIPAL: TRANSFERENCIA + PASARELA WEBPAY */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(320px, 100%), 1fr))', gap: '1.25rem' }}>
              {/* PANEL 1: DATOS DE TRANSFERENCIA BANCARIA */}
              <div style={{ background: 'var(--panel-bg, #fff)', border: '1px solid var(--border-color, #e2e8f0)', borderRadius: '16px', padding: '1.35rem', display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', paddingBottom: '10px', borderBottom: '1px solid #e2e8f0' }}>
                  <div>
                    <h4 style={{ margin: 0, color: '#0A3B31', fontSize: '1.04rem', fontWeight: 800 }}>
                      🏦 Datos de Transferencia Bancaria
                    </h4>
                    <span style={{ fontSize: '0.77rem', color: '#64748b' }}>Cuenta receptora mostrada en Portal B2B y Facturación</span>
                  </div>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer', background: isTransferEnabled ? '#ecfdf5' : '#f1f5f9', padding: '5px 10px', borderRadius: '999px', color: isTransferEnabled ? '#065f46' : '#64748b' }}>
                    <input
                      type="checkbox"
                      checked={isTransferEnabled}
                      onChange={(e) => setPlatformPayConfig({ ...platformPayConfig, habilitar_transferencia: e.target.checked })}
                      style={{ accentColor: '#0E5B4C' }}
                    />
                    Habilitada
                  </label>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '0.8rem' }}>
                  <div>
                    <label style={{ fontSize: '0.76rem', fontWeight: 700, display: 'block', marginBottom: '4px' }}>Razón Social *</label>
                    <input
                      type="text"
                      value={platformPayConfig.razon_social || ''}
                      onChange={(e) => setPlatformPayConfig({ ...platformPayConfig, razon_social: e.target.value })}
                      className="form-control"
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.76rem', fontWeight: 700, display: 'block', marginBottom: '4px' }}>RUT Empresa *</label>
                    <input
                      type="text"
                      value={platformPayConfig.rut_empresa || ''}
                      onChange={(e) => setPlatformPayConfig({ ...platformPayConfig, rut_empresa: formatRut(e.target.value) })}
                      placeholder="77.845.920-5"
                      className="form-control"
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.76rem', fontWeight: 700, display: 'block', marginBottom: '4px' }}>Banco Principal *</label>
                    <input
                      type="text"
                      list="bancos-chile-list"
                      value={platformPayConfig.banco || ''}
                      onChange={(e) => setPlatformPayConfig({ ...platformPayConfig, banco: e.target.value })}
                      className="form-control"
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.76rem', fontWeight: 700, display: 'block', marginBottom: '4px' }}>Tipo de Cuenta</label>
                    <select
                      value={platformPayConfig.tipo_cuenta || 'Cuenta Corriente Corporativa'}
                      onChange={(e) => setPlatformPayConfig({ ...platformPayConfig, tipo_cuenta: e.target.value })}
                      className="form-control"
                    >
                      <option value="Cuenta Corriente Corporativa">Cuenta Corriente Corporativa</option>
                      <option value="Cuenta Vista / Chequera Electrónica">Cuenta Vista / Chequera Electrónica</option>
                      <option value="Cuenta de Ahorro">Cuenta de Ahorro</option>
                      <option value="Cuenta Digital / Prepago">Cuenta Digital / Prepago</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: '0.76rem', fontWeight: 700, display: 'block', marginBottom: '4px' }}>N° de Cuenta *</label>
                    <input
                      type="text"
                      value={platformPayConfig.numero_cuenta || ''}
                      onChange={(e) => setPlatformPayConfig({ ...platformPayConfig, numero_cuenta: e.target.value })}
                      className="form-control"
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.76rem', fontWeight: 700, display: 'block', marginBottom: '4px' }}>Correo Finanzas *</label>
                    <input
                      type="email"
                      value={platformPayConfig.email_finanzas || ''}
                      onChange={(e) => setPlatformPayConfig({ ...platformPayConfig, email_finanzas: e.target.value })}
                      className="form-control"
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.76rem', fontWeight: 700, display: 'block', marginBottom: '4px' }}>Teléfono / WhatsApp Finanzas</label>
                    <input
                      type="text"
                      value={platformPayConfig.telefono_finanzas || ''}
                      onChange={(e) => setPlatformPayConfig({ ...platformPayConfig, telefono_finanzas: e.target.value })}
                      placeholder="+56 9 8765 4321"
                      className="form-control"
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.76rem', fontWeight: 700, display: 'block', marginBottom: '4px' }}>Glosa / Asunto Sugerido</label>
                    <input
                      type="text"
                      value={platformPayConfig.glosa_transferencia || ''}
                      onChange={(e) => setPlatformPayConfig({ ...platformPayConfig, glosa_transferencia: e.target.value })}
                      placeholder="Pago Reserva + Nombre Agencia"
                      className="form-control"
                    />
                  </div>
                </div>

                {/* CUENTA BANCARIA SECUNDARIA OPCIONAL */}
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '12px 14px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem', fontWeight: 700, color: '#0A3B31', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={Boolean(platformPayConfig.cuenta_secundaria_activa)}
                      onChange={(e) => setPlatformPayConfig({ ...platformPayConfig, cuenta_secundaria_activa: e.target.checked })}
                      style={{ accentColor: '#0E5B4C' }}
                    />
                    Habilitar Cuenta Bancaria Secundaria / Respaldo (visible para empresas B2B)
                  </label>

                  {platformPayConfig.cuenta_secundaria_activa && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.7rem', marginTop: '10px' }}>
                      <div>
                        <label style={{ fontSize: '0.73rem', fontWeight: 700, display: 'block', marginBottom: '3px' }}>Banco Secundario</label>
                        <input
                          type="text"
                          list="bancos-chile-list"
                          value={platformPayConfig.banco_secundario || ''}
                          onChange={(e) => setPlatformPayConfig({ ...platformPayConfig, banco_secundario: e.target.value })}
                          placeholder="Ej: Banco Santander"
                          className="form-control"
                        />
                      </div>
                      <div>
                        <label style={{ fontSize: '0.73rem', fontWeight: 700, display: 'block', marginBottom: '3px' }}>Tipo de Cuenta</label>
                        <select
                          value={platformPayConfig.tipo_cuenta_secundaria || 'Cuenta Corriente Corporativa'}
                          onChange={(e) => setPlatformPayConfig({ ...platformPayConfig, tipo_cuenta_secundaria: e.target.value })}
                          className="form-control"
                        >
                          <option value="Cuenta Corriente Corporativa">Cuenta Corriente Corporativa</option>
                          <option value="Cuenta Vista / Chequera Electrónica">Cuenta Vista / Chequera Electrónica</option>
                          <option value="Cuenta de Ahorro">Cuenta de Ahorro</option>
                        </select>
                      </div>
                      <div>
                        <label style={{ fontSize: '0.73rem', fontWeight: 700, display: 'block', marginBottom: '3px' }}>N° Cuenta Secundaria</label>
                        <input
                          type="text"
                          value={platformPayConfig.numero_cuenta_secundaria || ''}
                          onChange={(e) => setPlatformPayConfig({ ...platformPayConfig, numero_cuenta_secundaria: e.target.value })}
                          placeholder="Ej: 0-001-234567-8"
                          className="form-control"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* PANEL 2: PASARELA DE PAGO WEBPAY PLUS & LINKS */}
              <div style={{ background: 'var(--panel-bg, #fff)', border: '1px solid var(--border-color, #e2e8f0)', borderRadius: '16px', padding: '1.35rem', display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', paddingBottom: '10px', borderBottom: '1px solid #e2e8f0' }}>
                  <div>
                    <h4 style={{ margin: 0, color: '#0A3B31', fontSize: '1.04rem', fontWeight: 800 }}>
                      💳 Pasarela Webpay Plus (Transbank) & Pago Online
                    </h4>
                    <span style={{ fontSize: '0.77rem', color: '#64748b' }}>Controla cómo opera Webpay en toda la plataforma</span>
                  </div>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.76rem', fontWeight: 700, cursor: 'pointer', background: isWebpayEnabled ? '#dbeafe' : '#f1f5f9', padding: '5px 9px', borderRadius: '999px', color: isWebpayEnabled ? '#1e40af' : '#64748b' }}>
                      <input
                        type="checkbox"
                        checked={isWebpayEnabled}
                        onChange={(e) => setPlatformPayConfig({ ...platformPayConfig, habilitar_webpay: e.target.checked })}
                        style={{ accentColor: '#1d4ed8' }}
                      />
                      Webpay Activo
                    </label>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.76rem', fontWeight: 700, cursor: 'pointer', background: isOcEnabled ? '#ecfdf5' : '#f1f5f9', padding: '5px 9px', borderRadius: '999px', color: isOcEnabled ? '#065f46' : '#64748b' }}>
                      <input
                        type="checkbox"
                        checked={isOcEnabled}
                        onChange={(e) => setPlatformPayConfig({ ...platformPayConfig, habilitar_orden_compra: e.target.checked })}
                        style={{ accentColor: '#0E5B4C' }}
                      />
                      Aceptar OC
                    </label>
                  </div>
                </div>

                {/* SELECTOR VISUAL DE 3 MODOS WEBPAY */}
                <div>
                  <label style={{ fontSize: '0.76rem', fontWeight: 700, display: 'block', marginBottom: '6px' }}>
                    Modo de Operación de la Pasarela Webpay:
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: '8px' }}>
                    {[
                      { id: 'sandbox', title: '🧪 Simulador Sandbox', desc: 'Pruebas sin cobro real' },
                      { id: 'portal_link', title: '🔗 Portal Webpay.cl', desc: 'Link comercio + Cód. Auth' },
                      { id: 'transbank_api', title: '⚡ API Transbank', desc: 'REST Webpay Plus v1.2' },
                    ].map((m) => {
                      const selected = currentMode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setPlatformPayConfig({ ...platformPayConfig, webpay_mode: m.id })}
                          style={{
                            textAlign: 'left',
                            padding: '9px 10px',
                            borderRadius: '10px',
                            border: selected ? '2px solid #0E5B4C' : '1px solid #cbd5e1',
                            background: selected ? '#ecfdf5' : '#f8fafc',
                            cursor: 'pointer',
                          }}
                        >
                          <div style={{ fontSize: '0.79rem', fontWeight: 800, color: selected ? '#0A3B31' : '#334155' }}>{m.title}</div>
                          <div style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '2px' }}>{m.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* CREDENCIALES TRANSBANK */}
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '12px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem' }}>
                  <div>
                    <label style={{ fontSize: '0.74rem', fontWeight: 700, display: 'block', marginBottom: '3px' }}>Ambiente Transbank</label>
                    <select
                      value={currentEnv}
                      onChange={(e) => setPlatformPayConfig({ ...platformPayConfig, webpay_env: e.target.value })}
                      className="form-control"
                    >
                      <option value="integration">Integración / Pruebas</option>
                      <option value="production">Producción Real</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: '0.74rem', fontWeight: 700, display: 'block', marginBottom: '3px' }}>Código de Comercio (Tbk-Api-Key-Id)</label>
                    <input
                      type="text"
                      value={platformPayConfig.webpay_commerce_code || ''}
                      onChange={(e) => setPlatformPayConfig({ ...platformPayConfig, webpay_commerce_code: e.target.value })}
                      placeholder="597055555532"
                      className="form-control"
                    />
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label style={{ fontSize: '0.74rem', fontWeight: 700, display: 'block', marginBottom: '3px' }}>
                      Llave Secreta (Tbk-Api-Key-Secret)
                    </label>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <input
                        type={showWebpayApiKey ? 'text' : 'password'}
                        value={platformPayConfig.webpay_api_key || ''}
                        onChange={(e) => setPlatformPayConfig({ ...platformPayConfig, webpay_api_key: e.target.value })}
                        placeholder="Llave secreta entregada por Transbank"
                        className="form-control"
                        style={{ flex: 1 }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowWebpayApiKey(!showWebpayApiKey)}
                        title={showWebpayApiKey ? 'Ocultar Api Key' : 'Mostrar Api Key'}
                        style={{
                          padding: '0 12px',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          background: '#fff',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                        }}
                      >
                        <Eye size={14} /> {showWebpayApiKey ? 'Ocultar' : 'Ver'}
                      </button>
                    </div>
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label style={{ fontSize: '0.74rem', fontWeight: 700, display: 'block', marginBottom: '3px' }}>URL de Retorno Transbank</label>
                    <input
                      type="text"
                      value={platformPayConfig.webpay_return_url || '/api/payments/webpay-return'}
                      onChange={(e) => setPlatformPayConfig({ ...platformPayConfig, webpay_return_url: e.target.value })}
                      placeholder="/api/payments/webpay-return"
                      className="form-control"
                    />
                    <small style={{ fontSize: '0.7rem', color: '#64748b', display: 'block', marginTop: '3px' }}>
                      Nota: en Producción Vercel, asegúrate de mantener sincronizadas también las variables de entorno <code>TRANSBANK_ENV</code>, <code>TRANSBANK_COMMERCE_CODE</code> y <code>TRANSBANK_API_KEY</code> para el callback de retorno.
                    </small>
                  </div>
                </div>

                {/* LINKS DE PAGO ONLINE */}
                <div style={{ display: 'grid', gap: '0.7rem' }}>
                  <div>
                    <label style={{ fontSize: '0.76rem', fontWeight: 700, display: 'block', marginBottom: '3px' }}>
                      Link de Pago Online Principal (Portal Webpay.cl)
                    </label>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <input
                        type="url"
                        value={platformPayConfig.link_pago_online || ''}
                        onChange={(e) => setPlatformPayConfig({ ...platformPayConfig, link_pago_online: e.target.value })}
                        placeholder="https://www.webpay.cl/company/..."
                        className="form-control"
                        style={{ flex: 1 }}
                      />
                      {platformPayConfig.link_pago_online && (
                        <button
                          type="button"
                          onClick={() => window.open(platformPayConfig.link_pago_online, '_blank', 'noopener,noreferrer')}
                          style={{ padding: '0 12px', borderRadius: '8px', border: '1px solid #bfdbfe', background: '#eff6ff', color: '#1d4ed8', fontWeight: 700, fontSize: '0.76rem', cursor: 'pointer', whiteSpace: 'nowrap' }}
                        >
                          Probar Link ↗
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <label style={{ fontSize: '0.76rem', fontWeight: 700, display: 'block', marginBottom: '3px' }}>
                      Link de Pago Alternativo (Flow / Khipu / Mercado Pago) — opcional
                    </label>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <input
                        type="url"
                        value={platformPayConfig.link_pago_alternativo || ''}
                        onChange={(e) => setPlatformPayConfig({ ...platformPayConfig, link_pago_alternativo: e.target.value })}
                        placeholder="https://www.flow.cl/..."
                        className="form-control"
                        style={{ flex: 1 }}
                      />
                      {platformPayConfig.link_pago_alternativo && (
                        <button
                          type="button"
                          onClick={() => window.open(platformPayConfig.link_pago_alternativo, '_blank', 'noopener,noreferrer')}
                          style={{ padding: '0 12px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#334155', fontWeight: 700, fontSize: '0.76rem', cursor: 'pointer', whiteSpace: 'nowrap' }}
                        >
                          Probar ↗
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <label style={{ fontSize: '0.76rem', fontWeight: 700, display: 'block', marginBottom: '3px' }}>
                      Instrucciones Visibles en Portal de Empresas B2B
                    </label>
                    <textarea
                      rows={3}
                      value={platformPayConfig.instrucciones_pago || ''}
                      onChange={(e) => setPlatformPayConfig({ ...platformPayConfig, instrucciones_pago: e.target.value })}
                      className="form-control"
                      style={{ fontSize: '0.84rem' }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* PANEL 3: VISTA PREVIA EN VIVO & PROBADOR INTERACTIVO DE PASARELA */}
            <div style={{ background: 'linear-gradient(135deg, #f8fafc 0%, #f0fdf4 100%)', border: '1px solid #bbf7d0', borderRadius: '16px', padding: '1.35rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '1rem' }}>
                <div>
                  <h4 style={{ margin: 0, color: '#0A3B31', fontSize: '1.02rem', fontWeight: 800 }}>
                    👁️ Vista Previa en Vivo (Cómo lo ven las Empresas B2B) & Probador de Pasarela
                  </h4>
                  <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: '#475569' }}>
                    Verifica exactamente los datos bancarios que ven tus clientes y prueba aquí mismo el botón de pago Webpay según el modo configurado.
                  </p>
                </div>
                <div>
                  <WebpayPayButton
                    refStr="test|ADMIN-CHECK"
                    amount={1000}
                    description="Prueba de Pasarela Webpay desde Panel Administración"
                    label="🧪 Probar Pasarela Webpay Configurada ($1.000 CLP)"
                    empresaNombre={platformPayConfig.razon_social || 'Guía a la Carta SpA'}
                    onBeforeStart={() => {
                      const saved = savePlatformPaymentConfig(platformPayConfig);
                      setPlatformPayConfig(saved);
                    }}
                    onPaid={() => addToast('✅ Prueba de pasarela Webpay completada exitosamente.', 'success')}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))', gap: '1rem' }}>
                <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '14px' }}>
                  <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#065f46', background: '#ecfdf5', padding: '3px 8px', borderRadius: '999px' }}>
                    Opción 1 · Transferencia Corporativa
                  </span>
                  <div style={{ fontSize: '0.82rem', marginTop: '10px', display: 'grid', gap: '4px', color: '#334155' }}>
                    <div><strong>Razón Social:</strong> {platformPayConfig.razon_social || '—'}</div>
                    <div><strong>RUT:</strong> {platformPayConfig.rut_empresa || '—'}</div>
                    <div><strong>Banco:</strong> {platformPayConfig.banco || '—'} ({platformPayConfig.tipo_cuenta || 'Cuenta Corriente'})</div>
                    <div><strong>N° Cuenta:</strong> {platformPayConfig.numero_cuenta || '—'}</div>
                    <div><strong>Email Finanzas:</strong> {platformPayConfig.email_finanzas || '—'}</div>
                    {platformPayConfig.telefono_finanzas && (
                      <div><strong>Teléfono:</strong> {platformPayConfig.telefono_finanzas}</div>
                    )}
                    {platformPayConfig.glosa_transferencia && (
                      <div><strong>Glosa:</strong> {platformPayConfig.glosa_transferencia}</div>
                    )}
                    {platformPayConfig.cuenta_secundaria_activa && platformPayConfig.banco_secundario && platformPayConfig.numero_cuenta_secundaria && (
                      <div style={{ marginTop: '6px', paddingTop: '6px', borderTop: '1px dashed #cbd5e1', color: '#0A3B31' }}>
                        <strong>2ª Cuenta:</strong> {platformPayConfig.banco_secundario} · N° {platformPayConfig.numero_cuenta_secundaria}
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '8px' }}>
                  <div>
                    <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#1e40af', background: '#eff6ff', padding: '3px 8px', borderRadius: '999px' }}>
                      Opción 2 · Pasarela Webpay / Online
                    </span>
                    <p style={{ fontSize: '0.82rem', color: '#475569', margin: '10px 0 6px', lineHeight: 1.45 }}>
                      {platformPayConfig.instrucciones_pago || 'Sin instrucciones.'}
                    </p>
                  </div>
                  <div style={{ fontSize: '0.76rem', color: '#64748b' }}>
                    Modo activo: <strong style={{ color: '#0A3B31' }}>{modeLabels[currentMode]}</strong> ·{' '}
                    {currentEnv === 'production' ? 'Producción' : 'Integración'}
                  </div>
                </div>
              </div>
            </div>

            {/* PANEL 4: CENTRO DE MENSAJERÍA E INSISTENCIA DE PAGO (CORREO, CHAT B2B Y WHATSAPP) */}
            {(() => {
              const effectiveMessage =
                paymentReminderDraft.customMessage && paymentReminderDraft.customMessage.trim().length > 0
                  ? paymentReminderDraft.customMessage
                  : buildPaymentReminderText(paymentReminderDraft, platformPayConfig);
              const selectedEmpresaObj =
                findEmpresaRecordForBilling(paymentReminderDraft.empresaId, paymentReminderDraft.recipientName) || null;
              const cleanPhoneWa = String(paymentReminderDraft.recipientPhone || '').replace(/[^\d]/g, '');
              const mailSubject = encodeURIComponent(
                `${paymentReminderDraft.templateType === 'insistencia_mora' ? '[URGENTE] ' : ''}${paymentReminderDraft.concepto || 'Recordatorio de Pago B2B'} · Guía a la Carta`
              );
              const mailBody = encodeURIComponent(effectiveMessage);

              const handleSelectReminderCompany = (empIdVal) => {
                if (!empIdVal) {
                  const resetDraft = {
                    ...paymentReminderDraft,
                    empresaId: '',
                    customMessage: '',
                  };
                  setPaymentReminderDraft({
                    ...resetDraft,
                    customMessage: buildPaymentReminderText(resetDraft, platformPayConfig),
                  });
                  return;
                }
                const empRec = empresas.find((e) => String(e.id) === String(empIdVal));
                const billing = companiesBillingAdmin.find(
                  (b) => String(b.empresa_id) === String(empIdVal) || (empRec && String(b.empresa_nombre || '').toLowerCase() === String(empRec.nombre_empresa || '').toLowerCase())
                );
                const suggestedDebt = billing
                  ? (billing.deuda_vencida > 0 ? billing.deuda_vencida : billing.deuda_total)
                  : 0;
                const nextTpl =
                  billing?.bloqueada || (billing?.deuda_vencida || 0) > 0
                    ? 'insistencia_mora'
                    : suggestedDebt > 0
                      ? 'recordatorio_semanal'
                      : 'datos_pago';
                const nextDraft = {
                  empresaId: empIdVal,
                  recipientName: empRec?.nombre_empresa || billing?.empresa_nombre || '',
                  recipientEmail: empRec?.email_facturacion || empRec?.email || '',
                  recipientPhone: empRec?.telefono || '',
                  montoClp: suggestedDebt > 0 ? String(Math.round(suggestedDebt)) : '',
                  concepto: suggestedDebt > 0 ? 'Estado de Cuenta Semanal B2B' : 'Liquidación de Servicios B2B / Reserva de Guiado',
                  templateType: nextTpl,
                  customMessage: '',
                };
                nextDraft.customMessage = buildPaymentReminderText(nextDraft, platformPayConfig);
                setPaymentReminderDraft(nextDraft);
              };

              const handleApplyTemplate = (tplId) => {
                const nextDraft = { ...paymentReminderDraft, templateType: tplId };
                nextDraft.customMessage = buildPaymentReminderText(nextDraft, platformPayConfig);
                setPaymentReminderDraft(nextDraft);
              };

              return (
                <div style={{ background: 'var(--panel-bg, #fff)', border: '1.5px solid #93c5fd', borderRadius: '16px', padding: '1.35rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', paddingBottom: '10px', borderBottom: '1px solid #e2e8f0' }}>
                    <div>
                      <h4 style={{ margin: 0, color: '#0A3B31', fontSize: '1.05rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Mail size={18} color="#1d4ed8" /> Centro de Envío Rápido e Insistencia de Pago (Correo, Chat B2B y WhatsApp)
                      </h4>
                      <p style={{ margin: '3px 0 0', fontSize: '0.8rem', color: '#64748b' }}>
                        Selecciona una agencia o ingresa un correo manual, elige una plantilla de cobro/datos bancarios y dispara el mensaje o recordatorio en 1 clic.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setPaymentReminderDraft((prev) => ({
                          ...prev,
                          customMessage: buildPaymentReminderText(prev, platformPayConfig),
                        }))
                      }
                      style={{
                        padding: '6px 12px',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        background: '#f8fafc',
                        color: '#0A3B31',
                        fontWeight: 700,
                        fontSize: '0.78rem',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                      }}
                    >
                      <RefreshCw size={14} /> Regenerar Texto con Datos Actuales
                    </button>
                  </div>

                  {/* SELECCIÓN DE EMPRESA Y DATOS DE DESTINO */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(210px, 100%), 1fr))', gap: '0.8rem' }}>
                    <div>
                      <label style={{ fontSize: '0.76rem', fontWeight: 700, display: 'block', marginBottom: '4px' }}>
                        Empresa / Agencia Registrada
                      </label>
                      <select
                        value={paymentReminderDraft.empresaId}
                        onChange={(e) => handleSelectReminderCompany(e.target.value)}
                        className="form-control"
                      >
                        <option value="">-- Ingreso manual o elegir agencia --</option>
                        {empresas.map((emp) => {
                          const bill = companiesBillingAdmin.find(
                            (b) => String(b.empresa_id) === String(emp.id) || String(b.empresa_nombre || '').toLowerCase() === String(emp.nombre_empresa || '').toLowerCase()
                          );
                          const debtTxt = bill && bill.deuda_total > 0 ? ` · Saldo $${Number(bill.deuda_total).toLocaleString('es-CL')}` : '';
                          return (
                            <option key={emp.id} value={emp.id}>
                              {emp.nombre_empresa} ({emp.email_facturacion || emp.email || 'sin correo'}){debtTxt}
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    <div>
                      <label style={{ fontSize: '0.76rem', fontWeight: 700, display: 'block', marginBottom: '4px' }}>
                        Nombre Destinatario / Contacto
                      </label>
                      <input
                        type="text"
                        value={paymentReminderDraft.recipientName}
                        onChange={(e) => setPaymentReminderDraft((p) => ({ ...p, recipientName: e.target.value }))}
                        placeholder="Ej: Turismo Patagonia Excursiones"
                        className="form-control"
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.76rem', fontWeight: 700, display: 'block', marginBottom: '4px' }}>
                        Correo Destinatario (EmailJS / Mailto)
                      </label>
                      <input
                        type="email"
                        value={paymentReminderDraft.recipientEmail}
                        onChange={(e) => setPaymentReminderDraft((p) => ({ ...p, recipientEmail: e.target.value }))}
                        placeholder="finanzas@agencia.cl"
                        className="form-control"
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.76rem', fontWeight: 700, display: 'block', marginBottom: '4px' }}>
                        Teléfono / WhatsApp (opcional)
                      </label>
                      <input
                        type="text"
                        value={paymentReminderDraft.recipientPhone}
                        onChange={(e) => setPaymentReminderDraft((p) => ({ ...p, recipientPhone: e.target.value }))}
                        placeholder="+56 9 ..."
                        className="form-control"
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.76rem', fontWeight: 700, display: 'block', marginBottom: '4px' }}>
                        Monto Referencial a Cobrar (CLP)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={paymentReminderDraft.montoClp}
                        onChange={(e) => setPaymentReminderDraft((p) => ({ ...p, montoClp: e.target.value }))}
                        placeholder="Ej: 156000"
                        className="form-control"
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.76rem', fontWeight: 700, display: 'block', marginBottom: '4px' }}>
                        Concepto / Asunto de Cobro
                      </label>
                      <input
                        type="text"
                        value={paymentReminderDraft.concepto}
                        onChange={(e) => setPaymentReminderDraft((p) => ({ ...p, concepto: e.target.value }))}
                        className="form-control"
                      />
                    </div>
                  </div>

                  {/* 4 BOTONES DE PLANTILLA */}
                  <div>
                    <label style={{ fontSize: '0.76rem', fontWeight: 700, display: 'block', marginBottom: '6px' }}>
                      Plantillas de Insistencia & Envío de Medios de Pago (1 clic):
                    </label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      {[
                        { id: 'datos_pago', label: '🏦 Enviar Datos de Transferencia + Webpay' },
                        { id: 'recordatorio_semanal', label: '🔔 Recordatorio Cierre Semanal (3 días gracia)' },
                        { id: 'insistencia_mora', label: '🚨 Insistir Pago Vencido / Evitar Bloqueo' },
                        { id: 'solicitud_oc', label: '📄 Solicitar Orden de Compra (OC) / Comprobante' },
                      ].map((tpl) => {
                        const active = paymentReminderDraft.templateType === tpl.id;
                        return (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => handleApplyTemplate(tpl.id)}
                            style={{
                              padding: '7px 12px',
                              borderRadius: '999px',
                              fontSize: '0.77rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              border: active ? '1.5px solid #1d4ed8' : '1px solid #cbd5e1',
                              background: active ? '#eff6ff' : '#f8fafc',
                              color: active ? '#1e40af' : '#334155',
                            }}
                          >
                            {tpl.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* EDITOR DE MENSAJE FINAL */}
                  <div>
                    <label style={{ fontSize: '0.78rem', fontWeight: 800, color: '#0A3B31', display: 'block', marginBottom: '5px' }}>
                      Mensaje que recibirá la empresa (editable antes de enviar):
                    </label>
                    <textarea
                      rows={7}
                      value={effectiveMessage}
                      onChange={(e) => setPaymentReminderDraft((p) => ({ ...p, customMessage: e.target.value }))}
                      className="form-control"
                      style={{ fontSize: '0.84rem', lineHeight: 1.5 }}
                    />
                  </div>

                  {/* BARRA DE DISPARO MULTICANAL */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() =>
                        handleSendPaymentReminder({
                          empresaObj: selectedEmpresaObj,
                          actorTipo: 'empresa',
                          actorId: selectedEmpresaObj?.id || paymentReminderDraft.empresaId || null,
                          emailTo: paymentReminderDraft.recipientEmail,
                          nameTo: paymentReminderDraft.recipientName,
                          messageText: effectiveMessage,
                        })
                      }
                      style={{
                        background: '#0E5B4C',
                        color: '#fff',
                        border: 'none',
                        padding: '10px 16px',
                        borderRadius: '10px',
                        fontWeight: 800,
                        fontSize: '0.83rem',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      <Bell size={15} /> {loading ? 'Enviando...' : 'Enviar Insistencia por Correo + Chat B2B'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (!selectedEmpresaObj && !paymentReminderDraft.empresaId) {
                          addToast('Selecciona primero una empresa registrada para abrir su Chat B2B.', 'warning');
                          return;
                        }
                        openFinanzasSupportChat({
                          actorTipo: 'empresa',
                          actorId: selectedEmpresaObj?.id || paymentReminderDraft.empresaId,
                          actorNombre: selectedEmpresaObj?.nombre_empresa || paymentReminderDraft.recipientName || 'Empresa B2B',
                          filter: 'soporte_empresa',
                        });
                      }}
                      style={{
                        background: '#eff6ff',
                        color: '#1d4ed8',
                        border: '1px solid #bfdbfe',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        fontWeight: 700,
                        fontSize: '0.83rem',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      <MessageCircle size={15} /> Abrir Chat B2B de la Empresa
                    </button>

                    <a
                      href={`https://wa.me/${cleanPhoneWa}?text=${encodeURIComponent(effectiveMessage)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        background: '#ecfdf5',
                        color: '#065f46',
                        border: '1px solid #86efac',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        fontWeight: 700,
                        fontSize: '0.83rem',
                        textDecoration: 'none',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      <Phone size={15} /> Enviar por WhatsApp ↗
                    </a>

                    <a
                      href={`mailto:${paymentReminderDraft.recipientEmail || ''}?subject=${mailSubject}&body=${mailBody}`}
                      style={{
                        background: '#f8fafc',
                        color: '#0f172a',
                        border: '1px solid #cbd5e1',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        fontWeight: 700,
                        fontSize: '0.83rem',
                        textDecoration: 'none',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      <Mail size={15} /> Abrir en Correo (mailto:) ↗
                    </a>
                  </div>
                </div>
              );
            })()}
          </div>
        );
      })()}
    </div>
  );
});

export default AdminFinanzasSection;
