import React, { useState, useEffect, lazy, Suspense } from 'react';
import * as XLSX from 'xlsx';
import { supabase } from '../services/supabase';
import { 
  Users, FileText, Calendar, XCircle, 
  Eye, Trash2, Check, Pause, Crop, Search,
  Mail, Globe, Award, BookOpen, MessageCircle,
  ShieldCheck, Briefcase, RefreshCw, Edit, Save, X as CloseIcon, Plus, Download, Star, Bell,
  Key, Sun, Moon, LogOut, Building2, AlertTriangle, CreditCard, Upload, ExternalLink
} from 'lucide-react';
import GuideCredential from '../components/GuideCredential';
import CropperModal from '../components/CropperModal';
import ToastContainer, { useToast } from '../components/Toast';
import PanelShell from '../components/PanelShell';
import PerfilGuiaPublico from './PerfilGuiaPublico';
import TipoGuiaSelector from '../components/TipoGuiaSelector';
import {
  enrichProfileRecord,
  hasPendingProfileEdits,
  getWorkingProfileData,
  approveStagedProfileChanges,
  requestProfileCorrection,
  calculateProfileCompleteness,
  fetchStoreServices,
  updateStoreServiceStatus,
  updateStoreServiceAdmin,
} from '../services/profileService';
import {
  ensureSupportChat,
  ensureOperationChat,
  fetchChatsForActor,
  fetchUnreadCountsByChat,
  fetchChatSecurityAlerts,
  resolveChatSecurityAlert,
  updateChatLastMessage,
  sendAdminChatMessage,
  deleteOrArchiveChatRoom,
} from '../services/chatService';
import {
  getPlatformPaymentConfig,
  fetchB2BPayments,
  createB2BPaymentReceipt,
  updateB2BPaymentStatusAdmin,
  deleteB2BPaymentAdmin,
  getCompanyBillingProfile,
  getServiceOrderMetaMap,
  fetchGuideToCompanyReviews,
  uploadOperationsDocument,
  fetchOpenShifts,
  adminAssignOpenShiftGuide,
  cancelOpenShift,
  fetchGuideSupportRequests,
  updateGuideSupportRequestStatus,
  deleteGuideSupportRequest,
  saveCompanyBillingProfile,
  createOpenShift,
  saveServiceOrderMeta,
  getSuggestedTariffByLevel,
  TIPOS_APOYO_EXPERIENCIA,
} from '../services/operationsService';
import emailService from '../services/emailService';
import {
  getSolicitudes,
  syncSolicitudesFromSupabase,
  processSlaEscalations,
  adminCreateCompanySolicitud,
  adminAssignGuide,
  adminCancelSolicitud,
  getEstadoVisible,
  getCompaniesBillingSummary,
  registerStatementPayment,
  addManualWeeklyServiceCharge,
  getToday,
  adminUnlockCompany,
  adminRevokeUnlock,
  getFakeToday,
  setFakeToday,
  formatCLP,
  formatFechaLarga,
  ESTADO_LABEL,
} from '../services/marketplaceService';
import AdminEmpresaSolicitudModal from '../components/admin/AdminEmpresaSolicitudModal';
import { getMigrationMetrics, formatRut, cleanRut } from '../services/migrationService';
import { getPlatformReviews } from '../services/reviewService';
import { clearUnifiedSession } from '../services/authService';
import './Admin.css';

const AdminRelatosSection = lazy(() => import('../components/AdminRelatosSection'));
const AdminContratosSection = lazy(() => import('../components/admin/AdminContratosSection'));
const AdminEvaluacionesSection = lazy(() => import('../components/admin/AdminEvaluacionesSection'));
const AdminFinanzasSection = lazy(() => import('../components/admin/AdminFinanzasSection'));
const AdminMensajesSection = lazy(() => import('../components/admin/AdminMensajesSection'));
const AdminTiendaSection = lazy(() => import('../components/admin/AdminTiendaSection'));

const EQUIPAMIENTO_ADMIN_OPCIONES = [
  'Botiquín Primeros Auxilios WFR',
  'Radio VHF / UHF',
  'Comunicador Satelital (InReach / Spot)',
  'Bastones de Trekking de Apoyo',
  'Binoculares de Avistamiento',
  'Megáfono / Amplificador de Voz',
  'Vehículo Propio para Traslado',
];

const MODALIDADES_ADMIN_OPCIONES = [
  'Guiado Día Completo (Full Day)',
  'Guiado Medio Día (Half Day)',
  'Expediciones Multi-día / Travesías',
  'Recepción Aeropuerto / Transfer / Check-in',
  'Coordinación de Grupos Corporativos / VIP',
  'Guiado Bilingüe / Interpretación Patrimonial',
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

const exportarAprobados = (lista, nombreArchivo) => {
  const aprobados = lista
    .filter(g => g.estado === 'aprobado')
    .map(g => ({
      'Nombres': g.nombres || '',
      'Apellidos': g.apellidos || '',
      'Correo': g.email || '',
      'Teléfono': g.telefono || ''
    }));

  if (aprobados.length === 0) {
    alert('No hay guías aprobados para exportar.');
    return;
  }

  const hoja = XLSX.utils.json_to_sheet(aprobados);
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, hoja, 'Aprobados');
  const fecha = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(libro, `${nombreArchivo}_${fecha}.xlsx`);
};

const exportarDisponibilidadExcel = (disponibilidad, postulacionesGuias, postulacionesEstudiantes, empresas = []) => {
  if (disponibilidad.length === 0) {
    alert('No hay disponibilidades registradas para exportar.');
    return;
  }

  const dataExport = disponibilidad.map(d => {
    let nombreGuia = 'Guía Desconocido';
    let codigoGuia = '';
    let nivel = '';
    let idiomas = '';
    if (d.tipo_guia === 'guia') {
      const g = postulacionesGuias.find(x => x.id === d.guia_id);
      if (g) {
        nombreGuia = `${g.nombres || ''} ${g.apellidos || ''}`.trim();
        codigoGuia = `PRO:${String(g.id).substring(0, 5).toUpperCase()}`;
        nivel = (g.nivel || 'senior').charAt(0).toUpperCase() + (g.nivel || 'senior').slice(1);
        idiomas = Array.isArray(g.idiomas) ? g.idiomas.map(i => (typeof i === 'object' ? i.idioma : i)).join(', ') : 'Español';
      }
    } else {
      const e = postulacionesEstudiantes.find(x => x.id === d.guia_id);
      if (e) {
        nombreGuia = `${e.nombres || ''} ${e.apellidos || ''}`.trim();
        codigoGuia = `EST:${String(e.id).substring(0, 5).toUpperCase()}`;
        nivel = 'Junior';
        idiomas = Array.isArray(e.idiomas) ? e.idiomas.map(i => (typeof i === 'object' ? i.idioma : i)).join(', ') : 'Español';
      }
    }

    let estadoReserva = 'Libre';
    let empresaNombre = '';
    if (d.estado_bloqueo === 'bloqueado') {
      estadoReserva = 'Reservado';
      const emp = empresas.find(x => x.id === d.bloqueado_por);
      empresaNombre = emp ? emp.nombre_empresa : 'Empresa Asignada';
    }

    return {
      'Nombre Guía': nombreGuia,
      'Código Guía': codigoGuia,
      'Nivel': nivel,
      'Idiomas': idiomas,
      'Fecha Disponible': new Date(d.fecha + 'T12:00:00Z').toLocaleDateString(),
      'Estado Reserva': estadoReserva,
      'Empresa Adjudicada': empresaNombre
    };
  });

  const hoja = XLSX.utils.json_to_sheet(dataExport);
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, hoja, 'Disponibilidad');
  const fechaStr = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(libro, `Disponibilidad_Guias_${fechaStr}.xlsx`);
};

const exportarReservasB2CExcel = (reservasList = []) => {
  if (!reservasList || reservasList.length === 0) {
    alert('No hay reservas web B2C registradas para exportar.');
    return;
  }
  const rows = reservasList.map((r) => ({
    'Empresa / Cliente': r.empresa || 'Particular',
    'Contacto': r.contacto_nombre || '',
    'Email': r.email || '',
    'Teléfono': r.telefono || '',
    'Fecha Servicio': r.fecha_servicio ? String(r.fecha_servicio).slice(0, 10) : '',
    'Destino / Servicio': r.destino || '',
    'Pax': r.pax || '',
    'Idioma': r.idioma || '',
    'Nivel Guía': r.nivel_guia || '',
    'Estado': r.estado || 'nueva',
    'Comentarios': r.comentarios || '',
    'Recibida': r.created_at ? new Date(r.created_at).toLocaleDateString('es-CL') : '',
  }));
  const hoja = XLSX.utils.json_to_sheet(rows);
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, hoja, 'Reservas_Web_B2C');
  XLSX.writeFile(libro, `Reservas_Web_B2C_${new Date().toISOString().slice(0, 10)}.xlsx`);
};

const computeSiiTaxBreakdown = (montoTotal = 0, tipoDte = '') => {
  const total = Math.max(0, Math.round(Number(montoTotal || 0)));
  const isExenta = /exent/i.test(String(tipoDte || ''));
  if (isExenta) {
    return { total, neto: total, iva: 0, isExenta: true };
  }
  const neto = Math.round(total / 1.19);
  const iva = Math.max(0, total - neto);
  return { total, neto, iva, isExenta: false };
};

const AdminDashboard = () => {
  const [theme, setTheme] = useState(() => localStorage.getItem('admin-theme') || 'light');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Restaurar sesión de administración en recargas de página (F5) verificando sesión real de Supabase Auth
  useEffect(() => {
    let isMounted = true;

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!isMounted) return;
      const hasValidSession = Boolean(session?.user);
      if (!hasValidSession) {
        localStorage.removeItem('gac_admin_session');
      }
      setIsAuthenticated(hasValidSession);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!isMounted) return;
      const hasValidSession = Boolean(session?.user);
      if (!hasValidSession) {
        localStorage.removeItem('gac_admin_session');
      }
      setIsAuthenticated(hasValidSession);
    });

    return () => {
      isMounted = false;
      subscription?.unsubscribe();
    };
  }, []);
  const [activeTab, setActiveTab] = useState('talento');
  const [subTab, setSubTab] = useState('guias');
  const [contratosSubTab, setContratosSubTab] = useState('guias');
  const [contratosFilter, setContratosFilter] = useState('todos');
  const [contratosSearch, setContratosSearch] = useState('');
  const [radarFilter, setRadarFilter] = useState('todos');
  const [turnosSubTab, setTurnosSubTab] = useState('normales');
  const [finanzasSubTab, setFinanzasSubTab] = useState('cobro_semanal');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('todos');
  const [dispFilterDate, setDispFilterDate] = useState('');
  const [dispFilterRegion, setDispFilterRegion] = useState('todas');
  const [dispFilterIdioma, setDispFilterIdioma] = useState('todos');
  const [dispFilterEstado, setDispFilterEstado] = useState('todos');
  const [dispSearchTerm, setDispSearchTerm] = useState('');

  useEffect(() => {
    setSearchTerm('');
    setStatusFilter('todos');
    setEmpresaSearch('');
    setEmpresaFilter('todos');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
    if (typeof document !== 'undefined') {
      if (document.documentElement) document.documentElement.scrollTop = 0;
      if (document.body) document.body.scrollTop = 0;
    }
  }, [activeTab, subTab, contratosSubTab, turnosSubTab, finanzasSubTab]);

  const [reservas, setReservas] = useState([]);
  const [reservasSearch, setReservasSearch] = useState('');
  const [reservasFilter, setReservasFilter] = useState('todas');
  const [assignB2CGuideModal, setAssignB2CGuideModal] = useState(null);
  const [solicitudesMarketplaceAdmin, setSolicitudesMarketplaceAdmin] = useState([]);
  const [filtroM6Estado, setFiltroM6Estado] = useState('todas');
  const [companiesBillingAdmin, setCompaniesBillingAdmin] = useState([]);
  const [weeklyBillingSearch, setWeeklyBillingSearch] = useState('');
  const [weeklyBillingFilter, setWeeklyBillingFilter] = useState('todas'); // 'todas' | 'bloqueadas' | 'con_deuda' | 'con_prorroga' | 'al_dia'
  const [expandedWeeklyCompanyId, setExpandedWeeklyCompanyId] = useState(null);
  const [newWeeklyChargeModal, setNewWeeklyChargeModal] = useState(null);
  const [assignGuideModal, setAssignGuideModal] = useState(null);
  const [adminCompanySolicitudModal, setAdminCompanySolicitudModal] = useState(null);
  const [fakeTodayInput, setFakeTodayInput] = useState(getFakeToday() || '');
  const [filtroSoloPendientesMigracion, setFiltroSoloPendientesMigracion] = useState(false);

  const toggleTheme = () => {
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(nextTheme);
    localStorage.setItem('admin-theme', nextTheme);
  };
  const [postulacionesGuias, setPostulacionesGuias] = useState([]);
  const [postulacionesEstudiantes, setPostulacionesEstudiantes] = useState([]);
  const [relatos, setRelatos] = useState([]);
  const [comentarios, setComentarios] = useState([]);
  const [manuales, setManuales] = useState([]);
  const [disponibilidad, setDisponibilidad] = useState([]);
  const [empresas, setEmpresas] = useState([]);
  const [empresaUsuarios, setEmpresaUsuarios] = useState([]);
  const [empresaSearch, setEmpresaSearch] = useState('');
  const [empresaFilter, setEmpresaFilter] = useState('todos');
  const [operatorFormByEmpresa, setOperatorFormByEmpresa] = useState({});
  const [evaluaciones, setEvaluaciones] = useState([]);
  const [evaluacionesGuiasB2B, setEvaluacionesGuiasB2B] = useState([]);
  const [platformReviewsAdmin, setPlatformReviewsAdmin] = useState([]);
  const [evalSubTab, setEvalSubTab] = useState('empresas_a_guias'); // 'empresas_a_guias' | 'guias_a_empresas' | 'resenas_insignias'
  const [evalSearchTerm, setEvalSearchTerm] = useState('');
  const [evalStarFilter, setEvalStarFilter] = useState('todas'); // 'todas' | '5' | '4' | 'bajas'
  const [editingEvalKey, setEditingEvalKey] = useState(null);
  const [editingEvalText, setEditingEvalText] = useState('');
  const [editingEvalScore, setEditingEvalScore] = useState(5);
  const [tiendaServices, setTiendaServices] = useState([]);
  const [tiendaSearch, setTiendaSearch] = useState('');
  const [tiendaFilter, setTiendaFilter] = useState('todas');
  const [editingStoreServiceId, setEditingStoreServiceId] = useState(null);
  const [storeServiceDraft, setStoreServiceDraft] = useState({});
  const [previewStoreServiceModal, setPreviewStoreServiceModal] = useState(null);
  const [chatAlerts, setChatAlerts] = useState([]);
  const [previewProfileModal, setPreviewProfileModal] = useState(null);
  const [correctionModal, setCorrectionModal] = useState(null);
  const [b2bPayments, setB2bPayments] = useState([]);
  const [b2bPaySearch, setB2bPaySearch] = useState('');
  const [b2bPayFilter, setB2bPayFilter] = useState('todos'); // 'todos' | 'comprobante_enviado' | 'pagado_verificado' | 'observado' | 'sin_factura' | 'con_factura'
  const [b2bPayMethodFilter, setB2bPayMethodFilter] = useState('todos');
  const [editingB2BPaymentId, setEditingB2BPaymentId] = useState(null);
  const [b2bPaymentDraft, setB2bPaymentDraft] = useState({});
  const [previewB2BReceiptModal, setPreviewB2BReceiptModal] = useState(null);
  const [serviceOrdersList, setServiceOrdersList] = useState([]);
  const [guideReviewsToCompanies, setGuideReviewsToCompanies] = useState([]);
  const [openShiftsAdmin, setOpenShiftsAdmin] = useState([]);
  const [assignOpenShiftModal, setAssignOpenShiftModal] = useState(null); // { shift: ..., selectedGuideId: '' }
  const [openShiftFilterStatus, setOpenShiftFilterStatus] = useState('todos'); // 'todos' | 'abierto' | 'asignado'
  const [guideSupportRequestsAdmin, setGuideSupportRequestsAdmin] = useState([]);
  const [supportReplyNotes, setSupportReplyNotes] = useState({});
  const [platformPayConfig, setPlatformPayConfig] = useState(getPlatformPaymentConfig());
  const [showWebpayApiKey, setShowWebpayApiKey] = useState(false);
  const [copiedAdminBankData, setCopiedAdminBankData] = useState(false);
  const [paymentReminderDraft, setPaymentReminderDraft] = useState({
    empresaId: '',
    recipientName: '',
    recipientEmail: '',
    recipientPhone: '',
    montoClp: '',
    concepto: 'Liquidación de Servicios B2B / Reserva de Guiado',
    templateType: 'datos_pago', // 'datos_pago' | 'recordatorio_semanal' | 'insistencia_mora' | 'solicitud_oc'
    customMessage: '',
  });
  const [adminChats, setAdminChats] = useState([]);
  const [adminActiveChatId, setAdminActiveChatId] = useState(null);
  const [adminUnread, setAdminUnread] = useState({});
  const [adminChatFilter, setAdminChatFilter] = useState('todas'); // todas | no_leidos | operacion | soporte_empresa | soporte_guia | con_alerta
  const [adminChatSearch, setAdminChatSearch] = useState('');
  const [showResolvedChatAlerts, setShowResolvedChatAlerts] = useState(false);
  const [newAdminChatModal, setNewAdminChatModal] = useState(null);
  const [broadcastChatModal, setBroadcastChatModal] = useState(null);
  const [loading, setLoading] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editData, setEditData] = useState({});
  const [editInitialSnapshot, setEditInitialSnapshot] = useState('');

  const serializeEditState = (obj) => {
    if (!obj || typeof obj !== 'object') return '';
    const clean = {};
    Object.keys(obj)
      .sort()
      .forEach((k) => {
        if (!k.startsWith('file_') && !(obj[k] instanceof File)) {
          clean[k] = obj[k];
        }
      });
    try {
      return JSON.stringify(clean);
    } catch {
      return '';
    }
  };

  const hasUnsavedEditChanges = Boolean(
    editingId &&
      (Object.keys(editData).some((k) => k.startsWith('file_') && editData[k] instanceof File) ||
        (editInitialSnapshot !== '' && serializeEditState(editData) !== editInitialSnapshot))
  );

  useEffect(() => {
    if (!hasUnsavedEditChanges) return undefined;
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedEditChanges]);
  const [cropModalData, setCropModalData] = useState(null);
  const [notasAdmin, setNotasAdmin] = useState({}); // { [dispId]: string }
  const [reservaFormId, setReservaFormId] = useState(null); // dispId del formulario de reserva abierto
  const [reservaFormData, setReservaFormData] = useState({ empresa_id: '', nombre_servicio: '' });
  const [agregarDiaGuiaId, setAgregarDiaGuiaId] = useState(null); // guia_id del formulario "agregar día" abierto
  const [agregarDiaData, setAgregarDiaData] = useState({ fecha: '', empresa_id: '', nombre_servicio: '' });
  const { toasts, addToast, removeToast } = useToast();

  const loadAdminChats = async () => {
    try {
      const rooms = await fetchChatsForActor({ role: 'admin' });
      setAdminChats(rooms);
      const counts = await fetchUnreadCountsByChat({
        role: 'admin',
        chatIds: rooms.map((c) => c.id),
      });
      setAdminUnread(counts);
    } catch (err) {
      console.error('Error al cargar chats de admin:', err);
    }
  };

  const loadAdminSecurityAlerts = async () => {
    const alerts = await fetchChatSecurityAlerts();
    setChatAlerts(alerts);
  };

  const resolveChatParticipantsMeta = (chat = {}) => {
    const tipoSala = chat.tipo_sala || 'operacion';
    const empRec =
      empresas.find((e) => chat.empresa_id && String(e.id) === String(chat.empresa_id)) ||
      empresas.find(
        (e) =>
          chat.empresa_nombre &&
          String(e.nombre_empresa || '').trim().toLowerCase() === String(chat.empresa_nombre || '').trim().toLowerCase()
      ) ||
      null;

    const guiaPro =
      postulacionesGuias.find((g) => chat.guia_id && String(g.id) === String(chat.guia_id)) ||
      null;
    const guiaEst =
      !guiaPro
        ? postulacionesEstudiantes.find((e) => chat.guia_id && String(e.id) === String(chat.guia_id)) || null
        : null;
    const guiaRec = guiaPro || guiaEst;
    const isStudentGuia = Boolean(guiaEst) || chat.tipo_guia === 'estudiante';

    const rawGuiaName = String(chat.guia_nombre || '').trim();
    const isGenericGuia = !rawGuiaName || /^gu[ií]a$/i.test(rawGuiaName);
    const resolvedGuiaName = !isGenericGuia
      ? rawGuiaName
      : guiaRec
        ? `${guiaRec.nombres || ''} ${guiaRec.apellidos || ''}`.trim() || guiaRec.email
        : 'Guía Asignado';

    const rawEmpName = String(chat.empresa_nombre || '').trim();
    const resolvedEmpName =
      rawEmpName || (empRec ? empRec.nombre_empresa : 'Empresa B2B');

    const salaLabel =
      tipoSala === 'soporte_empresa'
        ? `🏢 Soporte B2B · ${resolvedEmpName}`
        : tipoSala === 'soporte_guia'
          ? `🎒 Soporte Guía · ${resolvedGuiaName}`
          : `${resolvedEmpName} ↔ ${resolvedGuiaName}`;

    const modalTitle =
      tipoSala === 'soporte_empresa'
        ? `Soporte B2B · ${resolvedEmpName}`
        : tipoSala === 'soporte_guia'
          ? `Soporte Guía · ${resolvedGuiaName}`
          : `${resolvedEmpName} ↔ ${resolvedGuiaName}`;

    return {
      tipoSala,
      empRec,
      guiaRec,
      isStudentGuia,
      resolvedEmpName,
      resolvedGuiaName,
      salaLabel,
      modalTitle,
    };
  };

  const handleSendOfficialRadarWarning = async (alerta) => {
    const warningMsg =
      '⚠️ AVISO OFICIAL ADMINISTRACIÓN GUÍA A LA CARTA: Detectamos un posible intercambio de datos de contacto directo o acuerdo fuera de plataforma en esta conversación. Recuerda que toda coordinación, tarifa y liquidación debe mantenerse dentro de la plataforma para resguardo contractual, cobertura SERNATUR y garantía de pagos.';
    setLoading(true);
    try {
      if (alerta.chat_id) {
        await sendAdminChatMessage({
          chatId: alerta.chat_id,
          contenido: warningMsg,
          autorNombre: 'Administración · Compliance',
        });
        setAdminActiveChatId(alerta.chat_id);
      }
      const updatedAlerts = await resolveChatSecurityAlert(alerta.id);
      setChatAlerts(updatedAlerts);
      await loadAdminChats();
      addToast('⚠️ Advertencia oficial enviada al chat y alerta marcada como revisada.', 'success');
    } catch (err) {
      console.error('Error enviando advertencia anti-evasión:', err);
      addToast('No se pudo enviar la advertencia al chat.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateNewAdminChat = async () => {
    if (!newAdminChatModal) return;
    const { tipo_sala, guia_id, empresa_id, nombre_servicio, mensaje_inicial } = newAdminChatModal;
    setLoading(true);
    try {
      let room = null;
      if (tipo_sala === 'soporte_guia') {
        const gPro = postulacionesGuias.find((g) => String(g.id) === String(guia_id));
        const gEst = !gPro ? postulacionesEstudiantes.find((e) => String(e.id) === String(guia_id)) : null;
        const guide = gPro || gEst;
        if (!guide) {
          addToast('Selecciona un guía o estudiante para iniciar el chat.', 'warning');
          return;
        }
        const gName = `${guide.nombres || ''} ${guide.apellidos || ''}`.trim() || guide.email;
        room = await ensureSupportChat({
          actorTipo: gEst ? 'estudiante' : 'guia',
          actorId: guide.id,
          actorNombre: gName,
        });
      } else if (tipo_sala === 'soporte_empresa') {
        const emp = empresas.find((e) => String(e.id) === String(empresa_id));
        if (!emp) {
          addToast('Selecciona una empresa B2B para iniciar el chat.', 'warning');
          return;
        }
        room = await ensureSupportChat({
          actorTipo: 'empresa',
          actorId: emp.id,
          actorNombre: emp.nombre_empresa,
        });
      } else {
        const emp = empresas.find((e) => String(e.id) === String(empresa_id));
        const gPro = postulacionesGuias.find((g) => String(g.id) === String(guia_id));
        const gEst = !gPro ? postulacionesEstudiantes.find((e) => String(e.id) === String(guia_id)) : null;
        const guide = gPro || gEst;
        if (!emp || !guide) {
          addToast('Para una sala operativa debes seleccionar tanto la Empresa B2B como el Guía.', 'warning');
          return;
        }
        const gName = `${guide.nombres || ''} ${guide.apellidos || ''}`.trim() || guide.email;
        room = await ensureOperationChat({
          empresaId: emp.id,
          empresaNombre: emp.nombre_empresa,
          guiaId: guide.id,
          guiaNombre: gName,
          tipoGuia: gEst ? 'estudiante' : 'guia',
          nombreServicio: String(nombre_servicio || '').trim() || 'Coordinación Operativa Directa',
          fechaServicio: getToday(),
        });
      }

      if (!room?.id) {
        addToast('No se pudo crear ni abrir la sala de chat.', 'error');
        return;
      }

      if (String(mensaje_inicial || '').trim()) {
        await sendAdminChatMessage({
          chatId: room.id,
          contenido: String(mensaje_inicial).trim(),
          autorNombre: 'Administración Guía a la Carta',
        });
      }

      await loadAdminChats();
      setAdminChatFilter('todas');
      setAdminActiveChatId(room.id);
      setNewAdminChatModal(null);
      addToast('✅ Sala de conversación abierta en el Centro de Mensajes.', 'success');
    } catch (err) {
      console.error('Error creando nuevo chat admin:', err);
      addToast('No se pudo iniciar la conversación.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSendBroadcastChatMessage = async () => {
    if (!broadcastChatModal || !String(broadcastChatModal.mensaje || '').trim()) {
      addToast('Escribe el comunicado antes de enviarlo.', 'warning');
      return;
    }
    const targetRooms = adminChats.filter((c) => {
      if (broadcastChatModal.target === 'todas') return true;
      return (c.tipo_sala || 'operacion') === broadcastChatModal.target;
    });
    if (targetRooms.length === 0) {
      addToast('No hay salas activas en el canal seleccionado.', 'info');
      return;
    }
    setLoading(true);
    try {
      for (const room of targetRooms) {
        await sendAdminChatMessage({
          chatId: room.id,
          contenido: String(broadcastChatModal.mensaje).trim(),
          autorNombre: 'Comunicado Administración · Guía a la Carta',
        });
      }
      await loadAdminChats();
      setBroadcastChatModal(null);
      addToast(`📢 Comunicado enviado a ${targetRooms.length} conversación(es) activa(s).`, 'success');
    } catch (err) {
      console.error('Error en difusión masiva:', err);
      addToast('Ocurrió un error al enviar el comunicado masivo.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleArchiveAdminChatRoom = async (chat) => {
    const meta = resolveChatParticipantsMeta(chat);
    if (!window.confirm(`¿Archivar y ocultar la sala "${meta.salaLabel}" del Centro de Mensajes?`)) {
      return;
    }
    setLoading(true);
    try {
      await deleteOrArchiveChatRoom(chat.id);
      if (adminActiveChatId === chat.id) {
        setAdminActiveChatId(null);
      }
      await loadAdminChats();
      addToast('Sala archivada correctamente.', 'info');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenParticipantProfileFromChat = (meta) => {
    if (meta.guiaRec) {
      setActiveTab('talento');
      setSubTab(meta.isStudentGuia ? 'estudiantes' : 'guias');
      setExpandedId(meta.guiaRec.id);
      setEditingId(null);
      return;
    }
    if (meta.empRec) {
      setActiveTab('empresas');
      setExpandedId(meta.empRec.id);
      setEditingId(null);
    }
  };

  // Reservar un día LIBRE existente (UPDATE → bloqueado)
  const handleReservarDia = async (dispRowId) => {
    if (!reservaFormData.empresa_id) {
      addToast('Selecciona una empresa antes de reservar.', 'error');
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase
        .from('disponibilidad_guias')
        .update({
          estado_bloqueo: 'bloqueado',
          bloqueado_por: reservaFormData.empresa_id,
          nombre_servicio: reservaFormData.nombre_servicio || null,
          admin_notificado: true,
          estado_servicio: 'pendiente'
        })
        .eq('id', dispRowId);
      if (error) throw error;
      addToast('Día reservado con éxito.', 'success');
      setReservaFormId(null);
      setReservaFormData({ empresa_id: '', nombre_servicio: '' });
      fetchData();
    } catch (err) {
      console.error(err);
      addToast('Error al reservar el día.', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Agregar un día NUEVO y reservarlo directamente (INSERT bloqueado)
  const handleAgregarYReservar = async (guiaId, tipoGuia) => {
    if (!agregarDiaData.fecha || !agregarDiaData.empresa_id) {
      addToast('Selecciona una fecha y una empresa.', 'error');
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase
        .from('disponibilidad_guias')
        .upsert({
          guia_id: guiaId,
          tipo_guia: tipoGuia,
          fecha: agregarDiaData.fecha,
          estado: 'disponible',
          estado_bloqueo: 'bloqueado',
          bloqueado_por: agregarDiaData.empresa_id,
          nombre_servicio: agregarDiaData.nombre_servicio || null,
          admin_notificado: true,
          estado_servicio: 'pendiente'
        }, { onConflict: 'guia_id, fecha' });
      if (error) throw error;
      addToast('Día agregado y reservado con éxito.', 'success');
      setAgregarDiaGuiaId(null);
      setAgregarDiaData({ fecha: '', empresa_id: '', nombre_servicio: '' });
      fetchData();
    } catch (err) {
      console.error(err);
      addToast('Error al agregar y reservar el día.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleCleanOrphanAvailability = async (orphanIds) => {
    if (!Array.isArray(orphanIds) || orphanIds.length === 0) return;
    if (!window.confirm(`¿Eliminar permanentemente ${orphanIds.length} fecha(s) huérfana(s) cuyo guía ya no existe en el sistema?`)) return;
    setLoading(true);
    try {
      const { error } = await supabase
        .from('disponibilidad_guias')
        .delete()
        .in('id', orphanIds);
      if (error) throw error;
      addToast(`🧹 Se limpiaron ${orphanIds.length} fechas huérfanas de la agenda.`, 'success');
      fetchData();
    } catch (err) {
      console.error('Error limpiando fechas huérfanas:', err);
      addToast('No se pudieron limpiar las fechas huérfanas.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const hoy = new Date().toISOString().slice(0, 10); // formato YYYY-MM-DD
      const colsGuiasFull =
        'id, created_at, nombres, apellidos, email, telefono, nacionalidad, edad, ciudad_residencia, ciudad_trabajo, localidades_extra, idiomas, biografia, educacion, rutas_experiencia, habilitado_sii, url_cv, url_foto, url_sernatur, url_primeros_auxilios, estado, codigo, nivel, fecha_caducidad, nombre_visual, apellido_visual, url_otras_certificaciones, tipos_guia, tipos_guia_otros, requiere_cambio_clave, terminos_aceptados_at, titular_profesional, portada_url, galeria_fotos, equipamiento, modalidades, audio_presentacion_url, fecha_vencimiento_sernatur, fecha_vencimiento_wfr, cambios_pendientes, estado_edicion, observacion_admin, rut, datos_bancarios, migrado_v2, migrado_at, contrato_pdf_url, contrato_pdf_nombre, contrato_pdf_subido_at, contrato_firmado_at, contrato_firmante_nombre, contrato_firmante_rut, contrato_firmante_cargo, contrato_firma_data_url, url_carnet, url_carnet_reverso, carnet_vencimiento, url_licencia_conducir, url_licencia_conducir_reverso, licencia_conducir_vencimiento, sernatur_vencimiento, primeros_auxilios_vencimiento, banco, tipo_cuenta, numero_cuenta, titular_rut, titular_nombre, email_pagos';
      const colsEstsFull =
        'id, created_at, nombres, apellidos, email, telefono, nacionalidad, edad, ciudad_residencia, biografia, educacion, experiencia_terreno, habilitado_sii, idiomas, url_cv, url_foto, estado, codigo, fecha_caducidad, url_certificaciones, nombre_visual, apellido_visual, requiere_cambio_clave, localidades, terminos_aceptados_at, titular_profesional, portada_url, ciudad_trabajo, tipos_guia, galeria_fotos, equipamiento, modalidades, cambios_pendientes, estado_edicion, observacion_admin, rut, carrera, seguro_escolar_vigente, migrado_v2, migrado_at, contrato_pdf_url, contrato_pdf_nombre, contrato_pdf_subido_at, contrato_firmado_at, contrato_firmante_nombre, contrato_firmante_rut, contrato_firmante_cargo, contrato_firma_data_url, url_carnet, url_carnet_reverso, carnet_vencimiento, url_licencia_conducir, url_licencia_conducir_reverso, licencia_conducir_vencimiento, sernatur_vencimiento, primeros_auxilios_vencimiento, banco, tipo_cuenta, numero_cuenta, titular_rut, titular_nombre, email_pagos';
      const colsEmpFull =
        'id, created_at, nombre_empresa, email, contacto_nombre, telefono, estado, requiere_cambio_clave, rut_empresa, razon_social, giro_comercial, giro_empresa, direccion_tributaria, direccion_facturacion, email_facturacion, telefono_operaciones, contacto_operaciones, tipo_operador, region, ciudad, sitio_web, descripcion, terminos_aceptados_at, acuerdo_semanal_aceptado_at, logo_url, portada_url, especialidades, guias_favoritos, plantillas_tours, cambios_pendientes, estado_edicion, observacion_admin, migrado_v2, migrado_at, contrato_pdf_url, contrato_pdf_nombre, contrato_pdf_subido_at, contrato_firmado_at, contrato_firmante_nombre, contrato_firmante_rut, contrato_firmante_cargo, contrato_firma_data_url';
      const colsGuiasOnly =
        'id, nombres, apellidos, nombre_visual, apellido_visual, edad, telefono, email, ciudad_residencia, biografia, educacion, rutas_experiencia, url_foto, url_cv, url_sernatur, url_primeros_auxilios, url_otras_certificaciones, nivel, estado, created_at, idiomas, codigo, nacionalidad, ciudad_trabajo, localidades_extra, habilitado_sii';
      const colsEstsOnly =
        'id, nombres, apellidos, nombre_visual, apellido_visual, edad, telefono, email, ciudad_residencia, biografia, educacion, experiencia_terreno, url_foto, url_cv, url_certificaciones, estado, created_at, idiomas, codigo, nacionalidad, habilitado_sii';
      const colsEmp = 'id, nombre_empresa, email, contacto_nombre, telefono, estado, created_at';

      const [
        resResult,
        guiasResult,
        estResult,
        relatoResult,
        comResult,
        manualesResult,
        empResult,
        empUsersResult,
        dispResult,
        evResult,
        evGuiasResult,
        syncMarketplaceResult,
        storeServicesResult,
        b2bPaymentsResult,
        openShiftsResult,
        supportRequestsResult,
      ] = await Promise.allSettled([
        // 1. Reservas
        supabase
          .from('reservas')
          .select('*')
          .order('created_at', { ascending: false })
          .then(({ data }) => data || []),

        // 2. Postulaciones Guías (todas las columnas excepto password)
        (async () => {
          const { data: guiasDataFull, error: guiasErr } = await supabase
            .from('postulaciones_guias')
            .select(colsGuiasFull)
            .order('created_at', { ascending: false });
          if (!guiasErr) return guiasDataFull || [];
          const { data: guiasLegacy } = await supabase
            .from('postulaciones_guias')
            .select(colsGuiasOnly)
            .order('created_at', { ascending: false });
          return guiasLegacy || [];
        })(),

        // 3. Postulaciones Estudiantes (todas las columnas excepto password)
        (async () => {
          const { data: estDataFull, error: estErr } = await supabase
            .from('postulaciones_estudiantes')
            .select(colsEstsFull)
            .order('created_at', { ascending: false });
          if (!estErr) return estDataFull || [];
          const { data: estLegacy } = await supabase
            .from('postulaciones_estudiantes')
            .select(colsEstsOnly)
            .order('created_at', { ascending: false });
          return estLegacy || [];
        })(),

        // 4. Relatos
        supabase
          .from('relatos')
          .select('*')
          .order('fecha', { ascending: false })
          .then(({ data }) => data || []),

        // 5. Comentarios de relatos
        supabase
          .from('comentarios_relatos')
          .select('*, relatos(titulo)')
          .order('fecha', { ascending: false })
          .then(({ data }) => data || []),

        // 6. Manuales
        supabase
          .from('manuales')
          .select('*')
          .order('created_at', { ascending: false })
          .then(({ data }) => data || []),

        // 7. Empresas (todas las columnas excepto password)
        (async () => {
          const { data: empDataFull, error: empErr } = await supabase
            .from('empresas')
            .select(colsEmpFull)
            .order('nombre_empresa', { ascending: true });
          if (!empErr) return empDataFull || [];
          const { data: empLegacy } = await supabase
            .from('empresas')
            .select(colsEmp)
            .order('nombre_empresa', { ascending: true });
          return empLegacy || [];
        })(),

        // 8. Usuarios de empresa
        supabase
          .from('empresa_usuarios')
          .select('*')
          .order('created_at', { ascending: true })
          .then(({ data }) => data || []),

        // 9. Auto-limpieza de fechas libres pasadas + lectura de disponibilidad_guias
        (async () => {
          try {
            await supabase
              .from('disponibilidad_guias')
              .delete()
              .lt('fecha', hoy)
              .eq('estado_bloqueo', 'libre');
          } catch (err) {
            console.warn('Error during auto-cleanup of past libre dates:', err);
          }
          const { data: dispData } = await supabase
            .from('disponibilidad_guias')
            .select('*')
            .or(`fecha.gte.${hoy},estado_bloqueo.eq.bloqueado`)
            .order('fecha', { ascending: true });
          return dispData || [];
        })(),

        // 10. Evaluaciones de servicios
        supabase
          .from('evaluaciones_servicios')
          .select('*')
          .order('created_at', { ascending: false })
          .then(({ data }) => data || []),

        // 11. Evaluaciones B2B detalladas (evaluaciones_guias)
        supabase
          .from('evaluaciones_guias')
          .select('*')
          .order('created_at', { ascending: false })
          .then(({ data }) => data || []),

        // 12. Sincronización de solicitudes Marketplace
        syncSolicitudesFromSupabase(),

        // 13. Servicios de la Tienda
        fetchStoreServices({ onlyApproved: false }),

        // 14. Pagos B2B
        fetchB2BPayments({}),

        // 15. Turnos abiertos / SOS
        fetchOpenShifts({}),

        // 16. Solicitudes de apoyo logístico de guías
        fetchGuideSupportRequests({}),

        // 17. Alertas de seguridad de chat
        loadAdminSecurityAlerts(),

        // 18. Salas de chat y conteo de no leídos
        loadAdminChats(),
      ]);

      setReservas(resResult.status === 'fulfilled' ? resResult.value : []);

      if (syncMarketplaceResult.status === 'fulfilled') {
        try {
          processSlaEscalations();
          setSolicitudesMarketplaceAdmin(getSolicitudes());
          setCompaniesBillingAdmin(getCompaniesBillingSummary());
        } catch (errM6) {
          console.warn('Error procesando marketplace admin:', errM6);
        }
      } else {
        console.warn('Error cargando marketplace admin:', syncMarketplaceResult.reason);
      }

      const guiasData = guiasResult.status === 'fulfilled' ? guiasResult.value : [];
      const estData = estResult.status === 'fulfilled' ? estResult.value : [];
      setPostulacionesGuias((guiasData || []).map((g) => enrichProfileRecord(g, 'guia')));
      setPostulacionesEstudiantes((estData || []).map((e) => enrichProfileRecord(e, 'estudiante')));

      setRelatos(relatoResult.status === 'fulfilled' ? relatoResult.value : []);
      setComentarios(comResult.status === 'fulfilled' ? comResult.value : []);
      setManuales(manualesResult.status === 'fulfilled' ? manualesResult.value : []);
      setDisponibilidad(dispResult.status === 'fulfilled' ? dispResult.value : []);
      setEmpresas(empResult.status === 'fulfilled' ? empResult.value : []);
      setEmpresaUsuarios(empUsersResult.status === 'fulfilled' ? empUsersResult.value : []);
      setEvaluaciones(evResult.status === 'fulfilled' ? evResult.value : []);
      setEvaluacionesGuiasB2B(evGuiasResult.status === 'fulfilled' ? evGuiasResult.value : []);
      setPlatformReviewsAdmin(getPlatformReviews());

      if (storeServicesResult.status === 'fulfilled') {
        setTiendaServices(storeServicesResult.value || []);
      } else {
        console.warn('Error loading store services:', storeServicesResult.reason);
      }

      if (b2bPaymentsResult.status === 'fulfilled') {
        setB2bPayments(b2bPaymentsResult.value || []);
      } else {
        console.warn('Error loading B2B payments:', b2bPaymentsResult.reason);
      }

      const ordersMap = getServiceOrderMetaMap();
      setServiceOrdersList(Object.values(ordersMap));
      setGuideReviewsToCompanies(fetchGuideToCompanyReviews());
      setPlatformPayConfig(getPlatformPaymentConfig());

      if (openShiftsResult.status === 'fulfilled') {
        setOpenShiftsAdmin(openShiftsResult.value || []);
      } else {
        console.warn('Error loading open shifts:', openShiftsResult.reason);
      }

      if (supportRequestsResult.status === 'fulfilled') {
        setGuideSupportRequestsAdmin(supportRequestsResult.value || []);
      } else {
        console.warn('Error loading support requests:', supportRequestsResult.reason);
      }
    } catch (error) {
      console.error('Error fetching admin data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      fetchData();

      const adminRealtime = supabase
        .channel('admin-messaging-radar-realtime')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'chat_mensajes' },
          () => {
            loadAdminChats();
          }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'chats' },
          () => {
            loadAdminChats();
          }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'chat_security_alerts' },
          () => {
            loadAdminSecurityAlerts();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(adminRealtime);
      };
    }
  }, [isAuthenticated]);

  // Funciones operativas del Marketplace y Cobranza Semanal
  const refreshM6Admin = async () => {
    try {
      await syncSolicitudesFromSupabase();
      processSlaEscalations();
      setSolicitudesMarketplaceAdmin(getSolicitudes());
      setCompaniesBillingAdmin(getCompaniesBillingSummary());
    } catch (e) {
      console.warn('Error al refrescar marketplace admin:', e);
    }
  };

  const buildDemoMarketplaceExamples = () => {
    const todayMs = Date.now();
    const isoDay = (offsetDays) => new Date(todayMs + offsetDays * 86400000).toISOString().slice(0, 10);
    const nowIso = new Date(todayMs).toISOString();
    const plus8hIso = new Date(todayMs + 8 * 3600000).toISOString();
    const plus18hIso = new Date(todayMs + 18 * 3600000).toISOString();

    return [
      {
        id: 'DEMO-M6-1',
        folio: 'MKT-8401',
        created_at: new Date(todayMs - 14 * 3600000).toISOString(),
        updated_at: nowIso,
        tipo_servicio: 'circuito',
        modo_cobro: 'semanal',
        solicitante_tipo: 'empresa_registrada',
        empresa_id: null,
        empresa_nombre: 'Andes Trails DMC (Ejemplo B2B)',
        contacto_nombre: 'Camila Soto',
        email: 'operaciones@andestrails.cl',
        telefono: '+56 9 8234 5511',
        rut: '76.543.210-8',
        servicio_titulo: 'Circuito Multi-día Torres del Paine & Glaciar Grey',
        guia_id: null,
        guia_nombre_publico: '',
        guia_codigo: '',
        nivel_guia: 'senior',
        region: 'Magallanes',
        fechas: [isoDay(5), isoDay(6), isoDay(7)],
        hora_citacion: '07:30',
        punto_encuentro: 'Puerto Natales · Hotel Singular / Terminal',
        pax: 12,
        idioma: 'Inglés',
        briefing: 'Circuito W 3 días, incluye trekking Base Torres y navegación Grey. Guía senior bilingüe requerido.',
        precio: {
          precio_dia: 130000,
          dias: 3,
          subtotal: 390000,
          recargos: [],
          total_recargos: 0,
          total: 390000,
          fee_pct: 18,
          honorario_guia: 330508,
          fee_plataforma: 59492,
        },
        sla_expira_at: new Date(todayMs - 2 * 3600000).toISOString(),
        estado: 'escalada',
        pago: { estado: 'pendiente', metodo: null, auth: null, pagado_at: null },
        timeline: [
          {
            estado: 'solicitada',
            actor: 'Andes Trails DMC (Ejemplo B2B)',
            nota: 'Solicitud creada (3 días) · Modo de cobro: acumulado semanal.',
            at: new Date(todayMs - 14 * 3600000).toISOString(),
          },
          {
            estado: 'escalada',
            actor: 'Sistema',
            nota: 'El guía original no respondió dentro de 12 h (SLA). Escalada a Administración para asignar reemplazo.',
            at: new Date(todayMs - 2 * 3600000).toISOString(),
          },
        ],
      },
      {
        id: 'DEMO-M6-2',
        folio: 'MKT-8402',
        created_at: new Date(todayMs - 3 * 3600000).toISOString(),
        updated_at: nowIso,
        tipo_servicio: 'guiado',
        modo_cobro: 'semanal',
        solicitante_tipo: 'empresa_registrada',
        empresa_id: null,
        empresa_nombre: 'Turismo Patagonia Excursiones (Ejemplo B2B)',
        contacto_nombre: 'Carlos Mendoza',
        email: 'empresa@test.com',
        telefono: '+56 9 8765 4321',
        rut: '77.120.450-3',
        servicio_titulo: 'Full Day Cajón del Maipo & Embalse El Yeso',
        guia_id: postulacionesGuias[0]?.id || 'demo-guia-1',
        guia_nombre_publico: postulacionesGuias[0]
          ? `${postulacionesGuias[0].nombre_visual || postulacionesGuias[0].nombres} ${postulacionesGuias[0].apellido_visual || ''}`.trim()
          : 'Gabriel V.',
        guia_codigo: postulacionesGuias[0]?.codigo || 'PRO:7307D',
        nivel_guia: 'full',
        region: 'Metropolitana',
        fechas: [isoDay(3)],
        hora_citacion: '08:00',
        punto_encuentro: 'Hotel Marriott Las Condes · Lobby',
        pax: 8,
        idioma: 'Portugués',
        briefing: 'Grupo VIP de Brasil. Picnic en Embalse El Yeso y parada termal.',
        precio: {
          precio_dia: 110000,
          dias: 1,
          subtotal: 110000,
          recargos: [],
          total_recargos: 0,
          total: 110000,
          fee_pct: 18,
          honorario_guia: 93220,
          fee_plataforma: 16780,
        },
        sla_expira_at: plus8hIso,
        estado: 'solicitada',
        pago: { estado: 'pendiente', metodo: null, auth: null, pagado_at: null },
        timeline: [
          {
            estado: 'solicitada',
            actor: 'Turismo Patagonia Excursiones (Ejemplo B2B)',
            nota: 'Solicitud enviada al guía. SLA de aceptación 12 horas en curso.',
            at: new Date(todayMs - 3 * 3600000).toISOString(),
          },
        ],
      },
      {
        id: 'DEMO-M6-3',
        folio: 'MKT-8403',
        created_at: new Date(todayMs - 5 * 3600000).toISOString(),
        updated_at: nowIso,
        tipo_servicio: 'guiado',
        modo_cobro: 'anticipado',
        solicitante_tipo: 'empresa_no_registrada',
        empresa_id: null,
        empresa_nombre: 'Vina & Culture Tours (Cliente Nuevo Webpay)',
        contacto_nombre: 'Laura Echeverría',
        email: 'laura@vinaculture.com',
        telefono: '+56 9 9112 3344',
        rut: '',
        servicio_titulo: 'Ruta Enoturística Casablanca & Valparaíso Patrimonial',
        guia_id: postulacionesGuias[1]?.id || 'demo-guia-2',
        guia_nombre_publico: postulacionesGuias[1]
          ? `${postulacionesGuias[1].nombre_visual || postulacionesGuias[1].nombres} ${postulacionesGuias[1].apellido_visual || ''}`.trim()
          : 'Pablo B.',
        guia_codigo: postulacionesGuias[1]?.codigo || 'PRO:AF9F8',
        nivel_guia: 'full',
        region: 'Valparaíso',
        fechas: [isoDay(9)],
        hora_citacion: '09:00',
        punto_encuentro: 'Hotel Plaza San Francisco · Santiago',
        pax: 4,
        idioma: 'Inglés',
        briefing: 'Degustación en Viña Indómita + recorrido cerros Alegre y Concepción.',
        precio: {
          precio_dia: 95000,
          dias: 1,
          subtotal: 95000,
          recargos: [],
          total_recargos: 0,
          total: 95000,
          fee_pct: 18,
          honorario_guia: 80508,
          fee_plataforma: 14492,
        },
        contraoferta: {
          fecha_inicio: isoDay(10),
          fechas: [isoDay(10)],
          nota: 'Propongo mover 1 día al siguiente para operar jornada completa sin tope.',
        },
        sla_expira_at: plus18hIso,
        estado: 'contraoferta',
        pago: { estado: 'pendiente', metodo: 'webpay', auth: null, pagado_at: null },
        timeline: [
          {
            estado: 'solicitada',
            actor: 'Vina & Culture Tours',
            nota: 'Solicitud creada (1 día) · Pago anticipado Webpay.',
            at: new Date(todayMs - 5 * 3600000).toISOString(),
          },
          {
            estado: 'contraoferta',
            actor: 'Guía asignado',
            nota: 'Propone mover el servicio al día siguiente para mayor disponibilidad.',
            at: nowIso,
          },
        ],
      },
      {
        id: 'DEMO-M6-4',
        folio: 'MKT-8404',
        created_at: new Date(todayMs - 24 * 3600000).toISOString(),
        updated_at: nowIso,
        tipo_servicio: 'giras',
        modo_cobro: 'semanal',
        solicitante_tipo: 'empresa_registrada',
        empresa_id: null,
        empresa_nombre: 'Austral Expeditions B2B (Ejemplo)',
        contacto_nombre: 'Rodrigo Fuentes',
        email: 'trafico@australexpeditions.cl',
        telefono: '+56 9 7654 1122',
        rut: '76.998.120-5',
        servicio_titulo: 'Coordinación Gira de Estudios Sur de Chile (5 días)',
        guia_id: postulacionesEstudiantes[0]?.id || 'demo-est-1',
        guia_nombre_publico: postulacionesEstudiantes[0]
          ? `${postulacionesEstudiantes[0].nombre_visual || postulacionesEstudiantes[0].nombres} ${postulacionesEstudiantes[0].apellido_visual || ''}`.trim()
          : 'Lucas M.',
        guia_codigo: postulacionesEstudiantes[0]?.codigo || 'EST:JUN01',
        nivel_guia: 'junior',
        region: 'Los Lagos',
        fechas: [isoDay(12), isoDay(13), isoDay(14), isoDay(15), isoDay(16)],
        hora_citacion: '07:00',
        punto_encuentro: 'Aeropuerto Puerto Montt (PMC)',
        pax: 38,
        idioma: 'Español',
        briefing: 'Gira escolar Puerto Varas - Chiloé - Frutillar. Incluye coordinaciones hoteleras.',
        precio: {
          precio_dia: 90000,
          dias: 5,
          subtotal: 450000,
          recargos: [],
          total_recargos: 0,
          total: 450000,
          fee_pct: 18,
          honorario_guia: 381356,
          fee_plataforma: 68644,
        },
        sla_expira_at: nowIso,
        estado: 'confirmada',
        pago: { estado: 'pendiente', metodo: 'semanal', auth: null, pagado_at: null },
        timeline: [
          {
            estado: 'solicitada',
            actor: 'Austral Expeditions B2B',
            nota: 'Solicitud creada (5 días) · Cobro semanal acumulado.',
            at: new Date(todayMs - 24 * 3600000).toISOString(),
          },
          {
            estado: 'confirmada',
            actor: 'Sistema',
            nota: 'Guía aceptó. Servicio confirmado e integrado al cobro semanal del lunes.',
            at: new Date(todayMs - 20 * 3600000).toISOString(),
          },
        ],
      },
    ];
  };

  const handleLoadDemoMarketplaceRequests = () => {
    try {
      const demos = buildDemoMarketplaceExamples();
      const existing = getSolicitudes().filter((s) => !String(s.id || '').startsWith('DEMO-M6-'));
      const merged = [...demos, ...existing];
      localStorage.setItem('gc_m6_solicitudes_v1', JSON.stringify(merged));
      setSolicitudesMarketplaceAdmin(merged);
      setFiltroM6Estado('todas');
      addToast('✨ 4 ejemplos interactivos cargados en el Embudo Marketplace.', 'success');
    } catch (e) {
      console.error(e);
      addToast('No se pudieron cargar los ejemplos.', 'error');
    }
  };

  const handleClearDemoMarketplaceRequests = () => {
    try {
      const cleaned = getSolicitudes().filter((s) => !String(s.id || '').startsWith('DEMO-M6-'));
      localStorage.setItem('gc_m6_solicitudes_v1', JSON.stringify(cleaned));
      setSolicitudesMarketplaceAdmin(cleaned);
      addToast('🧹 Ejemplos de prueba quitados del embudo.', 'info');
    } catch (e) {
      console.error(e);
      addToast('Error al quitar los ejemplos.', 'error');
    }
  };

  const resolveGuideMetaForEval = (guiaId, tipoHint = '', fallbackName = '', fallbackCode = '') => {
    const gMatch = postulacionesGuias.find((x) => String(x.id) === String(guiaId));
    if (gMatch) {
      return {
        nombre: `${gMatch.nombres || ''} ${gMatch.apellidos || ''}`.trim() || fallbackName || 'Guía PRO',
        codigo: `PRO:${String(gMatch.id).substring(0, 5).toUpperCase()}`,
        tipo: 'guia',
      };
    }
    const eMatch = postulacionesEstudiantes.find((x) => String(x.id) === String(guiaId));
    if (eMatch) {
      return {
        nombre: `${eMatch.nombres || ''} ${eMatch.apellidos || ''}`.trim() || fallbackName || 'Guía Junior',
        codigo: `EST:${String(eMatch.id).substring(0, 5).toUpperCase()}`,
        tipo: 'estudiante',
      };
    }
    return {
      nombre: fallbackName || (tipoHint === 'estudiante' ? 'Estudiante / Junior' : 'Guía Desconocido'),
      codigo: fallbackCode || 'S/N',
      tipo: tipoHint || 'guia',
    };
  };

  const getUnifiedGuideEvaluations = () => {
    const legacyRows = (evaluaciones || []).map((ev) => {
      const gMeta = resolveGuideMetaForEval(ev.guia_id, ev.tipo_guia);
      const emp = empresas.find((x) => String(x.id) === String(ev.empresa_id));
      return {
        _sourceTable: 'evaluaciones_servicios',
        _rowKey: `srv-${ev.id}`,
        id: ev.id,
        guia_id: ev.guia_id,
        tipo_guia: gMeta.tipo,
        guiaNombre: gMeta.nombre,
        guiaCodigo: gMeta.codigo,
        empresa_id: ev.empresa_id,
        empresaNombre: emp ? emp.nombre_empresa : 'Agencia B2B',
        nombre_servicio: ev.nombre_servicio || 'Servicio Operativo B2B',
        fecha_servicio: ev.fecha_servicio || null,
        rating: Number(ev.estrellas || 5),
        dimensiones: null,
        badges: [],
        comentario: ev.comentario || '',
        createdAt: ev.created_at,
        raw: ev,
      };
    });

    const detailedRows = (evaluacionesGuiasB2B || []).map((ev) => {
      const gMeta = resolveGuideMetaForEval(ev.guia_id, '', ev.guia_nombre, ev.guia_codigo);
      const emp = empresas.find((x) => String(x.id) === String(ev.empresa_id));
      return {
        _sourceTable: 'evaluaciones_guias',
        _rowKey: `gui-${ev.id}`,
        id: ev.id,
        guia_id: ev.guia_id,
        tipo_guia: gMeta.tipo,
        guiaNombre: gMeta.nombre,
        guiaCodigo: gMeta.codigo,
        empresa_id: ev.empresa_id,
        empresaNombre: emp ? emp.nombre_empresa : (ev.autor_nombre || 'Cliente / Agencia B2B'),
        autorCargo: ev.autor_cargo || '',
        nombre_servicio: ev.nombre_servicio || 'Servicio Ejecutado B2B',
        fecha_servicio: ev.fecha_servicio || null,
        rating: Number(ev.promedio_general || 5),
        dimensiones: ev.nota_puntualidad
          ? {
              puntualidad: Number(ev.nota_puntualidad),
              conocimiento: Number(ev.nota_conocimiento || ev.promedio_general || 5),
              presentacion: Number(ev.nota_presentacion || ev.promedio_general || 5),
              manejo_grupo: Number(ev.nota_manejo_grupo || ev.promedio_general || 5),
            }
          : null,
        badges: Array.isArray(ev.badges) ? ev.badges : [],
        comentario: ev.comentario || '',
        createdAt: ev.created_at,
        raw: ev,
      };
    });

    return [...detailedRows, ...legacyRows].sort(
      (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );
  };

  const handleDeleteEvaluacionGuia = async (ev) => {
    if (!window.confirm(`¿Eliminar permanentemente esta evaluación de "${ev.guiaNombre}"?`)) return;
    setLoading(true);
    try {
      const { error } = await supabase
        .from(ev._sourceTable)
        .delete()
        .eq('id', ev.id);
      if (error) throw error;
      addToast('Evaluación eliminada correctamente.', 'info');
      fetchData();
    } catch (err) {
      console.error('Error eliminando evaluación:', err);
      addToast('No se pudo eliminar la evaluación: ' + (err.message || ''), 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleStartEditEvaluacion = (ev) => {
    setEditingEvalKey(ev._rowKey);
    setEditingEvalText(ev.comentario || '');
    setEditingEvalScore(Math.round(Number(ev.rating || 5)));
  };

  const handleSaveEditEvaluacion = async (ev) => {
    setLoading(true);
    try {
      const payload =
        ev._sourceTable === 'evaluaciones_servicios'
          ? { comentario: editingEvalText.trim() || null, estrellas: Number(editingEvalScore || 5) }
          : { comentario: editingEvalText.trim() || null, promedio_general: Number(editingEvalScore || 5) };
      const { error } = await supabase
        .from(ev._sourceTable)
        .update(payload)
        .eq('id', ev.id);
      if (error) throw error;
      setEditingEvalKey(null);
      setEditingEvalText('');
      addToast('Evaluación actualizada correctamente.', 'success');
      fetchData();
    } catch (err) {
      console.error('Error editando evaluación:', err);
      addToast('No se pudo actualizar la evaluación.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteGuideToCompanyReview = async (revId) => {
    if (!window.confirm('¿Eliminar esta evaluación interna confidencial hacia la empresa B2B?')) return;
    setLoading(true);
    try {
      const next = (guideReviewsToCompanies || []).filter((r) => String(r.id) !== String(revId));
      localStorage.setItem('gac_p4_eval_empresas_v1', JSON.stringify(next));
      setGuideReviewsToCompanies(next);
      try {
        await supabase.from('evaluaciones_empresas_internas').delete().eq('id', revId);
      } catch {
        // tolerar si solo existía en localStorage
      }
      addToast('Evaluación confidencial de empresa eliminada.', 'info');
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePlatformReview = (revId) => {
    if (!window.confirm('¿Eliminar esta reseña verificada e insignias del feed público?')) return;
    const next = (platformReviewsAdmin || []).filter((r) => String(r.id) !== String(revId));
    try {
      localStorage.setItem('gc_p7_platform_reviews_v1', JSON.stringify(next));
    } catch {
      // ignore
    }
    setPlatformReviewsAdmin(next);
    addToast('Reseña verificada eliminada.', 'info');
  };

  const handleCopyFeedbackLink = async (guiaId = '') => {
    const base = typeof window !== 'undefined' ? window.location.origin : 'https://www.guiaalacarta.cl';
    const url = guiaId ? `${base}/evaluar/${guiaId}` : `${base}/evaluar`;
    try {
      await navigator.clipboard.writeText(url);
      addToast(`🔗 Link de evaluación copiado: ${url}`, 'success');
    } catch {
      window.prompt('Copia este enlace público de evaluación:', url);
    }
  };

  const handleUpdateRadarExpiryDate = async (tableName, recordId, fieldName, nextDateValue, displayName = '') => {
    setLoading(true);
    try {
      const normalized = nextDateValue ? String(nextDateValue).slice(0, 10) : null;
      const { error } = await supabase
        .from(tableName)
        .update({ [fieldName]: normalized })
        .eq('id', recordId);
      if (error) throw error;
      addToast(
        normalized
          ? `📅 Fecha actualizada (${normalized}) para ${displayName || 'el profesional'}.`
          : `📅 Fecha quitada para ${displayName || 'el profesional'}.`,
        'success'
      );
      fetchData();
    } catch (err) {
      console.error('Error actualizando fecha de vencimiento:', err);
      addToast('No se pudo actualizar la fecha: ' + (err.message || ''), 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenTalentFromCompliance = (rec, startInEdit = false) => {
    const isEst = rec._isStudent || rec._table === 'postulaciones_estudiantes';
    setActiveTab('talento');
    setSubTab(isEst ? 'estudiantes' : 'guias');
    if (startInEdit) {
      startEditing(rec);
    } else {
      setExpandedId(rec.id);
      setEditingId(null);
    }
  };

  const inspectReservaMeta = (res) => {
    const com = String(res.comentarios || '');
    const solMatch = com.match(/SOL-[A-Z0-9]+/i);
    const isContacto =
      res.nivel_guia === 'Por definir' ||
      /Cargo:|Servicio:/i.test(com) && !solMatch;
    const isMarketplaceWizard = Boolean(solMatch);
    const originType = isContacto ? 'contacto' : isMarketplaceWizard ? 'wizard' : 'directo';
    const originLabel = isContacto
      ? '📩 Contacto / Alianza'
      : isMarketplaceWizard
        ? `⚡ Marketplace (${solMatch[0]})`
        : '🧭 Solicitud Web B2C';
    const nivelNorm = String(res.nivel_guia || 'full').toLowerCase();
    const suggestedTariff = nivelNorm.includes('senior')
      ? getSuggestedTariffByLevel('senior')
      : nivelNorm.includes('junior')
        ? getSuggestedTariffByLevel('junior')
        : getSuggestedTariffByLevel('full');

    return {
      originType,
      originLabel,
      solicitudFolio: solMatch ? solMatch[0] : null,
      suggestedTariff,
    };
  };

  const handleAssignGuideToB2CReserva = async () => {
    if (!assignB2CGuideModal?.reserva || !assignB2CGuideModal?.selectedGuideId) {
      addToast('Selecciona un guía verificado para asignar.', 'warning');
      return;
    }
    setLoading(true);
    try {
      const { reserva, selectedGuideId, tarifa } = assignB2CGuideModal;
      const gPro = postulacionesGuias.find((g) => String(g.id) === String(selectedGuideId));
      const gEst = !gPro ? postulacionesEstudiantes.find((e) => String(e.id) === String(selectedGuideId)) : null;
      const guide = gPro || gEst;
      if (!guide) {
        addToast('Guía seleccionado no encontrado.', 'error');
        return;
      }

      const tipoGuia = gEst ? 'estudiante' : 'guia';
      const nombreGuia = `${guide.nombres || ''} ${guide.apellidos || ''}`.trim() || guide.email;
      const codigoGuia = gEst
        ? `EST:${String(guide.id).substring(0, 5).toUpperCase()}`
        : `PRO:${String(guide.id).substring(0, 5).toUpperCase()}`;
      const fechaServicio = reserva.fecha_servicio
        ? String(reserva.fecha_servicio).slice(0, 10)
        : new Date().toISOString().slice(0, 10);

      let dispRowId = null;
      try {
        const { data: upserted } = await supabase
          .from('disponibilidad_guias')
          .upsert(
            {
              guia_id: guide.id,
              tipo_guia: tipoGuia,
              fecha: fechaServicio,
              estado: 'disponible',
              estado_bloqueo: 'bloqueado',
              nombre_servicio: reserva.destino || 'Reserva Web B2C',
              admin_notificado: true,
              estado_servicio: 'pendiente',
              nota_interna_admin: `Asignado desde Reserva Web B2C: ${reserva.empresa || reserva.contacto_nombre || 'Cliente'}`,
            },
            { onConflict: 'guia_id, fecha' }
          )
          .select('id')
          .single();
        dispRowId = upserted?.id || null;
      } catch {
        // continuar con actualización de reserva y orden local
      }

      await saveServiceOrderMeta(dispRowId || `b2c-res-${reserva.id}`, {
        disponibilidad_id: dispRowId || `b2c-res-${reserva.id}`,
        guia_id: guide.id,
        guia_nombre: nombreGuia,
        guia_codigo: codigoGuia,
        guia_nivel: gEst ? 'junior' : (guide.nivel || 'full'),
        empresa_nombre: reserva.empresa || reserva.contacto_nombre || 'Cliente Web B2C',
        fecha: fechaServicio,
        nombre_servicio: reserva.destino || 'Servicio Web B2C',
        cantidad_pax: Number(reserva.pax || 1),
        idioma_operacion: reserva.idioma || 'Español',
        observaciones_operativas: reserva.comentarios || '',
        tarifa_servicio: Number(tarifa || 78000),
        estado_pago_empresa: 'pendiente_pago',
      });

      const stampNota = `[Guía Asignado: ${nombreGuia} (${codigoGuia}) · Tarifa $${Number(tarifa || 78000).toLocaleString('es-CL')} CLP]`;
      const nextComments = String(reserva.comentarios || '').includes(codigoGuia)
        ? reserva.comentarios
        : [stampNota, reserva.comentarios].filter(Boolean).join('\n');

      const { error: resErr } = await supabase
        .from('reservas')
        .update({ estado: 'atendido', comentarios: nextComments })
        .eq('id', reserva.id);
      if (resErr) throw resErr;

      setAssignB2CGuideModal(null);
      addToast(`✅ Guía ${nombreGuia} (${codigoGuia}) asignado a la reserva B2C.`, 'success');
      fetchData();
    } catch (err) {
      console.error('Error asignando guía a reserva B2C:', err);
      addToast('No se pudo asignar el guía: ' + (err.message || ''), 'error');
    } finally {
      setLoading(false);
    }
  };

  const handlePublishB2CReservaAsOpenShift = async (res, esSos = false) => {
    const meta = inspectReservaMeta(res);
    setLoading(true);
    try {
      const fechaServicio = res.fecha_servicio
        ? String(res.fecha_servicio).slice(0, 10)
        : new Date(Date.now() + 86400000).toISOString().slice(0, 10);
      await createOpenShift({
        empresa_id: `b2c-${res.id}`,
        empresa_nombre: res.empresa || res.contacto_nombre || 'Cliente Web B2C',
        titulo_servicio: `${esSos ? '[S.O.S B2C] ' : '[Web B2C] '}${res.destino || 'Servicio de Guiado'}`,
        fecha_servicio: fechaServicio,
        hora_citacion: '08:30',
        punto_encuentro: res.destino || 'Por coordinar con cliente',
        region: res.destino || 'Metropolitana',
        idioma_requerido: res.idioma || 'Español',
        nivel_requerido: res.nivel_guia && res.nivel_guia !== 'Por definir' ? res.nivel_guia : 'Full',
        cantidad_pax: Number(res.pax || 1),
        tarifa_ofrecida: meta.suggestedTariff,
        es_sos: esSos,
        descripcion_operativa: `Contacto: ${res.contacto_nombre || 'Cliente'}. ${res.comentarios || ''}`.trim(),
      });
      await supabase.from('reservas').update({ estado: 'atendido' }).eq('id', res.id);
      addToast(
        esSos
          ? '🚨 Solicitud publicada como Alerta S.O.S en la Bolsa de Turnos.'
          : '📢 Solicitud publicada en la Bolsa de Turnos para postulación de guías.',
        'success'
      );
      fetchData();
    } catch (err) {
      console.error('Error publicando reserva B2C en Bolsa de Turnos:', err);
      addToast('No se pudo publicar en la Bolsa de Turnos.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleConvertReservaToEmpresaB2B = (res) => {
    const tempKey = 'GC-' + Math.random().toString(36).substring(2, 8).toUpperCase();
    const initObj = {
      nombre_empresa: res.empresa && res.empresa !== 'Sin nombre' ? res.empresa : (res.contacto_nombre || ''),
      email: res.email || '',
      password: tempKey,
      contacto_nombre: res.contacto_nombre || '',
      telefono: res.telefono || '',
      estado: 'activo',
      rut_empresa: '',
      razon_social: res.empresa && res.empresa !== 'Sin nombre' ? res.empresa : '',
      giro_comercial: 'Agencia de Viajes y Tour Operador',
      direccion_tributaria: '',
      email_facturacion: res.email || '',
      tipo_operador: 'Agencia de Viajes Nacional',
      region: '',
      ciudad: res.destino || '',
      sitio_web: '',
      descripcion: `Convertida desde Reserva Web B2C (${res.destino || 'Web'})`,
      habilitar_acuerdo_semanal: true,
    };
    setActiveTab('empresas');
    setExpandedId(null);
    setEditingId('new');
    setEditData(initObj);
    setEditInitialSnapshot(serializeEditState(initObj));
    addToast('🏢 Formulario pre-cargado para convertir al cliente en cuenta Empresa B2B.', 'info');
  };

  const handleAdminCancelSolicitudClick = async (solId) => {
    const motivo = window.prompt('Motivo de cancelación administrativa (opcional):', 'Cancelada por Administración');
    if (motivo === null) return;
    try {
      await adminCancelSolicitud(solId, motivo);
      await refreshM6Admin();
      addToast('Solicitud cancelada correctamente.', 'info');
    } catch (e) {
      console.error(e);
      addToast('Error al cancelar la solicitud.', 'error');
    }
  };

  const handleSetFakeTodayClick = () => {
    if (!fakeTodayInput) {
      setFakeToday(null);
    } else {
      setFakeToday(fakeTodayInput);
    }
    refreshM6Admin();
    addToast(fakeTodayInput ? `Fecha del sistema simulada: ${fakeTodayInput}` : 'Fecha restablecida a hoy', 'info');
  };

  const handleUnlockCompanyClick = (empresaId) => {
    const motivo = window.prompt('Motivo de la prórroga / desbloqueo (opcional):', 'Prórroga comercial autorizada');
    if (motivo === null) return;
    try {
      adminUnlockCompany(empresaId, 7, motivo);
      refreshM6Admin();
      addToast('Prórroga de 7 días otorgada a la empresa.', 'success');
    } catch (e) {
      console.error(e);
      addToast('Error al otorgar prórroga.', 'error');
    }
  };

  const handleRevokeUnlockClick = (empresaId) => {
    if (!window.confirm('¿Revocar la prórroga de esta empresa?')) return;
    try {
      adminRevokeUnlock(empresaId);
      refreshM6Admin();
      addToast('Prórroga revocada.', 'info');
    } catch (e) {
      console.error(e);
      addToast('Error al revocar prórroga.', 'error');
    }
  };

  const buildPaymentReminderText = (draft = {}, payCfg = platformPayConfig) => {
    const cleanName = String(draft.recipientName || '').trim() || 'equipo';
    const montoNum = Number(String(draft.montoClp || '').replace(/\D/g, '') || 0);
    const montoTxt = montoNum > 0 ? `$${montoNum.toLocaleString('es-CL')} CLP` : '';
    const conceptoTxt = String(draft.concepto || '').trim() || 'Servicios de Guiado B2B';

    const linesIntro = {
      datos_pago: `Hola ${cleanName},\n\nTe compartimos los datos oficiales de pago y recaudación de Guía a la Carta para gestionar: ${conceptoTxt}${montoTxt ? ` por un monto de ${montoTxt}` : ''}.`,
      recordatorio_semanal: `Hola ${cleanName},\n\nTe enviamos el recordatorio amistoso correspondiente al cierre semanal de servicios B2B (lunes a lunes) por ${conceptoTxt}${montoTxt ? ` (saldo en curso: ${montoTxt})` : ''}.\nRecuerda que cuentas con 3 días de gracia (hasta el jueves a las 23:59 hrs) para regularizar el pago antes de la suspensión preventiva de nuevas reservas.`,
      insistencia_mora: `Hola ${cleanName},\n\n🚨 AVISO DE REGULARIZACIÓN DE PAGO PENDIENTE: Registramos un saldo vencido correspondiente a ${conceptoTxt}${montoTxt ? ` por ${montoTxt}` : ''}.\nTe solicitamos gestionar la transferencia o el pago vía Webpay Plus a la brevedad y adjuntar el comprobante en tu Portal de Empresas B2B para evitar o levantar el bloqueo operativo de tu cuenta.`,
      solicitud_oc: `Hola ${cleanName},\n\nPara agilizar el proceso de facturación electrónica SII y la confirmación operativa de ${conceptoTxt}${montoTxt ? ` (${montoTxt})` : ''}, por favor adjunta tu Orden de Compra (OC) corporativa o comprobante de pago en Portal Empresas B2B → Finanzas y Pagos.`,
    };

    const bankBlock = [];
    if (payCfg?.habilitar_transferencia !== false) {
      bankBlock.push(
        '🏦 DATOS PARA TRANSFERENCIA BANCARIA:',
        `• Razón Social: ${payCfg.razon_social || 'Guía a la Carta SpA'}`,
        `• RUT: ${payCfg.rut_empresa || ''}`,
        `• Banco: ${payCfg.banco || ''}`,
        `• Tipo de Cuenta: ${payCfg.tipo_cuenta || 'Cuenta Corriente Corporativa'}`,
        `• N° de Cuenta: ${payCfg.numero_cuenta || ''}`,
        `• Email Finanzas: ${payCfg.email_finanzas || ''}`
      );
      if (payCfg.telefono_finanzas) {
        bankBlock.push(`• Teléfono / WhatsApp Finanzas: ${payCfg.telefono_finanzas}`);
      }
      if (payCfg.glosa_transferencia) {
        bankBlock.push(`• Glosa Sugerida: ${payCfg.glosa_transferencia}`);
      }
      if (payCfg.cuenta_secundaria_activa && payCfg.banco_secundario && payCfg.numero_cuenta_secundaria) {
        bankBlock.push(
          `• 2ª Cuenta Respaldo: ${payCfg.banco_secundario} (${payCfg.tipo_cuenta_secundaria || 'Cuenta Corriente'}) · N° ${payCfg.numero_cuenta_secundaria}`
        );
      }
    }

    const webpayBlock = [];
    if (payCfg?.habilitar_webpay !== false) {
      if (payCfg.link_pago_online) {
        webpayBlock.push(`💳 PAGO ONLINE WEBPAY: ${payCfg.link_pago_online}`);
      }
      if (payCfg.link_pago_alternativo) {
        webpayBlock.push(`🔗 LINK ALTERNATIVO: ${payCfg.link_pago_alternativo}`);
      }
    }

    const ctaFooter =
      draft.templateType === 'insistencia_mora'
        ? 'Una vez realizado el pago, sube tu comprobante en el Portal B2B o respóndenos por este mismo medio para habilitar tu cuenta de inmediato.\n\nSaludos,\nFinanzas · Guía a la Carta'
        : 'Una vez efectuado el abono, adjunta tu comprobante en el Portal B2B para validar la operación y emitir tu Factura Electrónica SII.\n\nSaludos cordiales,\nFinanzas · Guía a la Carta';

    return [
      linesIntro[draft.templateType] || linesIntro.datos_pago,
      bankBlock.length ? bankBlock.join('\n') : '',
      webpayBlock.length ? webpayBlock.join('\n') : '',
      ctaFooter,
    ]
      .filter(Boolean)
      .join('\n\n');
  };

  const findEmpresaRecordForBilling = (empresaId, empresaNombre) => {
    if (empresaId) {
      const byId = empresas.find((e) => String(e.id) === String(empresaId));
      if (byId) return byId;
    }
    if (empresaNombre) {
      const target = String(empresaNombre).trim().toLowerCase();
      return empresas.find((e) => String(e.nombre_empresa || '').trim().toLowerCase() === target) || null;
    }
    return null;
  };

  const openFinanzasSupportChat = async ({ actorTipo = 'empresa', actorId, actorNombre, filter }) => {
    try {
      setLoading(true);
      const room = await ensureSupportChat({
        actorTipo,
        actorId,
        actorNombre,
      });
      await loadAdminChats();
      if (room?.id) {
        setAdminActiveChatId(room.id);
      }
      setAdminChatFilter(filter || (actorTipo === 'empresa' ? 'soporte_empresa' : 'soporte_guia'));
      setActiveTab('mensajes');
    } catch (err) {
      console.error('Error abriendo chat de finanzas:', err);
      addToast('No se pudo abrir la conversación en Mensajería.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSendPaymentReminder = async ({
    empresaObj = null,
    actorTipo = 'empresa',
    actorId = null,
    emailTo = '',
    nameTo = '',
    messageText = '',
  }) => {
    const cleanMsg = String(messageText || '').trim();
    if (!cleanMsg) {
      addToast('Escribe o genera un mensaje antes de enviar.', 'warning');
      return false;
    }
    const resolvedActorId = actorId || empresaObj?.id || null;
    const resolvedName = nameTo || empresaObj?.nombre_empresa || 'Cliente';
    const resolvedEmail = String(emailTo || empresaObj?.email_facturacion || empresaObj?.email || '').trim();

    if (!resolvedActorId && !resolvedEmail) {
      addToast('Indica una empresa destinataria o un correo electrónico válido.', 'warning');
      return false;
    }

    const sentChannels = [];
    setLoading(true);
    try {
      if (resolvedActorId) {
        try {
          const room = await ensureSupportChat({
            actorTipo,
            actorId: resolvedActorId,
            actorNombre: resolvedName,
          });
          if (room?.id && !room.isDemo) {
            await supabase.from('chat_mensajes').insert([
              {
                chat_id: room.id,
                autor_tipo: 'admin',
                autor_nombre: 'Finanzas · Guía a la Carta',
                contenido: cleanMsg,
                leido_admin: true,
                leido_empresa: actorTipo === 'empresa' ? false : true,
                leido_guia: actorTipo === 'empresa' ? true : false,
              },
            ]);
            await updateChatLastMessage(room.id, cleanMsg);
            sentChannels.push(actorTipo === 'empresa' ? 'Chat B2B' : 'Chat Guía');
          }
        } catch {
          // continuar hacia EmailJS si falla el chat en DB
        }
      }

      if (resolvedEmail) {
        try {
          await emailService.send('notificacion_finanzas', {
            name: resolvedName,
            email: resolvedEmail,
            message: cleanMsg,
          });
          sentChannels.push(`Correo (${resolvedEmail})`);
        } catch (emailErr) {
          console.warn('Error enviando correo transaccional:', emailErr);
        }
      }

      await loadAdminChats();
      if (sentChannels.length > 0) {
        addToast(`✅ Mensaje enviado vía ${sentChannels.join(' y ')} a ${resolvedName}.`, 'success');
        return true;
      }
      addToast('⚠️ No se pudo confirmar entrega por Chat ni EmailJS. Usa WhatsApp o Mailto como respaldo.', 'warning');
      return false;
    } finally {
      setLoading(false);
    }
  };

  const handleInsistWeeklyDebtCompany = async (comp) => {
    const empRec = findEmpresaRecordForBilling(comp.empresa_id, comp.empresa_nombre);
    const montoObjetivo = comp.deuda_vencida > 0 ? comp.deuda_vencida : comp.deuda_total;
    const templateType = comp.bloqueada || comp.deuda_vencida > 0 ? 'insistencia_mora' : 'recordatorio_semanal';
    const msg = buildPaymentReminderText(
      {
        recipientName: empRec?.contacto_nombre || comp.empresa_nombre,
        montoClp: montoObjetivo,
        concepto: 'Estado de Cuenta Semanal B2B',
        templateType,
      },
      platformPayConfig
    );
    await handleSendPaymentReminder({
      empresaObj: empRec,
      actorTipo: 'empresa',
      actorId: empRec?.id || comp.empresa_id,
      emailTo: empRec?.email_facturacion || empRec?.email || comp.contacto_email || '',
      nameTo: comp.empresa_nombre || empRec?.nombre_empresa,
      messageText: msg,
    });
  };

  const handleBulkInsistAllDebtCompanies = async () => {
    const conDeuda = companiesBillingAdmin.filter((c) => Number(c.deuda_total || 0) > 0 || Number(c.deuda_vencida || 0) > 0);
    if (conDeuda.length === 0) {
      addToast('No hay empresas con deuda o saldo pendiente en este momento.', 'info');
      return;
    }
    if (!window.confirm(`¿Enviar recordatorio de pago por Correo y Chat B2B a ${conDeuda.length} empresa(s) con saldo pendiente?`)) {
      return;
    }
    let okCount = 0;
    for (const comp of conDeuda) {
      const ok = await handleInsistWeeklyDebtCompany(comp);
      if (ok) okCount += 1;
    }
    addToast(`📨 Campaña finalizada: recordatorios procesados para ${okCount} de ${conDeuda.length} empresa(s).`, 'success');
  };

  const handlePrepareCompanyInReminderCenter = (comp) => {
    const empRec = findEmpresaRecordForBilling(comp.empresa_id, comp.empresa_nombre);
    const montoObjetivo = comp.deuda_vencida > 0 ? comp.deuda_vencida : comp.deuda_total;
    const templateType = comp.bloqueada || comp.deuda_vencida > 0 ? 'insistencia_mora' : 'recordatorio_semanal';
    const nextDraft = {
      empresaId: empRec?.id || comp.empresa_id || '',
      recipientName: empRec?.nombre_empresa || comp.empresa_nombre || '',
      recipientEmail: empRec?.email_facturacion || empRec?.email || comp.contacto_email || '',
      recipientPhone: empRec?.telefono || comp.contacto_telefono || '',
      montoClp: montoObjetivo ? String(Math.round(montoObjetivo)) : '',
      concepto: 'Estado de Cuenta Semanal B2B',
      templateType,
      customMessage: '',
    };
    nextDraft.customMessage = buildPaymentReminderText(nextDraft, platformPayConfig);
    setPaymentReminderDraft(nextDraft);
    setFinanzasSubTab('cuenta_plataforma');
    addToast(`📨 Datos de "${nextDraft.recipientName}" cargados en el Centro de Insistencia.`, 'info');
  };

  const handleMarkWeeklyCyclePaidAdmin = async (comp, st, metodoArg = null, authArg = null) => {
    const chosenMetodo =
      metodoArg ||
      window.prompt(
        'Método de pago recibido (Transferencia Bancaria, Webpay Plus u Orden de Compra):',
        'Transferencia Bancaria'
      );
    if (chosenMetodo === null) return;
    const chosenAuth =
      authArg !== null
        ? authArg
        : window.prompt('N° de Operación / Folio / Código Auth (opcional):', `OP-${String(Date.now()).slice(-6)}`);
    if (chosenAuth === null) return;

    setLoading(true);
    try {
      await registerStatementPayment(comp.empresa_id, st.semana_id, {
        metodo: chosenMetodo || 'Transferencia Bancaria',
        auth: chosenAuth || `ADM-${String(Date.now()).slice(-5)}`,
        buyOrder: `CICLO-${st.semana_id}`,
        amount: st.total,
        empresaNombre: comp.empresa_nombre,
      });
      await refreshM6Admin();
      await fetchData();
      addToast(`✅ Ciclo ${st.inicio} → ${st.cierre} de "${comp.empresa_nombre}" marcado como PAGADO.`, 'success');
    } catch (err) {
      console.error('Error registrando pago ciclo semanal:', err);
      addToast(err.message || 'No se pudo registrar el pago del ciclo semanal.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handlePrintWeeklyStatementPdf = (comp, st) => {
    const empRec = findEmpresaRecordForBilling(comp.empresa_id, comp.empresa_nombre);
    const billing = resolveEmpresaBillingSummary({ empresa_id: comp.empresa_id, empresa_nombre: comp.empresa_nombre }, empRec);
    const esc = (s) =>
      String(s || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    const win = window.open('', '_blank', 'width=900,height=740');
    if (!win) {
      addToast('Permite las ventanas emergentes para imprimir o guardar el Estado de Cuenta PDF.', 'warning');
      return;
    }
    const itemsRowsHtml = (st.items || [])
      .map(
        (it) => `<tr>
          <td>${esc(it.fecha)}</td>
          <td>${esc(it.servicio)}</td>
          <td>${esc(it.guia || 'Guía Red')}</td>
          <td style="text-align:right;font-weight:700;">$${Number(it.monto || 0).toLocaleString('es-CL')} CLP</td>
        </tr>`
      )
      .join('');

    win.document.write(`<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Estado de Cuenta Semanal ${esc(comp.empresa_nombre)} (${esc(st.inicio)})</title>
  <style>
    body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 32px; line-height: 1.45; }
    .head { display: flex; justify-content: space-between; border-bottom: 2px solid #0E5B4C; padding-bottom: 14px; margin-bottom: 20px; }
    .brand { font-size: 20px; font-weight: 800; color: #0A3B31; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px; }
    .card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px 14px; background: #f8fafc; font-size: 13px; }
    .card h4 { margin: 0 0 6px; color: #0E5B4C; font-size: 12px; text-transform: uppercase; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 13px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
    th { background: #ecfdf5; color: #0A3B31; }
    .total-box { text-align: right; font-size: 18px; font-weight: 900; color: #0A3B31; margin-bottom: 18px; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="head">
    <div>
      <div class="brand">Guía a la Carta SpA</div>
      <div style="font-size:12px;color:#475569;">RUT ${esc(platformPayConfig.rut_empresa)} · ${esc(platformPayConfig.email_finanzas)}</div>
    </div>
    <div style="text-align:right;">
      <strong style="font-size:15px;">ESTADO DE CUENTA SEMANAL B2B (LUNES A LUNES)</strong><br/>
      <span style="font-size:12px;color:#475569;">Ciclo: ${esc(st.inicio)} al ${esc(st.cierre)} · Límite Gracia: ${esc(st.ultimo_dia_gracia)}</span>
    </div>
  </div>
  <div class="grid">
    <div class="card">
      <h4>Agencia / Cliente</h4>
      <div><strong>Empresa:</strong> ${esc(comp.empresa_nombre)}</div>
      <div><strong>Razón Social:</strong> ${esc(billing.razon_social)} · <strong>RUT:</strong> ${esc(billing.rut_empresa)}</div>
      <div><strong>Email DTE:</strong> ${esc(billing.email_facturacion || comp.contacto_email || '—')}</div>
      <div><strong>Estado del Ciclo:</strong> ${esc(st.estado?.toUpperCase())}</div>
    </div>
    <div class="card">
      <h4>Datos de Transferencia / Webpay</h4>
      <div><strong>Banco:</strong> ${esc(platformPayConfig.banco)} (${esc(platformPayConfig.tipo_cuenta)})</div>
      <div><strong>N° Cuenta:</strong> ${esc(platformPayConfig.numero_cuenta)} · <strong>RUT:</strong> ${esc(platformPayConfig.rut_empresa)}</div>
      <div><strong>Email Finanzas:</strong> ${esc(platformPayConfig.email_finanzas)}</div>
      <div><strong>Webpay:</strong> ${esc(platformPayConfig.link_pago_online || 'Disponible en Portal B2B')}</div>
    </div>
  </div>
  <table>
    <thead><tr><th>Fecha</th><th>Servicio / Ruta Guiada</th><th>Guía</th><th style="text-align:right;">Monto CLP</th></tr></thead>
    <tbody>${itemsRowsHtml}</tbody>
  </table>
  <div class="total-box">Total Ciclo Semanal: $${Number(st.total || 0).toLocaleString('es-CL')} CLP</div>
  <div class="no-print">
    <button onclick="window.print()" style="padding:10px 18px;background:#0E5B4C;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;">🖨️ Imprimir / Guardar PDF</button>
  </div>
</body>
</html>`);
    win.document.close();
  };

  const handleSaveManualWeeklyCharge = async () => {
    if (!String(newWeeklyChargeModal?.empresa_nombre || '').trim()) {
      addToast('Selecciona o ingresa el nombre de la empresa B2B.', 'warning');
      return;
    }
    if (!Number(newWeeklyChargeModal?.monto || 0)) {
      addToast('Ingresa un monto mayor a 0 CLP.', 'warning');
      return;
    }
    setLoading(true);
    try {
      const created = addManualWeeklyServiceCharge({
        empresa_id: newWeeklyChargeModal.empresa_id || `EMP-WK-${Date.now()}`,
        empresa_nombre: newWeeklyChargeModal.empresa_nombre,
        email: newWeeklyChargeModal.email || '',
        telefono: newWeeklyChargeModal.telefono || '',
        servicio_titulo: newWeeklyChargeModal.servicio_titulo || 'Servicio Guiado B2B',
        guia_nombre: newWeeklyChargeModal.guia_nombre || 'Guía Certificado',
        fecha: newWeeklyChargeModal.fecha || getToday(),
        monto: Number(newWeeklyChargeModal.monto || 78000),
      });
      await refreshM6Admin();
      setExpandedWeeklyCompanyId(String(created.empresa_id));
      setNewWeeklyChargeModal(null);
      addToast(`✅ Servicio imputado al convenio semanal de "${created.empresa_nombre}".`, 'success');
    } finally {
      setLoading(false);
    }
  };

  const handleNotifyB2BPaymentReceipt = async (pay) => {
    const empRec = findEmpresaRecordForBilling(pay.empresa_id, pay.empresa_nombre);
    const montoStr = `$${Number(pay.monto_total || 0).toLocaleString('es-CL')} CLP`;
    let msg = '';
    if (pay.estado_pago === 'observado') {
      msg = buildPaymentReminderText(
        {
          recipientName: empRec?.contacto_nombre || pay.empresa_nombre,
          montoClp: pay.monto_total,
          concepto: pay.concepto || 'Comprobante B2B Observado',
          templateType: 'datos_pago',
        },
        platformPayConfig
      );
      msg = `Hola ${empRec?.contacto_nombre || pay.empresa_nombre},\n\n⚠️ Tu comprobante por ${pay.concepto || 'servicios B2B'} (${montoStr}) presenta una observación de Finanzas:\n"${pay.observacion_admin || 'Favor verificar monto, N° de operación o adjuntar respaldo legible.'}"\n\nPor favor regulariza o vuelve a subir el comprobante en Portal Empresas B2B.\n\n` + msg.split('\n\n').slice(1).join('\n\n');
    } else if (pay.estado_pago === 'pagado_verificado') {
      msg = `Hola ${empRec?.contacto_nombre || pay.empresa_nombre},\n\n✅ Confirmamos la validación exitosa de tu pago por ${pay.concepto || 'servicios B2B'} (${montoStr}).\n${pay.factura_sii_numero ? `• N° Factura Electrónica SII: ${pay.factura_sii_numero}\n` : ''}Tu comprobante y documento tributario ya se encuentran disponibles en Portal Empresas B2B → Finanzas y Pagos.\n\nSaludos,\nFinanzas · Guía a la Carta`;
    } else {
      msg = `Hola ${empRec?.contacto_nombre || pay.empresa_nombre},\n\nAcusamos recibo de tu comprobante en revisión por ${pay.concepto || 'servicios B2B'} (${montoStr}). Nuestro equipo validará el abono y cargará tu Factura SII a la brevedad.`;
    }
    await handleSendPaymentReminder({
      empresaObj: empRec,
      actorTipo: 'empresa',
      actorId: empRec?.id || pay.empresa_id,
      emailTo: empRec?.email_facturacion || empRec?.email || '',
      nameTo: pay.empresa_nombre || empRec?.nombre_empresa,
      messageText: msg,
    });
  };

  const resolveEmpresaBillingSummary = (pay = {}, empRec = null) => {
    const lsBilling = getCompanyBillingProfile(pay.empresa_id || empRec?.id || '', empRec || {});
    const mergedEmp = empRec ? getMergedEmpresaData(empRec) : {};
    return {
      razon_social:
        mergedEmp.razon_social ||
        lsBilling?.nombre_empresa ||
        pay.empresa_nombre ||
        'Sin Razón Social',
      rut_empresa:
        pay.rut_empresa ||
        mergedEmp.rut_empresa ||
        lsBilling?.rut_empresa ||
        'Sin RUT',
      giro_comercial:
        mergedEmp.giro_comercial ||
        lsBilling?.giro_empresa ||
        'Agencia de Viajes y Turismo',
      direccion_tributaria:
        mergedEmp.direccion_tributaria ||
        lsBilling?.direccion_facturacion ||
        'Sin dirección tributaria registrada',
      email_facturacion:
        mergedEmp.email_facturacion ||
        lsBilling?.email_facturacion ||
        mergedEmp.email ||
        'Sin correo DTE',
      telefono:
        mergedEmp.telefono ||
        lsBilling?.telefono_operaciones ||
        '',
    };
  };

  const handleCopyCompanySiiBillingBlock = async (pay, empRec = null) => {
    const billing = resolveEmpresaBillingSummary(pay, empRec);
    const tax = computeSiiTaxBreakdown(pay.monto_total, pay.tipo_dte_sii);
    const text = [
      '=== FICHA TRIBUTARIA PARA EMISIÓN DTE EN SII.CL ===',
      `Razón Social: ${billing.razon_social}`,
      `RUT Receptor: ${billing.rut_empresa}`,
      `Giro Comercial: ${billing.giro_comercial}`,
      `Dirección Tributaria: ${billing.direccion_tributaria}`,
      `Email Receptor DTE: ${billing.email_facturacion}`,
      '--- DETALLE FACTURACIÓN ---',
      `Tipo DTE: ${pay.tipo_dte_sii || 'Factura Electrónica Afecta (19% IVA)'}`,
      `Glosa / Concepto: ${pay.concepto || 'Servicios de Guiado Turístico B2B'}`,
      `Referencia Pago / OC: ${pay.metodo_pago || ''} · N° ${pay.numero_operacion || 'S/N'}`,
      `Monto Neto: $${tax.neto.toLocaleString('es-CL')} CLP`,
      `IVA (19%): $${tax.iva.toLocaleString('es-CL')} CLP`,
      `Monto Total: $${tax.total.toLocaleString('es-CL')} CLP`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      addToast('📋 Ficha Tributaria SII copiada lista para facturar en sii.cl.', 'success');
    } catch {
      addToast('No se pudo copiar automáticamente al portapapeles.', 'warning');
    }
  };

  const handlePrintB2BPaymentVoucher = (pay, empRec = null) => {
    const billing = resolveEmpresaBillingSummary(pay, empRec);
    const tax = computeSiiTaxBreakdown(pay.monto_total, pay.tipo_dte_sii);
    const esc = (s) =>
      String(s || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    const win = window.open('', '_blank', 'width=880,height=720');
    if (!win) {
      addToast('Permite las ventanas emergentes para imprimir o guardar el voucher en PDF.', 'warning');
      return;
    }
    win.document.write(`<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Comprobante B2B ${esc(pay.factura_sii_numero || pay.numero_operacion || pay.id)}</title>
  <style>
    body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 32px; line-height: 1.45; }
    .head { display: flex; justify-content: space-between; border-bottom: 2px solid #0E5B4C; padding-bottom: 14px; margin-bottom: 20px; }
    .brand { font-size: 20px; font-weight: 800; color: #0A3B31; }
    .box-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px; }
    .box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px 14px; background: #f8fafc; font-size: 13px; }
    .box h4 { margin: 0 0 8px; color: #0E5B4C; font-size: 13px; text-transform: uppercase; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 13px; }
    th, td { border: 1px solid #cbd5e1; padding: 9px 10px; text-align: left; }
    th { background: #ecfdf5; color: #0A3B31; }
    .totals { width: 280px; margin-left: auto; font-size: 14px; }
    .totals div { display: flex; justify-content: space-between; padding: 5px 0; border-bottom: 1px solid #e2e8f0; }
    .totals .grand { font-weight: 800; font-size: 16px; color: #0A3B31; border-bottom: 2px solid #0E5B4C; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="head">
    <div>
      <div class="brand">Guía a la Carta SpA</div>
      <div style="font-size:12px;color:#475569;">RUT ${esc(platformPayConfig.rut_empresa || '77.845.920-5')} · ${esc(platformPayConfig.email_finanzas || 'finanzas@guiaalacarta.cl')}</div>
    </div>
    <div style="text-align:right;">
      <strong style="font-size:15px;">LIQUIDACIÓN DE PAGO & FACTURACIÓN B2B</strong><br/>
      <span style="font-size:12px;color:#475569;">Ref: ${esc(pay.id)} · Emisión: ${new Date().toLocaleDateString('es-CL')}</span>
    </div>
  </div>
  <div class="box-grid">
    <div class="box">
      <h4>Cliente / Receptor SII</h4>
      <div><strong>Razón Social:</strong> ${esc(billing.razon_social)}</div>
      <div><strong>RUT:</strong> ${esc(billing.rut_empresa)}</div>
      <div><strong>Giro:</strong> ${esc(billing.giro_comercial)}</div>
      <div><strong>Dirección:</strong> ${esc(billing.direccion_tributaria)}</div>
      <div><strong>Email DTE:</strong> ${esc(billing.email_facturacion)}</div>
    </div>
    <div class="box">
      <h4>Respaldo Operación & SII</h4>
      <div><strong>Estado Pago:</strong> ${esc(pay.estado_pago === 'pagado_verificado' ? 'VALIDADO Y VERIFICADO' : pay.estado_pago === 'observado' ? 'OBSERVADO' : 'EN REVISIÓN')}</div>
      <div><strong>Método:</strong> ${esc(pay.metodo_pago)}</div>
      <div><strong>N° Operación / OC:</strong> ${esc(pay.numero_operacion || 'S/N')}</div>
      <div><strong>Tipo DTE:</strong> ${esc(pay.tipo_dte_sii || 'Factura Electrónica Afecta (19% IVA)')}</div>
      <div><strong>Folio Factura SII:</strong> ${esc(pay.factura_sii_numero || 'Pendiente de emisión')}</div>
    </div>
  </div>
  <table>
    <thead><tr><th>Concepto del Servicio</th><th>Glosa / Observaciones</th><th>Total CLP</th></tr></thead>
    <tbody><tr><td>${esc(pay.concepto)}</td><td>${esc(pay.notas_empresa || pay.observacion_admin || '—')}</td><td>$${tax.total.toLocaleString('es-CL')} CLP</td></tr></tbody>
  </table>
  <div class="totals">
    <div><span>Monto Neto Ref.</span><strong>$${tax.neto.toLocaleString('es-CL')}</strong></div>
    <div><span>${tax.isExenta ? 'Exento IVA' : 'IVA (19%)'}</span><strong>$${tax.iva.toLocaleString('es-CL')}</strong></div>
    <div class="grand"><span>Total Pagado</span><span>$${tax.total.toLocaleString('es-CL')} CLP</span></div>
  </div>
  <div class="no-print" style="margin-top:24px;">
    <button onclick="window.print()" style="padding:10px 18px;background:#0E5B4C;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;">🖨️ Imprimir / Guardar como PDF</button>
  </div>
</body>
</html>`);
    win.document.close();
  };

  const handleStartEditB2BPayment = (pay, presetStatus = null) => {
    setEditingB2BPaymentId(pay.id);
    setB2bPaymentDraft({
      id: pay.id,
      empresa_id: pay.empresa_id || '',
      empresa_nombre: pay.empresa_nombre || '',
      rut_empresa: pay.rut_empresa || '',
      concepto: pay.concepto || '',
      monto_total: Number(pay.monto_total || 0),
      metodo_pago: pay.metodo_pago || 'Transferencia Bancaria',
      numero_operacion: pay.numero_operacion || '',
      notas_empresa: pay.notas_empresa || '',
      estado_pago: presetStatus || pay.estado_pago || 'comprobante_enviado',
      tipo_dte_sii: pay.tipo_dte_sii || 'Factura Electrónica Afecta (19% IVA)',
      factura_sii_numero: pay.factura_sii_numero || '',
      factura_sii_fecha: pay.factura_sii_fecha || new Date().toISOString().slice(0, 10),
      factura_sii_url: pay.factura_sii_url || '',
      comprobante_url: pay.comprobante_url || '',
      comprobante_nombre: pay.comprobante_nombre || '',
      observacion_admin: pay.observacion_admin || '',
      file_factura_sii: null,
      file_comprobante: null,
      notificar_cliente: presetStatus === 'pagado_verificado' || presetStatus === 'observado',
    });
  };

  const handleOpenNewB2BPayment = () => {
    if (editingB2BPaymentId === 'new') {
      setEditingB2BPaymentId(null);
      setB2bPaymentDraft({});
      return;
    }
    setEditingB2BPaymentId('new');
    setB2bPaymentDraft({
      empresa_id: '',
      empresa_nombre: '',
      rut_empresa: '',
      concepto: 'Pago de Servicios Operativos B2B',
      monto_total: 78000,
      metodo_pago: 'Transferencia Bancaria',
      numero_operacion: '',
      notas_empresa: '',
      estado_pago: 'pagado_verificado',
      tipo_dte_sii: 'Factura Electrónica Afecta (19% IVA)',
      factura_sii_numero: '',
      factura_sii_fecha: new Date().toISOString().slice(0, 10),
      factura_sii_url: '',
      comprobante_url: '',
      comprobante_nombre: '',
      observacion_admin: '',
      file_factura_sii: null,
      file_comprobante: null,
      notificar_cliente: false,
    });
  };

  const handleSaveB2BPaymentAdmin = async () => {
    if (!String(b2bPaymentDraft.empresa_nombre || '').trim()) {
      addToast('Selecciona o ingresa el nombre de la empresa B2B.', 'warning');
      return;
    }
    setLoading(true);
    try {
      let comprobanteUrl = b2bPaymentDraft.comprobante_url || '';
      let comprobanteNombre = b2bPaymentDraft.comprobante_nombre || '';
      if (b2bPaymentDraft.file_comprobante instanceof File) {
        comprobanteNombre = b2bPaymentDraft.file_comprobante.name;
        comprobanteUrl = await uploadOperationsDocument(b2bPaymentDraft.file_comprobante, 'comprobantes_b2b');
      }

      let facturaPdfUrl = b2bPaymentDraft.factura_sii_url || '';
      if (b2bPaymentDraft.file_factura_sii instanceof File) {
        facturaPdfUrl = await uploadOperationsDocument(b2bPaymentDraft.file_factura_sii, 'facturas_sii');
      }

      let savedPay = null;
      if (editingB2BPaymentId === 'new') {
        const created = await createB2BPaymentReceipt({
          empresa_id: b2bPaymentDraft.empresa_id || `manual-${Date.now()}`,
          empresa_nombre: b2bPaymentDraft.empresa_nombre,
          rut_empresa: b2bPaymentDraft.rut_empresa || '',
          reserva_ids: [],
          concepto: b2bPaymentDraft.concepto || 'Pago de Servicios Operativos B2B',
          monto_total: Number(b2bPaymentDraft.monto_total || 0),
          metodo_pago: b2bPaymentDraft.metodo_pago || 'Transferencia Bancaria',
          numero_operacion: b2bPaymentDraft.numero_operacion || '',
          comprobante_url: comprobanteUrl,
          comprobante_nombre: comprobanteNombre,
          notas_empresa: b2bPaymentDraft.notas_empresa || '',
        });
        savedPay = await updateB2BPaymentStatusAdmin(created.id, {
          estado_pago: b2bPaymentDraft.estado_pago || 'pagado_verificado',
          observacion_admin: b2bPaymentDraft.observacion_admin || '',
          tipo_dte_sii: b2bPaymentDraft.tipo_dte_sii || 'Factura Electrónica Afecta (19% IVA)',
          factura_sii_numero: b2bPaymentDraft.factura_sii_numero || '',
          factura_sii_fecha: b2bPaymentDraft.factura_sii_fecha || '',
          factura_sii_url: facturaPdfUrl,
        });
      } else {
        savedPay = await updateB2BPaymentStatusAdmin(editingB2BPaymentId, {
          empresa_id: b2bPaymentDraft.empresa_id,
          empresa_nombre: b2bPaymentDraft.empresa_nombre,
          rut_empresa: b2bPaymentDraft.rut_empresa,
          concepto: b2bPaymentDraft.concepto,
          monto_total: Number(b2bPaymentDraft.monto_total || 0),
          metodo_pago: b2bPaymentDraft.metodo_pago,
          numero_operacion: b2bPaymentDraft.numero_operacion,
          notas_empresa: b2bPaymentDraft.notas_empresa,
          estado_pago: b2bPaymentDraft.estado_pago,
          observacion_admin: b2bPaymentDraft.observacion_admin,
          tipo_dte_sii: b2bPaymentDraft.tipo_dte_sii,
          factura_sii_numero: b2bPaymentDraft.factura_sii_numero,
          factura_sii_fecha: b2bPaymentDraft.factura_sii_fecha,
          factura_sii_url: facturaPdfUrl,
          comprobante_url: comprobanteUrl,
          comprobante_nombre: comprobanteNombre,
        });
      }

      if (b2bPaymentDraft.notificar_cliente && savedPay) {
        await handleNotifyB2BPaymentReceipt(savedPay);
      }

      if (
        previewB2BReceiptModal &&
        savedPay &&
        String((previewB2BReceiptModal.pay || previewB2BReceiptModal).id) === String(savedPay.id)
      ) {
        setPreviewB2BReceiptModal(savedPay);
      }
      setEditingB2BPaymentId(null);
      setB2bPaymentDraft({});
      await fetchData();
      addToast(
        editingB2BPaymentId === 'new'
          ? '✅ Pago B2B y datos de Factura SII registrados.'
          : '✅ Comprobante y Factura SII actualizados correctamente.',
        'success'
      );
    } catch (err) {
      console.error('Error guardando pago B2B:', err);
      addToast('No se pudo guardar el comprobante B2B.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleLoadSampleB2BPayments = async () => {
    const alreadyHas = b2bPayments.some((p) => ['TBK-882419', 'OC-2026-441'].includes(p.numero_operacion));
    if (alreadyHas) {
      addToast('Los comprobantes de ejemplo contables ya están cargados.', 'info');
      return;
    }
    setLoading(true);
    try {
      const s1 = await createB2BPaymentReceipt({
        empresa_id: 'demo-empresa-wp',
        empresa_nombre: 'Viña & Culture Tours Chile',
        rut_empresa: '76.912.340-4',
        reserva_ids: [],
        concepto: 'Liquidación Semanal #42 · 2 Tours Privados Casablanca',
        monto_total: 185640,
        metodo_pago: 'Pago Online Webpay / Flow',
        numero_operacion: 'TBK-882419',
        comprobante_url: '/logo.webp',
        comprobante_nombre: 'voucher_webpay_882419.png',
        notas_empresa: 'Pago realizado con tarjeta corporativa. Emitir Factura Afecta.',
      });
      await updateB2BPaymentStatusAdmin(s1.id, {
        estado_pago: 'pagado_verificado',
        tipo_dte_sii: 'Factura Electrónica Afecta (19% IVA)',
        factura_sii_numero: 'FE-1088',
        factura_sii_fecha: new Date().toISOString().slice(0, 10),
        observacion_admin: 'Abono conciliado en cartola Transbank.',
      });

      const s2 = await createB2BPaymentReceipt({
        empresa_id: 'demo-empresa-oc',
        empresa_nombre: 'Patagonia Summit Expediciones Ltda.',
        rut_empresa: '77.120.890-K',
        reserva_ids: [],
        concepto: 'Orden de Compra · Expedición Torres del Paine Grupo 12 Pax',
        monto_total: 294000,
        metodo_pago: 'Orden de Compra (OC)',
        numero_operacion: 'OC-2026-441',
        comprobante_url: '/logo.webp',
        comprobante_nombre: 'oc_2026_441.pdf',
        notas_empresa: 'Pago programado a 3 días contra recepción de Factura.',
      });
      await updateB2BPaymentStatusAdmin(s2.id, {
        estado_pago: 'observado',
        observacion_admin: 'Falta adjuntar timbre de Orden de Compra aprobada y confirmar monto con horas extra.',
      });

      await fetchData();
      addToast('🧪 Se cargaron 2 ejemplos contables (Webpay Verificado + OC Observada).', 'success');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteB2BPaymentAdmin = async (pay) => {
    if (!window.confirm(`¿Eliminar permanentemente el registro de pago "${pay.concepto}" (${pay.empresa_nombre})?`)) {
      return;
    }
    setLoading(true);
    try {
      await deleteB2BPaymentAdmin(pay.id);
      setB2bPayments((prev) => prev.filter((p) => String(p.id) !== String(pay.id)));
      if (
        previewB2BReceiptModal &&
        String((previewB2BReceiptModal.pay || previewB2BReceiptModal).id) === String(pay.id)
      ) {
        setPreviewB2BReceiptModal(null);
      }
      addToast('Comprobante eliminado del libro contable.', 'info');
    } finally {
      setLoading(false);
    }
  };

  const handleInsistGuideBoletaOrBank = async (ord, guideRec, bankInfo) => {
    const missingItems = [];
    if (!ord.boleta_sii_url) {
      missingItems.push('• Subir tu Boleta de Honorarios SII en PDF desde Panel del Guía → Mis Órdenes y Liquidaciones');
    }
    if (!bankInfo?.isComplete && !bankInfo?.numeroCuenta) {
      missingItems.push('• Completar tus Datos Bancarios (Banco, Tipo/N° de Cuenta y RUT) en Mi Perfil → Liquidaciones');
    }
    const montoTxt = `$${Number(ord.tarifa_servicio || 78000).toLocaleString('es-CL')} CLP`;
    const msg =
      missingItems.length > 0
        ? `Hola ${ord.guia_nombre || guideRec?.nombres || 'guía'},\n\nPara proceder con la transferencia de tus honorarios (${montoTxt}) por el servicio "${ord.nombre_servicio || 'Operación B2B'}" (${ord.fecha || ''}), necesitamos que completes a la brevedad:\n\n${missingItems.join('\n')}\n\nUna vez cargado, Administración validará y realizará el pago.\n\nSaludos,\nFinanzas · Guía a la Carta`
        : ord.estado_pago_guia === 'pagado'
          ? `Hola ${ord.guia_nombre || guideRec?.nombres || 'guía'},\n\n✅ Te confirmamos que tus honorarios por "${ord.nombre_servicio || 'Operación B2B'}" (${ord.fecha || ''}) por ${montoTxt} ya figuran liquidados y pagados.\n\nSaludos,\nFinanzas · Guía a la Carta`
          : `Hola ${ord.guia_nombre || guideRec?.nombres || 'guía'},\n\nConfirmamos recepción de tu Boleta SII y datos bancarios para el servicio "${ord.nombre_servicio || 'Operación B2B'}" (${montoTxt}). Tu liquidación se encuentra en cola de transferencia.\n\nSaludos,\nFinanzas · Guía a la Carta`;

    const isEst = Boolean(guideRec?._isStudent || String(ord.guia_codigo || '').startsWith('EST:'));
    await handleSendPaymentReminder({
      empresaObj: null,
      actorTipo: isEst ? 'estudiante' : 'guia',
      actorId: guideRec?.id || ord.guia_id,
      emailTo: bankInfo?.emailPagos || guideRec?.email || ord.guia_email || '',
      nameTo: ord.guia_nombre || `${guideRec?.nombres || ''} ${guideRec?.apellidos || ''}`.trim() || 'Guía',
      messageText: msg,
    });
  };

  const handleConfirmAssignGuide = async () => {
    if (!assignGuideModal?.solId || !assignGuideModal?.guiaId) {
      addToast('Selecciona un guía para asignar.', 'error');
      return;
    }
    setLoading(true);
    try {
      const gPro = postulacionesGuias.find((g) => String(g.id) === String(assignGuideModal.guiaId));
      const gEst = !gPro
        ? postulacionesEstudiantes.find((e) => String(e.id) === String(assignGuideModal.guiaId))
        : null;
      const selectedGuia = gPro || gEst;
      if (!selectedGuia) {
        addToast('No se encontró el guía seleccionado.', 'error');
        return;
      }
      const tipoGuia = gEst ? 'estudiante' : 'guia';
      const codigoGuia =
        selectedGuia.codigo ||
        `${gEst ? 'EST' : 'PRO'}:${String(selectedGuia.id).substring(0, 5).toUpperCase()}`;
      const nombrePublico =
        `${selectedGuia.nombre_visual || selectedGuia.nombres || ''} ${selectedGuia.apellido_visual || selectedGuia.apellidos || ''}`.trim() ||
        selectedGuia.email;

      const updatedSol = await adminAssignGuide(assignGuideModal.solId, {
        id: selectedGuia.id,
        nombre_publico: nombrePublico,
        codigo: codigoGuia,
        nivel: gEst ? 'junior' : selectedGuia.nivel || 'full',
      });

      // Sincronizar bloqueo en disponibilidad_guias si la solicitud está confirmada y asociada a una empresa registrada
      if (updatedSol?.estado === 'confirmada' && updatedSol?.empresa_id && Array.isArray(updatedSol.fechas)) {
        const perDay = Math.round(
          Number(updatedSol.precio?.total || 0) / Math.max(1, updatedSol.fechas.length)
        );
        for (const fecha of updatedSol.fechas) {
          try {
            await supabase.from('disponibilidad_guias').upsert(
              {
                guia_id: selectedGuia.id,
                tipo_guia: tipoGuia,
                fecha,
                estado: 'disponible',
                estado_bloqueo: 'bloqueado',
                bloqueado_por: updatedSol.empresa_id,
                nombre_servicio: updatedSol.servicio_titulo || 'Servicio B2B',
                admin_notificado: true,
                estado_servicio: 'pendiente',
                nota_interna_admin: `Asignado desde Admin · Solicitud ${updatedSol.id}`,
                tarifa_servicio: perDay,
              },
              { onConflict: 'guia_id, fecha' }
            );
          } catch (dispErr) {
            console.warn('No se pudo bloquear fecha en disponibilidad_guias:', fecha, dispErr);
          }
        }
      }

      refreshM6Admin();
      setAssignGuideModal(null);
      addToast(`Guía ${nombrePublico} (${codigoGuia}) asignado exitosamente a la solicitud.`, 'success');
      fetchData();
    } catch (e) {
      console.error(e);
      addToast('Error al asignar el guía.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminCreateCompanySolicitud = async ({
    empresa,
    guide,
    modoAsignacion,
    bloquearAgenda,
    crearChatOperativo,
    data,
  }) => {
    if (!empresa?.id) {
      addToast('Selecciona una empresa registrada.', 'error');
      return;
    }
    setLoading(true);
    try {
      const sol = await adminCreateCompanySolicitud(data, {
        empresa,
        guide: guide
          ? {
              id: guide.id,
              nombre_publico: guide.nombrePublico,
              codigo: guide.codigo,
              nivel: guide.nivel,
            }
          : null,
        modoAsignacion,
        actor: 'Administración',
      });

      // Bloquear fechas en disponibilidad_guias cuando se confirma y asigna guía manualmente
      if (bloquearAgenda && guide?.id && Array.isArray(sol.fechas) && sol.fechas.length > 0) {
        const perDay = Math.round(Number(sol.precio?.total || 0) / Math.max(1, sol.fechas.length));
        for (const fecha of sol.fechas) {
          try {
            await supabase.from('disponibilidad_guias').upsert(
              {
                guia_id: guide.id,
                tipo_guia: guide.tipoGuia || (guide.isStudent ? 'estudiante' : 'guia'),
                fecha,
                estado: 'disponible',
                estado_bloqueo: 'bloqueado',
                bloqueado_por: empresa.id,
                nombre_servicio: sol.servicio_titulo || 'Servicio B2B',
                admin_notificado: true,
                estado_servicio: 'pendiente',
                nota_interna_admin: `Agendado desde Admin · Solicitud ${sol.id}`,
                tarifa_servicio: perDay,
              },
              { onConflict: 'guia_id, fecha' }
            );
          } catch (dispErr) {
            console.warn('No se pudo bloquear fecha en disponibilidad_guias:', fecha, dispErr);
          }
        }
      }

      // Crear/vincular sala de chat operativo Empresa <-> Guía si corresponde
      if (crearChatOperativo && guide?.id) {
        try {
          await ensureOperationChat({
            empresaId: empresa.id,
            empresaNombre: empresa.nombre_empresa,
            guiaId: guide.id,
            guiaNombre: guide.nombreCompleto || guide.nombrePublico,
            tipoGuia: guide.tipoGuia || (guide.isStudent ? 'estudiante' : 'guia'),
            nombreServicio: sol.servicio_titulo || 'Servicio B2B',
            fechaServicio: sol.fechas?.[0] || data.fecha_inicio,
          });
        } catch (chatErr) {
          console.warn('No se pudo crear chat operativo:', chatErr);
        }
      }

      refreshM6Admin();
      setAdminCompanySolicitudModal(null);
      setExpandedId(empresa.id);

      const resumenAccion =
        modoAsignacion === 'manual_confirmada' && guide
          ? `Solicitud ${sol.id} creada y confirmada con ${guide.nombrePublico} (${guide.codigo}).`
          : modoAsignacion === 'solicitar_guia' && guide
            ? `Solicitud ${sol.id} creada y enviada a ${guide.nombrePublico} para confirmación.`
            : `Solicitud ${sol.id} creada para ${empresa.nombre_empresa} (pendiente de asignación de guía).`;

      addToast(`✅ ${resumenAccion}`, 'success');
      fetchData();
    } catch (err) {
      console.error('Error creando solicitud B2B desde Admin:', err);
      addToast('No se pudo crear la solicitud: ' + (err.message || ''), 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminAssignOpenShiftGuide = async () => {
    if (!assignOpenShiftModal?.shift?.id || !assignOpenShiftModal?.selectedGuideId) {
      addToast('Selecciona un guía para asignar al servicio.', 'error');
      return;
    }
    try {
      const gId = assignOpenShiftModal.selectedGuideId;
      // Buscar primero si era un postulante
      const shift = assignOpenShiftModal.shift;
      const applicantMatch = Array.isArray(shift.postulantes) ? shift.postulantes.find(p => String(p.guia_id) === String(gId)) : null;

      let guideObj = null;
      if (applicantMatch) {
        guideObj = {
          nombre: applicantMatch.guia_nombre,
          codigo: applicantMatch.guia_codigo,
          tipo: applicantMatch.guia_nivel,
          idiomas: applicantMatch.guia_idiomas || ['Español'],
        };
      } else {
        const found = postulacionesGuias.find(g => String(g.id) === String(gId)) ||
                      postulacionesEstudiantes.find(e => String(e.id) === String(gId));
        if (found) {
          guideObj = {
            nombre: `${found.nombre_visual || found.nombres || ''} ${found.apellido_visual || found.apellidos || ''}`.trim(),
            codigo: found.codigo || 'GUIA-ADMIN',
            tipo: found.nivel || (found.tipo === 'estudiante' ? 'junior' : 'senior'),
            idiomas: found.idiomas || ['Español'],
          };
        } else {
          guideObj = {
            nombre: 'Guía Asignado por Administración',
            codigo: 'ADM:ASIG',
            tipo: shift.nivel_requerido || 'senior',
            idiomas: [shift.idioma_requerido || 'Español'],
          };
        }
      }

      await adminAssignOpenShiftGuide(shift.id, gId, guideObj);
      const updated = await fetchOpenShifts({});
      setOpenShiftsAdmin(updated || []);
      setAssignOpenShiftModal(null);
      addToast('✅ Guía asignado exitosamente al servicio B2B.', 'success');
    } catch (e) {
      console.error('Error admin asignando guía:', e);
      addToast('Error al asignar el guía al servicio.', 'error');
    }
  };

  const handleAdminCancelOpenShift = async (shiftId) => {
    if (!window.confirm('¿Estás seguro de cancelar este requerimiento de servicio de empresa?')) return;
    try {
      await cancelOpenShift(shiftId);
      const updated = await fetchOpenShifts({});
      setOpenShiftsAdmin(updated || []);
      addToast('Requerimiento cancelado.', 'info');
    } catch (e) {
      console.error(e);
      addToast('Error al cancelar el requerimiento.', 'error');
    }
  };

  const handleAdminUpdateSupportRequest = async (reqId, nextStatus, defaultMsg = '') => {
    try {
      const nota = supportReplyNotes[reqId] !== undefined ? supportReplyNotes[reqId] : defaultMsg;
      const updates = nota ? { respuesta_operaciones: nota } : {};
      if (String(reqId).startsWith('demo-')) {
        setGuideSupportRequestsAdmin((prev) =>
          prev.map((r) => (r.id === reqId ? { ...r, estado: nextStatus, ...updates } : r))
        );
        addToast('Ejemplo actualizado en pantalla.', 'success');
        return;
      }
      await updateGuideSupportRequestStatus(reqId, nextStatus, updates);
      const updated = await fetchGuideSupportRequests({});
      setGuideSupportRequestsAdmin(updated || []);
      addToast('Estado de solicitud de apoyo actualizado.', 'success');
    } catch (e) {
      console.error(e);
      addToast('Error al actualizar la solicitud de apoyo.', 'error');
    }
  };

  const handleAdminDeleteSupportRequest = async (reqId) => {
    if (!window.confirm('¿Eliminar esta solicitud de apoyo logístico del historial?')) return;
    try {
      if (String(reqId).startsWith('demo-')) {
        setGuideSupportRequestsAdmin((prev) => prev.filter((r) => r.id !== reqId));
        addToast('Ejemplo quitado de la vista.', 'info');
        return;
      }
      await deleteGuideSupportRequest(reqId);
      const updated = await fetchGuideSupportRequests({});
      setGuideSupportRequestsAdmin(updated || []);
      addToast('Solicitud de apoyo eliminada.', 'info');
    } catch (e) {
      console.error(e);
      addToast('Error al eliminar la solicitud de apoyo.', 'error');
    }
  };

  // Marcar reservas como vistas cuando el admin entra a la tab de disponibilidad
  const marcarNotificado = async () => {
    try {
      await supabase
        .from('disponibilidad_guias')
        .update({ admin_notificado: true })
        .eq('estado_bloqueo', 'bloqueado')
        .eq('admin_notificado', false);
      // Refrescar state localmente sin recargar todo
      setDisponibilidad(prev =>
        prev.map(d => d.estado_bloqueo === 'bloqueado' && !d.admin_notificado
          ? { ...d, admin_notificado: true }
          : d
        )
      );
    } catch (err) {
      console.warn('Error al marcar notificaciones:', err);
    }
  };

  // Guardar nota interna del admin en una fecha de disponibilidad
  const handleSaveNota = async (dispId, nota) => {
    try {
      const { error } = await supabase
        .from('disponibilidad_guias')
        .update({ nota_interna_admin: nota.trim() || null })
        .eq('id', dispId);
      if (error) throw error;
      setDisponibilidad(prev =>
        prev.map(d => d.id === dispId ? { ...d, nota_interna_admin: nota.trim() || null } : d)
      );
      addToast('Nota guardada correctamente.', 'success', 2500);
    } catch (err) {
      console.error(err);
      addToast('Error al guardar la nota.', 'error');
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    const cleanEmail = email.toLowerCase().trim();
    const cleanPass = password.trim();

    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password: cleanPass });
      if (error || !data?.session?.user) throw error || new Error('Sesión inválida');
      setIsAuthenticated(true);
    } catch {
      localStorage.removeItem('gac_admin_session');
      setIsAuthenticated(false);
      alert('Credenciales incorrectas. Verifica tu email y contraseña de administrador.');
    }
  };

  const updateStatus = async (table, id, newStatus) => {
    try {
      const updateData = { estado: newStatus };
      const isGuia = table === 'postulaciones_guias';
      const isEstudiante = table === 'postulaciones_estudiantes';

      let generatedPass = null;
      let currentRecVal = null;
      if (newStatus === 'aprobado' && (isGuia || isEstudiante)) {
        // Consultar el registro primero para ver si ya tiene contraseña
        const { data: val } = await supabase.rpc('get_sensitive_password', { tbl: table, rec_id: id });
        currentRecVal = val;
        if (!currentRecVal) {
          generatedPass = 'GC-' + Math.random().toString(36).substring(2, 8).toUpperCase();
          updateData.password = generatedPass;
        }
      }

      const selectFields = (isGuia || isEstudiante) ? 'id, nombres, apellidos, email' : '*';
      const { data, error } = await supabase.from(table).update(updateData).eq('id', id).select(selectFields);
      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error("El registro no se actualizó. Por favor, intenta nuevamente.");
      }

      // Si se aprobó, enviar correo automático con credenciales
      if (newStatus === 'aprobado' && (isGuia || isEstudiante)) {
        const record = data[0];
        const passToSend = currentRecVal || generatedPass;
        if (passToSend) {
          const tipoLabel = isGuia ? 'PRO' : 'EST';
          const guiaCode = `${tipoLabel}:${String(record.id).substring(0, 5).toUpperCase()}`;
          const linkAcceso = 'https://www.guiaalacarta.cl/iniciar-sesion';
          const isTempPass = String(passToSend).toUpperCase().startsWith('GC-');

          const mensajeCredenciales = isTempPass
            ? `Hola ${record.nombres || ''},\n\n¡Tu postulación ha sido aprobada y tu perfil ya está activo en Guía a la Carta!\n\nPara iniciar sesión en la plataforma, utiliza los siguientes datos:\n\n- Correo de acceso: ${record.email}\n- Código de Guía: ${guiaCode}\n- Contraseña temporal: ${passToSend}\n\nAl iniciar sesión por primera vez en ${linkAcceso}, el sistema te pedirá crear tu contraseña personal definitiva de forma inmediata.\n\n¡Mucho éxito!\nEquipo Guía a la Carta`
            : `Hola ${record.nombres || ''},\n\n¡Tu postulación ha sido aprobada y tu perfil ya está activo en Guía a la Carta!\n\nYa puedes iniciar sesión directamente con tu correo electrónico (${record.email}) y la contraseña que elegiste al momento de registrarte.\n\n- Tu Código Oficial de Guía: ${guiaCode}\n- Enlace de Inicio de Sesión: ${linkAcceso}\n\n¡Mucho éxito!\nEquipo Guía a la Carta`;

          try {
            await emailService.send('credenciales_acceso', {
              name: `${record.nombres || ''} ${record.apellidos || ''}`.trim(),
              email: record.email,
              codigo_acceso: guiaCode,
              message: mensajeCredenciales
            });
            addToast('Correo de aprobación enviado con éxito.', 'success');
          } catch (mailErr) {
            console.error("Error al enviar email de aprobación:", mailErr);
            addToast('Guía aprobado, pero hubo un error al enviar el correo de notificación.', 'warning');
          }
        }
      }

      if (newStatus === 'pausado') {
        addToast('Perfil pausado temporalmente (oculto del catálogo público).', 'info');
      } else if (newStatus === 'aprobado' && (isGuia || isEstudiante)) {
        addToast('Perfil aprobado y visible en el catálogo público.', 'success');
      }

      fetchData();
    } catch (error) {
      console.error("Error updateStatus:", error);
      alert('Hubo un problema al actualizar. Por favor, intenta nuevamente.');
    }
  };

  const handleSendCredentials = async (table, record) => {
    setLoading(true);
    try {
      let password = record.password;
      if (!password) {
        const { data: fetchedPass } = await supabase.rpc('get_sensitive_password', { tbl: table, rec_id: record.id });
        password = fetchedPass;
      }
      const isGuia = table === 'postulaciones_guias';
      
      // Si no tiene contraseña asignada, la generamos e insertamos en Supabase
      if (!password) {
        password = 'GC-' + Math.random().toString(36).substring(2, 8).toUpperCase();
        const { error } = await supabase.from(table).update({ password }).eq('id', record.id);
        if (error) throw error;
        // Actualizar el registro local
        record.password = password;
      }

      const tipoLabel = isGuia ? 'PRO' : 'EST';
      const guiaCode = `${tipoLabel}:${String(record.id).substring(0, 5).toUpperCase()}`;
      const linkAcceso = 'https://www.guiaalacarta.cl/disponibilidad';

      await emailService.send('credenciales_acceso', {
        name: `${record.nombres || ''} ${record.apellidos || ''}`.trim(),
        email: record.email,
        codigo_acceso: guiaCode,
        message: `Hola ${record.nombres || ''},\n\nAquí tienes tus credenciales de acceso para registrar y actualizar tu disponibilidad en la página web:\n\n- Usuario (Código): ${guiaCode}\n- Contraseña: ${password}\n\nIngresa aquí para actualizar tu disponibilidad:\n${linkAcceso}\n\n¡Mucho éxito!\nEquipo Guía a la Carta`
      });

      addToast('Credenciales enviadas correctamente por email.', 'success');
      fetchData();
    } catch (err) {
      console.error("Error en handleSendCredentials:", err);
      addToast('Error al generar o enviar las credenciales.', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Generar una nueva contraseña temporal (GC-XXXXXX) para usuarios inscritos,
  // obligándolos a cambiarla de forma inmediata cuando inicien sesión con su correo.
  const handleGenerateTempPassword = async (table, record) => {
    const labelNombre = record.nombre_empresa || `${record.nombres || ''} ${record.apellidos || ''}`.trim();
    if (!window.confirm(`¿Generar una nueva contraseña temporal para "${labelNombre}"? Cuando ingrese con su correo (${record.email}), el sistema le pedirá crear una contraseña nueva de forma inmediata.`)) {
      return;
    }
    setLoading(true);
    try {
      const tempPassword = 'GC-' + Math.random().toString(36).substring(2, 8).toUpperCase();
      let { error } = await supabase
        .from(table)
        .update({ password: tempPassword, requiere_cambio_clave: true })
        .eq('id', record.id);

      if (error) {
        const retry = await supabase
          .from(table)
          .update({ password: tempPassword })
          .eq('id', record.id);
        error = retry.error;
      }
      if (error) throw error;

      const linkAcceso = 'https://www.guiaalacarta.cl/iniciar-sesion';
      try {
        await emailService.send('credenciales_temporales', {
          name: labelNombre,
          email: record.email,
          codigo_acceso: tempPassword,
          message: `Hola ${labelNombre},\n\nSe ha generado tu contraseña temporal de acceso a Guía a la Carta:\n\n- Correo de acceso: ${record.email}\n- Contraseña temporal: ${tempPassword}\n\nIngresa en ${linkAcceso}. Al entrar, el sistema te solicitará crear tu contraseña personal definitiva de forma inmediata.\n\nEquipo Guía a la Carta`
        });
      } catch {
        // continuar si falla envío secundario de email
      }

      addToast(`Clave temporal generada para ${record.email}: ${tempPassword}`, 'success');
      fetchData();
    } catch (err) {
      console.error('Error al generar clave temporal:', err);
      addToast('No se pudo generar la contraseña temporal.', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Aprobar empresa registrada de forma autónoma (manteniendo la contraseña que eligió al registrarse)
  const handleApproveEmpresa = async (emp) => {
    setLoading(true);
    try {
      const { error } = await supabase
        .from('empresas')
        .update({ estado: 'activo' })
        .eq('id', emp.id);
      if (error) throw error;

      try {
        await emailService.send('aprobacion_empresa', {
          name: emp.nombre_empresa,
          email: emp.email,
          message: `Hola ${emp.contacto_nombre || emp.nombre_empresa},\n\n¡La cuenta corporativa de ${emp.nombre_empresa} ha sido aprobada en Guía a la Carta!\n\nYa puedes iniciar sesión en https://www.guiaalacarta.cl/iniciar-sesion utilizando tu correo registrado (${emp.email}) y la contraseña que definiste al crear tu cuenta.\n\n¡Bienvenidos!\nEquipo Guía a la Carta`
        });
      } catch {
        // ignorar fallo de notificación
      }

      addToast(`Empresa "${emp.nombre_empresa}" aprobada y activada con éxito.`, 'success');
      fetchData();
    } catch (err) {
      console.error('Error al aprobar empresa:', err);
      addToast('Error al aprobar la empresa.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const getRawLocalCompanyOverrides = (empId) => {
    if (!empId || empId === 'new') return {};
    try {
      const p4 = JSON.parse(localStorage.getItem('gac_p4_perfil_empresa_v1') || '{}')[String(empId)] || {};
      const p8 = JSON.parse(localStorage.getItem('gac_p8_companies_migrated_v2') || '{}')[String(empId)] || {};
      return {
        ...p8,
        nombre_empresa: p4.nombre_empresa || p8.nombre_empresa || '',
        rut_empresa: p4.rut_empresa || p8.rut_empresa || '',
        razon_social: p8.razon_social || p4.nombre_empresa || '',
        giro_comercial: p8.giro_comercial || p4.giro_empresa || '',
        direccion_tributaria: p8.direccion_tributaria || p4.direccion_facturacion || '',
        email_facturacion: p4.email_facturacion || p8.email_facturacion || '',
        contacto_nombre: p4.contacto_nombre || p4.contacto_operaciones || '',
        telefono: p4.telefono_operaciones || '',
        ciudad: p4.ciudad || '',
      };
    } catch {
      return {};
    }
  };

  const getMergedEmpresaData = (emp) => {
    if (!emp) return {};
    const ov = getRawLocalCompanyOverrides(emp.id);
    return {
      ...emp,
      nombre_empresa: emp.nombre_empresa || ov.nombre_empresa || '',
      rut_empresa: emp.rut_empresa || ov.rut_empresa || '',
      razon_social: emp.razon_social || ov.razon_social || '',
      giro_comercial: emp.giro_comercial || ov.giro_comercial || '',
      direccion_tributaria: emp.direccion_tributaria || ov.direccion_tributaria || '',
      email_facturacion: emp.email_facturacion || ov.email_facturacion || '',
      contacto_nombre: emp.contacto_nombre || ov.contacto_nombre || '',
      telefono: emp.telefono || ov.telefono || '',
      ciudad: emp.ciudad || ov.ciudad || '',
    };
  };

  const getEmpresaCompleteness = (emp) => {
    const m = getMergedEmpresaData(emp);
    const hasBasicContact = Boolean(
      String(m.nombre_empresa || '').trim() &&
      String(m.email || '').trim() &&
      String(m.contacto_nombre || '').trim() &&
      String(m.telefono || '').trim()
    );
    const hasRut = cleanRut(m.rut_empresa || '').length >= 8;
    const hasFiscal = Boolean(String(m.razon_social || '').trim() && String(m.giro_comercial || '').trim());
    const hasDteAddress = Boolean(
      String(m.direccion_tributaria || '').trim() &&
      String(m.email_facturacion || m.email || '').trim()
    );
    const hasPdf = Boolean(m.contrato_pdf_url);
    const hasSigned = Boolean(m.contrato_firmado_at);

    const items = [
      { id: 'emp_contacto', label: 'Contacto y Teléfono Operativo', done: hasBasicContact },
      { id: 'emp_rut', label: 'RUT Empresa SII', done: hasRut },
      { id: 'emp_fiscal', label: 'Razón Social y Giro Comercial', done: hasFiscal },
      { id: 'emp_dte', label: 'Dirección Tributaria y Email DTE', done: hasDteAddress },
      { id: 'emp_pdf', label: 'Contrato Comercial B2B (PDF)', done: hasPdf },
      { id: 'emp_firma', label: 'Firma Online de Contrato B2B', done: hasSigned },
    ];
    const doneCount = items.filter((i) => i.done).length;
    const percent = Math.round((doneCount / items.length) * 100);
    const missingItems = items.filter((i) => !i.done);

    return {
      percent,
      items,
      missingItems,
      isComplete: missingItems.length === 0,
      isReadyForSubmission: missingItems.length === 0,
      merged: m,
    };
  };

  const handleTogglePauseEmpresa = async (emp) => {
    const isCurrentlyActive = emp.estado === 'activo';
    const nextStatus = isCurrentlyActive ? 'inactivo' : 'activo';
    if (isCurrentlyActive && !window.confirm(`¿Pausar la cuenta B2B de "${emp.nombre_empresa}"? No podrá iniciar sesión mientras esté inactiva.`)) {
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase
        .from('empresas')
        .update({ estado: nextStatus })
        .eq('id', emp.id);
      if (error) throw error;
      addToast(
        isCurrentlyActive
          ? `⏸ Empresa "${emp.nombre_empresa}" pausada (estado Inactivo).`
          : `✅ Empresa "${emp.nombre_empresa}" reactivada y habilitada.`,
        isCurrentlyActive ? 'info' : 'success'
      );
      fetchData();
    } catch (err) {
      console.error('Error cambiando estado de empresa:', err);
      addToast('No se pudo actualizar el estado de la empresa.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenEmpresaSupportChat = async (emp) => {
    try {
      setLoading(true);
      const room = await ensureSupportChat({
        actorTipo: 'empresa',
        actorId: emp.id,
        actorNombre: emp.nombre_empresa,
      });
      await loadAdminChats();
      if (room?.id) {
        setAdminActiveChatId(room.id);
      }
      setAdminChatFilter('soporte_empresa');
      setActiveTab('mensajes');
    } catch (err) {
      console.error('Error abriendo chat soporte empresa:', err);
      addToast('No se pudo abrir el chat de soporte con esta empresa.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleReleaseCompanyBookedDay = async (dispItem, emp) => {
    if (!window.confirm(`¿Liberar el día ${dispItem.fecha} reservado por "${emp.nombre_empresa}"? El guía volverá a figurar como Libre.`)) {
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase
        .from('disponibilidad_guias')
        .update({
          estado_bloqueo: 'libre',
          bloqueado_por: null,
          nombre_servicio: null,
          estado_servicio: null,
        })
        .eq('id', dispItem.id);
      if (error) throw error;
      addToast('🔓 Fecha liberada correctamente; el guía vuelve a estar disponible.', 'success');
      fetchData();
    } catch (err) {
      console.error('Error liberando fecha:', err);
      addToast('No se pudo liberar la fecha reservada.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const openEmpresaOperatorForm = (empId, existingOp = null) => {
    setOperatorFormByEmpresa((prev) => ({
      ...prev,
      [empId]: {
        open: true,
        editingOpId: existingOp ? existingOp.id : null,
        nombre_completo: existingOp?.nombre_completo || '',
        cargo: existingOp?.cargo || 'Operaciones',
        email_contacto: existingOp?.email_contacto || '',
        pin_acceso: existingOp?.pin_acceso || '',
      },
    }));
  };

  const closeEmpresaOperatorForm = (empId) => {
    setOperatorFormByEmpresa((prev) => ({
      ...prev,
      [empId]: { open: false, editingOpId: null, nombre_completo: '', cargo: 'Operaciones', email_contacto: '', pin_acceso: '' },
    }));
  };

  const syncCompanyOperatorsLocalStorage = (empId, rows) => {
    try {
      const activeOnly = (rows || []).filter((r) => r.empresa_id === empId && r.activo !== false);
      localStorage.setItem(`gac_empresa_operators_${empId}`, JSON.stringify(activeOnly));
    } catch {
      // ignore localStorage quota errors
    }
  };

  const handleSaveEmpresaOperator = async (empId) => {
    const form = operatorFormByEmpresa[empId];
    if (!form || !String(form.nombre_completo || '').trim()) {
      addToast('Ingresa el nombre completo del operador.', 'warning');
      return;
    }
    const cleanPin = String(form.pin_acceso || '').replace(/\D/g, '').slice(0, 4);
    if (form.pin_acceso && cleanPin.length !== 4) {
      addToast('El PIN debe tener exactamente 4 dígitos numéricos (o déjalo vacío).', 'warning');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        empresa_id: empId,
        nombre_completo: form.nombre_completo.trim(),
        cargo: (form.cargo || 'Operaciones').trim(),
        email_contacto: (form.email_contacto || '').trim() || null,
        pin_acceso: cleanPin || null,
        activo: true,
      };

      if (form.editingOpId) {
        const { error } = await supabase
          .from('empresa_usuarios')
          .update(payload)
          .eq('id', form.editingOpId);
        if (error) throw error;
        addToast(`Operador "${payload.nombre_completo}" actualizado con éxito.`, 'success');
      } else {
        const { error } = await supabase
          .from('empresa_usuarios')
          .insert([payload]);
        if (error) throw error;
        addToast(`Operador "${payload.nombre_completo}" creado con PIN ${cleanPin || 'sin PIN'}.`, 'success');
      }

      const { data: freshOps } = await supabase
        .from('empresa_usuarios')
        .select('*')
        .eq('empresa_id', empId)
        .order('created_at', { ascending: true });
      syncCompanyOperatorsLocalStorage(empId, freshOps || []);
      closeEmpresaOperatorForm(empId);
      fetchData();
    } catch (err) {
      console.error('Error guardando operador B2B:', err);
      addToast('No se pudo guardar el operador: ' + (err.message || 'Verifica la tabla empresa_usuarios.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleEmpresaOperatorActive = async (op) => {
    setLoading(true);
    try {
      const nextActive = op.activo === false;
      const { error } = await supabase
        .from('empresa_usuarios')
        .update({ activo: nextActive })
        .eq('id', op.id);
      if (error) throw error;
      const updated = empresaUsuarios.map((u) => (u.id === op.id ? { ...u, activo: nextActive } : u));
      syncCompanyOperatorsLocalStorage(op.empresa_id, updated);
      addToast(
        nextActive ? `Operador "${op.nombre_completo}" activado.` : `Operador "${op.nombre_completo}" desactivado.`,
        'info'
      );
      fetchData();
    } catch (err) {
      console.error('Error alternando operador:', err);
      addToast('No se pudo cambiar el estado del operador.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteEmpresaOperator = async (op) => {
    if (!window.confirm(`¿Eliminar permanentemente al operador "${op.nombre_completo}"?`)) return;
    setLoading(true);
    try {
      const { error } = await supabase
        .from('empresa_usuarios')
        .delete()
        .eq('id', op.id);
      if (error) throw error;
      const remaining = empresaUsuarios.filter((u) => u.id !== op.id);
      syncCompanyOperatorsLocalStorage(op.empresa_id, remaining);
      addToast(`Operador "${op.nombre_completo}" eliminado.`, 'info');
      fetchData();
    } catch (err) {
      console.error('Error eliminando operador:', err);
      addToast('No se pudo eliminar el operador.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const updateField = async (table, id, field, value) => {
    try {
      const { data, error } = await supabase.from(table).update({ [field]: value }).eq('id', id).select('id');
      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error("El registro no se actualizó.");
      }
      fetchData();
    } catch (error) {
      console.error("Error updateField:", error);
      alert('Hubo un problema al actualizar. Por favor, intenta nuevamente.');
    }
  };

  const handleSaveCrop = async (croppedBlob) => {
    setLoading(true);
    try {
      const { table, record } = cropModalData;
      const bucket = 'documentos';
      const fileExt = 'jpg';
      const fileName = `${record.id}-cropped-${Math.random()}.${fileExt}`;
      const filePath = `fotos/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from(bucket)
        .upload(filePath, croppedBlob);

      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);
      const newUrl = data.publicUrl;

      await updateField(table, record.id, 'url_foto', newUrl);
      alert('Foto recortada y actualizada con éxito.');
    } catch (e) {
      console.error(e);
      alert('Error al guardar la foto recortada');
    } finally {
      setLoading(false);
      setCropModalData(null);
    }
  };

  const handleUpdateRecord = async (table, id) => {
    setLoading(true);
    try {
      let finalData = { ...editData };
      const isTalentTable = table === 'postulaciones_guias' || table === 'postulaciones_estudiantes';
      const isEmpresaTable = table === 'empresas';

      if (isTalentTable) {
        if (Array.isArray(finalData.idiomas_full)) {
          finalData.idiomas = finalData.idiomas_full
            .filter((i) => i && String(i.idioma || '').trim() !== '')
            .map((i) => ({
              idioma: String(i.idioma).trim(),
              nivel: i.nivel || 'Avanzado / C1-C2',
              pitch_url: i.pitch_url || '',
              pitch_tipo: i.pitch_tipo || 'audio',
              pitch_nombre: i.pitch_nombre || '',
            }));
        } else if (finalData.idiomas_arr !== undefined) {
          finalData.idiomas = finalData.idiomas_arr.map((lang) => ({ idioma: lang }));
        }

        if (table === 'postulaciones_guias' && (Array.isArray(finalData.tipos_guia) || Array.isArray(finalData.tipos_guia_otros))) {
          const baseTipos = Array.isArray(finalData.tipos_guia) ? finalData.tipos_guia : [];
          const otrosTipos = Array.isArray(finalData.tipos_guia_otros) ? finalData.tipos_guia_otros : [];
          finalData.tipos_guia = Array.from(new Set([...baseTipos, ...otrosTipos].filter(Boolean)));
        }
      } else if (isEmpresaTable) {
        if (editData.file_contrato_b2b instanceof File) {
          const pdfFile = editData.file_contrato_b2b;
          const isPdf = pdfFile.type === 'application/pdf' || pdfFile.name.toLowerCase().endsWith('.pdf');
          if (!isPdf) {
            addToast('El contrato comercial de la empresa debe estar en formato PDF.', 'warning');
            setLoading(false);
            return;
          }
          finalData.contrato_pdf_url = await uploadFile(pdfFile, 'documentos', 'contratos-b2b');
          finalData.contrato_pdf_nombre = pdfFile.name;
          finalData.contrato_pdf_subido_at = new Date().toISOString();
        }
        if (finalData.rut_empresa) {
          finalData.rut_empresa = formatRut(finalData.rut_empresa);
        }
        if (id !== 'new' && (!finalData.password || !String(finalData.password).trim())) {
          delete finalData.password;
        }
        if (finalData.habilitar_acuerdo_semanal) {
          const nowIso = new Date().toISOString();
          finalData.acuerdo_semanal_aceptado_at = finalData.acuerdo_semanal_aceptado_at || nowIso;
          finalData.terminos_aceptados_at = finalData.terminos_aceptados_at || nowIso;
          finalData.migrado_v2 = true;
        }
      } else if (finalData.idiomas_arr !== undefined) {
        finalData.idiomas = finalData.idiomas_arr.map((lang) => ({ idioma: lang }));
      }

      if (editData.file_cv instanceof File) {
        finalData.url_cv = await uploadFile(editData.file_cv, 'documentos', 'cvs');
      }
      if (editData.file_foto instanceof File) {
        finalData.url_foto = await uploadFile(editData.file_foto, 'documentos', 'fotos');
      }
      if (editData.file_portada instanceof File) {
        finalData.portada_url = await uploadFile(editData.file_portada, 'documentos', 'portadas');
      }
      if (editData.file_sernatur instanceof File) {
        finalData.url_sernatur = await uploadFile(editData.file_sernatur, 'documentos', 'certificados');
      }
      if (editData.file_wfr instanceof File) {
        finalData.url_primeros_auxilios = await uploadFile(editData.file_wfr, 'documentos', 'certificados');
      }
      if (editData.file_carnet instanceof File) {
        finalData.url_carnet = await uploadFile(editData.file_carnet, 'documentos', 'identidad');
      }
      if (editData.file_carnet_reverso instanceof File) {
        finalData.url_carnet_reverso = await uploadFile(editData.file_carnet_reverso, 'documentos', 'identidad');
      }
      if (editData.file_licencia instanceof File) {
        finalData.url_licencia_conducir = await uploadFile(editData.file_licencia, 'documentos', 'identidad');
      }
      if (editData.file_licencia_reverso instanceof File) {
        finalData.url_licencia_conducir_reverso = await uploadFile(editData.file_licencia_reverso, 'documentos', 'identidad');
      }
      if (editData.file_otras instanceof File) {
        finalData.url_otras_certificaciones = await uploadFile(editData.file_otras, 'documentos', 'certificados');
      }
      if (editData.file_certificaciones instanceof File) {
        finalData.url_certificaciones = await uploadFile(editData.file_certificaciones, 'documentos', 'certificados');
      }
      if (editData.file_manual instanceof File) {
        finalData.url_archivo = await uploadFile(editData.file_manual, 'documentos', 'manuales');
      }

      // Normalizar fechas vacías y valores numéricos para evitar errores de tipo en Postgres
      if (isTalentTable) {
        ['sernatur_vencimiento', 'primeros_auxilios_vencimiento', 'carnet_vencimiento', 'licencia_conducir_vencimiento'].forEach((dateCol) => {
          if (finalData[dateCol] === '') finalData[dateCol] = null;
        });
        if (finalData.edad === '' || finalData.edad === undefined) {
          delete finalData.edad;
        } else {
          const parsedEdad = parseInt(finalData.edad, 10);
          if (!Number.isNaN(parsedEdad)) finalData.edad = parsedEdad;
          else delete finalData.edad;
        }
      } else if (table === 'reservas') {
        if (finalData.fecha_servicio === '') finalData.fecha_servicio = null;
        if (finalData.pax === '' || finalData.pax === undefined) {
          delete finalData.pax;
        } else {
          const parsedPax = parseInt(finalData.pax, 10);
          if (!Number.isNaN(parsedPax)) finalData.pax = parsedPax;
          else delete finalData.pax;
        }
      }

      // Limpiar propiedades temporales de UI/enriquecimiento antes de enviar a Supabase
      const keysToStrip = [
        'id',
        'created_at',
        'idiomas_arr',
        'idiomas_full',
        'idiomaInput',
        'idiomaNivelInput',
        'tipos_guia_otros',
        'equipamientoDraft',
        'modalidadDraft',
        'habilitar_acuerdo_semanal',
        'raw',
        '_table',
        '_roleLabel',
      ];
      keysToStrip.forEach((k) => {
        if (k in finalData) delete finalData[k];
      });
      Object.keys(finalData).forEach((key) => {
        if (finalData[key] instanceof File || key.startsWith('file_')) delete finalData[key];
      });

      const persistEmpresaSyncLocal = (targetId) => {
        if (!isEmpresaTable || !targetId) return;
        saveCompanyBillingProfile(targetId, {
          nombre_empresa: finalData.nombre_empresa || '',
          rut_empresa: finalData.rut_empresa || '',
          giro_empresa: finalData.giro_comercial || '',
          direccion_facturacion: finalData.direccion_tributaria || '',
          email_facturacion: finalData.email_facturacion || finalData.email || '',
          contacto_nombre: finalData.contacto_nombre || '',
          contacto_operaciones: finalData.contacto_nombre || '',
          telefono_operaciones: finalData.telefono || '',
          ciudad: finalData.ciudad || '',
        });
        try {
          const p8 = JSON.parse(localStorage.getItem('gac_p8_companies_migrated_v2') || '{}');
          p8[String(targetId)] = {
            ...(p8[String(targetId)] || {}),
            rut_empresa: finalData.rut_empresa || '',
            razon_social: finalData.razon_social || finalData.nombre_empresa || '',
            giro_comercial: finalData.giro_comercial || '',
            direccion_tributaria: finalData.direccion_tributaria || '',
            email_facturacion: finalData.email_facturacion || finalData.email || '',
            ...(finalData.acuerdo_semanal_aceptado_at
              ? { acuerdo_semanal_aceptado_at: finalData.acuerdo_semanal_aceptado_at, politica_semanal_ok: true }
              : {}),
          };
          localStorage.setItem('gac_p8_companies_migrated_v2', JSON.stringify(p8));
        } catch {
          // ignore
        }
      };

      const executeEmpresaWriteWithFallback = async (mode, payloadObj, targetId = null) => {
        const runQuery = async (body) =>
          mode === 'insert'
            ? await supabase.from('empresas').insert([body]).select('id, nombre_empresa, email, estado').single()
            : await supabase.from('empresas').update(body).eq('id', targetId).select('id, nombre_empresa, email, estado').single();

        let res = await runQuery(payloadObj);
        if (!res.error) return res;

        const isColErr = res.error.code === '42703' || res.error.code === 'PGRST204' || /column/i.test(res.error.message || '');
        if (!isColErr) throw res.error;

        // Reintentar sin columnas opcionales extendidas de perfil comercial
        const {
          tipo_operador: _tipo_operador,
          region: _region,
          ciudad: _ciudad,
          sitio_web: _sitio_web,
          descripcion: _descripcion,
          acuerdo_semanal_aceptado_at: _acuerdo_semanal_aceptado_at,
          terminos_aceptados_at: _terminos_aceptados_at,
          migrado_v2: _migrado_v2,
          migrado_at: _migrado_at,
          requiere_cambio_clave: _requiere_cambio_clave,
          ...tier2Payload
        } = payloadObj;
        res = await runQuery(tier2Payload);
        if (!res.error) return res;

        // Último fallback seguro con columnas base + contratos PDF si existen
        const safeBase = {
          nombre_empresa: payloadObj.nombre_empresa,
          email: payloadObj.email,
          contacto_nombre: payloadObj.contacto_nombre || null,
          telefono: payloadObj.telefono || null,
          estado: payloadObj.estado || 'activo',
        };
        if (payloadObj.password) safeBase.password = payloadObj.password;
        if (payloadObj.contrato_pdf_url !== undefined) {
          safeBase.contrato_pdf_url = payloadObj.contrato_pdf_url;
          safeBase.contrato_pdf_nombre = payloadObj.contrato_pdf_nombre;
          safeBase.contrato_pdf_subido_at = payloadObj.contrato_pdf_subido_at;
        }
        res = await runQuery(safeBase);
        if (res.error) throw res.error;
        return res;
      };

      if (id === 'new') {
        if (isEmpresaTable) {
          const { data: createdEmp } = await executeEmpresaWriteWithFallback('insert', finalData);
          if (createdEmp?.id) persistEmpresaSyncLocal(createdEmp.id);
        } else {
          const { error } = await supabase.from(table).insert([finalData]);
          if (error) throw error;
        }
        addToast('Registro creado correctamente.', 'success');
      } else {
        if (isEmpresaTable) {
          await executeEmpresaWriteWithFallback('update', finalData, id);
          persistEmpresaSyncLocal(id);
        } else {
          const { error } = await supabase.from(table).update(finalData).eq('id', id);
          if (error) {
            if (error.code === '42703' || error.code === 'PGRST204') {
              alert('Error: Alguna columna nueva aún no existe en Supabase. Verifica haber ejecutado el script SQL actualizado.');
            }
            throw error;
          }
        }
        addToast('Cambios guardados y aplicados al perfil correctamente.', 'success');
      }

      setEditingId(null);
      setEditData({});
      setEditInitialSnapshot('');
      fetchData();
    } catch (error) {
      console.error('Error actualizando registro:', error);
      addToast('Hubo un problema al guardar: ' + (error.message || 'Intenta nuevamente.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  const uploadFile = async (file, bucket, path) => {
    if (!file) return null;
    const fileExt = file.name.split('.').pop();
    const fileName = `${Math.random()}.${fileExt}`;
    const filePath = `${path}/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(filePath, file);

    if (uploadError) throw uploadError;

    const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);
    return data.publicUrl;
  };

  const handleDelete = async (table, id) => {
    if (!window.confirm('¿Eliminar permanentemente este registro?')) return;
    setLoading(true);
    try {
      const { data, error } = await supabase.from(table).delete().eq('id', id).select('id');
      if (error) {
        console.error("Supabase Delete Error:", error);
        throw error;
      }
      if (!data || data.length === 0) {
        throw new Error("El registro no se pudo eliminar en este momento. Por favor, intenta nuevamente.");
      }
      alert('Registro eliminado correctamente');
      fetchData();
    } catch (error) {
      console.error('Error al eliminar:', error);
      alert('Hubo un problema al eliminar. Por favor, intenta nuevamente.');
    } finally {
      setLoading(false);
    }
  };

  const resolveGenericContract = (records, storageKey) => {
    const withPdf = (records || []).filter((r) => r && r.contrato_pdf_url);
    if (withPdf.length > 0) {
      const sorted = [...withPdf].sort((a, b) =>
        String(b.contrato_pdf_subido_at || '').localeCompare(String(a.contrato_pdf_subido_at || ''))
      );
      const top = sorted[0];
      return {
        url: top.contrato_pdf_url,
        nombre: top.contrato_pdf_nombre || 'Contrato_Mutuo_Acuerdo_Generico.pdf',
        subido_at: top.contrato_pdf_subido_at || null,
      };
    }
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.url) return parsed;
      }
    } catch {
      // ignore
    }
    return null;
  };

  const genericGuideContract = resolveGenericContract(
    [...postulacionesGuias, ...postulacionesEstudiantes],
    'gac_generic_contract_guias'
  );

  // Carga/reemplazo del Contrato Genérico para Guías PRO y Estudiantes
  const handleUploadGenericContract = async (_targetGroup, file) => {
    if (!file) return;
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      alert('Por favor selecciona un archivo en formato PDF.');
      return;
    }
    setLoading(true);
    try {
      const nowIso = new Date().toISOString();
      const url = await uploadFile(file, 'documentos', 'contratos-genericos');
      const payload = {
        contrato_pdf_url: url,
        contrato_pdf_nombre: file.name,
        contrato_pdf_subido_at: nowIso,
      };

      try {
        localStorage.setItem('gac_generic_contract_guias', JSON.stringify({ url, nombre: file.name, subido_at: nowIso }));
      } catch {
        // ignore
      }

      const [{ error: e1 }, { error: e2 }] = await Promise.all([
        supabase.from('postulaciones_guias').update(payload).not('id', 'is', null),
        supabase.from('postulaciones_estudiantes').update(payload).not('id', 'is', null),
      ]);
      if (e1) throw e1;
      if (e2) throw e2;

      addToast(`✅ Contrato genérico "${file.name}" publicado para todos los Guías PRO y Estudiantes.`, 'success');
      fetchData();
    } catch (err) {
      console.error('Error subiendo contrato genérico PDF:', err);
      alert('Error al subir el contrato genérico PDF: ' + (err.message || 'Verifica el bucket documentos en Supabase.'));
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveGenericContract = async () => {
    if (!window.confirm('¿Quitar el contrato genérico PDF vigente para todos los Guías PRO y Estudiantes?')) return;
    setLoading(true);
    try {
      try {
        localStorage.removeItem('gac_generic_contract_guias');
      } catch {
        // ignore
      }
      const emptyPayload = {
        contrato_pdf_url: null,
        contrato_pdf_nombre: null,
        contrato_pdf_subido_at: null,
      };
      const [{ error: e1 }, { error: e2 }] = await Promise.all([
        supabase.from('postulaciones_guias').update(emptyPayload).not('id', 'is', null),
        supabase.from('postulaciones_estudiantes').update(emptyPayload).not('id', 'is', null),
      ]);
      if (e1) throw e1;
      if (e2) throw e2;
      addToast('Contrato genérico de guías eliminado.', 'info');
      fetchData();
    } catch (err) {
      console.error('Error quitando contrato genérico PDF:', err);
      alert('No se pudo quitar el contrato genérico PDF.');
    } finally {
      setLoading(false);
    }
  };

  // Carga/reemplazo individual para Empresas B2B (contrato personalizado 1 a 1)
  const handleUploadRecordContract = async (tableName, record, file, displayName) => {
    if (!file) return;
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      alert('Por favor selecciona un archivo en formato PDF.');
      return;
    }
    setLoading(true);
    try {
      const folder = tableName === 'empresas' ? 'contratos-b2b' : 'contratos-guias';
      const url = await uploadFile(file, 'documentos', folder);
      const { error } = await supabase
        .from(tableName)
        .update({
          contrato_pdf_url: url,
          contrato_pdf_nombre: file.name,
          contrato_pdf_subido_at: new Date().toISOString(),
        })
        .eq('id', record.id);
      if (error) throw error;
      addToast(`✅ Contrato personalizado "${file.name}" cargado para ${displayName || 'la empresa'}.`, 'success');
      fetchData();
    } catch (err) {
      console.error('Error subiendo contrato PDF:', err);
      alert('Error al subir el contrato PDF: ' + (err.message || 'Verifica el bucket documentos y columnas en Supabase.'));
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveRecordContract = async (tableName, record, displayName) => {
    if (!window.confirm(`¿Quitar el contrato PDF asignado a ${displayName || 'este registro'}?`)) return;
    setLoading(true);
    try {
      const { error } = await supabase
        .from(tableName)
        .update({
          contrato_pdf_url: null,
          contrato_pdf_nombre: null,
          contrato_pdf_subido_at: null,
        })
        .eq('id', record.id);
      if (error) throw error;
      addToast('Contrato personalizado eliminado.', 'info');
      fetchData();
    } catch (err) {
      console.error('Error quitando contrato PDF:', err);
      alert('No se pudo quitar el contrato PDF.');
    } finally {
      setLoading(false);
    }
  };

  const getDocExpiryInfo = (expiryDateStr) => {
    if (!expiryDateStr) {
      return { hasDate: false, formattedDate: '', daysLeft: null, status: 'none', badgeText: 'Sin fecha', badgeClass: 'doc-badge-neutral' };
    }
    const parsed = new Date(`${String(expiryDateStr).slice(0, 10)}T12:00:00`);
    if (Number.isNaN(parsed.getTime())) {
      return { hasDate: false, formattedDate: String(expiryDateStr), daysLeft: null, status: 'none', badgeText: 'Sin fecha', badgeClass: 'doc-badge-neutral' };
    }
    const now = new Date();
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const expMidnight = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()).getTime();
    const daysLeft = Math.ceil((expMidnight - todayMidnight) / (1000 * 60 * 60 * 24));
    const formattedDate = parsed.toLocaleDateString('es-CL');

    if (daysLeft < 0) {
      return { hasDate: true, formattedDate, daysLeft, status: 'expired', badgeText: 'Vencido — Bloqueado', badgeClass: 'doc-badge-expired' };
    }
    if (daysLeft <= 30) {
      return { hasDate: true, formattedDate, daysLeft, status: 'expiring', badgeText: `Vence en ${daysLeft}d`, badgeClass: 'doc-badge-warning' };
    }
    return { hasDate: true, formattedDate, daysLeft, status: 'valid', badgeText: 'Vigente', badgeClass: 'doc-badge-valid' };
  };

  const getRecordExpirySummary = (record, isStudent = false) => {
    const checks = [
      !isStudent ? getDocExpiryInfo(record.sernatur_vencimiento || record.fecha_vencimiento_sernatur) : null,
      !isStudent ? getDocExpiryInfo(record.primeros_auxilios_vencimiento || record.fecha_vencimiento_wfr) : null,
      getDocExpiryInfo(record.carnet_vencimiento),
      getDocExpiryInfo(record.licencia_conducir_vencimiento),
    ].filter(Boolean);

    const expiredCount = checks.filter((c) => c.status === 'expired').length;
    const expiringCount = checks.filter((c) => c.status === 'expiring').length;
    const validCount = checks.filter((c) => c.status === 'valid').length;

    if (expiredCount > 0) {
      return { status: 'expired', label: `⛔ Vencido (${expiredCount})`, badgeClass: 'doc-badge-expired', expiredCount, expiringCount };
    }
    if (expiringCount > 0) {
      return { status: 'expiring', label: `⚠️ Vence pronto (${expiringCount})`, badgeClass: 'doc-badge-warning', expiredCount, expiringCount };
    }
    if (validCount > 0) {
      return { status: 'valid', label: 'Vigente', badgeClass: 'doc-badge-valid', expiredCount, expiringCount };
    }
    return { status: 'none', label: 'Sin fechas', badgeClass: 'doc-badge-neutral', expiredCount, expiringCount };
  };

  const getContractSummary = (record, isEmpresa = false) => {
    if (record.contrato_firmado_at) {
      return { status: 'firmado', label: '✅ Firmado', badgeClass: 'doc-badge-valid' };
    }
    if (isEmpresa) {
      if (record.contrato_pdf_url) {
        return { status: 'pendiente_firma', label: '⏳ Pendiente Firma', badgeClass: 'doc-badge-warning' };
      }
      return { status: 'sin_pdf', label: 'Sin PDF', badgeClass: 'doc-badge-neutral' };
    }
    if (record.contrato_pdf_url || genericGuideContract?.url) {
      return { status: 'pendiente_firma', label: '⏳ Pendiente Firma', badgeClass: 'doc-badge-warning' };
    }
    return { status: 'sin_pdf', label: 'Sin PDF Genérico', badgeClass: 'doc-badge-neutral' };
  };

  const getBankingSummary = (record) => {
    const bankObj = record.datos_bancarios && typeof record.datos_bancarios === 'object' ? record.datos_bancarios : {};
    const rut = record.rut || bankObj.rut || '';
    const banco = record.banco || bankObj.banco || '';
    const tipoCuenta = record.tipo_cuenta || bankObj.tipo_cuenta || '';
    const numeroCuenta = record.numero_cuenta || bankObj.numero_cuenta || '';
    const titularNombre = record.titular_nombre || bankObj.titular_nombre || `${record.nombres || ''} ${record.apellidos || ''}`.trim();
    const titularRut = record.titular_rut || bankObj.titular_rut || rut;
    const emailPagos = record.email_pagos || bankObj.email_pagos || record.email || '';
    const isComplete = Boolean(rut && banco && tipoCuenta && numeroCuenta);
    return { isComplete, rut, banco, tipoCuenta, numeroCuenta, titularNombre, titularRut, emailPagos };
  };

  const findGuideForOrder = (ord) => {
    const allTalent = [...postulacionesGuias, ...postulacionesEstudiantes];
    if (ord.guia_id) {
      const byId = allTalent.find((g) => String(g.id) === String(ord.guia_id));
      if (byId) return byId;
    }
    if (ord.guia_email) {
      const byEmail = allTalent.find((g) => (g.email || '').toLowerCase() === String(ord.guia_email).toLowerCase());
      if (byEmail) return byEmail;
    }
    if (ord.guia_nombre) {
      const target = String(ord.guia_nombre).trim().toLowerCase();
      return allTalent.find((g) => `${g.nombres || ''} ${g.apellidos || ''}`.trim().toLowerCase() === target) || null;
    }
    return null;
  };

  const handleCopyTransferData = async (bankInfo, guiaLabel) => {
    const text = [
      `Titular: ${bankInfo.titularNombre || guiaLabel || 'N/D'}`,
      `RUT: ${bankInfo.titularRut || bankInfo.rut || 'N/D'}`,
      `Banco: ${bankInfo.banco || 'N/D'}`,
      `Tipo Cuenta: ${bankInfo.tipoCuenta || 'N/D'}`,
      `N° Cuenta: ${bankInfo.numeroCuenta || 'N/D'}`,
      `Email Pagos: ${bankInfo.emailPagos || 'N/D'}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      addToast('Datos bancarios copiados al portapapeles.', 'success');
    } catch {
      addToast('No se pudo copiar automáticamente. Revisa permisos del navegador.', 'warning');
    }
  };

  const renderContractAdminCard = (tableName, record, displayName) => {
    const isEmpresa = tableName === 'empresas';
    const contractTitle = isEmpresa
      ? 'Contrato Comercial Personalizado B2B (PDF + Firma Online)'
      : 'Contrato de Mutuo Acuerdo Genérico (Firma Online)';
    const pdfUrl = isEmpresa ? (record.contrato_pdf_url || '') : (genericGuideContract?.url || record.contrato_pdf_url || '');
    const pdfNombre = isEmpresa
      ? (record.contrato_pdf_nombre || 'Contrato_Comercial_B2B.pdf')
      : (genericGuideContract?.nombre || record.contrato_pdf_nombre || 'Contrato_Mutuo_Acuerdo_Generico.pdf');
    const pdfSubidoAt = isEmpresa
      ? (record.contrato_pdf_subido_at || null)
      : (genericGuideContract?.subido_at || record.contrato_pdf_subido_at || null);

    return (
      <div className="full-width admin-contract-card">
        <div className="admin-contract-main">
          <div className="admin-contract-info">
            <div className="admin-contract-header-row">
              <h5>{contractTitle}</h5>
              {record.contrato_firmado_at ? (
                <span className="doc-badge doc-badge-valid">Firmado Online</span>
              ) : (
                <span className="doc-badge doc-badge-warning">Pendiente de firma online</span>
              )}
            </div>

            {pdfUrl ? (
              <div className="admin-contract-file-row">
                <span>
                  📄 <strong>{pdfNombre}</strong>{' '}
                  {!isEmpresa && <span className="admin-muted-xs">(Genérico vigente)</span>}
                </span>
                {pdfSubidoAt && (
                  <span className="admin-muted-xs">
                    {isEmpresa ? 'Subido:' : 'Actualizado:'} {new Date(pdfSubidoAt).toLocaleDateString('es-CL')}
                  </span>
                )}
                <a
                  href={pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-view-doc"
                >
                  {isEmpresa ? 'Ver PDF' : 'Ver PDF Genérico'}
                </a>
              </div>
            ) : (
              <p className="admin-contract-empty">
                {isEmpresa
                  ? `Sin contrato comercial personalizado cargado para ${displayName || 'esta empresa'}.`
                  : 'Aún no se ha cargado el contrato genérico PDF para Guías y Estudiantes.'}
              </p>
            )}

            {record.contrato_firmado_at && (
              <div className="admin-signature-proof">
                <div className="admin-signature-meta">
                  <div><strong>Fecha firma:</strong> {new Date(record.contrato_firmado_at).toLocaleString('es-CL')}</div>
                  <div><strong>Firmante:</strong> {record.contrato_firmante_nombre || displayName || 'No registrado'}</div>
                  <div><strong>RUT firmante:</strong> {record.contrato_firmante_rut || 'No registrado'}</div>
                  {record.contrato_firmante_cargo && (
                    <div><strong>Cargo:</strong> {record.contrato_firmante_cargo}</div>
                  )}
                </div>
                {record.contrato_firma_data_url && (
                  <div className="admin-signature-thumb-wrap">
                    <span className="admin-muted-xs">Firma manuscrita digital</span>
                    <a href={record.contrato_firma_data_url} target="_blank" rel="noreferrer" title="Ampliar firma">
                      <img
                        src={record.contrato_firma_data_url}
                        alt="Firma electrónica online"
                        className="admin-signature-thumb"
                      />
                    </a>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="admin-contract-actions">
            {isEmpresa ? (
              <>
                <label className="admin-contract-upload-btn">
                  <Upload size={14} />
                  {record.contrato_pdf_url ? 'Reemplazar PDF' : 'Subir Contrato PDF'}
                  <input
                    type="file"
                    accept="application/pdf"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadRecordContract(tableName, record, f, displayName);
                      e.target.value = '';
                    }}
                  />
                </label>
                {record.contrato_pdf_url && (
                  <button
                    type="button"
                    onClick={() => handleRemoveRecordContract(tableName, record, displayName)}
                    className="admin-contract-remove-btn"
                  >
                    Quitar PDF
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('contratos');
                  setContratosSubTab('guias');
                }}
                className="admin-contract-upload-btn"
                style={{ border: 'none', cursor: 'pointer' }}
              >
                <Upload size={14} /> Gestionar Contrato Genérico
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderTalentDocumentsCard = (record, tableName, isStudent = false) => {
    const sernaturExp = getDocExpiryInfo(record.sernatur_vencimiento || record.fecha_vencimiento_sernatur);
    const wfrExp = getDocExpiryInfo(record.primeros_auxilios_vencimiento || record.fecha_vencimiento_wfr);
    const carnetExp = getDocExpiryInfo(record.carnet_vencimiento);
    const licenciaExp = getDocExpiryInfo(record.licencia_conducir_vencimiento);

    const docs = [
      {
        key: 'cv',
        title: 'Curriculum Vitae (CV)',
        icon: <FileText size={18} color="#dc2626" />,
        urlA: record.url_cv,
        labelA: 'Ver CV',
        expiry: null,
        required: true,
      },
      {
        key: 'sernatur',
        title: 'Registro SERNATUR',
        icon: <Award size={18} color="#16a34a" />,
        urlA: record.url_sernatur,
        labelA: 'Ver SERNATUR',
        expiry: sernaturExp,
        required: !isStudent,
      },
      {
        key: 'wfr',
        title: 'Primeros Auxilios / WFR / WAFA',
        icon: <ShieldCheck size={18} color="#0369a1" />,
        urlA: record.url_primeros_auxilios,
        labelA: 'Ver Certificado',
        expiry: wfrExp,
        required: !isStudent,
      },
      {
        key: 'carnet',
        title: 'Carnet de Identidad (Lado A y B)',
        icon: <FileText size={18} color="#0E5B4C" />,
        urlA: record.url_carnet,
        labelA: 'Lado A',
        urlB: record.url_carnet_reverso,
        labelB: 'Lado B',
        expiry: carnetExp,
        required: true,
      },
      {
        key: 'licencia',
        title: 'Licencia de Conducir (Opcional)',
        icon: <FileText size={18} color="#6366f1" />,
        urlA: record.url_licencia_conducir,
        labelA: 'Lado A',
        urlB: record.url_licencia_conducir_reverso,
        labelB: 'Lado B',
        expiry: licenciaExp,
        required: false,
      },
    ];

    const extraUrl = record.url_otras_certificaciones || record.url_certificaciones;
    if (extraUrl) {
      docs.push({
        key: 'extra',
        title: isStudent ? 'Certificado Alumno Regular / Egreso' : 'Otras Certificaciones',
        icon: <Award size={18} color="#7c3aed" />,
        urlA: extraUrl,
        labelA: 'Ver Archivo',
        expiry: null,
        required: false,
      });
    }

    return (
      <div className="card-dashboard">
        <div className="card-header-pro">
          <FileText size={20} />
          <h4>Documentación Oficial y Vencimientos</h4>
        </div>
        <div className="card-body-pro">
          <div className="admin-doc-list">
            {record.url_foto && (
              <div className="admin-doc-item">
                <div className="admin-doc-info">
                  <div className="admin-doc-title-row">
                    <Eye size={18} color="#2563eb" />
                    <span className="admin-doc-title">Foto de Perfil</span>
                    <span className="doc-badge doc-badge-valid">Cargada</span>
                  </div>
                </div>
                <div className="admin-doc-actions">
                  <a href={record.url_foto} target="_blank" rel="noreferrer" className="btn-view-doc">Ver</a>
                  <button
                    type="button"
                    onClick={() => setCropModalData({ table: tableName, record })}
                    className="btn-view-doc btn-view-doc-primary"
                  >
                    <Crop size={13} /> Recortar
                  </button>
                </div>
              </div>
            )}

            {docs.map((doc) => {
              const hasAnyFile = Boolean(doc.urlA || doc.urlB);
              return (
                <div key={doc.key} className="admin-doc-item">
                  <div className="admin-doc-info">
                    <div className="admin-doc-title-row">
                      {doc.icon}
                      <span className="admin-doc-title">{doc.title}</span>
                      {hasAnyFile ? (
                        <span className="doc-badge doc-badge-valid">Cargado</span>
                      ) : (
                        <span className={`doc-badge ${doc.required ? 'doc-badge-warning' : 'doc-badge-neutral'}`}>
                          {doc.required ? 'Faltante' : 'No cargado'}
                        </span>
                      )}
                      {doc.expiry && doc.expiry.hasDate && (
                        <span className={`doc-badge ${doc.expiry.badgeClass}`}>
                          {doc.expiry.badgeText}
                        </span>
                      )}
                    </div>
                    {doc.expiry && doc.expiry.hasDate && (
                      <div className="admin-doc-sub">
                        Vencimiento: <strong>{doc.expiry.formattedDate}</strong>
                      </div>
                    )}
                  </div>
                  <div className="admin-doc-actions">
                    {doc.urlA && (
                      <a href={doc.urlA} target="_blank" rel="noreferrer" className="btn-view-doc">
                        {doc.labelA}
                      </a>
                    )}
                    {doc.urlB && (
                      <a href={doc.urlB} target="_blank" rel="noreferrer" className="btn-view-doc">
                        {doc.labelB}
                      </a>
                    )}
                    {!hasAnyFile && (
                      <span className="admin-muted-xs">Sin archivo</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  const renderTalentBankingCard = (record) => {
    const bankObj = record.datos_bancarios && typeof record.datos_bancarios === 'object' ? record.datos_bancarios : {};
    const rut = record.rut || bankObj.rut || '';
    const banco = record.banco || bankObj.banco || '';
    const tipoCuenta = record.tipo_cuenta || bankObj.tipo_cuenta || '';
    const numeroCuenta = record.numero_cuenta || bankObj.numero_cuenta || '';
    const titularNombre = record.titular_nombre || bankObj.titular_nombre || '';
    const titularRut = record.titular_rut || bankObj.titular_rut || '';
    const emailPagos = record.email_pagos || bankObj.email_pagos || '';
    const isComplete = Boolean(rut && banco && tipoCuenta && numeroCuenta);

    return (
      <div className="card-dashboard" style={{ marginTop: '1.25rem' }}>
        <div className="card-header-pro" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <CreditCard size={20} />
            <h4>RUT y Datos Bancarios Privados (Liquidaciones)</h4>
          </div>
          <span className={`doc-badge ${isComplete ? 'doc-badge-valid' : 'doc-badge-warning'}`}>
            {isComplete ? 'Listo para Payouts' : 'Datos Incompletos'}
          </span>
        </div>
        <div className="card-body-pro">
          <div className="info-grid-pro">
            <div className="field-pro"><span className="field-label">RUT del Guía</span><span className="field-value">{rut || 'No registrado'}</span></div>
            <div className="field-pro"><span className="field-label">Banco</span><span className="field-value">{banco || 'No registrado'}</span></div>
            <div className="field-pro"><span className="field-label">Tipo de Cuenta</span><span className="field-value">{tipoCuenta || 'No registrado'}</span></div>
            <div className="field-pro"><span className="field-label">Número de Cuenta</span><span className="field-value">{numeroCuenta || 'No registrado'}</span></div>
            <div className="field-pro"><span className="field-label">Nombre Titular</span><span className="field-value">{titularNombre || 'No registrado'}</span></div>
            <div className="field-pro"><span className="field-label">RUT Titular</span><span className="field-value">{titularRut || 'No registrado'}</span></div>
            <div className="field-pro"><span className="field-label">Email de Pagos</span><span className="field-value">{emailPagos || record.email || 'No registrado'}</span></div>
          </div>
        </div>
      </div>
    );
  };

  const toggleExpand = (id) => {
    if (expandedId === id && editingId === id && hasUnsavedEditChanges) {
      if (!window.confirm('⚠️ Tienes cambios sin guardar en este perfil. ¿Seguro que deseas salir sin guardar?')) {
        return;
      }
    }
    setExpandedId(expandedId === id ? null : id);
    setEditingId(null);
    setEditData({});
    setEditInitialSnapshot('');
  };

  const startEditing = (record) => {
    if (editingId && editingId !== record.id && hasUnsavedEditChanges) {
      if (!window.confirm('⚠️ Tienes cambios sin guardar en el perfil actual. ¿Deseas descartarlos para editar otro registro?')) {
        return;
      }
    }
    setExpandedId(record.id);
    setEditingId(record.id);
    const isEmpresa = Boolean(record && 'nombre_empresa' in record && !('nombres' in record));
    if (isEmpresa) {
      const mergedEmp = getMergedEmpresaData(record);
      const nextEmp = {
        ...mergedEmp,
        password: '',
        habilitar_acuerdo_semanal: Boolean(mergedEmp.acuerdo_semanal_aceptado_at || mergedEmp.migrado_v2),
      };
      setEditData(nextEmp);
      setEditInitialSnapshot(serializeEditState(nextEmp));
      return;
    }
    const isTalent = Boolean(
      record && ('nombres' in record || 'habilitado_sii' in record || 'url_cv' in record || 'url_sernatur' in record)
    );
    if (!isTalent) {
      const nextPlain = { ...record };
      setEditData(nextPlain);
      setEditInitialSnapshot(serializeEditState(nextPlain));
      return;
    }

    const bankObj = record.datos_bancarios && typeof record.datos_bancarios === 'object' ? record.datos_bancarios : {};
    let editRec = {
      ...record,
      rut: record.rut || bankObj.rut || '',
      banco: record.banco || bankObj.banco || '',
      tipo_cuenta: record.tipo_cuenta || bankObj.tipo_cuenta || 'Cuenta Corriente',
      numero_cuenta: record.numero_cuenta || bankObj.numero_cuenta || '',
      titular_rut: record.titular_rut || bankObj.titular_rut || record.rut || '',
      titular_nombre:
        record.titular_nombre ||
        bankObj.titular_nombre ||
        `${record.nombres || ''} ${record.apellidos || ''}`.trim(),
      email_pagos: record.email_pagos || bankObj.email_pagos || record.email || '',
      tipos_guia: Array.isArray(record.tipos_guia) ? record.tipos_guia : [],
      tipos_guia_otros: [],
      equipamiento: Array.isArray(record.equipamiento) ? record.equipamiento : [],
      modalidades: Array.isArray(record.modalidades) ? record.modalidades : [],
      sernatur_vencimiento: record.sernatur_vencimiento ? String(record.sernatur_vencimiento).slice(0, 10) : '',
      primeros_auxilios_vencimiento: record.primeros_auxilios_vencimiento ? String(record.primeros_auxilios_vencimiento).slice(0, 10) : '',
      carnet_vencimiento: record.carnet_vencimiento ? String(record.carnet_vencimiento).slice(0, 10) : '',
      licencia_conducir_vencimiento: record.licencia_conducir_vencimiento ? String(record.licencia_conducir_vencimiento).slice(0, 10) : '',
    };

    const rawLangs = Array.isArray(editRec.idiomas)
      ? editRec.idiomas
      : typeof editRec.idiomas === 'string' && editRec.idiomas.trim()
        ? [{ idioma: editRec.idiomas.trim(), nivel: 'Avanzado / C1-C2', pitch_url: '', pitch_tipo: 'audio', pitch_nombre: '' }]
        : [{ idioma: 'Español', nivel: 'Nativo', pitch_url: '', pitch_tipo: 'audio', pitch_nombre: '' }];

    editRec.idiomas_full = rawLangs.map((i) =>
      typeof i === 'object' && i
        ? {
            idioma: i.idioma || '',
            nivel: i.nivel || 'Avanzado / C1-C2',
            pitch_url: i.pitch_url || '',
            pitch_tipo: i.pitch_tipo || 'audio',
            pitch_nombre: i.pitch_nombre || '',
          }
        : {
            idioma: String(i || ''),
            nivel: 'Avanzado / C1-C2',
            pitch_url: '',
            pitch_tipo: 'audio',
            pitch_nombre: '',
          }
    );
    editRec.idiomas_arr = editRec.idiomas_full.map((i) => i.idioma).filter(Boolean);
    setEditData(editRec);
    setEditInitialSnapshot(serializeEditState(editRec));
  };

  const cancelEditing = () => {
    if (hasUnsavedEditChanges) {
      if (!window.confirm('⚠️ Tienes cambios sin guardar en este perfil. ¿Seguro que deseas cancelar sin guardar?')) {
        return;
      }
    }
    setEditingId(null);
    setEditData({});
    setEditInitialSnapshot('');
  };

  const handleEditChange = (e) => {
    const { name, value, type, files } = e.target;
    if (type === 'file') {
      setEditData({ ...editData, [name]: files[0] });
    } else {
      setEditData({ ...editData, [name]: value });
    }
  };

  const renderTalentEditForm = (table, record) => {
    const isEst = table === 'postulaciones_estudiantes';
    const langsList = Array.isArray(editData.idiomas_full) ? editData.idiomas_full : [];
    const liveCheckRecord = {
      ...editData,
      url_foto: editData.url_foto || (editData.file_foto ? 'pending' : ''),
      url_cv: editData.url_cv || (editData.file_cv ? 'pending' : ''),
      url_sernatur: editData.url_sernatur || (editData.file_sernatur ? 'pending' : ''),
      url_primeros_auxilios: editData.url_primeros_auxilios || (editData.file_wfr ? 'pending' : ''),
      url_carnet: editData.url_carnet || (editData.file_carnet ? 'pending' : ''),
      url_carnet_reverso: editData.url_carnet_reverso || (editData.file_carnet_reverso ? 'pending' : ''),
      idiomas: langsList,
      tipos_guia: [
        ...(Array.isArray(editData.tipos_guia) ? editData.tipos_guia : []),
        ...(Array.isArray(editData.tipos_guia_otros) ? editData.tipos_guia_otros : []),
      ],
    };
    const comp = calculateProfileCompleteness(liveCheckRecord, isEst ? 'estudiante' : 'guia');

    const handleUploadEditPitch = async (idx, file) => {
      if (!file) return;
      try {
        setLoading(true);
        const isVideo = file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v)$/i.test(file.name);
        const publicUrl = await uploadOperationsDocument(file, 'pitch_idiomas_guias');
        setEditData((prev) => {
          const next = [...(prev.idiomas_full || [])];
          if (next[idx]) {
            next[idx] = {
              ...next[idx],
              pitch_url: publicUrl,
              pitch_tipo: isVideo ? 'video' : 'audio',
              pitch_nombre: file.name,
            };
          }
          return { ...prev, idiomas_full: next };
        });
        addToast(`Pitch cargado para ${langsList[idx]?.idioma || 'idioma'}. Recuerda guardar cambios.`, 'success');
      } catch (err) {
        addToast('No se pudo subir el pitch: ' + (err.message || ''), 'error');
      } finally {
        setLoading(false);
      }
    };

    const toggleChipItem = (field, val) => {
      const current = Array.isArray(editData[field]) ? editData[field] : [];
      const exists = current.includes(val);
      setEditData({
        ...editData,
        [field]: exists ? current.filter((x) => x !== val) : [...current, val],
      });
    };

    const addCustomChipItem = (field, draftKey) => {
      const raw = String(editData[draftKey] || '').trim();
      if (!raw) return;
      const current = Array.isArray(editData[field]) ? editData[field] : [];
      if (!current.some((x) => x.toLowerCase() === raw.toLowerCase())) {
        setEditData({ ...editData, [field]: [...current, raw], [draftKey]: '' });
      } else {
        setEditData({ ...editData, [draftKey]: '' });
      }
    };

    const renderFileRow = ({ label, urlValue, fileKey, expiryKey, expiryValue, accept = '.pdf,image/*' }) => {
      const pendingFile = editData[fileKey];
      return (
        <div
          style={{
            padding: '12px 14px',
            borderRadius: '12px',
            border: '1px solid #cbd5e1',
            background: '#ffffff',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <strong style={{ fontSize: '0.84rem', color: '#0A3B31' }}>{label}</strong>
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              {pendingFile instanceof File ? (
                <span className="doc-badge doc-badge-warning">📎 Nuevo: {pendingFile.name}</span>
              ) : urlValue ? (
                <>
                  <span className="doc-badge doc-badge-valid">✅ Cargado</span>
                  <a href={urlValue} target="_blank" rel="noreferrer" className="btn-view-doc" style={{ padding: '4px 10px', fontSize: '0.75rem' }}>
                    Ver
                  </a>
                </>
              ) : (
                <span className="doc-badge doc-badge-warning">Pendiente</span>
              )}
            </div>
          </div>
          <input type="file" name={fileKey} accept={accept} onChange={handleEditChange} className="form-control" style={{ fontSize: '0.8rem' }} />
          {expiryKey && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', borderTop: '1px solid #f1f5f9', paddingTop: '6px' }}>
              <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#475569' }}>Fecha Vencimiento:</span>
              <input
                type="date"
                name={expiryKey}
                value={expiryValue || ''}
                onChange={handleEditChange}
                className="form-control"
                style={{ width: 'auto', padding: '4px 8px', fontSize: '0.8rem' }}
              />
            </div>
          )}
        </div>
      );
    };

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        {/* PANEL SUPERIOR DE COMPLETITUD Y QUÉ FALTA */}
        <div
          style={{
            padding: '16px 20px',
            borderRadius: '14px',
            background: comp.isReadyForSubmission ? '#ecfdf5' : '#fffbeb',
            border: `1.5px solid ${comp.isReadyForSubmission ? '#6ee7b7' : '#fcd34d'}`,
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <div>
              <h4 style={{ margin: 0, color: '#0A3B31', fontSize: '1.02rem', fontWeight: 800 }}>
                Editor Integral de Perfil ({isEst ? 'Guía Junior / Estudiante' : 'Guía PRO'}) — Completitud: {comp.percent}%
              </h4>
              <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: '#475569' }}>
                {comp.isReadyForSubmission
                  ? '¡Este perfil tiene todos los requisitos obligatorios completos!'
                  : `Faltan ${comp.missingItems.length} requisito(s) obligatorio(s). Puedes completarlos aquí mismo y guardar.`}
              </p>
              {hasUnsavedEditChanges && (
                <div
                  style={{
                    marginTop: '8px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '5px 12px',
                    borderRadius: '8px',
                    background: '#fef3c7',
                    border: '1px solid #f59e0b',
                    color: '#92400e',
                    fontSize: '0.8rem',
                    fontWeight: 800,
                  }}
                >
                  ⚠️ Tienes cambios sin guardar en este perfil — recuerda presionar Guardar Cambios.
                </div>
              )}
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button type="button" onClick={() => handleUpdateRecord(table, record.id)} className="btn btn-save" disabled={loading}>
                <Save size={16} /> {loading ? 'Guardando...' : 'Guardar Cambios'}
              </button>
              <button type="button" onClick={cancelEditing} className="btn btn-cancel">
                Cancelar
              </button>
            </div>
          </div>

          <div style={{ width: '100%', height: '8px', background: 'rgba(0,0,0,0.08)', borderRadius: '999px', overflow: 'hidden' }}>
            <div
              style={{
                width: `${comp.percent}%`,
                height: '100%',
                background: 'linear-gradient(90deg, #0E5B4C 0%, #9FC05A 100%)',
                transition: 'width 0.25s ease',
              }}
            />
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {comp.items.map((it) => (
              <span
                key={it.id}
                style={{
                  fontSize: '0.73rem',
                  fontWeight: 700,
                  padding: '3px 9px',
                  borderRadius: '999px',
                  background: it.done ? '#dcfce7' : '#fef3c7',
                  color: it.done ? '#166534' : '#92400e',
                  border: `1px solid ${it.done ? '#86efac' : '#fde68a'}`,
                }}
              >
                {it.done ? '✅' : '⚠️ Falta:'} {it.label}
              </span>
            ))}
          </div>
        </div>

        {/* SECCIÓN 1: FOTOGRAFÍAS Y DOCUMENTOS DE ACREDITACIÓN */}
        <div className="edit-form-grid">
          <div className="full-width-divider">1. Fotografías, Documentos (Lado A/B) y Fechas de Vencimiento</div>
          <div className="full-width" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
            {renderFileRow({ label: 'Fotografía de Rostro / Perfil *', urlValue: editData.url_foto, fileKey: 'file_foto', accept: 'image/*' })}
            {renderFileRow({ label: 'Imagen de Portada (Perfil Público)', urlValue: editData.portada_url, fileKey: 'file_portada', accept: 'image/*' })}
            {renderFileRow({ label: 'Currículum Vitae (PDF / Imagen) *', urlValue: editData.url_cv, fileKey: 'file_cv' })}
            {!isEst && renderFileRow({ label: 'Registro SERNATUR *', urlValue: editData.url_sernatur, fileKey: 'file_sernatur', expiryKey: 'sernatur_vencimiento', expiryValue: editData.sernatur_vencimiento })}
            {!isEst && renderFileRow({ label: 'Certificado WFR / WAFA / Primeros Auxilios *', urlValue: editData.url_primeros_auxilios, fileKey: 'file_wfr', expiryKey: 'primeros_auxilios_vencimiento', expiryValue: editData.primeros_auxilios_vencimiento })}
            {renderFileRow({ label: 'Carnet de Identidad — Lado A (Anverso) *', urlValue: editData.url_carnet, fileKey: 'file_carnet', expiryKey: 'carnet_vencimiento', expiryValue: editData.carnet_vencimiento })}
            {renderFileRow({ label: 'Carnet de Identidad — Lado B (Reverso) *', urlValue: editData.url_carnet_reverso, fileKey: 'file_carnet_reverso' })}
            {renderFileRow({ label: 'Licencia de Conducir — Lado A (Opcional)', urlValue: editData.url_licencia_conducir, fileKey: 'file_licencia', expiryKey: 'licencia_conducir_vencimiento', expiryValue: editData.licencia_conducir_vencimiento })}
            {renderFileRow({ label: 'Licencia de Conducir — Lado B (Opcional)', urlValue: editData.url_licencia_conducir_reverso, fileKey: 'file_licencia_reverso' })}
            {isEst
              ? renderFileRow({ label: 'Certificado Alumno Regular / Cursos', urlValue: editData.url_certificaciones, fileKey: 'file_certificaciones' })
              : renderFileRow({ label: 'Otras Certificaciones o Cursos', urlValue: editData.url_otras_certificaciones, fileKey: 'file_otras' })}
          </div>

          {/* SECCIÓN 2: IDENTIDAD, RUT Y BIO PÚBLICA */}
          <div className="full-width-divider">2. Identidad, RUT, Credencial Pública y Estado</div>
          <div className="form-group"><label>Nombres (Registro) *</label><input name="nombres" value={editData.nombres || ''} onChange={handleEditChange} className="form-control" /></div>
          <div className="form-group"><label>Apellidos (Registro) *</label><input name="apellidos" value={editData.apellidos || ''} onChange={handleEditChange} className="form-control" /></div>
          <div className="form-group"><label>RUT / Documento Identidad (Privado) *</label><input name="rut" placeholder="12.345.678-9" value={editData.rut || ''} onChange={handleEditChange} className="form-control" /></div>
          <div className="form-group"><label>Email de Contacto *</label><input name="email" value={editData.email || ''} onChange={handleEditChange} className="form-control" /></div>
          <div className="form-group"><label>Teléfono *</label><input name="telefono" value={editData.telefono || ''} onChange={handleEditChange} className="form-control" /></div>
          <div className="form-group"><label>Nacionalidad</label><input name="nacionalidad" value={editData.nacionalidad || ''} onChange={handleEditChange} className="form-control" /></div>
          <div className="form-group"><label>Edad *</label><input type="number" name="edad" value={editData.edad || ''} onChange={handleEditChange} className="form-control" /></div>
          <div className="form-group">
            <label>Región Base de Operación *</label>
            <select name="ciudad_residencia" value={editData.ciudad_residencia || ''} onChange={handleEditChange} className="form-control">
              <option value="" disabled>Seleccione una región</option>
              {REGIONES_ADMIN_CHILE.map((reg) => (
                <option key={reg} value={reg}>{reg}</option>
              ))}
            </select>
          </div>
          {!isEst ? (
            <>
              <div className="form-group"><label>Zonas de Trabajo</label><input name="ciudad_trabajo" value={editData.ciudad_trabajo || ''} onChange={handleEditChange} className="form-control" /></div>
              <div className="form-group"><label>Localidades Extra</label><input name="localidades_extra" value={editData.localidades_extra || ''} onChange={handleEditChange} className="form-control" /></div>
              <div className="form-group">
                <label>Nivel Profesional</label>
                <select name="nivel" value={editData.nivel || 'senior'} onChange={handleEditChange} className="form-control">
                  <option value="full">Guía Full</option>
                  <option value="senior">Guía Senior</option>
                  <option value="junior">Guía Junior</option>
                </select>
              </div>
              <div className="form-group"><label>Código de Guía</label><input name="codigo" value={editData.codigo || ''} onChange={handleEditChange} className="form-control" /></div>
            </>
          ) : (
            <div className="form-group"><label>Institución Académica / Carrera *</label><input name="institucion" value={editData.institucion || ''} onChange={handleEditChange} className="form-control" /></div>
          )}
          <div className="form-group">
            <label>Estado del Perfil</label>
            <select name="estado" value={editData.estado || 'pendiente'} onChange={handleEditChange} className="form-control">
              <option value="pendiente">Pendiente</option>
              <option value="aprobado">Aprobado</option>
              <option value="pausado">Pausado (Oculto temporalmente)</option>
              <option value="rechazado">Rechazado</option>
            </select>
          </div>
          <div className="form-group">
            <label>Habilitado SII (Boletas)</label>
            <select name="habilitado_sii" value={editData.habilitado_sii || 'si'} onChange={handleEditChange} className="form-control">
              <option value="si">Sí</option>
              <option value="no">No</option>
              <option value="tramite">En trámite</option>
            </select>
          </div>
          <div className="form-group"><label>Nombre Público (Credencial)</label><input name="nombre_visual" value={editData.nombre_visual || ''} onChange={handleEditChange} className="form-control" placeholder="Ej: Joaquín" /></div>
          <div className="form-group"><label>Apellido Público (Credencial)</label><input name="apellido_visual" value={editData.apellido_visual || ''} onChange={handleEditChange} className="form-control" placeholder="Ej: G." /></div>
          <div className="full-width"><label>Titular Profesional (Bajo el nombre en Perfil Público)</label><input name="titular_profesional" value={editData.titular_profesional || ''} onChange={handleEditChange} className="form-control" placeholder="Ej: Guía Especialista en Alta Montaña y Enoturismo" /></div>
          <div className="full-width"><label>Biografía Profesional * (Mín. 25 caracteres)</label><textarea name="biografia" value={editData.biografia || ''} onChange={handleEditChange} className="form-control" style={{ height: '90px' }} /></div>

          {/* SECCIÓN 3: TIPOS DE GUÍA Y ESPECIALIDADES */}
          {!isEst && (
            <>
              <div className="full-width-divider">3. Tipos de Guía y Especialidades *</div>
              <div className="full-width">
                <TipoGuiaSelector
                  selected={Array.isArray(editData.tipos_guia) ? editData.tipos_guia : []}
                  onChangeSelected={(list) => setEditData({ ...editData, tipos_guia: list })}
                  otros={Array.isArray(editData.tipos_guia_otros) ? editData.tipos_guia_otros : []}
                  onChangeOtros={(list) => setEditData({ ...editData, tipos_guia_otros: list })}
                />
              </div>
            </>
          )}

          {/* SECCIÓN 4: IDIOMAS (NIVEL Y PITCH), EDUCACIÓN Y EXPERIENCIA */}
          <div className="full-width-divider">4. Idiomas (con Nivel &amp; Pitch Audio/Video), Educación y Rutas Dominadas *</div>
          <div className="full-width" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {langsList.map((item, idx) => (
              <div
                key={idx}
                style={{
                  padding: '12px 14px',
                  borderRadius: '10px',
                  border: `1.5px solid ${item.pitch_url ? '#a7f3d0' : '#f59e0b'}`,
                  background: '#ffffff',
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '10px',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', flex: 1, minWidth: '240px' }}>
                  <input
                    type="text"
                    className="form-control"
                    style={{ maxWidth: '170px' }}
                    placeholder="Ej: Inglés"
                    value={item.idioma}
                    onChange={(e) => {
                      const next = [...langsList];
                      next[idx] = { ...next[idx], idioma: e.target.value };
                      setEditData({ ...editData, idiomas_full: next });
                    }}
                  />
                  <select
                    className="form-control"
                    style={{ maxWidth: '185px' }}
                    value={item.nivel || 'Avanzado / C1-C2'}
                    onChange={(e) => {
                      const next = [...langsList];
                      next[idx] = { ...next[idx], nivel: e.target.value };
                      setEditData({ ...editData, idiomas_full: next });
                    }}
                  >
                    <option value="Nativo">Nativo</option>
                    <option value="Avanzado / C1-C2">Avanzado / C1-C2</option>
                    <option value="Intermedio / B1-B2">Intermedio / B1-B2</option>
                    <option value="Básico / A2">Básico / A2</option>
                  </select>
                </div>

                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  {item.pitch_url ? (
                    <>
                      <span className="doc-badge doc-badge-valid">✅ Pitch ({item.pitch_tipo === 'video' ? 'Video' : 'Audio'})</span>
                      <a href={item.pitch_url} target="_blank" rel="noreferrer" className="btn-view-doc" style={{ padding: '4px 10px', fontSize: '0.75rem' }}>
                        Reproducir
                      </a>
                    </>
                  ) : (
                    <span className="doc-badge doc-badge-warning">⚠️ Falta Pitch</span>
                  )}
                  <label className="admin-quick-pill" style={{ cursor: 'pointer', margin: 0 }}>
                    <Upload size={13} /> {item.pitch_url ? 'Reemplazar Pitch' : 'Subir Pitch'}
                    <input
                      type="file"
                      accept="audio/*,video/*,.mp3,.wav,.m4a,.mp4,.webm,.mov"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadEditPitch(idx, f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {langsList.length > 1 && (
                    <button
                      type="button"
                      className="btn-action delete"
                      title="Quitar idioma"
                      onClick={() => {
                        const next = langsList.filter((_, i) => i !== idx);
                        setEditData({ ...editData, idiomas_full: next });
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            ))}
            <div>
              <button
                type="button"
                className="admin-quick-pill"
                onClick={() =>
                  setEditData({
                    ...editData,
                    idiomas_full: [...langsList, { idioma: '', nivel: 'Avanzado / C1-C2', pitch_url: '', pitch_tipo: 'audio', pitch_nombre: '' }],
                  })
                }
              >
                <Plus size={14} /> Agregar Otro Idioma
              </button>
            </div>
          </div>

          <div className="full-width"><label>Educación y Títulos *</label><textarea name="educacion" value={editData.educacion || ''} onChange={handleEditChange} className="form-control" style={{ height: '80px' }} /></div>
          {!isEst ? (
            <div className="full-width"><label>Rutas y Experiencia en Terreno *</label><textarea name="rutas_experiencia" value={editData.rutas_experiencia || ''} onChange={handleEditChange} className="form-control" style={{ height: '85px' }} /></div>
          ) : (
            <div className="full-width"><label>Experiencia en Terreno y Prácticas *</label><textarea name="experiencia_terreno" value={editData.experiencia_terreno || editData.rutas_experiencia || ''} onChange={handleEditChange} className="form-control" style={{ height: '85px' }} /></div>
          )}

          {/* SECCIÓN 5: EQUIPAMIENTO Y MODALIDADES */}
          <div className="full-width-divider">5. Equipamiento Técnico y Modalidades de Servicio</div>
          <div className="full-width" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
            <div style={{ padding: '12px', border: '1px solid #e2e8f0', borderRadius: '10px', background: '#f8fafc' }}>
              <strong style={{ display: 'block', marginBottom: '8px', fontSize: '0.84rem', color: '#0A3B31' }}>Equipamiento Técnico Disponible</strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
                {Array.from(new Set([...EQUIPAMIENTO_ADMIN_OPCIONES, ...(Array.isArray(editData.equipamiento) ? editData.equipamiento : [])])).map((opt) => {
                  const active = (editData.equipamiento || []).includes(opt);
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => toggleChipItem('equipamiento', opt)}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '999px',
                        border: `1px solid ${active ? '#0E5B4C' : '#cbd5e1'}`,
                        background: active ? '#0E5B4C' : '#ffffff',
                        color: active ? '#ffffff' : '#334155',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {active ? '✓ ' : '+ '}
                      {opt}
                    </button>
                  );
                })}
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  type="text"
                  name="equipamientoDraft"
                  placeholder="Agregar otro equipo..."
                  value={editData.equipamientoDraft || ''}
                  onChange={handleEditChange}
                  className="form-control"
                  style={{ fontSize: '0.8rem' }}
                />
                <button type="button" onClick={() => addCustomChipItem('equipamiento', 'equipamientoDraft')} className="admin-quick-pill">
                  Agregar
                </button>
              </div>
            </div>

            <div style={{ padding: '12px', border: '1px solid #e2e8f0', borderRadius: '10px', background: '#f8fafc' }}>
              <strong style={{ display: 'block', marginBottom: '8px', fontSize: '0.84rem', color: '#0A3B31' }}>Modalidades de Guiado</strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
                {Array.from(new Set([...MODALIDADES_ADMIN_OPCIONES, ...(Array.isArray(editData.modalidades) ? editData.modalidades : [])])).map((opt) => {
                  const active = (editData.modalidades || []).includes(opt);
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => toggleChipItem('modalidades', opt)}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '999px',
                        border: `1px solid ${active ? '#0E5B4C' : '#cbd5e1'}`,
                        background: active ? '#0E5B4C' : '#ffffff',
                        color: active ? '#ffffff' : '#334155',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {active ? '✓ ' : '+ '}
                      {opt}
                    </button>
                  );
                })}
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  type="text"
                  name="modalidadDraft"
                  placeholder="Agregar otra modalidad..."
                  value={editData.modalidadDraft || ''}
                  onChange={handleEditChange}
                  className="form-control"
                  style={{ fontSize: '0.8rem' }}
                />
                <button type="button" onClick={() => addCustomChipItem('modalidades', 'modalidadDraft')} className="admin-quick-pill">
                  Agregar
                </button>
              </div>
            </div>
          </div>

          {/* SECCIÓN 6: DATOS BANCARIOS PRIVADOS */}
          <div className="full-width-divider">6. Datos Bancarios para Transferencias y Liquidaciones *</div>
          <div className="form-group">
            <label>Banco *</label>
            <select name="banco" value={editData.banco || ''} onChange={handleEditChange} className="form-control">
              <option value="">Selecciona banco...</option>
              <option value="Banco de Chile / Edwards">Banco de Chile / Edwards</option>
              <option value="BancoEstado">BancoEstado</option>
              <option value="Banco Santander">Banco Santander</option>
              <option value="BCI">BCI</option>
              <option value="Scotiabank">Scotiabank</option>
              <option value="Itaú">Itaú</option>
              <option value="Banco BICE">Banco BICE</option>
              <option value="Banco Security">Banco Security</option>
              <option value="Banco Falabella">Banco Falabella</option>
              <option value="Banco Ripley">Banco Ripley</option>
              <option value="Banco Consorcio">Banco Consorcio</option>
              <option value="Mercado Pago / Tenpo / Otro">Mercado Pago / Tenpo / Otro</option>
            </select>
          </div>
          <div className="form-group">
            <label>Tipo de Cuenta *</label>
            <select name="tipo_cuenta" value={editData.tipo_cuenta || 'Cuenta Corriente'} onChange={handleEditChange} className="form-control">
              <option value="Cuenta Corriente">Cuenta Corriente</option>
              <option value="Cuenta Vista / CuentaRUT">Cuenta Vista / CuentaRUT</option>
              <option value="Cuenta de Ahorro">Cuenta de Ahorro</option>
            </select>
          </div>
          <div className="form-group"><label>Número de Cuenta *</label><input name="numero_cuenta" placeholder="00-123-45678-9" value={editData.numero_cuenta || ''} onChange={handleEditChange} className="form-control" /></div>
          <div className="form-group">
            <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>RUT del Titular *</span>
              {editData.rut && editData.titular_rut !== editData.rut && (
                <button
                  type="button"
                  onClick={() => setEditData({ ...editData, titular_rut: editData.rut })}
                  style={{ border: 'none', background: 'transparent', color: '#0E5B4C', fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer', textDecoration: 'underline', padding: 0 }}
                >
                  Usar mismo RUT
                </button>
              )}
            </label>
            <input name="titular_rut" placeholder="12.345.678-9" value={editData.titular_rut || ''} onChange={handleEditChange} className="form-control" />
          </div>
          <div className="form-group"><label>Nombre Completo del Titular *</label><input name="titular_nombre" value={editData.titular_nombre || ''} onChange={handleEditChange} className="form-control" /></div>
          <div className="form-group"><label>Correo para Comprobante de Pago</label><input type="email" name="email_pagos" value={editData.email_pagos || ''} onChange={handleEditChange} className="form-control" /></div>

          <div className="edit-actions">
            <button type="button" onClick={() => handleUpdateRecord(table, record.id)} className="btn btn-save" disabled={loading}>
              <Save size={16} /> {loading ? 'Guardando...' : 'Guardar Cambios'}
            </button>
            <button type="button" onClick={cancelEditing} className="btn btn-cancel">Cancelar</button>
          </div>
        </div>
      </div>
    );
  };

  const renderEmpresaEditForm = (record = {}, isNew = false) => {
    const targetId = isNew ? 'new' : record.id;
    const comp = getEmpresaCompleteness({
      ...editData,
      contrato_pdf_url: editData.contrato_pdf_url || (editData.file_contrato_b2b ? 'pending' : ''),
    });

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem', marginBottom: isNew ? '1.5rem' : 0 }}>
        {/* BARRA SUPERIOR DE COMPLETITUD B2B Y ACCIONES */}
        <div
          style={{
            padding: '16px 20px',
            borderRadius: '14px',
            background: comp.isComplete ? '#ecfdf5' : '#fffbeb',
            border: `1.5px solid ${comp.isComplete ? '#6ee7b7' : '#fcd34d'}`,
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <div>
              <h4 style={{ margin: 0, color: '#0A3B31', fontSize: '1.02rem', fontWeight: 800 }}>
                {isNew ? 'Registrar Nueva Empresa B2B' : `Editor Integral Cliente B2B — ${editData.nombre_empresa || record.nombre_empresa || 'Empresa'}`} · Completitud SII &amp; Contrato: {comp.percent}%
              </h4>
              <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: '#475569' }}>
                {comp.isComplete
                  ? 'Cuenta B2B con datos de contacto, ficha tributaria SII y contrato comercial completos.'
                  : `Faltan ${comp.missingItems.length} elemento(s) por completar. Puedes editar los datos directamente aquí para asistir al cliente.`}
              </p>
              {hasUnsavedEditChanges && (
                <div
                  style={{
                    marginTop: '8px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '5px 12px',
                    borderRadius: '8px',
                    background: '#fef3c7',
                    border: '1px solid #f59e0b',
                    color: '#92400e',
                    fontSize: '0.8rem',
                    fontWeight: 800,
                  }}
                >
                  ⚠️ Tienes cambios sin guardar — recuerda presionar &ldquo;{isNew ? 'Crear Empresa' : 'Guardar Cambios'}&rdquo; antes de salir.
                </div>
              )}
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button type="button" onClick={() => handleUpdateRecord('empresas', targetId)} className="btn btn-save" disabled={loading}>
                <Save size={16} /> {loading ? 'Guardando...' : isNew ? 'Crear Empresa' : 'Guardar Cambios'}
              </button>
              <button type="button" onClick={cancelEditing} className="btn btn-cancel">
                <CloseIcon size={16} /> Cancelar
              </button>
            </div>
          </div>

          <div style={{ width: '100%', height: '8px', background: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
            <div style={{ width: `${comp.percent}%`, height: '100%', background: comp.isComplete ? '#16a34a' : '#f59e0b', transition: 'width 0.25s ease' }} />
          </div>

          {!comp.isComplete && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {comp.items.map((item) => (
                <span
                  key={item.id}
                  style={{
                    fontSize: '0.73rem',
                    fontWeight: 700,
                    padding: '3px 9px',
                    borderRadius: '999px',
                    background: item.done ? '#dcfce7' : '#fee2e2',
                    color: item.done ? '#166534' : '#991b1b',
                  }}
                >
                  {item.done ? '✅' : '⛔'} {item.label}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="edit-form-grid" style={isNew ? { margin: 0 } : undefined}>
          {/* 1. DATOS COMERCIALES, CONTACTO Y ACCESO */}
          <div className="full-width-divider">1. Datos Comerciales, Contacto y Acceso Portal B2B</div>
          <div className="form-group">
            <label>Nombre Comercial de la Empresa *</label>
            <input name="nombre_empresa" value={editData.nombre_empresa || ''} onChange={handleEditChange} className="form-control" placeholder="Ej: Turismo Patagonia Excursiones" required />
          </div>
          <div className="form-group">
            <label>Tipo de Operador Turístico</label>
            <select name="tipo_operador" value={editData.tipo_operador || ''} onChange={handleEditChange} className="form-control">
              <option value="">Selecciona categoría...</option>
              <option value="Tour Operador Receptivo (Incoming)">Tour Operador Receptivo (Incoming)</option>
              <option value="Agencia de Viajes Nacional">Agencia de Viajes Nacional</option>
              <option value="Operador de Giras de Estudio">Operador de Giras de Estudio</option>
              <option value="Agencia de Turismo Corporativo / MICE">Agencia de Turismo Corporativo / MICE</option>
              <option value="Cruceros y Excursiones de Costa">Cruceros y Excursiones de Costa</option>
              <option value="Hotel / Lodge / Enoturismo">Hotel / Lodge / Enoturismo</option>
              <option value="Transporte Turístico / otro">Transporte Turístico / otro</option>
            </select>
          </div>
          <div className="form-group">
            <label>Correo Electrónico (Login Portal B2B) *</label>
            <input type="email" name="email" value={editData.email || ''} onChange={handleEditChange} className="form-control" placeholder="correo@empresa.cl" required />
          </div>
          <div className="form-group">
            <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>{isNew ? 'Contraseña Temporal Inicial *' : 'Nueva Contraseña (Opcional)'}</span>
              <button
                type="button"
                onClick={() => {
                  const tempKey = 'GC-' + Math.random().toString(36).substring(2, 8).toUpperCase();
                  setEditData((prev) => ({ ...prev, password: tempKey, requiere_cambio_clave: true }));
                  addToast(`Clave generada: ${tempKey} (Recuerda guardar cambios).`, 'info');
                }}
                style={{ border: 'none', background: 'transparent', color: '#0E5B4C', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', textDecoration: 'underline', padding: 0 }}
              >
                Generar Clave GC
              </button>
            </label>
            <input
              type="text"
              name="password"
              value={editData.password || ''}
              onChange={handleEditChange}
              className="form-control"
              placeholder={isNew ? 'Ej: GC-XXXXXX' : 'Dejar vacío para mantener la clave actual'}
            />
          </div>
          <div className="form-group">
            <label>Contacto Principal / Operaciones *</label>
            <input name="contacto_nombre" value={editData.contacto_nombre || ''} onChange={handleEditChange} className="form-control" placeholder="Ej: Carlos Mendoza" />
          </div>
          <div className="form-group">
            <label>Teléfono Operativo / WhatsApp Tráfico *</label>
            <input name="telefono" value={editData.telefono || ''} onChange={handleEditChange} className="form-control" placeholder="+56 9 8765 4321" />
          </div>
          <div className="form-group">
            <label>Región</label>
            <select name="region" value={editData.region || ''} onChange={handleEditChange} className="form-control">
              <option value="">Selecciona región...</option>
              {REGIONES_ADMIN_CHILE.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label>Ciudad / Sede Operativa</label>
            <input name="ciudad" value={editData.ciudad || ''} onChange={handleEditChange} className="form-control" placeholder="Ej: Puerto Natales / Santiago" />
          </div>
          <div className="form-group">
            <label>Sitio Web</label>
            <input name="sitio_web" value={editData.sitio_web || ''} onChange={handleEditChange} className="form-control" placeholder="https://www.empresa.cl" />
          </div>
          <div className="form-group">
            <label>Estado Cuenta B2B</label>
            <select name="estado" value={editData.estado || 'activo'} onChange={handleEditChange} className="form-control">
              <option value="activo">Activo (Habilitado)</option>
              <option value="pendiente">Pendiente de Aprobación</option>
              <option value="inactivo">Inactivo / Pausado</option>
            </select>
          </div>
          <div className="form-group full-width">
            <label>Descripción / Notas Internas de Operación</label>
            <textarea
              name="descripcion"
              rows={2}
              value={editData.descripcion || ''}
              onChange={handleEditChange}
              className="form-control"
              placeholder="Tipo de grupos, frecuencia de salidas, requerimientos especiales..."
            />
          </div>

          {/* 2. DATOS TRIBUTARIOS Y FACTURACIÓN SII */}
          <div className="full-width-divider">2. Datos Tributarios y Facturación Electrónica (SII)</div>
          <div className="form-group">
            <label>RUT Empresa (Facturación SII)</label>
            <input
              name="rut_empresa"
              value={editData.rut_empresa || ''}
              onChange={(e) => setEditData((prev) => ({ ...prev, rut_empresa: formatRut(e.target.value) }))}
              className="form-control"
              placeholder="76.543.210-8"
            />
          </div>
          <div className="form-group">
            <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>Razón Social Legal</span>
              {editData.nombre_empresa && editData.razon_social !== editData.nombre_empresa && (
                <button
                  type="button"
                  onClick={() => setEditData((prev) => ({ ...prev, razon_social: prev.nombre_empresa }))}
                  style={{ border: 'none', background: 'transparent', color: '#0E5B4C', fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer', textDecoration: 'underline', padding: 0 }}
                >
                  Copiar Nombre Comercial
                </button>
              )}
            </label>
            <input name="razon_social" value={editData.razon_social || ''} onChange={handleEditChange} className="form-control" placeholder="Ej: Turismo Patagonia Ltda." />
          </div>
          <div className="form-group">
            <label>Giro Comercial</label>
            <input name="giro_comercial" value={editData.giro_comercial || ''} onChange={handleEditChange} className="form-control" placeholder="Ej: Agencia de Viajes y Tour Operador" />
          </div>
          <div className="form-group">
            <label>Dirección Tributaria / Comuna</label>
            <input name="direccion_tributaria" value={editData.direccion_tributaria || ''} onChange={handleEditChange} className="form-control" placeholder="Ej: Av. Providencia 1234, Providencia" />
          </div>
          <div className="form-group">
            <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>Correo Recepción de Facturas (DTE)</span>
              {editData.email && editData.email_facturacion !== editData.email && (
                <button
                  type="button"
                  onClick={() => setEditData((prev) => ({ ...prev, email_facturacion: prev.email }))}
                  style={{ border: 'none', background: 'transparent', color: '#0E5B4C', fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer', textDecoration: 'underline', padding: 0 }}
                >
                  Usar email principal
                </button>
              )}
            </label>
            <input type="email" name="email_facturacion" value={editData.email_facturacion || ''} onChange={handleEditChange} className="form-control" placeholder="dte@empresa.cl" />
          </div>
          <div className="form-group" style={{ justifyContent: 'center' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', background: '#f8fafc', padding: '10px 12px', borderRadius: '10px', border: '1px solid #e2e8f0', margin: 0 }}>
              <input
                type="checkbox"
                checked={Boolean(editData.habilitar_acuerdo_semanal)}
                onChange={(e) => setEditData((prev) => ({ ...prev, habilitar_acuerdo_semanal: e.target.checked }))}
                style={{ accentColor: '#0E5B4C', width: '16px', height: '16px' }}
              />
              <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0A3B31' }}>
                Habilitar Acuerdo de Cobro Semanal Consolidado B2B
              </span>
            </label>
          </div>

          {/* 3. CONTRATO COMERCIAL PERSONALIZADO PDF (B2B 1 A 1) */}
          <div className="full-width-divider">3. Contrato Comercial Personalizado B2B (PDF 1 a 1)</div>
          <div className="form-group full-width">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap', padding: '12px 14px', borderRadius: '10px', border: '1px solid #cbd5e1', background: '#fff' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.86rem', color: '#0A3B31' }}>
                  {editData.file_contrato_b2b instanceof File
                    ? `📎 Nuevo PDF listo para subir: ${editData.file_contrato_b2b.name}`
                    : editData.contrato_pdf_url
                      ? `📄 Contrato actual: ${editData.contrato_pdf_nombre || 'Contrato_Comercial_B2B.pdf'}`
                      : 'Sin contrato comercial PDF asignado a esta empresa.'}
                </div>
                {editData.contrato_firmado_at && (
                  <div style={{ fontSize: '0.78rem', color: '#166534', fontWeight: 700, marginTop: '3px' }}>
                    ✅ Firmado online el {new Date(editData.contrato_firmado_at).toLocaleDateString('es-CL')} por {editData.contrato_firmante_nombre || 'Representante Legal'}
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                {editData.contrato_pdf_url && (
                  <a href={editData.contrato_pdf_url} target="_blank" rel="noopener noreferrer" className="btn-view-doc">
                    Ver PDF Actual
                  </a>
                )}
                <input
                  type="file"
                  name="file_contrato_b2b"
                  accept="application/pdf"
                  onChange={handleEditChange}
                  className="form-control"
                  style={{ width: 'auto', fontSize: '0.8rem' }}
                />
              </div>
            </div>
          </div>

          <div className="edit-actions">
            <button type="button" onClick={() => handleUpdateRecord('empresas', targetId)} className="btn btn-save" disabled={loading}>
              <Save size={16} /> {loading ? 'Guardando...' : isNew ? 'Crear Empresa' : 'Guardar Cambios'}
            </button>
            <button type="button" onClick={cancelEditing} className="btn btn-cancel">
              <CloseIcon size={16} /> Cancelar
            </button>
          </div>
        </div>
      </div>
    );
  };

  const handleApproveStagedChangesAdmin = async (table, record) => {
    try {
      setLoading(true);
      await approveStagedProfileChanges(table, record);
      addToast(
        '¡Modificación de perfil aprobada! La nueva versión ya está publicada en Nuestros Guías.',
        'success'
      );
      await fetchData();
    } catch (err) {
      addToast(err.message || 'No se pudo aprobar la modificación.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const buildCorrectionMessage = (selectedLabels = [], recipientName = '', isEmpresa = false, serviceTitle = '') => {
    const cleanName = String(recipientName || '').trim() || (isEmpresa ? 'equipo' : 'guía');
    if (serviceTitle) {
      if (!selectedLabels || selectedLabels.length === 0) {
        return `Hola ${cleanName},\n\nRevisamos tu experiencia «${serviceTitle}» enviada a la Tienda de Guía a la Carta y te recomendamos ajustar algunos detalles antes de publicarla.\n\nPuedes editarla desde tu Panel del Guía en la pestaña "Mi Panel Social -> Mis Servicios Publicados" haciendo clic en "Corregir Experiencia Ahora".`;
      }
      const bullets = selectedLabels.map((lbl) => `• ${lbl}`).join('\n');
      return `Hola ${cleanName},\n\nRevisamos tu experiencia «${serviceTitle}» para la Tienda (/tienda) y te solicitamos realizar las siguientes correcciones o mejoras antes de su publicación oficial:\n\n${bullets}\n\nIngresa a tu Panel del Guía ("Mi Panel Social -> Mis Servicios Publicados"), haz clic en "Corregir Experiencia Ahora", guarda los cambios y volverá automáticamente a revisión prioritaria.\n\nEquipo Guía a la Carta`;
    }
    if (isEmpresa) {
      if (!selectedLabels || selectedLabels.length === 0) {
        return `Hola ${cleanName}, por favor revisa y completa la configuración pendiente de tu cuenta corporativa en el Portal B2B.`;
      }
      const bullets = selectedLabels.map((lbl) => `• ${lbl}`).join('\n');
      return `Hola equipo de ${cleanName},\n\nRevisamos su cuenta en el Portal de Empresas B2B de Guía a la Carta y les recomendamos completar los siguientes puntos para operar sin restricciones:\n\n${bullets}\n\nPueden actualizar esta información directamente desde su Portal B2B o respondernos por el Chat de Soporte Directo si necesitan que nuestro equipo lo configure por ustedes.\n\nSaludos cordiales,\nEquipo Guía a la Carta`;
    }
    if (!selectedLabels || selectedLabels.length === 0) {
      return `Hola ${cleanName}, por favor revisa y completa los datos indicados en tu perfil profesional para finalizar la validación.`;
    }
    const bullets = selectedLabels.map((lbl) => `• ${lbl}`).join('\n');
    return `Hola ${cleanName}, revisamos tu ficha profesional y te recomendamos realizar las siguientes mejoras o completar lo pendiente:\n\n${bullets}\n\nUna vez actualizado, guarda y reenvía tu perfil para revisarlo nuevamente.`;
  };

  const handleRequestEmpresaCorrectionAdmin = (emp) => {
    const comp = getEmpresaCompleteness(emp);
    const conSum = getContractSummary(emp, true);
    const opsCount = empresaUsuarios.filter((u) => u.empresa_id === emp.id && u.activo !== false).length;

    const detectedItems = (comp.missingItems || []).map((item) => ({
      id: `emp_missing_${item.id}`,
      label: `Completar ${item.label}`,
      detected: true,
      selected: true,
    }));

    if (opsCount === 0) {
      detectedItems.push({
        id: 'emp_no_ops',
        label: 'Configurar al menos 1 Operador Interno con PIN de 4 dígitos para trazabilidad de reservas',
        detected: true,
        selected: true,
      });
    }

    const extraSuggestions = [
      { id: 'emp_sug_rut', label: 'Verificar RUT Empresa, Razón Social y Giro Comercial para emisión de Factura DTE SII' },
      { id: 'emp_sug_sign', label: 'Revisar y firmar electrónicamente el Contrato Comercial B2B en la pestaña "Contrato de Mutuo Acuerdo"' },
      { id: 'emp_sug_templates', label: 'Guardar sus Plantillas de Rutas / Tours Frecuentes para agilizar futuras reservas' },
      { id: 'emp_sug_pay', label: 'Confirmar correo de finanzas para recepción automática de liquidaciones semanales lunes a lunes' },
    ].map((s) => ({ ...s, detected: false, selected: false }));

    const allOptions = [...detectedItems, ...extraSuggestions];
    const initialSelected = allOptions.filter((o) => o.selected).map((o) => o.label);
    const displayName = emp.nombre_empresa || emp.email || 'Empresa B2B';
    const initialNote = buildCorrectionMessage(
      initialSelected.length > 0 ? initialSelected : ['Verificar ficha tributaria y operadores B2B'],
      displayName,
      true
    );

    setCorrectionModal({
      table: 'empresas',
      record: emp,
      fullName: displayName,
      comp,
      expSum: null,
      conSum,
      options: allOptions,
      noteText: initialNote,
    });
  };

  const handleRequestCorrectionAdmin = (table, record) => {
    const isEst = table === 'postulaciones_estudiantes';
    const workingRec = getWorkingProfileData(record, isEst ? 'estudiante' : 'guia') || record;
    const comp = calculateProfileCompleteness(workingRec, isEst ? 'estudiante' : 'guia');
    const expSum = getRecordExpirySummary(workingRec, isEst);
    const conSum = getContractSummary(workingRec, false);

    const detectedItems = (comp.missingItems || []).map((item) => ({
      id: `missing_${item.id}`,
      label: `Completar ${item.label}`,
      detected: true,
      selected: true,
    }));

    if (expSum.status === 'expired' || expSum.status === 'expiring') {
      const expText =
        expSum.status === 'expired'
          ? 'Renovar y subir documentos vencidos (SERNATUR, WFR/WAFA, Carnet o Licencia) con su fecha vigente'
          : 'Actualizar documentos próximos a vencer (<= 30 días) antes de que restrinjan servicios';
      detectedItems.push({
        id: 'expiry_alert',
        label: expText,
        detected: true,
        selected: true,
      });
    }

    if (conSum.status !== 'firmado') {
      detectedItems.push({
        id: 'contract_sign',
        label: 'Leer y firmar electrónicamente el Contrato de Mutuo Acuerdo en la pestaña "Contrato de Mutuo Acuerdo"',
        detected: true,
        selected: false,
      });
    }

    const extraSuggestions = [
      { id: 'sug_photo', label: 'Mejorar calidad o encuadre de la Fotografía de Rostro / Perfil' },
      { id: 'sug_cover', label: 'Agregar o mejorar la Imagen de Portada de tu Perfil Público' },
      { id: 'sug_bio', label: 'Ampliar la Biografía Profesional detallando años de experiencia y enfoque' },
      { id: 'sug_rutas', label: 'Detallar mejor las Rutas Dominadas y experiencia en terreno' },
      { id: 'sug_pitch', label: 'Grabar nuevamente el Pitch de Idiomas (15–30s) con voz más clara y presentación' },
      { id: 'sug_carnet', label: 'Verificar que el Carnet de Identidad (Lado A y Lado B) sea completamente legible' },
      { id: 'sug_bank', label: 'Completar RUT y Datos Bancarios para habilitar transferencias de servicios' },
    ].map((s) => ({ ...s, detected: false, selected: false }));

    const allOptions = [...detectedItems, ...extraSuggestions];
    const initialSelected = allOptions.filter((o) => o.selected).map((o) => o.label);
    const fullName = `${record.nombres || ''} ${record.apellidos || ''}`.trim() || record.email || 'guía';
    const initialNote =
      initialSelected.length > 0
        ? buildCorrectionMessage(initialSelected, record.nombres || fullName, false)
        : (record.observacion_admin || buildCorrectionMessage(['Revisar detalles generales del perfil'], record.nombres || fullName, false));

    setCorrectionModal({
      table,
      record,
      fullName,
      comp,
      expSum,
      conSum,
      options: allOptions,
      noteText: initialNote,
    });
  };

  const calculateStoreServiceCompleteness = (srv = {}) => {
    const coverUrl = String(srv.foto_url || srv.imagen_portada || '').trim();
    const gallery = (
      Array.isArray(srv.galeria_fotos)
        ? srv.galeria_fotos
        : Array.isArray(srv.galeria)
          ? srv.galeria
          : []
    ).filter((u) => Boolean(String(u || '').trim()));
    const hasLangs =
      (Array.isArray(srv.idiomas) && srv.idiomas.filter(Boolean).length > 0) ||
      Boolean(String(srv.idiomasText || '').trim());
    const netTariff = Number(srv.tarifa_guia ?? srv.tarifa_liquida_guia ?? 0);

    const items = [
      {
        id: 'titulo',
        label: 'Título comercial descriptivo (mín. 10 caracteres)',
        done: String(srv.titulo || '').trim().length >= 10,
      },
      {
        id: 'subtitulo',
        label: 'Subtítulo comercial claro (mín. 10 caracteres)',
        done: String(srv.subtitulo || '').trim().length >= 10,
      },
      {
        id: 'portada',
        label: 'Fotografía de portada personalizada (no genérica)',
        done: Boolean(coverUrl) && !coverUrl.includes('/fondo-hero'),
      },
      {
        id: 'galeria',
        label: 'Galería con al menos 2 fotografías de la experiencia',
        done: gallery.length >= 2,
      },
      {
        id: 'descripcion',
        label: 'Descripción detallada e itinerario (mín. 80 caracteres)',
        done: String(srv.descripcion || '').trim().length >= 80,
      },
      {
        id: 'incluye',
        label: 'Detalle de Qué Incluye el servicio (mín. 15 caracteres)',
        done: String(srv.incluye || '').trim().length >= 15,
      },
      {
        id: 'no_incluye',
        label: 'Detalle de Qué No Incluye (mín. 8 caracteres)',
        done: String(srv.no_incluye || '').trim().length >= 8,
      },
      {
        id: 'logistica_tarifa',
        label: 'Tarifa líquida, región, duración e idiomas definidos',
        done:
          netTariff > 0 &&
          Boolean(String(srv.region || '').trim()) &&
          Boolean(String(srv.duracion || '').trim()) &&
          hasLangs,
      },
    ];
    const doneCount = items.filter((it) => it.done).length;
    return {
      percent: Math.round((doneCount / items.length) * 100),
      items,
      missingItems: items.filter((it) => !it.done),
      isReadyForSubmission: doneCount === items.length,
    };
  };

  const findGuideAuthorForStoreService = (srv = {}) => {
    const targetId = String(srv.autor_id || '');
    const targetCode = String(srv.autor_codigo || '').toUpperCase();
    const matchGuide = (g, isEst) => {
      if (targetId && (String(g.id) === targetId || String(g.original_id || '') === targetId)) {
        return true;
      }
      if (!targetCode) return false;
      const gCode = String(g.codigo || '').toUpperCase();
      const prefix = isEst ? 'EST:' : 'PRO:';
      const shortCode = `${prefix}${String(g.id || '').substring(0, 5).toUpperCase()}`;
      return gCode === targetCode || shortCode === targetCode;
    };

    const gPro = postulacionesGuias.find((g) => matchGuide(g, false));
    if (gPro) {
      return {
        guide: gPro,
        isStudent: false,
        actorId: gPro.id,
        actorNombre: `${gPro.nombres || ''} ${gPro.apellidos || ''}`.trim() || srv.autor_nombre_publico || 'Guía',
        email: gPro.email || null,
      };
    }
    const gEst = postulacionesEstudiantes.find((e) => matchGuide(e, true));
    if (gEst) {
      return {
        guide: gEst,
        isStudent: true,
        actorId: gEst.id,
        actorNombre: `${gEst.nombres || ''} ${gEst.apellidos || ''}`.trim() || srv.autor_nombre_publico || 'Guía Junior',
        email: gEst.email || null,
      };
    }
    return {
      guide: null,
      isStudent: srv.autor_rol === 'estudiante' || String(srv.autor_codigo || '').startsWith('EST:'),
      actorId: srv.autor_id || srv.id,
      actorNombre: srv.autor_nombre_publico || 'Guía',
      email: null,
    };
  };

  const handleRequestStoreServiceCorrectionAdmin = (srv) => {
    const comp = calculateStoreServiceCompleteness(srv);
    const authorInfo = findGuideAuthorForStoreService(srv);

    const detectedItems = (comp.missingItems || []).map((item) => ({
      id: `srv_missing_${item.id}`,
      label: `Completar o mejorar: ${item.label}`,
      detected: true,
      selected: true,
    }));

    const extraSuggestions = [
      { id: 'srv_sug_fotos', label: 'Subir fotografías horizontales de mayor nitidez y representativas de la ruta real' },
      { id: 'srv_sug_itinerario', label: 'Detallar horarios estimados, punto de encuentro y nivel de exigencia física' },
      { id: 'srv_sug_tarifa', label: 'Ajustar tarifa líquida y cupo máximo acorde al estándar de la categoría en /tienda' },
      { id: 'srv_sug_hermeticidad', label: 'Eliminar teléfonos, correos o enlaces externos del texto público (política de plataforma)' },
      { id: 'srv_sug_equipo', label: 'Especificar claramente equipamiento técnico requerido o sugerido para el pasajero' },
    ].map((s) => ({ ...s, detected: false, selected: false }));

    const allOptions = [...detectedItems, ...extraSuggestions];
    const initialSelected = allOptions.filter((o) => o.selected).map((o) => o.label);
    const shortAuthor = authorInfo.guide?.nombres || srv.autor_nombre_publico || 'guía';
    const initialNote = buildCorrectionMessage(
      initialSelected,
      shortAuthor,
      false,
      srv.titulo || 'Experiencia'
    );

    setCorrectionModal({
      table: 'servicios_tienda',
      record: srv,
      fullName: `${srv.autor_nombre_publico || authorInfo.actorNombre} — «${srv.titulo || 'Experiencia'}»`,
      recipientShortName: shortAuthor,
      serviceTitle: srv.titulo || 'Experiencia',
      comp,
      expSum: null,
      conSum: null,
      options: allOptions,
      noteText: initialNote,
    });
  };

  const handleSendCorrectionModal = async () => {
    if (!correctionModal) return;
    const cleanNote = String(correctionModal.noteText || '').trim();
    if (!cleanNote) {
      addToast('Escribe o selecciona al menos una recomendación antes de enviar.', 'warning');
      return;
    }
    try {
      setLoading(true);
      if (correctionModal.table === 'servicios_tienda') {
        const srv = correctionModal.record;
        await updateStoreServiceStatus(srv.id, 'correccion', cleanNote);
        setTiendaServices((prev) =>
          prev.map((s) =>
            String(s.id) === String(srv.id)
              ? { ...s, estado: 'correccion', observacion_admin: cleanNote, updated_at: new Date().toISOString() }
              : s
          )
        );
        if (previewStoreServiceModal && String(previewStoreServiceModal.id) === String(srv.id)) {
          setPreviewStoreServiceModal((prev) =>
            prev ? { ...prev, estado: 'correccion', observacion_admin: cleanNote } : null
          );
        }

        const authorInfo = findGuideAuthorForStoreService(srv);
        try {
          const room = await ensureSupportChat({
            actorTipo: authorInfo.isStudent ? 'estudiante' : 'guia',
            actorId: authorInfo.actorId,
            actorNombre: authorInfo.actorNombre,
          });
          if (room?.id && !room.isDemo) {
            await supabase.from('chat_mensajes').insert([
              {
                chat_id: room.id,
                autor_tipo: 'admin',
                autor_nombre: 'Administración Guía a la Carta',
                contenido: cleanNote,
                leido_admin: true,
                leido_empresa: true,
                leido_guia: false,
              },
            ]);
            await updateChatLastMessage(room.id, cleanNote);
          }
        } catch {
          // continuar si no hay chat en Supabase
        }

        if (authorInfo.email) {
          try {
            await emailService.send('correccion_perfil', {
              name: authorInfo.actorNombre,
              email: authorInfo.email,
              message: cleanNote,
            });
          } catch {
            // ignorar fallo secundario de correo
          }
        }

        addToast(
          `Corrección enviada a ${authorInfo.actorNombre}. La experiencia pasó a estado "En Corrección".`,
          'success'
        );
        setCorrectionModal(null);
        await loadAdminChats();
        return;
      }

      if (correctionModal.table === 'empresas') {
        const emp = correctionModal.record;
        try {
          const room = await ensureSupportChat({
            actorTipo: 'empresa',
            actorId: emp.id,
            actorNombre: emp.nombre_empresa,
          });
          if (room?.id && !room.isDemo) {
            await supabase.from('chat_mensajes').insert([
              {
                chat_id: room.id,
                autor_tipo: 'admin',
                autor_nombre: 'Administración Guía a la Carta',
                contenido: cleanNote,
                leido_admin: true,
                leido_empresa: false,
                leido_guia: true,
              },
            ]);
            await updateChatLastMessage(room.id, cleanNote);
          }
        } catch {
          // continuar si falla envío por chat
        }

        if (emp.email) {
          try {
            await emailService.send('correccion_empresa', {
              name: emp.contacto_nombre || emp.nombre_empresa,
              email: emp.email,
              message: cleanNote,
            });
          } catch {
            // ignorar fallo secundario de correo
          }
        }

        addToast(`Recomendaciones enviadas por correo y Chat B2B a "${emp.nombre_empresa}".`, 'success');
        setCorrectionModal(null);
        await loadAdminChats();
        return;
      }

      await requestProfileCorrection(correctionModal.table, correctionModal.record, cleanNote);
      addToast('Recomendaciones y puntos faltantes enviados al panel del usuario.', 'success');
      setCorrectionModal(null);
      await fetchData();
    } catch (err) {
      addToast(err.message || 'Error al enviar recomendaciones.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleModerateStoreService = async (serviceId, newStatus) => {
    try {
      const nextObs = newStatus === 'aprobado' ? null : undefined;
      await updateStoreServiceStatus(serviceId, newStatus, nextObs);
      setTiendaServices((prev) =>
        prev.map((s) =>
          String(s.id) === String(serviceId)
            ? {
                ...s,
                estado: newStatus,
                ...(newStatus === 'aprobado' ? { observacion_admin: null } : {}),
                updated_at: new Date().toISOString(),
              }
            : s
        )
      );
      if (previewStoreServiceModal && String(previewStoreServiceModal.id) === String(serviceId)) {
        setPreviewStoreServiceModal((prev) =>
          prev
            ? {
                ...prev,
                estado: newStatus,
                ...(newStatus === 'aprobado' ? { observacion_admin: null } : {}),
              }
            : null
        );
      }
      addToast(
        newStatus === 'aprobado'
          ? 'Experiencia aprobada y publicada en la Tienda (/tienda).'
          : 'Experiencia ocultada / rechazada de la Tienda.',
        'success'
      );
    } catch {
      addToast('Error al actualizar estado del servicio.', 'error');
    }
  };

  const handleTogglePauseStoreService = async (srv) => {
    const nextStatus = srv.estado === 'pausado' ? 'aprobado' : 'pausado';
    try {
      await updateStoreServiceStatus(srv.id, nextStatus, srv.observacion_admin ?? null);
      setTiendaServices((prev) =>
        prev.map((s) =>
          String(s.id) === String(srv.id)
            ? { ...s, estado: nextStatus, updated_at: new Date().toISOString() }
            : s
        )
      );
      if (previewStoreServiceModal && String(previewStoreServiceModal.id) === String(srv.id)) {
        setPreviewStoreServiceModal((prev) => (prev ? { ...prev, estado: nextStatus } : null));
      }
      addToast(
        nextStatus === 'pausado'
          ? `⏸️ Experiencia "${srv.titulo}" pausada temporalmente en /tienda.`
          : `✅ Experiencia "${srv.titulo}" reactivada y publicada en /tienda.`,
        'success'
      );
    } catch {
      addToast('No se pudo cambiar el estado de pausa de la experiencia.', 'error');
    }
  };

  const handleStartEditStoreService = (srv) => {
    const gallery = Array.isArray(srv.galeria_fotos)
      ? srv.galeria_fotos
      : Array.isArray(srv.galeria)
        ? srv.galeria
        : [];
    setStoreServiceDraft({
      id: srv.id,
      titulo: srv.titulo || '',
      subtitulo: srv.subtitulo || '',
      categoria: srv.categoria || 'Trekking y Montaña',
      region: srv.region || 'Metropolitana',
      destino_especifico: srv.destino_especifico || '',
      duracion: srv.duracion || 'Full Day (8 horas)',
      modalidad: srv.modalidad || 'Solo Guiado Profesional',
      dificultad: srv.dificultad || 'Moderado',
      cupo_maximo: srv.cupo_maximo ?? srv.capacidad_max ?? 12,
      idiomasText: Array.isArray(srv.idiomas) ? srv.idiomas.join(', ') : (srv.idiomasText || 'Español, Inglés'),
      operador_tipo: srv.operador_tipo || 'mismo',
      operador_nombre: srv.operador_nombre || '',
      descripcion: srv.descripcion || '',
      incluye: srv.incluye || '',
      no_incluye: srv.no_incluye || '',
      tarifa_guia: Number(srv.tarifa_guia ?? srv.tarifa_liquida_guia ?? 75000),
      comision_porcentaje: Number(srv.comision_porcentaje ?? srv.porcentaje_comision ?? 20),
      precio_publico: Number(srv.precio_publico || 0),
      foto_url: srv.foto_url || srv.imagen_portada || '',
      galeria_1: gallery[0] || '',
      galeria_2: gallery[1] || '',
      galeria_3: gallery[2] || '',
      estado: srv.estado || 'pendiente',
      observacion_admin: srv.observacion_admin || '',
      autor_id: srv.autor_id || '',
      autor_rol: srv.autor_rol || 'guia',
      autor_nombre_publico: srv.autor_nombre_publico || '',
      autor_codigo: srv.autor_codigo || '',
      autor_foto: srv.autor_foto || '',
      autor_nivel: srv.autor_nivel || 'Full',
      file_foto_portada: null,
    });
    setExpandedId(`tienda-${srv.id}`);
    setEditingStoreServiceId(srv.id);
  };

  const handleOpenNewStoreService = () => {
    if (editingStoreServiceId === 'new') {
      setEditingStoreServiceId(null);
      setStoreServiceDraft({});
      return;
    }
    setExpandedId(null);
    setEditingStoreServiceId('new');
    setStoreServiceDraft({
      titulo: '',
      subtitulo: '',
      categoria: 'Trekking y Montaña',
      region: 'Metropolitana',
      destino_especifico: '',
      duracion: 'Full Day (8 horas)',
      modalidad: 'Solo Guiado Profesional',
      dificultad: 'Moderado',
      cupo_maximo: 10,
      idiomasText: 'Español, Inglés',
      operador_tipo: 'mismo',
      operador_nombre: '',
      descripcion: '',
      incluye: 'Guiado profesional certificado SERNATUR, coordinación de ruta y botiquín WFR.',
      no_incluye: 'Transporte ni entradas a parques.',
      tarifa_guia: 75000,
      comision_porcentaje: 20,
      foto_url: '',
      galeria_1: '',
      galeria_2: '',
      galeria_3: '',
      estado: 'aprobado',
      observacion_admin: '',
      autor_id: '',
      autor_rol: 'guia',
      autor_nombre_publico: 'Guía Verificado',
      autor_codigo: 'PRO:ADMIN',
      autor_foto: '/logo.webp',
      autor_nivel: 'Full',
      file_foto_portada: null,
    });
  };

  const handleSaveStoreServiceAdmin = async () => {
    if (!String(storeServiceDraft.titulo || '').trim()) {
      addToast('Ingresa un título para la experiencia antes de guardar.', 'warning');
      return;
    }
    setLoading(true);
    try {
      let coverUrl = String(storeServiceDraft.foto_url || '').trim();
      if (storeServiceDraft.file_foto_portada instanceof File) {
        coverUrl = await uploadFile(storeServiceDraft.file_foto_portada, 'documentos', 'tienda');
      }
      const galleryClean = [
        storeServiceDraft.galeria_1,
        storeServiceDraft.galeria_2,
        storeServiceDraft.galeria_3,
      ]
        .map((u) => String(u || '').trim())
        .filter(Boolean);

      const {
        galeria_1: _galeria_1,
        galeria_2: _galeria_2,
        galeria_3: _galeria_3,
        file_foto_portada: _file_foto_portada,
        ...restDraft
      } = storeServiceDraft;

      const payload = {
        ...restDraft,
        foto_url: coverUrl || '/fondo-hero.webp',
        imagen_portada: coverUrl || '/fondo-hero.webp',
        galeria_fotos: galleryClean,
        idiomas: storeServiceDraft.idiomasText,
        capacidad_max: Number(storeServiceDraft.cupo_maximo || 12),
        cupo_maximo: Number(storeServiceDraft.cupo_maximo || 12),
        observacion_admin: String(storeServiceDraft.observacion_admin || '').trim() || null,
      };

      const saved = await updateStoreServiceAdmin(editingStoreServiceId, payload);
      setTiendaServices((prev) => {
        const exists = prev.some((s) => String(s.id) === String(saved.id));
        return exists
          ? prev.map((s) => (String(s.id) === String(saved.id) ? saved : s))
          : [saved, ...prev];
      });
      if (previewStoreServiceModal && String(previewStoreServiceModal.id) === String(saved.id)) {
        setPreviewStoreServiceModal(saved);
      }
      setEditingStoreServiceId(null);
      setStoreServiceDraft({});
      addToast(
        editingStoreServiceId === 'new'
          ? '✅ Nueva experiencia creada y guardada en el catálogo de Tienda.'
          : '✅ Cambios de la experiencia guardados correctamente.',
        'success'
      );
    } catch (err) {
      console.error('Error guardando servicio de tienda desde Admin:', err);
      addToast('No se pudo guardar la experiencia: ' + (err.message || ''), 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenGuideChatFromStoreService = async (srv) => {
    const authorInfo = findGuideAuthorForStoreService(srv);
    try {
      setLoading(true);
      const room = await ensureSupportChat({
        actorTipo: authorInfo.isStudent ? 'estudiante' : 'guia',
        actorId: authorInfo.actorId,
        actorNombre: authorInfo.actorNombre,
      });
      await loadAdminChats();
      if (room?.id) {
        setAdminActiveChatId(room.id);
      }
      setAdminChatFilter('soporte_guia');
      setActiveTab('mensajes');
    } catch (err) {
      console.error('Error abriendo chat con autor de tienda:', err);
      addToast('No se pudo abrir el chat con este guía.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const ActionButtons = ({ table, id, currentStatus, record }) => {
    const isReserva = table === 'reservas';
    const isGuia = table === 'postulaciones_guias';
    const isEstudiante = table === 'postulaciones_estudiantes';
    const isTalent = isGuia || isEstudiante;
    const hasStagedEdits = isTalent && hasPendingProfileEdits(record);
    const showPendingModeration =
      currentStatus === 'pendiente' ||
      currentStatus === 'nueva' ||
      currentStatus === 'borrador' ||
      currentStatus === 'correccion';
    const hasModerationControls =
      isGuia ||
      (isTalent && (currentStatus === 'aprobado' || currentStatus === 'pausado')) ||
      showPendingModeration;

    return (
      <div className="admin-actions" style={{ flexWrap: 'nowrap' }}>
        {/* Grupo 1: Consulta y Edición */}
        <button type="button" onClick={() => toggleExpand(id)} className="btn-action view" title="Ver Detalles">
          <Eye size={15} />
        </button>
        {editingId === id ? (
          <>
            <button
              type="button"
              onClick={() => handleUpdateRecord(table, id)}
              disabled={loading}
              className="btn-action"
              title={hasUnsavedEditChanges ? 'Tienes cambios sin guardar — Clic para guardar' : 'Guardar cambios del perfil'}
              style={{
                background: hasUnsavedEditChanges ? '#d97706' : '#0E5B4C',
                borderColor: hasUnsavedEditChanges ? '#b45309' : '#0A3B31',
                color: '#ffffff',
                padding: '0 10px',
                fontSize: '0.75rem',
                fontWeight: 800,
              }}
            >
              <Save size={14} /> {loading ? 'Guardando...' : hasUnsavedEditChanges ? 'Guardar *' : 'Guardar'}
            </button>
            <button
              type="button"
              onClick={cancelEditing}
              className="btn-action"
              title="Salir de edición"
              style={{
                background: '#f1f5f9',
                borderColor: '#cbd5e1',
                color: '#475569',
                width: '32px',
                minWidth: '32px',
                padding: 0,
              }}
            >
              <CloseIcon size={15} />
            </button>
          </>
        ) : (
          <button type="button" onClick={() => startEditing(record)} className="btn-action edit" title="Editar Datos">
            <Edit size={15} />
          </button>
        )}

        {isTalent && (
          <>
            <button
              type="button"
              onClick={() =>
                setPreviewProfileModal({
                  record,
                  role: isGuia ? 'guia' : 'estudiante',
                  viewStaged: hasStagedEdits,
                })
              }
              className="btn-action"
              title="Previsualizar Perfil Público Completo"
              style={{
                background: '#ecfdf5',
                borderColor: '#6ee7b7',
                color: '#065f46',
                padding: '0 9px',
                fontSize: '0.75rem',
                fontWeight: 700,
              }}
            >
              <Eye size={14} /> Perfil
            </button>

            {hasStagedEdits && (
              <button
                type="button"
                onClick={() => handleApproveStagedChangesAdmin(table, record)}
                className="btn-action"
                title="Aprobar y publicar la nueva modificación del perfil"
                style={{
                  background: '#ede9fe',
                  borderColor: '#a78bfa',
                  color: '#5b21b6',
                  padding: '0 9px',
                  fontSize: '0.75rem',
                  fontWeight: 800,
                }}
              >
                <Check size={14} /> Aprobar Cambios
              </button>
            )}
          </>
        )}

        {isReserva ? (
          <>
            <span className="admin-actions-sep" aria-hidden="true" />
            {/* Grupo 2 (Reservas): Comunicación */}
            <a
              href={`mailto:${record.email}?subject=Respuesta Solicitud Guía a la Carta&body=Hola ${record.contacto_nombre},`}
              className="btn-action email"
              title="Responder por Email"
              onClick={(e) => {
                if (!record.email) {
                  e.preventDefault();
                  alert('No hay email registrado');
                }
              }}
            >
              <Mail size={15} />
            </a>
            <a
              href={`https://wa.me/${record.telefono?.replace(/\s+/g, '').replace('+', '')}`}
              target="_blank"
              rel="noreferrer"
              className="btn-action whatsapp"
              title="Contactar por WhatsApp"
            >
              <MessageCircle size={15} />
            </a>
            <span className="admin-actions-sep" aria-hidden="true" />
            {/* Grupo 3 (Reservas): Estado y Eliminar */}
            <select
              className="status-selector-mini"
              value={currentStatus}
              onChange={(e) => updateStatus(table, id, e.target.value)}
            >
              <option value="nueva">Nueva</option>
              <option value="atendido">Atendido</option>
              <option value="realizado">Realizado</option>
            </select>
          </>
        ) : (
          <>
            {/* Grupo 2 (Talento): Comunicación y Accesos */}
            {isTalent && (
              <>
                <span className="admin-actions-sep" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => handleRequestCorrectionAdmin(table, record)}
                  className="btn-action"
                  title="Solicitar Corrección con Nota al Guía"
                  style={{
                    background: '#fffbeb',
                    borderColor: '#fde68a',
                    color: '#b45309',
                    width: '32px',
                    minWidth: '32px',
                    padding: 0,
                  }}
                >
                  <Bell size={15} />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    openFinanzasSupportChat({
                      actorTipo: isEstudiante ? 'estudiante' : 'guia',
                      actorId: record.id,
                      actorNombre:
                        `${record.nombres || ''} ${record.apellidos || ''}`.trim() ||
                        record.email ||
                        (isEstudiante ? 'Guía Junior' : 'Guía'),
                      filter: 'soporte_guia',
                    })
                  }
                  className="btn-action email"
                  title="Abrir Chat Interno con este Guía"
                >
                  <MessageCircle size={15} />
                </button>

                {currentStatus === 'aprobado' && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleSendCredentials(table, record)}
                      className="btn-action credentials"
                      title="Enviar Credenciales Actuales por Email"
                      style={{
                        background: '#f8fafc',
                        borderColor: '#e2e8f0',
                        color: '#475569',
                        width: '32px',
                        minWidth: '32px',
                        padding: 0,
                      }}
                    >
                      <Key size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleGenerateTempPassword(table, record)}
                      className="btn-action"
                      title="Generar Nueva Clave Temporal (Obliga cambio inmediato al entrar)"
                      style={{
                        background: '#fef3c7',
                        borderColor: '#fde68a',
                        color: '#92400e',
                        width: '32px',
                        minWidth: '32px',
                        padding: 0,
                      }}
                    >
                      <RefreshCw size={15} />
                    </button>
                  </>
                )}
              </>
            )}

            {/* Grupo 3: Nivel y Moderación */}
            {hasModerationControls && <span className="admin-actions-sep" aria-hidden="true" />}

            {isGuia && (
              <select
                className="status-selector-mini level-selector"
                value={record?.nivel || 'senior'}
                onChange={(e) => updateField(table, id, 'nivel', e.target.value)}
                title="Cambiar Nivel"
              >
                <option value="junior">Junior</option>
                <option value="full">Full</option>
                <option value="senior">Senior</option>
              </select>
            )}

            {isTalent && currentStatus === 'aprobado' && (
              <button
                type="button"
                onClick={() => updateStatus(table, id, 'pausado')}
                className="btn-action"
                title="Pausar Perfil (Ocultar temporalmente del catálogo público)"
                style={{ background: '#f8fafc', borderColor: '#cbd5e1', color: '#475569' }}
              >
                <Pause size={15} />
              </button>
            )}

            {isTalent && currentStatus === 'pausado' && (
              <>
                <button
                  type="button"
                  onClick={() => updateStatus(table, id, 'aprobado')}
                  className="btn-action approve"
                  title="Reactivar y Publicar Perfil"
                >
                  <Check size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => updateStatus(table, id, 'rechazado')}
                  className="btn-action reject"
                  title="Rechazar"
                >
                  <XCircle size={15} />
                </button>
              </>
            )}

            {showPendingModeration && (
              <>
                <button
                  type="button"
                  onClick={() => updateStatus(table, id, 'aprobado')}
                  className="btn-action approve"
                  title="Aprobar y Publicar Perfil"
                >
                  <Check size={15} />
                </button>
                {isTalent && (
                  <button
                    type="button"
                    onClick={() => updateStatus(table, id, 'pausado')}
                    className="btn-action"
                    title="Pausar Perfil (Ocultar temporalmente)"
                    style={{ background: '#f8fafc', borderColor: '#cbd5e1', color: '#475569' }}
                  >
                    <Pause size={15} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => updateStatus(table, id, 'rechazado')}
                  className="btn-action reject"
                  title="Rechazar"
                >
                  <XCircle size={15} />
                </button>
              </>
            )}
          </>
        )}

        <button type="button" onClick={() => handleDelete(table, id)} className="btn-action delete" title="Eliminar">
          <Trash2 size={15} />
        </button>
      </div>
    );
  };

  const mapToCredential = (g) => {
    if (!g) return {};
    const rawN = String(g.nombres || g.nombre || 'Guía').trim();
    
    return {
      nombre: (typeof g.nombre_visual === 'string') ? g.nombre_visual : rawN.split(' ')[0],
      apellidos: (typeof g.apellido_visual === 'string') ? g.apellido_visual : "",
      edad: g.edad || 0,
      nivel: g.nivel || 'senior',
      codigo: g.codigo || 'S/N',
      idiomas: Array.isArray(g.idiomas) ? g.idiomas.map(i => (typeof i === 'object' ? i?.idioma : i) || 'Español') : ['Español'],
      imagen: g.url_foto || '/guias/placeholder.png',
      biografia: String(g.biografia || 'Sin biografía'),
      formacion: typeof g.educacion === 'string' ? g.educacion.split('\n') : [],
      experiencia: typeof g.rutas_experiencia === 'string' ? g.rutas_experiencia.split('\n') : (typeof g.experiencia_terreno === 'string' ? g.experiencia_terreno.split('\n') : []),
      certificaciones: { 
        sernatur: !!g.url_sernatur, 
        wfr: !!g.url_primeros_auxilios,
        otras: !!g.url_otras_certificaciones
      }
    };
  };

  const matchesProfileStatusFilter = (item, filter, isStudent = false) => {
    if (filter === 'todos') return true;
    if (filter === 'cambios_pendientes') return hasPendingProfileEdits(item);
    if (filter === 'borrador') return item.estado === 'borrador' || item.estado === 'correccion';
    if (filter === 'docs_vencidos') return getRecordExpirySummary(item, isStudent).status === 'expired';
    if (filter === 'sin_contrato') return getContractSummary(item).status !== 'firmado';
    return item.estado === filter;
  };

  const filteredGuias = postulacionesGuias
    .filter(g => {
      if (!matchesProfileStatusFilter(g, statusFilter, false)) return false;
      if (!searchTerm) return true;
      const term = searchTerm.toLowerCase();
      const nameStr = `${g.nombres || ''} ${g.apellidos || ''} ${g.nombre_visual || ''} ${g.apellido_visual || ''}`.toLowerCase();
      const emailStr = (g.email || '').toLowerCase();
      const cityStr = (g.ciudad_residencia || '').toLowerCase();
      const langStr = Array.isArray(g.idiomas) 
        ? g.idiomas.map(i => (typeof i === 'object' ? i.idioma : i)).join(' ').toLowerCase()
        : 'español';
      return nameStr.includes(term) || emailStr.includes(term) || cityStr.includes(term) || langStr.includes(term);
    });

  const filteredEstudiantes = postulacionesEstudiantes
    .filter(e => {
      if (!matchesProfileStatusFilter(e, statusFilter, true)) return false;
      if (!searchTerm) return true;
      const term = searchTerm.toLowerCase();
      const nameStr = `${e.nombres || ''} ${e.apellidos || ''} ${e.nombre_visual || ''} ${e.apellido_visual || ''}`.toLowerCase();
      const emailStr = (e.email || '').toLowerCase();
      const cityStr = (e.ciudad_residencia || '').toLowerCase();
      const langStr = Array.isArray(e.idiomas) 
        ? e.idiomas.map(i => (typeof i === 'object' ? i.idioma : i)).join(' ').toLowerCase()
        : 'español';
      return nameStr.includes(term) || emailStr.includes(term) || cityStr.includes(term) || langStr.includes(term);
    });

  if (!isAuthenticated) {
    return (
      <div className={`admin-dashboard-pro admin-login-page ${theme}`}>
        <div className="login-card-pro" style={{ background: 'var(--panel-bg)', padding: '3rem', borderRadius: '20px', boxShadow: '0 20px 40px rgba(0,0,0,0.15)', width: '100%', maxWidth: '400px', textAlign: 'center' }}>
          <ShieldCheck size={48} style={{ color: 'var(--primary)', marginBottom: '1rem' }} />
          <h2 style={{ marginBottom: '0.5rem', color: 'var(--text-main)' }}>Panel Administrativo</h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: '2rem' }}>Acceso restringido a administradores</p>
          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} style={{ padding: '0.8rem', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--panel-bg)', color: 'var(--text-main)' }} required />
            <input type="password" placeholder="Contraseña" value={password} onChange={(e) => setPassword(e.target.value)} style={{ padding: '0.8rem', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--panel-bg)', color: 'var(--text-main)' }} required />
            <button type="submit" style={{ background: 'var(--primary)', color: 'white', padding: '0.8rem', borderRadius: '8px', border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>Entrar al Sistema</button>
          </form>
        </div>
      </div>
    );
  }

  const adminDispBadge = disponibilidad.filter(d => d.estado_bloqueo === 'bloqueado' && !d.admin_notificado).length;
  const adminTurnosBadge = openShiftsAdmin.filter(s => s.estado === 'abierto').length;
  const adminApoyoBadge = guideSupportRequestsAdmin.filter(r => r.estado === 'recibida' || r.estado === 'en_gestion').length;
  const adminTiendaBadge = tiendaServices.filter(s => s.estado === 'pendiente').length;
  const adminFinanzasBadge = b2bPayments.filter(p => p.estado_pago === 'comprobante_enviado').length + serviceOrdersList.filter(o => o.estado_pago_guia !== 'pagado').length;
  const adminMensajesBadge = Object.values(adminUnread).reduce((a, b) => a + b, 0) + chatAlerts.filter(a => !a.resuelta).length;
  const adminDocsAlertCount =
    postulacionesGuias.filter(g => getRecordExpirySummary(g, false).status === 'expired' || getRecordExpirySummary(g, false).status === 'expiring').length +
    postulacionesEstudiantes.filter(e => getRecordExpirySummary(e, true).status === 'expired' || getRecordExpirySummary(e, true).status === 'expiring').length;
  const adminContractsPendingCount =
    postulacionesGuias.filter(g => !g.contrato_firmado_at).length +
    postulacionesEstudiantes.filter(e => !e.contrato_firmado_at).length +
    empresas.filter(emp => !emp.contrato_firmado_at).length;
  const adminMarketplaceEscaladas = solicitudesMarketplaceAdmin.filter(s => s.estado === 'escalada' || s.estado === 'escalada_admin').length;

  const adminGroups = [
    {
      title: '1. Guías y Estudiantes',
      items: [
        {
          id: 'talento',
          label: 'Guías PRO & Estudiantes',
          mobileLabel: 'Talento',
          icon: Users,
          badge: (postulacionesGuias.filter(g => g.estado === 'pendiente' || hasPendingProfileEdits(g)).length + postulacionesEstudiantes.filter(e => e.estado === 'pendiente' || hasPendingProfileEdits(e)).length) || null,
          badgeTone: 'warning',
          description: 'Revisa fichas KYC, documentación con vencimientos, datos bancarios, contratos y aprueba o solicita correcciones en Guías PRO y Estudiantes.',
          capabilities: ['Aprobar KYC y cambios', 'Docs & Banco', 'Claves temporales'],
          onClick: () => { setActiveTab('talento'); setSubTab('guias'); },
        },
        {
          id: 'disponibilidad',
          label: 'Disponibilidad Global',
          mobileLabel: 'Agenda',
          icon: Calendar,
          badge: adminDispBadge || null,
          badgeTone: 'danger',
          description: 'Consulta la agenda consolidada de guías y estudiantes, agrega o bloquea fechas operativas y exporta la disponibilidad a Excel.',
          capabilities: ['Calendario global', 'Bloquear/liberar fechas', 'Exportar Excel'],
          onClick: () => { setActiveTab('disponibilidad'); marcarNotificado(); },
        },
        {
          id: 'apoyo-guias',
          label: 'Apoyo a Experiencia',
          mobileLabel: 'Apoyo',
          icon: ShieldCheck,
          badge: adminApoyoBadge || null,
          badgeTone: 'warning',
          description: 'Atiende solicitudes de apoyo logístico a experiencias enviadas por los guías, separadas de los turnos de agencias B2B.',
          capabilities: ['Apoyo logístico', 'Seguimiento guía'],
        },
      ],
    },
    {
      title: '2. Empresas B2B',
      items: [
        {
          id: 'empresas',
          label: 'Empresas & Operadores PIN',
          mobileLabel: 'Empresas',
          icon: Building2,
          badge: empresas.filter(e => e.estado === 'pendiente').length || null,
          badgeTone: 'warning',
          description: 'Activa cuentas de agencias B2B, supervisa sus Operadores Internos con PIN, contrato comercial y días reservados.',
          capabilities: ['Aprobar agencias', 'Operadores PIN', 'Contrato B2B'],
        },
        {
          id: 'turnos-b2b',
          label: 'Solicitudes & S.O.S (<12h)',
          mobileLabel: 'S.O.S B2B',
          icon: AlertTriangle,
          badge: adminTurnosBadge || null,
          badgeTone: 'danger',
          description: 'Gestiona requerimientos normales y alertas urgentes S.O.S (<12h) publicados por empresas B2B y asigna guías.',
          capabilities: ['Solicitudes normales', 'Alertas S.O.S', 'Asignar guías'],
        },
        {
          id: 'marketplace-b2b',
          label: 'Marketplace B2B (SLA 12h)',
          mobileLabel: 'Market B2B',
          icon: Briefcase,
          badge: adminMarketplaceEscaladas || null,
          badgeTone: 'danger',
          description: 'Supervisa el embudo en vivo de solicitudes Marketplace B2B, SLA de 12h, contraofertas y asignaciones escaladas.',
          capabilities: ['SLA 12h', 'Contraofertas', 'Asignar guías'],
        },
        {
          id: 'evaluaciones',
          label: 'Evaluaciones B2B',
          mobileLabel: 'Notas',
          icon: Star,
          description: 'Analiza el historial de evaluaciones de desempeño hacia guías y estudiantes y exporta reportes en Excel.',
          capabilities: ['Métricas de calidad', 'Exportar evaluaciones'],
        },
      ],
    },
    {
      title: '3. Contratos & Cumplimiento',
      items: [
        {
          id: 'contratos',
          label: 'Contratos & Vencimientos',
          mobileLabel: 'Contratos',
          icon: FileText,
          badge: (adminDocsAlertCount + adminContractsPendingCount) || null,
          badgeTone: adminDocsAlertCount > 0 ? 'danger' : 'warning',
          description: 'Gestiona Contratos de Mutuo Acuerdo PDF + Firma Online (Guías, Estudiantes y Empresas) y monitorea el radar de vencimientos documentales.',
          capabilities: ['Subir/reemplazar PDF', 'Firmas online', 'Radar vencimientos'],
        },
      ],
    },
    {
      title: '4. Comercial Web B2C y Tienda',
      items: [
        {
          id: 'reservas',
          label: 'Reservas Web B2C',
          mobileLabel: 'Web B2C',
          icon: Globe,
          badge: reservas.filter(r => r.estado === 'nueva').length || null,
          badgeTone: 'warning',
          description: 'Atiende las solicitudes recibidas desde el formulario público B2C de la web.',
          capabilities: ['Gestionar estados', 'Contacto B2C'],
        },
        {
          id: 'tienda',
          label: 'Tienda de Experiencias',
          mobileLabel: 'Tienda',
          icon: Award,
          badge: adminTiendaBadge || null,
          badgeTone: 'warning',
          description: 'Modera, aprueba o rechaza las experiencias turísticas creadas por guías antes de publicarse en la Tienda oficial.',
          capabilities: ['Aprobar experiencias', 'Control de tarifas'],
        },
      ],
    },
    {
      title: '5. Finanzas & Liquidaciones',
      items: [
        {
          id: 'finanzas',
          label: 'Pagos B2B & Boletas',
          mobileLabel: 'Finanzas',
          icon: CreditCard,
          badge: adminFinanzasBadge || null,
          badgeTone: 'success',
          description: 'Control semanal Lunes a Lunes, validación de pagos B2B con Factura SII, liquidación de Boletas de Honorarios con datos bancarios y cuenta plataforma.',
          capabilities: ['Cobro semanal', 'Facturas SII', 'Pagar boletas'],
        },
      ],
    },
    {
      title: '6. Mensajería, Seguridad y Contenido',
      items: [
        {
          id: 'mensajes',
          label: 'Chats & Radar Anti-Evasión',
          mobileLabel: 'Radar',
          icon: MessageCircle,
          badge: adminMensajesBadge || null,
          badgeTone: 'danger',
          description: 'Supervisa conversaciones entre empresas y guías y atiende alertas del radar anti-evasión de plataforma.',
          capabilities: ['Supervisar chats', 'Resolver alertas radar'],
          onClick: () => { setActiveTab('mensajes'); loadAdminChats(); loadAdminSecurityAlerts(); },
        },
        {
          id: 'comunidad',
          label: 'Relatos y Comunidad',
          mobileLabel: 'Relatos',
          icon: Globe,
          description: 'Publica, edita o modera relatos, crónicas y artículos de la comunidad Guía a la Carta.',
          capabilities: ['Publicar relatos', 'Moderar comunidad'],
          onClick: () => { setActiveTab('comunidad'); setSubTab('relatos'); },
        },
        {
          id: 'manuales',
          label: 'Manuales Técnicos',
          mobileLabel: 'Manuales',
          icon: BookOpen,
          description: 'Sube y actualiza manuales operativos y material técnico en PDF para guías y estudiantes.',
          capabilities: ['Subir PDFs técnicos', 'Actualizar biblioteca'],
        },
      ],
    },
  ];

  return (
    <div className={`admin-dashboard-pro ${theme}`} data-theme={theme}>
      <ToastContainer toasts={toasts} removeToast={removeToast} />

      <PanelShell
        theme="admin"
        brand={{
          title: 'Guía a la Carta',
          badge: 'Business Suite v2.0',
          badgeTone: 'admin',
          avatar: 'AD',
        }}
        groups={adminGroups}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        mobileQuickIds={['talento', 'contratos', 'turnos-b2b', 'finanzas']}
        headerTitle="Panel Administrativo"
        headerSubtitle="Control operativo, contratos, cumplimiento documental, Bolsa B2B y liquidaciones"
        headerActions={
          <>
            <button
              type="button"
              onClick={toggleTheme}
              className="btn-theme-toggle"
              title={theme === 'light' ? 'Activar modo oscuro Bosque Esmeralda' : 'Volver a modo claro'}
              style={
                theme === 'dark'
                  ? {
                      background: 'rgba(159, 192, 90, 0.16)',
                      border: '1px solid rgba(159, 192, 90, 0.42)',
                      padding: '8px 13px',
                      borderRadius: '10px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '7px',
                      cursor: 'pointer',
                      color: '#d9f99d',
                      fontWeight: 700,
                      fontSize: '0.82rem',
                    }
                  : {
                      background: '#f0fdf4',
                      border: '1px solid #bbf7d0',
                      padding: '8px 13px',
                      borderRadius: '10px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '7px',
                      cursor: 'pointer',
                      color: '#0A3B31',
                      fontWeight: 700,
                      fontSize: '0.82rem',
                    }
              }
            >
              {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
              <span>{theme === 'light' ? 'Oscuro' : 'Claro'}</span>
            </button>
            <button onClick={fetchData} className="btn-refresh" disabled={loading}>
              <RefreshCw size={16} className={loading ? 'spin' : ''} />
              <span>{loading ? 'Actualizando...' : 'Actualizar'}</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                try {
                  await supabase.auth.signOut();
                  await clearUnifiedSession();
                } catch (e) {
                  console.warn('Error al cerrar sesión:', e);
                }
                localStorage.removeItem('gac_admin_session');
                setIsAuthenticated(false);
              }}
              className="btn-theme-toggle"
              title="Cerrar Sesión"
              style={
                theme === 'dark'
                  ? {
                      background: 'rgba(239, 68, 68, 0.15)',
                      border: '1px solid rgba(248, 113, 113, 0.35)',
                      padding: '8px 12px',
                      borderRadius: '10px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      cursor: 'pointer',
                      color: '#fca5a5',
                      fontWeight: 700,
                      fontSize: '0.82rem',
                    }
                  : {
                      background: 'var(--panel-bg)',
                      border: '1px solid var(--border)',
                      padding: '8px 12px',
                      borderRadius: '10px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      cursor: 'pointer',
                      color: '#b91c1c',
                      fontWeight: 700,
                      fontSize: '0.82rem',
                    }
              }
            >
              <LogOut size={15} /> <span>Salir</span>
            </button>
          </>
        }
        sidebarFooter={<span>Administrador GAC · Suite Unificada</span>}
      >
            <section className="admin-stats-summary">
              <div className="stat-pro-card tal admin-kpi-clickable" onClick={() => { setActiveTab('talento'); setSubTab('guias'); }}>
                <div className="stat-info">
                  <span className="stat-label">Talento Activo</span>
                  <span className="stat-value">{postulacionesGuias.length + postulacionesEstudiantes.length}</span>
                  <span className="stat-sub-label">{postulacionesGuias.filter(g => g.estado === 'pendiente').length + postulacionesEstudiantes.filter(e => e.estado === 'pendiente').length} Por Aprobar</span>
                </div>
                <div className="stat-icon tal"><Users size={20}/></div>
              </div>
              <div className="stat-pro-card man admin-kpi-clickable" onClick={() => { setActiveTab('contratos'); setContratosSubTab('guias'); }}>
                <div className="stat-info">
                  <span className="stat-label">Contratos Pend.</span>
                  <span className="stat-value">{adminContractsPendingCount}</span>
                  <span className="stat-sub-label">PDF / Firma Online</span>
                </div>
                <div className="stat-icon man"><FileText size={20}/></div>
              </div>
              <div className="stat-pro-card res admin-kpi-clickable" onClick={() => { setActiveTab('contratos'); setContratosSubTab('vencimientos'); }}>
                <div className="stat-info">
                  <span className="stat-label">Docs Alerta</span>
                  <span className="stat-value">{adminDocsAlertCount}</span>
                  <span className="stat-sub-label">Vencidos / &le;30d</span>
                </div>
                <div className="stat-icon res"><AlertTriangle size={20}/></div>
              </div>
              <div className="stat-pro-card cli admin-kpi-clickable" onClick={() => { setActiveTab('turnos-b2b'); setTurnosSubTab('sos'); }}>
                <div className="stat-info">
                  <span className="stat-label">Turnos & S.O.S</span>
                  <span className="stat-value">{adminTurnosBadge}</span>
                  <span className="stat-sub-label">{openShiftsAdmin.filter(s => s.estado === 'abierto' && s.es_sos).length} Urgentes S.O.S</span>
                </div>
                <div className="stat-icon cli"><Briefcase size={20}/></div>
              </div>
              <div className="stat-pro-card disp admin-kpi-clickable" onClick={() => setActiveTab('apoyo-guias')}>
                <div className="stat-info">
                  <span className="stat-label">Apoyo Guías</span>
                  <span className="stat-value">{adminApoyoBadge}</span>
                  <span className="stat-sub-label">Experiencias</span>
                </div>
                <div className="stat-icon disp"><ShieldCheck size={20}/></div>
              </div>
              <div className="stat-pro-card eval admin-kpi-clickable" onClick={() => setActiveTab('marketplace-b2b')}>
                <div className="stat-info">
                  <span className="stat-label">Marketplace B2B</span>
                  <span className="stat-value">{solicitudesMarketplaceAdmin.length}</span>
                  <span className="stat-sub-label">{adminMarketplaceEscaladas} Escaladas</span>
                </div>
                <div className="stat-icon eval"><Star size={20}/></div>
              </div>
              <div className="stat-pro-card com admin-kpi-clickable" onClick={() => { setActiveTab('finanzas'); setFinanzasSubTab('validacion_b2b'); }}>
                <div className="stat-info">
                  <span className="stat-label">Finanzas Pend.</span>
                  <span className="stat-value">{adminFinanzasBadge}</span>
                  <span className="stat-sub-label">B2B / Boletas SII</span>
                </div>
                <div className="stat-icon com"><CreditCard size={20}/></div>
              </div>
              <div className="stat-pro-card msg admin-kpi-clickable" onClick={() => { setActiveTab('mensajes'); loadAdminChats(); loadAdminSecurityAlerts(); }}>
                <div className="stat-info">
                  <span className="stat-label">Chats & Radar</span>
                  <span className="stat-value">{adminMensajesBadge}</span>
                  <span className="stat-sub-label">{chatAlerts.filter(a => !a.resuelta).length} Alertas Radar</span>
                </div>
                <div className="stat-icon msg"><MessageCircle size={20}/></div>
              </div>
            </section>

            <div className="admin-content-panel">
              {activeTab === 'talento' && (
                <div className="subtabs-bar">
                  <button className={`subtab-btn ${subTab === 'guias' ? 'active' : ''}`} onClick={() => setSubTab('guias')}>Guías Full/Senior</button>
                  <button className={`subtab-btn ${subTab === 'estudiantes' ? 'active' : ''}`} onClick={() => setSubTab('estudiantes')}>Guías Junior</button>
                </div>
              )}

          {activeTab === 'disponibilidad' && (() => {
            const grouped = disponibilidad.reduce((acc, curr) => {
              if (!acc[curr.guia_id]) acc[curr.guia_id] = { tipo_guia: curr.tipo_guia, fechas: [] };
              acc[curr.guia_id].fechas.push(curr);
              return acc;
            }, {});

            const orphanRowIds = [];
            const validGuides = [];

            Object.keys(grouped).forEach((guia_id) => {
              const data = grouped[guia_id];
              const findInGuias = () => postulacionesGuias.find((x) => String(x.id) === String(guia_id));
              const findInEsts = () => postulacionesEstudiantes.find((x) => String(x.id) === String(guia_id));

              let guideRecord = null;
              let isEst = false;

              if (data.tipo_guia === 'guia') {
                guideRecord = findInGuias();
                if (!guideRecord) {
                  guideRecord = findInEsts();
                  if (guideRecord) isEst = true;
                }
              } else {
                guideRecord = findInEsts();
                if (guideRecord) {
                  isEst = true;
                } else {
                  guideRecord = findInGuias();
                }
              }

              if (!guideRecord) {
                data.fechas.forEach((f) => orphanRowIds.push(f.id));
                return;
              }

              const nombreGuia = `${guideRecord.nombres || ''} ${guideRecord.apellidos || ''}`.trim() || guideRecord.email || 'Sin nombre';
              const codigoGuia = isEst
                ? `EST:${String(guideRecord.id).substring(0, 5).toUpperCase()}`
                : `PRO:${String(guideRecord.id).substring(0, 5).toUpperCase()}`;
              const nivelBadge = isEst
                ? 'ESTUDIANTE'
                : String(guideRecord.nivel || 'SENIOR').toUpperCase();

              const idiomasList = Array.isArray(guideRecord.idiomas)
                ? guideRecord.idiomas.map((i) => (typeof i === 'object' ? i?.idioma : i)).filter(Boolean)
                : typeof guideRecord.idiomas === 'string' && guideRecord.idiomas.trim()
                  ? [guideRecord.idiomas.trim()]
                  : ['Español'];

              const libresCount = data.fechas.filter((f) => f.estado_bloqueo !== 'bloqueado').length;
              const reservadosCount = data.fechas.filter((f) => f.estado_bloqueo === 'bloqueado').length;
              const ejecutadosCount = data.fechas.filter((f) => f.estado_servicio === 'ejecutado').length;

              validGuides.push({
                guia_id,
                data,
                guideRecord,
                isEst,
                nombreGuia,
                codigoGuia,
                nivelBadge,
                idiomasList,
                libresCount,
                reservadosCount,
                ejecutadosCount,
              });
            });

            const totalLibres = validGuides.reduce((s, g) => s + g.libresCount, 0);
            const totalReservados = validGuides.reduce((s, g) => s + g.reservadosCount, 0);
            const totalEjecutados = validGuides.reduce((s, g) => s + g.ejecutadosCount, 0);

            const regionOptions = Array.from(
              new Set(validGuides.map((g) => g.guideRecord.ciudad_residencia).filter(Boolean))
            ).sort();
            const idiomaOptions = Array.from(
              new Set(validGuides.flatMap((g) => g.idiomasList).filter(Boolean))
            ).sort();

            const todayStr = new Date().toISOString().slice(0, 10);
            const tomorrowDate = new Date();
            tomorrowDate.setDate(tomorrowDate.getDate() + 1);
            const tomorrowStr = tomorrowDate.toISOString().slice(0, 10);

            const filteredValidGuides = validGuides.filter((item) => {
              if (dispFilterRegion !== 'todas' && item.guideRecord.ciudad_residencia !== dispFilterRegion) {
                return false;
              }
              if (dispFilterIdioma !== 'todos' && !item.idiomasList.includes(dispFilterIdioma)) {
                return false;
              }
              if (dispFilterEstado === 'con_libres' && item.libresCount === 0) {
                return false;
              }
              if (dispFilterEstado === 'con_reservas' && item.reservadosCount === 0) {
                return false;
              }
              if (dispFilterDate) {
                const matchDay = item.data.fechas.find((f) => String(f.fecha).slice(0, 10) === dispFilterDate);
                if (!matchDay) return false;
              }
              if (dispSearchTerm.trim()) {
                const q = dispSearchTerm.trim().toLowerCase();
                const haystack = `${item.nombreGuia} ${item.codigoGuia} ${item.guideRecord.email || ''} ${item.guideRecord.telefono || ''}`.toLowerCase();
                if (!haystack.includes(q)) return false;
              }
              return true;
            });

            const formatShortDatePill = (dateStr) => {
              const d = new Date(`${String(dateStr).slice(0, 10)}T12:00:00Z`);
              if (Number.isNaN(d.getTime())) return dateStr;
              return d.toLocaleDateString('es-CL', { day: '2-digit', month: 'short' });
            };

            return (
            <div className="disponibilidad-admin-container">
              <div className="admin-disp-kpi-grid">
                <div className="admin-disp-kpi-card">
                  <span className="admin-disp-kpi-label">Guías con Agenda Activa</span>
                  <strong className="admin-disp-kpi-value">{validGuides.length}</strong>
                  <span className="admin-disp-kpi-sub">Con fechas publicadas</span>
                </div>
                <div className="admin-disp-kpi-card kpi-free">
                  <span className="admin-disp-kpi-label">Días Libres (Disponibles)</span>
                  <strong className="admin-disp-kpi-value">{totalLibres}</strong>
                  <span className="admin-disp-kpi-sub">Listos para asignar</span>
                </div>
                <div className="admin-disp-kpi-card kpi-booked">
                  <span className="admin-disp-kpi-label">Días Reservados B2B</span>
                  <strong className="admin-disp-kpi-value">{totalReservados}</strong>
                  <span className="admin-disp-kpi-sub">Bloqueados en servicio</span>
                </div>
                <div className="admin-disp-kpi-card kpi-done">
                  <span className="admin-disp-kpi-label">Servicios Ejecutados</span>
                  <strong className="admin-disp-kpi-value">{totalEjecutados}</strong>
                  <span className="admin-disp-kpi-sub">Completados</span>
                </div>
              </div>

              {orphanRowIds.length > 0 && (
                <div className="admin-disp-orphan-alert">
                  <div className="admin-disp-orphan-text">
                    <AlertTriangle size={18} />
                    <span>
                      Se detectaron <strong>{orphanRowIds.length}</strong> fecha(s) huérfana(s) de guías que ya no existen en la base de datos (ocultas de la tabla operativa).
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCleanOrphanAvailability(orphanRowIds)}
                    disabled={loading}
                    className="admin-disp-orphan-btn"
                  >
                    🧹 Limpiar {orphanRowIds.length} fechas huérfanas
                  </button>
                </div>
              )}

              <div className="admin-header-panel-box">
                <div>
                  <h3 style={{ margin: 0 }}>Calendario de Disponibilidad</h3>
                  <p style={{ fontSize: '0.85rem', margin: 0 }}>Fechas reportadas como libres por los guías aprobados y reservas B2B activas.</p>
                </div>
                <button 
                  onClick={() => exportarDisponibilidadExcel(disponibilidad, postulacionesGuias, postulacionesEstudiantes, empresas)}
                  className="btn-excel-export"
                >
                  <Download size={18} /> Exportar Excel
                </button>
              </div>

              <div className="admin-disp-filters-bar">
                <div className="admin-disp-filter-group">
                  <label>Fecha exacta</label>
                  <div className="admin-disp-date-pills">
                    <input
                      type="date"
                      value={dispFilterDate}
                      onChange={(e) => setDispFilterDate(e.target.value)}
                      className="admin-disp-input"
                    />
                    <button
                      type="button"
                      onClick={() => setDispFilterDate(todayStr)}
                      className={`admin-quick-pill ${dispFilterDate === todayStr ? 'active' : ''}`}
                    >
                      Hoy
                    </button>
                    <button
                      type="button"
                      onClick={() => setDispFilterDate(tomorrowStr)}
                      className={`admin-quick-pill ${dispFilterDate === tomorrowStr ? 'active' : ''}`}
                    >
                      Mañana
                    </button>
                    {dispFilterDate && (
                      <button
                        type="button"
                        onClick={() => setDispFilterDate('')}
                        className="admin-quick-pill"
                      >
                        Limpiar
                      </button>
                    )}
                  </div>
                </div>

                <div className="admin-disp-filter-group">
                  <label>Región</label>
                  <select
                    value={dispFilterRegion}
                    onChange={(e) => setDispFilterRegion(e.target.value)}
                    className="admin-disp-input"
                  >
                    <option value="todas">Todas las regiones</option>
                    {regionOptions.map((reg) => (
                      <option key={reg} value={reg}>{reg}</option>
                    ))}
                  </select>
                </div>

                <div className="admin-disp-filter-group">
                  <label>Idioma</label>
                  <select
                    value={dispFilterIdioma}
                    onChange={(e) => setDispFilterIdioma(e.target.value)}
                    className="admin-disp-input"
                  >
                    <option value="todos">Todos los idiomas</option>
                    {idiomaOptions.map((lang) => (
                      <option key={lang} value={lang}>{lang}</option>
                    ))}
                  </select>
                </div>

                <div className="admin-disp-filter-group">
                  <label>Estado Agenda</label>
                  <select
                    value={dispFilterEstado}
                    onChange={(e) => setDispFilterEstado(e.target.value)}
                    className="admin-disp-input"
                  >
                    <option value="todos">Todos</option>
                    <option value="con_libres">Con días libres</option>
                    <option value="con_reservas">Con reservas B2B</option>
                  </select>
                </div>

                <div className="admin-disp-filter-group admin-disp-search-group">
                  <label>Buscar guía</label>
                  <div className="admin-disp-search-box">
                    <Search size={15} />
                    <input
                      type="text"
                      placeholder="Nombre, código, email o teléfono..."
                      value={dispSearchTerm}
                      onChange={(e) => setDispSearchTerm(e.target.value)}
                      className="admin-disp-input"
                    />
                  </div>
                </div>
              </div>

              <div className="table-wrapper">
                <table className="pro-table">
                <thead>
                  <tr>
                    <th>Guía &amp; Contacto</th>
                    <th>Código &amp; Región / Zonas</th>
                    <th>Idiomas &amp; Docs</th>
                    <th>Resumen Agenda</th>
                    <th>Próximas Fechas Libres</th>
                    <th className="text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {(() => {
                    if (filteredValidGuides.length === 0) {
                      return (
                        <tr>
                          <td colSpan="6" className="text-center" style={{ padding: '2rem' }}>
                            No hay guías con agenda que coincidan con los filtros seleccionados.
                          </td>
                        </tr>
                      );
                    }

                    return filteredValidGuides.map((entry) => {
                      const {
                        guia_id,
                        data,
                        guideRecord,
                        isEst,
                        nombreGuia,
                        codigoGuia,
                        nivelBadge,
                        idiomasList,
                        libresCount,
                        reservadosCount,
                        ejecutadosCount,
                      } = entry;

                      const docStatus = getRecordExpirySummary(guideRecord, isEst);
                      const upcomingFreeDates = [...data.fechas]
                        .filter((f) => f.estado_bloqueo !== 'bloqueado' && String(f.fecha).slice(0, 10) >= todayStr)
                        .sort((a, b) => a.fecha.localeCompare(b.fecha));
                      const filterDateRow = dispFilterDate
                        ? data.fechas.find((f) => String(f.fecha).slice(0, 10) === dispFilterDate)
                        : null;

                      // Handler for unblocking a date from Admin panel
                      const handleUnblockDate = async (dispRowId) => {
                        if (!window.confirm("¿Seguro que deseas liberar la reserva de este día para dejarlo disponible nuevamente?")) return;
                        setLoading(true);
                        try {
                          const { error } = await supabase
                            .from('disponibilidad_guias')
                            .update({ estado_bloqueo: 'libre', bloqueado_por: null, estado_servicio: 'pendiente' })
                            .eq('id', dispRowId);
                          if (error) throw error;
                          alert("Día liberado con éxito");
                          fetchData();
                        } catch (err) {
                          console.error(err);
                          alert("Error al liberar el día.");
                        } finally {
                          setLoading(false);
                        }
                      };

                      // Handler for marking a service as executed
                      const handleMarcarEjecutado = async (dispRowId) => {
                        if (!window.confirm("¿Seguro que deseas marcar este servicio como ejecutado? Esto permitirá que la empresa lo evalúe.")) return;
                        setLoading(true);
                        try {
                          const { error } = await supabase
                            .from('disponibilidad_guias')
                            .update({ estado_servicio: 'ejecutado' })
                            .eq('id', dispRowId);
                          if (error) throw error;
                          alert("Servicio marcado como ejecutado.");
                          fetchData();
                        } catch (err) {
                          console.error(err);
                          alert("Error al actualizar el servicio.");
                        } finally {
                          setLoading(false);
                        }
                      };

                      return (
                        <React.Fragment key={guia_id}>
                          <tr className={expandedId === guia_id ? 'row-expanded' : ''}>
                            <td>
                              <div className="admin-disp-guide-header">
                                <span className="main-text">{nombreGuia}</span>
                                <span className={`admin-disp-level-badge ${isEst ? 'is-est' : ''}`}>{nivelBadge}</span>
                              </div>
                              <div className="sub-text">
                                {guideRecord.telefono ? `📞 ${guideRecord.telefono}` : 'Sin teléfono'}
                                {guideRecord.email ? ` · ${guideRecord.email}` : ''}
                              </div>
                            </td>
                            <td>
                              <div className="main-text" style={{ fontWeight: 700, color: '#0E5B4C' }}>{codigoGuia}</div>
                              <div className="sub-text">
                                📍 {guideRecord.ciudad_residencia || 'Sin región'}
                                {guideRecord.ciudad_trabajo ? ` · ${guideRecord.ciudad_trabajo}` : ''}
                              </div>
                            </td>
                            <td>
                              <div className="admin-disp-lang-wrap">
                                {idiomasList.map((lang) => (
                                  <span key={lang} className="admin-disp-lang-pill">{lang}</span>
                                ))}
                              </div>
                              <div style={{ marginTop: '5px' }}>
                                <span className={`doc-badge ${docStatus.badgeClass}`}>
                                  {docStatus.status === 'expired' ? '⛔ Doc. Vencido' : docStatus.label}
                                </span>
                              </div>
                            </td>
                            <td>
                              <div className="admin-disp-agenda-badges">
                                <span className="admin-disp-stat-pill free">🟢 {libresCount} Libres</span>
                                <span className="admin-disp-stat-pill booked">🔵 {reservadosCount} Reservados</span>
                                {ejecutadosCount > 0 && (
                                  <span className="admin-disp-stat-pill done">✅ {ejecutadosCount} Ejecutados</span>
                                )}
                              </div>
                            </td>
                            <td>
                              {dispFilterDate ? (
                                filterDateRow ? (
                                  filterDateRow.estado_bloqueo === 'bloqueado' ? (
                                    <span className="admin-disp-stat-pill booked">
                                      🔵 Reservado el {formatShortDatePill(dispFilterDate)}
                                    </span>
                                  ) : (
                                    <span className="admin-disp-stat-pill free">
                                      ✅ Libre el {formatShortDatePill(dispFilterDate)}
                                    </span>
                                  )
                                ) : (
                                  <span className="admin-muted-xs">Sin registro</span>
                                )
                              ) : upcomingFreeDates.length > 0 ? (
                                <div className="admin-disp-next-dates">
                                  {upcomingFreeDates.slice(0, 3).map((fd) => (
                                    <span key={fd.id} className="admin-disp-date-pill">
                                      {formatShortDatePill(fd.fecha)}
                                    </span>
                                  ))}
                                  {upcomingFreeDates.length > 3 && (
                                    <span className="admin-disp-more-pill">+{upcomingFreeDates.length - 3} más</span>
                                  )}
                                </div>
                              ) : (
                                <span className="admin-muted-xs">Sin libres próximas</span>
                              )}
                            </td>
                            <td className="text-right">
                              <button
                                type="button"
                                onClick={() => toggleExpand(guia_id)}
                                className="admin-disp-btn-expand"
                                title="Ver y asignar fechas de este guía"
                              >
                                📅 Ver / Asignar Fechas
                              </button>
                            </td>
                          </tr>
                          {expandedId === guia_id && (
                            <tr className="detail-row">
                              <td colSpan="6">
                                <div className="detail-content">
                                  <h5 style={{ margin: '0 0 15px 0', fontSize: '1rem' }}>Estado detallado de disponibilidad por fecha:</h5>
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                    {[...data.fechas].sort((a,b) => a.fecha.localeCompare(b.fecha)).map(item => {
                                      const isBlocked = item.estado_bloqueo === 'bloqueado';
                                      const associatedCompany = isBlocked ? empresas.find(x => x.id === item.bloqueado_por) : null;
                                      return (
                                        <div key={item.id} className="admin-list-item-card">
                                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                              <Calendar size={16} color={isBlocked ? "#ef4444" : "#16a34a"} />
                                              <span style={{ fontWeight: '600', fontSize: '0.9rem' }}>{new Date(item.fecha + 'T12:00:00Z').toLocaleDateString()}</span>
                                            </div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                                              <span className={`status-badge ${isBlocked ? 'rechazado' : 'aprobado'}`} style={{ fontSize: '0.75rem', textTransform: 'uppercase' }}>
                                                {isBlocked ? `Reservado por: ${associatedCompany ? associatedCompany.nombre_empresa : 'Empresa B2B'}` : 'Libre / Disponible'}
                                              </span>
                                              {isBlocked && (
                                                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                                  <span 
                                                    className={`status-badge ${item.estado_servicio === 'ejecutado' ? 'aprobado' : ''}`}
                                                    style={item.estado_servicio !== 'ejecutado' ? { fontSize: '0.75rem', textTransform: 'uppercase', background: '#fffbeb', color: '#d97706', border: '1px solid #fde68a' } : { fontSize: '0.75rem', textTransform: 'uppercase' }}
                                                  >
                                                    {item.estado_servicio === 'ejecutado' ? 'Ejecutado ✓' : 'Pendiente'}
                                                  </span>
                                                  {item.estado_servicio !== 'ejecutado' && (
                                                    <button 
                                                      onClick={() => handleMarcarEjecutado(item.id)}
                                                      style={{ border: 'none', background: '#ecfdf5', color: '#059669', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.75rem', fontWeight: '700' }}
                                                      title="Marcar como Ejecutado"
                                                    >
                                                      Marcar Ejecutado
                                                    </button>
                                                  )}
                                                  <button 
                                                    onClick={() => handleUnblockDate(item.id)} 
                                                    style={{ border: 'none', background: '#fef2f2', color: '#ef4444', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.75rem', fontWeight: '700' }}
                                                    title="Liberar día"
                                                  >
                                                    Liberar día
                                                  </button>
                                                </div>
                                              )}
                                              {!isBlocked && (
                                                <button
                                                  onClick={() => {
                                                    setReservaFormId(reservaFormId === item.id ? null : item.id);
                                                    setReservaFormData({ empresa_id: '', nombre_servicio: '' });
                                                  }}
                                                  style={{ border: 'none', background: '#eff6ff', color: '#2563eb', padding: '4px 10px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.75rem', fontWeight: '700' }}
                                                  title="Reservar este día"
                                                >
                                                  Reservar
                                                </button>
                                              )}
                                            </div>
                                          </div>

                                          {isBlocked && (
                                            <div className="admin-detail-sub-section">
                                              <div className="admin-detail-sub-section-text">
                                                <strong>Nombre del servicio (Tour):</strong> <span className={item.nombre_servicio ? 'specified' : 'unspecified'}>{item.nombre_servicio || 'Sin especificar'}</span>
                                              </div>
                                              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                                                <label style={{ fontSize: '0.8rem', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>Nota Interna Admin:</label>
                                                <div style={{ display: 'flex', gap: '10px' }}>
                                                  <textarea
                                                    className="form-control"
                                                    style={{ height: '50px', resize: 'vertical', flexGrow: 1, padding: '8px', fontSize: '0.85rem' }}
                                                    placeholder="Escribe una nota interna para este servicio..."
                                                    value={notasAdmin[item.id] !== undefined ? notasAdmin[item.id] : (item.nota_interna_admin || '')}
                                                    onChange={(e) => setNotasAdmin({ ...notasAdmin, [item.id]: e.target.value })}
                                                  />
                                                  <button
                                                    onClick={() => handleSaveNota(item.id, notasAdmin[item.id] !== undefined ? notasAdmin[item.id] : (item.nota_interna_admin || ''))}
                                                    style={{ padding: '0 15px', background: '#0f172a', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '600', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '5px' }}
                                                    className="btn-save-note"
                                                  >
                                                    <Save size={14} /> Guardar
                                                  </button>
                                                </div>
                                              </div>
                                            </div>
                                          )}

                                          {/* Formulario inline de reserva para día LIBRE */}
                                          {!isBlocked && reservaFormId === item.id && (
                                            <div className="admin-inline-form-box">
                                              <div style={{ fontSize: '0.8rem', fontWeight: '700', color: '#1e40af', textTransform: 'uppercase' }}>Reservar este día</div>
                                              <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: '1 1 200px' }}>
                                                  <label style={{ fontSize: '0.75rem', fontWeight: '600', color: '#475569' }}>Empresa *</label>
                                                  <select
                                                    value={reservaFormData.empresa_id}
                                                    onChange={(e) => setReservaFormData({ ...reservaFormData, empresa_id: e.target.value })}
                                                    className="form-control"
                                                  >
                                                    <option value="">Seleccionar empresa...</option>
                                                    {empresas.map(emp => (
                                                      <option key={emp.id} value={emp.id}>{emp.nombre_empresa}</option>
                                                    ))}
                                                  </select>
                                                </div>
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: '1 1 200px' }}>
                                                  <label style={{ fontSize: '0.75rem', fontWeight: '600', color: '#475569' }}>Nombre del Tour (opcional)</label>
                                                  <input
                                                    type="text"
                                                    placeholder="Ej: Torres del Paine Full Day"
                                                    value={reservaFormData.nombre_servicio}
                                                    onChange={(e) => setReservaFormData({ ...reservaFormData, nombre_servicio: e.target.value })}
                                                    className="form-control"
                                                  />
                                                </div>
                                                <div style={{ display: 'flex', gap: '6px' }}>
                                                  <button
                                                    onClick={() => handleReservarDia(item.id)}
                                                    disabled={loading}
                                                    className="btn-confirm-reserva"
                                                  >
                                                    {loading ? 'Guardando...' : 'Confirmar Reserva'}
                                                  </button>
                                                  <button
                                                    onClick={() => { setReservaFormId(null); setReservaFormData({ empresa_id: '', nombre_servicio: '' }); }}
                                                    className="btn-cancel-reserva"
                                                  >
                                                    Cancelar
                                                  </button>
                                                </div>
                                              </div>
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })}

                                    {/* Botón para agregar y reservar un día nuevo */}
                                    {agregarDiaGuiaId !== guia_id ? (
                                      <button
                                        onClick={() => {
                                          setAgregarDiaGuiaId(guia_id);
                                          setAgregarDiaData({ fecha: '', empresa_id: '', nombre_servicio: '' });
                                        }}
                                        className="btn-add-new-day"
                                      >
                                        <Plus size={16} /> Agregar y Reservar Día
                                      </button>
                                    ) : (
                                      <div className="admin-inline-form-box">
                                        <div style={{ fontSize: '0.8rem', fontWeight: '700', color: '#1e40af', textTransform: 'uppercase' }}>Agregar y Reservar un Día Nuevo</div>
                                        <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
                                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: '0 0 170px' }}>
                                            <label style={{ fontSize: '0.75rem', fontWeight: '600', color: '#475569' }}>Fecha *</label>
                                            <input
                                              type="date"
                                              value={agregarDiaData.fecha}
                                              min={new Date().toISOString().slice(0, 10)}
                                              onChange={(e) => setAgregarDiaData({ ...agregarDiaData, fecha: e.target.value })}
                                              className="form-control"
                                            />
                                          </div>
                                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: '1 1 200px' }}>
                                            <label style={{ fontSize: '0.75rem', fontWeight: '600', color: '#475569' }}>Empresa *</label>
                                            <select
                                              value={agregarDiaData.empresa_id}
                                              onChange={(e) => setAgregarDiaData({ ...agregarDiaData, empresa_id: e.target.value })}
                                              className="form-control"
                                            >
                                              <option value="">Seleccionar empresa...</option>
                                              {empresas.map(emp => (
                                                <option key={emp.id} value={emp.id}>{emp.nombre_empresa}</option>
                                              ))}
                                            </select>
                                          </div>
                                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: '1 1 200px' }}>
                                            <label style={{ fontSize: '0.75rem', fontWeight: '600', color: '#475569' }}>Tour (opcional)</label>
                                            <input
                                              type="text"
                                              placeholder="Ej: Glaciar Grey"
                                              value={agregarDiaData.nombre_servicio}
                                              onChange={(e) => setAgregarDiaData({ ...agregarDiaData, nombre_servicio: e.target.value })}
                                              className="form-control"
                                            />
                                          </div>
                                          <div style={{ display: 'flex', gap: '6px' }}>
                                            <button
                                              onClick={() => handleAgregarYReservar(guia_id, data.tipo_guia)}
                                              disabled={loading}
                                              className="btn-confirm-reserva"
                                            >
                                              {loading ? 'Guardando...' : 'Confirmar'}
                                            </button>
                                            <button
                                              onClick={() => { setAgregarDiaGuiaId(null); setAgregarDiaData({ fecha: '', empresa_id: '', nombre_servicio: '' }); }}
                                              className="btn-cancel-reserva"
                                            >
                                              Cancelar
                                            </button>
                                          </div>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    });
                  })()}
                </tbody>
              </table>
            </div>
          </div>
            );
          })()}

          <div className="admin-content-tabs-wrapper">
            {activeTab === 'marketplace-b2b' && (() => {
              const demoLoadedCount = solicitudesMarketplaceAdmin.filter((s) =>
                String(s.id || '').startsWith('DEMO-M6-')
              ).length;

              return (
              <div className="reservas-admin-container">
                {/* ======================================================== */}
                {/* EMBUDO OPERATIVO MARKETPLACE PASO 6: SOLICITUDES EN VIVO */}
                {/* ======================================================== */}
                <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '1.5rem', marginBottom: '2rem', boxShadow: '0 4px 14px rgba(0,0,0,0.03)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '10px' }}>
                    <div>
                      <h3 style={{ margin: 0, color: '#0A3B31', fontSize: '1.25rem', fontWeight: 800 }}>
                        ⚡ Solicitudes del Marketplace en Vivo ({solicitudesMarketplaceAdmin.length})
                      </h3>
                      <p style={{ margin: '4px 0 0', fontSize: '0.86rem', color: '#64748b' }}>
                        Supervisa el embudo de reservas: SLA de respuesta 12h, contraofertas, pagos anticipados Webpay y cobros semanales.
                      </p>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {demoLoadedCount > 0 ? (
                        <button
                          type="button"
                          onClick={handleClearDemoMarketplaceRequests}
                          style={{
                            padding: '6px 12px',
                            fontSize: '0.84rem',
                            borderRadius: '8px',
                            border: '1px solid #fecaca',
                            background: '#fef2f2',
                            color: '#b91c1c',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          🧹 Quitar Ejemplos ({demoLoadedCount})
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleLoadDemoMarketplaceRequests}
                          style={{
                            padding: '6px 12px',
                            fontSize: '0.84rem',
                            borderRadius: '8px',
                            border: '1px solid #9FC05A',
                            background: '#f7fee7',
                            color: '#0A3B31',
                            fontWeight: 800,
                            cursor: 'pointer',
                          }}
                        >
                          ✨ Probar con 4 Ejemplos
                        </button>
                      )}
                      <button type="button" onClick={refreshM6Admin} className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '0.84rem' }}>
                        <RefreshCw size={14} /> Actualizar & Revisar SLA
                      </button>
                    </div>
                  </div>

                  {/* FILTROS POR ESTADO */}
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '1.2rem' }}>
                    {[
                      { key: 'todas', label: 'Todas', match: () => true },
                      { key: 'escalada', label: 'Escaladas a Admin', match: (s) => s.estado === 'escalada' || s.estado === 'escalada_admin' },
                      { key: 'solicitada', label: 'Esperando Guía (SLA 12h)', match: (s) => s.estado === 'solicitada' || s.estado === 'pendiente_guia' },
                      { key: 'contraoferta', label: 'Contrapropuestas', match: (s) => s.estado === 'contraoferta' || s.estado === 'contraoferta_guia' },
                      { key: 'aceptada', label: 'Aceptadas (Pendiente Pago)', match: (s) => s.estado === 'aceptada' || s.estado === 'aceptada_esperando_pago' },
                      { key: 'confirmada', label: 'Confirmadas', match: (s) => s.estado === 'confirmada' },
                      { key: 'ejecutada', label: 'Ejecutadas', match: (s) => s.estado === 'ejecutada' },
                      { key: 'cancelada', label: 'Canceladas / Expiradas', match: (s) => s.estado === 'cancelada' || s.estado === 'expirada' || s.estado === 'rechazada' },
                    ].map((opt) => {
                      const count = opt.key === 'todas'
                        ? solicitudesMarketplaceAdmin.length
                        : solicitudesMarketplaceAdmin.filter(opt.match).length;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => setFiltroM6Estado(opt.key)}
                          style={{
                            padding: '6px 12px',
                            borderRadius: '8px',
                            border: '1px solid',
                            borderColor: filtroM6Estado === opt.key ? '#0E5B4C' : '#e2e8f0',
                            background: filtroM6Estado === opt.key ? '#0E5B4C' : '#fff',
                            color: filtroM6Estado === opt.key ? '#fff' : '#475569',
                            fontWeight: 700,
                            fontSize: '0.82rem',
                            cursor: 'pointer'
                          }}
                        >
                          {opt.label} ({count})
                        </button>
                      );
                    })}
                  </div>

                  {/* LISTADO DE SOLICITUDES MARKETPLACE */}
                  {(() => {
                    const matchFiltro = (s) => {
                      if (filtroM6Estado === 'todas') return true;
                      if (filtroM6Estado === 'escalada') return s.estado === 'escalada' || s.estado === 'escalada_admin';
                      if (filtroM6Estado === 'solicitada') return s.estado === 'solicitada' || s.estado === 'pendiente_guia';
                      if (filtroM6Estado === 'contraoferta') return s.estado === 'contraoferta' || s.estado === 'contraoferta_guia';
                      if (filtroM6Estado === 'aceptada') return s.estado === 'aceptada' || s.estado === 'aceptada_esperando_pago';
                      if (filtroM6Estado === 'confirmada') return s.estado === 'confirmada';
                      if (filtroM6Estado === 'ejecutada') return s.estado === 'ejecutada';
                      if (filtroM6Estado === 'cancelada') return s.estado === 'cancelada' || s.estado === 'expirada' || s.estado === 'rechazada';
                      return s.estado === filtroM6Estado;
                    };
                    const filtradas = solicitudesMarketplaceAdmin.filter(matchFiltro);

                    if (filtradas.length === 0) {
                      const previewExamples = [
                        {
                          badge: '🚨 Escalada a Admin (SLA 12h vencido)',
                          badgeBg: '#fee2e2',
                          badgeColor: '#b91c1c',
                          folio: '#MKT-8401',
                          solicitante: 'Andes Trails DMC (Empresa B2B Registrada)',
                          servicio: 'Circuito Multi-día Torres del Paine & Glaciar Grey (3 días)',
                          guia: 'Sin guía asignado aún (guía original no respondió en 12h)',
                          cobro: '$390.000 CLP · 🗓️ Cobro Semanal Consolidado (Lunes)',
                          accionAdmin: 'Admin presiona "Asignar Guía" para resolver el escalamiento al instante.',
                        },
                        {
                          badge: '⏱️ Esperando Guía (SLA 12h Activo)',
                          badgeBg: '#fef3c7',
                          badgeColor: '#92400e',
                          folio: '#MKT-8402',
                          solicitante: 'Turismo Patagonia Excursiones (Empresa B2B)',
                          servicio: 'Full Day Cajón del Maipo & Embalse El Yeso (Portugués)',
                          guia: 'Gabriel V. (PRO:7307D) — Quedan 8 hrs para responder',
                          cobro: '$110.000 CLP · 🗓️ Cobro Semanal Consolidado (Lunes)',
                          accionAdmin: 'Si el guía no acepta antes de 12h, el sistema la escala automáticamente.',
                        },
                        {
                          badge: '💬 Contrapropuesta / Pago Anticipado',
                          badgeBg: '#ede9fe',
                          badgeColor: '#5b21b6',
                          folio: '#MKT-8403',
                          solicitante: 'Vina & Culture Tours (Cliente Nuevo sin cuenta B2B)',
                          servicio: 'Ruta Enoturística Casablanca & Valparaíso (Inglés)',
                          guia: 'Pablo B. (PRO:AF9F8) — Propone mover 1 día la salida',
                          cobro: '$95.000 CLP · 💳 Pago Anticipado Obligatorio Webpay (24h)',
                          accionAdmin: 'Supervisa la negociación de fecha/tarifa y el pago previo Webpay.',
                        },
                        {
                          badge: '✅ Confirmada y Lista para Operar',
                          badgeBg: '#dcfce7',
                          badgeColor: '#166534',
                          folio: '#MKT-8404',
                          solicitante: 'Austral Expeditions B2B (Empresa B2B)',
                          servicio: 'Coordinación Gira de Estudios Sur de Chile (5 días · 38 pax)',
                          guia: 'Lucas M. (EST:JUN01) — Confirmado con Orden de Servicio',
                          cobro: '$450.000 CLP · 🗓️ Acumulado en Estado de Cuenta Semanal',
                          accionAdmin: 'Pasa a Finanzas → Cobro Semanal B2B hasta que el guía la marque ejecutada.',
                        },
                      ];

                      return (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                          <div style={{ textAlign: 'center', padding: '1.25rem', color: '#64748b', background: '#f8fafc', borderRadius: '12px', border: '1px dashed #cbd5e1' }}>
                            No hay solicitudes reales en esta categoría todavía.
                          </div>

                          <div style={{ background: '#f8fafc', border: '1.5px solid #cbd5e1', borderRadius: '14px', padding: '1.25rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '1rem' }}>
                              <div>
                                <h4 style={{ margin: 0, color: '#0A3B31', fontSize: '1.05rem', fontWeight: 800 }}>
                                  📘 ¿Para qué sirve esta consola? — Ejemplos de Uso del Embudo Marketplace
                                </h4>
                                <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: '#475569' }}>
                                  Centraliza las cotizaciones y reservas directas enviadas desde el Marketplace público o Portal B2B, controlando el reloj de 12 horas (SLA) del guía, contrapropuestas de fecha/tarifa y la modalidad de pago (Semanal vs. Webpay anticipado).
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={handleLoadDemoMarketplaceRequests}
                                style={{
                                  padding: '9px 16px',
                                  borderRadius: '10px',
                                  border: 'none',
                                  background: '#0E5B4C',
                                  color: '#ffffff',
                                  fontWeight: 800,
                                  fontSize: '0.84rem',
                                  cursor: 'pointer',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                ✨ Probar Gestión en Vivo con estos 4 Ejemplos
                              </button>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '12px' }}>
                              {previewExamples.map((ex) => (
                                <div
                                  key={ex.folio}
                                  style={{
                                    background: '#ffffff',
                                    border: '1px solid #e2e8f0',
                                    borderRadius: '12px',
                                    padding: '14px',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '8px',
                                  }}
                                >
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                    <span style={{ fontFamily: 'monospace', fontWeight: 800, color: '#0E5B4C', fontSize: '0.86rem' }}>
                                      EJEMPLO {ex.folio}
                                    </span>
                                    <span style={{ background: ex.badgeBg, color: ex.badgeColor, fontSize: '0.73rem', fontWeight: 800, padding: '3px 9px', borderRadius: '999px' }}>
                                      {ex.badge}
                                    </span>
                                  </div>
                                  <div style={{ fontSize: '0.88rem', fontWeight: 800, color: '#0A3B31' }}>
                                    {ex.servicio}
                                  </div>
                                  <div style={{ fontSize: '0.8rem', color: '#475569', lineHeight: 1.45 }}>
                                    <div><strong>Solicitante:</strong> {ex.solicitante}</div>
                                    <div><strong>Guía:</strong> {ex.guia}</div>
                                    <div><strong>Tarifa / Cobro:</strong> {ex.cobro}</div>
                                  </div>
                                  <div style={{ marginTop: 'auto', paddingTop: '8px', borderTop: '1px solid #f1f5f9', fontSize: '0.77rem', color: '#0E5B4C', fontWeight: 700 }}>
                                    ⚡ Rol Admin: {ex.accionAdmin}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div className="table-wrapper">
                        <table className="pro-table">
                          <thead>
                            <tr>
                              <th>Folio</th>
                              <th>Solicitante</th>
                              <th>Servicio & Fechas</th>
                              <th>Guía Asignado</th>
                              <th>Tarifa & Cobro</th>
                              <th>Estado & SLA</th>
                              <th className="text-right">Acciones Admin</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filtradas.map((sol) => {
                              const estadoTexto = typeof ESTADO_LABEL[sol.estado] === 'string'
                                ? ESTADO_LABEL[sol.estado]
                                : (ESTADO_LABEL[sol.estado]?.label || sol.estado || 'Solicitada');
                              const isEscalated = sol.estado === 'escalada' || sol.estado === 'escalada_admin';
                              const stCfg = {
                                label: estadoTexto,
                                color: isEscalated ? '#b91c1c' : (sol.estado === 'confirmada' ? '#0369a1' : '#475569'),
                                bg: isEscalated ? '#fee2e2' : (sol.estado === 'confirmada' ? '#e0f2fe' : '#f1f5f9')
                              };
                              return (
                                <tr key={sol.id} style={{ background: isEscalated ? '#fffbeb' : 'transparent' }}>
                                  <td>
                                    <strong style={{ color: '#0E5B4C', fontFamily: 'monospace' }}>#{sol.folio}</strong>
                                    {String(sol.id || '').startsWith('DEMO-M6-') && (
                                      <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#0E5B4C' }}>EJEMPLO</div>
                                    )}
                                  </td>
                                  <td>
                                    <div style={{ fontWeight: 700 }}>{sol.empresa_nombre || sol.contacto_nombre || 'Cliente'}</div>
                                    <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{sol.email} · {sol.solicitante_tipo}</div>
                                  </td>
                                  <td>
                                    <div><strong>{sol.servicio_titulo || 'Guiado'}</strong></div>
                                    <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                                      📅 {sol.fechas?.map(f => formatFechaLarga(f)).join(', ') || sol.fecha_inicio} ({sol.fechas?.length || 1} d)
                                    </div>
                                    {sol.contraoferta?.nota && (
                                      <div style={{ fontSize: '0.76rem', color: '#5b21b6', marginTop: '2px', fontWeight: 600 }}>
                                        💬 Contraoferta: {sol.contraoferta.nota}
                                      </div>
                                    )}
                                  </td>
                                  <td>
                                    <div>{sol.guia_nombre_publico || <span style={{ color: '#dc2626', fontWeight: 700 }}>⚠️ Sin guía asignado</span>}</div>
                                    <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{sol.guia_codigo}</div>
                                  </td>
                                  <td>
                                    <div style={{ fontWeight: 800, color: '#0E5B4C' }}>{formatCLP(sol.precio?.total)}</div>
                                    <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                                      {sol.modo_cobro === 'semanal' ? '🗓️ Semanal (lunes)' : '💳 Anticipado Webpay'}
                                    </div>
                                  </td>
                                  <td>
                                    <span style={{ fontSize: '0.78rem', fontWeight: 800, padding: '3px 8px', borderRadius: '999px', background: stCfg.bg, color: stCfg.color, display: 'inline-block' }}>
                                      {stCfg.label}
                                    </span>
                                    {(sol.estado === 'solicitada' || sol.estado === 'pendiente_guia') && (
                                      <div style={{ fontSize: '0.75rem', color: '#b45309', marginTop: '3px' }}>
                                        ⏱️ SLA 12h activo
                                      </div>
                                    )}
                                  </td>
                                  <td className="text-right">
                                    <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                                      {(isEscalated || !sol.guia_id) && sol.estado !== 'cancelada' && (
                                        <button
                                          type="button"
                                          onClick={() => setAssignGuideModal({ solId: sol.id, guiaId: '' })}
                                          className="btn btn-primary"
                                          style={{ padding: '4px 8px', fontSize: '0.78rem' }}
                                        >
                                          Asignar Guía
                                        </button>
                                      )}
                                      <a
                                        href={'/solicitud/' + sol.id}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="btn btn-secondary"
                                        style={{ padding: '4px 8px', fontSize: '0.78rem', textDecoration: 'none' }}
                                      >
                                        Ver Ficha
                                      </a>
                                      {sol.estado !== 'cancelada' && sol.estado !== 'confirmada' && (
                                        <button
                                          type="button"
                                          onClick={() => handleAdminCancelSolicitudClick(sol.id)}
                                          style={{ background: '#fee2e2', color: '#b91c1c', border: 'none', borderRadius: '6px', padding: '4px 8px', fontSize: '0.78rem', cursor: 'pointer' }}
                                        >
                                          Cancelar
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
                </div>
              </div>
              );
            })()}

            {activeTab === 'reservas' && (() => {
              const normSearch = reservasSearch.trim().toLowerCase();
              const totalReservas = reservas.length;
              const nuevasCount = reservas.filter((r) => (r.estado || 'nueva') === 'nueva').length;
              const atendidasCount = reservas.filter((r) => r.estado === 'atendido').length;
              const realizadasCount = reservas.filter((r) => r.estado === 'realizado').length;
              const guiadoCount = reservas.filter((r) => inspectReservaMeta(r).originType !== 'contacto').length;
              const contactoCount = reservas.filter((r) => inspectReservaMeta(r).originType === 'contacto').length;

              const filteredReservas = reservas.filter((res) => {
                const meta = inspectReservaMeta(res);
                const est = res.estado || 'nueva';
                if (reservasFilter === 'nueva' && est !== 'nueva') return false;
                if (reservasFilter === 'atendido' && est !== 'atendido') return false;
                if (reservasFilter === 'realizado' && est !== 'realizado') return false;
                if (reservasFilter === 'guiado' && meta.originType === 'contacto') return false;
                if (reservasFilter === 'contacto' && meta.originType !== 'contacto') return false;
                if (!normSearch) return true;
                const haystack = [
                  res.empresa,
                  res.contacto_nombre,
                  res.email,
                  res.telefono,
                  res.destino,
                  res.idioma,
                  res.nivel_guia,
                  res.comentarios,
                  meta.originLabel,
                ]
                  .filter(Boolean)
                  .join(' ')
                  .toLowerCase();
                return haystack.includes(normSearch);
              });

              const openNewReservaForm = () => {
                if (editingId === 'new_reserva') {
                  cancelEditing();
                  return;
                }
                const initReserva = {
                  empresa: 'Particular / Cliente Directo',
                  contacto_nombre: '',
                  email: '',
                  telefono: '',
                  fecha_servicio: new Date().toISOString().slice(0, 10),
                  destino: '',
                  pax: 2,
                  idioma: 'Español',
                  nivel_guia: 'Full',
                  estado: 'nueva',
                  comentarios: '',
                };
                setExpandedId(null);
                setEditingId('new_reserva');
                setEditData(initReserva);
                setEditInitialSnapshot(serializeEditState(initReserva));
              };

              const formatDateSafe = (val) => {
                if (!val) return 'Por definir';
                const str = String(val).slice(0, 10);
                const parts = str.split('-');
                if (parts.length === 3 && parts[0].length === 4) {
                  return `${parts[2]}/${parts[1]}/${parts[0]}`;
                }
                const d = new Date(val);
                return Number.isNaN(d.getTime()) ? str : d.toLocaleDateString('es-CL');
              };

              return (
                <div className="reservas-admin-container">
                  <div className="admin-header-panel-box" style={{ flexWrap: 'wrap', gap: '1rem' }}>
                    <div>
                      <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Calendar size={20} color="#0E5B4C" /> Reservas Web B2C & Solicitudes Públicas
                      </h3>
                      <p style={{ fontSize: '0.85rem', margin: '4px 0 0' }}>
                        Gestiona cotizaciones desde /reservar, Tienda y /contacto; asigna guías certificados, publica turnos o convierte leads en Empresas B2B.
                      </p>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={openNewReservaForm}
                        className="btn"
                        style={{
                          background: editingId === 'new_reserva' ? '#64748b' : '#0E5B4C',
                          color: '#fff',
                          border: 'none',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '9px 14px',
                          borderRadius: '10px',
                          fontWeight: 700,
                          fontSize: '0.84rem',
                          cursor: 'pointer',
                        }}
                      >
                        {editingId === 'new_reserva' ? <CloseIcon size={16} /> : <Plus size={16} />}
                        {editingId === 'new_reserva' ? 'Cerrar Formulario' : 'Nueva Reserva Manual'}
                      </button>
                      <button
                        type="button"
                        onClick={() => exportarReservasB2CExcel(filteredReservas.length ? filteredReservas : reservas)}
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
                          fontSize: '0.84rem',
                          cursor: 'pointer',
                        }}
                      >
                        <Download size={16} /> Exportar Excel (.xlsx)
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
                          fontSize: '0.84rem',
                          cursor: 'pointer',
                        }}
                      >
                        <RefreshCw size={15} /> Actualizar
                      </button>
                    </div>
                  </div>

                  {/* 4 KPI CARDS */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
                      gap: '12px',
                      marginBottom: '1.25rem',
                    }}
                  >
                    <div
                      onClick={() => setReservasFilter('todas')}
                      style={{
                        background: 'var(--card-bg, #fff)',
                        border: reservasFilter === 'todas' ? '2px solid #0E5B4C' : '1px solid var(--border-color, #e2e8f0)',
                        borderRadius: '14px',
                        padding: '14px 16px',
                        cursor: 'pointer',
                      }}
                    >
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted, #64748b)', fontWeight: 600 }}>Total Solicitudes Web</span>
                      <div style={{ fontSize: '1.55rem', fontWeight: 900, color: '#0A3B31', margin: '4px 0 2px' }}>{totalReservas}</div>
                      <small style={{ fontSize: '0.74rem', color: 'var(--text-muted, #64748b)' }}>
                        {guiadoCount} guiado/tienda · {contactoCount} contacto
                      </small>
                    </div>

                    <div
                      onClick={() => setReservasFilter('nueva')}
                      style={{
                        background: 'var(--card-bg, #fff)',
                        border: reservasFilter === 'nueva' ? '2px solid #d97706' : '1px solid var(--border-color, #e2e8f0)',
                        borderRadius: '14px',
                        padding: '14px 16px',
                        cursor: 'pointer',
                      }}
                    >
                      <span style={{ fontSize: '0.78rem', color: '#b45309', fontWeight: 700 }}>Nuevas por Atender</span>
                      <div style={{ fontSize: '1.55rem', fontWeight: 900, color: '#d97706', margin: '4px 0 2px' }}>{nuevasCount}</div>
                      <small style={{ fontSize: '0.74rem', color: 'var(--text-muted, #64748b)' }}>Pendientes de respuesta o guía</small>
                    </div>

                    <div
                      onClick={() => setReservasFilter('atendido')}
                      style={{
                        background: 'var(--card-bg, #fff)',
                        border: reservasFilter === 'atendido' ? '2px solid #0284c7' : '1px solid var(--border-color, #e2e8f0)',
                        borderRadius: '14px',
                        padding: '14px 16px',
                        cursor: 'pointer',
                      }}
                    >
                      <span style={{ fontSize: '0.78rem', color: '#0369a1', fontWeight: 700 }}>Atendidas / En Gestión</span>
                      <div style={{ fontSize: '1.55rem', fontWeight: 900, color: '#0284c7', margin: '4px 0 2px' }}>{atendidasCount}</div>
                      <small style={{ fontSize: '0.74rem', color: 'var(--text-muted, #64748b)' }}>Cotizadas, asignadas o en Bolsa</small>
                    </div>

                    <div
                      onClick={() => setReservasFilter('realizado')}
                      style={{
                        background: 'var(--card-bg, #fff)',
                        border: reservasFilter === 'realizado' ? '2px solid #16a34a' : '1px solid var(--border-color, #e2e8f0)',
                        borderRadius: '14px',
                        padding: '14px 16px',
                        cursor: 'pointer',
                      }}
                    >
                      <span style={{ fontSize: '0.78rem', color: '#15803d', fontWeight: 700 }}>Confirmadas / Realizadas</span>
                      <div style={{ fontSize: '1.55rem', fontWeight: 900, color: '#16a34a', margin: '4px 0 2px' }}>{realizadasCount}</div>
                      <small style={{ fontSize: '0.74rem', color: 'var(--text-muted, #64748b)' }}>Servicios ejecutados o cerrados</small>
                    </div>
                  </div>

                  {/* BUSCADOR Y FILTROS RÁPIDOS */}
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
                          value={reservasSearch}
                          onChange={(e) => setReservasSearch(e.target.value)}
                          placeholder="Buscar por cliente, empresa, destino, email, folio SOL- o idioma..."
                          className="form-control"
                          style={{ paddingLeft: '36px', paddingRight: reservasSearch ? '34px' : '12px' }}
                        />
                        {reservasSearch && (
                          <button
                            type="button"
                            onClick={() => setReservasSearch('')}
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
                        Mostrando {filteredReservas.length} de {totalReservas}
                      </span>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {[
                        { id: 'todas', label: `Todas (${totalReservas})` },
                        { id: 'nueva', label: `🟡 Nuevas (${nuevasCount})` },
                        { id: 'atendido', label: `🔵 Atendidas (${atendidasCount})` },
                        { id: 'realizado', label: `🟢 Realizadas (${realizadasCount})` },
                        { id: 'guiado', label: `🧭 Reservas Guiado / Tienda (${guiadoCount})` },
                        { id: 'contacto', label: `📩 Contacto & Alianzas (${contactoCount})` },
                      ].map((tab) => {
                        const active = reservasFilter === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setReservasFilter(tab.id)}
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
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* FORMULARIO DE CREACIÓN MANUAL B2C */}
                  {editingId === 'new_reserva' && (
                    <div
                      style={{
                        background: 'var(--card-bg, #fff)',
                        border: '2px solid #0E5B4C',
                        borderRadius: '16px',
                        padding: '1.25rem 1.5rem',
                        marginBottom: '1.5rem',
                        boxShadow: '0 8px 24px rgba(14, 91, 76, 0.08)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                        <div>
                          <h4 style={{ margin: 0, color: '#0A3B31', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <Plus size={18} /> Registrar Nueva Reserva / Cotización Manual B2C
                          </h4>
                          <p style={{ margin: '3px 0 0', fontSize: '0.82rem', color: '#64748b' }}>
                            Ingresa solicitudes recibidas por WhatsApp, llamada o correo directo para gestionarlas desde el panel.
                          </p>
                        </div>
                        <button type="button" onClick={cancelEditing} className="btn btn-cancel">
                          <CloseIcon size={15} /> Cerrar
                        </button>
                      </div>

                      <div className="edit-form-grid">
                        <div className="form-group">
                          <label>Empresa / Cliente</label>
                          <input
                            name="empresa"
                            value={editData.empresa || ''}
                            onChange={handleEditChange}
                            placeholder="Ej: Particular o Nombre Agencia"
                            className="form-control"
                          />
                        </div>
                        <div className="form-group">
                          <label>Nombre de Contacto *</label>
                          <input
                            name="contacto_nombre"
                            value={editData.contacto_nombre || ''}
                            onChange={handleEditChange}
                            placeholder="Nombre completo del solicitante"
                            className="form-control"
                          />
                        </div>
                        <div className="form-group">
                          <label>Email</label>
                          <input
                            type="email"
                            name="email"
                            value={editData.email || ''}
                            onChange={handleEditChange}
                            placeholder="cliente@correo.com"
                            className="form-control"
                          />
                        </div>
                        <div className="form-group">
                          <label>Teléfono / WhatsApp</label>
                          <input
                            name="telefono"
                            value={editData.telefono || ''}
                            onChange={handleEditChange}
                            placeholder="+56 9 ..."
                            className="form-control"
                          />
                        </div>
                        <div className="form-group">
                          <label>Fecha del Servicio</label>
                          <input
                            type="date"
                            name="fecha_servicio"
                            value={editData.fecha_servicio ? String(editData.fecha_servicio).slice(0, 10) : ''}
                            onChange={handleEditChange}
                            className="form-control"
                          />
                        </div>
                        <div className="form-group">
                          <label>Destino / Ruta / Servicio</label>
                          <input
                            name="destino"
                            value={editData.destino || ''}
                            onChange={handleEditChange}
                            placeholder="Ej: Valle Nevado, Valparaíso, Cajón del Maipo"
                            className="form-control"
                          />
                        </div>
                        <div className="form-group">
                          <label>Pasajeros (Pax)</label>
                          <input
                            type="number"
                            min="1"
                            name="pax"
                            value={editData.pax ?? 2}
                            onChange={handleEditChange}
                            className="form-control"
                          />
                        </div>
                        <div className="form-group">
                          <label>Idioma Requerido</label>
                          <input
                            name="idioma"
                            value={editData.idioma || ''}
                            onChange={handleEditChange}
                            placeholder="Ej: Español, Inglés, Francés"
                            className="form-control"
                          />
                        </div>
                        <div className="form-group">
                          <label>Nivel de Guía</label>
                          <select name="nivel_guia" value={editData.nivel_guia || 'Full'} onChange={handleEditChange} className="form-control">
                            <option value="Full">Full (Guía Certificado)</option>
                            <option value="Junior">Junior / Estudiante</option>
                            <option value="Senior">Senior Especializado</option>
                            <option value="Por definir">Por definir (Contacto / Alianza)</option>
                          </select>
                        </div>
                        <div className="form-group">
                          <label>Estado Inicial</label>
                          <select name="estado" value={editData.estado || 'nueva'} onChange={handleEditChange} className="form-control">
                            <option value="nueva">Nueva</option>
                            <option value="atendido">Atendido</option>
                            <option value="realizado">Realizado</option>
                          </select>
                        </div>
                        <div className="full-width">
                          <label>Comentarios / Detalle del Requerimiento</label>
                          <textarea
                            name="comentarios"
                            value={editData.comentarios || ''}
                            onChange={handleEditChange}
                            placeholder="Horarios, pickup, requerimientos especiales o notas comerciales..."
                            className="form-control"
                            style={{ height: '90px' }}
                          />
                        </div>
                        <div className="edit-actions">
                          <button
                            type="button"
                            disabled={loading}
                            onClick={() => handleUpdateRecord('reservas', 'new')}
                            className="btn btn-save"
                          >
                            <Save size={16} /> {loading ? 'Guardando...' : 'Crear Reserva Manual'}
                          </button>
                          <button type="button" onClick={cancelEditing} className="btn btn-cancel">
                            <CloseIcon size={16} /> Cancelar
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TABLA PRINCIPAL DE RESERVAS B2C */}
                  <div className="table-wrapper">
                    <table className="pro-table">
                      <thead>
                        <tr>
                          <th>Cliente / Contacto</th>
                          <th>Origen & Destino</th>
                          <th>Fecha & Nivel</th>
                          <th>Grupo & Idioma</th>
                          <th>Tarifa Sugerida</th>
                          <th>Estado</th>
                          <th className="text-right">Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredReservas.length === 0 ? (
                          <tr>
                            <td colSpan="7" style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--text-muted, #64748b)' }}>
                              No hay solicitudes web B2C que coincidan con el filtro o búsqueda actual.
                            </td>
                          </tr>
                        ) : (
                          filteredReservas.map((res) => {
                            const meta = inspectReservaMeta(res);
                            const isContacto = meta.originType === 'contacto';
                            const fechaLabel = formatDateSafe(res.fecha_servicio);
                            const mailSubject = encodeURIComponent(
                              `Cotización Guía a la Carta · ${res.destino || 'Servicio de Guiado'}`
                            );
                            const mailBody = encodeURIComponent(
                              `Hola ${res.contacto_nombre || 'Cliente'},\n\n` +
                                `Recibimos tu solicitud en Guía a la Carta para ${res.destino || 'servicio de guiado'} ` +
                                `el ${fechaLabel} (${res.pax || 1} pax, idioma ${res.idioma || 'Español'}).\n\n` +
                                `Tarifa referencial del día (${res.nivel_guia || 'Full'}): $${Number(meta.suggestedTariff || 0).toLocaleString('es-CL')} CLP.\n\n` +
                                `Quedamos atentos para confirmar disponibilidad de guía.\nSaludos,\nEquipo Guía a la Carta`
                            );

                            return (
                              <React.Fragment key={res.id}>
                                <tr className={expandedId === res.id ? 'row-expanded' : ''}>
                                  <td data-label="Cliente / Contacto">
                                    <div className="main-text">{res.empresa && res.empresa !== 'Sin nombre' ? res.empresa : (res.contacto_nombre || 'Particular')}</div>
                                    <div className="sub-text">{res.contacto_nombre || 'Sin contacto'}</div>
                                    {(res.email || res.telefono) && (
                                      <div style={{ fontSize: '0.73rem', color: '#64748b', marginTop: '2px' }}>
                                        {res.email || ''} {res.email && res.telefono ? '· ' : ''}{res.telefono || ''}
                                      </div>
                                    )}
                                  </td>
                                  <td data-label="Origen & Destino">
                                    <span
                                      style={{
                                        display: 'inline-block',
                                        fontSize: '0.7rem',
                                        fontWeight: 700,
                                        padding: '2px 8px',
                                        borderRadius: '999px',
                                        background:
                                          meta.originType === 'contacto'
                                            ? '#fef3c7'
                                            : meta.originType === 'wizard'
                                              ? '#dbeafe'
                                              : '#dcfce7',
                                        color:
                                          meta.originType === 'contacto'
                                            ? '#92400e'
                                            : meta.originType === 'wizard'
                                              ? '#1e40af'
                                              : '#166534',
                                        marginBottom: '4px',
                                      }}
                                    >
                                      {meta.originLabel}
                                    </span>
                                    <div className="main-text" style={{ fontSize: '0.88rem' }}>{res.destino || 'Por definir'}</div>
                                  </td>
                                  <td data-label="Fecha & Nivel">
                                    <div className="main-text">{fechaLabel}</div>
                                    <div className="sub-text">{res.nivel_guia || 'Full'}</div>
                                  </td>
                                  <td data-label="Grupo & Idioma">
                                    <div className="main-text">{res.pax || 1} pax</div>
                                    <div className="sub-text">{res.idioma || 'Español'}</div>
                                  </td>
                                  <td data-label="Tarifa Sugerida">
                                    {isContacto ? (
                                      <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#92400e' }}>A cotizar / Alianza</span>
                                    ) : (
                                      <>
                                        <div className="main-text" style={{ color: '#0E5B4C' }}>
                                          ${Number(meta.suggestedTariff || 0).toLocaleString('es-CL')} CLP
                                        </div>
                                        <div className="sub-text">Ref. {res.nivel_guia || 'Full'}</div>
                                      </>
                                    )}
                                  </td>
                                  <td data-label="Estado">
                                    <span className={`status-badge ${res.estado || 'nueva'}`}>{res.estado || 'nueva'}</span>
                                    {res.created_at && (
                                      <div style={{ fontSize: '0.7rem', color: '#94a3b8', marginTop: '3px' }}>
                                        Rec: {new Date(res.created_at).toLocaleDateString('es-CL')}
                                      </div>
                                    )}
                                  </td>
                                  <td data-label="Acciones">
                                    <ActionButtons
                                      table="reservas"
                                      id={res.id}
                                      currentStatus={res.estado || 'nueva'}
                                      record={res}
                                    />
                                  </td>
                                </tr>
                                {expandedId === res.id && (
                                  <tr className="detail-row">
                                    <td colSpan="7">
                                      <div className="detail-content">
                                        {editingId === res.id ? (
                                          <div className="edit-form-grid">
                                            <div className="form-group">
                                              <label>Empresa / Cliente</label>
                                              <input name="empresa" value={editData.empresa || ''} onChange={handleEditChange} className="form-control" />
                                            </div>
                                            <div className="form-group">
                                              <label>Contacto</label>
                                              <input name="contacto_nombre" value={editData.contacto_nombre || ''} onChange={handleEditChange} className="form-control" />
                                            </div>
                                            <div className="form-group">
                                              <label>Email</label>
                                              <input type="email" name="email" value={editData.email || ''} onChange={handleEditChange} className="form-control" />
                                            </div>
                                            <div className="form-group">
                                              <label>Teléfono</label>
                                              <input name="telefono" value={editData.telefono || ''} onChange={handleEditChange} className="form-control" />
                                            </div>
                                            <div className="form-group">
                                              <label>Fecha Servicio</label>
                                              <input
                                                type="date"
                                                name="fecha_servicio"
                                                value={editData.fecha_servicio ? String(editData.fecha_servicio).slice(0, 10) : ''}
                                                onChange={handleEditChange}
                                                className="form-control"
                                              />
                                            </div>
                                            <div className="form-group">
                                              <label>Destino</label>
                                              <input name="destino" value={editData.destino || ''} onChange={handleEditChange} className="form-control" />
                                            </div>
                                            <div className="form-group">
                                              <label>Pasajeros (Pax)</label>
                                              <input type="number" min="1" name="pax" value={editData.pax ?? ''} onChange={handleEditChange} className="form-control" />
                                            </div>
                                            <div className="form-group">
                                              <label>Idioma</label>
                                              <input name="idioma" value={editData.idioma || ''} onChange={handleEditChange} className="form-control" />
                                            </div>
                                            <div className="form-group">
                                              <label>Nivel Guía</label>
                                              <select name="nivel_guia" value={editData.nivel_guia || 'Full'} onChange={handleEditChange} className="form-control">
                                                <option value="Full">Full</option>
                                                <option value="Junior">Junior</option>
                                                <option value="Senior">Senior</option>
                                                <option value="Por definir">Por definir</option>
                                              </select>
                                            </div>
                                            <div className="form-group">
                                              <label>Estado</label>
                                              <select name="estado" value={editData.estado || 'nueva'} onChange={handleEditChange} className="form-control">
                                                <option value="nueva">Nueva</option>
                                                <option value="atendido">Atendido</option>
                                                <option value="realizado">Realizado</option>
                                              </select>
                                            </div>
                                            <div className="full-width">
                                              <label>Comentarios y Notas</label>
                                              <textarea
                                                name="comentarios"
                                                value={editData.comentarios || ''}
                                                onChange={handleEditChange}
                                                className="form-control"
                                                style={{ height: '110px' }}
                                              />
                                            </div>
                                            <div className="edit-actions">
                                              <button type="button" disabled={loading} onClick={() => handleUpdateRecord('reservas', res.id)} className="btn btn-save">
                                                <Save size={16} /> {loading ? 'Guardando...' : 'Guardar Cambios'}
                                              </button>
                                              <button type="button" onClick={cancelEditing} className="btn btn-cancel">
                                                <CloseIcon size={16} /> Cancelar
                                              </button>
                                            </div>
                                          </div>
                                        ) : (
                                          <div className="card-dashboard" style={{ maxWidth: '960px' }}>
                                            <div
                                              className="card-header-pro"
                                              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}
                                            >
                                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                                <Briefcase size={20} />
                                                <h4 style={{ margin: 0 }}>Detalles de la Solicitud B2C</h4>
                                                <span
                                                  style={{
                                                    fontSize: '0.72rem',
                                                    fontWeight: 700,
                                                    padding: '3px 9px',
                                                    borderRadius: '999px',
                                                    background: '#ecfdf5',
                                                    color: '#065f46',
                                                    border: '1px solid #a7f3d0',
                                                  }}
                                                >
                                                  {meta.originLabel}
                                                </span>
                                                {meta.solicitudFolio && (
                                                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#1e40af' }}>
                                                    Folio: {meta.solicitudFolio}
                                                  </span>
                                                )}
                                              </div>
                                              <button
                                                type="button"
                                                onClick={() => startEditing(res)}
                                                className="btn"
                                                style={{
                                                  background: '#f8fafc',
                                                  border: '1px solid #cbd5e1',
                                                  color: '#0A3B31',
                                                  padding: '6px 12px',
                                                  borderRadius: '8px',
                                                  fontSize: '0.78rem',
                                                  fontWeight: 700,
                                                  display: 'inline-flex',
                                                  alignItems: 'center',
                                                  gap: '5px',
                                                  cursor: 'pointer',
                                                }}
                                              >
                                                <Edit size={14} /> Editar Campos
                                              </button>
                                            </div>

                                            <div className="card-body-pro">
                                              <div className="info-grid-pro">
                                                <div className="field-pro">
                                                  <span className="field-label">Empresa / Cliente</span>
                                                  <span className="field-value">{res.empresa || 'Particular'}</span>
                                                </div>
                                                <div className="field-pro">
                                                  <span className="field-label">Persona de Contacto</span>
                                                  <span className="field-value">{res.contacto_nombre || 'No indicado'}</span>
                                                </div>
                                                <div className="field-pro">
                                                  <span className="field-label">Email de Contacto</span>
                                                  <span className="field-value">{res.email || 'No indicado'}</span>
                                                </div>
                                                <div className="field-pro">
                                                  <span className="field-label">Teléfono / WhatsApp</span>
                                                  <span className="field-value">{res.telefono || 'No indicado'}</span>
                                                </div>
                                                <div className="field-pro">
                                                  <span className="field-label">Fecha de Servicio</span>
                                                  <span className="field-value">{fechaLabel}</span>
                                                </div>
                                                <div className="field-pro">
                                                  <span className="field-label">Destino / Servicio</span>
                                                  <span className="field-value">{res.destino || 'Por definir'}</span>
                                                </div>
                                                <div className="field-pro">
                                                  <span className="field-label">Cantidad de Pasajeros (Pax)</span>
                                                  <span className="field-value">{res.pax || 'Por definir'}</span>
                                                </div>
                                                <div className="field-pro">
                                                  <span className="field-label">Idioma & Nivel</span>
                                                  <span className="field-value">
                                                    {res.idioma || 'Español'} · {res.nivel_guia || 'Full'}
                                                  </span>
                                                </div>
                                                <div className="field-pro">
                                                  <span className="field-label">Tarifa Referencial Sugerida</span>
                                                  <span className="field-value" style={{ color: '#0E5B4C', fontWeight: 800 }}>
                                                    ${Number(meta.suggestedTariff || 0).toLocaleString('es-CL')} CLP
                                                  </span>
                                                </div>
                                                <div className="field-pro">
                                                  <span className="field-label">Recibida el</span>
                                                  <span className="field-value">
                                                    {res.created_at ? new Date(res.created_at).toLocaleString('es-CL') : 'Sin registro'}
                                                  </span>
                                                </div>
                                                <div className="full-width field-pro" style={{ marginTop: '8px' }}>
                                                  <span className="field-label">Comentarios / Detalle Completo</span>
                                                  <p
                                                    style={{
                                                      fontSize: '0.94rem',
                                                      color: 'var(--text-main)',
                                                      margin: '8px 0 0',
                                                      lineHeight: '1.55',
                                                      whiteSpace: 'pre-wrap',
                                                      background: '#f8fafc',
                                                      padding: '10px 12px',
                                                      borderRadius: '10px',
                                                      border: '1px solid #e2e8f0',
                                                    }}
                                                  >
                                                    {res.comentarios || 'Sin comentarios adicionales'}
                                                  </p>
                                                </div>
                                              </div>

                                              {/* ACCIONES COMERCIALES 1-CLIC */}
                                              <div
                                                style={{
                                                  marginTop: '16px',
                                                  paddingTop: '14px',
                                                  borderTop: '1px solid #e2e8f0',
                                                  display: 'flex',
                                                  flexWrap: 'wrap',
                                                  gap: '8px',
                                                  alignItems: 'center',
                                                }}
                                              >
                                                <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#0A3B31', marginRight: '4px' }}>
                                                  Acciones Operativas y Comerciales:
                                                </span>
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    setAssignB2CGuideModal({
                                                      reserva: res,
                                                      selectedGuideId: '',
                                                      tarifa: meta.suggestedTariff,
                                                    })
                                                  }
                                                  className="btn"
                                                  style={{
                                                    background: '#0E5B4C',
                                                    color: '#fff',
                                                    border: 'none',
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
                                                  <Users size={15} /> Asignar Guía Certificado
                                                </button>

                                                <button
                                                  type="button"
                                                  onClick={() => handlePublishB2CReservaAsOpenShift(res, false)}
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
                                                  <Calendar size={15} /> Publicar en Bolsa de Turnos
                                                </button>

                                                <button
                                                  type="button"
                                                  onClick={() => handlePublishB2CReservaAsOpenShift(res, true)}
                                                  className="btn"
                                                  style={{
                                                    background: '#fef2f2',
                                                    color: '#b91c1c',
                                                    border: '1px solid #fecaca',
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
                                                  <AlertTriangle size={15} /> Publicar S.O.S
                                                </button>

                                                <button
                                                  type="button"
                                                  onClick={() => handleConvertReservaToEmpresaB2B(res)}
                                                  className="btn"
                                                  style={{
                                                    background: '#f5f3ff',
                                                    color: '#6d28d9',
                                                    border: '1px solid #ddd6fe',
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
                                                  <Building2 size={15} /> Convertir en Cuenta Empresa B2B
                                                </button>

                                                <a
                                                  href={res.email ? `mailto:${res.email}?subject=${mailSubject}&body=${mailBody}` : '#'}
                                                  onClick={(e) => {
                                                    if (!res.email) {
                                                      e.preventDefault();
                                                      addToast('Esta solicitud no tiene email registrado.', 'warning');
                                                    }
                                                  }}
                                                  className="btn"
                                                  style={{
                                                    background: '#f8fafc',
                                                    color: '#0f172a',
                                                    border: '1px solid #cbd5e1',
                                                    padding: '8px 13px',
                                                    borderRadius: '9px',
                                                    fontSize: '0.8rem',
                                                    fontWeight: 700,
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '6px',
                                                    textDecoration: 'none',
                                                  }}
                                                >
                                                  <Mail size={15} /> Enviar Cotización por Email
                                                </a>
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
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()}

            {activeTab === 'talento' && subTab === 'guias' && (
              <div className="talento-tab-content">
                {/* ======================================================== */}
                {/* MIGRACIÓN LEGACY V2 (MARKETPLACE READINESS) - PASO 8      */}
                {/* ======================================================== */}
                {(() => {
                  const m = getMigrationMetrics(postulacionesGuias, empresas);
                  return (
                    <div style={{
                      background: 'linear-gradient(90deg, #f0fdf4 0%, #f8fafc 100%)',
                      border: '1px solid #bbf7d0',
                      borderRadius: '16px',
                      padding: '1.25rem 1.5rem',
                      marginBottom: '1.5rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.9rem'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                        <div>
                          <strong style={{ color: '#166534', fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <ShieldCheck size={18} /> Consola de Migración Legacy v2 (Preparación para Marketplace)
                          </strong>
                          <p style={{ margin: '3px 0 0', fontSize: '0.84rem', color: '#475569' }}>
                            Monitoreo de guías que tienen RUT validado, cuenta bancaria para payouts y pitch de idiomas registrado.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setFiltroSoloPendientesMigracion(!filtroSoloPendientesMigracion)}
                          className="btn btn-secondary"
                          style={{
                            padding: '6px 12px',
                            fontSize: '0.82rem',
                            fontWeight: 700,
                            background: filtroSoloPendientesMigracion ? '#0E5B4C' : '#fff',
                            color: filtroSoloPendientesMigracion ? '#fff' : '#0A3B31',
                            borderColor: '#0E5B4C'
                          }}
                        >
                          {filtroSoloPendientesMigracion ? 'Ver Todos los Guías' : '⚠️ Filtrar Incompletos para Marketplace'}
                        </button>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px' }}>
                        <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 14px' }}>
                          <span style={{ fontSize: '0.78rem', color: '#64748b' }}>Adopción Marketplace</span>
                          <div style={{ fontSize: '1.3rem', fontWeight: 900, color: '#15803d' }}>{m.guides.pct}% Listos</div>
                          <small style={{ fontSize: '0.75rem', color: '#64748b' }}>{m.guides.completed} de {m.guides.total} guías</small>
                        </div>

                        <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 14px' }}>
                          <span style={{ fontSize: '0.78rem', color: '#64748b' }}>Falta Cuenta Banco</span>
                          <div style={{ fontSize: '1.3rem', fontWeight: 900, color: m.guides.pendingBank > 0 ? '#b45309' : '#15803d' }}>
                            {m.guides.pendingBank}
                          </div>
                          <small style={{ fontSize: '0.75rem', color: '#64748b' }}>Sin datos de transferencia</small>
                        </div>

                        <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 14px' }}>
                          <span style={{ fontSize: '0.78rem', color: '#64748b' }}>Falta RUT Verificado</span>
                          <div style={{ fontSize: '1.3rem', fontWeight: 900, color: m.guides.pendingRut > 0 ? '#b91c1c' : '#15803d' }}>
                            {m.guides.pendingRut}
                          </div>
                          <small style={{ fontSize: '0.75rem', color: '#64748b' }}>Sin validación Módulo 11</small>
                        </div>

                        <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 14px' }}>
                          <span style={{ fontSize: '0.78rem', color: '#64748b' }}>Falta Pitch de Idioma</span>
                          <div style={{ fontSize: '1.3rem', fontWeight: 900, color: m.guides.pendingPitch > 0 ? '#b45309' : '#15803d' }}>
                            {m.guides.pendingPitch}
                          </div>
                          <small style={{ fontSize: '0.75rem', color: '#64748b' }}>Sin muestra de audio/video</small>
                        </div>
                      </div>
                    </div>
                  );
                })()}
                <div className="status-summary-bar">
                  <button onClick={() => setStatusFilter('todos')} className={`summary-filter-btn todos ${statusFilter === 'todos' ? 'active' : ''}`}>
                    Total Registrados: {postulacionesGuias.length}
                  </button>
                  <button onClick={() => setStatusFilter('pendiente')} className={`summary-filter-btn pendiente ${statusFilter === 'pendiente' ? 'active' : ''}`}>
                    Listos para Aprobar: {postulacionesGuias.filter(g => g.estado === 'pendiente').length}
                  </button>
                  <button onClick={() => setStatusFilter('cambios_pendientes')} className={`summary-filter-btn ${statusFilter === 'cambios_pendientes' ? 'active' : ''}`} style={{ borderColor: '#a78bfa', color: '#5b21b6' }}>
                    🔄 Cambios de Perfil: {postulacionesGuias.filter(g => hasPendingProfileEdits(g)).length}
                  </button>
                  <button onClick={() => setStatusFilter('borrador')} className={`summary-filter-btn ${statusFilter === 'borrador' ? 'active' : ''}`}>
                    📝 En Armado / Corrección: {postulacionesGuias.filter(g => g.estado === 'borrador' || g.estado === 'correccion').length}
                  </button>
                  <button onClick={() => setStatusFilter('rechazado')} className={`summary-filter-btn rechazado ${statusFilter === 'rechazado' ? 'active' : ''}`}>
                    Rechazados: {postulacionesGuias.filter(g => g.estado === 'rechazado').length}
                  </button>
                  <button onClick={() => setStatusFilter('aprobado')} className={`summary-filter-btn aprobado ${statusFilter === 'aprobado' ? 'active' : ''}`}>
                    Aprobados: {postulacionesGuias.filter(g => g.estado === 'aprobado').length}
                  </button>
                  <button onClick={() => setStatusFilter('pausado')} className={`summary-filter-btn ${statusFilter === 'pausado' ? 'active' : ''}`}>
                    ⏸ Pausados: {postulacionesGuias.filter(g => g.estado === 'pausado').length}
                  </button>
                  <button onClick={() => setStatusFilter('docs_vencidos')} className={`summary-filter-btn rechazado ${statusFilter === 'docs_vencidos' ? 'active' : ''}`}>
                    ⛔ Docs Vencidos: {postulacionesGuias.filter(g => getRecordExpirySummary(g, false).status === 'expired').length}
                  </button>
                  <button onClick={() => setStatusFilter('sin_contrato')} className={`summary-filter-btn pendiente ${statusFilter === 'sin_contrato' ? 'active' : ''}`}>
                    📄 Sin Contrato: {postulacionesGuias.filter(g => getContractSummary(g).status !== 'firmado').length}
                  </button>
                  <button onClick={() => exportarAprobados(postulacionesGuias, 'Guias_Senior_Aprobados')} className="btn-excel-export" style={{ marginLeft: 'auto' }}>
                    <Download size={15} /> Exportar Aprobados (.xlsx)
                  </button>
                </div>

                {/* Buscador */}
                <div className="admin-search-wrapper">
                  <Search size={18} className="admin-search-icon" />
                  <input 
                    type="text" 
                    placeholder="Buscar guía por nombre, correo, ubicación o idiomas..." 
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="admin-search-input"
                  />
                </div>

                <div className="table-wrapper">
                <table className="pro-table">
                  <thead>
                    <tr>
                      <th>Postulante</th>
                      <th>Estado</th>
                      <th>Docs / Vencim.</th>
                      <th>Contrato</th>
                      <th>Banco</th>
                      <th className="text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredGuias.sort((a,b) => {
                      const orden = { pendiente: 1, rechazado: 2, aprobado: 3 };
                      return (orden[a.estado] || 4) - (orden[b.estado] || 4);
                    }).map(guia => {
                      const docSum = getRecordExpirySummary(guia, false);
                      const conSum = getContractSummary(guia);
                      const bankSum = getBankingSummary(guia);
                      return (
                    <React.Fragment key={guia.id}>
                      <tr className={expandedId === guia.id ? 'row-expanded' : ''}>
                        <td><div className="main-text">{String(guia.nombres || '')} {String(guia.apellidos || '')}</div><div className="sub-text">{guia.email}</div></td>
                        <td>
                          <span className={`status-badge ${guia.estado}`}>{guia.estado}</span>
                          {hasPendingProfileEdits(guia) && (
                            <span style={{ display: 'inline-block', marginLeft: '6px', background: '#ede9fe', color: '#5b21b6', border: '1px solid #c4b5fd', padding: '2px 8px', borderRadius: '999px', fontSize: '0.7rem', fontWeight: 800 }}>
                              🔄 Edición pendiente
                            </span>
                          )}
                        </td>
                        <td><span className={`doc-badge ${docSum.badgeClass}`}>{docSum.label}</span></td>
                        <td><span className={`doc-badge ${conSum.badgeClass}`}>{conSum.label}</span></td>
                        <td><span className={`doc-badge ${bankSum.isComplete ? 'doc-badge-valid' : 'doc-badge-warning'}`}>{bankSum.isComplete ? 'Listo' : 'Incompleto'}</span></td>
                        <td>
                          <ActionButtons table="postulaciones_guias" id={guia.id} currentStatus={guia.estado} record={guia} />
                        </td>
                      </tr>
                      {expandedId === guia.id && (
                        <tr className="detail-row">
                          <td colSpan="6">
                            <div className="detail-content">
                              {editingId === guia.id ? (
                                renderTalentEditForm('postulaciones_guias', guia)
                              ) : (
                                <>
                                  {renderContractAdminCard(
                                    'postulaciones_guias',
                                    guia,
                                    `${guia.nombres || ''} ${guia.apellidos || ''}`.trim()
                                  )}
                                  <div className="dashboard-detail-grid">
                                    {/* LEFT COLUMN: ALL INTERNAL REGISTRATION DATA */}
                                    <div className="detail-column-left">
                                      <div className="card-dashboard">
                                        <div className="card-header-pro">
                                          <Users size={20} />
                                          <h4>Datos Completos de Registro (Interno)</h4>
                                        </div>
                                        <div className="card-body-pro">
                                          <div className="info-grid-pro">
                                            <div className="field-pro"><span className="field-label">Nombres</span><span className="field-value">{guia.nombres}</span></div>
                                            <div className="field-pro"><span className="field-label">Apellidos</span><span className="field-value">{guia.apellidos}</span></div>
                                            <div className="field-pro"><span className="field-label">Email de Registro</span><span className="field-value">{guia.email}</span></div>
                                            <div className="field-pro"><span className="field-label">Teléfono Contacto</span><span className="field-value">{guia.telefono}</span></div>
                                            <div className="field-pro"><span className="field-label">Nacionalidad</span><span className="field-value">{guia.nacionalidad}</span></div>
                                            <div className="field-pro"><span className="field-label">Edad Registrada</span><span className="field-value">{guia.edad} años</span></div>
                                            <div className="field-pro"><span className="field-label">Región de Residencia</span><span className="field-value">{guia.ciudad_residencia}</span></div>
                                            <div className="field-pro"><span className="field-label">Zonas de Trabajo</span><span className="field-value">{guia.ciudad_trabajo}</span></div>
                                            <div className="field-pro"><span className="field-label">Nivel de Guía</span><span className="field-value">{guia.nivel?.toUpperCase() || 'SENIOR'}</span></div>
                                            <div className="field-pro"><span className="field-label">Código Profesional</span><span className="field-value">{guia.codigo || 'PENDIENTE'}</span></div>
                                            <div className="field-pro"><span className="field-label">Habilitado SII</span><span className="field-value">{guia.habilitado_sii?.toUpperCase()}</span></div>
                                            <div className="field-pro"><span className="field-label">Localidades Extra</span><span className="field-value">{guia.localidades_extra || 'Ninguna'}</span></div>
                                            <div className="field-pro"><span className="field-label">Estado de Postulación</span><span className="field-value">{guia.estado?.toUpperCase()}</span></div>
                                          </div>

                                          <div className="field-pro" style={{marginTop:'30px', borderTop:'1px solid var(--border)', paddingTop:'20px'}}>
                                            <span className="field-label">Tipos de Guía / Especialidades</span>
                                            {((guia.tipos_guia || []).length + (guia.tipos_guia_otros || []).length) > 0 ? (
                                              <div style={{display:'flex', flexWrap:'wrap', gap:'8px', marginTop:'10px'}}>
                                                {(guia.tipos_guia || []).map(t => (
                                                  <span key={t} style={{background:'#EEF6EC', color:'#0A3B31', border:'1px solid #0E5B4C', borderRadius:'999px', padding:'4px 12px', fontSize:'0.82rem', fontWeight:600}}>{t}</span>
                                                ))}
                                                {(guia.tipos_guia_otros || []).map(t => (
                                                  <span key={'otro-' + t} style={{background:'#FFF7E6', color:'#92400E', border:'1px dashed #D97706', borderRadius:'999px', padding:'4px 12px', fontSize:'0.82rem', fontWeight:600}}>Otro: {t}</span>
                                                ))}
                                              </div>
                                            ) : (
                                              <p style={{fontSize:'0.9rem', color:'var(--text-main)', marginTop:'10px'}}>Sin tipos registrados</p>
                                            )}
                                          </div>
                                          
                                          <div className="field-pro" style={{marginTop:'30px', borderTop:'1px solid var(--border)', paddingTop:'20px'}}>
                                            <span className="field-label">Biografía Profesional (Backend)</span>
                                            <p style={{fontSize:'1rem', color:'var(--text-main)', marginTop:'10px', lineHeight:'1.6'}}>{guia.biografia || 'Sin biografía registrada'}</p>
                                          </div>
                                          <div className="field-pro" style={{marginTop:'20px'}}>
                                            <span className="field-label">Educación y Títulos</span>
                                            <p style={{fontSize:'0.9rem', color:'var(--text-main)', marginTop:'10px', lineHeight:'1.6'}}>{guia.educacion || 'Sin datos registrados'}</p>
                                          </div>
                                        </div>
                                      </div>
                                    </div>

                                    {/* RIGHT COLUMN: DOCUMENTS & BANKING */}
                                    <div className="detail-column-right">
                                      {renderTalentDocumentsCard(guia, 'postulaciones_guias', false)}
                                      {renderTalentBankingCard(guia)}
                                    </div>
                                  </div>

                                  {/* BOTTOM SECTION: FULL WIDTH CREDENTIAL PREVIEW */}
                                  <div className="detail-row-bottom">
                                    <div className="card-dashboard">
                                      <div className="card-header-pro">
                                        <Eye size={20} />
                                        <h4>Previsualización de Credencial Pública (Versión Idéntica)</h4>
                                      </div>
                                      <div className="card-body-pro" style={{background:'#f8fafc'}}>
                                        <div className="preview-container-pro">
                                          <div className="credential-wrapper-admin">
                                            <GuideCredential guia={mapToCredential(guia)} isExample={true} />
                                          </div>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                </>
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
              </div>
              </div>
            )}

            {activeTab === 'talento' && subTab === 'estudiantes' && (
              <div className="talento-tab-content">
                <div className="status-summary-bar">
                  <button onClick={() => setStatusFilter('todos')} className={`summary-filter-btn todos ${statusFilter === 'todos' ? 'active' : ''}`}>
                    Total Registrados: {postulacionesEstudiantes.length}
                  </button>
                  <button onClick={() => setStatusFilter('pendiente')} className={`summary-filter-btn pendiente ${statusFilter === 'pendiente' ? 'active' : ''}`}>
                    Listos para Aprobar: {postulacionesEstudiantes.filter(e => e.estado === 'pendiente').length}
                  </button>
                  <button onClick={() => setStatusFilter('cambios_pendientes')} className={`summary-filter-btn ${statusFilter === 'cambios_pendientes' ? 'active' : ''}`} style={{ borderColor: '#a78bfa', color: '#5b21b6' }}>
                    🔄 Cambios de Perfil: {postulacionesEstudiantes.filter(e => hasPendingProfileEdits(e)).length}
                  </button>
                  <button onClick={() => setStatusFilter('borrador')} className={`summary-filter-btn ${statusFilter === 'borrador' ? 'active' : ''}`}>
                    📝 En Armado / Corrección: {postulacionesEstudiantes.filter(e => e.estado === 'borrador' || e.estado === 'correccion').length}
                  </button>
                  <button onClick={() => setStatusFilter('rechazado')} className={`summary-filter-btn rechazado ${statusFilter === 'rechazado' ? 'active' : ''}`}>
                    Rechazados: {postulacionesEstudiantes.filter(e => e.estado === 'rechazado').length}
                  </button>
                  <button onClick={() => setStatusFilter('aprobado')} className={`summary-filter-btn aprobado ${statusFilter === 'aprobado' ? 'active' : ''}`}>
                    Aprobados: {postulacionesEstudiantes.filter(e => e.estado === 'aprobado').length}
                  </button>
                  <button onClick={() => setStatusFilter('pausado')} className={`summary-filter-btn ${statusFilter === 'pausado' ? 'active' : ''}`}>
                    ⏸ Pausados: {postulacionesEstudiantes.filter(e => e.estado === 'pausado').length}
                  </button>
                  <button onClick={() => setStatusFilter('docs_vencidos')} className={`summary-filter-btn rechazado ${statusFilter === 'docs_vencidos' ? 'active' : ''}`}>
                    ⛔ Docs Vencidos: {postulacionesEstudiantes.filter(e => getRecordExpirySummary(e, true).status === 'expired').length}
                  </button>
                  <button onClick={() => setStatusFilter('sin_contrato')} className={`summary-filter-btn pendiente ${statusFilter === 'sin_contrato' ? 'active' : ''}`}>
                    📄 Sin Contrato: {postulacionesEstudiantes.filter(e => getContractSummary(e).status !== 'firmado').length}
                  </button>
                  <button onClick={() => exportarAprobados(postulacionesEstudiantes, 'Guias_Junior_Aprobados')} className="btn-excel-export" style={{ marginLeft: 'auto' }}>
                    <Download size={15} /> Exportar Aprobados (.xlsx)
                  </button>
                </div>

                {/* Buscador */}
                <div className="admin-search-wrapper">
                  <Search size={18} className="admin-search-icon" />
                  <input 
                    type="text" 
                    placeholder="Buscar estudiante por nombre, correo, ubicación o idiomas..." 
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="admin-search-input"
                  />
                </div>

                <div className="table-wrapper">
                <table className="pro-table">
                  <thead>
                    <tr>
                      <th>Estudiante</th>
                      <th>Estado</th>
                      <th>Docs / Vencim.</th>
                      <th>Contrato</th>
                      <th>Banco</th>
                      <th className="text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEstudiantes.sort((a,b) => {
                      const orden = { pendiente: 1, rechazado: 2, aprobado: 3 };
                      return (orden[a.estado] || 4) - (orden[b.estado] || 4);
                    }).map(est => {
                      const docSum = getRecordExpirySummary(est, true);
                      const conSum = getContractSummary(est);
                      const bankSum = getBankingSummary(est);
                      return (
                    <React.Fragment key={est.id}>
                      <tr className={expandedId === est.id ? 'row-expanded' : ''}>
                        <td><div className="main-text">{String(est.nombres || '')} {String(est.apellidos || '')}</div><div className="sub-text">{est.email} · Junior</div></td>
                        <td>
                          <span className={`status-badge ${est.estado}`}>{est.estado}</span>
                          {hasPendingProfileEdits(est) && (
                            <span style={{ display: 'inline-block', marginLeft: '6px', background: '#ede9fe', color: '#5b21b6', border: '1px solid #c4b5fd', padding: '2px 8px', borderRadius: '999px', fontSize: '0.7rem', fontWeight: 800 }}>
                              🔄 Edición pendiente
                            </span>
                          )}
                        </td>
                        <td><span className={`doc-badge ${docSum.badgeClass}`}>{docSum.label}</span></td>
                        <td><span className={`doc-badge ${conSum.badgeClass}`}>{conSum.label}</span></td>
                        <td><span className={`doc-badge ${bankSum.isComplete ? 'doc-badge-valid' : 'doc-badge-warning'}`}>{bankSum.isComplete ? 'Listo' : 'Incompleto'}</span></td>
                        <td>
                          <ActionButtons table="postulaciones_estudiantes" id={est.id} currentStatus={est.estado} record={est} />
                        </td>
                      </tr>
                      {expandedId === est.id && (
                        <tr className="detail-row">
                          <td colSpan="6">
                            <div className="detail-content">
                              {editingId === est.id ? (
                                renderTalentEditForm('postulaciones_estudiantes', est)
                              ) : (
                                <>
                                  {renderContractAdminCard(
                                    'postulaciones_estudiantes',
                                    est,
                                    `${est.nombres || ''} ${est.apellidos || ''}`.trim()
                                  )}
                                  <div className="dashboard-detail-grid">
                                    {/* LEFT COLUMN: ALL INTERNAL REGISTRATION DATA */}
                                    <div className="detail-column-left">
                                      <div className="card-dashboard">
                                        <div className="card-header-pro">
                                          <Users size={20} />
                                          <h4>Datos Completos de Registro</h4>
                                        </div>
                                        <div className="card-body-pro">
                                          <div className="info-grid-pro">
                                            <div className="field-pro"><span className="field-label">Nombres</span><span className="field-value">{est.nombres}</span></div>
                                            <div className="field-pro"><span className="field-label">Apellidos</span><span className="field-value">{est.apellidos}</span></div>
                                            <div className="field-pro"><span className="field-label">Email de Contacto</span><span className="field-value">{est.email}</span></div>
                                            <div className="field-pro"><span className="field-label">Teléfono</span><span className="field-value">{est.telefono}</span></div>
                                            <div className="field-pro"><span className="field-label">Nacionalidad</span><span className="field-value">{est.nacionalidad}</span></div>
                                            <div className="field-pro"><span className="field-label">Edad Registrada</span><span className="field-value">{est.edad} años</span></div>
                                            <div className="field-pro"><span className="field-label">Región de Residencia</span><span className="field-value">{est.ciudad_residencia}</span></div>
                                            <div className="field-pro"><span className="field-label">Habilitado SII</span><span className="field-value">{est.habilitado_sii?.toUpperCase()}</span></div>
                                            <div className="field-pro"><span className="field-label">Estado</span><span className="field-value">{est.estado?.toUpperCase()}</span></div>
                                          </div>
                                          
                                          <div className="field-pro" style={{marginTop:'30px', borderTop:'1px solid var(--border)', paddingTop:'20px'}}>
                                            <span className="field-label">Biografía Profesional</span>
                                            <p style={{fontSize:'1rem', color:'var(--text-main)', marginTop:'10px', lineHeight:'1.6'}}>{est.biografia || 'Sin biografía registrada'}</p>
                                          </div>
                                          <div className="field-pro" style={{marginTop:'20px'}}>
                                            <span className="field-label">Educación / Carrera</span>
                                            <p style={{fontSize:'0.9rem', color:'var(--text-main)', marginTop:'10px', lineHeight:'1.6'}}>{est.educacion || 'Sin datos registrados'}</p>
                                          </div>
                                          <div className="field-pro" style={{marginTop:'20px'}}>
                                            <span className="field-label">Experiencia en Terreno</span>
                                            <p style={{fontSize:'0.9rem', color:'var(--text-main)', marginTop:'10px', lineHeight:'1.6'}}>{est.experiencia_terreno || 'Sin datos registrados'}</p>
                                          </div>
                                        </div>
                                      </div>
                                    </div>

                                    {/* RIGHT COLUMN: DOCUMENTS & BANKING */}
                                    <div className="detail-column-right">
                                      {renderTalentDocumentsCard(est, 'postulaciones_estudiantes', true)}
                                      {renderTalentBankingCard(est)}
                                    </div>
                                  </div>

                                  {/* BOTTOM SECTION: FULL WIDTH CREDENTIAL PREVIEW */}
                                  <div className="detail-row-bottom">
                                    <div className="card-dashboard">
                                      <div className="card-header-pro">
                                        <Eye size={20} />
                                        <h4>Previsualización de Credencial (Versión Idéntica)</h4>
                                      </div>
                                      <div className="card-body-pro" style={{background:'#f8fafc'}}>
                                        <div className="preview-container-pro">
                                          <div className="credential-wrapper-admin">
                                            <GuideCredential guia={mapToCredential({ ...est, nivel: 'junior' })} isExample={true} />
                                          </div>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                </>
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
              </div>
              </div>
            )}

            {activeTab === 'comunidad' && (
              <Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center' }}>Cargando módulo administrativo...</div>}>
                <AdminRelatosSection
                  relatos={relatos}
                  comentarios={comentarios}
                  subTab={subTab}
                  setSubTab={setSubTab}
                  postulacionesGuias={postulacionesGuias}
                  postulacionesEstudiantes={postulacionesEstudiantes}
                  fetchData={fetchData}
                  uploadFile={uploadFile}
                  addToast={addToast}
                  openFinanzasSupportChat={openFinanzasSupportChat}
                  updateStatus={updateStatus}
                  handleDelete={handleDelete}
                />
              </Suspense>
            )}

            {activeTab === 'manuales' && (
              <div className="manuales-admin-container">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                  <h3>Manuales de Experiencia</h3>
                  <button 
                    className="btn-add-new" 
                    onClick={() => {
                      setEditingId('new');
                      setEditData({ titulo: '', destino: '', categoria: 'Servicio', descripcion: '' });
                    }}
                  >
                    <Plus size={18} /> Agregar Nuevo Manual
                  </button>
                </div>

                {editingId === 'new' && (
                  <div className="edit-form-grid admin-form-container">
                    <div className="form-group"><label>Título del Manual</label><input name="titulo" value={editData.titulo} onChange={handleEditChange} className="form-control" placeholder="Ej: Manual Trekking Torres del Paine" /></div>
                    <div className="form-group"><label>Destino / Zona</label><input name="destino" value={editData.destino} onChange={handleEditChange} className="form-control" placeholder="Ej: Magallanes" /></div>
                    <div className="form-group">
                      <label>Categoría</label>
                      <select name="categoria" value={editData.categoria} onChange={handleEditChange} className="form-control">
                        <option value="Servicio">Servicio General</option>
                        <option value="Trekking">Trekking / Aventura</option>
                        <option value="Cultural">Cultural / Histórico</option>
                        <option value="Gastronomía">Gastronomía</option>
                        <option value="Logística">Logística</option>
                      </select>
                    </div>
                    <div className="form-group"><label>Archivo PDF</label><input type="file" name="file_manual" onChange={handleEditChange} className="form-control" accept=".pdf" /></div>
                    <div className="full-width"><label>Descripción Corta</label><textarea name="descripcion" value={editData.descripcion} onChange={handleEditChange} className="form-control" style={{height:'80px'}}></textarea></div>
                    <div className="edit-actions">
                      <button onClick={() => handleUpdateRecord('manuales', 'new')} className="btn btn-save" disabled={loading}><Save size={16}/> {loading ? 'Subiendo...' : 'Crear Manual'}</button>
                      <button onClick={cancelEditing} className="btn btn-cancel"><CloseIcon size={16}/> Cancelar</button>
                    </div>
                  </div>
                )}

                <div className="table-wrapper">
                  <table className="pro-table">
                    <thead>
                      <tr><th>Manual / Categoría</th><th>Destino</th><th>Fecha</th><th className="text-right">Acciones</th></tr>
                    </thead>
                    <tbody>
                      {manuales.map(m => (
                        <React.Fragment key={m.id}>
                          <tr className={expandedId === m.id ? 'row-expanded' : ''}>
                            <td><div className="main-text">{m.titulo}</div><div className="sub-text">{m.categoria}</div></td>
                            <td>{m.destino}</td>
                            <td>{new Date(m.created_at).toLocaleDateString()}</td>
                            <td className="text-right">
                              <div className="admin-actions">
                                <button onClick={() => toggleExpand(m.id)} className="btn-action view"><Eye size={16}/></button>
                                <button onClick={() => startEditing(m)} className="btn-action edit"><Edit size={16}/></button>
                                <a href={m.url_archivo} target="_blank" rel="noreferrer" className="btn-action download"><Download size={16}/></a>
                                <button onClick={() => handleDelete('manuales', m.id)} className="btn-action delete"><Trash2 size={16}/></button>
                              </div>
                            </td>
                          </tr>
                          {expandedId === m.id && (
                            <tr className="detail-row">
                              <td colSpan="4">
                                <div className="detail-content">
                                  {editingId === m.id ? (
                                    <div className="edit-form-grid">
                                      <div className="form-group"><label>Título</label><input name="titulo" value={editData.titulo} onChange={handleEditChange} className="form-control" /></div>
                                      <div className="form-group"><label>Destino</label><input name="destino" value={editData.destino} onChange={handleEditChange} className="form-control" /></div>
                                      <div className="form-group"><label>Categoría</label><input name="categoria" value={editData.categoria} onChange={handleEditChange} className="form-control" /></div>
                                      <div className="form-group"><label>Actualizar PDF</label><input type="file" name="file_manual" onChange={handleEditChange} className="form-control" accept=".pdf" /></div>
                                      <div className="full-width"><label>Descripción</label><textarea name="descripcion" value={editData.descripcion} onChange={handleEditChange} className="form-control" style={{height:'80px'}}></textarea></div>
                                      <div className="edit-actions">
                                        <button onClick={() => handleUpdateRecord('manuales', m.id)} className="btn btn-save"><Save size={16}/> Guardar Cambios</button>
                                        <button onClick={cancelEditing} className="btn btn-cancel"><CloseIcon size={16}/> Cancelar</button>
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="detail-grid">
                                      <div className="full-width"><strong>Descripción:</strong> {m.descripcion || 'Sin descripción'}</div>
                                      <div className="full-width"><strong>URL Archivo:</strong> <a href={m.url_archivo} target="_blank" rel="noreferrer">{m.url_archivo}</a></div>
                                    </div>
                                  )}
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === 'empresas' && (() => {
              const enrichedEmpresas = empresas.map((emp) => {
                const comp = getEmpresaCompleteness(emp);
                const empCon = getContractSummary(emp, true);
                const ops = empresaUsuarios.filter((u) => u.empresa_id === emp.id);
                const activeOps = ops.filter((u) => u.activo !== false);
                const bookedDays = disponibilidad.filter((d) => d.bloqueado_por === emp.id);
                const companySolicitudes = solicitudesMarketplaceAdmin
                  .filter((s) => String(s.empresa_id) === String(emp.id))
                  .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
                return { emp, comp, empCon, ops, activeOps, bookedDays, companySolicitudes };
              });

              const countActivas = enrichedEmpresas.filter((x) => x.emp.estado === 'activo').length;
              const countPendientes = enrichedEmpresas.filter((x) => x.emp.estado === 'pendiente').length;
              const countInactivas = enrichedEmpresas.filter((x) => x.emp.estado === 'inactivo').length;
              const countFirmadas = enrichedEmpresas.filter((x) => x.empCon.status === 'firmado').length;
              const countIncompletas = enrichedEmpresas.filter((x) => !x.comp.isComplete).length;

              const filteredEmpresas = enrichedEmpresas.filter(({ emp, comp, empCon }) => {
                if (empresaFilter === 'activo' && emp.estado !== 'activo') return false;
                if (empresaFilter === 'pendiente' && emp.estado !== 'pendiente') return false;
                if (empresaFilter === 'inactivo' && emp.estado !== 'inactivo') return false;
                if (empresaFilter === 'sin_pdf' && empCon.status !== 'sin_pdf') return false;
                if (empresaFilter === 'pendiente_firma' && empCon.status !== 'pendiente_firma') return false;
                if (empresaFilter === 'firmado' && empCon.status !== 'firmado') return false;
                if (empresaFilter === 'incompletas' && comp.isComplete) return false;

                if (!empresaSearch.trim()) return true;
                const q = empresaSearch.trim().toLowerCase();
                const hay = [
                  emp.nombre_empresa,
                  comp.merged.razon_social,
                  comp.merged.rut_empresa,
                  comp.merged.contacto_nombre,
                  emp.email,
                  comp.merged.email_facturacion,
                  comp.merged.ciudad,
                  emp.region,
                ]
                  .filter(Boolean)
                  .join(' ')
                  .toLowerCase();
                return hay.includes(q);
              });

              return (
              <div className="empresas-admin-container">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
                  <div>
                    <h3 style={{ margin: 0 }}>Gestión Integral de Clientes B2B (Empresas de Turismo)</h3>
                    <p style={{ margin: '0.25rem 0 0', fontSize: '0.88rem', color: '#64748b' }}>
                      Aprueba o pausa cuentas, edita ficha tributaria SII, administra operadores con PIN, contratos PDF, reservas y soporte directo.
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                    <button
                      type="button"
                      className="btn-add-new"
                      style={{ background: '#0369a1' }}
                      onClick={() => setAdminCompanySolicitudModal({ empresa: null })}
                      disabled={empresas.length === 0}
                      title="Crear solicitud de servicio y asignar guía manualmente a una empresa registrada"
                    >
                      <Calendar size={18} /> Agendar / Crear Solicitud
                    </button>
                    <button
                      type="button"
                      className="btn-add-new"
                      onClick={() => {
                        const tempKey = 'GC-' + Math.random().toString(36).substring(2, 8).toUpperCase();
                        const initObj = {
                          nombre_empresa: '',
                          email: '',
                          password: tempKey,
                          contacto_nombre: '',
                          telefono: '',
                          estado: 'activo',
                          rut_empresa: '',
                          razon_social: '',
                          giro_comercial: '',
                          direccion_tributaria: '',
                          email_facturacion: '',
                          tipo_operador: '',
                          region: '',
                          ciudad: '',
                          sitio_web: '',
                          descripcion: '',
                          habilitar_acuerdo_semanal: true,
                        };
                        setExpandedId(null);
                        setEditingId('new');
                        setEditData(initObj);
                        setEditInitialSnapshot(serializeEditState(initObj));
                      }}
                    >
                      <Plus size={18} /> Registrar Nueva Empresa
                    </button>
                  </div>
                </div>

                {/* RESUMEN KPI B2B */}
                <div className="admin-stats-summary" style={{ marginBottom: '1.25rem' }}>
                  <div className="stat-card-mini">
                    <span className="stat-val">{empresas.length}</span>
                    <span className="stat-label">Empresas B2B</span>
                  </div>
                  <div className="stat-card-mini">
                    <span className="stat-val" style={{ color: '#16a34a' }}>{countActivas}</span>
                    <span className="stat-label">Activas</span>
                  </div>
                  <div className="stat-card-mini">
                    <span className="stat-val" style={{ color: '#d97706' }}>{countPendientes}</span>
                    <span className="stat-label">Pendientes Aprobación</span>
                  </div>
                  <div className="stat-card-mini">
                    <span className="stat-val" style={{ color: '#64748b' }}>{countInactivas}</span>
                    <span className="stat-label">Pausadas / Inactivas</span>
                  </div>
                  <div className="stat-card-mini">
                    <span className="stat-val" style={{ color: '#0E5B4C' }}>{countFirmadas}</span>
                    <span className="stat-label">Contratos Firmados</span>
                  </div>
                </div>

                {/* BUSCADOR Y FILTROS RÁPIDOS B2B */}
                <div className="admin-controls-bar" style={{ marginBottom: '1rem', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <div className="admin-search-box" style={{ flex: '1 1 280px', maxWidth: '420px' }}>
                    <Search size={18} />
                    <input
                      type="text"
                      placeholder="Buscar por nombre, RUT, contacto, correo o ciudad..."
                      value={empresaSearch}
                      onChange={(e) => setEmpresaSearch(e.target.value)}
                    />
                  </div>
                  <div className="status-summary-bar" style={{ margin: 0, flexWrap: 'wrap' }}>
                    {[
                      { id: 'todos', label: `Todas (${empresas.length})` },
                      { id: 'activo', label: `🟢 Activas (${countActivas})` },
                      { id: 'pendiente', label: `⏳ Pendientes (${countPendientes})` },
                      { id: 'inactivo', label: `⏸ Pausadas (${countInactivas})` },
                      { id: 'incompletas', label: `⚠️ SII Incompletas (${countIncompletas})` },
                      { id: 'sin_pdf', label: 'Sin Contrato PDF' },
                      { id: 'pendiente_firma', label: 'Pendiente Firma' },
                      { id: 'firmado', label: `✅ Firmadas (${countFirmadas})` },
                    ].map((fOpt) => (
                      <button
                        key={fOpt.id}
                        type="button"
                        onClick={() => setEmpresaFilter(fOpt.id)}
                        className={`summary-filter-btn ${empresaFilter === fOpt.id ? 'active' : ''}`}
                      >
                        {fOpt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {editingId === 'new' && renderEmpresaEditForm({}, true)}

                <div className="table-wrapper">
                  <table className="pro-table">
                    <thead>
                      <tr>
                        <th>Empresa / RUT</th>
                        <th>Contacto</th>
                        <th>Operadores PIN</th>
                        <th>Ficha SII</th>
                        <th>Contrato B2B</th>
                        <th>Estado</th>
                        <th className="text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredEmpresas.length === 0 ? (
                        <tr>
                          <td colSpan="7" style={{ textAlign: 'center', padding: '2.5rem 1rem', color: '#64748b' }}>
                            No hay empresas que coincidan con los filtros seleccionados.
                          </td>
                        </tr>
                      ) : (
                        filteredEmpresas.map(({ emp, comp, empCon, ops, activeOps, bookedDays, companySolicitudes }) => {
                          const isEditingThis = editingId === emp.id;
                          const isExpandedThis = expandedId === emp.id;
                          const opForm = operatorFormByEmpresa[emp.id] || { open: false };

                          return (
                        <React.Fragment key={emp.id}>
                          <tr className={isExpandedThis ? 'row-expanded' : ''}>
                            <td>
                              <div className="main-text">{emp.nombre_empresa}</div>
                              <div className="sub-text">
                                {emp.email}
                                {comp.merged.rut_empresa ? ` · RUT: ${comp.merged.rut_empresa}` : ''}
                              </div>
                            </td>
                            <td>
                              <div className="main-text">{comp.merged.contacto_nombre || 'S/N'}</div>
                              <div className="sub-text">{comp.merged.telefono || 'Sin teléfono'}</div>
                            </td>
                            <td>
                              <span className="doc-badge doc-badge-neutral">
                                {activeOps.length} activos {ops.length > activeOps.length ? `(${ops.length} total)` : ''}
                              </span>
                            </td>
                            <td>
                              <span className={`doc-badge ${comp.isComplete ? 'doc-badge-valid' : comp.percent >= 50 ? 'doc-badge-warning' : 'doc-badge-neutral'}`}>
                                {comp.percent}% completo
                              </span>
                            </td>
                            <td>
                              <span className={`doc-badge ${empCon.badgeClass}`}>{empCon.label}</span>
                            </td>
                            <td>
                              <span className={`status-badge ${emp.estado === 'activo' ? 'aprobado' : emp.estado === 'pendiente' ? 'pendiente' : 'rechazado'}`}>
                                {emp.estado === 'pendiente' ? 'Pendiente Aprobación' : emp.estado === 'inactivo' ? 'Pausado / Inactivo' : 'Activo'}
                              </span>
                            </td>
                            <td className="text-right">
                              <div className="admin-actions">
                                {isEditingThis ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleUpdateRecord('empresas', emp.id)}
                                      disabled={loading}
                                      className="btn-action"
                                      title={hasUnsavedEditChanges ? 'Tienes cambios sin guardar — Clic para guardar' : 'Guardar cambios de la empresa'}
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '5px',
                                        background: hasUnsavedEditChanges ? '#d97706' : '#0E5B4C',
                                        border: `1px solid ${hasUnsavedEditChanges ? '#b45309' : '#0A3B31'}`,
                                        color: '#ffffff',
                                        cursor: 'pointer',
                                        padding: '0 10px',
                                        width: 'auto',
                                        minWidth: 'auto',
                                        height: '34px',
                                        borderRadius: '8px',
                                        fontSize: '0.76rem',
                                        fontWeight: 800,
                                        flexShrink: 0,
                                        whiteSpace: 'nowrap',
                                      }}
                                    >
                                      <Save size={14} /> {loading ? 'Guardando...' : hasUnsavedEditChanges ? 'Guardar *' : 'Guardar'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={cancelEditing}
                                      className="btn-action"
                                      title="Salir de edición"
                                      style={{
                                        background: '#f1f5f9',
                                        border: '1px solid #cbd5e1',
                                        color: '#475569',
                                        width: '34px',
                                        minWidth: '34px',
                                        height: '34px',
                                        padding: 0,
                                        flexShrink: 0,
                                      }}
                                    >
                                      <CloseIcon size={15} />
                                    </button>
                                  </>
                                ) : (
                                  <button onClick={() => startEditing(emp)} className="btn-action edit" title="Editar Perfil Completo y Facturación SII">
                                    <Edit size={16}/>
                                  </button>
                                )}

                                <button onClick={() => toggleExpand(emp.id)} className="btn-action view" title="Ver Ficha / Operadores / Reservas">
                                  <Eye size={16}/>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setAdminCompanySolicitudModal({ empresa: emp })}
                                  className="btn-action"
                                  title="Agendar Servicio / Crear Solicitud y Asignar Guía Manualmente"
                                  style={{ background: '#e0f2fe', color: '#0369a1', border: '1px solid #7dd3fc' }}
                                >
                                  <Calendar size={15} />
                                </button>

                                {emp.estado !== 'activo' ? (
                                  <button
                                    onClick={() => (emp.estado === 'pendiente' ? handleApproveEmpresa(emp) : handleTogglePauseEmpresa(emp))}
                                    className="btn-action approve"
                                    title={emp.estado === 'pendiente' ? 'Aprobar y Activar Empresa' : 'Reactivar Empresa Pausada'}
                                    style={{ background: '#dcfce7', color: '#166534', border: '1px solid #86efac' }}
                                  >
                                    <Check size={16} />
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => handleTogglePauseEmpresa(emp)}
                                    className="btn-action"
                                    title="Pausar Cuenta B2B (Inactivar temporalmente)"
                                    style={{ background: '#fff7ed', color: '#c2410c', border: '1px solid #fed7aa' }}
                                  >
                                    <Pause size={16} />
                                  </button>
                                )}

                                <button
                                  onClick={() => handleRequestEmpresaCorrectionAdmin(emp)}
                                  className="btn-action"
                                  title="Enviar Recomendaciones o Recordatorio de Faltantes"
                                  style={{ background: '#fffbeb', color: '#b45309', border: '1px solid #fde68a' }}
                                >
                                  <Bell size={15} />
                                </button>

                                <button
                                  onClick={() => handleOpenEmpresaSupportChat(emp)}
                                  className="btn-action"
                                  title="Abrir Chat Directo de Soporte con esta Empresa"
                                  style={{ background: '#ecfdf5', color: '#0E5B4C', border: '1px solid #6ee7b7' }}
                                >
                                  <MessageCircle size={15} />
                                </button>

                                <button
                                  onClick={() => handleGenerateTempPassword('empresas', emp)}
                                  className="btn-action"
                                  title="Generar Contraseña Temporal (Obliga a cambiarla al entrar)"
                                  style={{ background: '#fef3c7', color: '#92400e', border: '1px solid #fde68a' }}
                                >
                                  <Key size={15} />
                                </button>

                                <button onClick={() => handleDelete('empresas', emp.id)} className="btn-action delete" title="Eliminar Empresa">
                                  <Trash2 size={16}/>
                                </button>
                              </div>
                            </td>
                          </tr>
                          {isExpandedThis && (
                            <tr className="detail-row">
                              <td colSpan="7">
                                <div className="detail-content">
                                  {isEditingThis ? (
                                    renderEmpresaEditForm(emp, false)
                                  ) : (
                                    <div className="admin-empresa-detail-stack">
                                      {/* BARRA DE ACCIONES RÁPIDAS DE ASISTENCIA B2B */}
                                      <div
                                        style={{
                                          display: 'flex',
                                          justifyContent: 'space-between',
                                          alignItems: 'center',
                                          flexWrap: 'wrap',
                                          gap: '10px',
                                          padding: '12px 16px',
                                          background: '#ffffff',
                                          borderRadius: '12px',
                                          border: '1px solid var(--border)',
                                        }}
                                      >
                                        <div>
                                          <strong style={{ color: '#0A3B31', fontSize: '0.92rem' }}>
                                            Herramientas de Asistencia para {emp.nombre_empresa}
                                          </strong>
                                          <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                                            Completitud actual: <strong>{comp.percent}%</strong> · {ops.length} operador(es) · {companySolicitudes.length} solicitud(es) · {bookedDays.length} reserva(s) en calendario
                                          </div>
                                        </div>
                                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                          <button
                                            type="button"
                                            onClick={() => setAdminCompanySolicitudModal({ empresa: emp })}
                                            className="btn btn-save"
                                            style={{ padding: '7px 14px', fontSize: '0.8rem', background: '#0369a1' }}
                                          >
                                            <Calendar size={14} /> Agendar / Crear Solicitud
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => startEditing(emp)}
                                            className="btn btn-save"
                                            style={{ padding: '7px 14px', fontSize: '0.8rem' }}
                                          >
                                            <Edit size={14} /> Editar Perfil y Facturación SII
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleOpenEmpresaSupportChat(emp)}
                                            className="admin-quick-pill"
                                          >
                                            <MessageCircle size={14} /> Chat Soporte B2B
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleRequestEmpresaCorrectionAdmin(emp)}
                                            className="admin-quick-pill"
                                          >
                                            <Bell size={14} /> Recordar Faltantes
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleGenerateTempPassword('empresas', emp)}
                                            className="admin-quick-pill"
                                          >
                                            <Key size={14} /> Generar Clave Temporal
                                          </button>
                                        </div>
                                      </div>

                                      {renderContractAdminCard('empresas', emp, emp.nombre_empresa)}

                                      <div className="dashboard-detail-grid">
                                        <div className="card-dashboard">
                                          <div className="card-header-pro" style={{ justifyContent: 'space-between' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                              <Building2 size={20} />
                                              <h4>Datos Tributarios y Comerciales B2B</h4>
                                            </div>
                                            <button
                                              type="button"
                                              onClick={() => startEditing(emp)}
                                              className="admin-quick-pill"
                                              style={{ fontSize: '0.74rem' }}
                                            >
                                              <Edit size={13} /> Modificar Datos
                                            </button>
                                          </div>
                                          <div className="card-body-pro">
                                            <div className="info-grid-pro">
                                              <div className="field-pro"><span className="field-label">RUT Empresa</span><span className="field-value">{comp.merged.rut_empresa || 'No registrado'}</span></div>
                                              <div className="field-pro"><span className="field-label">Razón Social</span><span className="field-value">{comp.merged.razon_social || emp.nombre_empresa || 'No registrada'}</span></div>
                                              <div className="field-pro"><span className="field-label">Giro Comercial</span><span className="field-value">{comp.merged.giro_comercial || 'No registrado'}</span></div>
                                              <div className="field-pro"><span className="field-label">Dirección Tributaria</span><span className="field-value">{comp.merged.direccion_tributaria || 'No registrada'}</span></div>
                                              <div className="field-pro"><span className="field-label">Email Facturación DTE</span><span className="field-value">{comp.merged.email_facturacion || emp.email || 'No registrado'}</span></div>
                                              <div className="field-pro"><span className="field-label">Tipo Operador</span><span className="field-value">{emp.tipo_operador || 'Agencia / Operador'}</span></div>
                                              <div className="field-pro"><span className="field-label">Ubicación</span><span className="field-value">{[comp.merged.ciudad, emp.region].filter(Boolean).join(', ') || 'No registrada'}</span></div>
                                              <div className="field-pro"><span className="field-label">Sitio Web</span><span className="field-value">{emp.sitio_web || 'No registrado'}</span></div>
                                            </div>
                                          </div>
                                        </div>

                                        {/* OPERADORES INTERNOS CON PIN (CRUD DESDE ADMIN) */}
                                        <div className="card-dashboard">
                                          <div className="card-header-pro" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                              <Key size={20} />
                                              <h4>Operadores Internos con PIN ({ops.length})</h4>
                                            </div>
                                            <button
                                              type="button"
                                              onClick={() => openEmpresaOperatorForm(emp.id, null)}
                                              className="admin-quick-pill"
                                              style={{ fontSize: '0.75rem', fontWeight: 700 }}
                                            >
                                              <Plus size={13} /> Agregar Operador PIN
                                            </button>
                                          </div>
                                          <div className="card-body-pro">
                                            {opForm.open && (
                                              <div
                                                style={{
                                                  padding: '12px',
                                                  borderRadius: '10px',
                                                  border: '1.5px solid #9FC05A',
                                                  background: '#f8fafc',
                                                  marginBottom: '12px',
                                                  display: 'flex',
                                                  flexDirection: 'column',
                                                  gap: '8px',
                                                }}
                                              >
                                                <strong style={{ fontSize: '0.84rem', color: '#0A3B31' }}>
                                                  {opForm.editingOpId ? '✏️ Editar Operador Interno' : '➕ Nuevo Operador con PIN'}
                                                </strong>
                                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '8px' }}>
                                                  <input
                                                    type="text"
                                                    placeholder="Nombre completo *"
                                                    value={opForm.nombre_completo || ''}
                                                    onChange={(e) =>
                                                      setOperatorFormByEmpresa((prev) => ({
                                                        ...prev,
                                                        [emp.id]: { ...prev[emp.id], nombre_completo: e.target.value },
                                                      }))
                                                    }
                                                    className="form-control"
                                                    style={{ fontSize: '0.82rem' }}
                                                  />
                                                  <input
                                                    type="text"
                                                    placeholder="Cargo (Ej: Operaciones)"
                                                    value={opForm.cargo || ''}
                                                    onChange={(e) =>
                                                      setOperatorFormByEmpresa((prev) => ({
                                                        ...prev,
                                                        [emp.id]: { ...prev[emp.id], cargo: e.target.value },
                                                      }))
                                                    }
                                                    className="form-control"
                                                    style={{ fontSize: '0.82rem' }}
                                                  />
                                                  <input
                                                    type="email"
                                                    placeholder="Email corporativo (opcional)"
                                                    value={opForm.email_contacto || ''}
                                                    onChange={(e) =>
                                                      setOperatorFormByEmpresa((prev) => ({
                                                        ...prev,
                                                        [emp.id]: { ...prev[emp.id], email_contacto: e.target.value },
                                                      }))
                                                    }
                                                    className="form-control"
                                                    style={{ fontSize: '0.82rem' }}
                                                  />
                                                  <div style={{ display: 'flex', gap: '4px' }}>
                                                    <input
                                                      type="text"
                                                      maxLength={4}
                                                      placeholder="PIN 4 dígitos"
                                                      value={opForm.pin_acceso || ''}
                                                      onChange={(e) =>
                                                        setOperatorFormByEmpresa((prev) => ({
                                                          ...prev,
                                                          [emp.id]: {
                                                            ...prev[emp.id],
                                                            pin_acceso: e.target.value.replace(/\D/g, '').slice(0, 4),
                                                          },
                                                        }))
                                                      }
                                                      className="form-control"
                                                      style={{ fontSize: '0.82rem' }}
                                                    />
                                                    <button
                                                      type="button"
                                                      title="Generar PIN aleatorio"
                                                      onClick={() =>
                                                        setOperatorFormByEmpresa((prev) => ({
                                                          ...prev,
                                                          [emp.id]: {
                                                            ...prev[emp.id],
                                                            pin_acceso: String(Math.floor(1000 + Math.random() * 9000)),
                                                          },
                                                        }))
                                                      }
                                                      style={{
                                                        padding: '0 8px',
                                                        borderRadius: '6px',
                                                        border: '1px solid #cbd5e1',
                                                        background: '#fff',
                                                        cursor: 'pointer',
                                                        fontSize: '0.78rem',
                                                      }}
                                                    >
                                                      🎲
                                                    </button>
                                                  </div>
                                                </div>
                                                <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                                                  <button
                                                    type="button"
                                                    onClick={() => closeEmpresaOperatorForm(emp.id)}
                                                    className="btn btn-cancel"
                                                    style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                                                  >
                                                    Cancelar
                                                  </button>
                                                  <button
                                                    type="button"
                                                    disabled={loading}
                                                    onClick={() => handleSaveEmpresaOperator(emp.id)}
                                                    className="btn btn-save"
                                                    style={{ padding: '6px 14px', fontSize: '0.8rem' }}
                                                  >
                                                    <Save size={14} /> Guardar Operador
                                                  </button>
                                                </div>
                                              </div>
                                            )}

                                            {ops.length === 0 ? (
                                              <p className="admin-muted-xs" style={{ margin: 0, fontSize: '0.88rem' }}>
                                                Esta empresa aún no tiene operadores internos con PIN configurados. Puedes crear uno ahora con el botón &ldquo;Agregar Operador PIN&rdquo;.
                                              </p>
                                            ) : (
                                              <div className="admin-operators-list">
                                                {ops.map((op) => (
                                                  <div key={op.id} className="admin-operator-row">
                                                    <div>
                                                      <div className="admin-operator-name">
                                                        {op.nombre_completo}
                                                        <span className={`doc-badge ${op.activo !== false ? 'doc-badge-valid' : 'doc-badge-expired'}`}>
                                                          {op.activo !== false ? 'Activo' : 'Inactivo'}
                                                        </span>
                                                      </div>
                                                      <div className="admin-operator-meta">
                                                        {op.cargo || 'Operaciones'} {op.email_contacto ? `· ${op.email_contacto}` : ''}
                                                      </div>
                                                    </div>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                                      <span className="admin-pin-pill">
                                                        PIN: {op.pin_acceso || '----'}
                                                      </span>
                                                      <button
                                                        type="button"
                                                        onClick={() => openEmpresaOperatorForm(emp.id, op)}
                                                        className="btn-action edit"
                                                        title="Editar Operador o Cambiar PIN"
                                                      >
                                                        <Edit size={14} />
                                                      </button>
                                                      <button
                                                        type="button"
                                                        onClick={() => handleToggleEmpresaOperatorActive(op)}
                                                        className="btn-action"
                                                        title={op.activo !== false ? 'Desactivar Operador' : 'Reactivar Operador'}
                                                        style={{
                                                          background: op.activo !== false ? '#fff7ed' : '#dcfce7',
                                                          color: op.activo !== false ? '#c2410c' : '#166534',
                                                        }}
                                                      >
                                                        {op.activo !== false ? <Pause size={14} /> : <Check size={14} />}
                                                      </button>
                                                      <button
                                                        type="button"
                                                        onClick={() => handleDeleteEmpresaOperator(op)}
                                                        className="btn-action delete"
                                                        title="Eliminar Operador"
                                                      >
                                                        <Trash2 size={14} />
                                                      </button>
                                                    </div>
                                                  </div>
                                                ))}
                                              </div>
                                            )}
                                          </div>
                                        </div>
                                      </div>

                                      <div className="card-dashboard">
                                        <div className="card-header-pro" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                            <Briefcase size={20} />
                                            <h4>Solicitudes y Agendamientos de esta Empresa ({companySolicitudes.length})</h4>
                                          </div>
                                          <button
                                            type="button"
                                            onClick={() => setAdminCompanySolicitudModal({ empresa: emp })}
                                            className="admin-quick-pill"
                                            style={{ fontSize: '0.76rem', fontWeight: 700, background: '#e0f2fe', color: '#0369a1', borderColor: '#7dd3fc' }}
                                          >
                                            <Plus size={13} /> Crear Solicitud / Asignar Guía
                                          </button>
                                        </div>
                                        <div className="card-body-pro">
                                          {companySolicitudes.length === 0 ? (
                                            <p style={{ color: 'var(--text-muted)', margin: 0, fontSize: '0.9rem' }}>
                                              Esta empresa aún no tiene solicitudes registradas. Usa el botón &ldquo;Crear Solicitud / Asignar Guía&rdquo; para agendar un servicio manualmente desde Administración.
                                            </p>
                                          ) : (
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                              {companySolicitudes.map((sol) => {
                                                const estVis = getEstadoVisible(sol);
                                                const isCanceledOrDone = ['cancelada', 'expirada', 'ejecutada'].includes(estVis);
                                                const badgeCls =
                                                  estVis === 'confirmada' || estVis === 'ejecutada'
                                                    ? 'aprobado'
                                                    : estVis === 'cancelada' || estVis === 'rechazada' || estVis === 'expirada'
                                                      ? 'rechazado'
                                                      : 'pendiente';
                                                return (
                                                  <div
                                                    key={sol.id}
                                                    style={{
                                                      display: 'flex',
                                                      justifyContent: 'space-between',
                                                      alignItems: 'center',
                                                      gap: '12px',
                                                      flexWrap: 'wrap',
                                                      background: 'var(--admin-bg)',
                                                      padding: '12px 15px',
                                                      borderRadius: '10px',
                                                      border: '1px solid var(--border)',
                                                    }}
                                                  >
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                                                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                                        <strong style={{ fontSize: '0.9rem', color: 'var(--text-main)' }}>
                                                          {sol.servicio_titulo || sol.tipo_servicio}
                                                        </strong>
                                                        <span className="doc-badge doc-badge-neutral" style={{ fontSize: '0.72rem' }}>
                                                          {sol.id}
                                                        </span>
                                                        {sol.origen_admin && (
                                                          <span className="doc-badge doc-badge-valid" style={{ fontSize: '0.7rem' }}>
                                                            Creada por Admin
                                                          </span>
                                                        )}
                                                      </div>
                                                      <div className="sub-text" style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                                                        <span>
                                                          📅 {sol.fechas?.[0] ? formatFechaLarga(sol.fechas[0]) : 'Sin fecha'}
                                                          {sol.fechas?.length > 1 ? ` (${sol.fechas.length} días)` : ''}
                                                        </span>
                                                        <span>· 👥 {sol.pax || 1} pax · 🌐 {sol.idioma || 'Español'}</span>
                                                        <span>· 💰 {formatCLP(sol.precio?.total || 0)}</span>
                                                      </div>
                                                      <div style={{ fontSize: '0.82rem', color: 'var(--text-main)' }}>
                                                        <strong>Guía:</strong>{' '}
                                                        {sol.guia_id ? (
                                                          <span>
                                                            {sol.guia_nombre_publico || 'Guía asignado'}{' '}
                                                            {sol.guia_codigo ? `(${sol.guia_codigo})` : ''}
                                                          </span>
                                                        ) : (
                                                          <span style={{ color: '#d97706', fontWeight: 600 }}>Sin guía asignado</span>
                                                        )}
                                                      </div>
                                                    </div>

                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                                      <span className={`status-badge ${badgeCls}`} style={{ fontSize: '0.74rem' }}>
                                                        {ESTADO_LABEL[estVis] || estVis}
                                                      </span>
                                                      {!isCanceledOrDone && (
                                                        <>
                                                          <button
                                                            type="button"
                                                            onClick={() =>
                                                              setAssignGuideModal({
                                                                solId: sol.id,
                                                                guiaId: sol.guia_id || '',
                                                              })
                                                            }
                                                            className="admin-quick-pill"
                                                            style={{
                                                              fontSize: '0.76rem',
                                                              fontWeight: 700,
                                                              background: '#ecfdf5',
                                                              color: '#0E5B4C',
                                                              borderColor: '#6ee7b7',
                                                            }}
                                                          >
                                                            {sol.guia_id ? '🔄 Reasignar Guía' : '✅ Asignar Guía'}
                                                          </button>
                                                          <button
                                                            type="button"
                                                            disabled={loading}
                                                            onClick={async () => {
                                                              if (!window.confirm(`¿Cancelar la solicitud ${sol.id}?`)) return;
                                                              await adminCancelSolicitud(sol.id, 'Cancelada desde ficha de Empresa en Admin');
                                                              refreshM6Admin();
                                                              addToast(`Solicitud ${sol.id} cancelada.`, 'info');
                                                            }}
                                                            className="admin-quick-pill"
                                                            style={{ fontSize: '0.75rem', color: '#b91c1c' }}
                                                          >
                                                            Cancelar
                                                          </button>
                                                        </>
                                                      )}
                                                    </div>
                                                  </div>
                                                );
                                              })}
                                            </div>
                                          )}
                                        </div>
                                      </div>

                                      <div className="card-dashboard">
                                        <div className="card-header-pro">
                                          <Calendar size={20} />
                                          <h4>Días Bloqueados / Reservados por esta empresa ({bookedDays.length})</h4>
                                        </div>
                                        <div className="card-body-pro">
                                          {bookedDays.length === 0 ? (
                                            <p style={{ color: 'var(--text-muted)', margin: 0, fontSize: '0.9rem' }}>
                                              Esta empresa no tiene guías reservados actualmente en el calendario.
                                            </p>
                                          ) : (
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                              {bookedDays.map((item) => {
                                                let nombreGuia = 'Guía Desconocido';
                                                let cod = 'S/N';
                                                if (item.tipo_guia === 'guia') {
                                                  const g = postulacionesGuias.find((x) => x.id === item.guia_id);
                                                  if (g) {
                                                    nombreGuia = `${g.nombres || ''} ${g.apellidos || ''}`.trim();
                                                    cod = `PRO:${String(g.id).substring(0, 5).toUpperCase()}`;
                                                  }
                                                } else {
                                                  const e = postulacionesEstudiantes.find((x) => x.id === item.guia_id);
                                                  if (e) {
                                                    nombreGuia = `${e.nombres || ''} ${e.apellidos || ''}`.trim();
                                                    cod = `EST:${String(e.id).substring(0, 5).toUpperCase()}`;
                                                  }
                                                }

                                                return (
                                                  <div
                                                    key={item.id}
                                                    style={{
                                                      display: 'flex',
                                                      justifyContent: 'space-between',
                                                      alignItems: 'center',
                                                      gap: '10px',
                                                      flexWrap: 'wrap',
                                                      background: 'var(--admin-bg)',
                                                      padding: '10px 15px',
                                                      borderRadius: '8px',
                                                      border: '1px solid var(--border)',
                                                    }}
                                                  >
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                      <Calendar size={16} color="#ef4444" />
                                                      <span style={{ fontWeight: '600', fontSize: '0.9rem', color: 'var(--text-main)' }}>
                                                        {new Date(item.fecha + 'T12:00:00Z').toLocaleDateString('es-CL')}
                                                      </span>
                                                      {item.nombre_servicio && (
                                                        <span className="sub-text">· {item.nombre_servicio}</span>
                                                      )}
                                                    </div>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                                                      <span style={{ fontWeight: '500', fontSize: '0.9rem', color: 'var(--text-main)' }}>
                                                        {nombreGuia} ({cod})
                                                      </span>
                                                      <span className="status-badge rechazado" style={{ fontSize: '0.75rem' }}>
                                                        Reservado
                                                      </span>
                                                      <button
                                                        type="button"
                                                        disabled={loading}
                                                        onClick={() => handleReleaseCompanyBookedDay(item, emp)}
                                                        className="admin-quick-pill"
                                                        style={{ fontSize: '0.76rem' }}
                                                        title="Liberar fecha y devolver disponibilidad al guía"
                                                      >
                                                        🔓 Liberar Fecha
                                                      </button>
                                                    </div>
                                                  </div>
                                                );
                                              })}
                                            </div>
                                          )}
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
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
              );
            })()}

            {/* =========================================================
                SECCIÓN: BOLSA DE SERVICIOS DE EMPRESAS / TURNOS ABIERTOS
               ========================================================= */}
            {activeTab === 'turnos-b2b' && (
              <div className="empresas-admin-container">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
                  <div>
                    <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px', color: '#0A3B31' }}>
                      <Building2 size={24} color="#0E5B4C" /> Solicitudes de Guía B2B &amp; Alertas S.O.S (&lt;12h)
                    </h3>
                    <p style={{ margin: '0.25rem 0 0', fontSize: '0.88rem', color: '#64748b' }}>
                      Supervisa requerimientos normales y alertas urgentes S.O.S publicadas por agencias B2B y asigna profesionales.
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <select
                      value={openShiftFilterStatus}
                      onChange={(e) => setOpenShiftFilterStatus(e.target.value)}
                      style={{
                        padding: '8px 12px',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.88rem',
                        background: '#fff',
                        fontWeight: 600,
                      }}
                    >
                      <option value="todos">Todos los estados ({openShiftsAdmin.length})</option>
                      <option value="abierto">🟢 Abiertos ({openShiftsAdmin.filter(s => s.estado === 'abierto').length})</option>
                      <option value="asignado">✅ Asignados ({openShiftsAdmin.filter(s => s.estado === 'asignado').length})</option>
                      <option value="cancelado">❌ Cancelados ({openShiftsAdmin.filter(s => s.estado === 'cancelado').length})</option>
                    </select>

                    <button
                      className="btn btn-secondary"
                      onClick={async () => {
                        const updated = await fetchOpenShifts({});
                        setOpenShiftsAdmin(updated || []);
                        addToast('Bolsa de turnos B2B actualizada.', 'info');
                      }}
                      style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                    >
                      <RefreshCw size={15} /> Actualizar
                    </button>
                  </div>
                </div>

                <div className="admin-subtabs-bar">
                  <button
                    type="button"
                    className={`admin-subtab-btn ${turnosSubTab === 'normales' ? 'active' : ''}`}
                    onClick={() => setTurnosSubTab('normales')}
                  >
                    📋 Solicitudes Normales ({openShiftsAdmin.filter(s => !s.es_sos).length})
                  </button>
                  <button
                    type="button"
                    className={`admin-subtab-btn sos ${turnosSubTab === 'sos' ? 'active' : ''}`}
                    onClick={() => setTurnosSubTab('sos')}
                  >
                    🚨 Alertas S.O.S (&lt;12h) ({openShiftsAdmin.filter(s => s.es_sos).length})
                  </button>
                </div>

                {/* TABLA O TARJETAS DE SERVICIOS B2B */}
                {(() => {
                  const filtered = openShiftsAdmin.filter((s) => {
                    if (turnosSubTab === 'sos' && !s.es_sos) return false;
                    if (turnosSubTab === 'normales' && s.es_sos) return false;
                    if (openShiftFilterStatus !== 'todos' && s.estado !== openShiftFilterStatus) return false;
                    return true;
                  });

                  if (filtered.length === 0) {
                    return (
                      <div className="admin-empty-state" style={{ padding: '3rem 1rem', textAlign: 'center', background: '#f8fafc', borderRadius: '12px' }}>
                        <p style={{ color: '#64748b', fontSize: '0.95rem' }}>No hay requerimientos en esta categoría.</p>
                      </div>
                    );
                  }

                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                      {filtered.map((shift) => (
                        <div
                          key={shift.id}
                          style={{
                            background: '#ffffff',
                            border: shift.es_sos ? '2px solid #f87171' : '1px solid #e2e8f0',
                            borderRadius: '12px',
                            padding: '1.25rem',
                            boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                              <span
                                style={{
                                  background: shift.es_sos ? '#fee2e2' : '#e0f2fe',
                                  color: shift.es_sos ? '#b91c1c' : '#0369a1',
                                  padding: '3px 10px',
                                  borderRadius: '999px',
                                  fontSize: '0.75rem',
                                  fontWeight: 800,
                                }}
                              >
                                {shift.es_sos ? '🚨 URGENTE GUÍA SOS' : '📋 REQUERIMIENTO ESTÁNDAR'}
                              </span>
                              <span style={{ fontWeight: 700, fontSize: '0.85rem', color: '#1e293b' }}>
                                🏢 {shift.empresa_nombre}
                              </span>
                              {shift.region && (
                                <span style={{ fontSize: '0.78rem', background: '#f1f5f9', color: '#475569', padding: '2px 8px', borderRadius: '6px' }}>
                                  📍 {shift.region}
                                </span>
                              )}
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                              <span style={{ fontSize: '0.95rem', fontWeight: 800, color: '#0E5B4C' }}>
                                ${Number(shift.tarifa_ofrecida || 78000).toLocaleString('es-CL')} CLP
                              </span>
                              <span
                                style={{
                                  background: shift.estado === 'asignado' ? '#dcfce7' : shift.estado === 'cancelado' ? '#fee2e2' : '#fef3c7',
                                  color: shift.estado === 'asignado' ? '#15803d' : shift.estado === 'cancelado' ? '#b91c1c' : '#b45309',
                                  padding: '3px 10px',
                                  borderRadius: '999px',
                                  fontSize: '0.78rem',
                                  fontWeight: 700,
                                  textTransform: 'uppercase',
                                }}
                              >
                                {shift.estado}
                              </span>
                            </div>
                          </div>

                          <h4 style={{ margin: '0 0 8px', fontSize: '1.1rem', color: '#0A3B31' }}>
                            {shift.titulo_servicio}
                          </h4>

                          <div
                            style={{
                              display: 'grid',
                              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                              gap: '0.75rem',
                              background: '#f8fafc',
                              padding: '0.75rem 1rem',
                              borderRadius: '8px',
                              fontSize: '0.84rem',
                              marginBottom: '1rem',
                              color: '#334155',
                            }}
                          >
                            <div>📅 <strong>Fecha:</strong> {shift.fecha_servicio} ({shift.hora_citacion} hrs)</div>
                            <div>📍 <strong>Encuentro:</strong> {shift.punto_encuentro}</div>
                            <div>🌐 <strong>Idioma / Nivel:</strong> {shift.idioma_requerido} ({shift.nivel_requerido})</div>
                            <div>👥 <strong>Pax:</strong> {shift.cantidad_pax} personas</div>
                          </div>

                          {shift.descripcion_operativa && (
                            <p style={{ margin: '0 0 1rem', fontSize: '0.84rem', color: '#475569', fontStyle: 'italic' }}>
                              📝 <strong>Instrucciones:</strong> {shift.descripcion_operativa}
                            </p>
                          )}

                          {/* POSTULANTES & ACCIONES DE ASIGNACIÓN */}
                          <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                            <div>
                              {shift.estado === 'asignado' ? (
                                <div style={{ fontSize: '0.86rem', color: '#166534', fontWeight: 700 }}>
                                  ✓ Asignado a: <strong>{shift.guia_asignado_nombre}</strong>
                                  {shift.asignado_por && (
                                    <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 500, marginLeft: '6px' }}>
                                      (Asignado por: {shift.asignado_por === 'admin' ? 'Administración' : 'Empresa'})
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <div style={{ fontSize: '0.86rem', color: '#475569' }}>
                                  🙋‍♂️ <strong>Postulantes ({Array.isArray(shift.postulantes) ? shift.postulantes.length : 0}):</strong>
                                  {Array.isArray(shift.postulantes) && shift.postulantes.length > 0 ? (
                                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '6px' }}>
                                      {shift.postulantes.map((app, i) => (
                                        <div
                                          key={i}
                                          style={{
                                            background: '#f1f5f9',
                                            border: '1px solid #cbd5e1',
                                            borderRadius: '6px',
                                            padding: '4px 8px',
                                            fontSize: '0.78rem',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '6px',
                                          }}
                                        >
                                          <span><strong>{app.guia_nombre}</strong> ({app.guia_codigo || 'PRO'})</span>
                                          <button
                                            type="button"
                                            className="btn btn-primary"
                                            style={{ padding: '2px 6px', fontSize: '0.7rem' }}
                                            onClick={() => setAssignOpenShiftModal({ shift, selectedGuideId: app.guia_id })}
                                          >
                                            Asignar
                                          </button>
                                        </div>
                                      ))}
                                    </div>
                                  ) : (
                                    <span style={{ marginLeft: '6px', color: '#94a3b8' }}>Aún no hay postulaciones</span>
                                  )}
                                </div>
                              )}
                            </div>

                            <div style={{ display: 'flex', gap: '8px' }}>
                              {shift.estado !== 'cancelado' && (
                                <button
                                  type="button"
                                  className="btn btn-primary"
                                  style={{ padding: '6px 12px', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '6px' }}
                                  onClick={() => setAssignOpenShiftModal({ shift, selectedGuideId: '' })}
                                >
                                  {shift.estado === 'asignado' ? '🔄 Reasignar Guía' : '👤 Asignar Guía Manualmente'}
                                </button>
                              )}
                              {shift.estado === 'abierto' && (
                                <button
                                  type="button"
                                  className="btn btn-outline"
                                  style={{ padding: '6px 12px', fontSize: '0.82rem', color: '#dc2626', borderColor: '#fca5a5' }}
                                  onClick={() => handleAdminCancelOpenShift(shift.id)}
                                >
                                  Cancelar Requerimiento
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            )}

            {/* =========================================================
                SECCIÓN INDEPENDIENTE: APOYO LOGÍSTICO A EXPERIENCIAS (GUÍAS)
               ========================================================= */}
            {activeTab === 'apoyo-guias' && (
              <div className="empresas-admin-container">
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
                    <div>
                      <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px', color: '#0A3B31' }}>
                        🛟 Solicitudes de Apoyo Logístico a Experiencias de Guías ({guideSupportRequestsAdmin.length})
                      </h3>
                      <p style={{ margin: '0.25rem 0 0', fontSize: '0.88rem', color: '#64748b' }}>
                        Requerimientos enviados por guías desde su panel (co-guías, transporte, tickets, rental, alimentación o tercerización).
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={async () => {
                        const updated = await fetchGuideSupportRequests({});
                        setGuideSupportRequestsAdmin(updated || []);
                        addToast('Solicitudes de apoyo actualizadas.', 'info');
                      }}
                      style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                    >
                      <RefreshCw size={15} /> Actualizar Apoyos
                    </button>
                  </div>

                  {guideSupportRequestsAdmin.length === 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      <div className="admin-empty-state" style={{ padding: '1rem 1.25rem', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                        <p style={{ color: '#64748b', margin: 0, fontSize: '0.88rem' }}>
                          No hay solicitudes de apoyo logístico reales registradas aún. Abajo puedes ver un <strong>ejemplo de cómo llegan</strong> desde el panel de cada guía:
                        </p>
                        <button
                          type="button"
                          className="btn btn-primary"
                          style={{ padding: '6px 14px', fontSize: '0.8rem' }}
                          onClick={() => {
                            const nextDate = new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0];
                            setGuideSupportRequestsAdmin([
                              {
                                id: 'demo-apoyo-01',
                                codigo_seguimiento: 'APY-4092',
                                guia_nombre: 'Camila Rojas',
                                guia_codigo_pro: 'PRO:CAM01',
                                guia_telefono: '+56 9 8765 4321',
                                guia_email: 'camila.rojas@guiaalacarta.cl',
                                nombre_servicio: 'Expedición Glaciar El Morado & Cajón del Maipo (Grupo 14 PAX)',
                                tipos_apoyo: ['transporte', 'guias', 'tickets'],
                                fecha_servicio: nextDate,
                                hora_requerida: '07:00',
                                region: 'Metropolitana',
                                lugar_detalle: 'Plaza Italia → Baños Morales / El Morado',
                                cantidad_pax: 14,
                                nivel_urgencia: 'urgente',
                                estado: 'recibida',
                                detalles: 'Necesito Van turística 16 pax con conductor profesional, 1 co-guía WFR bilingüe inglés/español y gestión anticipada de 14 entradas CONAF.',
                                respuesta_operaciones: '',
                              },
                            ]);
                          }}
                        >
                          ✨ Probar Gestión con este Ejemplo
                        </button>
                      </div>

                      {/* TARJETA VISUAL DE EJEMPLO DE REFERENCIA */}
                      <div
                        style={{
                          background: '#f8fafc',
                          border: '1.5px dashed #94a3b8',
                          borderRadius: '12px',
                          padding: '1.25rem',
                          opacity: 0.96,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#0369a1', background: '#e0f2fe', padding: '3px 9px', borderRadius: '999px' }}>
                              EJEMPLO VISUAL DE SOLICITUD
                            </span>
                            <span style={{ fontFamily: 'monospace', fontWeight: 800, fontSize: '0.84rem', color: '#0E5B4C', background: '#e6f4f1', padding: '3px 9px', borderRadius: '6px' }}>
                              #APY-4092
                            </span>
                            <span style={{ fontWeight: 700, color: '#0A3B31', fontSize: '0.92rem' }}>
                              Camila Rojas (PRO:CAM01)
                            </span>
                            <span style={{ fontSize: '0.76rem', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: '#fef3c7', color: '#b45309', textTransform: 'uppercase' }}>
                              Urgencia: Media / Programada
                            </span>
                          </div>
                          <span style={{ padding: '3px 10px', borderRadius: '999px', fontSize: '0.76rem', fontWeight: 800, textTransform: 'uppercase', background: '#fef3c7', color: '#b45309' }}>
                            Recibida
                          </span>
                        </div>

                        <h4 style={{ margin: '0 0 8px', color: '#0A3B31', fontSize: '1.05rem' }}>
                          Expedición Glaciar El Morado &amp; Cajón del Maipo (Grupo 14 PAX)
                        </h4>

                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
                          <span style={{ background: '#f0fdf4', color: '#166534', border: '1px solid #bbf7d0', padding: '2px 8px', borderRadius: '6px', fontSize: '0.76rem', fontWeight: 700 }}>
                            Transporte Turístico con Conductor
                          </span>
                          <span style={{ background: '#f0fdf4', color: '#166534', border: '1px solid #bbf7d0', padding: '2px 8px', borderRadius: '6px', fontSize: '0.76rem', fontWeight: 700 }}>
                            Co-Guía / Guía de Apoyo
                          </span>
                          <span style={{ background: '#f0fdf4', color: '#166534', border: '1px solid #bbf7d0', padding: '2px 8px', borderRadius: '6px', fontSize: '0.76rem', fontWeight: 700 }}>
                            Compra / Gestión de Tickets CONAF
                          </span>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.6rem', background: '#ffffff', padding: '0.7rem 0.9rem', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '0.82rem', color: '#334155', marginBottom: '0.8rem' }}>
                          <div>📅 <strong>Fecha:</strong> 2026-11-22 (07:00 hrs)</div>
                          <div>📍 <strong>Región / Lugar:</strong> Metropolitana · Baños Morales</div>
                          <div>👥 <strong>Pax:</strong> 14 personas</div>
                          <div>📞 <strong>Contacto Guía:</strong> Ver ficha / Chat Interno</div>
                        </div>

                        <p style={{ margin: 0, fontSize: '0.84rem', color: '#475569', lineHeight: 1.45 }}>
                          <strong>Detalle de ejemplo:</strong> &ldquo;Necesito Van turística 16 pax con conductor profesional, 1 co-guía WFR bilingüe inglés/español y gestión anticipada de 14 entradas CONAF.&rdquo;
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      {guideSupportRequestsAdmin.map((req) => {
                        const apoyoLabels = (Array.isArray(req.tipos_apoyo) ? req.tipos_apoyo : []).map(
                          (tid) => TIPOS_APOYO_EXPERIENCIA.find((t) => t.id === tid)?.titulo || tid
                        );
                        const replyVal =
                          supportReplyNotes[req.id] !== undefined
                            ? supportReplyNotes[req.id]
                            : (req.respuesta_operaciones || '');

                        return (
                          <div
                            key={req.id}
                            style={{
                              background: '#ffffff',
                              border: req.nivel_urgencia === 'sos' || req.nivel_urgencia === 'urgente' ? '2px solid #f59e0b' : '1px solid #e2e8f0',
                              borderRadius: '12px',
                              padding: '1.25rem',
                              boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                <span style={{ fontFamily: 'monospace', fontWeight: 800, fontSize: '0.84rem', color: '#0E5B4C', background: '#e6f4f1', padding: '3px 9px', borderRadius: '6px' }}>
                                  #{req.codigo_seguimiento}
                                </span>
                                <span style={{ fontWeight: 700, color: '#0A3B31', fontSize: '0.92rem' }}>
                                  {req.guia_nombre} {req.guia_codigo_pro ? `(${req.guia_codigo_pro})` : ''}
                                </span>
                                <span style={{ fontSize: '0.78rem', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: req.nivel_urgencia === 'sos' ? '#fee2e2' : '#f1f5f9', color: req.nivel_urgencia === 'sos' ? '#b91c1c' : '#475569', textTransform: 'uppercase' }}>
                                  Urgencia: {req.nivel_urgencia}
                                </span>
                              </div>
                              <span style={{
                                padding: '3px 10px',
                                borderRadius: '999px',
                                fontSize: '0.76rem',
                                fontWeight: 800,
                                textTransform: 'uppercase',
                                background: req.estado === 'confirmada' ? '#dcfce7' : req.estado === 'cancelada' ? '#fee2e2' : req.estado === 'en_gestion' ? '#e0f2fe' : '#fef3c7',
                                color: req.estado === 'confirmada' ? '#15803d' : req.estado === 'cancelada' ? '#b91c1c' : req.estado === 'en_gestion' ? '#0369a1' : '#b45309',
                              }}>
                                {req.estado}
                              </span>
                            </div>

                            <h4 style={{ margin: '0 0 6px', color: '#0A3B31', fontSize: '1.05rem' }}>{req.nombre_servicio}</h4>

                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '8px' }}>
                              {apoyoLabels.map((lbl, idx) => (
                                <span key={idx} style={{ background: '#f0fdf4', color: '#166534', border: '1px solid #bbf7d0', padding: '2px 8px', borderRadius: '6px', fontSize: '0.76rem', fontWeight: 700 }}>
                                  {lbl}
                                </span>
                              ))}
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.6rem', background: '#f8fafc', padding: '0.7rem 0.9rem', borderRadius: '8px', fontSize: '0.82rem', color: '#334155', marginBottom: '0.8rem' }}>
                              <div>📅 <strong>Fecha:</strong> {req.fecha_servicio} ({req.hora_requerida} hrs)</div>
                              <div>📍 <strong>Región / Lugar:</strong> {req.region} {req.lugar_detalle ? `· ${req.lugar_detalle}` : ''}</div>
                              <div>👥 <strong>Pax:</strong> {req.cantidad_pax} personas</div>
                              <div>📞 <strong>Contacto Guía:</strong> {req.guia_telefono || req.guia_email || 'Ver perfil'}</div>
                            </div>

                            {req.detalles && (
                              <p style={{ margin: '0 0 0.85rem', fontSize: '0.84rem', color: '#475569' }}>
                                <strong>Detalle del guía:</strong> {req.detalles}
                              </p>
                            )}

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid #f1f5f9', paddingTop: '0.75rem' }}>
                              <textarea
                                rows={2}
                                value={replyVal}
                                onChange={(e) => setSupportReplyNotes((prev) => ({ ...prev, [req.id]: e.target.value }))}
                                placeholder="Escribe la respuesta operativa o cotización para el guía..."
                                style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.84rem', fontFamily: 'inherit' }}
                              />
                              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                <button
                                  type="button"
                                  className="btn btn-secondary"
                                  style={{ padding: '5px 10px', fontSize: '0.8rem' }}
                                  onClick={() => handleAdminUpdateSupportRequest(req.id, 'en_gestion', replyVal)}
                                >
                                  🔄 Marcar En Gestión
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-primary"
                                  style={{ padding: '5px 10px', fontSize: '0.8rem' }}
                                  onClick={() => handleAdminUpdateSupportRequest(req.id, 'confirmada', replyVal)}
                                >
                                  ✅ Confirmar Apoyo
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-outline"
                                  style={{ padding: '5px 10px', fontSize: '0.8rem', color: '#b45309', borderColor: '#fde68a' }}
                                  onClick={() => handleAdminUpdateSupportRequest(req.id, 'cancelada', replyVal)}
                                >
                                  ❌ Cancelar
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-outline"
                                  style={{ padding: '5px 10px', fontSize: '0.8rem', color: '#dc2626', borderColor: '#fca5a5', marginLeft: 'auto' }}
                                  onClick={() => handleAdminDeleteSupportRequest(req.id)}
                                >
                                  <Trash2 size={13} /> Eliminar
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* =========================================================
                MÓDULOS ADMINISTRATIVOS LAZY (FASE 3.1)
               ========================================================= */}
            <Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center' }}>Cargando módulo administrativo...</div>}>
              {activeTab === 'contratos' && (
                <AdminContratosSection
                  postulacionesGuias={postulacionesGuias}
                  postulacionesEstudiantes={postulacionesEstudiantes}
                  empresas={empresas}
                  getDocExpiryInfo={getDocExpiryInfo}
                  getRecordExpirySummary={getRecordExpirySummary}
                  getContractSummary={getContractSummary}
                  contratosSearch={contratosSearch}
                  setContratosSearch={setContratosSearch}
                  contratosSubTab={contratosSubTab}
                  setContratosSubTab={setContratosSubTab}
                  contratosFilter={contratosFilter}
                  setContratosFilter={setContratosFilter}
                  radarFilter={radarFilter}
                  setRadarFilter={setRadarFilter}
                  fetchData={fetchData}
                  loading={loading}
                  genericGuideContract={genericGuideContract}
                  handleUploadGenericContract={handleUploadGenericContract}
                  handleRemoveGenericContract={handleRemoveGenericContract}
                  handleRequestCorrectionAdmin={handleRequestCorrectionAdmin}
                  handleOpenTalentFromCompliance={handleOpenTalentFromCompliance}
                  handleUploadRecordContract={handleUploadRecordContract}
                  handleRemoveRecordContract={handleRemoveRecordContract}
                  handleRequestEmpresaCorrectionAdmin={handleRequestEmpresaCorrectionAdmin}
                  handleUpdateRadarExpiryDate={handleUpdateRadarExpiryDate}
                />
              )}

              {activeTab === 'evaluaciones' && (
                <AdminEvaluacionesSection
                  getUnifiedGuideEvaluations={getUnifiedGuideEvaluations}
                  guideReviewsToCompanies={guideReviewsToCompanies}
                  platformReviewsAdmin={platformReviewsAdmin}
                  evalSearchTerm={evalSearchTerm}
                  setEvalSearchTerm={setEvalSearchTerm}
                  evalStarFilter={evalStarFilter}
                  setEvalStarFilter={setEvalStarFilter}
                  evalSubTab={evalSubTab}
                  setEvalSubTab={setEvalSubTab}
                  handleCopyFeedbackLink={handleCopyFeedbackLink}
                  fetchData={fetchData}
                  loading={loading}
                  editingEvalKey={editingEvalKey}
                  setEditingEvalKey={setEditingEvalKey}
                  editingEvalScore={editingEvalScore}
                  setEditingEvalScore={setEditingEvalScore}
                  editingEvalText={editingEvalText}
                  setEditingEvalText={setEditingEvalText}
                  handleSaveEditEvaluacion={handleSaveEditEvaluacion}
                  handleStartEditEvaluacion={handleStartEditEvaluacion}
                  handleDeleteEvaluacionGuia={handleDeleteEvaluacionGuia}
                  handleDeleteGuideToCompanyReview={handleDeleteGuideToCompanyReview}
                  handleDeletePlatformReview={handleDeletePlatformReview}
                />
              )}

              {activeTab === 'tienda' && (
                <AdminTiendaSection
                  tiendaSearch={tiendaSearch}
                  setTiendaSearch={setTiendaSearch}
                  tiendaServices={tiendaServices}
                  setTiendaServices={setTiendaServices}
                  tiendaFilter={tiendaFilter}
                  setTiendaFilter={setTiendaFilter}
                  editingStoreServiceId={editingStoreServiceId}
                  setEditingStoreServiceId={setEditingStoreServiceId}
                  storeServiceDraft={storeServiceDraft}
                  setStoreServiceDraft={setStoreServiceDraft}
                  handleOpenNewStoreService={handleOpenNewStoreService}
                  fetchData={fetchData}
                  loading={loading}
                  addToast={addToast}
                  expandedId={expandedId}
                  setExpandedId={setExpandedId}
                  setPreviewStoreServiceModal={setPreviewStoreServiceModal}
                  calculateStoreServiceCompleteness={calculateStoreServiceCompleteness}
                  handleSaveStoreServiceAdmin={handleSaveStoreServiceAdmin}
                  handleStartEditStoreService={handleStartEditStoreService}
                  handleRequestStoreServiceCorrectionAdmin={handleRequestStoreServiceCorrectionAdmin}
                  handleOpenGuideChatFromStoreService={handleOpenGuideChatFromStoreService}
                  handleTogglePauseStoreService={handleTogglePauseStoreService}
                  handleModerateStoreService={handleModerateStoreService}
                  postulacionesGuias={postulacionesGuias}
                  postulacionesEstudiantes={postulacionesEstudiantes}
                />
              )}

              {activeTab === 'mensajes' && (
                <AdminMensajesSection
                  chatAlerts={chatAlerts}
                  setChatAlerts={setChatAlerts}
                  showResolvedChatAlerts={showResolvedChatAlerts}
                  setShowResolvedChatAlerts={setShowResolvedChatAlerts}
                  adminChatSearch={adminChatSearch}
                  setAdminChatSearch={setAdminChatSearch}
                  adminChats={adminChats}
                  adminUnread={adminUnread}
                  adminChatFilter={adminChatFilter}
                  setAdminChatFilter={setAdminChatFilter}
                  resolveChatParticipantsMeta={resolveChatParticipantsMeta}
                  adminActiveChatId={adminActiveChatId}
                  setAdminActiveChatId={setAdminActiveChatId}
                  addToast={addToast}
                  loading={loading}
                  handleSendOfficialRadarWarning={handleSendOfficialRadarWarning}
                  setNewAdminChatModal={setNewAdminChatModal}
                  setBroadcastChatModal={setBroadcastChatModal}
                  loadAdminChats={loadAdminChats}
                  loadAdminSecurityAlerts={loadAdminSecurityAlerts}
                  handleArchiveAdminChatRoom={handleArchiveAdminChatRoom}
                  handleOpenParticipantProfileFromChat={handleOpenParticipantProfileFromChat}
                />
              )}

              {activeTab === 'finanzas' && (
                <AdminFinanzasSection
                  finanzasSubTab={finanzasSubTab}
                  setFinanzasSubTab={setFinanzasSubTab}
                  companiesBillingAdmin={companiesBillingAdmin}
                  b2bPayments={b2bPayments}
                  serviceOrdersList={serviceOrdersList}
                  weeklyBillingSearch={weeklyBillingSearch}
                  setWeeklyBillingSearch={setWeeklyBillingSearch}
                  weeklyBillingFilter={weeklyBillingFilter}
                  setWeeklyBillingFilter={setWeeklyBillingFilter}
                  setNewWeeklyChargeModal={setNewWeeklyChargeModal}
                  loading={loading}
                  fetchData={fetchData}
                  addToast={addToast}
                  refreshM6Admin={refreshM6Admin}
                  handleBulkInsistAllDebtCompanies={handleBulkInsistAllDebtCompanies}
                  fakeTodayInput={fakeTodayInput}
                  setFakeTodayInput={setFakeTodayInput}
                  handleSetFakeTodayClick={handleSetFakeTodayClick}
                  expandedWeeklyCompanyId={expandedWeeklyCompanyId}
                  setExpandedWeeklyCompanyId={setExpandedWeeklyCompanyId}
                  handleInsistWeeklyDebtCompany={handleInsistWeeklyDebtCompany}
                  handlePrepareCompanyInReminderCenter={handlePrepareCompanyInReminderCenter}
                  findEmpresaRecordForBilling={findEmpresaRecordForBilling}
                  openFinanzasSupportChat={openFinanzasSupportChat}
                  handleUnlockCompanyClick={handleUnlockCompanyClick}
                  handleRevokeUnlockClick={handleRevokeUnlockClick}
                  handlePrintWeeklyStatementPdf={handlePrintWeeklyStatementPdf}
                  handleMarkWeeklyCyclePaidAdmin={handleMarkWeeklyCyclePaidAdmin}
                  b2bPaySearch={b2bPaySearch}
                  setB2bPaySearch={setB2bPaySearch}
                  b2bPayFilter={b2bPayFilter}
                  setB2bPayFilter={setB2bPayFilter}
                  b2bPayMethodFilter={b2bPayMethodFilter}
                  setB2bPayMethodFilter={setB2bPayMethodFilter}
                  editingB2BPaymentId={editingB2BPaymentId}
                  setEditingB2BPaymentId={setEditingB2BPaymentId}
                  b2bPaymentDraft={b2bPaymentDraft}
                  setB2bPaymentDraft={setB2bPaymentDraft}
                  handleOpenNewB2BPayment={handleOpenNewB2BPayment}
                  handleLoadSampleB2BPayments={handleLoadSampleB2BPayments}
                  handleSaveB2BPaymentAdmin={handleSaveB2BPaymentAdmin}
                  resolveEmpresaBillingSummary={resolveEmpresaBillingSummary}
                  computeSiiTaxBreakdown={computeSiiTaxBreakdown}
                  handleCopyCompanySiiBillingBlock={handleCopyCompanySiiBillingBlock}
                  setPreviewB2BReceiptModal={setPreviewB2BReceiptModal}
                  handleStartEditB2BPayment={handleStartEditB2BPayment}
                  handlePrintB2BPaymentVoucher={handlePrintB2BPaymentVoucher}
                  handleNotifyB2BPaymentReceipt={handleNotifyB2BPaymentReceipt}
                  handleDeleteB2BPaymentAdmin={handleDeleteB2BPaymentAdmin}
                  findGuideForOrder={findGuideForOrder}
                  getBankingSummary={getBankingSummary}
                  handleCopyTransferData={handleCopyTransferData}
                  handleInsistGuideBoletaOrBank={handleInsistGuideBoletaOrBank}
                  guideReviewsToCompanies={guideReviewsToCompanies}
                  platformPayConfig={platformPayConfig}
                  setPlatformPayConfig={setPlatformPayConfig}
                  copiedAdminBankData={copiedAdminBankData}
                  setCopiedAdminBankData={setCopiedAdminBankData}
                  showWebpayApiKey={showWebpayApiKey}
                  setShowWebpayApiKey={setShowWebpayApiKey}
                  paymentReminderDraft={paymentReminderDraft}
                  setPaymentReminderDraft={setPaymentReminderDraft}
                  buildPaymentReminderText={buildPaymentReminderText}
                  handleSendPaymentReminder={handleSendPaymentReminder}
                  empresas={empresas}
                />
              )}
            </Suspense>
          </div>
        </div>
      </PanelShell>

      {cropModalData && (
        <CropperModal
          imageSrc={cropModalData.record.url_foto}
          onSave={handleSaveCrop}
          onClose={() => setCropModalData(null)}
        />
      )}

      {/* MODAL DE PREVISUALIZACIÓN DE PERFIL PÚBLICO DEL GUÍA / ESTUDIANTE */}
      {previewProfileModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(10, 35, 29, 0.76)',
            backdropFilter: 'blur(4px)',
            zIndex: 3000,
            overflowY: 'auto',
            padding: '24px 16px',
          }}
          onClick={() => setPreviewProfileModal(null)}
        >
          <div
            style={{
              maxWidth: '1120px',
              margin: '0 auto',
              background: '#F8F7F2',
              borderRadius: '20px',
              overflow: 'hidden',
              boxShadow: '0 25px 60px rgba(0,0,0,0.45)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                background: '#0A3B31',
                color: '#fff',
                padding: '14px 22px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '12px',
              }}
            >
              <div>
                <strong>
                  👁️ Previsualización de Perfil Público — {previewProfileModal.record?.nombres} {previewProfileModal.record?.apellidos}
                </strong>
                {hasPendingProfileEdits(previewProfileModal.record) && (
                  <div style={{ display: 'inline-flex', gap: '8px', marginLeft: '14px' }}>
                    <button
                      type="button"
                      onClick={() => setPreviewProfileModal((p) => ({ ...p, viewStaged: true }))}
                      style={{
                        background: previewProfileModal.viewStaged ? '#9FC05A' : 'rgba(255,255,255,0.15)',
                        color: previewProfileModal.viewStaged ? '#0A3B31' : '#fff',
                        border: 'none',
                        padding: '4px 10px',
                        borderRadius: '999px',
                        fontSize: '0.76rem',
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      Ver Nueva Modificación Pendiente
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewProfileModal((p) => ({ ...p, viewStaged: false }))}
                      style={{
                        background: !previewProfileModal.viewStaged ? '#9FC05A' : 'rgba(255,255,255,0.15)',
                        color: !previewProfileModal.viewStaged ? '#0A3B31' : '#fff',
                        border: 'none',
                        padding: '4px 10px',
                        borderRadius: '999px',
                        fontSize: '0.76rem',
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      Ver Perfil Público Actual (Sin cambios)
                    </button>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                {hasPendingProfileEdits(previewProfileModal.record) && (
                  <button
                    type="button"
                    onClick={async () => {
                      const tbl =
                        previewProfileModal.role === 'estudiante'
                          ? 'postulaciones_estudiantes'
                          : 'postulaciones_guias';
                      await handleApproveStagedChangesAdmin(tbl, previewProfileModal.record);
                      setPreviewProfileModal(null);
                    }}
                    style={{
                      background: '#16a34a',
                      color: '#fff',
                      border: 'none',
                      padding: '7px 14px',
                      borderRadius: '8px',
                      fontWeight: 800,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                    }}
                  >
                    ✅ Aprobar y Publicar Modificación
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewProfileModal(null)}
                  style={{
                    background: 'rgba(255,255,255,0.15)',
                    color: '#fff',
                    border: 'none',
                    padding: '7px 14px',
                    borderRadius: '8px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Cerrar ✕
                </button>
              </div>
            </div>

            <div style={{ padding: '16px' }}>
              <PerfilGuiaPublico
                previewRecord={
                  previewProfileModal.viewStaged
                    ? getWorkingProfileData(previewProfileModal.record)
                    : previewProfileModal.record
                }
                previewRole={previewProfileModal.role}
                isPreview={true}
              />
            </div>
          </div>
        </div>
      )}
      {assignGuideModal && (
        <div className="modal-backdrop" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
          <div style={{ background: 'var(--panel-bg, #fff)', padding: '2rem', borderRadius: '16px', maxWidth: '480px', width: '90%', boxShadow: '0 20px 40px rgba(0,0,0,0.2)' }}>
            <h3 style={{ margin: '0 0 0.5rem', color: '#0A3B31', fontSize: '1.2rem', fontWeight: 800 }}>Asignar Guía a la Solicitud</h3>
            <p style={{ fontSize: '0.86rem', color: '#64748b', marginBottom: '1.25rem' }}>
              Selecciona el guía certificado para atender este servicio:
            </p>
            <select
              value={assignGuideModal.guiaId}
              onChange={(e) => setAssignGuideModal({ ...assignGuideModal, guiaId: e.target.value })}
              style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', marginBottom: '1.5rem', fontSize: '0.9rem' }}
            >
              <option value="">-- Seleccionar Guía Aprobado --</option>
              {postulacionesGuias.filter(g => g.estado === 'aprobado').map(g => (
                <option key={g.id} value={g.id}>
                  {g.nombre_visual || g.nombres} {g.apellido_visual || g.apellidos} ({g.nivel?.toUpperCase() || 'SENIOR'}) · {g.codigo}
                </option>
              ))}
              {postulacionesEstudiantes.filter(e => e.estado === 'aprobado').map(e => (
                <option key={e.id} value={e.id}>
                  {e.nombre_visual || e.nombres} {e.apellido_visual || e.apellidos} (JUNIOR) · {e.codigo}
                </option>
              ))}
            </select>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setAssignGuideModal(null)}
                style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer', fontWeight: 600 }}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmAssignGuide}
                style={{ padding: '8px 16px', borderRadius: '8px', border: 'none', background: '#0E5B4C', color: '#fff', cursor: 'pointer', fontWeight: 700 }}
              >
                Confirmar Asignación
              </button>
            </div>
          </div>
        </div>
      )}

      {adminCompanySolicitudModal && (
        <AdminEmpresaSolicitudModal
          isOpen={true}
          initialEmpresa={adminCompanySolicitudModal.empresa || null}
          empresas={empresas}
          postulacionesGuias={postulacionesGuias}
          postulacionesEstudiantes={postulacionesEstudiantes}
          disponibilidad={disponibilidad}
          loading={loading}
          onClose={() => setAdminCompanySolicitudModal(null)}
          onSubmit={handleAdminCreateCompanySolicitud}
        />
      )}

      {/* MODAL ADMIN PARA ASIGNAR GUÍA A RESERVA WEB B2C */}
      {assignB2CGuideModal && (
        <div
          className="modal-backdrop"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.62)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '1rem',
          }}
        >
          <div
            style={{
              background: 'var(--panel-bg, #ffffff)',
              color: 'var(--text-main, #0f172a)',
              padding: '1.75rem',
              borderRadius: '16px',
              maxWidth: '520px',
              width: '100%',
              boxShadow: '0 24px 48px rgba(0, 0, 0, 0.25)',
              border: '1px solid var(--border-color, #e2e8f0)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', marginBottom: '0.85rem' }}>
              <div>
                <h3 style={{ margin: 0, color: '#0A3B31', fontSize: '1.18rem', fontWeight: 800 }}>
                  Asignar Guía Certificado a Reserva Web B2C
                </h3>
                <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--text-muted, #64748b)' }}>
                  Bloquea la fecha en la agenda del guía, registra la orden de servicio y marca la solicitud como atendida.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssignB2CGuideModal(null)}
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
                }}
              >
                <CloseIcon size={16} />
              </button>
            </div>

            <div
              style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '12px',
                padding: '10px 14px',
                marginBottom: '1rem',
                fontSize: '0.83rem',
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '6px 12px',
              }}
            >
              <div>
                <strong>Cliente:</strong>{' '}
                {assignB2CGuideModal.reserva?.empresa && assignB2CGuideModal.reserva?.empresa !== 'Sin nombre'
                  ? assignB2CGuideModal.reserva.empresa
                  : assignB2CGuideModal.reserva?.contacto_nombre || 'Cliente Web B2C'}
              </div>
              <div>
                <strong>Destino:</strong> {assignB2CGuideModal.reserva?.destino || 'Por definir'}
              </div>
              <div>
                <strong>Fecha:</strong>{' '}
                {assignB2CGuideModal.reserva?.fecha_servicio
                  ? String(assignB2CGuideModal.reserva.fecha_servicio).slice(0, 10)
                  : 'Por definir'}
              </div>
              <div>
                <strong>Grupo / Idioma:</strong> {assignB2CGuideModal.reserva?.pax || 1} pax ·{' '}
                {assignB2CGuideModal.reserva?.idioma || 'Español'}
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '6px' }}>
                Guía Verificado Disponible *
              </label>
              <select
                value={assignB2CGuideModal.selectedGuideId}
                onChange={(e) => setAssignB2CGuideModal({ ...assignB2CGuideModal, selectedGuideId: e.target.value })}
                className="form-control"
                style={{ width: '100%', padding: '10px 12px', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '0.88rem' }}
              >
                <option value="">-- Seleccionar Guía Aprobado --</option>
                <optgroup label="Guías Profesionales (PRO)">
                  {postulacionesGuias
                    .filter((g) => g.estado === 'aprobado')
                    .map((g) => (
                      <option key={`pro-${g.id}`} value={g.id}>
                        {g.nombre_visual || g.nombres} {g.apellido_visual || g.apellidos} ({(g.nivel || 'full').toUpperCase()}) · PRO:
                        {String(g.id).substring(0, 5).toUpperCase()}
                      </option>
                    ))}
                </optgroup>
                <optgroup label="Guías Junior / Estudiantes">
                  {postulacionesEstudiantes
                    .filter((e) => e.estado === 'aprobado')
                    .map((e) => (
                      <option key={`est-${e.id}`} value={e.id}>
                        {e.nombre_visual || e.nombres} {e.apellido_visual || e.apellidos} (JUNIOR) · EST:
                        {String(e.id).substring(0, 5).toUpperCase()}
                      </option>
                    ))}
                </optgroup>
              </select>
            </div>

            <div className="form-group" style={{ marginBottom: '1.35rem' }}>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '6px' }}>
                Tarifa Acordada del Servicio (CLP)
              </label>
              <input
                type="number"
                min="0"
                step="1000"
                value={assignB2CGuideModal.tarifa ?? 78000}
                onChange={(e) => setAssignB2CGuideModal({ ...assignB2CGuideModal, tarifa: Number(e.target.value || 0) })}
                className="form-control"
                style={{ width: '100%', padding: '10px 12px', borderRadius: '9px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
              />
              <small style={{ display: 'block', marginTop: '4px', fontSize: '0.76rem', color: '#0E5B4C', fontWeight: 700 }}>
                Total referencial: ${Number(assignB2CGuideModal.tarifa || 0).toLocaleString('es-CL')} CLP
              </small>
            </div>

            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setAssignB2CGuideModal(null)}
                style={{
                  padding: '9px 16px',
                  borderRadius: '9px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#334155',
                  cursor: 'pointer',
                  fontWeight: 600,
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={loading || !assignB2CGuideModal.selectedGuideId}
                onClick={handleAssignGuideToB2CReserva}
                style={{
                  padding: '9px 18px',
                  borderRadius: '9px',
                  border: 'none',
                  background: !assignB2CGuideModal.selectedGuideId ? '#94a3b8' : '#0E5B4C',
                  color: '#ffffff',
                  cursor: !assignB2CGuideModal.selectedGuideId ? 'not-allowed' : 'pointer',
                  fontWeight: 700,
                }}
              >
                {loading ? 'Asignando...' : 'Confirmar Asignación'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ADMIN PARA ASIGNAR GUÍA A TURNO B2B */}
      {assignOpenShiftModal && (
        <div className="modal-backdrop" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
          <div style={{ background: 'var(--panel-bg, #fff)', padding: '2rem', borderRadius: '16px', maxWidth: '520px', width: '90%', boxShadow: '0 20px 40px rgba(0,0,0,0.2)' }}>
            <h3 style={{ margin: '0 0 0.5rem', color: '#0A3B31', fontSize: '1.2rem', fontWeight: 800 }}>
              Asignar Guía a Requerimiento de Empresa
            </h3>
            <p style={{ fontSize: '0.86rem', color: '#64748b', marginBottom: '0.75rem' }}>
              <strong>{assignOpenShiftModal.shift.titulo_servicio}</strong> ({assignOpenShiftModal.shift.empresa_nombre})
            </p>
            <div style={{ background: '#f8fafc', padding: '0.75rem', borderRadius: '8px', fontSize: '0.82rem', color: '#475569', marginBottom: '1.25rem' }}>
              📅 {assignOpenShiftModal.shift.fecha_servicio} · ⏰ {assignOpenShiftModal.shift.hora_citacion} hrs · 📍 {assignOpenShiftModal.shift.punto_encuentro} · 💰 ${Number(assignOpenShiftModal.shift.tarifa_ofrecida || 78000).toLocaleString('es-CL')} CLP
            </div>

            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: '#1e293b', marginBottom: '6px' }}>
              Seleccionar Guía (Postulantes o Red de Guías Verificados):
            </label>
            <select
              value={assignOpenShiftModal.selectedGuideId}
              onChange={(e) => setAssignOpenShiftModal({ ...assignOpenShiftModal, selectedGuideId: e.target.value })}
              style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', marginBottom: '1.5rem', fontSize: '0.9rem' }}
            >
              <option value="">-- Seleccionar Guía a Asignar --</option>
              
              {/* Grupo 1: Postulantes si existen */}
              {Array.isArray(assignOpenShiftModal.shift.postulantes) && assignOpenShiftModal.shift.postulantes.length > 0 && (
                <optgroup label="⭐ Guías que postularon al turno:">
                  {assignOpenShiftModal.shift.postulantes.map((app) => (
                    <option key={`app-${app.guia_id}`} value={app.guia_id}>
                      🙋‍♂️ {app.guia_nombre} ({app.guia_codigo || 'PRO'}) - {app.guia_nivel?.toUpperCase() || 'SENIOR'}
                    </option>
                  ))}
                </optgroup>
              )}

              {/* Grupo 2: Todos los guías aprobados en la plataforma */}
              <optgroup label="📋 Todos los Guías Verificados:">
                {postulacionesGuias.filter(g => g.estado === 'aprobado').map(g => (
                  <option key={`g-${g.id}`} value={g.id}>
                    {g.nombre_visual || g.nombres} {g.apellido_visual || g.apellidos} ({g.nivel?.toUpperCase() || 'SENIOR'}) · {g.codigo}
                  </option>
                ))}
                {postulacionesEstudiantes.filter(e => e.estado === 'aprobado').map(e => (
                  <option key={`e-${e.id}`} value={e.id}>
                    {e.nombre_visual || e.nombres} {e.apellido_visual || e.apellidos} (JUNIOR) · {e.codigo}
                  </option>
                ))}
              </optgroup>
            </select>

            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setAssignOpenShiftModal(null)}
                style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer', fontWeight: 600 }}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleAdminAssignOpenShiftGuide}
                style={{ padding: '8px 16px', borderRadius: '8px', border: 'none', background: '#0E5B4C', color: '#fff', cursor: 'pointer', fontWeight: 700 }}
              >
                Confirmar Asignación
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PARA INICIAR NUEVA CONVERSACIÓN / SALA DE CHAT */}
      {newAdminChatModal && (
        <div
          className="modal-overlay"
          onClick={() => setNewAdminChatModal(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, padding: '16px' }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ background: '#ffffff', borderRadius: '18px', padding: '24px', maxWidth: '560px', width: '100%', boxShadow: '0 24px 60px rgba(10, 30, 25, 0.24)', border: '1px solid #E2E8F0', maxHeight: '90vh', overflowY: 'auto' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', marginBottom: '18px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#E6F4F1', color: '#0E5B4C', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <MessageCircle size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.08rem', color: '#0F2E28', fontWeight: 800 }}>Iniciar Nueva Conversación</h3>
                  <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: '#64748B' }}>Abre un canal directo de soporte o una sala operativa con guía y agencia.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setNewAdminChatModal(null)}
                aria-label="Cerrar modal"
                style={{ background: '#F1F5F9', border: 'none', borderRadius: '8px', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#475569' }}
              >
                <CloseIcon size={17} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>Tipo de Sala</label>
                <select
                  value={newAdminChatModal.tipo_sala || 'soporte_guia'}
                  onChange={(e) => setNewAdminChatModal((prev) => ({ ...prev, tipo_sala: e.target.value }))}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.88rem', background: '#F8FAFC', color: '#0F172A' }}
                >
                  <option value="soporte_guia">Soporte Directo con Guía / Estudiante</option>
                  <option value="soporte_empresa">Soporte Directo con Empresa B2B</option>
                  <option value="operacion">Sala Operativa (Empresa ↔ Guía ↔ Admin)</option>
                </select>
              </div>

              {(newAdminChatModal.tipo_sala === 'soporte_guia' || newAdminChatModal.tipo_sala === 'operacion') && (
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>Guía o Estudiante</label>
                  <select
                    value={newAdminChatModal.guia_id || ''}
                    onChange={(e) => setNewAdminChatModal((prev) => ({ ...prev, guia_id: e.target.value }))}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.88rem', background: '#ffffff', color: '#0F172A' }}
                  >
                    <option value="">Selecciona un guía o estudiante...</option>
                    {[...(postulacionesGuias || []), ...(postulacionesEstudiantes || [])].map((g) => {
                      const fullName = `${g.nombres || ''} ${g.apellidos || ''}`.trim() || g.email || g.id;
                      return (
                        <option key={g.id} value={g.id}>
                          {fullName} ({g.estado || 'Postulante'}{g.email ? ` · ${g.email}` : ''})
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              {(newAdminChatModal.tipo_sala === 'soporte_empresa' || newAdminChatModal.tipo_sala === 'operacion') && (
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>Empresa / Agencia B2B</label>
                  <select
                    value={newAdminChatModal.empresa_id || ''}
                    onChange={(e) => setNewAdminChatModal((prev) => ({ ...prev, empresa_id: e.target.value }))}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.88rem', background: '#ffffff', color: '#0F172A' }}
                  >
                    <option value="">Selecciona una empresa B2B...</option>
                    {(empresas || []).map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.nombre_empresa || emp.email || emp.id}{emp.email ? ` (${emp.email})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {newAdminChatModal.tipo_sala === 'operacion' && (
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>Nombre del Servicio / Operación</label>
                  <input
                    type="text"
                    placeholder="Ej: Full Day Cajón del Maipo — Coordinación Operativa"
                    value={newAdminChatModal.nombre_servicio || ''}
                    onChange={(e) => setNewAdminChatModal((prev) => ({ ...prev, nombre_servicio: e.target.value }))}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.88rem', boxSizing: 'border-box' }}
                  />
                </div>
              )}

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>Mensaje Inicial (opcional)</label>
                <textarea
                  rows={3}
                  placeholder="Escribe un saludo o instrucción para dejar el primer mensaje publicado al abrir la sala..."
                  value={newAdminChatModal.mensaje_inicial || ''}
                  onChange={(e) => setNewAdminChatModal((prev) => ({ ...prev, mensaje_inicial: e.target.value }))}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.88rem', resize: 'vertical', boxSizing: 'border-box', fontFamily: 'inherit' }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px', paddingTop: '14px', borderTop: '1px solid #E2E8F0' }}>
              <button
                type="button"
                onClick={() => setNewAdminChatModal(null)}
                style={{ padding: '9px 16px', borderRadius: '10px', border: '1px solid #CBD5E1', background: '#ffffff', color: '#475569', cursor: 'pointer', fontWeight: 600 }}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleCreateNewAdminChat}
                disabled={loading}
                style={{ padding: '9px 18px', borderRadius: '10px', border: 'none', background: '#0E5B4C', color: '#ffffff', cursor: loading ? 'wait' : 'pointer', fontWeight: 700, opacity: loading ? 0.7 : 1 }}
              >
                {loading ? 'Creando sala...' : 'Crear y Abrir Sala'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PARA ENVÍO DE COMUNICADO MASIVO (BROADCAST) */}
      {broadcastChatModal && (
        <div
          className="modal-overlay"
          onClick={() => setBroadcastChatModal(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, padding: '16px' }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ background: '#ffffff', borderRadius: '18px', padding: '24px', maxWidth: '560px', width: '100%', boxShadow: '0 24px 60px rgba(10, 30, 25, 0.24)', border: '1px solid #E2E8F0', maxHeight: '90vh', overflowY: 'auto' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#FEF3C7', color: '#B45309', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Bell size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.08rem', color: '#0F2E28', fontWeight: 800 }}>Comunicado Masivo por Chat Interno</h3>
                  <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: '#64748B' }}>Envía un aviso oficial simultáneo a las salas seleccionadas del Centro de Mensajes.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBroadcastChatModal(null)}
                aria-label="Cerrar modal"
                style={{ background: '#F1F5F9', border: 'none', borderRadius: '8px', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#475569' }}
              >
                <CloseIcon size={17} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>Canal / Audiencia Destino</label>
                <select
                  value={broadcastChatModal.target || 'soporte_guia'}
                  onChange={(e) => setBroadcastChatModal((prev) => ({ ...prev, target: e.target.value }))}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.88rem', background: '#F8FAFC', color: '#0F172A' }}
                >
                  <option value="soporte_guia">Salas de Soporte a Guías y Estudiantes</option>
                  <option value="soporte_empresa">Salas de Soporte a Empresas B2B</option>
                  <option value="operacion">Salas Operativas de Servicios Activos</option>
                  <option value="todas">Todas las Salas Activas del Centro de Mensajes</option>
                </select>
              </div>

              <div style={{ padding: '10px 12px', borderRadius: '10px', background: '#F0FDF4', border: '1px solid #BBF7D0', color: '#166534', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ShieldCheck size={16} />
                <span>
                  Este comunicado llegará a{' '}
                  <strong>
                    {(adminChats || []).filter((c) => (broadcastChatModal.target || 'soporte_guia') === 'todas' || c.tipo_sala === (broadcastChatModal.target || 'soporte_guia')).length}
                  </strong>{' '}
                  sala(s) activa(s) en este momento.
                </span>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '6px', flexWrap: 'wrap' }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155' }}>Mensaje del Comunicado</label>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => setBroadcastChatModal((prev) => ({
                        ...prev,
                        mensaje: 'Recordatorio oficial de Guía a la Carta: toda coordinación operativa, tarifas y pagos debe canalizarse únicamente dentro de la plataforma para mantener respaldo contractual y cobertura de seguro.'
                      }))}
                      style={{ fontSize: '0.72rem', padding: '3px 8px', borderRadius: '999px', border: '1px solid #CBD5E1', background: '#F8FAFC', color: '#334155', cursor: 'pointer' }}
                    >
                      + Plantilla Anti-Evasión
                    </button>
                    <button
                      type="button"
                      onClick={() => setBroadcastChatModal((prev) => ({
                        ...prev,
                        mensaje: 'Aviso Administrativo: recuerda mantener actualizada tu documentación vigente y responder las solicitudes operativas por este canal oficial.'
                      }))}
                      style={{ fontSize: '0.72rem', padding: '3px 8px', borderRadius: '999px', border: '1px solid #CBD5E1', background: '#F8FAFC', color: '#334155', cursor: 'pointer' }}
                    >
                      + Plantilla Operativa
                    </button>
                  </div>
                </div>
                <textarea
                  rows={4}
                  placeholder="Escribe el comunicado oficial que verán las salas seleccionadas..."
                  value={broadcastChatModal.mensaje || ''}
                  onChange={(e) => setBroadcastChatModal((prev) => ({ ...prev, mensaje: e.target.value }))}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.88rem', resize: 'vertical', boxSizing: 'border-box', fontFamily: 'inherit' }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px', paddingTop: '14px', borderTop: '1px solid #E2E8F0' }}>
              <button
                type="button"
                onClick={() => setBroadcastChatModal(null)}
                style={{ padding: '9px 16px', borderRadius: '10px', border: '1px solid #CBD5E1', background: '#ffffff', color: '#475569', cursor: 'pointer', fontWeight: 600 }}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSendBroadcastChatMessage}
                disabled={loading || !(broadcastChatModal.mensaje || '').trim()}
                style={{ padding: '9px 18px', borderRadius: '10px', border: 'none', background: '#0E5B4C', color: '#ffffff', cursor: loading ? 'wait' : 'pointer', fontWeight: 700, opacity: loading || !(broadcastChatModal.mensaje || '').trim() ? 0.6 : 1 }}
              >
                {loading ? 'Enviando...' : 'Enviar Comunicado Masivo'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PARA IMPUTAR CARGO AL CICLO SEMANAL B2B */}
      {newWeeklyChargeModal && (
        <div
          className="modal-backdrop"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9998,
            padding: '16px',
          }}
        >
          <div
            style={{
              background: 'var(--panel-bg, #ffffff)',
              color: 'var(--text-main, #0f172a)',
              borderRadius: '16px',
              maxWidth: '540px',
              width: '100%',
              padding: '22px 24px',
              boxShadow: '0 24px 48px rgba(0, 0, 0, 0.28)',
              border: '1px solid var(--border-color, #e2e8f0)',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ margin: 0, color: '#0A3B31', fontSize: '1.14rem', fontWeight: 800 }}>
                  ➕ Imputar Servicio al Convenio Semanal B2B
                </h3>
                <p style={{ margin: '3px 0 0', fontSize: '0.82rem', color: '#64748b' }}>
                  El servicio se agrupará automáticamente en la semana Lunes → Lunes correspondiente a su fecha.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNewWeeklyChargeModal(null)}
                style={{ background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '6px 10px', cursor: 'pointer', fontWeight: 700 }}
              >
                ✕
              </button>
            </div>

            <div style={{ display: 'grid', gap: '10px' }}>
              <div>
                <label style={{ fontSize: '0.78rem', fontWeight: 700, display: 'block', marginBottom: '4px' }}>
                  Seleccionar Empresa Existente (o escribir abajo)
                </label>
                <select
                  value={newWeeklyChargeModal.empresa_id || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    const foundBill = companiesBillingAdmin.find((c) => String(c.empresa_id) === String(val));
                    const foundEmp = empresas.find((emp) => String(emp.id) === String(val));
                    if (foundBill || foundEmp) {
                      setNewWeeklyChargeModal((p) => ({
                        ...p,
                        empresa_id: foundBill?.empresa_id || foundEmp?.id,
                        empresa_nombre: foundBill?.empresa_nombre || foundEmp?.nombre_empresa || '',
                        email: foundEmp?.email_facturacion || foundEmp?.email || foundBill?.contacto_email || '',
                        telefono: foundEmp?.telefono || foundBill?.contacto_telefono || '',
                      }));
                    }
                  }}
                  className="form-control"
                >
                  <option value="">-- Nueva o seleccionar agencia --</option>
                  {companiesBillingAdmin.map((c) => (
                    <option key={`wkc-${c.empresa_id}`} value={c.empresa_id}>
                      {c.empresa_nombre} ({c.empresa_id})
                    </option>
                  ))}
                  {empresas
                    .filter((emp) => !companiesBillingAdmin.some((c) => String(c.empresa_id) === String(emp.id)))
                    .map((emp) => (
                      <option key={`emp-${emp.id}`} value={emp.id}>
                        {emp.nombre_empresa} (Cuenta B2B)
                      </option>
                    ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '0.78rem', fontWeight: 700, display: 'block', marginBottom: '4px' }}>
                    Nombre Empresa *
                  </label>
                  <input
                    value={newWeeklyChargeModal.empresa_nombre || ''}
                    onChange={(e) => setNewWeeklyChargeModal((p) => ({ ...p, empresa_nombre: e.target.value }))}
                    className="form-control"
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.78rem', fontWeight: 700, display: 'block', marginBottom: '4px' }}>
                    Fecha de Operación *
                  </label>
                  <input
                    type="date"
                    value={newWeeklyChargeModal.fecha || ''}
                    onChange={(e) => setNewWeeklyChargeModal((p) => ({ ...p, fecha: e.target.value }))}
                    className="form-control"
                  />
                </div>
              </div>

              <div>
                <label style={{ fontSize: '0.78rem', fontWeight: 700, display: 'block', marginBottom: '4px' }}>
                  Servicio / Tour Ejecutado *
                </label>
                <input
                  value={newWeeklyChargeModal.servicio_titulo || ''}
                  onChange={(e) => setNewWeeklyChargeModal((p) => ({ ...p, servicio_titulo: e.target.value }))}
                  placeholder="Ej: Full Day Cajón del Maipo"
                  className="form-control"
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '0.78rem', fontWeight: 700, display: 'block', marginBottom: '4px' }}>
                    Guía Asignado
                  </label>
                  <input
                    value={newWeeklyChargeModal.guia_nombre || ''}
                    onChange={(e) => setNewWeeklyChargeModal((p) => ({ ...p, guia_nombre: e.target.value }))}
                    placeholder="Ej: Gabriel V."
                    className="form-control"
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.78rem', fontWeight: 700, display: 'block', marginBottom: '4px' }}>
                    Monto CLP *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    value={newWeeklyChargeModal.monto ?? 78000}
                    onChange={(e) => setNewWeeklyChargeModal((p) => ({ ...p, monto: Number(e.target.value || 0) }))}
                    className="form-control"
                  />
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '6px' }}>
              <button
                type="button"
                onClick={() => setNewWeeklyChargeModal(null)}
                style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer', fontWeight: 700 }}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={handleSaveManualWeeklyCharge}
                style={{ padding: '8px 16px', borderRadius: '8px', border: 'none', background: '#0E5B4C', color: '#fff', cursor: 'pointer', fontWeight: 800 }}
              >
                {loading ? 'Imputando...' : '✅ Imputar al Ciclo Semanal'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL VISOR DE COMPROBANTE B2B Y FACTURACIÓN SII */}
      {previewB2BReceiptModal && (() => {
        const pay = previewB2BReceiptModal.pay || previewB2BReceiptModal;
        const empRec = findEmpresaRecordForBilling(pay.empresa_id, pay.empresa_nombre);
        const billing = resolveEmpresaBillingSummary(pay, empRec);
        const tax = computeSiiTaxBreakdown(pay.monto_total, pay.tipo_dte_sii);
        const docUrl = pay.comprobante_url || pay.factura_sii_url || '';
        const isPdf = /\.pdf(\?|$)/i.test(docUrl);

        return (
          <div
            className="modal-backdrop"
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(15, 23, 42, 0.72)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 9997,
              padding: '16px',
            }}
          >
            <div
              style={{
                background: 'var(--panel-bg, #ffffff)',
                color: 'var(--text-main, #0f172a)',
                borderRadius: '18px',
                maxWidth: '820px',
                width: '100%',
                maxHeight: '92vh',
                overflowY: 'auto',
                padding: '22px 24px',
                boxShadow: '0 25px 60px rgba(0, 0, 0, 0.35)',
                border: '1px solid var(--border-color, #e2e8f0)',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
                <div>
                  <h3 style={{ margin: 0, color: '#0A3B31', fontSize: '1.16rem', fontWeight: 800 }}>
                    🧾 Visor de Comprobante B2B · {pay.empresa_nombre}
                  </h3>
                  <p style={{ margin: '3px 0 0', fontSize: '0.82rem', color: '#64748b' }}>
                    {pay.concepto} · {pay.metodo_pago} · Op/OC: <strong>{pay.numero_operacion || 'S/N'}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewB2BReceiptModal(null)}
                  style={{ background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '6px 12px', cursor: 'pointer', fontWeight: 800 }}
                >
                  Cerrar ✕
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '12px 14px', fontSize: '0.82rem' }}>
                <div>
                  <div><strong>Razón Social:</strong> {billing.razon_social}</div>
                  <div><strong>RUT:</strong> {billing.rut_empresa}</div>
                  <div><strong>Email DTE:</strong> {billing.email_facturacion}</div>
                </div>
                <div>
                  <div><strong>Total Pagado:</strong> <strong style={{ color: '#0E5B4C' }}>${tax.total.toLocaleString('es-CL')} CLP</strong></div>
                  <div><strong>Neto Ref.:</strong> ${tax.neto.toLocaleString('es-CL')} · <strong>{tax.isExenta ? 'Exento' : `IVA 19%: $${tax.iva.toLocaleString('es-CL')}`}</strong></div>
                  <div><strong>Factura SII:</strong> {pay.factura_sii_numero || 'Pendiente de emisión'}</div>
                </div>
              </div>

              {docUrl ? (
                <div style={{ background: '#0f172a', borderRadius: '12px', padding: '12px', textAlign: 'center' }}>
                  {isPdf ? (
                    <iframe
                      src={docUrl}
                      title="Documento Comprobante B2B"
                      style={{ width: '100%', height: '380px', border: 'none', borderRadius: '8px', background: '#fff' }}
                    />
                  ) : (
                    <img
                      src={docUrl}
                      alt={pay.comprobante_nombre || 'Comprobante B2B'}
                      style={{ maxWidth: '100%', maxHeight: '420px', borderRadius: '8px', objectFit: 'contain' }}
                    />
                  )}
                  <div style={{ marginTop: '10px', display: 'flex', justifyContent: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <a
                      href={docUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: '#93c5fd', fontSize: '0.8rem', fontWeight: 700, textDecoration: 'underline' }}
                    >
                      Abrir documento original en nueva pestaña ↗ ({pay.comprobante_nombre || 'archivo'})
                    </a>
                  </div>
                </div>
              ) : (
                <div style={{ padding: '2rem', textAlign: 'center', background: '#f8fafc', borderRadius: '12px', border: '1px dashed #cbd5e1', color: '#64748b' }}>
                  No hay archivo adjunto en este comprobante.
                </div>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'space-between', paddingTop: '8px', borderTop: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => handlePrintB2BPaymentVoucher(pay, empRec)}
                    style={{ background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', padding: '8px 13px', borderRadius: '9px', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }}
                  >
                    🧾 Imprimir Voucher / PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyCompanySiiBillingBlock(pay, empRec)}
                    style={{ background: '#f8fafc', color: '#0A3B31', border: '1px solid #cbd5e1', padding: '8px 13px', borderRadius: '9px', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }}
                  >
                    📋 Copiar Datos SII
                  </button>
                </div>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewB2BReceiptModal(null);
                      handleStartEditB2BPayment(pay, 'observado');
                    }}
                    style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca', padding: '8px 13px', borderRadius: '9px', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }}
                  >
                    ⚠️ Observar Comprobante
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewB2BReceiptModal(null);
                      handleStartEditB2BPayment(pay, 'pagado_verificado');
                    }}
                    style={{ background: '#16a34a', color: '#fff', border: 'none', padding: '8px 15px', borderRadius: '9px', fontWeight: 800, fontSize: '0.82rem', cursor: 'pointer' }}
                  >
                    ✅ Validar / Emitir Factura SII
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL PREVISUALIZACIÓN COMPLETA DE EXPERIENCIA DE TIENDA (/tienda/:id) */}
      {previewStoreServiceModal && (() => {
        const srv = previewStoreServiceModal;
        const coverImg = srv.foto_url || srv.imagen_portada || '/fondo-hero.webp';
        const galleryList = (
          Array.isArray(srv.galeria_fotos)
            ? srv.galeria_fotos
            : Array.isArray(srv.galeria)
              ? srv.galeria
              : []
        ).filter(Boolean);
        const allPhotos = Array.from(new Set([coverImg, ...galleryList].filter(Boolean)));
        const activePhoto = srv._activePhoto || allPhotos[0] || '/fondo-hero.webp';
        const comp = calculateStoreServiceCompleteness(srv);
        const tarifaGuia = Number(srv.tarifa_guia ?? srv.tarifa_liquida_guia ?? 0);
        const precioPublico = Number(srv.precio_publico || 0);
        const comisionClp = Math.max(0, precioPublico - tarifaGuia);
        const comisionPct =
          srv.comision_porcentaje ??
          srv.porcentaje_comision ??
          (tarifaGuia > 0 ? Math.round((comisionClp / tarifaGuia) * 100) : 0);
        const st = srv.estado || 'pendiente';

        return (
          <div
            className="modal-backdrop"
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(15, 23, 42, 0.7)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 9998,
              padding: '16px',
            }}
          >
            <div
              style={{
                background: 'var(--panel-bg, #ffffff)',
                color: 'var(--text-main, #0f172a)',
                borderRadius: '18px',
                maxWidth: '920px',
                width: '100%',
                maxHeight: '92vh',
                overflowY: 'auto',
                boxShadow: '0 25px 60px rgba(0, 0, 0, 0.35)',
                border: '1px solid var(--border-color, #e2e8f0)',
              }}
            >
              {/* HERO VISUAL ESTILO /tienda/:id */}
              <div
                style={{
                  position: 'relative',
                  minHeight: '240px',
                  backgroundImage: `linear-gradient(180deg, rgba(10,59,49,0.35) 0%, rgba(10,59,49,0.88) 100%), url(${activePhoto})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                  borderRadius: '18px 18px 0 0',
                  padding: '20px 24px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  color: '#ffffff',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                    <span style={{ background: 'rgba(255,255,255,0.2)', backdropFilter: 'blur(6px)', padding: '4px 10px', borderRadius: '999px', fontSize: '0.74rem', fontWeight: 700 }}>
                      {srv.categoria || 'Experiencia'}
                    </span>
                    <span style={{ background: 'rgba(255,255,255,0.2)', backdropFilter: 'blur(6px)', padding: '4px 10px', borderRadius: '999px', fontSize: '0.74rem', fontWeight: 700 }}>
                      📍 {srv.region || 'Chile'}
                    </span>
                    <span style={{ background: st === 'aprobado' ? '#16a34a' : st === 'correccion' ? '#d97706' : st === 'pausado' ? '#64748b' : '#ca8a04', padding: '4px 10px', borderRadius: '999px', fontSize: '0.74rem', fontWeight: 800, textTransform: 'uppercase' }}>
                      {st}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewStoreServiceModal(null)}
                    style={{
                      background: 'rgba(255,255,255,0.92)',
                      color: '#0f172a',
                      border: 'none',
                      borderRadius: '8px',
                      padding: '6px 12px',
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    Cerrar ✕
                  </button>
                </div>

                <div style={{ marginTop: '36px' }}>
                  <h2 style={{ margin: 0, fontSize: '1.45rem', fontWeight: 900, lineHeight: 1.25 }}>{srv.titulo}</h2>
                  {srv.subtitulo && (
                    <p style={{ margin: '6px 0 0', fontSize: '0.92rem', color: 'rgba(255,255,255,0.9)' }}>{srv.subtitulo}</p>
                  )}
                </div>
              </div>

              <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {/* GALERÍA INTERACTIVA */}
                {allPhotos.length > 1 && (
                  <div>
                    <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#64748b', display: 'block', marginBottom: '6px' }}>
                      Galería de la Experiencia ({allPhotos.length} fotos — clic para ampliar):
                    </span>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {allPhotos.map((imgUrl, idx) => (
                        <img
                          key={`modal-gal-${idx}`}
                          src={imgUrl}
                          alt={`Vista ${idx + 1}`}
                          onClick={() => setPreviewStoreServiceModal((p) => (p ? { ...p, _activePhoto: imgUrl } : null))}
                          style={{
                            width: '108px',
                            height: '72px',
                            objectFit: 'cover',
                            borderRadius: '9px',
                            border: activePhoto === imgUrl ? '2.5px solid #0E5B4C' : '1px solid #cbd5e1',
                            cursor: 'pointer',
                          }}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* CHIPS TÉCNICOS + ESTRUCTURA DE TARIFA */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                  <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '12px 14px' }}>
                    <span style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 700 }}>Ficha Operativa</span>
                    <div style={{ fontSize: '0.84rem', marginTop: '6px', display: 'grid', gap: '4px' }}>
                      <div><strong>Duración:</strong> {srv.duracion || 'Por definir'}</div>
                      <div><strong>Destino:</strong> {srv.destino_especifico || srv.region || 'Chile'}</div>
                      <div><strong>Modalidad:</strong> {srv.modalidad || 'Solo Guiado Profesional'}</div>
                      <div><strong>Dificultad:</strong> {srv.dificultad || 'Moderado'} · Máx {srv.cupo_maximo || srv.capacidad_max || 12} pax</div>
                      <div>
                        <strong>Idiomas:</strong>{' '}
                        {Array.isArray(srv.idiomas) && srv.idiomas.length > 0 ? srv.idiomas.join(', ') : srv.idiomasText || 'Español'}
                      </div>
                    </div>
                  </div>

                  <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '12px 14px' }}>
                    <span style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 700 }}>Guía Autor & Operador</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '8px' }}>
                      {srv.autor_foto && (
                        <img
                          src={srv.autor_foto}
                          alt={srv.autor_nombre_publico || 'Guía'}
                          style={{ width: '44px', height: '44px', borderRadius: '50%', objectFit: 'cover', border: '1px solid #cbd5e1' }}
                        />
                      )}
                      <div>
                        <div style={{ fontWeight: 800, fontSize: '0.92rem' }}>{srv.autor_nombre_publico || 'Guía Verificado'}</div>
                        <div style={{ fontSize: '0.78rem', color: '#0E5B4C', fontWeight: 700 }}>
                          {srv.autor_codigo || 'PRO'} · {srv.autor_nivel || 'Full'}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '2px' }}>
                          {srv.operador_tipo === 'otro_guia'
                            ? 'Operado por colega en red'
                            : srv.operador_tipo === 'equipo_red'
                              ? 'Operación Multi-Guía'
                              : srv.operador_tipo === 'colaborador'
                                ? 'Colaborador Validado'
                                : 'Operado directamente por el autor'}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '12px', padding: '12px 14px' }}>
                    <span style={{ fontSize: '0.74rem', color: '#065f46', fontWeight: 700 }}>Desglose Económico</span>
                    <div style={{ fontSize: '1.3rem', fontWeight: 900, color: '#0A3B31', marginTop: '6px' }}>
                      Tienda: ${precioPublico.toLocaleString('es-CL')} CLP
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#065f46', marginTop: '4px' }}>
                      Líquido Guía: <strong>${tarifaGuia.toLocaleString('es-CL')} CLP</strong>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#047857', marginTop: '2px' }}>
                      Margen Plataforma: {comisionPct}% (${comisionClp.toLocaleString('es-CL')} CLP)
                    </div>
                  </div>
                </div>

                {/* DIAGNÓSTICO DE CALIDAD DE FICHA */}
                <div style={{ background: comp.isReadyForSubmission ? '#f0fdf4' : '#fffbeb', border: `1px solid ${comp.isReadyForSubmission ? '#bbf7d0' : '#fde68a'}`, borderRadius: '12px', padding: '12px 14px' }}>
                  <strong style={{ fontSize: '0.84rem', color: '#0A3B31', display: 'block', marginBottom: '6px' }}>
                    Diagnóstico de Calidad Comercial: {comp.percent}% completado
                  </strong>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {comp.items.map((it) => (
                      <span
                        key={it.id}
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: '999px',
                          background: it.done ? '#dcfce7' : '#fee2e2',
                          color: it.done ? '#166534' : '#991b1b',
                        }}
                      >
                        {it.done ? '✅' : '⛔'} {it.label}
                      </span>
                    ))}
                  </div>
                </div>

                {/* NARRATIVA COMPLETA */}
                <div style={{ display: 'grid', gap: '10px' }}>
                  <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                    <strong style={{ fontSize: '0.82rem', color: '#0A3B31', display: 'block', marginBottom: '4px' }}>
                      Descripción Completa e Itinerario
                    </strong>
                    <p style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
                      {srv.descripcion || 'Sin descripción registrada.'}
                    </p>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '10px' }}>
                    <div style={{ background: '#f0fdf4', padding: '12px 14px', borderRadius: '12px', border: '1px solid #bbf7d0' }}>
                      <strong style={{ fontSize: '0.8rem', color: '#166534', display: 'block', marginBottom: '4px' }}>
                        ✅ Qué Incluye
                      </strong>
                      <p style={{ margin: 0, fontSize: '0.85rem', lineHeight: 1.5 }}>{srv.incluye || 'No especificado'}</p>
                    </div>
                    <div style={{ background: '#fef2f2', padding: '12px 14px', borderRadius: '12px', border: '1px solid #fecaca' }}>
                      <strong style={{ fontSize: '0.8rem', color: '#991b1b', display: 'block', marginBottom: '4px' }}>
                        ❌ Qué No Incluye
                      </strong>
                      <p style={{ margin: 0, fontSize: '0.85rem', lineHeight: 1.5 }}>{srv.no_incluye || 'No especificado'}</p>
                    </div>
                  </div>
                </div>

                {srv.observacion_admin && (
                  <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '12px', padding: '12px 14px', color: '#92400e', fontSize: '0.84rem', whiteSpace: 'pre-wrap' }}>
                    <strong style={{ display: 'block', marginBottom: '4px' }}>🔔 Observación enviada al Guía:</strong>
                    {srv.observacion_admin}
                  </div>
                )}

                {/* BARRA DE ACCIONES EN MODAL */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'space-between', paddingTop: '10px', borderTop: '1px solid #e2e8f0' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => window.open(`/tienda/${srv.id}`, '_blank', 'noopener,noreferrer')}
                      style={{ background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', padding: '8px 14px', borderRadius: '9px', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      <ExternalLink size={15} /> Abrir en /tienda/{srv.id}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRequestStoreServiceCorrectionAdmin(srv)}
                      style={{ background: '#fffbeb', color: '#b45309', border: '1px solid #fcd34d', padding: '8px 14px', borderRadius: '9px', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      <Bell size={15} /> Enviar Correcciones
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewStoreServiceModal(null);
                        handleStartEditStoreService(srv);
                      }}
                      style={{ background: '#f8fafc', color: '#0A3B31', border: '1px solid #cbd5e1', padding: '8px 14px', borderRadius: '9px', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      <Edit size={15} /> Editar Experiencia
                    </button>
                  </div>

                  <div style={{ display: 'flex', gap: '8px' }}>
                    {st === 'aprobado' ? (
                      <button
                        type="button"
                        onClick={() => handleTogglePauseStoreService(srv)}
                        style={{ background: '#f1f5f9', color: '#334155', border: '1px solid #cbd5e1', padding: '8px 14px', borderRadius: '9px', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                      >
                        <Pause size={15} /> Pausar en Tienda
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          st === 'pausado'
                            ? handleTogglePauseStoreService(srv)
                            : handleModerateStoreService(srv.id, 'aprobado')
                        }
                        style={{ background: '#0E5B4C', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: '9px', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                      >
                        <Check size={15} /> {st === 'pausado' ? 'Reactivar en Tienda' : 'Aprobar y Publicar'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL INTELIGENTE DE CORRECCIONES, FALTANTES Y RECOMENDACIONES AL GUÍA */}
      {correctionModal && (
        <div
          className="modal-backdrop"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000,
            padding: '16px',
          }}
        >
          <div
            style={{
              background: 'var(--panel-bg, #ffffff)',
              borderRadius: '16px',
              maxWidth: '720px',
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: '24px',
              boxShadow: '0 25px 50px rgba(0, 0, 0, 0.25)',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
              <div>
                <h3 style={{ margin: 0, color: '#0A3B31', fontSize: '1.18rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Bell size={20} color="#d97706" /> Enviar Recomendaciones / Faltantes a {correctionModal.fullName}
                </h3>
                <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: '#64748b' }}>
                  {correctionModal.table === 'empresas'
                    ? 'Se enviará este resumen directamente al Chat de Soporte B2B del cliente y a su correo corporativo registrado.'
                    : correctionModal.table === 'servicios_tienda'
                      ? 'Se actualizará la experiencia a "En Corrección" y el guía recibirá las indicaciones en Mi Panel Social, Chat de Soporte y Email.'
                      : 'El usuario verá este aviso destacado apenas entre a su Panel del Guía para corregir o mejorar su perfil.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCorrectionModal(null)}
                style={{ background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '6px 10px', cursor: 'pointer', fontWeight: 700 }}
              >
                ✕
              </button>
            </div>

            {/* RESUMEN AUTOMÁTICO DE COMPLETITUD */}
            <div
              style={{
                padding: '12px 14px',
                borderRadius: '12px',
                background: correctionModal.comp.isReadyForSubmission ? '#ecfdf5' : '#fffbeb',
                border: `1px solid ${correctionModal.comp.isReadyForSubmission ? '#86efac' : '#fde68a'}`,
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <strong style={{ fontSize: '0.86rem', color: '#0A3B31' }}>
                  {correctionModal.table === 'empresas'
                    ? `Estado actual ficha B2B & SII: ${correctionModal.comp.percent}% completado`
                    : correctionModal.table === 'servicios_tienda'
                      ? `Calidad de la Experiencia en /tienda: ${correctionModal.comp.percent}% completado`
                      : `Estado actual del perfil: ${correctionModal.comp.percent}% completado`}
                </strong>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {correctionModal.expSum && (
                    <span className={`doc-badge ${correctionModal.expSum.status === 'expired' ? 'doc-badge-expired' : correctionModal.expSum.status === 'expiring' ? 'doc-badge-warning' : 'doc-badge-valid'}`}>
                      Docs: {correctionModal.expSum.label}
                    </span>
                  )}
                  {correctionModal.conSum && (
                    <span className={`doc-badge ${correctionModal.conSum.badgeClass}`}>
                      Contrato: {correctionModal.conSum.label}
                    </span>
                  )}
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {correctionModal.comp.items.map((it) => (
                  <span
                    key={it.id}
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: '999px',
                      background: it.done ? '#dcfce7' : '#fee2e2',
                      color: it.done ? '#166534' : '#991b1b',
                    }}
                  >
                    {it.done ? '✅' : '⛔ Falta:'} {it.label}
                  </span>
                ))}
              </div>
            </div>

            {/* CHECKLIST DE RECOMENDACIONES Y MEJORAS */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '8px', flexWrap: 'wrap' }}>
                <strong style={{ fontSize: '0.86rem', color: '#0A3B31' }}>
                  Marca qué debe corregir, completar o mejorar:
                </strong>
                <button
                  type="button"
                  onClick={() => {
                    const checked = correctionModal.options.filter((o) => o.selected).map((o) => o.label);
                    setCorrectionModal((prev) => ({
                      ...prev,
                      noteText: buildCorrectionMessage(
                        checked,
                        prev.table === 'empresas'
                          ? prev.fullName
                          : prev.table === 'servicios_tienda'
                            ? (prev.recipientShortName || prev.fullName)
                            : (prev.record.nombres || prev.fullName),
                        prev.table === 'empresas',
                        prev.serviceTitle || ''
                      ),
                    }));
                  }}
                  className="admin-quick-pill"
                >
                  ✨ Regenerar mensaje según puntos marcados
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '8px', maxHeight: '210px', overflowY: 'auto', padding: '4px 2px' }}>
                {correctionModal.options.map((opt, idx) => (
                  <label
                    key={opt.id}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '8px',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: `1px solid ${opt.selected ? '#0E5B4C' : '#e2e8f0'}`,
                      background: opt.selected ? '#ecfdf5' : opt.detected ? '#fffbeb' : '#f8fafc',
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(opt.selected)}
                      onChange={() => {
                        setCorrectionModal((prev) => {
                          const nextOpts = prev.options.map((o, i) =>
                            i === idx ? { ...o, selected: !o.selected } : o
                          );
                          const selectedLabels = nextOpts.filter((o) => o.selected).map((o) => o.label);
                          const isEmp = prev.table === 'empresas';
                          const recName = isEmp
                            ? prev.fullName
                            : prev.table === 'servicios_tienda'
                              ? (prev.recipientShortName || prev.fullName)
                              : (prev.record.nombres || prev.fullName);
                          return {
                            ...prev,
                            options: nextOpts,
                            noteText: buildCorrectionMessage(
                              selectedLabels,
                              recName,
                              isEmp,
                              prev.serviceTitle || ''
                            ),
                          };
                        });
                      }}
                      style={{ marginTop: '2px', accentColor: '#0E5B4C' }}
                    />
                    <span style={{ color: '#1e293b', lineHeight: 1.35 }}>
                      {opt.detected && (
                        <strong style={{ color: '#b45309', display: 'block', fontSize: '0.7rem' }}>
                          ⚠️ Detectado en su ficha:
                        </strong>
                      )}
                      {opt.label}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* MENSAJE FINAL QUE VERÁ EL USUARIO */}
            <div>
              <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 800, color: '#0A3B31', marginBottom: '6px' }}>
                {correctionModal.table === 'empresas'
                  ? 'Mensaje a enviar por Chat de Soporte y Email:'
                  : correctionModal.table === 'servicios_tienda'
                    ? 'Observación de corrección que verá el guía en su experiencia y chat:'
                    : 'Mensaje final que verá el usuario en su Panel:'}
              </label>
              <textarea
                rows={6}
                value={correctionModal.noteText}
                onChange={(e) => setCorrectionModal((prev) => ({ ...prev, noteText: e.target.value }))}
                className="form-control"
                style={{ width: '100%', fontSize: '0.86rem', lineHeight: 1.5 }}
                placeholder="Escribe aquí tus observaciones o marca opciones arriba..."
              />
            </div>

            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setCorrectionModal(null)}
                style={{ padding: '9px 16px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer', fontWeight: 700 }}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={handleSendCorrectionModal}
                style={{ padding: '9px 18px', borderRadius: '8px', border: 'none', background: '#d97706', color: '#fff', cursor: 'pointer', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <Bell size={15} />{' '}
                {loading
                  ? 'Enviando...'
                  : correctionModal.table === 'empresas'
                    ? 'Enviar a Empresa (Chat y Email)'
                    : correctionModal.table === 'servicios_tienda'
                      ? 'Enviar Corrección de Experiencia'
                      : 'Enviar Recomendaciones al Guía'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
