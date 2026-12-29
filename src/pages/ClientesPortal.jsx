import React, { useState, useEffect, Suspense } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../services/supabase';
import {
  Search,
  Calendar,
  Globe,
  CheckCircle,
  Clock,
  Building,
  LogOut,
  XCircle,
  Trash2,
  Eye,
  RefreshCw,
  Shield,
  Star,
  MessageSquare,
  CreditCard,
  FileText,
  AlertTriangle,
  Plus,
  ShoppingBag,
  Users,
  MapPin,
  Printer,
  ExternalLink,
} from 'lucide-react';
import PanelShell from '../components/PanelShell';
import { printServiceOrderPdf } from '../utils/printDocument';
import {
  getUnifiedSession,
  clearUnifiedSession,
  saveUnifiedSession,
  unifiedLogin,
} from '../services/authService';
import {
  PUBLIC_GUIDE_COLUMNS,
  PUBLIC_GUIDE_FALLBACK_COLUMNS,
  PUBLIC_STUDENT_FALLBACK_COLUMNS,
  formatProtectedGuideName,
  getOfficialGuideCode,
  fetchStoreServices,
} from '../services/profileService';
import {
  ensureOperationChat,
  ensureSupportChat,
  fetchChatsForActor,
  fetchUnreadCountsByChat,
} from '../services/chatService';
import {
  getSuggestedTariffByLevel,
  getPlatformPaymentConfig,
  uploadOperationsDocument,
  getServiceOrderMeta,
  saveServiceOrderMeta,
  getDemoReservationsForCompanyOrGuide,
  requestProtectedCancellation48h,
  fetchB2BPayments,
  createB2BPaymentReceipt,
  fetchOpenShifts,
  createOpenShift,
  assignOpenShiftGuide,
  getFavoriteGuides,
  toggleFavoriteGuide,
  getCompanyTourTemplates,
  saveCompanyTourTemplate,
  getCompanyBillingProfile,
  saveCompanyBillingProfile,
  buildGoogleCalendarUrl,
} from '../services/operationsService';
import {
  getSolicitudesForCompany,
  syncSolicitudesFromSupabase,
  isCompanyBlocked,
  getCompanyStatements,
  answerCounterOffer,
  cancelSolicitud,
  ESTADO_LABEL,
  formatCLP,
  formatFechaLarga,
} from '../services/marketplaceService';
import { buildPaymentRef } from '../services/paymentService';
import WebpayPayButton from '../components/WebpayPayButton';
import { checkCompanyMigrationStatus } from '../services/migrationService';
import SEOHead from '../components/SEOHead';
import './ClientesPortal.css';

const GuideCredential = React.lazy(() => import('../components/GuideCredential'));
const PerfilGuiaPublico = React.lazy(() => import('./PerfilGuiaPublico'));
const LegacyCompanyMigrationModal = React.lazy(() =>
  import('../components/LegacyCompanyMigrationModal')
);
const EmpresaPagosSection = React.lazy(() =>
  import('../components/clientes/EmpresaPagosSection')
);
const EmpresaTurnosSection = React.lazy(() =>
  import('../components/clientes/EmpresaTurnosSection')
);
const EmpresaEjecutadosSection = React.lazy(() =>
  import('../components/clientes/EmpresaEjecutadosSection')
);
const EmpresaMensajesSection = React.lazy(() =>
  import('../components/clientes/EmpresaMensajesSection')
);
const EmpresaContratoSection = React.lazy(() =>
  import('../components/clientes/EmpresaContratoSection')
);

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
  'Magallanes y Antártica Chilena',
];

const DEMO_AVAILABLE_BLOCKS = [
  {
    id: 'demo-avail-201',
    guia_id: 'demo-guia-pro-01',
    fecha: new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0],
    estado: 'disponible',
    guias: {
      id: 'demo-guia-pro-01',
      nombre: 'Matías Valdivia',
      email: 'guia.prueba@guiaalacarta.cl',
      foto_url: '/logo.webp',
      idiomas: ['Español', 'Inglés', 'Portugués'],
      nivel: 'senior',
      biografia:
        'Guía de montaña y naturaleza con más de 8 años liderando expediciones en la Cordillera de los Andes, Cajón del Maipo y Patagonia.',
      titular_profesional: 'Guía Senior de Montaña & Enoturismo · Certificado WFR + SERNATUR',
      anos_experiencia: 8,
      regiones_operacion: ['Metropolitana', 'Valparaíso', 'Los Lagos'],
      tipos_guia: ['Guía de Montaña / Trekking', 'Guía Enoturístico (Vinos)', 'Guía Cultural y Patrimonial'],
      registro_sernatur: 'vigente',
      curso_wfr: 'vigente',
    },
  },
  {
    id: 'demo-avail-202',
    guia_id: 'demo-guia-pro-01',
    fecha: new Date(Date.now() + 4 * 86400000).toISOString().split('T')[0],
    estado: 'disponible',
    guias: {
      id: 'demo-guia-pro-01',
      nombre: 'Matías Valdivia',
      email: 'guia.prueba@guiaalacarta.cl',
      foto_url: '/logo.webp',
      idiomas: ['Español', 'Inglés', 'Portugués'],
      nivel: 'senior',
      biografia:
        'Guía de montaña y naturaleza con más de 8 años liderando expediciones en la Cordillera de los Andes, Cajón del Maipo y Patagonia.',
      titular_profesional: 'Guía Senior de Montaña & Enoturismo · Certificado WFR + SERNATUR',
      anos_experiencia: 8,
      regiones_operacion: ['Metropolitana', 'Valparaíso', 'Los Lagos'],
      tipos_guia: ['Guía de Montaña / Trekking', 'Guía Enoturístico (Vinos)'],
      registro_sernatur: 'vigente',
      curso_wfr: 'vigente',
    },
  },
  {
    id: 'demo-avail-203',
    guia_id: 'demo-guia-pro-02',
    fecha: new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0],
    estado: 'disponible',
    guias: {
      id: 'demo-guia-pro-02',
      nombre: 'Camila Rojas',
      email: 'camila.demo@guiaalacarta.cl',
      foto_url: '/logo.webp',
      idiomas: ['Español', 'Inglés', 'Francés'],
      nivel: 'full',
      biografia:
        'Especialista en patrimonio histórico de Santiago, Valparaíso y rutas vitivinícolas de Casablanca y Colchagua.',
      titular_profesional: 'Guía Cultural Trilingüe & Sommelier de Terreno',
      anos_experiencia: 5,
      regiones_operacion: ['Metropolitana', 'Valparaíso', "O'Higgins"],
      tipos_guia: ['Guía Cultural y Patrimonial', 'Guía Enoturístico (Vinos)', 'Tour Leader / Coordinador'],
      registro_sernatur: 'vigente',
      curso_wfr: 'primeros_auxilios_basico',
    },
  },
  {
    id: 'demo-avail-204',
    guia_id: 'demo-est-01',
    fecha: new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0],
    estado: 'disponible',
    guias: {
      id: 'demo-est-01',
      nombre: 'Lucas Morales',
      email: 'lucas.junior@guiaalacarta.cl',
      foto_url: '/logo.webp',
      idiomas: ['Español', 'Inglés'],
      nivel: 'junior',
      rol_usuario: 'estudiante',
      biografia:
        'Estudiante de último año de Administración en Ecoturismo. Experiencia en recepción aeroportuaria SCL, check-in hotelero y asistencia de grupos.',
      titular_profesional: 'Asistente Operativo B2B · Red Junior Certificada',
      anos_experiencia: 2,
      regiones_operacion: ['Metropolitana'],
      tipos_guia: ['Recepción Aeropuerto / Transfer / Check-in'],
      registro_sernatur: 'en_tramite',
      curso_wfr: 'primeros_auxilios_basico',
    },
  },
];

const ClientesPortal = () => {
  const navigate = useNavigate();

  // --- ESTADOS DE AUTENTICACIÓN ---
  const [empresaUser, setEmpresaUser] = useState(null);
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [loadingAuth, setLoadingAuth] = useState(false);

  // --- NAVEGACIÓN PRINCIPAL ---
  const [activeTab, setActiveTab] = useState('buscar'); // buscar | mis-reservas | pagos | turnos-sos | ejecutados | mensajes | perfil-empresa

  // --- DATOS DE DISPONIBILIDAD, TIENDA Y RESERVAS ---
  const [disponibilidades, setDisponibilidades] = useState([]);
  const [storeServices, setStoreServices] = useState([]);
  const [misReservas, setMisReservas] = useState([]);
  const [loadingData, setLoadingData] = useState(false);
  const [companyMigrationModalOpen, setCompanyMigrationModalOpen] = useState(false);
  const [companyMigrationStatus, setCompanyMigrationStatus] = useState(null);
  const [solicitudesMarketplace, setSolicitudesMarketplace] = useState([]);
  const [statementsSemanales, setStatementsSemanales] = useState([]);
  const [companyBlockInfo, setCompanyBlockInfo] = useState({ blocked: false, vencidos: [], deudaVencida: 0, statements: [] });
  const [expandedStatementWeek, setExpandedStatementWeek] = useState(null);

  // --- FILTROS BUSCADOR OPERATIVO (PASO 5 EXTENDIDO) ---
  const [filtroFecha, setFiltroFecha] = useState('');
  const [filtroRegion, setFiltroRegion] = useState('');
  const [filtroIdioma, setFiltroIdioma] = useState('todos');
  const [filtroNivel, setFiltroNivel] = useState('todos');
  const [filtroEspecialidad, setFiltroEspecialidad] = useState('todos');
  const [filtroSernatur, setFiltroSernatur] = useState(false);
  const [filtroWfr, setFiltroWfr] = useState(false);

  // --- FILTROS SECCIÓN SERVICIOS TIENDA B2B ---
  const [tiendaSearch, setTiendaSearch] = useState('');
  const [tiendaCategoria, setTiendaCategoria] = useState('todas');
  const [tiendaRegion, setTiendaRegion] = useState('todas');
  const [tiendaIdioma, setTiendaIdioma] = useState('todos');
  const [selectedStoreServiceModal, setSelectedStoreServiceModal] = useState(null);
  const [filtroBusqueda, setFiltroBusqueda] = useState('');
  const [soloFavoritos, setSoloFavoritos] = useState(false);
  const [favoriteGuideIds, setFavoriteGuideIds] = useState([]);

  // --- CARRITO MULTI-RESERVA (SELECCIÓN MÚLTIPLE DE BLOQUES) ---
  const [selectedCartItems, setSelectedCartItems] = useState([]);

  // --- MODAL DE PERFIL / CREDENCIAL DEL GUÍA ---
  const [selectedGuideForCredential, setSelectedGuideForCredential] = useState(null);
  const [profileViewType, setProfileViewType] = useState('perfil'); // perfil | credencial

  // --- MODAL DE RESERVA + BRIEFING DIGITAL + PLANTILLAS ---
  const [bookingModal, setBookingModal] = useState(null); // { items: [...], isEdit: false, reservationId: null }
  const [tourTemplates, setTourTemplates] = useState([]);
  const [briefingForm, setBriefingForm] = useState({
    nombre_servicio: '',
    hora_citacion: '08:30',
    punto_encuentro: '',
    cantidad_pax: 10,
    idioma_operacion: 'Español',
    datos_transporte: '',
    observaciones_operativas: '',
    guardar_como_plantilla: false,
    nombre_nueva_plantilla: '',
  });
  const [bookingLoading, setBookingLoading] = useState(false);

  // --- MODAL DE VOUCHER / ORDEN DE SERVICIO IMPRIMIBLE ---
  const [voucherModal, setVoucherModal] = useState(null);

  // --- MODAL DE CANCELACIÓN PROTEGIDA (<48H) ---
  const [cancelModal, setCancelModal] = useState(null);
  const [cancelMotivo, setCancelMotivo] = useState('');

  // --- SECCIÓN PAGOS, COMPROBANTES Y FACTURACIÓN ---
  const [pagosB2B, setPagosB2B] = useState([]);
  const [paymentConfig, setPaymentConfig] = useState(getPlatformPaymentConfig());
  const [copiedBankData, setCopiedBankData] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedReservaIdsForPay, setSelectedReservaIdsForPay] = useState([]);
  const [pagosSubTab, setPagosSubTab] = useState('pagos'); // 'pagos' | 'facturacion'
  const [paymentForm, setPaymentForm] = useState({
    metodo_pago: 'Transferencia Bancaria',
    numero_operacion: '',
    concepto: '',
    monto_total: 0,
    notas_empresa: '',
    comprobante_file: null,
  });
  const [submittingPayment, setSubmittingPayment] = useState(false);

  // --- SECCIÓN TURNOS ABIERTOS / GUÍA SOS (<12H) ---
  const [openShifts, setOpenShifts] = useState([]);
  const [shiftForm, setShiftForm] = useState({
    titulo_servicio: '',
    fecha_servicio: new Date(Date.now() + 86400000).toISOString().split('T')[0],
    hora_citacion: '08:00',
    punto_encuentro: '',
    region: 'Metropolitana',
    idioma_requerido: 'Inglés',
    nivel_requerido: 'Full',
    cantidad_pax: 12,
    tarifa_ofrecida: 78000,
    es_sos: true,
    descripcion_operativa: '',
  });
  const [submittingShift, setSubmittingShift] = useState(false);

  // --- PERFIL DE FACTURACIÓN DE EMPRESA ---
  const [companyBilling, setCompanyBilling] = useState({});
  const [savingBilling, setSavingBilling] = useState(false);

  // --- IDENTIFICACIÓN INTERNA DE OPERADORES (MULTI-USUARIO EN MISMA CUENTA EMPRESA) ---
  const [teamOperators, setTeamOperators] = useState([]);
  const [activeOperator, setActiveOperator] = useState(null);
  const [operatorModalOpen, setOperatorModalOpen] = useState(false);
  const [newOperatorForm, setNewOperatorForm] = useState({
    nombre_completo: '',
    cargo: 'Operaciones',
    email_contacto: '',
    pin_acceso: '',
  });
  const [savingOperator, setSavingOperator] = useState(false);
  const [showAddOperatorForm, setShowAddOperatorForm] = useState(false);
  const [pendingPinOperator, setPendingPinOperator] = useState(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const DEMO_DEFAULT_OPERATORS = [
    { id: 'demo-op-1', nombre_completo: 'Camila Soto', cargo: 'Coordinación Operaciones', email_contacto: 'camila@agencia.cl', pin_acceso: '1111' },
    { id: 'demo-op-2', nombre_completo: 'Diego Paredes', cargo: 'Reservas & Tráfico', email_contacto: 'diego@agencia.cl', pin_acceso: '2222' },
    { id: 'demo-op-3', nombre_completo: 'Andrea Muñoz', cargo: 'Administración y Pagos', email_contacto: 'andrea@agencia.cl', pin_acceso: '3333' },
  ];

  const loadCompanyOperators = async (emp) => {
    if (!emp?.id) return;
    const isDemo = String(emp.id).startsWith('demo-');
    const listKey = `gac_empresa_operators_${emp.id}`;
    const activeKey = `gac_empresa_active_operator_${emp.id}`;

    let list = [];
    if (!isDemo) {
      try {
        const { data, error } = await supabase
          .from('empresa_usuarios')
          .select('*')
          .eq('empresa_id', emp.id)
          .eq('activo', true)
          .order('created_at', { ascending: true });
        if (!error && Array.isArray(data)) {
          list = data;
          try {
            localStorage.setItem(listKey, JSON.stringify(list));
          } catch {
            // ignore
          }
        }
      } catch {
        // fallback to localStorage below
      }
    }

    if (list.length === 0) {
      try {
        const raw = localStorage.getItem(listKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) list = parsed;
        }
      } catch {
        // ignore
      }
    }

    if (isDemo) {
      if (list.length === 0) {
        list = DEMO_DEFAULT_OPERATORS;
      } else {
        list = list.map((op) => {
          const def = DEMO_DEFAULT_OPERATORS.find((d) => d.id === op.id);
          return def && !op.pin_acceso ? { ...op, pin_acceso: def.pin_acceso } : op;
        });
      }
      try {
        localStorage.setItem(listKey, JSON.stringify(list));
      } catch {
        // ignore
      }
    }

    setTeamOperators(list);

    let savedActive = null;
    try {
      const rawActive = localStorage.getItem(activeKey);
      if (rawActive) {
        const parsedActive = JSON.parse(rawActive);
        if (parsedActive?.id) {
          savedActive = list.find((o) => String(o.id) === String(parsedActive.id)) || parsedActive;
        }
      }
    } catch {
      // ignore
    }

    if (savedActive) {
      setActiveOperator(savedActive);
    } else {
      if (list.length === 0) setShowAddOperatorForm(true);
      setOperatorModalOpen(true);
    }
  };

  const handleSelectOperator = (op) => {
    if (!empresaUser?.id) return;
    setActiveOperator(op);
    setPendingPinOperator(null);
    setPinInput('');
    setPinError('');
    try {
      localStorage.setItem(`gac_empresa_active_operator_${empresaUser.id}`, JSON.stringify(op));
    } catch {
      // ignore
    }
    setOperatorModalOpen(false);
  };

  const handleRequestOperatorSelect = (op) => {
    if (activeOperator && String(activeOperator.id) === String(op.id)) {
      setOperatorModalOpen(false);
      return;
    }
    if (op.pin_acceso) {
      setPendingPinOperator(op);
      setPinInput('');
      setPinError('');
      return;
    }
    handleSelectOperator(op);
  };

  const handleVerifyOperatorPin = (e) => {
    e.preventDefault();
    if (!pendingPinOperator) return;
    if (pinInput.trim() === String(pendingPinOperator.pin_acceso || '').trim()) {
      handleSelectOperator(pendingPinOperator);
    } else {
      setPinError('PIN incorrecto. Verifica e intenta nuevamente.');
    }
  };

  const handleCreateOperator = async (e) => {
    e.preventDefault();
    if (!empresaUser?.id || !newOperatorForm.nombre_completo.trim()) return;
    const cleanPin = String(newOperatorForm.pin_acceso || '').replace(/\D/g, '').slice(0, 4);
    if (newOperatorForm.pin_acceso && cleanPin.length !== 4) {
      alert('El PIN debe tener exactamente 4 dígitos numéricos (o déjalo vacío si no deseas PIN).');
      return;
    }
    setSavingOperator(true);
    const isDemo = String(empresaUser.id).startsWith('demo-');
    const listKey = `gac_empresa_operators_${empresaUser.id}`;

    try {
      let created = {
        id: `op-${Date.now()}`,
        empresa_id: empresaUser.id,
        nombre_completo: newOperatorForm.nombre_completo.trim(),
        cargo: (newOperatorForm.cargo || 'Operaciones').trim(),
        email_contacto: newOperatorForm.email_contacto.trim(),
        pin_acceso: cleanPin || null,
        activo: true,
      };

      if (!isDemo) {
        try {
          const { data, error } = await supabase
            .from('empresa_usuarios')
            .insert({
              empresa_id: empresaUser.id,
              nombre_completo: created.nombre_completo,
              cargo: created.cargo,
              email_contacto: created.email_contacto || null,
              pin_acceso: created.pin_acceso,
            })
            .select()
            .single();
          if (!error && data) created = data;
        } catch {
          // fallback to local list
        }
      }

      const nextList = [...teamOperators, created];
      setTeamOperators(nextList);
      try {
        localStorage.setItem(listKey, JSON.stringify(nextList));
      } catch {
        // ignore
      }
      setNewOperatorForm({ nombre_completo: '', cargo: 'Operaciones', email_contacto: '', pin_acceso: '' });
      handleSelectOperator(created);
    } finally {
      setSavingOperator(false);
    }
  };

  const handleRemoveOperator = async (opId) => {
    if (!empresaUser?.id || !window.confirm('¿Quitar este usuario del equipo de la empresa?')) return;
    const isDemo = String(empresaUser.id).startsWith('demo-');
    const listKey = `gac_empresa_operators_${empresaUser.id}`;
    if (!isDemo && !String(opId).startsWith('op-')) {
      try {
        await supabase.from('empresa_usuarios').update({ activo: false }).eq('id', opId);
      } catch {
        // ignore
      }
    }
    const nextList = teamOperators.filter((o) => String(o.id) !== String(opId));
    setTeamOperators(nextList);
    try {
      localStorage.setItem(listKey, JSON.stringify(nextList));
    } catch {
      // ignore
    }
    if (activeOperator && String(activeOperator.id) === String(opId)) {
      setActiveOperator(null);
      try {
        localStorage.removeItem(`gac_empresa_active_operator_${empresaUser.id}`);
      } catch {
        // ignore
      }
    }
  };

  const handleClearActiveOperator = () => {
    if (!empresaUser?.id) return;
    setActiveOperator(null);
    try {
      localStorage.removeItem(`gac_empresa_active_operator_${empresaUser.id}`);
    } catch {
      // ignore
    }
    setOperatorModalOpen(true);
  };

  // --- EVALUACIONES DE SERVICIOS EJECUTADOS ---
  const [evaluacionesB2B, setEvaluacionesB2B] = useState({});

  // --- MENSAJERÍA HERMÉTICA B2B ---
  const [activeChatChannel, setActiveChatChannel] = useState('ADMIN');
  const [empresaChats, setEmpresaChats] = useState([]);
  const [chatUnreadByRoom, setChatUnreadByRoom] = useState({});
  const [activeChatRoom, setActiveChatRoom] = useState(null);
  const [loadingChatRoom, setLoadingChatRoom] = useState(false);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);

  const handleAcceptCounterOffer = async (solId) => {
    try {
      await answerCounterOffer(solId, true);
      await fetchPortalData();
      alert('✅ Contraoferta aceptada. El servicio quedó confirmado para la nueva fecha.');
    } catch (err) {
      alert(err.message || 'Error al aceptar contraoferta');
    }
  };

  const handleRejectCounterOffer = async (solId) => {
    if (!window.confirm('¿Deseas rechazar la fecha alternativa propuesta por el guía?')) return;
    try {
      await answerCounterOffer(solId, false);
      await fetchPortalData();
      alert('Contraoferta rechazada. La solicitud fue cancelada.');
    } catch (err) {
      alert(err.message || 'Error al rechazar contraoferta');
    }
  };

  const handleCancelMarketplaceSolicitud = async (solId) => {
    const motivo = window.prompt('Indica el motivo de la cancelación:');
    if (motivo === null) return;
    try {
      await cancelSolicitud(solId, { actor: empresaUser?.nombre_empresa || 'Empresa', motivo });
      await fetchPortalData();
      alert('Solicitud cancelada.');
    } catch (err) {
      alert(err.message || 'Error al cancelar solicitud');
    }
  };

  // =========================================================================
  // INICIALIZACIÓN Y SESIÓN
  // =========================================================================

  useEffect(() => {
    const unified = getUnifiedSession();
    if (unified && unified.role === 'empresa') {
      setEmpresaUser(unified.raw || unified);
      return;
    }

    const savedSession = localStorage.getItem('b2b_empresa_session');
    if (savedSession) {
      try {
        setEmpresaUser(JSON.parse(savedSession));
      } catch {
        localStorage.removeItem('b2b_empresa_session');
      }
    }
  }, []);

  useEffect(() => {
    if (empresaUser) {
      setFavoriteGuideIds(getFavoriteGuides(empresaUser.id));
      setTourTemplates(getCompanyTourTemplates(empresaUser.id));
      setCompanyBilling(getCompanyBillingProfile(empresaUser.id, empresaUser));
      setPaymentConfig(getPlatformPaymentConfig());
      try {
        setCompanyMigrationStatus(checkCompanyMigrationStatus(empresaUser));
      } catch (eMig) {
        console.warn('Error verificando migración empresa:', eMig);
      }
      fetchPortalData();
      refreshEmpresaChats();

      if (String(empresaUser.id).startsWith('demo-')) return;

      const chatChannel = supabase
        .channel(`empresa-chats-badge-${empresaUser.id}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'chat_mensajes' },
          () => {
            refreshEmpresaChats();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(chatChannel);
      };
    }
  }, [empresaUser]);

  useEffect(() => {
    const syncPaymentConfig = () => {
      setPaymentConfig(getPlatformPaymentConfig());
    };
    window.addEventListener('gac_payment_config_updated', syncPaymentConfig);
    window.addEventListener('storage', syncPaymentConfig);
    return () => {
      window.removeEventListener('gac_payment_config_updated', syncPaymentConfig);
      window.removeEventListener('storage', syncPaymentConfig);
    };
  }, []);

  useEffect(() => {
    if (empresaUser?.id) {
      loadCompanyOperators(empresaUser);
    }
  }, [empresaUser?.id]);

  const refreshEmpresaChats = async () => {
    if (!empresaUser) return;
    try {
      const rooms = await fetchChatsForActor({
        role: 'empresa',
        actorId: String(empresaUser.id),
      });
      setEmpresaChats(rooms);
      const counts = await fetchUnreadCountsByChat({
        role: 'empresa',
        chatIds: rooms.map((r) => r.id),
      });
      setChatUnreadByRoom(counts);
      const total = Object.values(counts).reduce((acc, val) => acc + val, 0);
      setUnreadMessagesCount(total);
    } catch (err) {
      console.error('Error buscando no leídos B2B:', err);
    }
  };

  const DEMO_GUIDE_CHAT_ITEMS = [
    {
      id: 'demo-chat-guia-1',
      nombre: 'Benjamín Morales',
      codigo_guia: 'PRO:001BM',
      tipo_guia: 'guia',
      nombre_servicio: 'Trekking Embalse El Yeso & Termas',
      fecha: new Date(Date.now() + 86400000).toISOString().split('T')[0],
      demoPreview: 'Equipo de montaña y botiquín WFR listos para las 07:30.',
    },
    {
      id: 'demo-chat-guia-2',
      nombre: 'Catalina Rojas',
      codigo_guia: 'PRO:014CR',
      tipo_guia: 'guia',
      nombre_servicio: 'Ruta Enoturismo Valle de Casablanca',
      fecha: new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0],
      demoPreview: 'Confirmada degustación en Viña Indómita para 14 pax.',
    },
    {
      id: 'demo-chat-guia-3',
      nombre: 'Matías Fuentes',
      codigo_guia: 'PRO:DEMO1',
      tipo_guia: 'guia',
      nombre_servicio: 'City Tour Patrimonial Santiago',
      fecha: new Date(Date.now() + 5 * 86400000).toISOString().split('T')[0],
      demoPreview: 'Tengo la nómina de pasajeros y puntos de recogida.',
    },
  ];

  // Resolver/crear sala de chat activa en BD cuando se abre la pestaña Mensajes
  useEffect(() => {
    if (activeTab !== 'mensajes' || !empresaUser) {
      return;
    }

    let cancelled = false;
    const resolveRoom = async () => {
      setLoadingChatRoom(true);
      try {
        let room = null;
        if (activeChatChannel === 'ADMIN') {
          room = await ensureSupportChat({
            actorTipo: 'empresa',
            actorId: String(empresaUser.id),
            actorNombre: empresaUser.nombre_empresa,
          });
        } else {
          const isDemoEmp = String(empresaUser.id).startsWith('demo-');
          const reserva = misReservas.find(
            (r) => String(r.guias?.id) === String(activeChatChannel)
          );
          const demoItem = isDemoEmp
            ? DEMO_GUIDE_CHAT_ITEMS.find((d) => String(d.id) === String(activeChatChannel))
            : null;
          const selectedG = reserva?.guias || demoItem;
          if (selectedG) {
            room = await ensureOperationChat({
              disponibilidadId: reserva?.id || `demo-disp-${selectedG.id}`,
              empresaId: String(empresaUser.id),
              empresaNombre: empresaUser.nombre_empresa,
              guiaId: String(selectedG.id),
              guiaNombre: `${formatProtectedGuideName(selectedG.nombre)} (${getOfficialGuideCode(selectedG)})`,
              tipoGuia: reserva?.tipo_guia || selectedG.tipo_guia || 'guia',
              nombreServicio: reserva?.nombre_servicio || selectedG.nombre_servicio || 'Coordinación Operativa',
              fechaServicio: reserva?.fecha || selectedG.fecha || null,
            });
          }
        }
        if (!cancelled) {
          setActiveChatRoom(room);
          if (room) refreshEmpresaChats();
        }
      } finally {
        if (!cancelled) setLoadingChatRoom(false);
      }
    };

    resolveRoom();
    return () => {
      cancelled = true;
    };
  }, [activeTab, activeChatChannel, empresaUser, misReservas]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoadingAuth(true);
    setAuthError('');

    try {
      const result = await unifiedLogin(emailInput, passwordInput);
      if (result.status !== 'ok' || !result.session) {
        setAuthError('Credenciales incorrectas.');
        return;
      }

      if (result.session.role !== 'empresa') {
        saveUnifiedSession(result.session);
        navigate(result.session.role === 'admin' ? '/admin' : '/disponibilidad');
        return;
      }

      const empData = result.session.raw || result.session;
      setEmpresaUser(empData);
      localStorage.setItem('b2b_empresa_session', JSON.stringify(empData));
      saveUnifiedSession(result.session);
    } catch (error) {
      console.error('Error login B2B:', error);
      setAuthError(error.message || 'Ocurrió un error al verificar el acceso.');
    } finally {
      setLoadingAuth(false);
    }
  };

  const handleLogout = () => {
    setEmpresaUser(null);
    localStorage.removeItem('b2b_empresa_session');
    clearUnifiedSession();
    setEmailInput('');
    setPasswordInput('');
  };

  // =========================================================================
  // CARGA INTEGRAL DE DATOS DEL PORTAL B2B
  // =========================================================================

  const fetchPortalData = async () => {
    if (!empresaUser) return;
    setLoadingData(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      const isDemoCompany = String(empresaUser.id).startsWith('demo-');

      const fetchApprovedTableSafe = async (table, fallbackCols) => {
        const { data, error } = await supabase
          .from(table)
          .select(PUBLIC_GUIDE_COLUMNS)
          .eq('estado', 'aprobado');
        if (!error) return data || [];
        const { data: legacyData } = await supabase
          .from(table)
          .select(fallbackCols)
          .eq('estado', 'aprobado');
        return legacyData || [];
      };

      const [
        guiasResult,
        estResult,
        dispResult,
        storeServicesResult,
        reservasResult,
        syncMarketplaceResult,
        paymentsResult,
        openShiftsResult,
        evalResult,
      ] = await Promise.allSettled([
        // 1. Guías profesionales aprobados (columnas públicas con fallback)
        fetchApprovedTableSafe('postulaciones_guias', PUBLIC_GUIDE_FALLBACK_COLUMNS),

        // 2. Estudiantes aprobados (columnas públicas con fallback)
        fetchApprovedTableSafe('postulaciones_estudiantes', PUBLIC_STUDENT_FALLBACK_COLUMNS),

        // 3. Disponibilidad libre desde hoy
        supabase
          .from('disponibilidad_guias')
          .select('*')
          .eq('estado_bloqueo', 'libre')
          .gte('fecha', today)
          .order('fecha', { ascending: true })
          .then(({ data, error }) => (!error && Array.isArray(data) ? data : [])),

        // 4. Servicios aprobados de la Tienda (/tienda)
        fetchStoreServices({ onlyApproved: true }),

        // 5. Mis Reservas confirmadas en Supabase
        isDemoCompany
          ? Promise.resolve([])
          : supabase
              .from('disponibilidad_guias')
              .select('*')
              .eq('estado_bloqueo', 'bloqueado')
              .eq('bloqueado_por', empresaUser.id)
              .order('fecha', { ascending: true })
              .then(({ data, error }) => (!error && Array.isArray(data) ? data : [])),

        // 6. Solicitudes del Marketplace y Ciclo Semanal B2B (Paso 6)
        syncSolicitudesFromSupabase({ empresaId: empresaUser.id }),

        // 7. Pagos y Comprobantes B2B
        fetchB2BPayments({ empresaId: empresaUser.id }),

        // 8. Turnos Abiertos / Guía SOS
        fetchOpenShifts({ empresaId: empresaUser.id }),

        // 9. Evaluaciones de Servicios Ejecutados
        isDemoCompany
          ? Promise.resolve(null)
          : supabase
              .from('evaluaciones_guias')
              .select('*')
              .eq('empresa_id', empresaUser.id)
              .then(({ data, error }) => (!error && Array.isArray(data) ? data : null)),
      ]);

      // Construir guideMap con (1) y (2)
      const guideMap = new Map();
      const normalizeGuide = (g, isStudent = false) => ({
        id: g.id,
        nombre: g.nombre || `${g.nombres || ''} ${g.apellidos || ''}`.trim() || 'Guía Verificado',
        email: g.email || '',
        foto_url: g.url_foto || g.foto_url || '',
        idiomas: Array.isArray(g.idiomas)
          ? g.idiomas.map((i) => (typeof i === 'object' ? i.idioma : i)).filter(Boolean)
          : ['Español'],
        nivel: g.nivel || (isStudent ? 'junior' : 'full'),
        biografia: g.biografia || '',
        titular_profesional: g.titular_profesional || '',
        anos_experiencia: g.experiencia || g.anos_experiencia || 1,
        regiones_operacion:
          g.regiones_operacion || (g.ciudad_residencia ? [g.ciudad_residencia] : ['Metropolitana']),
        tipos_guia: Array.isArray(g.tipos_guia) ? g.tipos_guia : ['Guía de Turismo'],
        registro_sernatur: Boolean(g.url_sernatur || g.registro_sernatur),
        curso_wfr: Boolean(g.url_primeros_auxilios || g.curso_wfr),
      });

      const guiasRows = guiasResult.status === 'fulfilled' ? guiasResult.value : [];
      const estRows = estResult.status === 'fulfilled' ? estResult.value : [];
      (guiasRows || []).forEach((g) => guideMap.set(String(g.id), normalizeGuide(g, false)));
      (estRows || []).forEach((g) => guideMap.set(String(g.id), normalizeGuide(g, true)));

      // Enriquecer (3) Disponibilidad de guías
      const dispData = dispResult.status === 'fulfilled' ? dispResult.value : [];
      let dispFinal = dispData.map((row) => ({
        ...row,
        estado: 'disponible',
        guias: guideMap.get(String(row.guia_id)) || null,
      }));

      if ((dispFinal.length === 0 && import.meta.env.DEV) || isDemoCompany) {
        const demoResMap = getDemoReservationsForCompanyOrGuide({});
        const takenIds = new Set(demoResMap.map((r) => String(r.id)));
        const availableDemos = DEMO_AVAILABLE_BLOCKS.filter((b) => !takenIds.has(String(b.id)));
        dispFinal = [...dispFinal, ...availableDemos];
      }
      setDisponibilidades(dispFinal);

      // (4) Servicios de la Tienda (/tienda)
      setStoreServices(
        storeServicesResult.status === 'fulfilled' ? storeServicesResult.value || [] : []
      );

      // Enriquecer (5) Mis Reservas confirmadas
      const resData = reservasResult.status === 'fulfilled' ? reservasResult.value : [];
      const resList = resData.map((row) => ({
        ...row,
        estado: 'reservado',
        reservado_por: row.bloqueado_por,
        guias: guideMap.get(String(row.guia_id)) || null,
      }));

      const localDemoRes = getDemoReservationsForCompanyOrGuide({
        empresaId: empresaUser.id,
      });

      const mergedResMap = new Map();
      [...resList, ...localDemoRes].forEach((r) => {
        const meta = getServiceOrderMeta(r.id, r);
        mergedResMap.set(String(r.id), { ...r, ...meta });
      });

      const finalReservas = Array.from(mergedResMap.values())
        .filter((r) => r.solicitud_cancelacion?.estado !== 'aprobada_liberada')
        .sort((a, b) => new Date(a.fecha || 0) - new Date(b.fecha || 0));

      setMisReservas(finalReservas);

      // (6) Solicitudes del Marketplace y Ciclo Semanal B2B (Paso 6)
      if (syncMarketplaceResult.status === 'rejected') {
        console.warn('Error sincronizando solicitudes B2B:', syncMarketplaceResult.reason);
      }
      setSolicitudesMarketplace(getSolicitudesForCompany(empresaUser.id));
      setStatementsSemanales(getCompanyStatements(empresaUser.id));
      setCompanyBlockInfo(isCompanyBlocked(empresaUser.id));

      // (7) Pagos y Comprobantes B2B
      if (paymentsResult.status === 'fulfilled') {
        setPagosB2B(paymentsResult.value || []);
      }

      // (8) Turnos Abiertos / Guía SOS
      if (openShiftsResult.status === 'fulfilled') {
        setOpenShifts(openShiftsResult.value || []);
      }

      // (9) Evaluaciones de Servicios Ejecutados
      if (!isDemoCompany && evalResult.status === 'fulfilled' && Array.isArray(evalResult.value)) {
        const evalMap = {};
        evalResult.value.forEach((ev) => {
          evalMap[`${ev.guia_id}_${ev.fecha_servicio}`] = ev;
        });
        setEvaluacionesB2B(evalMap);
      }
    } catch (error) {
      console.error('Error cargando datos del portal B2B:', error);
    } finally {
      setLoadingData(false);
    }
  };

  // =========================================================================
  // RESERVA SIMPLE Y MULTI-DÍA CON BRIEFING DIGITAL Y PLANTILLAS
  // =========================================================================

  const handleToggleCartItem = (item) => {
    setSelectedCartItems((prev) => {
      const exists = prev.some((x) => String(x.id) === String(item.id));
      if (exists) return prev.filter((x) => String(x.id) !== String(item.id));
      return [...prev, item];
    });
  };

  const openBookingModalForItems = (items, isEdit = false, existingReservation = null) => {
    if (companyBlockInfo.blocked && !isEdit) {
      alert('Tu cuenta se encuentra temporalmente suspendida para nuevas solicitudes debido a un estado de cuenta semanal pendiente con plazo y gracia de 3 días vencidos. Por favor, regulariza tu saldo en la sección Pagos para continuar.');
      setActiveTab('pagos');
      setPagosSubTab('semanal');
      return;
    }
    if (isEdit && existingReservation) {
      const meta = getServiceOrderMeta(existingReservation.id, existingReservation);
      setBriefingForm({
        nombre_servicio: existingReservation.nombre_servicio || '',
        hora_citacion: meta.hora_citacion || '08:30',
        punto_encuentro: meta.punto_encuentro || '',
        cantidad_pax: meta.cantidad_pax || 10,
        idioma_operacion: meta.idioma_operacion || 'Español',
        datos_transporte: meta.datos_transporte || '',
        observaciones_operativas: meta.observaciones_operativas || '',
        guardar_como_plantilla: false,
        nombre_nueva_plantilla: '',
      });
      setBookingModal({
        items: [existingReservation],
        isEdit: true,
        reservationId: existingReservation.id,
      });
      return;
    }

    setBriefingForm({
      nombre_servicio: '',
      hora_citacion: '08:30',
      punto_encuentro: '',
      cantidad_pax: 10,
      idioma_operacion: items[0]?.guias?.idiomas?.[0] || 'Español',
      datos_transporte: '',
      observaciones_operativas: '',
      guardar_como_plantilla: false,
      nombre_nueva_plantilla: '',
    });
    setBookingModal({
      items,
      isEdit: false,
      reservationId: null,
    });
  };

  const handleApplyTourTemplate = (tplId) => {
    const found = tourTemplates.find((t) => String(t.id) === String(tplId));
    if (!found) return;
    setBriefingForm((prev) => ({
      ...prev,
      nombre_servicio: found.nombre_servicio || prev.nombre_servicio,
      hora_citacion: found.hora_citacion || prev.hora_citacion,
      punto_encuentro: found.punto_encuentro || prev.punto_encuentro,
      cantidad_pax: found.cantidad_pax || prev.cantidad_pax,
      idioma_operacion: found.idioma_operacion || prev.idioma_operacion,
      datos_transporte: found.datos_transporte || prev.datos_transporte,
      observaciones_operativas: found.observaciones_operativas || prev.observaciones_operativas,
    }));
  };

  const handleRepeatService = (oldRes) => {
    const meta = getServiceOrderMeta(oldRes.id, oldRes);
    const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];
    const syntheticBlock = {
      id: `demo-repeat-${Date.now()}`,
      guia_id: oldRes.guia_id,
      fecha: nextWeek,
      guias: oldRes.guias,
    };
    setBriefingForm({
      nombre_servicio: oldRes.nombre_servicio || '',
      hora_citacion: meta.hora_citacion || '08:30',
      punto_encuentro: meta.punto_encuentro || '',
      cantidad_pax: meta.cantidad_pax || 10,
      idioma_operacion: meta.idioma_operacion || 'Español',
      datos_transporte: meta.datos_transporte || '',
      observaciones_operativas: meta.observaciones_operativas || '',
      guardar_como_plantilla: false,
      nombre_nueva_plantilla: '',
    });
    setBookingModal({
      items: [syntheticBlock],
      isEdit: false,
      reservationId: null,
    });
  };

  const handleConfirmBooking = async () => {
    if (!bookingModal || !empresaUser) return;
    setBookingLoading(true);

    try {
      // Guardar plantilla personalizada si el usuario lo marcó
      if (briefingForm.guardar_como_plantilla && briefingForm.nombre_servicio.trim()) {
        const nextTemplates = saveCompanyTourTemplate(empresaUser.id, {
          nombre_plantilla:
            briefingForm.nombre_nueva_plantilla.trim() || briefingForm.nombre_servicio.trim(),
          ...briefingForm,
        });
        setTourTemplates(nextTemplates);
      }

      // Modo Edición de Briefing de una reserva existente
      if (bookingModal.isEdit && bookingModal.reservationId) {
        const resId = bookingModal.reservationId;
        if (!String(resId).startsWith('demo-')) {
          await supabase
            .from('disponibilidad_guias')
            .update({ nombre_servicio: briefingForm.nombre_servicio.trim() || null })
            .eq('id', resId);
        }

        await saveServiceOrderMeta(resId, {
          nombre_servicio: briefingForm.nombre_servicio.trim() || 'Operación B2B',
          hora_citacion: briefingForm.hora_citacion,
          punto_encuentro: briefingForm.punto_encuentro,
          cantidad_pax: Number(briefingForm.cantidad_pax || 1),
          idioma_operacion: briefingForm.idioma_operacion,
          datos_transporte: briefingForm.datos_transporte,
          observaciones_operativas: briefingForm.observaciones_operativas,
        });

        setBookingModal(null);
        await fetchPortalData();
        return;
      }

      // Modo Creación de 1 o múltiples reservas (Carrito Multi-Reserva)
      for (const item of bookingModal.items) {
        const tarifaSugerida =
          item.tarifa_servicio || getSuggestedTariffByLevel(item.guias?.nivel || 'full');

        if (!String(item.id).startsWith('demo-') && !String(empresaUser.id).startsWith('demo-')) {
          const { data, error } = await supabase
            .from('disponibilidad_guias')
            .update({
              estado_bloqueo: 'bloqueado',
              bloqueado_por: empresaUser.id,
              nombre_servicio: briefingForm.nombre_servicio.trim() || 'Tour Operativo B2B',
            })
            .eq('id', item.id)
            .eq('estado_bloqueo', 'libre')
            .select();

          if (error) throw error;
          if (!data || data.length === 0) {
            alert(
              `El bloque del ${item.fecha} acaba de ser reservado por otra agencia. Se omitió.`
            );
            continue;
          }
        }

        const targetId = String(item.id).startsWith('demo-avail-')
          ? `demo-res-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`
          : String(item.id);

        await saveServiceOrderMeta(targetId, {
          disponibilidad_id: targetId,
          source_avail_id: item.id,
          guia_id: item.guia_id || item.guias?.id,
          guia_nombre: item.guias?.nombre || 'Guía Verificado',
          guia_codigo: getOfficialGuideCode(item.guias || {}),
          guia_nivel: item.guias?.nivel || 'full',
          empresa_id: empresaUser.id,
          empresa_nombre: empresaUser.nombre_empresa,
          fecha: item.fecha,
          nombre_servicio: briefingForm.nombre_servicio.trim() || 'Servicio Guiado B2B',
          hora_citacion: briefingForm.hora_citacion || '08:30',
          punto_encuentro:
            briefingForm.punto_encuentro.trim() || 'Lobby Hotel / Coordinación Tráfico',
          cantidad_pax: Number(briefingForm.cantidad_pax || 10),
          idioma_operacion: briefingForm.idioma_operacion || 'Español',
          datos_transporte:
            briefingForm.datos_transporte.trim() || 'Transporte provisto por agencia',
          observaciones_operativas: briefingForm.observaciones_operativas.trim() || '',
          tarifa_servicio: tarifaSugerida,
          estado_pago_empresa: 'pendiente_pago',
          confirmado_24h_guia: false,
        });
      }

      setSelectedCartItems([]);
      setBookingModal(null);
      await fetchPortalData();
      setActiveTab('mis-reservas');
    } catch (error) {
      console.error('Error al reservar guía:', error);
      alert('Ocurrió un problema al procesar la reserva.');
    } finally {
      setBookingLoading(false);
    }
  };

  // =========================================================================
  // CANCELACIÓN PROTEGIDA (<48H) O LIBERACIÓN DIRECTA (>48H)
  // =========================================================================

  const isWithin48Hours = (fechaStr) => {
    if (!fechaStr) return false;
    const serviceTime = new Date(fechaStr + 'T08:00:00').getTime();
    const diffHours = (serviceTime - Date.now()) / (1000 * 60 * 60);
    return diffHours <= 48;
  };

  const handleInitiateCancel = async (resItem) => {
    if (isWithin48Hours(resItem.fecha)) {
      setCancelMotivo('');
      setCancelModal(resItem);
      return;
    }

    if (
      !window.confirm(
        `¿Confirmas liberar la reserva del ${new Date(resItem.fecha + 'T00:00:00').toLocaleDateString('es-CL')}? El guía volverá a quedar disponible.`
      )
    ) {
      return;
    }

    try {
      if (!String(resItem.id).startsWith('demo-')) {
        const { error } = await supabase
          .from('disponibilidad_guias')
          .update({
            estado_bloqueo: 'libre',
            bloqueado_por: null,
            nombre_servicio: null,
          })
          .eq('id', resItem.id)
          .eq('bloqueado_por', empresaUser.id);

        if (error) throw error;
      }

      await saveServiceOrderMeta(resItem.id, {
        solicitud_cancelacion: {
          estado: 'aprobada_liberada',
          resuelto_at: new Date().toISOString(),
        },
      });

      await fetchPortalData();
    } catch (err) {
      console.error('Error al cancelar reserva:', err);
      alert('Error al cancelar la reserva.');
    }
  };

  const handleConfirmProtectedCancel48h = async (e) => {
    e.preventDefault();
    if (!cancelModal) return;
    await requestProtectedCancellation48h(cancelModal.id, {
      motivo: cancelMotivo,
      empresaNombre: empresaUser.nombre_empresa,
    });
    setCancelModal(null);
    await fetchPortalData();
  };

  // =========================================================================
  // PAGOS, COMPROBANTES Y FACTURACIÓN B2B
  // =========================================================================

  const openPaymentModalForReservations = (preselectedIds = []) => {
    const unpaid = misReservas.filter((r) => r.estado_pago_empresa !== 'pagado_verificado');
    const targetIds =
      preselectedIds.length > 0
        ? preselectedIds.map(String)
        : unpaid.map((r) => String(r.id));

    const selectedObjs = misReservas.filter((r) => targetIds.includes(String(r.id)));
    const totalCalc = selectedObjs.reduce(
      (sum, r) => sum + Number(r.tarifa_servicio || 78000),
      0
    );
    const defaultConcept =
      selectedObjs.length === 1
        ? `Pago Servicio: ${selectedObjs[0].nombre_servicio || 'Guiado B2B'} (${selectedObjs[0].fecha})`
        : `Pago Consolidado (${selectedObjs.length} servicios operativos B2B)`;

    setSelectedReservaIdsForPay(targetIds);
    setPaymentForm({
      metodo_pago: 'Transferencia Bancaria',
      numero_operacion: '',
      concepto: defaultConcept,
      monto_total: totalCalc || 78000,
      notas_empresa: `Facturar a ${companyBilling.nombre_empresa || empresaUser.nombre_empresa} · RUT ${companyBilling.rut_empresa || '76.543.210-8'}`,
      comprobante_file: null,
    });
    setShowPaymentModal(true);
  };

  const handleToggleReservaInPayment = (resId) => {
    const idStr = String(resId);
    setSelectedReservaIdsForPay((prev) => {
      const next = prev.includes(idStr)
        ? prev.filter((x) => x !== idStr)
        : [...prev, idStr];
      const selectedObjs = misReservas.filter((r) => next.includes(String(r.id)));
      const newTotal = selectedObjs.reduce(
        (sum, r) => sum + Number(r.tarifa_servicio || 78000),
        0
      );
      setPaymentForm((f) => ({
        ...f,
        monto_total: newTotal,
        concepto:
          selectedObjs.length === 1
            ? `Pago Servicio: ${selectedObjs[0].nombre_servicio || 'Guiado B2B'} (${selectedObjs[0].fecha})`
            : `Pago Consolidado (${selectedObjs.length} servicios operativos B2B)`,
      }));
      return next;
    });
  };

  const handleCopyBankDetails = () => {
    const lines = [
      `Razón Social: ${paymentConfig.razon_social}`,
      `RUT: ${paymentConfig.rut_empresa}`,
      `Banco: ${paymentConfig.banco}`,
      `Tipo de Cuenta: ${paymentConfig.tipo_cuenta}`,
      `N° de Cuenta: ${paymentConfig.numero_cuenta}`,
      `Email Confirmación: ${paymentConfig.email_finanzas}`,
    ];
    if (paymentConfig.telefono_finanzas) {
      lines.push(`Teléfono / WhatsApp Finanzas: ${paymentConfig.telefono_finanzas}`);
    }
    if (paymentConfig.glosa_transferencia) {
      lines.push(`Glosa Sugerida: ${paymentConfig.glosa_transferencia}`);
    }
    if (
      paymentConfig.cuenta_secundaria_activa &&
      paymentConfig.banco_secundario &&
      paymentConfig.numero_cuenta_secundaria
    ) {
      lines.push(
        '',
        `Cuenta Secundaria (${paymentConfig.banco_secundario}):`,
        `Tipo: ${paymentConfig.tipo_cuenta_secundaria || 'Cuenta Corriente Corporativa'}`,
        `N° de Cuenta: ${paymentConfig.numero_cuenta_secundaria}`
      );
    }
    navigator.clipboard?.writeText(lines.join('\n'));
    setCopiedBankData(true);
    setTimeout(() => setCopiedBankData(false), 3000);
  };

  const handleSubmitPaymentReceipt = async (e) => {
    e.preventDefault();
    if (!empresaUser) return;
    setSubmittingPayment(true);

    try {
      let uploadedUrl = '';
      let uploadedName = '';
      if (paymentForm.comprobante_file) {
        uploadedName = paymentForm.comprobante_file.name;
        uploadedUrl = await uploadOperationsDocument(
          paymentForm.comprobante_file,
          'comprobantes_b2b'
        );
      }

      await createB2BPaymentReceipt({
        empresa_id: empresaUser.id,
        empresa_nombre: companyBilling.nombre_empresa || empresaUser.nombre_empresa,
        rut_empresa: companyBilling.rut_empresa || '76.543.210-8',
        reserva_ids: selectedReservaIdsForPay,
        concepto: paymentForm.concepto,
        monto_total: Number(paymentForm.monto_total || 0),
        metodo_pago: paymentForm.metodo_pago,
        numero_operacion: paymentForm.numero_operacion,
        comprobante_url: uploadedUrl,
        comprobante_nombre: uploadedName,
        notas_empresa: paymentForm.notas_empresa,
      });

      setShowPaymentModal(false);
      await fetchPortalData();
      setActiveTab('pagos');
    } catch (err) {
      console.error('Error registrando comprobante:', err);
      alert('No se pudo subir el comprobante. Inténtalo nuevamente.');
    } finally {
      setSubmittingPayment(false);
    }
  };

  // =========================================================================
  // TURNOS ABIERTOS Y GUÍA SOS (<12H)
  // =========================================================================

  const handlePublishOpenShift = async (e) => {
    e.preventDefault();
    if (!empresaUser) return;
    setSubmittingShift(true);
    try {
      const opTag = activeOperator
        ? `Solicitado por: ${activeOperator.nombre_completo} (${activeOperator.cargo || 'Operaciones'})`
        : '';
      const descWithOp = [shiftForm.descripcion_operativa?.trim(), opTag]
        .filter(Boolean)
        .join(' · ');
      await createOpenShift({
        ...shiftForm,
        descripcion_operativa: descWithOp,
        es_sos:
          activeTab === 'turnos-sos'
            ? true
            : activeTab === 'solicitud-guia'
              ? false
              : shiftForm.es_sos,
        empresa_id: empresaUser.id,
        empresa_nombre: empresaUser.nombre_empresa,
      });
      setShiftForm((prev) => ({
        ...prev,
        titulo_servicio: '',
        punto_encuentro: '',
        descripcion_operativa: '',
      }));
      await fetchPortalData();
    } catch (err) {
      console.error('Error publicando turno SOS:', err);
    } finally {
      setSubmittingShift(false);
    }
  };

  const handleAssignApplicant = async (shiftId, applicant) => {
    const confirmMsg = `¿Confirmas asignar a ${applicant.guia_nombre} (${applicant.guia_codigo || 'Guía'}) para este servicio? Se creará la Orden de Servicio y se notificará al guía.`;
    if (!window.confirm(confirmMsg)) return;
    try {
      await assignOpenShiftGuide(shiftId, applicant);
      await fetchPortalData();
      alert(`✅ Guía ${applicant.guia_nombre} asignado con éxito. El servicio ya está en Mis Reservas.`);
      setActiveTab('mis-reservas');
    } catch (err) {
      console.error('Error al asignar guía:', err);
      alert('Error al asignar el guía al servicio.');
    }
  };

  const handleViewApplicantProfile = (applicant) => {
    // Si tenemos datos del postulante, abrimos el modal de credencial/perfil
    const guideObj = {
      id: applicant.guia_id,
      nombre: applicant.guia_nombre,
      nombre_mostrar: applicant.guia_nombre,
      codigo: applicant.guia_codigo || 'PRO',
      nivel: applicant.guia_nivel || 'senior',
      idiomas: applicant.guia_idiomas || ['Español'],
      email: applicant.guia_email || '',
      telefono: applicant.guia_telefono || '',
      titular_profesional: `Guía Certificado · Nivel ${(applicant.guia_nivel || 'senior').toUpperCase()}`,
      biografia: applicant.comentario || 'Guía verificado de la red Guía a la Carta.',
    };
    setSelectedGuideForCredential(guideObj);
  };

  // =========================================================================
  // PERFIL DE FACTURACIÓN Y FAVORITOS
  // =========================================================================

  const handleToggleFavorite = (guiaId) => {
    if (!empresaUser || !guiaId) return;
    const next = toggleFavoriteGuide(empresaUser.id, guiaId);
    setFavoriteGuideIds(next);
  };

  const handleSaveCompanyBilling = async (e) => {
    e.preventDefault();
    if (!empresaUser) return;
    setSavingBilling(true);
    try {
      const updated = await saveCompanyBillingProfile(empresaUser.id, companyBilling);
      setCompanyBilling(updated);

      const nextEmpresa = {
        ...empresaUser,
        nombre_empresa: updated.nombre_empresa || empresaUser.nombre_empresa,
        razon_social: updated.nombre_empresa || empresaUser.razon_social,
        rut_empresa: updated.rut_empresa || empresaUser.rut_empresa,
        giro_comercial: updated.giro_empresa || empresaUser.giro_comercial,
        direccion_tributaria: updated.direccion_facturacion || empresaUser.direccion_tributaria,
        email_facturacion: updated.email_facturacion || empresaUser.email_facturacion,
        contacto_nombre: updated.contacto_nombre ?? empresaUser.contacto_nombre,
        telefono: updated.telefono_operaciones || empresaUser.telefono,
        ciudad: updated.ciudad ?? empresaUser.ciudad,
      };

      try {
        await supabase
          .from('empresas')
          .update({
            nombre_empresa: nextEmpresa.nombre_empresa,
            razon_social: nextEmpresa.razon_social,
            rut_empresa: nextEmpresa.rut_empresa,
            giro_comercial: nextEmpresa.giro_comercial,
            direccion_tributaria: nextEmpresa.direccion_tributaria,
            email_facturacion: nextEmpresa.email_facturacion,
            contacto_nombre: nextEmpresa.contacto_nombre,
            telefono: nextEmpresa.telefono,
            ciudad: nextEmpresa.ciudad,
          })
          .eq('id', empresaUser.id);
      } catch {
        // continuar con el estado actualizado en sesión
      }

      setEmpresaUser(nextEmpresa);
      setCompanyMigrationStatus(checkCompanyMigrationStatus(nextEmpresa));
      saveUnifiedSession({
        role: 'empresa',
        id: nextEmpresa.id,
        raw: nextEmpresa,
      });

      alert('✅ Información de empresa y facturación SII actualizada correctamente.');
    } finally {
      setSavingBilling(false);
    }
  };

  // =========================================================================
  // FILTRADO Y CÁLCULOS FINANCIEROS
  // =========================================================================

  const disponibilidadesFiltradas = disponibilidades.filter((item) => {
    if (!item.guias) return false;
    const matchFecha = filtroFecha ? item.fecha === filtroFecha : true;
    const matchNivel =
      filtroNivel !== 'todos'
        ? (item.guias.nivel || 'full').toLowerCase() === filtroNivel.toLowerCase()
        : true;

    let matchIdioma = true;
    if (filtroIdioma !== 'todos') {
      const gIdiomas = Array.isArray(item.guias.idiomas) ? item.guias.idiomas : [];
      matchIdioma = gIdiomas.some((lang) =>
        (typeof lang === 'object' ? lang.idioma || '' : String(lang))
          .toLowerCase()
          .includes(filtroIdioma.toLowerCase())
      );
    }

    const ubicacionStr = `${item.guias.ciudad_residencia || ''} ${item.guias.ciudad_trabajo || ''} ${item.guias.ubicacion || ''}`.toLowerCase();
    const matchRegion = !filtroRegion || ubicacionStr.includes(filtroRegion.toLowerCase());

    const matchEspecialidad =
      filtroEspecialidad === 'todos' ||
      (Array.isArray(item.guias.tipos_guia) &&
        item.guias.tipos_guia.some(
          (t) => t.toLowerCase() === filtroEspecialidad.toLowerCase()
        ));

    const matchSernatur = !filtroSernatur || Boolean(item.guias.url_sernatur);
    const matchWfr = !filtroWfr || Boolean(item.guias.url_primeros_auxilios);

    let matchBusqueda = true;
    if (filtroBusqueda) {
      const code = getOfficialGuideCode(item.guias);
      const q = filtroBusqueda.toLowerCase();
      matchBusqueda =
        (item.guias.nombre || '').toLowerCase().includes(q) ||
        code.toLowerCase().includes(q) ||
        (item.guias.titular_profesional || '').toLowerCase().includes(q) ||
        ubicacionStr.includes(q);
    }

    const matchFav = soloFavoritos
      ? favoriteGuideIds.includes(String(item.guias.id))
      : true;

    return (
      matchFecha &&
      matchNivel &&
      matchIdioma &&
      matchRegion &&
      matchEspecialidad &&
      matchSernatur &&
      matchWfr &&
      matchBusqueda &&
      matchFav
    );
  });

  const todayStr = new Date().toISOString().split('T')[0];
  const reservasActivas = misReservas.filter((r) => r.fecha >= todayStr);
  const serviciosEjecutados = misReservas.filter((r) => r.fecha < todayStr);

  const totalMontoReservas = misReservas.reduce(
    (acc, r) => acc + Number(r.tarifa_servicio || 78000),
    0
  );
  const totalPagadoVerificado = misReservas
    .filter((r) => r.estado_pago_empresa === 'pagado_verificado')
    .reduce((acc, r) => acc + Number(r.tarifa_servicio || 78000), 0);
  const totalEnValidacion = misReservas
    .filter((r) => r.estado_pago_empresa === 'comprobante_enviado')
    .reduce((acc, r) => acc + Number(r.tarifa_servicio || 78000), 0);
  const totalPendientePago = Math.max(
    0,
    totalMontoReservas - totalPagadoVerificado - totalEnValidacion
  );

  const getNivelInfo = (nivel) => {
    const n = (nivel || 'full').toLowerCase();
    const map = {
      senior: { label: 'Guía Senior', icon: '⭐⭐⭐' },
      full: { label: 'Guía Full', icon: '⭐⭐' },
      junior: { label: 'Guía Junior', icon: '⭐' },
    };
    return map[n] || map.full;
  };

  // =========================================================================
  // VISTA LOGIN SI NO ESTÁ AUTENTICADO
  // =========================================================================

  if (!empresaUser) {
    return (
      <div className="portal-b2b-page">
        <div className="portal-login-section">
          <div className="login-box-premium">
            <div className="login-logo-area">
              <div className="login-logo-circle">
                <Building size={34} />
              </div>
            </div>
            <h2>Portal Empresas B2B</h2>
            <p>
              Ingresa con el correo corporativo de tu agencia o registra tu empresa para gestionar reservas, órdenes de servicio, pagos y facturación.
            </p>

            {authError && <div className="portal-error-msg">{authError}</div>}

            <form onSubmit={handleLogin}>
              <div className="form-group-portal">
                <label>Correo Corporativo</label>
                <input
                  type="email"
                  placeholder="operaciones@tuagencia.cl"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  required
                />
              </div>

              <div className="form-group-portal">
                <label>Contraseña o Código de Acceso</label>
                <input
                  type="password"
                  placeholder="Ingresa tu contraseña"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  required
                />
              </div>

              <button type="submit" className="btn-portal-submit" disabled={loadingAuth}>
                {loadingAuth ? 'Verificando credenciales...' : 'Ingresar al Portal Operativo →'}
              </button>
            </form>

            <div
              style={{
                marginTop: '1.25rem',
                paddingTop: '1rem',
                borderTop: '1px solid #e2e8f0',
                fontSize: '0.9rem',
              }}
            >
              <span style={{ color: '#64748b' }}>¿Tu agencia aún no tiene cuenta? </span>
              <Link
                to="/registro-empresa"
                style={{ color: '#0E5B4C', fontWeight: 700, textDecoration: 'none' }}
              >
                Crear cuenta B2B aquí
              </Link>
            </div>

            <div className="login-footer-note">
              <Shield size={14} /> Acceso exclusivo para operadores y agencias registradas
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VISTA PRINCIPAL DEL PORTAL B2B (PASO 4 COMPLETO)
  // =========================================================================

  const b2bGroups = [
    {
      title: 'Contratar Talento',
      items: [
        {
          id: 'buscar',
          label: 'Buscar Guías',
          mobileLabel: 'Buscar',
          icon: Search,
          description: 'Explora guías certificados disponibles por fecha, idioma, región, nivel y especialidad para reservar por jornada o armar tours multi-día.',
          capabilities: ['Filtrar disponibilidad', 'Armar reserva multi-día', 'Ver credencial y ficha'],
        },
        {
          id: 'tienda-b2b',
          label: 'Servicios Tienda',
          mobileLabel: 'Tienda',
          icon: ShoppingBag,
          description: 'Explora circuitos y experiencias turísticas listas para operar, diseñadas por guías certificados con tarifa cerrada para tu agencia.',
          capabilities: ['Experiencias listas', 'Tarifa cerrada B2B', 'Solicitar directo'],
        },
        {
          id: 'solicitud-guia',
          label: 'Solicitud de Guía',
          mobileLabel: 'Solicitar',
          icon: FileText,
          badge: openShifts.filter((s) => s.estado === 'abierto' && !s.es_sos).length || null,
          description: 'Publica una solicitud planificada de guía (no urgente) indicando fecha, idioma, región y tarifa ofrecida para recibir postulaciones.',
          capabilities: ['Publicar solicitud normal', 'Revisar postulantes', 'Asignación directa'],
          onClick: () => {
            setActiveTab('solicitud-guia');
            setShiftForm((prev) => ({ ...prev, es_sos: false }));
          },
        },
        {
          id: 'turnos-sos',
          label: 'Solicitud Guía S.O.S',
          mobileLabel: 'SOS',
          icon: AlertTriangle,
          badge: openShifts.filter((s) => s.estado === 'abierto' && s.es_sos).length || null,
          badgeTone: 'danger',
          description: 'Publica turnos urgentes (<12h) o reemplazos de último minuto con tarifa ofrecida, revisa los guías que postulan y asigna al titular en un clic.',
          capabilities: ['Publicar turno SOS', 'Revisar postulantes', 'Asignación directa'],
          onClick: () => {
            setActiveTab('turnos-sos');
            setShiftForm((prev) => ({ ...prev, es_sos: true }));
          },
        },
      ],
    },
    {
      title: 'Operaciones',
      items: [
        {
          id: 'mis-reservas',
          label: 'Mis Reservas',
          mobileLabel: 'Reservas',
          icon: Calendar,
          badge: reservasActivas.length || null,
          description: 'Controla tus solicitudes activas, acepta o rechaza contraofertas de guías, edita el briefing operativo y descarga la Orden de Servicio en PDF.',
          capabilities: ['Gestionar contraofertas', 'Editar briefing digital', 'Descargar Orden PDF'],
        },
        {
          id: 'ejecutados',
          label: 'Historial Servicios Ejecutados',
          mobileLabel: 'Historial',
          icon: Clock,
          badge: serviciosEjecutados.length || null,
          description: 'Consulta los servicios ya finalizados, evalúa el desempeño del guía con estrellas y vuelve a reservar con tu equipo de confianza.',
          capabilities: ['Calificar servicio', 'Re-contratar guía', 'Auditoría operativa'],
        },
        {
          id: 'mensajes',
          label: 'Mensajes',
          mobileLabel: 'Chat',
          icon: MessageSquare,
          badge: unreadMessagesCount || null,
          badgeTone: 'danger',
          description: 'Comunícate de forma directa y trazable con los guías asignados a tus operaciones activas para coordinar horarios y logística.',
          capabilities: ['Chat por operación', 'Coordinación en terreno'],
          onClick: () => {
            setActiveTab('mensajes');
            refreshEmpresaChats();
          },
        },
      ],
    },
    {
      title: 'Finanzas y Cuenta',
      items: [
        {
          id: 'pagos',
          label: 'Pagos & Facturación',
          mobileLabel: 'Pagos',
          icon: CreditCard,
          badge: totalPendientePago > 0 ? '!' : null,
          badgeTone: 'warning',
          description: 'Revisa tus estados de cuenta semanales y pagos anticipados, paga vía Webpay Plus o sube comprobantes de transferencia y descarga tus Facturas SII.',
          capabilities: ['Pagar con Webpay', 'Subir comprobante B2B', 'Descargar Facturas SII'],
          onClick: () => {
            setActiveTab('pagos');
            setPagosSubTab('pagos');
          },
        },
        {
          id: 'perfil-empresa',
          label: 'Perfil de Empresa',
          mobileLabel: 'Empresa',
          icon: Building,
          description: 'Actualiza la razón social, RUT tributario, giro, dirección y correo de facturación de tu agencia para emitir tus Documentos Tributarios SII.',
          capabilities: ['Datos tributarios SII', 'Correo de facturación'],
        },
        {
          id: 'acuerdo-marketplace',
          label: 'Contrato Mutuo Acuerdo',
          mobileLabel: 'Contrato',
          icon: FileText,
          badge: companyMigrationStatus?.completo ? null : '!',
          badgeTone: 'warning',
          description: 'Revisa y firma el Acuerdo Comercial del Marketplace B2B, ciclo semanal de facturación lunes a lunes y protocolo de protección operativa.',
          capabilities: ['Estado del acuerdo', 'Ciclo semanal B2B', 'Firma digital'],
        },
      ],
    },
  ];

  const b2bKpis = [
    {
      label: 'Próximas Reservas',
      value: reservasActivas.length,
      hint: 'Servicios activos',
      tone: 'default',
      icon: Calendar,
      onClick: () => setActiveTab('mis-reservas'),
    },
    {
      label: totalPendientePago > 0 ? 'Por Pagar' : 'Estado de Pagos',
      value: totalPendientePago > 0 ? `$${totalPendientePago.toLocaleString('es-CL')}` : 'Al día',
      hint: totalPendientePago > 0 ? 'Ir a liquidar' : 'Sin mora pendiente',
      tone: totalPendientePago > 0 ? 'warning' : 'default',
      icon: CreditCard,
      onClick: () => {
        setActiveTab('pagos');
        setPagosSubTab('pagos');
      },
    },
    {
      label: 'Solicitud de Guía',
      value: openShifts.filter((s) => s.estado === 'abierto' && !s.es_sos).length,
      hint: 'Requerimientos abiertos',
      tone: 'default',
      icon: FileText,
      onClick: () => {
        setActiveTab('solicitud-guia');
        setShiftForm((prev) => ({ ...prev, es_sos: false }));
      },
    },
    {
      label: 'Solicitud Guía S.O.S',
      value: openShifts.filter((s) => s.estado === 'abierto' && s.es_sos).length,
      hint: 'Requerimientos urgentes',
      tone: openShifts.filter((s) => s.estado === 'abierto' && s.es_sos).length > 0 ? 'danger' : 'default',
      icon: AlertTriangle,
      onClick: () => {
        setActiveTab('turnos-sos');
        setShiftForm((prev) => ({ ...prev, es_sos: true }));
      },
    },
    {
      label: 'Historial de Servicios Ejecutados',
      value: serviciosEjecutados.length,
      hint: 'Servicios completados',
      icon: Clock,
      onClick: () => setActiveTab('ejecutados'),
    },
  ];

  return (
    <div className="portal-b2b-page portal-dashboard">
      <SEOHead
        title="Portal Empresas B2B | Guía a la Carta"
        description="Gestión centralizada de servicios turísticos, contratación de guías y liquidación de facturación semanal para agencias de viajes."
        canonical="/portal-b2b"
      />
      <PanelShell
        theme="b2b"
        brand={{
          title: empresaUser.nombre_empresa,
          hideAvatar: true,
        }}
        groups={b2bGroups}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        mobileQuickIds={['buscar', 'mis-reservas', 'pagos', 'mensajes']}
        kpis={b2bKpis}
        headerTitle={empresaUser.nombre_empresa}
        headerSubtitle={
          activeOperator
            ? `Operando como: ${activeOperator.nombre_completo} (${activeOperator.cargo || 'Operaciones'})`
            : 'Operaciones B2B · Guías Verificados & Pagos Seguros'
        }
        headerActions={
          <>
            <button
              type="button"
              onClick={() => setOperatorModalOpen(true)}
              title="Identificar o cambiar usuario operador"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '0.45rem 0.85rem',
                borderRadius: '999px',
                border: '1px solid #cbd5e1',
                background: activeOperator ? '#ecfdf5' : '#fef3c7',
                color: activeOperator ? '#0A3B31' : '#92400e',
                fontWeight: 700,
                fontSize: '0.8rem',
                cursor: 'pointer',
              }}
            >
              <Users size={14} />
              <span>
                {activeOperator ? `${activeOperator.nombre_completo} · Cambiar` : 'Identificar Usuario'}
              </span>
            </button>

            <button
              type="button"
              className="btn-quick-sos"
              onClick={() => setActiveTab('turnos-sos')}
              title="Publicar requerimiento urgente de guía"
            >
              <AlertTriangle size={14} />
              <span>+Solicitar Guía S.O.S</span>
            </button>

            <button onClick={handleLogout} className="btn-logout" title="Cerrar sesión">
              <LogOut size={15} />
              <span>Salir</span>
            </button>
          </>
        }
        sidebarFooter={<span>Partner Corporativo · Guía a la Carta</span>}
        topBanners={
          <>
            {companyBlockInfo.blocked && (
              <div className="m6-company-blocked-banner" style={{
                background: 'linear-gradient(90deg, #fef2f2 0%, #fee2e2 100%)',
                border: '1px solid #ef4444',
                borderRadius: '12px',
                padding: '1rem 1.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '1rem',
                flexWrap: 'wrap'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                  <div style={{ background: '#dc2626', color: '#fff', borderRadius: '50%', width: '38px', height: '38px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <AlertTriangle size={20} />
                  </div>
                  <div>
                    <strong style={{ color: '#991b1b', fontSize: '1rem' }}>
                      Cuenta Temporalmente Suspendida para Nuevas Solicitudes
                    </strong>
                    <p style={{ margin: '3px 0 0', color: '#7f1d1d', fontSize: '0.88rem' }}>
                      Tienes un ciclo semanal vencido con los 3 días de gracia expirados (Deuda: <strong>{formatCLP(companyBlockInfo.deudaVencida)}</strong>). Regulariza tu pago vía Webpay o transferencia para reactivar tus solicitudes.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ background: '#dc2626', borderColor: '#b91c1c', padding: '0.6rem 1.2rem', fontSize: '0.88rem' }}
                  onClick={() => {
                    setActiveTab('pagos');
                    setPagosSubTab('semanal');
                  }}
                >
                  Pagar Ciclo Vencido vía Webpay →
                </button>
              </div>
            )}

            {companyMigrationStatus && !companyMigrationStatus.completo && (
              <div className="mig-company-readiness-banner" style={{
                background: 'linear-gradient(90deg, #ecfdf5 0%, #eff6ff 100%)',
                border: '1px solid #0E5B4C',
                borderRadius: '12px',
                padding: '0.85rem 1.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '1rem',
                flexWrap: 'wrap'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Building size={20} color="#0E5B4C" />
                  <div>
                    <strong style={{ color: '#0A3B31', fontSize: '0.94rem' }}>
                      Ficha Tributaria al {companyMigrationStatus.porcentaje}% para el Marketplace B2B
                    </strong>
                    <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: '#475569' }}>
                      Faltan: {companyMigrationStatus.faltantes.map(f => f.titulo).join(' · ')}.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ padding: '0.5rem 1.1rem', fontSize: '0.84rem', fontWeight: 800 }}
                  onClick={() => setCompanyMigrationModalOpen(true)}
                >
                  Actualizar Datos B2B →
                </button>
              </div>
            )}
          </>
        }
      >

      {/* DOCK FLOTANTE DE SELECCIÓN MULTI-DÍA (NO EMPUJA EL DISEÑO NI COLISIONA CON EL HEADER) */}
      {selectedCartItems.length > 0 && (
        <div className="b2b-floating-dock">
          <div className="b2b-dock-inner">
            <div className="b2b-dock-info">
              <span className="b2b-dock-count">
                🗓️ <strong>{selectedCartItems.length}</strong>{' '}
                {selectedCartItems.length === 1 ? 'día seleccionado' : 'días seleccionados'}
              </span>
              <span className="b2b-dock-divider">|</span>
              <span className="b2b-dock-total">
                Total estimado:{' '}
                <strong>
                  $
                  {selectedCartItems
                    .reduce(
                      (acc, it) => acc + getSuggestedTariffByLevel(it.guias?.nivel || 'full'),
                      0
                    )
                    .toLocaleString('es-CL')}{' '}
                  CLP
                </strong>
              </span>
            </div>
            <div className="b2b-dock-actions">
              <button
                type="button"
                className="btn-clear-dock"
                onClick={() => setSelectedCartItems([])}
              >
                Limpiar
              </button>
              <button
                type="button"
                className="btn-confirm-dock"
                onClick={() => openBookingModalForItems(selectedCartItems, false)}
              >
                Completar Briefing y Reservar ({selectedCartItems.length}) →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONTENIDO PRINCIPAL */}
      {!activeOperator ? (
        <div className="portal-container" style={{ padding: '2rem 1.75rem' }}>
          <section
            className="portal-full-width-section"
            style={{
              padding: '3rem 2rem',
              textAlign: 'center',
              maxWidth: '540px',
              margin: '1rem auto',
            }}
          >
            <div
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '999px',
                background: '#ecfdf5',
                color: '#0E5B4C',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '1rem',
              }}
            >
              <Users size={26} />
            </div>
            <h3 style={{ margin: '0 0 0.5rem', color: '#0A3B31' }}>
              Identificación de Usuario Requerida
            </h3>
            <p style={{ margin: '0 0 1.5rem', color: '#64748b', fontSize: '0.92rem', lineHeight: 1.55 }}>
              Para solicitar guías, gestionar reservas o usar el chat de{' '}
              <strong>{empresaUser.nombre_empresa}</strong>, primero debes identificarte con tu
              usuario operador y PIN.
            </p>
            <button
              type="button"
              className="btn-portal-submit"
              style={{ width: 'auto', marginTop: 0, padding: '0.7rem 1.5rem' }}
              onClick={() => setOperatorModalOpen(true)}
            >
              Identificarme Ahora →
            </button>
          </section>
        </div>
      ) : (
      <div className="portal-container main-content-layout">
        <Suspense
          fallback={
            <div style={{ padding: '2rem', textAlign: 'center' }}>
              Cargando módulo corporativo B2B...
            </div>
          }
        >
        {/* ============================================================
            PESTAÑA 1: BUSCAR GUÍAS DISPONIBLES Y SERVICIOS DE TIENDA
           ============================================================ */}
        {activeTab === 'buscar' && (
          <>
            <aside className="portal-filters-sidebar">
              <div className="card-filter">
                <div className="card-filter-header">
                  <div className="card-filter-title-row">
                    <div className="card-filter-icon">
                      <Search size={18} />
                    </div>
                    <h4>Filtros Operativos</h4>
                  </div>
                </div>

                <div className="b2b-filters-horizontal-grid">

                <div className="filter-group">
                  <label>Fecha Requerida</label>
                  <input
                    type="date"
                    value={filtroFecha}
                    min={todayStr}
                    onChange={(e) => setFiltroFecha(e.target.value)}
                  />
                </div>

                <div className="filter-group">
                  <label>Idioma de la Operación</label>
                  <select
                    value={filtroIdioma}
                    onChange={(e) => setFiltroIdioma(e.target.value)}
                  >
                    <option value="todos">Todos los idiomas</option>
                    <option value="Español">Español</option>
                    <option value="Inglés">Inglés</option>
                    <option value="Portugués">Portugués</option>
                    <option value="Francés">Francés</option>
                    <option value="Alemán">Alemán</option>
                  </select>
                </div>

                <div className="filter-group">
                  <label>Región / Destino Operativo</label>
                  <select
                    value={filtroRegion}
                    onChange={(e) => setFiltroRegion(e.target.value)}
                  >
                    <option value="">Todas las regiones</option>
                    <option value="Arica y Parinacota">Arica y Parinacota</option>
                    <option value="Tarapacá">Tarapacá</option>
                    <option value="Antofagasta">Antofagasta</option>
                    <option value="Atacama">Atacama</option>
                    <option value="Coquimbo">Coquimbo</option>
                    <option value="Valparaíso">Valparaíso</option>
                    <option value="Metropolitana">Metropolitana</option>
                    <option value="O'Higgins">O&apos;Higgins</option>
                    <option value="Maule">Maule</option>
                    <option value="Ñuble">Ñuble</option>
                    <option value="Biobío">Biobío</option>
                    <option value="Araucanía">Araucanía</option>
                    <option value="Los Ríos">Los Ríos</option>
                    <option value="Los Lagos">Los Lagos</option>
                    <option value="Aysén">Aysén</option>
                    <option value="Magallanes">Magallanes</option>
                  </select>
                </div>

                <div className="filter-group">
                  <label>Nivel / Categoría</label>
                  <select
                    value={filtroNivel}
                    onChange={(e) => setFiltroNivel(e.target.value)}
                  >
                    <option value="todos">Todos los niveles</option>
                    <option value="junior">Junior</option>
                    <option value="full">Full</option>
                    <option value="senior">Senior</option>
                  </select>
                </div>

                <div className="filter-group">
                  <label>Especialidad Requerida</label>
                  <select
                    value={filtroEspecialidad}
                    onChange={(e) => setFiltroEspecialidad(e.target.value)}
                  >
                    <option value="todos">Todas las especialidades</option>
                    <option value="Guía de Senderismo / Trekking">Trekking / Senderismo</option>
                    <option value="Guía de Naturaleza / Ecoturismo">Naturaleza / Ecoturismo</option>
                    <option value="Guía Enológico y Gastronómico">Enoturismo / Viñas</option>
                    <option value="Guía Patrimonial / Histórico">Patrimonial / Histórico</option>
                    <option value="Corporativo y MICE">Corporativo / MICE</option>
                    <option value="Giras de Estudio / Escolar">Giras de Estudio</option>
                    <option value="DrivePlus+ (Conductor Guía)">DrivePlus+ (Chofer Guía)</option>
                  </select>
                </div>

                <div className="filter-group">
                  <label>Buscar por Nombre o Código</label>
                  <input
                    type="text"
                    placeholder="Ej: Matías o PRO:DEMO1"
                    value={filtroBusqueda}
                    onChange={(e) => setFiltroBusqueda(e.target.value)}
                  />
                </div>
                </div>

                <div className="b2b-filters-footer-row">
                {(filtroFecha ||
                  filtroRegion ||
                  filtroIdioma !== 'todos' ||
                  filtroNivel !== 'todos' ||
                  filtroEspecialidad !== 'todos' ||
                  filtroSernatur ||
                  filtroWfr ||
                  filtroBusqueda ||
                  soloFavoritos) && (
                  <button
                    className="btn-clear-filters"
                    onClick={() => {
                      setFiltroFecha('');
                      setFiltroRegion('');
                      setFiltroIdioma('todos');
                      setFiltroNivel('todos');
                      setFiltroEspecialidad('todos');
                      setFiltroSernatur(false);
                      setFiltroWfr(false);
                      setFiltroBusqueda('');
                      setSoloFavoritos(false);
                    }}
                  >
                    ✕ Limpiar todos los filtros
                  </button>
                )}

                <div className="b2b-sos-sidebar-cta">
                  <div>
                    <strong>¿No encuentras el guía o idioma para tu operación?</strong>
                    <p>
                      Envía una Solicitud de Guía S.O.S para recibir postulaciones de guías verificados.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn-sos-shortcut"
                    onClick={() => setActiveTab('turnos-sos')}
                  >
                    + Solicitar Guía S.O.S →
                  </button>
                </div>
                </div>
              </div>
            </aside>

            <section className="portal-results-section">
                  <div className="results-header">
                    <h3>
                      Guías con Disponibilidad Inmediata
                      <span className="results-count-badge">
                        {disponibilidadesFiltradas.length}
                      </span>
                    </h3>
                    <button onClick={fetchPortalData} className="btn-portal-refresh">
                      <RefreshCw size={14} /> Actualizar
                    </button>
                  </div>

                  {loadingData ? (
                    <div className="portal-loader">
                      <div className="portal-loader-spinner"></div>
                      <span>Sincronizando disponibilidad de guías...</span>
                    </div>
                  ) : disponibilidadesFiltradas.length === 0 ? (
                    <div className="portal-empty-state">
                      <div className="empty-icon">
                        <Calendar size={30} />
                      </div>
                      <h4>No encontramos bloques con esos filtros</h4>
                      <p>
                        Prueba cambiando la fecha o publica un <strong>Turno Abierto / Guía SOS</strong> para convocar a toda la red.
                      </p>
                      <button
                        type="button"
                        className="btn-portal-submit"
                        style={{ maxWidth: '280px', margin: '1rem auto 0' }}
                        onClick={() => setActiveTab('turnos-sos')}
                      >
                        🚨 Publicar Requerimiento SOS
                      </button>
                    </div>
                  ) : (
                    <div className="guides-grid-layout">
                      {disponibilidadesFiltradas.map((item) => {
                        const guia = item.guias;
                        const guideCode = getOfficialGuideCode(guia);
                        const publicName = formatProtectedGuideName(guia.nombre);
                        const nivelInfo = getNivelInfo(guia.nivel);
                        const tarifaRef = getSuggestedTariffByLevel(guia.nivel);
                        const isFav = favoriteGuideIds.includes(String(guia.id));
                        const isSelectedInCart = selectedCartItems.some(
                          (x) => String(x.id) === String(item.id)
                        );
                        const idiomasStr = Array.isArray(guia.idiomas)
                          ? guia.idiomas.join(', ')
                          : guia.idiomas || 'Español';

                        return (
                          <div
                            key={item.id}
                            className={`guide-portal-card ${isSelectedInCart ? 'selected-cart' : ''}`}
                          >
                            <div className="card-color-bar"></div>
                            <div className="card-body">
                              {/* Botón Favorito */}
                              <button
                                type="button"
                                className={`b2b-fav-star-btn ${isFav ? 'active' : ''}`}
                                title={
                                  isFav
                                    ? 'Quitar de Mis Guías Favoritos'
                                    : 'Guardar en Mis Guías Favoritos'
                                }
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleFavorite(guia.id);
                                }}
                              >
                                <Star
                                  size={16}
                                  fill={isFav ? '#f59e0b' : 'none'}
                                  color={isFav ? '#f59e0b' : '#94a3b8'}
                                />
                              </button>

                              {/* Click para abrir Perfil Público Completo + Credencial */}
                              <div
                                className="card-top"
                                onClick={() => {
                                  setProfileViewType('perfil');
                                  setSelectedGuideForCredential(guia);
                                }}
                                title="Haz clic para ver el Perfil Público Completo y Credencial del guía"
                              >
                                <div className="card-top-avatar">
                                  <img
                                    src={guia.foto_url || '/logo.webp'}
                                    alt={publicName}
                                    onError={(e) => {
                                      e.currentTarget.onerror = null;
                                      e.currentTarget.src = '/logo.webp';
                                    }}
                                  />
                                </div>
                                <div className="card-top-text">
                                  <h5>{publicName}</h5>
                                  <span className="guide-code">ID {guideCode}</span>
                                  <div className="credential-hint">
                                    <Eye size={11} /> Ver perfil y credencial
                                  </div>
                                </div>
                              </div>

                              {guia.titular_profesional && (
                                <p className="b2b-card-headline">{guia.titular_profesional}</p>
                              )}

                              <div className="card-info-row">
                                <span
                                  className={`level-tag ${(guia.nivel || 'full').toLowerCase()}`}
                                >
                                  {nivelInfo.icon} {nivelInfo.label}
                                </span>
                                <span className="b2b-tariff-pill">
                                  ${tarifaRef.toLocaleString('es-CL')} / día
                                </span>
                              </div>

                              <div className="card-info-row">
                                <div className="date-badge">
                                  <Calendar size={15} color="#0E5B4C" />
                                  {new Date(item.fecha + 'T00:00:00').toLocaleDateString(
                                    'es-CL',
                                    {
                                      weekday: 'short',
                                      day: '2-digit',
                                      month: 'short',
                                      year: 'numeric',
                                    }
                                  )}
                                </div>
                              </div>

                              <div className="languages-box">
                                <Globe size={14} color="#5a7a74" />
                                <span>Idiomas:</span>
                                <strong>{idiomasStr}</strong>
                              </div>
                            </div>

                            <div className="card-footer b2b-card-dual-footer">
                              <button
                                type="button"
                                className={`btn-add-multicart ${isSelectedInCart ? 'active' : ''}`}
                                onClick={() => handleToggleCartItem(item)}
                                title="Seleccionar varios días para reservar en lote"
                              >
                                {isSelectedInCart ? '✓ En selección' : '+ Multi-Día'}
                              </button>
                              <button
                                type="button"
                                className="btn-book-guide"
                                onClick={() => openBookingModalForItems([item], false)}
                              >
                                <CheckCircle size={16} />
                                Reservar Ahora
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
            </section>
          </>
        )}

        {/* ============================================================
            SECCIÓN APARTE: SERVICIOS DE TIENDA B2B
           ============================================================ */}
        {activeTab === 'tienda-b2b' && (() => {
          const storeCategories = Array.from(
            new Set(storeServices.map((s) => s.categoria).filter(Boolean))
          );
          const storeRegions = Array.from(
            new Set(storeServices.map((s) => s.region).filter(Boolean))
          );
          const qTienda = tiendaSearch.trim().toLowerCase();
          const filteredStoreServices = storeServices.filter((srv) => {
            if (tiendaCategoria !== 'todas' && srv.categoria !== tiendaCategoria) return false;
            if (tiendaRegion !== 'todas' && srv.region !== tiendaRegion) return false;
            if (tiendaIdioma !== 'todos') {
              const langs = Array.isArray(srv.idiomas)
                ? srv.idiomas.map((l) => String(l).toLowerCase())
                : [];
              if (!langs.some((l) => l.includes(tiendaIdioma.toLowerCase()))) return false;
            }
            if (qTienda) {
              const haystack = `${srv.titulo || ''} ${srv.descripcion || ''} ${srv.categoria || ''} ${srv.region || ''} ${srv.autor_nombre_publico || ''} ${srv.autor_codigo || ''}`.toLowerCase();
              if (!haystack.includes(qTienda)) return false;
            }
            return true;
          });
          const hasTiendaFilters =
            Boolean(qTienda) ||
            tiendaCategoria !== 'todas' ||
            tiendaRegion !== 'todas' ||
            tiendaIdioma !== 'todos';

          return (
          <section className="portal-results-section" style={{ gridColumn: '1 / -1' }}>
                <div className="card-filter" style={{ marginBottom: '1.25rem' }}>
                  <div className="card-filter-header">
                    <div className="card-filter-title-row">
                      <div className="card-filter-icon">
                        <Search size={18} />
                      </div>
                      <h4>Buscar Experiencias en Tienda</h4>
                    </div>
                    {hasTiendaFilters && (
                      <button
                        type="button"
                        className="btn-clear-filters"
                        style={{ marginTop: 0, width: 'auto', padding: '0.45rem 0.9rem' }}
                        onClick={() => {
                          setTiendaSearch('');
                          setTiendaCategoria('todas');
                          setTiendaRegion('todas');
                          setTiendaIdioma('todos');
                        }}
                      >
                        ✕ Limpiar filtros
                      </button>
                    )}
                  </div>

                  <div className="b2b-filters-horizontal-grid">
                    <div className="filter-group">
                      <label>Buscar por Nombre, Ruta o Guía</label>
                      <input
                        type="text"
                        placeholder="Ej: Embalse, Enoturismo o guía..."
                        value={tiendaSearch}
                        onChange={(e) => setTiendaSearch(e.target.value)}
                      />
                    </div>

                    <div className="filter-group">
                      <label>Categoría</label>
                      <select
                        value={tiendaCategoria}
                        onChange={(e) => setTiendaCategoria(e.target.value)}
                      >
                        <option value="todas">Todas las categorías</option>
                        {storeCategories.map((cat) => (
                          <option key={cat} value={cat}>{cat}</option>
                        ))}
                      </select>
                    </div>

                    <div className="filter-group">
                      <label>Región</label>
                      <select
                        value={tiendaRegion}
                        onChange={(e) => setTiendaRegion(e.target.value)}
                      >
                        <option value="todas">Todas las regiones</option>
                        {storeRegions.map((reg) => (
                          <option key={reg} value={reg}>{reg}</option>
                        ))}
                      </select>
                    </div>

                    <div className="filter-group">
                      <label>Idioma</label>
                      <select
                        value={tiendaIdioma}
                        onChange={(e) => setTiendaIdioma(e.target.value)}
                      >
                        <option value="todos">Todos los idiomas</option>
                        <option value="Español">Español</option>
                        <option value="Inglés">Inglés</option>
                        <option value="Portugués">Portugués</option>
                        <option value="Francés">Francés</option>
                        <option value="Alemán">Alemán</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="results-header">
                    <h3>
                      Experiencias y Servicios Operativos Publicados por Guías
                      <span className="results-count-badge">{filteredStoreServices.length}</span>
                    </h3>
                    <Link to="/tienda" className="btn-portal-refresh" style={{ textDecoration: 'none' }}>
                      <ExternalLink size={14} /> Ver Tienda Pública
                    </Link>
                  </div>

                  {filteredStoreServices.length === 0 ? (
                    <div className="portal-empty-state">
                      <div className="empty-icon">
                        <ShoppingBag size={30} />
                      </div>
                      <h4>No encontramos experiencias con esos filtros</h4>
                      <p>Prueba cambiando el nombre, categoría, región o limpia los filtros para ver todo el catálogo.</p>
                    </div>
                  ) : (
                  <div className="guides-grid-layout">
                    {filteredStoreServices.map((srv) => (
                      <div key={srv.id} className="guide-portal-card">
                        <div className="card-color-bar"></div>
                        <div className="card-body">
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              marginBottom: '0.6rem',
                            }}
                          >
                            <span className="level-tag full">{srv.categoria}</span>
                            <span className="b2b-tariff-pill">
                              ${Number(srv.precio_publico || 85000).toLocaleString('es-CL')} CLP
                            </span>
                          </div>
                          <h4 style={{ margin: '0 0 0.5rem', color: '#0A3B31', fontSize: '1.05rem' }}>
                            {srv.titulo}
                          </h4>
                          <p style={{ fontSize: '0.86rem', color: '#475569', lineHeight: 1.45 }}>
                            {srv.descripcion}
                          </p>
                          <div className="languages-box" style={{ marginTop: '0.75rem' }}>
                            <MapPin size={14} /> Región: <strong>{srv.region}</strong> ·{' '}
                            <Clock size={14} /> {srv.duracion}
                          </div>
                          <div className="languages-box" style={{ marginTop: '0.35rem' }}>
                            <Users size={14} /> Guía: <strong>{srv.autor_nombre_publico}</strong> (
                            {srv.autor_codigo})
                          </div>
                        </div>
                        <div className="card-footer" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          <button
                            type="button"
                            className="btn-portal-refresh"
                            style={{ width: '100%', justifyContent: 'center', padding: '0.55rem 1rem' }}
                            onClick={() => setSelectedStoreServiceModal(srv)}
                          >
                            <Eye size={15} /> Ver Detalle de la Experiencia
                          </button>
                          <button
                            type="button"
                            className="btn-book-guide"
                            onClick={() => {
                              const nextDate =
                                filtroFecha ||
                                new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0];
                              const syntheticItem = {
                                id: `demo-avail-srv-${Date.now()}`,
                                guia_id: srv.autor_id,
                                fecha: nextDate,
                                tarifa_servicio: Number(srv.precio_publico || 85000),
                                guias: {
                                  id: srv.autor_id,
                                  nombre: srv.autor_nombre_publico,
                                  foto_url: srv.autor_foto || '/logo.webp',
                                  nivel: srv.autor_nivel || 'full',
                                  idiomas: srv.idiomas || ['Español'],
                                },
                              };
                              openBookingModalForItems([syntheticItem], false);
                              setBriefingForm((prev) => ({
                                ...prev,
                                nombre_servicio: srv.titulo,
                                cantidad_pax: srv.cupo_maximo || 12,
                              }));
                            }}
                          >
                            <CheckCircle size={16} /> Solicitar este Servicio en 1 Clic
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  )}
                </div>
            </section>
          );
        })()}

        {/* ============================================================
            PESTAÑA 2: MIS RESERVAS Y ÓRDENES DE SERVICIO (BRIEFING + PAGO)
           ============================================================ */}
        {activeTab === 'mis-reservas' && (
          <section className="portal-full-width-section">
            {/* SECCIÓN MARKETPLACE PASO 6: SOLICITUDES EN CURSO */}
            {solicitudesMarketplace.length > 0 && (
              <div style={{ marginBottom: '2.5rem', background: '#fff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '1.5rem', boxShadow: '0 4px 14px rgba(0,0,0,0.03)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.2rem', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <h3 style={{ margin: 0, color: '#0A3B31', fontSize: '1.25rem', fontWeight: 800 }}>
                      ⚡ Solicitudes del Marketplace en Curso ({solicitudesMarketplace.length})
                    </h3>
                    <p style={{ margin: '4px 0 0', fontSize: '0.86rem', color: '#64748b' }}>
                      Flujo con SLA de aceptación, línea de tiempo en vivo y cobro semanal para empresas registradas.
                    </p>
                  </div>
                  <Link to="/reservar" className="btn btn-primary" style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }}>
                    + Nueva Solicitud
                  </Link>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.2rem' }}>
                  {solicitudesMarketplace.map((sol) => {
                    const estadoTexto =
                      typeof ESTADO_LABEL[sol.estado] === 'string'
                        ? ESTADO_LABEL[sol.estado]
                        : (ESTADO_LABEL[sol.estado]?.label || sol.estado || 'Solicitada');
                    const colorMap = {
                      solicitada: { color: '#0E5B4C', bg: '#e6f4f1' },
                      pendiente_guia: { color: '#0E5B4C', bg: '#e6f4f1' },
                      contraoferta: { color: '#b45309', bg: '#fef3c7' },
                      contraoferta_guia: { color: '#b45309', bg: '#fef3c7' },
                      aceptada: { color: '#15803d', bg: '#dcfce7' },
                      aceptada_esperando_pago: { color: '#15803d', bg: '#dcfce7' },
                      escalada: { color: '#b91c1c', bg: '#fee2e2' },
                      confirmada: { color: '#0284c7', bg: '#e0f2fe' },
                      ejecutada: { color: '#4338ca', bg: '#e0e7ff' },
                      rechazada: { color: '#b91c1c', bg: '#fee2e2' },
                      cancelada: { color: '#64748b', bg: '#f1f5f9' },
                      expirada: { color: '#94a3b8', bg: '#f8fafc' },
                    };
                    const stPalette = colorMap[sol.estado] || { color: '#64748b', bg: '#f1f5f9' };
                    return (
                      <div key={sol.id} style={{ border: '1px solid #e2e8f0', borderRadius: '14px', padding: '1.2rem', background: '#fafbfc', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
                            <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#0E5B4C', fontFamily: 'monospace' }}>
                              #{sol.folio || sol.id}
                            </span>
                            <span style={{ fontSize: '0.78rem', fontWeight: 700, padding: '3px 8px', borderRadius: '999px', background: stPalette.bg, color: stPalette.color }}>
                              {estadoTexto}
                            </span>
                          </div>

                          <h4 style={{ margin: '0 0 0.5rem', fontSize: '1.05rem', color: '#0A3B31', fontWeight: 800 }}>
                            {sol.servicio_titulo || 'Servicio de Guiado'}
                          </h4>

                          <div style={{ fontSize: '0.85rem', color: '#475569', display: 'flex', flexDirection: 'column', gap: '4px', marginBottom: '0.8rem' }}>
                            <div>📅 <strong>Fechas:</strong> {sol.fechas?.map(f => formatFechaLarga(f)).join(' · ') || sol.fecha_inicio} ({sol.fechas?.length || 1} días)</div>
                            <div>👤 <strong>Guía:</strong> {sol.guia_nombre_publico || 'Por asignar por Admin'}</div>
                            <div>👥 <strong>Pax:</strong> {sol.pax} personas · {sol.idioma}</div>
                            <div>💰 <strong>Tarifa Total:</strong> <span style={{ color: '#0E5B4C', fontWeight: 800 }}>{formatCLP(sol.precio?.total)}</span> <span style={{ fontSize: '0.75rem', color: '#64748b' }}>({sol.modo_cobro === 'semanal' ? 'Cobro semanal lunes a lunes' : 'Cobro anticipado Webpay'})</span></div>
                          </div>

                          {/* CONTRAOFERTA DEL GUÍA BANNER */}
                          {(sol.estado === 'contraoferta' || sol.estado === 'contraoferta_guia') && sol.contraoferta && (
                            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '10px', padding: '0.8rem', marginBottom: '0.8rem' }}>
                              <strong style={{ color: '#92400e', fontSize: '0.85rem', display: 'block' }}>
                                🔄 El guía propuso una fecha alternativa:
                              </strong>
                              <p style={{ margin: '3px 0 6px', color: '#78350f', fontSize: '0.88rem' }}>
                                📅 <strong>{formatFechaLarga(sol.contraoferta.fecha_inicio || sol.contraoferta.fecha_alternativa)}</strong>
                                {sol.contraoferta.nota && <span> — "{sol.contraoferta.nota}"</span>}
                              </p>
                              <div style={{ display: 'flex', gap: '6px' }}>
                                <button type="button" className="btn btn-primary" style={{ padding: '4px 10px', fontSize: '0.8rem' }} onClick={() => handleAcceptCounterOffer(sol.id)}>
                                  Aceptar nueva fecha
                                </button>
                                <button type="button" className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.8rem' }} onClick={() => handleRejectCounterOffer(sol.id)}>
                                  Rechazar
                                </button>
                              </div>
                            </div>
                          )}

                          {/* PAGO PENDIENTE ANTICIPADO */}
                          {(sol.estado === 'aceptada' || sol.estado === 'aceptada_esperando_pago') && sol.modo_cobro !== 'semanal' && (
                            <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '10px', padding: '0.8rem', marginBottom: '0.8rem' }}>
                              <strong style={{ color: '#1e40af', fontSize: '0.85rem', display: 'block' }}>
                                💳 El guía aceptó. Completa tu pago antes de 24h:
                              </strong>
                              <div style={{ marginTop: '6px' }}>
                                <WebpayPayButton
                                  refStr={buildPaymentRef('solicitud', sol.id)}
                                  amount={sol.precio?.total}
                                  description={'Pago solicitud #' + (sol.folio || sol.id)}
                                  label="Pagar vía Webpay Ahora"
                                  onPaid={() => fetchPortalData()}
                                  className="btn btn-primary"
                                />
                              </div>
                            </div>
                          )}
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.8rem', paddingTop: '0.8rem', borderTop: '1px solid #e2e8f0', gap: '8px' }}>
                          <Link to={'/solicitud/' + sol.id} className="btn-portal-refresh" style={{ textDecoration: 'none', fontSize: '0.82rem', padding: '5px 10px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <ExternalLink size={13} /> Línea de Tiempo
                          </Link>
                          {sol.estado !== 'confirmada' && sol.estado !== 'cancelada' && (
                            <button type="button" onClick={() => handleCancelMarketplaceSolicitud(sol.id)} style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: '0.8rem', cursor: 'pointer', textDecoration: 'underline' }}>
                              Cancelar
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="tab-section-header">
              <div>
                <h3>Mis Reservas y Órdenes de Servicio B2B</h3>
                <p style={{ margin: '4px 0 0', fontSize: '0.88rem', color: '#64748b' }}>
                  Revisa la confirmación 24h del guía, edita el Briefing Digital, imprime el voucher operativo o adjunta el comprobante de pago.
                </p>
              </div>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn-portal-refresh"
                  style={{
                    background: '#0E5B4C',
                    color: '#fff',
                    borderColor: '#0E5B4C',
                  }}
                  onClick={() => openPaymentModalForReservations([])}
                >
                  <CreditCard size={15} /> Pagar / Adjuntar Comprobante
                </button>
                <button onClick={fetchPortalData} className="btn-portal-refresh">
                  <RefreshCw size={14} /> Actualizar
                </button>
              </div>
            </div>

            {reservasActivas.length === 0 ? (
              <div
                className="portal-empty-state"
                style={{ border: 'none', borderRadius: 0 }}
              >
                <div className="empty-icon">
                  <Clock size={30} />
                </div>
                <h4>No tienes reservas próximas activas</h4>
                <p>
                  Dirígete a <strong>Buscar Guías / Tienda</strong> para programar tu próxima operación.
                </p>
              </div>
            ) : (
              <div className="booking-table-wrapper">
                <table className="portal-table">
                  <thead>
                    <tr>
                      <th>Fecha & Hora Citación</th>
                      <th>Guía Asignado</th>
                      <th>Tour & Briefing Operativo</th>
                      <th>Confirmación 24h</th>
                      <th>Tarifa & Estado Pago</th>
                      <th>Acciones Operativas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reservasActivas.map((res) => {
                      const meta = getServiceOrderMeta(res.id, res);
                      const guiaNombre = formatProtectedGuideName(res.guias?.nombre);
                      const guiaCode = getOfficialGuideCode(res.guias || {});
                      const within48h = isWithin48Hours(res.fecha);

                      return (
                        <tr key={res.id}>
                          <td>
                            <div style={{ fontWeight: 800, color: '#0A3B31' }}>
                              📅{' '}
                              {new Date(res.fecha + 'T00:00:00').toLocaleDateString('es-CL', {
                                weekday: 'short',
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </div>
                            <div style={{ fontSize: '0.82rem', color: '#0E5B4C', fontWeight: 700, marginTop: '3px' }}>
                              ⏰ Citación: {meta.hora_citacion || '08:30'} hrs
                            </div>
                          </td>

                          <td>
                            <div
                              className="table-guide-cell"
                              onClick={() => {
                                setProfileViewType('perfil');
                                setSelectedGuideForCredential(res.guias);
                              }}
                              title="Ver perfil público y credencial"
                            >
                              <img
                                src={res.guias?.foto_url || '/logo.webp'}
                                alt={guiaNombre}
                                className="table-guide-avatar"
                                onError={(e) => {
                                  e.currentTarget.onerror = null;
                                  e.currentTarget.src = '/logo.webp';
                                }}
                              />
                              <div>
                                <div className="table-guide-name">{guiaNombre}</div>
                                <div style={{ fontSize: '0.73rem', color: '#64748b' }}>
                                  ID {guiaCode}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td>
                            <div style={{ fontWeight: 800, color: '#0f172a' }}>
                              {res.nombre_servicio || 'Operación Guiada B2B'}
                            </div>
                            <div style={{ fontSize: '0.8rem', color: '#475569', marginTop: '3px' }}>
                              📍 {meta.punto_encuentro}
                            </div>
                            <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '2px' }}>
                              👥 {meta.cantidad_pax} pax · 🌐 {meta.idioma_operacion}
                            </div>
                          </td>

                          <td>
                            {meta.checkin_terreno_at ? (
                              <span className="badge-confirmed">
                                📍 En Punto de Encuentro
                              </span>
                            ) : meta.confirmado_24h_guia ? (
                              <span className="badge-confirmed">
                                <CheckCircle size={13} /> Asistencia Confirmada 24h
                              </span>
                            ) : (
                              <span className="b2b-badge-pending-24h">
                                <Clock size={13} /> Pendiente Check 24h
                              </span>
                            )}
                          </td>

                          <td>
                            <div style={{ fontWeight: 800, color: '#0A3B31', marginBottom: '4px' }}>
                              ${Number(meta.tarifa_servicio || 78000).toLocaleString('es-CL')} CLP
                            </div>
                            {meta.estado_pago_empresa === 'pagado_verificado' ? (
                              <span className="badge-confirmed">✅ Pagado y Facturado</span>
                            ) : meta.estado_pago_empresa === 'comprobante_enviado' ? (
                              <span className="b2b-badge-payment-review">
                                ⏳ Comprobante Enviado
                              </span>
                            ) : (
                              <button
                                type="button"
                                className="b2b-btn-pay-inline"
                                onClick={() => openPaymentModalForReservations([res.id])}
                              >
                                <CreditCard size={12} /> Adjuntar Pago
                              </button>
                            )}
                          </td>

                          <td>
                            <div className="b2b-table-actions-wrap">
                              <button
                                type="button"
                                className="b2b-action-chip"
                                onClick={() => setVoucherModal({ ...res, ...meta })}
                                title="Ver e imprimir Orden de Servicio B2B"
                              >
                                <Printer size={13} /> Orden
                              </button>

                              <button
                                type="button"
                                className="b2b-action-chip"
                                onClick={() => openBookingModalForItems([res], true, res)}
                                title="Editar Briefing Digital (Hora, Punto de encuentro, Pax)"
                              >
                                ✏️ Briefing
                              </button>

                              <button
                                type="button"
                                className="b2b-action-chip"
                                onClick={() => {
                                  setActiveTab('mensajes');
                                  setActiveChatChannel(String(res.guias?.id));
                                  setMobileChatOpen(true);
                                }}
                                title="Abrir chat hermético con el guía"
                              >
                                <MessageSquare size={13} /> Chat
                              </button>

                              {meta.solicitud_cancelacion?.estado === 'pendiente_admin' ? (
                                <span
                                  style={{
                                    fontSize: '0.75rem',
                                    color: '#b45309',
                                    fontWeight: 700,
                                  }}
                                >
                                  ⚠️ Cancelación en revisión Admin
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  className="b2b-action-chip danger"
                                  onClick={() => handleInitiateCancel(res)}
                                >
                                  <Trash2 size={13} />{' '}
                                  {within48h ? 'Solicitar Baja (<48h)' : 'Cancelar'}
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
            )}
          </section>
        )}

        {/* ============================================================
            PESTAÑA 3: SECCIÓN DE PAGOS, COMPROBANTES Y FACTURACIÓN B2B
           ============================================================ */}
        {activeTab === 'pagos' && (
          <EmpresaPagosSection
            empresaUser={empresaUser}
            pagosSubTab={pagosSubTab}
            setPagosSubTab={setPagosSubTab}
            companyBlockInfo={companyBlockInfo}
            statementsSemanales={statementsSemanales}
            expandedStatementWeek={expandedStatementWeek}
            setExpandedStatementWeek={setExpandedStatementWeek}
            fetchPortalData={fetchPortalData}
            companyBilling={companyBilling}
            setCompanyBilling={setCompanyBilling}
            handleSaveCompanyBilling={handleSaveCompanyBilling}
            savingBilling={savingBilling}
            totalMontoReservas={totalMontoReservas}
            totalPendientePago={totalPendientePago}
            totalEnValidacion={totalEnValidacion}
            totalPagadoVerificado={totalPagadoVerificado}
            misReservas={misReservas}
            paymentConfig={paymentConfig}
            copiedBankData={copiedBankData}
            handleCopyBankDetails={handleCopyBankDetails}
            openPaymentModalForReservations={openPaymentModalForReservations}
            pagosB2B={pagosB2B}
          />
        )}

        {/* ============================================================
            PESTAÑA 4: TURNOS ABIERTOS Y GUÍA SOS (<12H)
           ============================================================ */}
        {(activeTab === 'turnos-sos' || activeTab === 'solicitud-guia') && (
          <EmpresaTurnosSection
            activeTab={activeTab}
            openShifts={openShifts}
            shiftForm={shiftForm}
            setShiftForm={setShiftForm}
            todayStr={todayStr}
            regionesChile={REGIONES_CHILE}
            submittingShift={submittingShift}
            handlePublishOpenShift={handlePublishOpenShift}
            handleViewApplicantProfile={handleViewApplicantProfile}
            handleAssignApplicant={handleAssignApplicant}
          />
        )}

        {/* ============================================================
            PESTAÑA 5: SERVICIOS EJECUTADOS Y REPETICIÓN EN 1 CLIC
           ============================================================ */}
        {activeTab === 'ejecutados' && (
          <EmpresaEjecutadosSection
            empresaUser={empresaUser}
            serviciosEjecutados={serviciosEjecutados}
            evaluacionesB2B={evaluacionesB2B}
            setEvaluacionesB2B={setEvaluacionesB2B}
            fetchPortalData={fetchPortalData}
            handleRepeatService={handleRepeatService}
          />
        )}

        {/* ============================================================
            PESTAÑA 6: MENSAJERÍA HERMÉTICA B2B
           ============================================================ */}
        {activeTab === 'mensajes' && (
          <EmpresaMensajesSection
            empresaUser={empresaUser}
            activeOperator={activeOperator}
            misReservas={misReservas}
            empresaChats={empresaChats}
            chatUnreadByRoom={chatUnreadByRoom}
            activeChatChannel={activeChatChannel}
            setActiveChatChannel={setActiveChatChannel}
            activeChatRoom={activeChatRoom}
            loadingChatRoom={loadingChatRoom}
            mobileChatOpen={mobileChatOpen}
            setMobileChatOpen={setMobileChatOpen}
            refreshEmpresaChats={refreshEmpresaChats}
            demoGuideChatItems={DEMO_GUIDE_CHAT_ITEMS}
          />
        )}

        {/* ============================================================
            PESTAÑA 7: PERFIL DE FACTURACIÓN Y PLANTILLAS DE EMPRESA
           ============================================================ */}
        {activeTab === 'perfil-empresa' && (
          <section className="portal-full-width-section" style={{ padding: '1.75rem' }}>
              <h3 style={{ marginTop: 0, marginBottom: '0.35rem', color: '#0A3B31' }}>
                Configuración de Empresa y Facturación SII
              </h3>
              <p style={{ color: '#64748b', marginBottom: '1.5rem', fontSize: '0.88rem' }}>
                Edita la información de contacto operativo de tu agencia y los datos tributarios para la emisión de tus Facturas Electrónicas SII.
              </p>

              <form onSubmit={handleSaveCompanyBilling} style={{ maxWidth: '880px' }}>
                <div className="b2b-form-2col">
                  <div className="form-group-portal">
                    <label>Razón Social / Nombre de la Empresa *</label>
                    <input
                      type="text"
                      required
                      value={companyBilling.nombre_empresa || ''}
                      onChange={(e) =>
                        setCompanyBilling({ ...companyBilling, nombre_empresa: e.target.value })
                      }
                    />
                  </div>
                  <div className="form-group-portal">
                    <label>RUT Empresa (Facturación SII) *</label>
                    <input
                      type="text"
                      required
                      placeholder="76.000.000-0"
                      value={companyBilling.rut_empresa || ''}
                      onChange={(e) =>
                        setCompanyBilling({ ...companyBilling, rut_empresa: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="b2b-form-2col">
                  <div className="form-group-portal">
                    <label>Nombre de Contacto Principal</label>
                    <input
                      type="text"
                      placeholder="Ej: María González"
                      value={companyBilling.contacto_nombre ?? empresaUser.contacto_nombre ?? ''}
                      onChange={(e) =>
                        setCompanyBilling({ ...companyBilling, contacto_nombre: e.target.value })
                      }
                    />
                  </div>
                  <div className="form-group-portal">
                    <label>Teléfono Operativo / Tráfico 24/7</label>
                    <input
                      type="text"
                      placeholder="+56 9 ..."
                      value={companyBilling.telefono_operaciones ?? empresaUser.telefono ?? ''}
                      onChange={(e) =>
                        setCompanyBilling({
                          ...companyBilling,
                          telefono_operaciones: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>

                <div className="b2b-form-2col">
                  <div className="form-group-portal">
                    <label>Giro Comercial</label>
                    <input
                      type="text"
                      value={companyBilling.giro_empresa || ''}
                      onChange={(e) =>
                        setCompanyBilling({ ...companyBilling, giro_empresa: e.target.value })
                      }
                    />
                  </div>
                  <div className="form-group-portal">
                    <label>Ciudad / Sede Operativa</label>
                    <input
                      type="text"
                      placeholder="Ej: Santiago"
                      value={companyBilling.ciudad ?? empresaUser.ciudad ?? ''}
                      onChange={(e) =>
                        setCompanyBilling({ ...companyBilling, ciudad: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="b2b-form-2col">
                  <div className="form-group-portal">
                    <label>Dirección Tributaria / Comuna</label>
                    <input
                      type="text"
                      value={companyBilling.direccion_facturacion || ''}
                      onChange={(e) =>
                        setCompanyBilling({
                          ...companyBilling,
                          direccion_facturacion: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="form-group-portal">
                    <label>Correo Recepción de Facturas (DTE)</label>
                    <input
                      type="email"
                      value={companyBilling.email_facturacion || ''}
                      onChange={(e) =>
                        setCompanyBilling({
                          ...companyBilling,
                          email_facturacion: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>

                <div
                  style={{
                    marginTop: '1rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '1rem',
                    flexWrap: 'wrap',
                  }}
                >
                  <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                    Correo de acceso al portal: <strong>{empresaUser.email}</strong>
                  </span>
                  <button
                    type="submit"
                    className="btn-portal-submit"
                    style={{ width: 'auto', minWidth: '240px', marginTop: 0 }}
                    disabled={savingBilling}
                  >
                    {savingBilling ? 'Guardando cambios...' : 'Guardar Información de Empresa'}
                  </button>
                </div>
              </form>
          </section>
        )}

        {/* ============================================================
            PESTAÑA 8: ACUERDO COMERCIAL MARKETPLACE B2B
           ============================================================ */}
        {activeTab === 'acuerdo-marketplace' && (
          <EmpresaContratoSection
            empresaUser={empresaUser}
            setEmpresaUser={setEmpresaUser}
            companyMigrationStatus={companyMigrationStatus}
            setCompanyMigrationStatus={setCompanyMigrationStatus}
            setCompanyMigrationModalOpen={setCompanyMigrationModalOpen}
          />
        )}
        </Suspense>
      </div>
      )}

      {/* =================================================================
          MODAL 1: PERFIL PÚBLICO COMPLETO + CREDENCIAL DEL GUÍA
         ================================================================= */}
      {selectedGuideForCredential && (
        <div
          className="portal-modal-overlay"
          onClick={() => setSelectedGuideForCredential(null)}
        >
          <div
            className="portal-modal-box"
            style={{ maxWidth: '980px', maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="portal-modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <h3>
                  Ficha Oficial del Guía:{' '}
                  {formatProtectedGuideName(selectedGuideForCredential.nombre)}
                </h3>
                <button
                  type="button"
                  className={`b2b-action-chip ${profileViewType === 'perfil' ? 'active' : ''}`}
                  onClick={() => setProfileViewType('perfil')}
                >
                  👤 Perfil Público Completo
                </button>
                <button
                  type="button"
                  className={`b2b-action-chip ${profileViewType === 'credencial' ? 'active' : ''}`}
                  onClick={() => setProfileViewType('credencial')}
                >
                  🪪 Credencial Verificada
                </button>
                <button
                  type="button"
                  className="b2b-action-chip"
                  onClick={() => handleToggleFavorite(selectedGuideForCredential.id)}
                >
                  <Star
                    size={13}
                    fill={
                      favoriteGuideIds.includes(String(selectedGuideForCredential.id))
                        ? '#f59e0b'
                        : 'none'
                    }
                    color="#f59e0b"
                  />{' '}
                  {favoriteGuideIds.includes(String(selectedGuideForCredential.id))
                    ? 'En Mis Favoritos'
                    : 'Guardar en Favoritos'}
                </button>
              </div>
              <button
                className="portal-modal-close"
                onClick={() => setSelectedGuideForCredential(null)}
              >
                <XCircle size={22} />
              </button>
            </div>

            <div style={{ padding: '1rem' }}>
              <Suspense
                fallback={
                  <div style={{ padding: '2rem', textAlign: 'center' }}>
                    Cargando módulo corporativo B2B...
                  </div>
                }
              >
                {profileViewType === 'perfil' ? (
                  <PerfilGuiaPublico
                    isPreview={true}
                    previewData={selectedGuideForCredential}
                  />
                ) : (
                  <GuideCredential
                    guide={selectedGuideForCredential}
                    onClose={() => setSelectedGuideForCredential(null)}
                  />
                )}
              </Suspense>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================
          MODAL 2: RESERVA CON BRIEFING DIGITAL + PLANTILLAS DE TOURS
         ================================================================= */}
      {bookingModal && (
        <div
          className="portal-modal-overlay"
          onClick={() => !bookingLoading && setBookingModal(null)}
        >
          <div
            className="portal-modal-box"
            style={{ maxWidth: '640px', maxHeight: '92vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="portal-modal-header">
              <h3>
                {bookingModal.isEdit
                  ? '✏️ Editar Orden de Servicio / Briefing Digital'
                  : `📋 Confirmar Reserva y Briefing Operativo (${bookingModal.items.length} ${bookingModal.items.length === 1 ? 'día' : 'días'})`}
              </h3>
              <button
                className="portal-modal-close"
                onClick={() => !bookingLoading && setBookingModal(null)}
              >
                <XCircle size={20} />
              </button>
            </div>

            <div className="portal-modal-body">
              {/* RESUMEN DE BLOQUES SELECCIONADOS */}
              <div className="portal-modal-info">
                {bookingModal.items.map((it, idx) => (
                  <div key={idx} className="portal-modal-info-row">
                    <span className="portal-modal-label">Día {idx + 1}</span>
                    <span className="portal-modal-value">
                      {formatProtectedGuideName(it.guias?.nombre || it.guia_nombre)} · 📅{' '}
                      {new Date(it.fecha + 'T00:00:00').toLocaleDateString('es-CL')} · $
                      {Number(
                        it.tarifa_servicio || getSuggestedTariffByLevel(it.guias?.nivel || 'full')
                      ).toLocaleString('es-CL')}{' '}
                      CLP
                    </span>
                  </div>
                ))}
              </div>

              {/* SELECTOR DE PLANTILLA RÁPIDA DE TOUR FRECUENTE */}
              <div className="b2b-template-picker">
                <label>⚡ Autocompletar con Plantilla de Ruta Frecuente (Opcional):</label>
                <select
                  defaultValue=""
                  onChange={(e) => handleApplyTourTemplate(e.target.value)}
                >
                  <option value="">-- Seleccionar una ruta frecuente de tu agencia --</option>
                  {tourTemplates.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.nombre_plantilla}
                    </option>
                  ))}
                </select>
              </div>

              <div className="portal-modal-field" style={{ marginBottom: '0.85rem' }}>
                <label>🗺️ Nombre del Tour / Operación *</label>
                <input
                  type="text"
                  placeholder="Ej: Trekking Glaciar El Morado / City Tour Santiago"
                  value={briefingForm.nombre_servicio}
                  onChange={(e) =>
                    setBriefingForm({ ...briefingForm, nombre_servicio: e.target.value })
                  }
                />
              </div>

              <div className="b2b-form-2col">
                <div className="portal-modal-field" style={{ marginBottom: '0.85rem' }}>
                  <label>⏰ Hora de Citación del Guía *</label>
                  <input
                    type="time"
                    value={briefingForm.hora_citacion}
                    onChange={(e) =>
                      setBriefingForm({ ...briefingForm, hora_citacion: e.target.value })
                    }
                  />
                </div>
                <div className="portal-modal-field" style={{ marginBottom: '0.85rem' }}>
                  <label>👥 Cantidad de Pasajeros (Pax) *</label>
                  <input
                    type="number"
                    min="1"
                    value={briefingForm.cantidad_pax}
                    onChange={(e) =>
                      setBriefingForm({ ...briefingForm, cantidad_pax: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="b2b-form-2col">
                <div className="portal-modal-field" style={{ marginBottom: '0.85rem' }}>
                  <label>📍 Punto de Encuentro Exacto *</label>
                  <input
                    type="text"
                    placeholder="Ej: Lobby Hotel Mandarin Oriental / Metro Baquedano"
                    value={briefingForm.punto_encuentro}
                    onChange={(e) =>
                      setBriefingForm({ ...briefingForm, punto_encuentro: e.target.value })
                    }
                  />
                </div>
                <div className="portal-modal-field" style={{ marginBottom: '0.85rem' }}>
                  <label>🌐 Idioma del Grupo</label>
                  <input
                    type="text"
                    placeholder="Ej: Inglés / Portugués"
                    value={briefingForm.idioma_operacion}
                    onChange={(e) =>
                      setBriefingForm({ ...briefingForm, idioma_operacion: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="portal-modal-field" style={{ marginBottom: '0.85rem' }}>
                <label>🚐 Datos de Transporte / Vehículo y Chofer</label>
                <input
                  type="text"
                  placeholder="Ej: Van Sprinter Patente PPKL-82 · Chofer Juan Pérez"
                  value={briefingForm.datos_transporte}
                  onChange={(e) =>
                    setBriefingForm({ ...briefingForm, datos_transporte: e.target.value })
                  }
                />
              </div>

              <div className="portal-modal-field" style={{ marginBottom: '0.85rem' }}>
                <label>📝 Instrucciones Operativas / Restricciones del Grupo</label>
                <input
                  type="text"
                  placeholder="Ej: 2 pasajeros tercera edad, confirmar entradas o vouchers..."
                  value={briefingForm.observaciones_operativas}
                  onChange={(e) =>
                    setBriefingForm({
                      ...briefingForm,
                      observaciones_operativas: e.target.value,
                    })
                  }
                />
              </div>

              {!bookingModal.isEdit && (
                <label className="b2b-fav-checkbox">
                  <input
                    type="checkbox"
                    checked={briefingForm.guardar_como_plantilla}
                    onChange={(e) =>
                      setBriefingForm({
                        ...briefingForm,
                        guardar_como_plantilla: e.target.checked,
                      })
                    }
                  />
                  <span>
                    💾 Guardar estos datos como Plantilla de Ruta Frecuente para próximas reservas
                  </span>
                </label>
              )}
            </div>

            <div className="portal-modal-footer">
              <button
                className="portal-modal-btn-cancel"
                onClick={() => setBookingModal(null)}
                disabled={bookingLoading}
              >
                Cancelar
              </button>
              <button
                className="portal-modal-btn-confirm"
                onClick={handleConfirmBooking}
                disabled={bookingLoading}
              >
                {bookingLoading
                  ? 'Procesando...'
                  : bookingModal.isEdit
                    ? '✓ Guardar Cambios del Briefing'
                    : '✓ Confirmar Reserva y Emitir Orden'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================
          MODAL 3: ADJUNTAR COMPROBANTE DE PAGO / ORDEN DE COMPRA B2B
         ================================================================= */}
      {showPaymentModal && (
        <div
          className="portal-modal-overlay"
          onClick={() => !submittingPayment && setShowPaymentModal(false)}
        >
          <div
            className="portal-modal-box"
            style={{ maxWidth: '640px', maxHeight: '92vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="portal-modal-header">
              <h3>💳 Informar Pago o Adjuntar Comprobante / Orden de Compra</h3>
              <button
                className="portal-modal-close"
                onClick={() => !submittingPayment && setShowPaymentModal(false)}
              >
                <XCircle size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmitPaymentReceipt} className="portal-modal-body">
              <div style={{ marginBottom: '1rem' }}>
                <label
                  style={{
                    display: 'block',
                    fontSize: '0.8rem',
                    fontWeight: 800,
                    color: '#0A3B31',
                    marginBottom: '6px',
                    textTransform: 'uppercase',
                  }}
                >
                  1. Selecciona las reservas que cubre este pago:
                </label>
                <div className="b2b-pay-reservations-checklist">
                  {misReservas.map((r) => {
                    const checked = selectedReservaIdsForPay.includes(String(r.id));
                    return (
                      <label key={r.id} className="b2b-pay-check-row">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleToggleReservaInPayment(r.id)}
                        />
                        <span>
                          <strong>{r.nombre_servicio || 'Servicio B2B'}</strong> ({r.fecha}) ·{' '}
                          {formatProtectedGuideName(r.guias?.nombre)}
                        </span>
                        <strong style={{ marginLeft: 'auto', color: '#0E5B4C' }}>
                          ${Number(r.tarifa_servicio || 78000).toLocaleString('es-CL')}
                        </strong>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="b2b-form-2col">
                <div className="portal-modal-field" style={{ marginBottom: '0.85rem' }}>
                  <label>Método de Pago *</label>
                  <select
                    value={paymentForm.metodo_pago}
                    onChange={(e) =>
                      setPaymentForm({ ...paymentForm, metodo_pago: e.target.value })
                    }
                    style={{
                      width: '100%',
                      padding: '0.8rem',
                      borderRadius: '10px',
                      border: '1.5px solid #d4e4e0',
                    }}
                  >
                    <option value="Transferencia Bancaria">Transferencia Bancaria</option>
                    <option value="Pago Online Webpay / Flow">Pago Online Webpay / Flow</option>
                    <option value="Orden de Compra (OC 30 días)">
                      Orden de Compra (OC Corporativa)
                    </option>
                  </select>
                </div>

                <div className="portal-modal-field" style={{ marginBottom: '0.85rem' }}>
                  <label>N° Operación / Folio OC *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej: TRF-884120 o OC-4502"
                    value={paymentForm.numero_operacion}
                    onChange={(e) =>
                      setPaymentForm({ ...paymentForm, numero_operacion: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="b2b-form-2col">
                <div className="portal-modal-field" style={{ marginBottom: '0.85rem' }}>
                  <label>Concepto del Pago *</label>
                  <input
                    type="text"
                    required
                    value={paymentForm.concepto}
                    onChange={(e) =>
                      setPaymentForm({ ...paymentForm, concepto: e.target.value })
                    }
                  />
                </div>

                <div className="portal-modal-field" style={{ marginBottom: '0.85rem' }}>
                  <label>Monto Total Pagado (CLP) *</label>
                  <input
                    type="number"
                    required
                    value={paymentForm.monto_total}
                    onChange={(e) =>
                      setPaymentForm({ ...paymentForm, monto_total: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="portal-modal-field" style={{ marginBottom: '0.85rem' }}>
                <label>📎 Adjuntar Comprobante (PDF, Imagen JPG/PNG o Voucher)</label>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={(e) =>
                    setPaymentForm({
                      ...paymentForm,
                      comprobante_file: e.target.files?.[0] || null,
                    })
                  }
                />
              </div>

              <div className="portal-modal-field" style={{ marginBottom: '0.5rem' }}>
                <label>Notas para Facturación SII (RUT, Centro de Costo, Glosa)</label>
                <input
                  type="text"
                  value={paymentForm.notas_empresa}
                  onChange={(e) =>
                    setPaymentForm({ ...paymentForm, notas_empresa: e.target.value })
                  }
                />
              </div>

              <div className="portal-modal-footer" style={{ padding: '1rem 0 0' }}>
                <button
                  type="button"
                  className="portal-modal-btn-cancel"
                  onClick={() => setShowPaymentModal(false)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="portal-modal-btn-confirm"
                  disabled={submittingPayment}
                >
                  {submittingPayment
                    ? 'Subiendo comprobante...'
                    : '✓ Enviar Comprobante a Finanzas'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================
          MODAL 4: VOUCHER / ORDEN DE SERVICIO B2B IMPRIMIBLE
         ================================================================= */}
      {voucherModal && (
        <div className="portal-modal-overlay" onClick={() => setVoucherModal(null)}>
          <div
            className="portal-modal-box"
            style={{ maxWidth: '580px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="portal-modal-header">
              <h3>📄 Orden de Servicio Oficial B2B</h3>
              <button className="portal-modal-close" onClick={() => setVoucherModal(null)}>
                <XCircle size={20} />
              </button>
            </div>
            <div className="portal-modal-body">
              <div className="portal-modal-info">
                <div className="portal-modal-info-row">
                  <span className="portal-modal-label">Agencia</span>
                  <span className="portal-modal-value">{empresaUser.nombre_empresa}</span>
                </div>
                <div className="portal-modal-info-row">
                  <span className="portal-modal-label">Tour</span>
                  <span className="portal-modal-value">
                    {voucherModal.nombre_servicio || 'Operación Guiada B2B'}
                  </span>
                </div>
                <div className="portal-modal-info-row">
                  <span className="portal-modal-label">Fecha</span>
                  <span className="portal-modal-value">
                    {voucherModal.fecha} · Citación {voucherModal.hora_citacion || '08:30'} hrs
                  </span>
                </div>
                <div className="portal-modal-info-row">
                  <span className="portal-modal-label">Guía</span>
                  <span className="portal-modal-value">
                    {formatProtectedGuideName(voucherModal.guias?.nombre)} (
                    {getOfficialGuideCode(voucherModal.guias || {})})
                  </span>
                </div>
                <div className="portal-modal-info-row">
                  <span className="portal-modal-label">Encuentro</span>
                  <span className="portal-modal-value">{voucherModal.punto_encuentro}</span>
                </div>
                <div className="portal-modal-info-row">
                  <span className="portal-modal-label">Grupo</span>
                  <span className="portal-modal-value">
                    {voucherModal.cantidad_pax} pasajeros · Idioma: {voucherModal.idioma_operacion}
                  </span>
                </div>
                <div className="portal-modal-info-row">
                  <span className="portal-modal-label">Transporte</span>
                  <span className="portal-modal-value">{voucherModal.datos_transporte}</span>
                </div>
                {voucherModal.observaciones_operativas && (
                  <div className="portal-modal-info-row">
                    <span className="portal-modal-label">Notas</span>
                    <span className="portal-modal-value">
                      {voucherModal.observaciones_operativas}
                    </span>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <a
                  href={buildGoogleCalendarUrl({
                    titulo: voucherModal.nombre_servicio,
                    fecha: voucherModal.fecha,
                    horaCitacion: voucherModal.hora_citacion,
                    puntoEncuentro: voucherModal.punto_encuentro,
                    agenciaNombre: empresaUser.nombre_empresa,
                    cantidadPax: voucherModal.cantidad_pax,
                    idioma: voucherModal.idioma_operacion,
                    datosTransporte: voucherModal.datos_transporte,
                    observaciones: voucherModal.observaciones_operativas,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="b2b-action-chip"
                  style={{ textDecoration: 'none' }}
                >
                  📅 Agregar a Google Calendar
                </a>
                <button
                  type="button"
                  className="b2b-action-chip"
                  onClick={() =>
                    printServiceOrderPdf(
                      {
                        ...voucherModal,
                        guia_nombre: formatProtectedGuideName(voucherModal.guias?.nombre),
                        guia_codigo: getOfficialGuideCode(voucherModal.guias || {}),
                      },
                      empresaUser.nombre_empresa
                    )
                  }
                >
                  <Printer size={14} /> Imprimir / Guardar PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================
          MODAL 5: CANCELACIÓN PROTEGIDA (<48 HORAS)
         ================================================================= */}
      {cancelModal && (
        <div className="portal-modal-overlay" onClick={() => setCancelModal(null)}>
          <div className="portal-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="portal-modal-header">
              <h3>⚠️ Solicitud de Cancelación (&lt;48 Horas)</h3>
              <button className="portal-modal-close" onClick={() => setCancelModal(null)}>
                <XCircle size={20} />
              </button>
            </div>
            <form onSubmit={handleConfirmProtectedCancel48h} className="portal-modal-body">
              <p style={{ fontSize: '0.9rem', color: '#475569', lineHeight: 1.5 }}>
                Este servicio está programado dentro de las próximas <strong>48 horas</strong> (
                {cancelModal.fecha}). Por protocolo de protección operativa del guía y la agencia, la baja es gestionada por Administración.
              </p>
              <div className="portal-modal-field">
                <label>Motivo de la cancelación o reprogramación *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Vuelo reprogramado / Cierre climático de ruta..."
                  value={cancelMotivo}
                  onChange={(e) => setCancelMotivo(e.target.value)}
                />
              </div>
              <div className="portal-modal-footer" style={{ padding: '1rem 0 0' }}>
                <button
                  type="button"
                  className="portal-modal-btn-cancel"
                  onClick={() => setCancelModal(null)}
                >
                  Volver
                </button>
                <button type="submit" className="portal-modal-btn-confirm">
                  Enviar Solicitud a Administración
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedStoreServiceModal && (
        <div
          className="portal-modal-overlay"
          onClick={() => setSelectedStoreServiceModal(null)}
        >
          <div
            className="portal-modal-box"
            style={{ maxWidth: '640px', maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="portal-modal-header">
              <h3>{selectedStoreServiceModal.titulo}</h3>
              <button
                type="button"
                className="portal-modal-close"
                onClick={() => setSelectedStoreServiceModal(null)}
              >
                <XCircle size={20} />
              </button>
            </div>
            <div className="portal-modal-body">
              <img
                src={selectedStoreServiceModal.foto_url || selectedStoreServiceModal.imagen_portada || '/fondo-hero.webp'}
                alt={selectedStoreServiceModal.titulo}
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = '/fondo-hero.webp';
                }}
                style={{
                  width: '100%',
                  height: '200px',
                  objectFit: 'cover',
                  borderRadius: '12px',
                  marginBottom: '1rem',
                }}
              />

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '0.85rem' }}>
                <span className="level-tag full">{selectedStoreServiceModal.categoria || 'Experiencia Turística'}</span>
                <span className="b2b-tariff-pill" style={{ fontSize: '0.95rem' }}>
                  ${Number(selectedStoreServiceModal.precio_publico || 85000).toLocaleString('es-CL')} CLP
                </span>
              </div>

              <p style={{ fontSize: '0.92rem', color: '#334155', lineHeight: 1.55, marginBottom: '1rem' }}>
                {selectedStoreServiceModal.descripcion}
              </p>

              <div className="portal-modal-info" style={{ marginBottom: '1rem' }}>
                <div className="portal-modal-info-row">
                  <span className="portal-modal-label">Guía Autor</span>
                  <span className="portal-modal-value">
                    {selectedStoreServiceModal.autor_nombre_publico} ({selectedStoreServiceModal.autor_codigo})
                  </span>
                </div>
                <div className="portal-modal-info-row">
                  <span className="portal-modal-label">Región</span>
                  <span className="portal-modal-value">{selectedStoreServiceModal.region || 'Por definir'}</span>
                </div>
                <div className="portal-modal-info-row">
                  <span className="portal-modal-label">Duración</span>
                  <span className="portal-modal-value">{selectedStoreServiceModal.duracion || 'Jornada completa'}</span>
                </div>
                <div className="portal-modal-info-row">
                  <span className="portal-modal-label">Cupo Máximo</span>
                  <span className="portal-modal-value">{selectedStoreServiceModal.cupo_maximo || 12} pasajeros</span>
                </div>
                {Array.isArray(selectedStoreServiceModal.idiomas) && selectedStoreServiceModal.idiomas.length > 0 && (
                  <div className="portal-modal-info-row">
                    <span className="portal-modal-label">Idiomas</span>
                    <span className="portal-modal-value">{selectedStoreServiceModal.idiomas.join(', ')}</span>
                  </div>
                )}
                {selectedStoreServiceModal.punto_encuentro && (
                  <div className="portal-modal-info-row">
                    <span className="portal-modal-label">Encuentro</span>
                    <span className="portal-modal-value">{selectedStoreServiceModal.punto_encuentro}</span>
                  </div>
                )}
                {selectedStoreServiceModal.incluye && (
                  <div className="portal-modal-info-row">
                    <span className="portal-modal-label">Incluye</span>
                    <span className="portal-modal-value">{selectedStoreServiceModal.incluye}</span>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                <Link
                  to={`/tienda/${selectedStoreServiceModal.id}`}
                  className="btn-portal-refresh"
                  style={{ textDecoration: 'none' }}
                >
                  <ExternalLink size={14} /> Abrir Ficha en Tienda
                </Link>
                <button
                  type="button"
                  className="btn-book-guide"
                  style={{ width: 'auto' }}
                  onClick={() => {
                    const srv = selectedStoreServiceModal;
                    setSelectedStoreServiceModal(null);
                    const nextDate =
                      filtroFecha ||
                      new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0];
                    const syntheticItem = {
                      id: `demo-avail-srv-${Date.now()}`,
                      guia_id: srv.autor_id,
                      fecha: nextDate,
                      tarifa_servicio: Number(srv.precio_publico || 85000),
                      guias: {
                        id: srv.autor_id,
                        nombre: srv.autor_nombre_publico,
                        foto_url: srv.autor_foto || '/logo.webp',
                        nivel: srv.autor_nivel || 'full',
                        idiomas: srv.idiomas || ['Español'],
                      },
                    };
                    openBookingModalForItems([syntheticItem], false);
                    setBriefingForm((prev) => ({
                      ...prev,
                      nombre_servicio: srv.titulo,
                      cantidad_pax: srv.cupo_maximo || 12,
                    }));
                  }}
                >
                  <CheckCircle size={15} /> Solicitar este Servicio
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {operatorModalOpen && (
        <div
          className="portal-modal-overlay"
          onClick={() => {
            if (activeOperator) setOperatorModalOpen(false);
          }}
        >
          <div
            className="portal-modal-box"
            style={{ maxWidth: '580px', maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="portal-modal-header" style={{ padding: '1.25rem 1.5rem' }}>
              <div>
                <h3 style={{ margin: 0, color: '#0A3B31' }}>¿Quién está operando hoy?</h3>
                <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: '#64748b' }}>
                  Identifícate para que tus solicitudes de servicio y chats queden registrados a tu nombre.
                </p>
              </div>
              {activeOperator && (
                <button
                  type="button"
                  className="btn-close-modal"
                  onClick={() => setOperatorModalOpen(false)}
                  aria-label="Cerrar"
                  style={{
                    width: '34px',
                    height: '34px',
                    borderRadius: '999px',
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    color: '#0A3B31',
                    fontSize: '1.15rem',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  ×
                </button>
              )}
            </div>

            <div style={{ padding: '1.25rem 1.5rem' }}>
            {pendingPinOperator && (
              <form
                onSubmit={handleVerifyOperatorPin}
                style={{
                  padding: '1rem 1.15rem',
                  borderRadius: '12px',
                  background: '#ecfdf5',
                  border: '1.5px solid #0E5B4C',
                  marginBottom: '1rem',
                }}
              >
                <strong style={{ display: 'block', color: '#0A3B31', fontSize: '0.92rem', marginBottom: '4px' }}>
                  🔒 Ingresa el PIN de {pendingPinOperator.nombre_completo}
                </strong>
                <p style={{ margin: '0 0 0.75rem', fontSize: '0.8rem', color: '#475569' }}>
                  {String(empresaUser?.id || '').startsWith('demo-')
                    ? `PIN de demostración: ${pendingPinOperator.pin_acceso}`
                    : 'Ingresa tu PIN personal de 4 dígitos para cambiar de usuario.'}
                </p>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    autoFocus
                    required
                    placeholder="••••"
                    value={pinInput}
                    onChange={(e) => {
                      setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                      setPinError('');
                    }}
                    style={{
                      width: '120px',
                      padding: '0.5rem 0.75rem',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '1.05rem',
                      letterSpacing: '0.3em',
                      textAlign: 'center',
                      fontWeight: 800,
                      background: '#ffffff',
                    }}
                  />
                  <button
                    type="submit"
                    className="btn-portal-submit"
                    style={{ width: 'auto', marginTop: 0, padding: '0.52rem 1rem' }}
                  >
                    Confirmar PIN →
                  </button>
                  <button
                    type="button"
                    className="btn-portal-outline"
                    style={{ padding: '0.5rem 0.85rem' }}
                    onClick={() => {
                      setPendingPinOperator(null);
                      setPinInput('');
                      setPinError('');
                    }}
                  >
                    Cancelar
                  </button>
                </div>
                {pinError && (
                  <p style={{ margin: '6px 0 0', fontSize: '0.8rem', color: '#dc2626', fontWeight: 700 }}>
                    {pinError}
                  </p>
                )}
              </form>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginBottom: '1rem' }}>
              {teamOperators.length === 0 ? (
                <div style={{ padding: '1rem', borderRadius: '10px', background: '#f8fafc', border: '1px dashed #cbd5e1', color: '#64748b', fontSize: '0.85rem', textAlign: 'center' }}>
                  Aún no hay operadores registrados en {empresaUser.nombre_empresa}. Agrega el primero abajo.
                </div>
              ) : (
                teamOperators.map((op) => {
                  const isSelected = activeOperator && String(activeOperator.id) === String(op.id);
                  return (
                    <div
                      key={op.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.75rem',
                        padding: '0.75rem 1rem',
                        borderRadius: '12px',
                        border: isSelected ? '2px solid #0E5B4C' : '1px solid #e2e8f0',
                        background: isSelected ? '#ecfdf5' : '#ffffff',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => handleRequestOperatorSelect(op)}
                        style={{
                          flex: 1,
                          textAlign: 'left',
                          background: 'none',
                          border: 'none',
                          padding: 0,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '10px',
                        }}
                      >
                        <div
                          style={{
                            width: '36px',
                            height: '36px',
                            borderRadius: '999px',
                            background: '#0A3B31',
                            color: '#9FC05A',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 800,
                            fontSize: '0.85rem',
                            flexShrink: 0,
                          }}
                        >
                          {String(op.nombre_completo || 'U').slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div style={{ fontWeight: 800, color: '#0A3B31', fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <span>{op.nombre_completo}</span>
                            {op.pin_acceso && (
                              <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '1px 7px', borderRadius: '999px', background: '#f1f5f9', color: '#475569' }}>
                                🔒 PIN{String(empresaUser?.id || '').startsWith('demo-') ? `: ${op.pin_acceso}` : ''}
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                            {op.cargo || 'Operaciones'}
                            {op.email_contacto ? ` · ${op.email_contacto}` : ''}
                          </div>
                        </div>
                      </button>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        {isSelected && (
                          <span style={{ fontSize: '0.74rem', fontWeight: 800, color: '#0E5B4C' }}>
                            ✓ Activo
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveOperator(op.id)}
                          title="Quitar usuario"
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#94a3b8',
                            cursor: 'pointer',
                            padding: '4px',
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {!showAddOperatorForm ? (
              <button
                type="button"
                onClick={() => setShowAddOperatorForm(true)}
                style={{
                  width: '100%',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '7px',
                  padding: '0.68rem 1rem',
                  borderRadius: '12px',
                  border: '1.5px dashed #0E5B4C',
                  background: '#f8fafc',
                  color: '#0A3B31',
                  fontWeight: 700,
                  fontSize: '0.86rem',
                  cursor: 'pointer',
                }}
              >
                <Plus size={15} /> Registrar nuevo usuario en {empresaUser.nombre_empresa}
              </button>
            ) : (
            <form
              onSubmit={handleCreateOperator}
              style={{
                padding: '1rem 1.15rem',
                borderRadius: '12px',
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <strong style={{ color: '#0A3B31', fontSize: '0.88rem' }}>
                  + Registrar nuevo usuario en {empresaUser.nombre_empresa}
                </strong>
                <button
                  type="button"
                  onClick={() => setShowAddOperatorForm(false)}
                  style={{ background: 'none', border: 'none', color: '#64748b', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer' }}
                >
                  Ocultar
                </button>
              </div>
              <div className="b2b-form-2col" style={{ marginBottom: '0.65rem' }}>
                <div className="form-group-portal">
                  <label>Nombre completo *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej: Valentina Pérez"
                    value={newOperatorForm.nombre_completo}
                    onChange={(e) =>
                      setNewOperatorForm({ ...newOperatorForm, nombre_completo: e.target.value })
                    }
                  />
                </div>
                <div className="form-group-portal">
                  <label>Cargo / Área</label>
                  <input
                    type="text"
                    placeholder="Ej: Operaciones / Reservas"
                    value={newOperatorForm.cargo}
                    onChange={(e) =>
                      setNewOperatorForm({ ...newOperatorForm, cargo: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="b2b-form-2col" style={{ marginBottom: '0.85rem' }}>
                <div className="form-group-portal">
                  <label>Correo interno (opcional)</label>
                  <input
                    type="email"
                    placeholder="valentina@agencia.cl"
                    value={newOperatorForm.email_contacto}
                    onChange={(e) =>
                      setNewOperatorForm({ ...newOperatorForm, email_contacto: e.target.value })
                    }
                  />
                </div>
                <div className="form-group-portal">
                  <label>PIN personal (4 dígitos)</label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="Ej: 4821"
                    value={newOperatorForm.pin_acceso}
                    onChange={(e) =>
                      setNewOperatorForm({
                        ...newOperatorForm,
                        pin_acceso: e.target.value.replace(/\D/g, '').slice(0, 4),
                      })
                    }
                  />
                </div>
              </div>
              <button
                type="submit"
                className="btn-portal-submit"
                style={{ width: 'auto', marginTop: 0, padding: '0.55rem 1.1rem' }}
                disabled={savingOperator}
              >
                {savingOperator ? 'Guardando...' : 'Agregar e Identificarme →'}
              </button>
            </form>
            )}

            {activeOperator && (
              <div
                style={{
                  marginTop: '1rem',
                  paddingTop: '0.9rem',
                  borderTop: '1px solid #e2e8f0',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '1rem',
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                  Sesión activa: <strong>{activeOperator.nombre_completo}</strong>
                </span>
                <button
                  type="button"
                  onClick={handleClearActiveOperator}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                    padding: '0.52rem 1rem',
                    borderRadius: '10px',
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    color: '#0A3B31',
                    fontWeight: 700,
                    fontSize: '0.83rem',
                    cursor: 'pointer',
                    boxShadow: '0 1px 2px rgba(15, 23, 42, 0.05)',
                  }}
                >
                  <LogOut size={14} /> Cerrar mi sesión de usuario
                </button>
              </div>
            )}
            </div>
          </div>
        </div>
      )}

      <Suspense fallback={null}>
        <LegacyCompanyMigrationModal
          isOpen={companyMigrationModalOpen}
          company={empresaUser}
          onClose={() => setCompanyMigrationModalOpen(false)}
          onMigrationComplete={(updated) => {
            const nextEmpresa = {
              ...empresaUser,
              rut_empresa: updated.rut_empresa || empresaUser.rut_empresa,
              razon_social: updated.razon_social || empresaUser.razon_social,
              giro_comercial: updated.giro_comercial || empresaUser.giro_comercial,
              direccion_tributaria: updated.direccion_tributaria || empresaUser.direccion_tributaria,
              email_facturacion: updated.email_facturacion || empresaUser.email_facturacion,
              terminos_aceptados_at: updated.acuerdo_semanal_aceptado_at || empresaUser.terminos_aceptados_at,
              migrado_v2: true,
            };
            setEmpresaUser(nextEmpresa);
            setCompanyBilling((prev) => ({
              ...prev,
              rut_empresa: nextEmpresa.rut_empresa || prev.rut_empresa,
              nombre_empresa: nextEmpresa.razon_social || prev.nombre_empresa,
              giro_empresa: nextEmpresa.giro_comercial || prev.giro_empresa,
              direccion_facturacion: nextEmpresa.direccion_tributaria || prev.direccion_facturacion,
              email_facturacion: nextEmpresa.email_facturacion || prev.email_facturacion,
            }));
            setCompanyMigrationStatus(checkCompanyMigrationStatus(nextEmpresa));
            saveUnifiedSession({
              role: 'empresa',
              id: nextEmpresa.id,
              raw: nextEmpresa,
            });
          }}
        />
      </Suspense>
      </PanelShell>
    </div>
  );
};

export default ClientesPortal;
