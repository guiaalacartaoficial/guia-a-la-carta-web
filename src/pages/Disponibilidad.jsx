import React, { useState, useEffect, Suspense } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase, getOptimizedImageUrl } from '../services/supabase';
import {
  unifiedLogin,
  saveUnifiedSession,
  getUnifiedSession,
  clearUnifiedSession,
} from '../services/authService';
import {
  PUBLIC_GUIDE_FALLBACK_COLUMNS,
  PUBLIC_STUDENT_FALLBACK_COLUMNS,
  formatProtectedGuideName,
  getOfficialGuideCode,
  calculateProfileCompleteness,
  getWorkingProfileData,
  hasPendingProfileEdits,
  saveGuideOrStudentProfile,
  validatePublicTextNoContact,
  fetchStoreServices,
} from '../services/profileService';
import {
  getServiceOrderMeta,
  getDemoReservationsForCompanyOrGuide,
  uploadOperationsDocument,
  fetchOpenShifts,
  fetchGuideSupportRequests,
} from '../services/operationsService';
import {
  CheckCircle,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Save,
  Lock,
  LogOut,
  MessageCircle,
  User,
  Eye,
  ShoppingBag,
  Send,
  Upload,
  Plus,
  Trash2,
  ShieldCheck,
  Sparkles,
  FileText,
  ExternalLink,
  Clock,
  Info,
  Mic,
  LifeBuoy,
} from 'lucide-react';
import ToastContainer, { useToast } from '../components/Toast';
import PanelShell from '../components/PanelShell';
import CropperModal from '../components/CropperModal';
import TipoGuiaSelector from '../components/TipoGuiaSelector';
import {
  getSolicitudesForGuide,
  syncSolicitudesFromSupabase,
} from '../services/marketplaceService';
import { checkGuideMigrationStatus } from '../services/migrationService';
import {
  fetchChatsForActor,
  fetchUnreadCountsByChat,
} from '../services/chatService';
import './Disponibilidad.css';

const PerfilGuiaPublico = React.lazy(() => import('./PerfilGuiaPublico'));
const LegacyGuideMigrationModal = React.lazy(() => import('../components/LegacyGuideMigrationModal'));
const GuiaServiciosTiendaSection = React.lazy(() => import('../components/disponibilidad/GuiaServiciosTiendaSection'));
const GuiaApoyoSection = React.lazy(() => import('../components/disponibilidad/GuiaApoyoSection'));
const GuiaOperacionesSection = React.lazy(() => import('../components/disponibilidad/GuiaOperacionesSection'));
const GuiaBolsaTurnosSection = React.lazy(() => import('../components/disponibilidad/GuiaBolsaTurnosSection'));
const GuiaMensajesSection = React.lazy(() => import('../components/disponibilidad/GuiaMensajesSection'));
const GuiaContratoSection = React.lazy(() => import('../components/disponibilidad/GuiaContratoSection'));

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

const EQUIPAMIENTO_OPCIONES = [
  'Botiquín Primeros Auxilios WFR',
  'Radio VHF / UHF',
  'Comunicador Satelital (InReach / Spot)',
  'Bastones de Trekking de Apoyo',
  'Binoculares de Avistamiento',
  'Megáfono / Amplificador de Voz',
  'Vehículo Propio para Traslado',
];

const MODALIDADES_OPCIONES = [
  'Guiado Día Completo (Full Day)',
  'Guiado Medio Día (Half Day)',
  'Expediciones Multi-día / Travesías',
  'Recepción Aeropuerto / Transfer / Check-in',
  'Coordinación de Grupos Corporativos / VIP',
  'Guiado Bilingüe / Interpretación Patrimonial',
];

const CATEGORIAS_SERVICIO = [
  'Trekking y Montaña',
  'Naturaleza, Flora y Fauna',
  'City Tour, Historia y Patrimonio',
  'Vinos, Gastronomía y Enoturismo',
  'Astroturismo y Rutas Nocturnas',
  'Aventura, Escalada y Deportes Extremos',
  'Turismo Náutico y Costero',
  'Geoturismo, Volcanes y Termas',
  'Rutas Culturales y Pueblos Originarios',
  'Giras de Estudio y Delegaciones',
  'Asistencia en Ruta, Transfer y Check-in',
  'Expedición a Medida',
  'Otro',
];

const IDIOMAS_COMUNES = ['Español', 'Inglés', 'Portugués', 'Francés', 'Alemán', 'Italiano'];

const Disponibilidad = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { toasts, addToast, removeToast } = useToast();

  // Pestaña activa del Panel Tipo Red Social
  const [activeTab, setActiveTab] = useState('perfil'); // 'perfil' | 'preview' | 'servicios' | 'calendario' | 'mensajes'
  const [previewMode, setPreviewMode] = useState('working'); // 'working' | 'live'

  // Login Form State
  const [codigo, setCodigo] = useState('');
  const [pin, setPin] = useState('');
  const [isRecovering, setIsRecovering] = useState(false);

  // Datos del Guía / Estudiante logueado (registro completo de BD)
  const [guideData, setGuideData] = useState(null);
  const isStudent = guideData?.tipo === 'estudiante';

  // Estado del formulario de Perfil Social (trabaja sobre cambios_pendientes si existen)
  const [profileForm, setProfileForm] = useState({
    nombres: '',
    apellido_paterno: '',
    apellido_materno: '',
    rut: '',
    edad: '',
    telefono: '',
    ciudad_residencia: 'Metropolitana',
    banco: '',
    tipo_cuenta: 'Cuenta Corriente',
    numero_cuenta: '',
    titular_rut: '',
    titular_nombre: '',
    email_pagos: '',
    institucion: '',
    titular_profesional: '',
    biografia: '',
    educacion: '',
    rutas_experiencia: '',
    experiencia_terreno: '',
    idiomas: [{ idioma: 'Español', nivel: 'Nativo', pitch_url: '', pitch_tipo: 'audio', pitch_nombre: '' }],
    tipos_guia: [],
    tipos_guia_otros: [],
    equipamiento: [],
    modalidades: [],
    url_foto: '',
    portada_url: '',
    galeria_fotos: [],
    url_cv: '',
    url_sernatur: '',
    sernatur_vencimiento: '',
    url_primeros_auxilios: '',
    primeros_auxilios_vencimiento: '',
    url_carnet: '',
    url_carnet_reverso: '',
    carnet_vencimiento: '',
    url_licencia_conducir: '',
    url_licencia_conducir_reverso: '',
    licencia_conducir_vencimiento: '',
    url_otras_certificaciones: '',
  });

  // Cropper para Foto de Perfil
  const [cropSrc, setCropSrc] = useState(null);
  const [uploadingField, setUploadingField] = useState('');

  // Mis Servicios en la Tienda
  const [myServices, setMyServices] = useState([]);

  // Chat state (Mensajería SaaS 3 columnas)
  const [guideChats, setGuideChats] = useState([]);
  const [activeChatChannel, setActiveChatChannel] = useState('ADMIN'); // 'ADMIN' | empresa_id / demo-id
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [chatUnread, setChatUnread] = useState({});

  const refreshGuideChats = async (guideIdArg) => {
    const targetId = guideIdArg || guideData?.original_id;
    if (!targetId || String(targetId).startsWith('demo-')) return;
    try {
      const rooms = await fetchChatsForActor({
        role: 'guia',
        actorId: String(targetId),
      });
      setGuideChats(rooms);
      const counts = await fetchUnreadCountsByChat({
        role: 'guia',
        chatIds: rooms.map((r) => r.id),
      });
      setChatUnread(counts);
    } catch (e) {
      console.warn('Error cargando chats:', e);
    }
  };

  // Calendar State
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDates, setSelectedDates] = useState([]);
  const [savedDates, setSavedDates] = useState([]);
  const [blockedDates, setBlockedDates] = useState([]);

  // Paso 4: Operaciones Asignadas, Turnos SOS y Cierre con Boleta SII
  const [assignedOrders, setAssignedOrders] = useState([]);
  const [solicitudesMarketplace, setSolicitudesMarketplace] = useState([]);
  const [migrationModalOpen, setMigrationModalOpen] = useState(false);
  const [migrationStatus, setMigrationStatus] = useState(null);
  const [openShiftsBoard, setOpenShiftsBoard] = useState([]);

  useEffect(() => {
    if (!guideData?.original_id || String(guideData.original_id).startsWith('demo-')) return;
    const guideChatChannel = supabase
      .channel(`guide-chats-realtime-${guideData.original_id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'chat_mensajes' },
        () => {
          refreshGuideChats(guideData.original_id);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(guideChatChannel);
    };
  }, [guideData?.original_id]);

  // Central de Apoyo Logístico y Operativo para Guías
  const [supportRequests, setSupportRequests] = useState([]);
  const [loadingSupportRequests, setLoadingSupportRequests] = useState(false);

  const populateFormFromRecord = (record) => {
    const working = getWorkingProfileData(record);
    const rawIdiomas = Array.isArray(working.idiomas) && working.idiomas.length > 0
      ? working.idiomas.map((i) =>
          typeof i === 'object'
            ? {
                idioma: i.idioma || 'Español',
                nivel: i.nivel || 'Avanzado',
                pitch_url: i.pitch_url || '',
                pitch_tipo: i.pitch_tipo || 'audio',
                pitch_nombre: i.pitch_nombre || '',
              }
            : {
                idioma: String(i),
                nivel: 'Avanzado',
                pitch_url: '',
                pitch_tipo: 'audio',
                pitch_nombre: '',
              }
        )
      : [{ idioma: 'Español', nivel: 'Nativo', pitch_url: '', pitch_tipo: 'audio', pitch_nombre: '' }];

    const apellidosTokens = String(working.apellidos || '').trim().split(/\s+/).filter(Boolean);
    const derivedPaterno = working.apellido_paterno || apellidosTokens[0] || '';
    const derivedMaterno = working.apellido_materno || apellidosTokens.slice(1).join(' ') || '';

    setProfileForm({
      nombres: working.nombres || '',
      apellido_paterno: derivedPaterno,
      apellido_materno: derivedMaterno,
      rut: working.rut || '',
      edad: working.edad || '',
      telefono: working.telefono || '',
      ciudad_residencia: working.ciudad_residencia || 'Metropolitana',
      banco: working.banco || '',
      tipo_cuenta: working.tipo_cuenta || 'Cuenta Corriente',
      numero_cuenta: working.numero_cuenta || '',
      titular_rut: working.titular_rut || working.rut || '',
      titular_nombre: working.titular_nombre || `${working.nombres || ''} ${derivedPaterno}`.trim(),
      email_pagos: working.email_pagos || working.email || '',
      institucion: working.institucion || '',
      titular_profesional: working.titular_profesional || '',
      biografia: working.biografia || '',
      educacion: working.educacion || '',
      rutas_experiencia: working.rutas_experiencia || '',
      experiencia_terreno: working.experiencia_terreno || '',
      idiomas: rawIdiomas,
      tipos_guia: Array.isArray(working.tipos_guia) ? working.tipos_guia : [],
      tipos_guia_otros: [],
      equipamiento: Array.isArray(working.equipamiento) ? working.equipamiento : [],
      modalidades: Array.isArray(working.modalidades) ? working.modalidades : [],
      url_foto: working.url_foto || '',
      portada_url: working.portada_url || '',
      galeria_fotos: Array.isArray(working.galeria_fotos) ? working.galeria_fotos : [],
      url_cv: working.url_cv || '',
      url_sernatur: working.url_sernatur || '',
      sernatur_vencimiento: working.sernatur_vencimiento || '',
      url_primeros_auxilios: working.url_primeros_auxilios || '',
      primeros_auxilios_vencimiento: working.primeros_auxilios_vencimiento || '',
      url_carnet: working.url_carnet || '',
      url_carnet_reverso: working.url_carnet_reverso || '',
      carnet_vencimiento: working.carnet_vencimiento || '',
      url_licencia_conducir: working.url_licencia_conducir || '',
      url_licencia_conducir_reverso: working.url_licencia_conducir_reverso || '',
      licencia_conducir_vencimiento: working.licencia_conducir_vencimiento || '',
      url_otras_certificaciones: working.url_otras_certificaciones || '',
    });
  };

  const loadGuideSocialPanel = async (sessionGuia) => {
    const tipo =
      sessionGuia.tipo_guia === 'estudiante' || sessionGuia.role === 'estudiante'
        ? 'estudiante'
        : 'guia';
    const table = tipo === 'estudiante' ? 'postulaciones_estudiantes' : 'postulaciones_guias';

    // Helper seguro para rol anon (solo columnas reales permitidas para anon)
    const fetchFreshGuideProfile = async () => {
      if (String(sessionGuia.id || '').startsWith('demo-')) return null;
      const fallbackCols =
        tipo === 'estudiante' ? PUBLIC_STUDENT_FALLBACK_COLUMNS : PUBLIC_GUIDE_FALLBACK_COLUMNS;
      const extendedAnonCols = `${fallbackCols}, email, nacionalidad, cambios_pendientes, estado_edicion, observacion_admin, requiere_cambio_clave, terminos_aceptados_at, titular_nombre, sernatur_vencimiento, primeros_auxilios_vencimiento, carnet_vencimiento, licencia_conducir_vencimiento, contrato_firmado_at, contrato_firmante_nombre, contrato_firmante_rut, contrato_firmante_cargo, contrato_pdf_nombre, contrato_pdf_subido_at`;

      const { data: row1, error: err1 } = await supabase
        .from(table)
        .select(extendedAnonCols)
        .eq('id', sessionGuia.id)
        .maybeSingle();
      if (!err1 && row1) return row1;

      const { data: row2 } = await supabase
        .from(table)
        .select(fallbackCols)
        .eq('id', sessionGuia.id)
        .maybeSingle();
      return row2 || null;
    };

    // Refrescar el registro desde Supabase para traer cambios_pendientes, observacion_admin, etc.
    let fullRecord = { ...sessionGuia };
    try {
      const freshRow = await fetchFreshGuideProfile();
      if (freshRow) {
        fullRecord = { ...sessionGuia, ...freshRow };
      }
    } catch (e) {
      console.warn('Usando datos de sesión local:', e);
    }

    const guideObj = {
      ...fullRecord,
      tipo,
      codigo: getOfficialGuideCode(fullRecord, tipo),
      original_id: fullRecord.id,
      nombre_mostrar: formatProtectedGuideName(fullRecord),
    };

    setGuideData(guideObj);
    populateFormFromRecord(guideObj);
    try {
      const mig = checkGuideMigrationStatus(guideObj);
      setMigrationStatus(mig);
    } catch (eMig) {
      console.warn('Error verificando migración guía:', eMig);
    }

    const hoy = new Date().toISOString().slice(0, 10);

    const [servicesResult, calendarResult] = await Promise.allSettled([
      // 1. Cargar servicios del guía en la tienda
      fetchStoreServices({
        onlyApproved: false,
        authorId: fullRecord.id,
      }),
      // 2. Cargar disponibilidad en calendario
      supabase
        .from('disponibilidad_guias')
        .select('fecha, estado_bloqueo')
        .eq('guia_id', fullRecord.id)
        .gte('fecha', hoy)
        .order('fecha', { ascending: true })
        .then(({ data }) => data || []),
      // 3. Cargar chats activos
      refreshGuideChats(fullRecord.id),
      // 4. Cargar Órdenes de Servicio asignadas al guía y Bolsa de Turnos SOS (Paso 4)
      refreshGuideOperations(fullRecord.id),
      // 5. Cargar solicitudes de apoyo logístico
      refreshGuideSupportRequests(fullRecord.id),
    ]);

    if (servicesResult.status === 'fulfilled') {
      setMyServices(servicesResult.value || []);
    } else {
      console.warn('Error cargando servicios del guía:', servicesResult.reason);
    }

    if (calendarResult.status === 'fulfilled') {
      const todasLasFechas = calendarResult.value || [];
      const libres = todasLasFechas
        .filter((f) => f.estado_bloqueo !== 'bloqueado')
        .map((f) => f.fecha);
      const bloqueadas = todasLasFechas
        .filter((f) => f.estado_bloqueo === 'bloqueado')
        .map((f) => f.fecha);

      setSelectedDates(libres);
      setSavedDates(libres);
      setBlockedDates(bloqueadas);
    } else {
      console.warn('Error cargando calendario:', calendarResult.reason);
    }

    setStep(2);
  };

  const refreshGuideOperations = async (guideId) => {
    const targetGuideId = guideId || guideData?.original_id;
    if (!targetGuideId) return;

    try {
      const [ordersResult, syncResult, shiftsResult] = await Promise.allSettled([
        // 1. Carga de órdenes bloqueadas en disponibilidad_guias + cruce con empresas
        (async () => {
          if (String(targetGuideId).startsWith('demo-')) return [];
          const { data } = await supabase
            .from('disponibilidad_guias')
            .select('*')
            .eq('guia_id', targetGuideId)
            .eq('estado_bloqueo', 'bloqueado')
            .order('fecha', { ascending: true });
          if (!Array.isArray(data) || data.length === 0) return [];

          const empIds = Array.from(new Set(data.map((d) => d.bloqueado_por).filter(Boolean)));
          const empMap = {};
          if (empIds.length > 0) {
            try {
              const { data: emps } = await supabase
                .from('empresas')
                .select('id, nombre_empresa')
                .in('id', empIds);
              (emps || []).forEach((e) => {
                empMap[String(e.id)] = e.nombre_empresa;
              });
            } catch {
              // fallback silencioso
            }
          }
          return data.map((d) => ({
            ...d,
            empresa_id: d.bloqueado_por || d.empresa_id,
            empresa_nombre: empMap[String(d.bloqueado_por)] || d.empresa_nombre || 'Agencia B2B',
          }));
        })(),

        // 2. Sincronizar solicitudes del Marketplace asignadas al guía
        syncSolicitudesFromSupabase({ guiaId: targetGuideId }),

        // 3. Cargar todas las solicitudes B2B (abiertas y donde el guía participe/asignado)
        fetchOpenShifts({}),
      ]);

      const dbOrders = ordersResult.status === 'fulfilled' ? ordersResult.value : [];
      const demoOrders = getDemoReservationsForCompanyOrGuide({
        guiaId: String(targetGuideId).startsWith('demo-') ? 'demo-guia-pro-01' : targetGuideId,
      });

      const map = new Map();
      [...dbOrders, ...demoOrders].forEach((ord) => {
        const meta = getServiceOrderMeta(ord.id, ord);
        map.set(String(ord.id), { ...ord, ...meta });
      });

      setAssignedOrders(
        Array.from(map.values()).filter(
          (o) => o.solicitud_cancelacion?.estado !== 'aprobada_liberada'
        )
      );

      if (syncResult.status === 'rejected') {
        console.warn('Error sincronizando solicitudes marketplace del guía:', syncResult.reason);
      }
      const m6List = getSolicitudesForGuide(
        String(targetGuideId).startsWith('demo-') ? 'demo-guia-aprobado-1' : targetGuideId
      );
      setSolicitudesMarketplace(m6List);

      if (shiftsResult.status === 'fulfilled') {
        setOpenShiftsBoard(shiftsResult.value || []);
      }
    } catch (e) {
      console.warn('Error cargando operaciones del guía:', e);
    }
  };

  const ensureDocsNotExpired = () => {
    const compliance = getDocumentComplianceStatus(profileForm);
    if (compliance.isBlocked) {
      const names = compliance.expiredDocs.map((d) => d.label).join(', ');
      addToast(
        `⛔ Operación bloqueada: tienes documentos vencidos (${names}). Actualízalos en Perfil y Documentos.`,
        'error'
      );
      setActiveTab('perfil');
      return false;
    }
    return true;
  };

  const refreshGuideSupportRequests = async (guideId) => {
    const targetGuideId = guideId || guideData?.original_id || guideData?.id;
    setLoadingSupportRequests(true);
    try {
      const list = await fetchGuideSupportRequests({ guiaId: targetGuideId });
      if (list.length === 0 && String(targetGuideId || '').startsWith('demo-')) {
        const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
        const inFourDays = new Date(Date.now() + 4 * 86400000).toISOString().split('T')[0];
        setSupportRequests([
          {
            id: 'demo-apoyo-1',
            codigo_seguimiento: 'AP-DEMO01',
            guia_id: targetGuideId,
            nombre_servicio: 'Trekking Geológico Embalse El Yeso & Termas',
            tipos_apoyo: ['transporte', 'tickets'],
            fecha_servicio: tomorrow,
            hora_requerida: '07:30',
            cantidad_pax: 12,
            region: 'Metropolitana',
            lugar_detalle: 'Salida Metro Baquedano hacia Cajón del Maipo',
            nivel_urgencia: 'urgente',
            estado: 'en_gestion',
            detalles: '• Transporte: Van 12 pax ida y vuelta Baquedano - Embalse El Yeso.\n• Tickets: 12 entradas Parque Monumento Natural El Morado bloque AM.',
            presupuesto_estimado: 135000,
            guia_telefono: '+56 9 6655 1676',
            created_at: new Date(Date.now() - 3600 * 1000).toISOString(),
          },
          {
            id: 'demo-apoyo-2',
            codigo_seguimiento: 'AP-DEMO02',
            guia_id: targetGuideId,
            nombre_servicio: 'Ruta Enoturismo Valle de Casablanca & Valparaíso',
            tipos_apoyo: ['guias', 'alimentacion'],
            fecha_servicio: inFourDays,
            hora_requerida: '08:30',
            cantidad_pax: 18,
            region: 'Valparaíso',
            lugar_detalle: 'Hotel Providencia hacia Viña Indómita',
            nivel_urgencia: 'normal',
            estado: 'confirmada',
            detalles: '• Guía de apoyo: Co-guía bilingüe Inglés para grupo de 18 pax.\n• Alimentación: 18 box lunch estándar + 2 opciones sin gluten.',
            presupuesto_estimado: 95000,
            guia_telefono: '+56 9 6655 1676',
            created_at: new Date(Date.now() - 2 * 86400000).toISOString(),
          },
        ]);
      } else {
        setSupportRequests(list);
      }
    } catch (err) {
      console.warn('Error refrescando solicitudes de apoyo:', err);
    } finally {
      setLoadingSupportRequests(false);
    }
  };

  useEffect(() => {
    const existing = getUnifiedSession();
    if (existing) {
      if (existing.requiere_cambio_clave) {
        navigate('/iniciar-sesion');
        return;
      }
      if (existing.role === 'guia' || existing.role === 'estudiante') {
        loadGuideSocialPanel(existing);
      }
    }
  }, []);

  // --- SUBIDA DE ARCHIVOS A SUPABASE STORAGE ---
  const uploadFileToStorage = async (fileOrBlob, prefix = 'doc') => {
    const ext = fileOrBlob.name ? fileOrBlob.name.split('.').pop() : 'jpg';
    const fileName = `${prefix}_${guideData?.original_id || 'user'}_${Date.now()}.${ext}`;
    const storagePath = `postulaciones/${fileName}`;
    try {
      const { error: upErr } = await supabase.storage
        .from('documentos')
        .upload(storagePath, fileOrBlob, { upsert: true });
      if (upErr) throw upErr;
      const { data: pubData } = supabase.storage
        .from('documentos')
        .getPublicUrl(storagePath);
      return pubData.publicUrl;
    } catch (err) {
      console.warn('Error al subir archivo a bucket documentos:', err);
      if (
        fileOrBlob.size &&
        fileOrBlob.size <= 1.5 * 1024 * 1024 &&
        (!fileOrBlob.type || fileOrBlob.type.startsWith('image/'))
      ) {
        return await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(fileOrBlob);
        });
      }
      throw err;
    }
  };

  const handleSelectProfilePhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCropSrc(reader.result);
    reader.readAsDataURL(file);
  };

  const handleSaveCroppedPhoto = async (croppedBlob) => {
    setUploadingField('url_foto');
    try {
      const publicUrl = await uploadFileToStorage(croppedBlob, 'avatar');
      setProfileForm((prev) => ({ ...prev, url_foto: publicUrl }));
      setCropSrc(null);
      addToast('Fotografía de perfil actualizada. Recuerda guardar tus cambios.', 'success');
    } catch {
      addToast('Error al subir la fotografía.', 'error');
    } finally {
      setUploadingField('');
    }
  };

  const EXPIRY_FIELD_MAP = {
    url_sernatur: 'sernatur_vencimiento',
    url_primeros_auxilios: 'primeros_auxilios_vencimiento',
    url_carnet: 'carnet_vencimiento',
    url_carnet_reverso: 'carnet_vencimiento',
    url_licencia_conducir: 'licencia_conducir_vencimiento',
    url_licencia_conducir_reverso: 'licencia_conducir_vencimiento',
  };

  const extractExpirationDateFromFile = async (file) => {
    try {
      const slice = file.slice(0, 512 * 1024);
      const rawText = await slice.text();
      const combined = `${file.name || ''}\n${rawText}`;
      const toIso = (y, m, d) => {
        const yi = Number(y);
        const mi = Number(m);
        const di = Number(d);
        if (yi < 2018 || yi > 2040 || mi < 1 || mi > 12 || di < 1 || di > 31) return null;
        return `${String(yi).padStart(4, '0')}-${String(mi).padStart(2, '0')}-${String(di).padStart(2, '0')}`;
      };

      const candidates = [];
      const dmyRegex = /\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b/g;
      let match;
      while ((match = dmyRegex.exec(combined)) !== null) {
        const iso = toIso(match[3], match[2], match[1]);
        if (iso) {
          const ctx = combined.slice(Math.max(0, match.index - 45), match.index + 25).toLowerCase();
          const hasKeyword = /(venc|vige|expir|valid|válid|hasta|caduc)/.test(ctx);
          candidates.push({ iso, hasKeyword });
        }
      }
      const ymdRegex = /\b(20\d{2})[/-](\d{1,2})[/-](\d{1,2})\b/g;
      while ((match = ymdRegex.exec(combined)) !== null) {
        const iso = toIso(match[1], match[2], match[3]);
        if (iso) {
          const ctx = combined.slice(Math.max(0, match.index - 45), match.index + 25).toLowerCase();
          const hasKeyword = /(venc|vige|expir|valid|válid|hasta|caduc)/.test(ctx);
          candidates.push({ iso, hasKeyword });
        }
      }

      if (candidates.length === 0) return '';
      const withKw = candidates.filter((c) => c.hasKeyword).sort((a, b) => b.iso.localeCompare(a.iso));
      if (withKw.length > 0) return withKw[0].iso;
      candidates.sort((a, b) => b.iso.localeCompare(a.iso));
      return candidates[0].iso;
    } catch {
      return '';
    }
  };

  const getDocumentComplianceStatus = (form) => {
    const todayStr = new Date().toISOString().split('T')[0];
    const todayMs = new Date(`${todayStr}T00:00:00Z`).getTime();
    const docs = [
      { key: 'sernatur', label: 'Registro SERNATUR', url: form?.url_sernatur, date: form?.sernatur_vencimiento },
      { key: 'wfr', label: 'Certificado WFR / WAFA', url: form?.url_primeros_auxilios, date: form?.primeros_auxilios_vencimiento },
      { key: 'carnet', label: 'Carnet de Identidad', url: form?.url_carnet || form?.url_carnet_reverso, date: form?.carnet_vencimiento },
      { key: 'licencia', label: 'Licencia de Conducir', url: form?.url_licencia_conducir || form?.url_licencia_conducir_reverso, date: form?.licencia_conducir_vencimiento },
    ];
    const expiredDocs = [];
    const expiringSoonDocs = [];
    docs.forEach((doc) => {
      if (!doc.date) return;
      const expMs = new Date(`${doc.date}T00:00:00Z`).getTime();
      if (Number.isNaN(expMs)) return;
      const daysLeft = Math.ceil((expMs - todayMs) / 86400000);
      if (daysLeft < 0) {
        expiredDocs.push({ ...doc, daysLeft });
      } else if (daysLeft <= 30) {
        expiringSoonDocs.push({ ...doc, daysLeft });
      }
    });
    return {
      expiredDocs,
      expiringSoonDocs,
      isBlocked: expiredDocs.length > 0,
    };
  };

  const handleUploadDocumentField = async (e, fieldName, label) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingField(fieldName);
    try {
      const expiryField = EXPIRY_FIELD_MAP[fieldName];
      const [publicUrl, detectedDate] = await Promise.all([
        uploadFileToStorage(file, fieldName),
        expiryField ? extractExpirationDateFromFile(file) : Promise.resolve(''),
      ]);
      setProfileForm((prev) => ({
        ...prev,
        [fieldName]: publicUrl,
        ...(expiryField && detectedDate ? { [expiryField]: detectedDate } : {}),
      }));
      if (expiryField && detectedDate) {
        addToast(`${label} cargado. Vencimiento detectado: ${detectedDate}.`, 'success');
      } else if (expiryField) {
        addToast(`${label} cargado. Confirma su fecha de vencimiento en la tarjeta.`, 'success');
      } else {
        addToast(`${label} cargado correctamente.`, 'success');
      }
    } catch {
      addToast(`Error al subir ${label}.`, 'error');
    } finally {
      setUploadingField('');
    }
  };

  const handleUploadGalleryPhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if ((profileForm.galeria_fotos || []).length >= 6) {
      addToast('Puedes subir hasta 6 fotos en tu galería en terreno.', 'error');
      return;
    }
    setUploadingField('galeria_fotos');
    try {
      const publicUrl = await uploadFileToStorage(file, 'galeria');
      setProfileForm((prev) => ({
        ...prev,
        galeria_fotos: [...(prev.galeria_fotos || []), publicUrl],
      }));
      addToast('Foto agregada a tu galería en terreno.', 'success');
    } catch {
      addToast('Error al subir foto a la galería.', 'error');
    } finally {
      setUploadingField('');
    }
  };

  const handleUploadLanguagePitch = async (index, file) => {
    if (!file) return;
    setUploadingField(`pitch_${index}`);
    try {
      const isVideo = file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v)$/i.test(file.name);
      const publicUrl = await uploadOperationsDocument(file, 'pitch_idiomas_guias');
      const next = [...profileForm.idiomas];
      next[index] = {
        ...next[index],
        pitch_url: publicUrl,
        pitch_tipo: isVideo ? 'video' : 'audio',
        pitch_nombre: file.name,
      };
      setProfileForm({ ...profileForm, idiomas: next });
      addToast(`¡Pitch de ${next[index].idioma || 'idioma'} cargado con éxito!`, 'success');
    } catch (err) {
      console.error('Error al subir pitch:', err);
      addToast('Error al subir archivo de pitch.', 'error');
    } finally {
      setUploadingField('');
    }
  };

  const [demoExampleVideoUrl, setDemoExampleVideoUrl] = useState('');
  const [generatingDemoVideo, setGeneratingDemoVideo] = useState(false);
  const [rutaDraftInput, setRutaDraftInput] = useState('');
  const [educacionDraftInput, setEducacionDraftInput] = useState('');
  const [equipamientoDraftInput, setEquipamientoDraftInput] = useState('');
  const [modalidadDraftInput, setModalidadDraftInput] = useState('');

  const parseLinesList = (raw) =>
    String(raw || '')
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);

  const getSuggestedPitchScript = (idioma = '', nivel = 'Avanzado / C1-C2') => {
    const lang = String(idioma || '').toLowerCase();
    const isBasic = nivel.toLowerCase().includes('básico') || nivel.toLowerCase().includes('basico');
    const isInter = nivel.toLowerCase().includes('intermedio');

    if (lang.includes('ingl')) {
      if (isBasic) {
        return '"Hello! My name is [Name] and I am a certified tour guide in Chile. I can welcome your guests, coordinate basic transfers, and assist them safely during the tour."';
      }
      if (isInter) {
        return '"Hi! I am [Name], tour guide in [Region]. I lead city tours and nature excursions in English, ensuring clear logistics, punctuality, and a great experience for your group."';
      }
      return '"Hello! I’m [Name], a certified B2B tour leader in Chile with experience guiding private and corporate groups. I specialize in heritage, wine routes, and mountain safety (WFR). Looking forward to operating with your agency!"';
    }
    if (lang.includes('port')) {
      if (isBasic) {
        return '"Olá! Meu nome é [Nome], sou guia de turismo no Chile. Posso receber seus passageiros, ajudar no check-in e orientar o grupo durante o passeio."';
      }
      if (isInter) {
        return '"Olá! Sou [Nome], guia em [Região]. Conduzo grupos em português com foco em pontualidade, logística clara e atendimento acolhedor para sua agência."';
      }
      return '"Olá! Sou [Nome], guia profissional certificado no Chile. Tenho ampla experiência com grupos brasileiros em enoturismo, cordilheira e city tours privados. Será um prazer operar com vocês!"';
    }
    if (lang.includes('fran')) {
      return '"Bonjour ! Je m’appelle [Nom], guide touristique certifié au Chili. J’accompagne vos voyageurs francophones avec rigueur logistique, sécurité et passion pour le patrimoine local."';
    }
    if (lang.includes('alem')) {
      return '"Hallo! Ich bin [Name], zertifizierter Reiseleiter in Chile. Ich betreue deutschsprachige Gruppen zuverlässig bei Natur-, Kultur- und Rundreisen."';
    }
    if (isBasic) {
      return '"¡Hola! Soy [Nombre], guía en formación. Puedo recibir a tus pasajeros, apoyar en traslados y acompañar el recorrido con cordialidad y orden."';
    }
    if (isInter) {
      return '"¡Hola! Soy [Nombre], guía de turismo en [Región]. Realizo recorridos culturales y de naturaleza cuidando los tiempos operativos y la experiencia del grupo."';
    }
    return '"¡Hola! Soy [Nombre], guía certificado en [Región]. Cuento con experiencia liderando grupos B2B, manejo de protocolos de seguridad y excelente disposición para representar a tu agencia."';
  };

  const generateDemoVideoUrl = (labelText = 'Guía a la Carta — Video Pitch') =>
    new Promise((resolve) => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 640;
        canvas.height = 360;
        const ctx = canvas.getContext('2d');
        const stream = canvas.captureStream(15);
        const mimeType =
          typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
            ? 'video/webm;codecs=vp8'
            : 'video/webm';
        const recorder = new MediaRecorder(stream, { mimeType });
        const chunks = [];
        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunks.push(e.data);
        };
        recorder.onstop = () => {
          const blob = new Blob(chunks, { type: 'video/webm' });
          resolve(URL.createObjectURL(blob));
        };
        recorder.start();

        const scenes = [
          {
            step: '1/3 · Saludo y Presentación',
            line1: '"Hello everyone! My name is Camila Rojas,',
            line2: 'I am a certified SERNATUR tour guide in Chile."',
          },
          {
            step: '2/3 · Experiencia y Especialidad',
            line1: '"I have 6 years leading private & B2B groups in',
            line2: 'Andes trekking, wine valleys, and cultural city tours."',
          },
          {
            step: '3/3 · Seguridad y Cierre Cordial',
            line1: '"I hold active WFR First Aid certification and I will',
            line2: 'make sure your guests have a safe, memorable trip!"',
          },
        ];

        let frame = 0;
        const totalFrames = 75; // ~4.5s de diálogo animado
        const timer = setInterval(() => {
          frame += 1;
          const sceneIdx = Math.min(scenes.length - 1, Math.floor((frame / totalFrames) * scenes.length));
          const scene = scenes[sceneIdx];

          // Fondo degradado oscuro profesional
          ctx.fillStyle = '#0A3B31';
          ctx.fillRect(0, 0, 640, 360);
          ctx.fillStyle = '#9FC05A';
          ctx.fillRect(0, 0, 640, 8);

          // Encabezado tipo cámara / ficha
          ctx.fillStyle = '#134e4a';
          ctx.fillRect(32, 26, 576, 48);
          ctx.fillStyle = '#9FC05A';
          ctx.font = 'bold 14px sans-serif';
          ctx.fillText('● REC · EJEMPLO DE VIDEO PITCH (15–30s)', 48, 55);
          ctx.fillStyle = '#d1fae5';
          ctx.font = '13px sans-serif';
          ctx.fillText(labelText, 385, 55);

          // Etapa del diálogo
          ctx.fillStyle = '#fde68a';
          ctx.font = 'bold 16px sans-serif';
          ctx.fillText(scene.step, 44, 120);

          // Burbuja de diálogo
          ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
          ctx.fillRect(36, 140, 568, 120);
          ctx.strokeStyle = '#9FC05A';
          ctx.lineWidth = 2;
          ctx.strokeRect(36, 140, 568, 120);

          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 20px sans-serif';
          ctx.fillText(scene.line1, 52, 188);
          ctx.fillText(scene.line2, 52, 224);

          // Barra de progreso
          ctx.fillStyle = 'rgba(255,255,255,0.2)';
          ctx.fillRect(36, 296, 568, 8);
          ctx.fillStyle = '#9FC05A';
          ctx.fillRect(36, 296, Math.min(568, (frame / totalFrames) * 568), 8);

          ctx.fillStyle = '#cbd5e1';
          ctx.font = '13px sans-serif';
          ctx.fillText('Consejo: Mira a la cámara, buena luz natural y tono cercano.', 36, 330);

          if (frame >= totalFrames) {
            clearInterval(timer);
            recorder.stop();
          }
        }, 60);
      } catch {
        resolve('');
      }
    });

  const handlePreviewDemoVideo = async () => {
    if (demoExampleVideoUrl) return;
    setGeneratingDemoVideo(true);
    try {
      const url = await generateDemoVideoUrl('Ejemplo Video Pitch B2B');
      if (url) setDemoExampleVideoUrl(url);
    } finally {
      setGeneratingDemoVideo(false);
    }
  };

  const handleUseDemoPitch = (index) => {
    const next = [...profileForm.idiomas];
    const idiomaName = next[index].idioma || 'Idioma';
    const sampleUrl = idiomaName.toLowerCase().includes('ingl')
      ? '/audio/pitch-english.wav'
      : idiomaName.toLowerCase().includes('port')
      ? '/audio/pitch-portuguese.wav'
      : '/audio/pitch-sample.wav';

    next[index] = {
      ...next[index],
      pitch_url: sampleUrl,
      pitch_tipo: 'audio',
      pitch_nombre: `Pitch_${idiomaName.replace(/\s+/g, '_')}_Oficial.wav`,
    };
    setProfileForm({ ...profileForm, idiomas: next });
    addToast(`Audio demo asignado para ${idiomaName}`, 'success');
  };

  const handleUseDemoVideoPitch = async (index) => {
    setGeneratingDemoVideo(true);
    try {
      const idiomaName = profileForm.idiomas[index]?.idioma || 'Idioma';
      const url = await generateDemoVideoUrl(`Video Pitch — ${idiomaName}`);
      if (!url) {
        addToast('Tu navegador no soporta generación de video demo; puedes subir un .mp4 o .webm.', 'error');
        return;
      }
      const next = [...profileForm.idiomas];
      next[index] = {
        ...next[index],
        pitch_url: url,
        pitch_tipo: 'video',
        pitch_nombre: `Video_Pitch_${idiomaName.replace(/\s+/g, '_')}_Demo.webm`,
      };
      setProfileForm({ ...profileForm, idiomas: next });
      addToast(`Video demo asignado para ${idiomaName}`, 'success');
    } finally {
      setGeneratingDemoVideo(false);
    }
  };

  const handleRemovePitch = (index) => {
    const next = [...profileForm.idiomas];
    next[index] = {
      ...next[index],
      pitch_url: '',
      pitch_tipo: 'audio',
      pitch_nombre: '',
    };
    setProfileForm({ ...profileForm, idiomas: next });
  };

  // --- GUARDAR PERFIL (BORRADOR O ENVIAR A APROBACIÓN / SHADOW DRAFT) ---
  const buildCombinedProfilePayload = () => {
    const mergedTipos = Array.from(
      new Set([...(profileForm.tipos_guia || []), ...(profileForm.tipos_guia_otros || [])])
    );
    const nombreBase = String(profileForm.nombres || '').trim().split(' ')[0] || 'Guía';
    const inicialApellido = profileForm.apellido_paterno
      ? `${String(profileForm.apellido_paterno).trim().charAt(0).toUpperCase()}.`
      : '';

    const combinedApellidos =
      [profileForm.apellido_paterno, profileForm.apellido_materno]
        .map((s) => String(s || '').trim())
        .filter(Boolean)
        .join(' ') || String(guideData?.apellidos || '').trim();

    return {
      nombres: profileForm.nombres.trim(),
      apellidos: combinedApellidos,
      apellido_paterno: profileForm.apellido_paterno.trim(),
      apellido_materno: profileForm.apellido_materno.trim(),
      rut: profileForm.rut.trim(),
      nombre_visual: nombreBase,
      apellido_visual: inicialApellido,
      edad: Number(profileForm.edad) || guideData?.edad || 25,
      telefono: profileForm.telefono.trim(),
      ciudad_residencia: profileForm.ciudad_residencia,
      banco: profileForm.banco,
      tipo_cuenta: profileForm.tipo_cuenta,
      numero_cuenta: profileForm.numero_cuenta.trim(),
      titular_rut: (profileForm.titular_rut || profileForm.rut).trim(),
      titular_nombre: profileForm.titular_nombre.trim(),
      email_pagos: profileForm.email_pagos.trim(),
      institucion: profileForm.institucion.trim(),
      titular_profesional: profileForm.titular_profesional.trim(),
      biografia: profileForm.biografia.trim(),
      educacion: profileForm.educacion.trim(),
      rutas_experiencia: profileForm.rutas_experiencia.trim(),
      experiencia_terreno:
        guideData?.tipo === 'estudiante'
          ? (profileForm.experiencia_terreno || profileForm.rutas_experiencia).trim()
          : profileForm.experiencia_terreno.trim(),
      idiomas: profileForm.idiomas.filter((i) => i.idioma && i.idioma.trim() !== ''),
      tipos_guia: mergedTipos,
      equipamiento: profileForm.equipamiento || [],
      modalidades: profileForm.modalidades || [],
      url_foto: profileForm.url_foto,
      portada_url: profileForm.portada_url,
      galeria_fotos: profileForm.galeria_fotos || [],
      url_cv: profileForm.url_cv,
      url_sernatur: profileForm.url_sernatur,
      sernatur_vencimiento: profileForm.sernatur_vencimiento,
      url_primeros_auxilios: profileForm.url_primeros_auxilios,
      primeros_auxilios_vencimiento: profileForm.primeros_auxilios_vencimiento,
      url_carnet: profileForm.url_carnet,
      url_carnet_reverso: profileForm.url_carnet_reverso,
      carnet_vencimiento: profileForm.carnet_vencimiento,
      url_licencia_conducir: profileForm.url_licencia_conducir,
      url_licencia_conducir_reverso: profileForm.url_licencia_conducir_reverso,
      licencia_conducir_vencimiento: profileForm.licencia_conducir_vencimiento,
      url_otras_certificaciones: profileForm.url_otras_certificaciones,
    };
  };

  // Construye el registro en vivo para la barra de progreso y la Vista Previa
  const currentWorkingRecord = guideData
    ? {
        ...guideData,
        ...buildCombinedProfilePayload(),
      }
    : null;

  const completeness = currentWorkingRecord
    ? calculateProfileCompleteness(currentWorkingRecord, guideData.tipo)
    : { percentage: 0, missing: [], isReadyForSubmission: false };

  const handleSaveProfile = async (submitForApproval = false) => {
    if (!guideData) return;
    setError('');

    const payload = buildCombinedProfilePayload();

    // Validar Escudo Anti-Bypass en textos públicos
    const fieldsToValidate = [
      { text: payload.titular_profesional, label: 'Titular Profesional' },
      { text: payload.biografia, label: 'Biografía / Resumen de Credencial' },
      { text: payload.rutas_experiencia, label: 'Rutas y Experiencia' },
      { text: payload.experiencia_terreno, label: 'Experiencia en Terreno' },
      { text: payload.educacion, label: 'Educación y Formación' },
    ];
    for (const item of fieldsToValidate) {
      const check = validatePublicTextNoContact(item.text, item.label);
      if (!check.valid) {
        setError(check.reason);
        addToast(check.reason, 'error');
        return;
      }
    }

    // Requisito obligatorio: cada idioma registrado debe tener su pitch en audio o video al enviar a aprobación
    if (submitForApproval) {
      const activeLanguages = (payload.idiomas || []).filter(
        (i) => i.idioma && i.idioma.trim() !== ''
      );
      if (activeLanguages.length === 0) {
        const msg = 'Debes declarar al menos un idioma en tu perfil profesional.';
        setError(msg);
        addToast(msg, 'error');
        return;
      }
      const missingPitch = activeLanguages.filter((i) => !i.pitch_url);
      if (missingPitch.length > 0) {
        const missingNames = missingPitch.map((i) => i.idioma).join(', ');
        const msg = `Requisito obligatorio de idiomas: Debes subir un Pitch en audio o video breve (15–30 seg) para cada idioma registrado. Falta pitch en: ${missingNames}.`;
        setError(msg);
        addToast(msg, 'error');
        return;
      }

      if (!completeness.isReadyForSubmission) {
        const msg = `Para enviar tu perfil a aprobación debes completar el 100% de los campos obligatorios. Faltan: ${completeness.missing.join(', ')}.`;
        setError(msg);
        addToast(msg, 'error');
        return;
      }
    }

    setLoading(true);
    try {
      const result = await saveGuideOrStudentProfile({
        role: guideData.tipo,
        currentRecord: guideData,
        updatedFields: payload,
        submitForApproval,
      });

      const updatedGuideObj = {
        ...guideData,
        ...result.record,
        nombre_mostrar: formatProtectedGuideName(result.record),
      };
      setGuideData(updatedGuideObj);
      saveUnifiedSession({
        ...getUnifiedSession(),
        ...result.record,
        estado: result.record.estado,
      });

      if (result.mode === 'staged_for_approval' || result.mode === 'staged_on_approved') {
        addToast(
          '¡Cambios enviados a revisión! Tu perfil público actual sigue visible en Nuestros Guías sin modificaciones hasta que el Administrador apruebe la nueva versión.',
          'success'
        );
      } else if (result.mode === 'submitted_for_approval') {
        addToast(
          '🚀 ¡Tu perfil ha sido enviado a aprobación del Administrador! Te notificaremos apenas sea publicado.',
          'success'
        );
      } else {
        addToast('Avance de tu perfil guardado en borrador.', 'success');
      }
    } catch (err) {
      console.error(err);
      setError(err.message || 'No se pudo guardar el perfil.');
      addToast('Hubo un error al guardar tu perfil.', 'error');
    } finally {
      setLoading(false);
    }
  };

  // --- DISPONIBILIDAD Y CALENDARIO ---
  const handleSaveAvailability = async () => {
    setLoading(true);
    setError('');
    try {
      const hoy = new Date().toISOString().slice(0, 10);

      await supabase
        .from('disponibilidad_guias')
        .delete()
        .eq('guia_id', guideData.original_id)
        .lt('fecha', hoy)
        .eq('estado_bloqueo', 'libre');

      const fechasAEliminar = savedDates.filter((f) => !selectedDates.includes(f));
      if (fechasAEliminar.length > 0) {
        await supabase
          .from('disponibilidad_guias')
          .delete()
          .eq('guia_id', guideData.original_id)
          .in('fecha', fechasAEliminar)
          .eq('estado_bloqueo', 'libre');
      }

      const fechasNuevas = selectedDates.filter((f) => !savedDates.includes(f));
      if (fechasNuevas.length > 0) {
        const insertData = fechasNuevas.map((date) => ({
          guia_id: guideData.original_id,
          tipo_guia: guideData.tipo,
          fecha: date,
          estado: 'disponible',
        }));

        await supabase
          .from('disponibilidad_guias')
          .upsert(insertData, { onConflict: 'guia_id, fecha' });
      }

      addToast('¡Calendario de disponibilidad actualizado con éxito!', 'success');
      setSavedDates([...selectedDates]);
    } catch (err) {
      console.error(err);
      setError('Hubo un problema al guardar la disponibilidad.');
      addToast('Hubo un problema al guardar. Intenta de nuevo.', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Selección rápida de fechas del mes visible
  const markMonthDates = (mode) => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const monthFreeDates = [];
    for (let i = 1; i <= daysInMonth; i++) {
      const d = new Date(year, month, i);
      if (d < today) continue;
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
      if (blockedDates.includes(dateStr)) continue;
      const dow = d.getDay();
      if (mode === 'all' || (mode === 'weekends' && (dow === 0 || dow === 6))) {
        monthFreeDates.push(dateStr);
      }
    }

    if (mode === 'clear') {
      const prefix = `${year}-${String(month + 1).padStart(2, '0')}-`;
      setSelectedDates((prev) => prev.filter((d) => !d.startsWith(prefix)));
      return;
    }

    setSelectedDates((prev) => Array.from(new Set([...prev, ...monthFreeDates])));
  };

  // --- RECUPERACIÓN Y LOGIN ---
  const handleRequestPassword = async (e) => {
    if (e) e.preventDefault();
    const searchCode = codigo.trim();
    if (!searchCode) {
      setError('Por favor, ingresa tu correo electrónico o Código de Credencial.');
      return;
    }
    setError('');
    addToast(
      'Por seguridad, las contraseñas están encriptadas. Solicita una clave temporal (GC-XXXXXX) a Soporte o Administración para crear tu nueva contraseña personal.',
      'info'
    );
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const result = await unifiedLogin(codigo, pin);

      if (result.status === 'inactivo') {
        setError('Tu cuenta no se encuentra activa actualmente.');
        setLoading(false);
        return;
      }

      if (result.status === 'ok' && result.session) {
        saveUnifiedSession(result.session);

        if (result.mustChangePassword) {
          navigate('/iniciar-sesion');
          return;
        }
        if (result.session.role === 'empresa') {
          navigate('/portal-b2b');
          return;
        }
        if (result.session.role === 'admin') {
          navigate('/admin');
          return;
        }

        await loadGuideSocialPanel(result.session);
      }
    } catch (err) {
      console.error(err);
      setError(err.message || 'Credenciales incorrectas.');
    } finally {
      setLoading(false);
    }
  };

  // --- Calendar Helpers ---
  const toggleDate = (dateStr) => {
    if (blockedDates.includes(dateStr)) return;
    if (selectedDates.includes(dateStr)) {
      setSelectedDates(selectedDates.filter((d) => d !== dateStr));
    } else {
      setSelectedDates([...selectedDates, dateStr]);
    }
  };

  const nextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const prevMonth = () => {
    const today = new Date();
    const targetDate = new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1);
    if (
      targetDate.getFullYear() > today.getFullYear() ||
      (targetDate.getFullYear() === today.getFullYear() && targetDate.getMonth() >= today.getMonth())
    ) {
      setCurrentDate(targetDate);
    }
  };

  const hasChanges = () => {
    if (selectedDates.length !== savedDates.length) return true;
    const sorted1 = [...selectedDates].sort();
    const sorted2 = [...savedDates].sort();
    return sorted1.some((d, i) => d !== sorted2[i]);
  };

  const renderCalendar = () => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const days = [];
    const monthNames = [
      'Enero',
      'Febrero',
      'Marzo',
      'Abril',
      'Mayo',
      'Junio',
      'Julio',
      'Agosto',
      'Septiembre',
      'Octubre',
      'Noviembre',
      'Diciembre',
    ];
    const dayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

    for (let i = 0; i < firstDay; i++) {
      days.push(<div key={`empty-${i}`} className="calendar-day empty"></div>);
    }

    for (let i = 1; i <= daysInMonth; i++) {
      const dateObj = new Date(year, month, i);
      const isPast = dateObj < today;
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
      const isSelected = selectedDates.includes(dateStr);
      const wasSaved = savedDates.includes(dateStr);
      const isBlocked = blockedDates.includes(dateStr);

      let className = 'calendar-day';
      if (isPast) className += ' past';
      else if (isBlocked) className += ' blocked';
      else if (isSelected && wasSaved) className += ' selected saved';
      else if (isSelected && !wasSaved) className += ' selected new';
      else if (!isSelected && wasSaved) className += ' removed';

      days.push(
        <div
          key={dateStr}
          className={className}
          onClick={() => !isPast && !isBlocked && toggleDate(dateStr)}
        >
          {i}
          {isBlocked && <span className="blocked-dot" />}
        </div>
      );
    }

    return (
      <div className="custom-calendar">
        <div className="calendar-header">
          <button onClick={prevMonth} type="button">
            <ChevronLeft />
          </button>
          <h3>
            {monthNames[month]} {year}
          </h3>
          <button onClick={nextMonth} type="button">
            <ChevronRight />
          </button>
        </div>
        <div className="calendar-grid">
          {dayNames.map((d) => (
            <div key={d} className="calendar-day-header">
              {d}
            </div>
          ))}
          {days}
        </div>
      </div>
    );
  };

  const totalUnreadMessages = Object.values(chatUnread).reduce((a, b) => a + b, 0);
  const pendingStagedEdits = guideData ? hasPendingProfileEdits(guideData) : false;
  const docCompliance = getDocumentComplianceStatus(profileForm);

  useEffect(() => {
    if (isStudent && activeTab === 'servicios') {
      setActiveTab('perfil');
    }
  }, [isStudent, activeTab]);

  const panelGroups = guideData
    ? isStudent
      ? [
          {
            title: 'Mi Práctica y Turnos',
            items: [
              {
                id: 'calendario',
                label: 'Mi Calendario',
                mobileLabel: 'Agenda',
                icon: CalendarIcon,
                badge: savedDates.length || null,
                description: 'Marca los días en que tienes disponibilidad para prácticas guiadas o apoyos en terreno; las agencias y administración verán tu agenda activa.',
                capabilities: ['Seleccionar fechas', 'Guardar disponibilidad'],
              },
              {
                id: 'operaciones',
                label: 'Turnos y Prácticas',
                mobileLabel: 'Turnos',
                icon: FileText,
                badge: assignedOrders.length || null,
                description: 'Revisa tus solicitudes y turnos asignados, descarga tu Orden de Servicio en PDF, confirma asistencia 24h antes, haz check-in y sube tu boleta SII.',
                capabilities: ['Confirmar 24h antes', 'Check-in en terreno', 'Descargar Orden PDF'],
                onClick: () => { setActiveTab('operaciones'); refreshGuideOperations(); },
              },
              {
                id: 'bolsa-b2b',
                label: 'Solicitudes de Guía',
                mobileLabel: 'Solicitudes',
                icon: FileText,
                badge: openShiftsBoard.filter((s) => s.estado === 'abierto' && !s.es_sos).length || null,
                badgeTone: 'success',
                description: 'Explora solicitudes de guía planificadas publicadas por agencias y postula a turnos compatibles con tu nivel.',
                capabilities: ['Filtrar solicitudes', 'Postular con nota'],
                onClick: () => {
                  setActiveTab('bolsa-b2b');
                  refreshGuideOperations();
                },
              },
              {
                id: 'bolsa-sos',
                label: 'Solicitud Guía S.O.S',
                mobileLabel: 'S.O.S',
                icon: AlertCircle,
                badge: openShiftsBoard.filter((s) => s.estado === 'abierto' && s.es_sos).length || null,
                badgeTone: 'success',
                description: 'Requerimientos urgentes (<12h) o reemplazos de último minuto publicados por agencias con tarifa informada.',
                capabilities: ['Postular a turno S.O.S', 'Respuesta rápida'],
                onClick: () => {
                  setActiveTab('bolsa-sos');
                  refreshGuideOperations();
                },
              },
            ],
          },
          {
            title: 'Mi Perfil y Credencial',
            items: [
              {
                id: 'perfil',
                label: 'Perfil y Documentos',
                mobileLabel: 'Perfil',
                icon: User,
                description: 'Completa tu perfil de estudiante, sube tu CV y certificados, configura tus idiomas y envía tu ficha a aprobación de Administración.',
                capabilities: ['Subir foto y CV', 'Idiomas y bio', 'Enviar a revisión'],
              },
              {
                id: 'preview',
                label: 'Vista Previa Pública',
                mobileLabel: 'Vista',
                icon: Eye,
                description: 'Visualiza exactamente cómo ven las agencias tu perfil público protegido y tu credencial oficial antes y después de aprobarse.',
                capabilities: ['Ver ficha pública', 'Revisar credencial QR'],
              },
              {
                id: 'contrato-mutuo-acuerdo',
                label: 'Contrato Mutuo Acuerdo',
                mobileLabel: 'Contrato',
                icon: FileText,
                badge: guideData?.raw?.contrato_firmado_at || guideData?.contrato_firmado_at ? null : '!',
                description: 'Revisa el Contrato de Mutuo Acuerdo en PDF cargado por Administración y fírmalo electrónicamente en línea.',
                capabilities: ['Leer contrato PDF', 'Firma electrónica online'],
              },
            ],
          },
          {
            title: 'Comunidad y Soporte',
            items: [
              {
                id: 'apoyo',
                label: 'Apoyo a Experiencias',
                mobileLabel: 'Apoyo',
                icon: LifeBuoy,
                badge: supportRequests.length || null,
                description: 'Solicita apoyo logístico, transporte, equipamiento o coordinación especial a Guía a la Carta para tus salidas y prácticas.',
                capabilities: ['Solicitar apoyo logístico', 'Seguir estado'],
                onClick: () => { setActiveTab('apoyo'); refreshGuideSupportRequests(); },
              },
              {
                id: 'mensajes',
                label: 'Mensajes',
                mobileLabel: 'Chat',
                icon: MessageCircle,
                badge: totalUnreadMessages || null,
                badgeTone: 'success',
                description: 'Conversa directamente con las agencias y el equipo operativo de Guía a la Carta sobre tus turnos asignados.',
                capabilities: ['Chat operativo', 'Alertas en vivo'],
              },
            ],
          },
        ]
      : [
          {
            title: 'Operación Diaria',
            items: [
              {
                id: 'calendario',
                label: 'Mi Calendario',
                mobileLabel: 'Agenda',
                icon: CalendarIcon,
                badge: savedDates.length || null,
                description: 'Activa o libera los días en los que estás disponible para operar tours; las reservas confirmadas bloquean tus fechas automáticamente.',
                capabilities: ['Gestionar fechas libres', 'Ver días bloqueados'],
              },
              {
                id: 'operaciones',
                label: 'Operaciones y Boletas',
                mobileLabel: 'Boletas',
                icon: FileText,
                badge: assignedOrders.length || null,
                description: 'Acepta o contraoferta solicitudes, descarga la Orden de Servicio en PDF, confirma 24h antes, registra tu check-in en terreno y sube tu Boleta SII.',
                capabilities: ['Responder solicitudes', 'Check-in y Orden PDF', 'Subir Boleta SII'],
                onClick: () => { setActiveTab('operaciones'); refreshGuideOperations(); },
              },
              {
                id: 'bolsa-b2b',
                label: 'Solicitudes de Guía',
                mobileLabel: 'Solicitudes',
                icon: FileText,
                badge: openShiftsBoard.filter((s) => s.estado === 'abierto' && !s.es_sos).length || null,
                badgeTone: 'success',
                description: 'Postula a solicitudes de guía planificadas publicadas por operadores turísticos con tarifa informada.',
                capabilities: ['Postular a solicitudes', 'Ver tarifa y briefing'],
                onClick: () => {
                  setActiveTab('bolsa-b2b');
                  refreshGuideOperations();
                },
              },
              {
                id: 'bolsa-sos',
                label: 'Solicitud Guía S.O.S',
                mobileLabel: 'S.O.S',
                icon: AlertCircle,
                badge: openShiftsBoard.filter((s) => s.estado === 'abierto' && s.es_sos).length || null,
                badgeTone: 'success',
                description: 'Postula a alertas urgentes S.O.S (<12h) y reemplazos inmediatos publicados por agencias.',
                capabilities: ['Postular a turnos S.O.S', 'Ver tarifa y briefing'],
                onClick: () => {
                  setActiveTab('bolsa-sos');
                  refreshGuideOperations();
                },
              },
            ],
          },
          {
            title: 'Mi Vitrina Comercial',
            items: [
              {
                id: 'perfil',
                label: 'Perfil y Documentos',
                mobileLabel: 'Perfil',
                icon: User,
                description: 'Administra tu foto, acreditaciones SERNATUR y WFR/WAFA, idiomas con audio-pitch y datos bancarios para recibir tus honorarios.',
                capabilities: ['Acreditaciones KYC', 'Pitch de idiomas', 'Datos de pago'],
              },
              {
                id: 'servicios',
                label: 'Mis Servicios Tienda',
                mobileLabel: 'Tienda',
                icon: ShoppingBag,
                badge: myServices.length || null,
                description: 'Crea y edita tus propios circuitos y experiencias turísticas para venderlas en la Tienda oficial de Guía a la Carta.',
                capabilities: ['Publicar experiencias', 'Definir tarifas y cupos'],
              },
              {
                id: 'preview',
                label: 'Vista Previa Pública',
                mobileLabel: 'Vista',
                icon: Eye,
                description: 'Revisa en vivo cómo luce tu perfil profesional en el directorio Nuestros Guías junto con tu credencial verificada con QR.',
                capabilities: ['Vista cliente', 'Credencial oficial QR'],
              },
              {
                id: 'contrato-mutuo-acuerdo',
                label: 'Contrato Mutuo Acuerdo',
                mobileLabel: 'Contrato',
                icon: FileText,
                badge: guideData?.raw?.contrato_firmado_at || guideData?.contrato_firmado_at ? null : '!',
                description: 'Revisa el Contrato de Mutuo Acuerdo en PDF cargado por Administración y fírmalo electrónicamente en línea.',
                capabilities: ['Leer contrato PDF', 'Firma electrónica online'],
              },
            ],
          },
          {
            title: 'Comunidad y Soporte',
            items: [
              {
                id: 'apoyo',
                label: 'Apoyo a Experiencias',
                mobileLabel: 'Apoyo',
                icon: LifeBuoy,
                badge: supportRequests.length || null,
                description: 'Solicita respaldo operativo de transporte, tickets, gastronomía o logística para potenciar tus experiencias de Tienda.',
                capabilities: ['Pedir apoyo operativo', 'Seguimiento de estado'],
                onClick: () => { setActiveTab('apoyo'); refreshGuideSupportRequests(); },
              },
              {
                id: 'mensajes',
                label: 'Mensajes',
                mobileLabel: 'Chat',
                icon: MessageCircle,
                badge: totalUnreadMessages || null,
                badgeTone: 'success',
                description: 'Chatea con las empresas contratantes y con Administración para coordinar cada detalle de tus servicios.',
                capabilities: ['Chat por reserva', 'Mensajes directos'],
              },
            ],
          },
        ]
    : [];

  const panelKpis = guideData
    ? [
        {
          label: isStudent ? 'Progreso Práctica / Perfil' : 'Completitud Perfil',
          value: `${completeness.percentage}%`,
          hint: completeness.isReadyForSubmission ? 'Requisitos al día' : `${completeness.missing.length} pendiente(s)`,
          tone: 'default',
          icon: ShieldCheck,
          onClick: () => setActiveTab('perfil'),
        },
        {
          label: 'Días Disponibles',
          value: savedDates.length,
          hint: 'Calendario activo',
          tone: 'default',
          icon: CalendarIcon,
          onClick: () => setActiveTab('calendario'),
        },
        isStudent
          ? {
              label: 'Turnos y Prácticas',
              value: assignedOrders.length,
              hint: 'Asignaciones activas',
              tone: 'default',
              icon: FileText,
              onClick: () => { setActiveTab('operaciones'); refreshGuideOperations(); },
            }
          : {
              label: 'Servicios en Tienda',
              value: myServices.length,
              hint: 'Experiencias publicadas',
              tone: 'default',
              icon: ShoppingBag,
              onClick: () => setActiveTab('servicios'),
            },
        {
          label: 'Solicitudes de Guía',
          value: openShiftsBoard.filter((s) => s.estado === 'abierto' && !s.es_sos).length,
          hint: 'Requerimientos abiertos',
          tone: 'default',
          icon: FileText,
          onClick: () => {
            setActiveTab('bolsa-b2b');
            refreshGuideOperations();
          },
        },
        {
          label: 'Solicitud Guía S.O.S',
          value: openShiftsBoard.filter((s) => s.estado === 'abierto' && s.es_sos).length,
          hint: 'Requerimientos urgentes',
          tone: 'default',
          icon: AlertCircle,
          onClick: () => {
            setActiveTab('bolsa-sos');
            refreshGuideOperations();
          },
        },
      ]
    : [];

  return (
    <div className="disponibilidad-page">
      <ToastContainer toasts={toasts} removeToast={removeToast} />

      {cropSrc && (
        <CropperModal
          imageSrc={cropSrc}
          onSave={handleSaveCroppedPhoto}
          onClose={() => setCropSrc(null)}
        />
      )}

      {step === 1 && (
        <>
          <section className="disp-hero">
            <div className="container">
              <h1>Mi Panel Profesional Guía a la Carta</h1>
              <p>
                Gestiona tu perfil público, carga tus certificaciones, previsualiza cómo te ven las empresas, publica tus servicios en la Tienda y administra tu calendario.
              </p>
            </div>
          </section>

          <section className="disp-content">
            <div className="disp-card">
            <div className="disp-step-1">
              <h2 style={{ marginBottom: '1.5rem', color: 'var(--c-primary-dark)' }}>
                {isRecovering ? 'Recuperar Contraseña' : 'Acceso al Panel de Guías y Estudiantes'}
              </h2>
              {error && (
                <div className="disp-error">
                  <AlertCircle size={18} style={{ flexShrink: 0 }} />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={isRecovering ? handleRequestPassword : handleLogin}>
                <div className="disp-form-group">
                  <label htmlFor="codigo">Correo Electrónico (o Código de Credencial)</label>
                  <input
                    type="text"
                    id="codigo"
                    placeholder="Ej: tucorreo@ejemplo.cl o PRO:ABCDE"
                    value={codigo}
                    onChange={(e) => setCodigo(e.target.value)}
                    required
                  />
                </div>

                {!isRecovering && (
                  <div className="disp-form-group">
                    <label htmlFor="pin">
                      <Lock size={14} style={{ display: 'inline', marginRight: '6px', verticalAlign: 'middle' }} />
                      Contraseña
                    </label>
                    <input
                      type="password"
                      id="pin"
                      placeholder="Ingresa tu contraseña"
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                      required
                    />
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem', marginTop: '1.5rem' }}>
                  {!isRecovering ? (
                    <>
                      <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={loading}
                        style={{ width: '280px', padding: '0.8rem 1rem' }}
                      >
                        {loading ? 'Ingresando...' : 'Entrar a Mi Panel'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsRecovering(true)}
                        className="btn-link"
                        style={{ color: 'var(--c-primary-dark)', textDecoration: 'underline', background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.9rem' }}
                      >
                        Recuperar mi contraseña
                      </button>
                    </>
                  ) : (
                    <>
                      <div
                        style={{
                          padding: '1rem 1.15rem',
                          borderRadius: '10px',
                          background: '#f8fafc',
                          border: '1px solid #e2e8f0',
                          fontSize: '0.86rem',
                          color: '#334155',
                          lineHeight: 1.55,
                          textAlign: 'left',
                          width: '100%',
                        }}
                      >
                        <p style={{ margin: '0 0 0.5rem 0' }}>
                          <strong>1. Usuarios con clave temporal:</strong> Ingresa con tu correo y la clave temporal{' '}
                          <code>GC-XXXXXX</code> que recibiste al ser aprobado. El sistema te llevará de inmediato a crear tu contraseña personal definitiva.
                        </p>
                        <p style={{ margin: '0 0 0.75rem 0' }}>
                          <strong>2. ¿Necesitas un reseteo temporal?</strong> Por seguridad criptográfica, las contraseñas están hasheadas y no se envían en texto plano. Solicita una nueva clave temporal <code>GC-XXXXXX</code> a Soporte/Administración:
                        </p>
                        <a
                          href="https://wa.me/56956048293?text=Hola%20Gu%C3%ADa%20a%20la%20Carta%2C%20necesito%20mi%20contrase%C3%B1a%20temporal%20GC-XXXXXX%20para%20iniciar%20sesi%C3%B3n%20con%20mi%20correo."
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-primary"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', textDecoration: 'none', width: '100%', justifyContent: 'center' }}
                        >
                          Solicitar clave temporal GC-XXXXXX a Soporte
                        </a>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsRecovering(false)}
                        className="btn-link"
                        style={{ color: '#64748b', textDecoration: 'underline', background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.9rem' }}
                      >
                        Volver a iniciar sesión
                      </button>
                    </>
                  )}
                </div>
              </form>
            </div>
            </div>
          </section>
        </>
      )}

      {step === 2 && guideData && (
        <PanelShell
          theme={isStudent ? 'student' : 'guide-pro'}
          brand={{
            title: `${profileForm.nombres || guideData.nombres} ${profileForm.apellido_paterno || guideData.apellido_paterno}`.trim(),
            badge: isStudent ? 'Guía Junior / Estudiante' : 'Guía Profesional',
            badgeTone: isStudent ? 'student' : 'pro',
            avatarUrl: getOptimizedImageUrl(profileForm.url_foto || guideData.url_foto, 160, 160, 80),
            avatar: (profileForm.nombres || guideData.nombres || 'G').slice(0, 2).toUpperCase(),
          }}
          groups={panelGroups}
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          mobileQuickIds={isStudent ? ['calendario', 'operaciones', 'perfil', 'mensajes'] : ['calendario', 'operaciones', 'servicios', 'mensajes']}
          kpis={panelKpis}
          headerTitle={isStudent ? 'Panel Estudiante / Práctica' : 'Panel Profesional Guía a la Carta'}
          headerSubtitle={
            <>
              Código <strong>{guideData.codigo}</strong> · Nombre público: <strong>{guideData.nombre_mostrar}</strong>
            </>
          }
          headerActions={
            <>
              {guideData.estado === 'aprobado' && (
                <span className="social-status-pill approved">
                  <CheckCircle size={13} /> Perfil Activo
                </span>
              )}
              {guideData.estado === 'pendiente' && (
                <span className="social-status-pill pending">
                  <Clock size={13} /> En Revisión
                </span>
              )}
              {guideData.estado === 'borrador' && (
                <span className="social-status-pill draft">
                  <FileText size={13} /> Borrador
                </span>
              )}
              {guideData.estado === 'correccion' && (
                <span className="social-status-pill correction">
                  <AlertCircle size={13} /> Corrección
                </span>
              )}
              {pendingStagedEdits && (
                <span className="social-status-pill staged">
                  <Sparkles size={13} /> Cambios en revisión
                </span>
              )}
              {guideData.estado === 'aprobado' && (
                <Link to={`/guias/${guideData.original_id}`} className="btn btn-outline" style={{ padding: '0.45rem 0.85rem', fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <ExternalLink size={14} /> Perfil Público
                </Link>
              )}
              <button
                type="button"
                className="btn btn-outline social-logout-btn"
                onClick={async () => {
                  await clearUnifiedSession();
                  setStep(1);
                  setGuideData(null);
                  navigate('/iniciar-sesion');
                }}
              >
                <LogOut size={15} /> Salir
              </button>
            </>
          }
          sidebarFooter={
            <span>
              {isStudent
                ? 'Modo Práctica · Sube tu nivel completando turnos y certificaciones.'
                : 'Guía a la Carta · Panel PRO'}
            </span>
          }
          topBanners={
            <>
              {docCompliance.isBlocked && (
                <div
                  style={{
                    background: '#fef2f2',
                    border: '1.5px solid #ef4444',
                    borderRadius: '12px',
                    padding: '0.9rem 1.2rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '1rem',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <AlertCircle size={20} color="#dc2626" style={{ flexShrink: 0 }} />
                    <div style={{ fontSize: '0.86rem', color: '#7f1d1d', lineHeight: 1.45 }}>
                      <strong>Operaciones bloqueadas por documento vencido:</strong>{' '}
                      {docCompliance.expiredDocs.map((d) => `${d.label} (${d.date})`).join(', ')}. Renueva y actualiza el documento vigente para volver a postular o realizar servicios.
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ background: '#b91c1c', border: 'none', whiteSpace: 'nowrap' }}
                    onClick={() => setActiveTab('perfil')}
                  >
                    Actualizar Documentos →
                  </button>
                </div>
              )}

              {!docCompliance.isBlocked && docCompliance.expiringSoonDocs.length > 0 && (
                <div
                  style={{
                    background: '#fffbeb',
                    border: '1px solid #f59e0b',
                    borderRadius: '12px',
                    padding: '0.8rem 1.2rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '1rem',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.85rem', color: '#92400e' }}>
                    <AlertCircle size={18} color="#d97706" style={{ flexShrink: 0 }} />
                    <span>
                      <strong>Documento próximo a vencer:</strong>{' '}
                      {docCompliance.expiringSoonDocs
                        .map((d) => `${d.label} (en ${d.daysLeft} días · ${d.date})`)
                        .join(', ')}.
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ padding: '5px 12px', fontSize: '0.8rem' }}
                    onClick={() => setActiveTab('perfil')}
                  >
                    Revisar en Perfil
                  </button>
                </div>
              )}

              {(guideData.observacion_admin || guideData.estado === 'correccion' || guideData.estado_edicion === 'correccion') && (
                <div className="social-admin-feedback-banner">
                  <AlertCircle size={20} style={{ flexShrink: 0 }} />
                  <div>
                    <strong>Nota del Equipo Administrador de Guía a la Carta:</strong>
                    <p>
                      {guideData.observacion_admin ||
                        'Por favor revisa y completa los documentos o campos indicados para aprobar tu perfil.'}
                    </p>
                  </div>
                </div>
              )}

              {guideData.estado === 'aprobado' && pendingStagedEdits && (
                <div className="social-shadow-draft-banner">
                  <Info size={20} style={{ flexShrink: 0 }} />
                  <div>
                    <strong>Modificación en revisión por Administración (Tu perfil público sigue activo)</strong>
                    <p>
                      Has realizado cambios en tu perfil que están pendientes de aprobación. Mientras el Administrador los revisa, <strong>tu perfil en Nuestros Guías sigue mostrándose con tu versión aprobada anterior</strong> sin interrupciones.
                    </p>
                  </div>
                </div>
              )}

              <div className="social-completeness-box">
                <div className="social-completeness-top">
                  <div>
                    <strong>
                      {isStudent ? 'Completitud de tu Perfil de Práctica' : 'Completitud de tu Perfil Profesional'}: {completeness.percentage}%
                    </strong>
                    <span>
                      {completeness.isReadyForSubmission
                        ? '¡Tu perfil tiene todos los requisitos obligatorios completos!'
                        : `Faltan ${completeness.missing.length} requisito(s) para poder enviarlo a aprobación del Administrador.`}
                    </span>
                  </div>

                  {guideData.estado !== 'aprobado' ? (
                    <button
                      type="button"
                      className="btn btn-primary social-submit-approval-btn"
                      disabled={loading || !completeness.isReadyForSubmission || guideData.estado === 'pendiente'}
                      onClick={() => handleSaveProfile(true)}
                    >
                      <Send size={16} />
                      {guideData.estado === 'pendiente'
                        ? 'Enviado a Aprobación'
                        : 'Enviar Mi Perfil a Aprobación'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary social-submit-approval-btn"
                      disabled={loading}
                      onClick={() => handleSaveProfile(true)}
                    >
                      <Send size={16} /> Guardar y Enviar Modificación a Revisión
                    </button>
                  )}
                </div>

                <div className="social-progress-bar-track">
                  <div
                    className="social-progress-bar-fill"
                    style={{ width: `${completeness.percentage}%` }}
                  />
                </div>

                {completeness.missing.length > 0 && (
                  <div className="social-missing-pills">
                    <span>Pendientes por completar:</span>
                    {completeness.missing.map((item, idx) => (
                      <span key={idx} className="social-missing-pill">
                        • {item}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </>
          }
        >
          <div className="social-panel-wrapper" style={{ background: '#fff', borderRadius: '16px', padding: '1.25rem', border: '1px solid #e2e8f0' }}>
            {error && (
              <div className="disp-error" style={{ marginBottom: '1rem' }}>
                <AlertCircle size={18} style={{ flexShrink: 0 }} />
                <span>{error}</span>
              </div>
            )}

              {/* ==================== PESTAÑA 1: MI PERFIL Y DOCUMENTOS ==================== */}
              {activeTab === 'perfil' && (
                <div className="social-tab-pane">
                  {/* SECCIÓN A: FOTOGRAFÍAS Y DOCUMENTOS ACREDITATIVOS */}
                  <div className="social-form-section">
                    <h3>1. Fotografías y Documentos de Acreditación</h3>
                    <p className="social-section-subtitle">
                      Sube tu foto de perfil encuadrada y tus documentos (CV, SERNATUR, WFR/WAFA). Los archivos PDF se mantienen privados para validación de Administración y activan tus sellos públicos verificados.
                    </p>

                    <div className="social-uploads-grid">
                      {/* FOTO DE PERFIL CON CROPPER */}
                      <div className="social-upload-card">
                        <strong>Fotografía de Rostro / Perfil *</strong>
                        <p>Se mostrará en tu tarjeta de Nuestros Guías y en tu Perfil Público.</p>
                        <div className="social-upload-preview-row">
                          {profileForm.url_foto ? (
                            <img
                              src={profileForm.url_foto}
                              alt="Avatar"
                              className="social-mini-avatar-preview"
                            />
                          ) : (
                            <div className="social-mini-avatar-placeholder">Sin foto</div>
                          )}
                          <label className="btn btn-outline social-upload-label">
                            <Upload size={15} />
                            {uploadingField === 'url_foto' ? 'Subiendo...' : 'Subir y Encuadrar Foto'}
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleSelectProfilePhoto}
                               hidden
                            />
                          </label>
                        </div>
                      </div>

                      {/* IMAGEN DE PORTADA DEL PERFIL PÚBLICO */}
                      <div className="social-upload-card">
                        <strong>Imagen de Portada del Perfil (Opcional)</strong>
                        <p>Banner panorámico de cabecera en tu Perfil Público (ej. paisaje o ruta favorita).</p>
                        <div className="social-upload-preview-row">
                          {profileForm.portada_url ? (
                            <img
                              src={profileForm.portada_url}
                              alt="Portada"
                              style={{
                                width: '84px',
                                height: '48px',
                                objectFit: 'cover',
                                borderRadius: '8px',
                                border: '1px solid #cbd5e1',
                                flexShrink: 0,
                              }}
                            />
                          ) : (
                            <span className="social-doc-status">Sin portada</span>
                          )}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <label className="btn btn-outline social-upload-label">
                              <Upload size={15} />
                              {uploadingField === 'portada_url' ? 'Subiendo...' : 'Subir Portada'}
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => handleUploadDocumentField(e, 'portada_url', 'Imagen de Portada')}
                                hidden
                              />
                            </label>
                            {profileForm.portada_url && (
                              <button
                                type="button"
                                className="social-btn-icon-danger"
                                title="Quitar imagen de portada"
                                onClick={() => setProfileForm((prev) => ({ ...prev, portada_url: '' }))}
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* CURRÍCULUM VITAE */}
                      <div className="social-upload-card">
                        <strong>Currículum Vitae (PDF o Imagen) *</strong>
                        <p>Documento obligatorio para validar tu trayectoria en terreno.</p>
                        <div className="social-upload-preview-row">
                          <span className={`social-doc-status ${profileForm.url_cv ? 'ok' : ''}`}>
                            {profileForm.url_cv ? '✅ CV Cargado' : 'Pendiente'}
                          </span>
                          <label className="btn btn-outline social-upload-label">
                            <Upload size={15} />
                            {uploadingField === 'url_cv' ? 'Subiendo...' : 'Subir CV'}
                            <input
                              type="file"
                              accept=".pdf,image/*"
                              onChange={(e) => handleUploadDocumentField(e, 'url_cv', 'Currículum Vitae')}
                              hidden
                            />
                          </label>
                        </div>
                      </div>

                      {/* CREDENCIAL SERNATUR */}
                      {[
                        {
                          key: 'url_sernatur',
                          expiryKey: 'sernatur_vencimiento',
                          title: 'Registro SERNATUR (Opcional / Recomendado)',
                          desc: 'Activa el sello público "Registro SERNATUR Verificado" en tu perfil.',
                          loadedText: '✅ SERNATUR Cargado',
                          emptyText: 'No cargado',
                          btnLabel: 'Subir SERNATUR',
                          toastLabel: 'Credencial SERNATUR',
                        },
                        {
                          key: 'url_primeros_auxilios',
                          expiryKey: 'primeros_auxilios_vencimiento',
                          title: 'Certificado WFR / WAFA / Primeros Auxilios',
                          desc: 'Activa el sello público "Primeros Auxilios Vigente" en tu perfil.',
                          loadedText: '✅ WFR/WAFA Cargado',
                          emptyText: 'No cargado',
                          btnLabel: 'Subir Certificado',
                          toastLabel: 'Certificado Primeros Auxilios',
                        },
                        {
                          key: 'url_carnet',
                          sideBKey: 'url_carnet_reverso',
                          expiryKey: 'carnet_vencimiento',
                          title: 'Cédula de Identidad / Carnet *',
                          desc: 'Documento privado obligatorio (Lado A y Lado B). Su vencimiento restringe operar servicios.',
                          loadedText: '✅ Lado A Cargado',
                          emptyText: 'Lado A pendiente',
                          btnLabel: 'Subir Lado A',
                          loadedBText: '✅ Lado B Cargado',
                          emptyBText: 'Lado B pendiente',
                          btnBLabel: 'Subir Lado B',
                          toastLabel: 'Cédula de Identidad',
                        },
                        {
                          key: 'url_licencia_conducir',
                          sideBKey: 'url_licencia_conducir_reverso',
                          expiryKey: 'licencia_conducir_vencimiento',
                          title: 'Licencia de Conducir (Opcional)',
                          desc: 'Documento privado opcional (Lado A y Lado B) para traslados o servicios con vehículo.',
                          loadedText: '✅ Lado A Cargado',
                          emptyText: 'No cargado',
                          btnLabel: 'Subir Lado A',
                          loadedBText: '✅ Lado B Cargado',
                          emptyBText: 'No cargado',
                          btnBLabel: 'Subir Lado B',
                          toastLabel: 'Licencia de Conducir',
                        },
                      ].map((docCfg) => {
                        const fileUrl = profileForm[docCfg.key];
                        const fileBUrl = docCfg.sideBKey ? profileForm[docCfg.sideBKey] : '';
                        const expDate = profileForm[docCfg.expiryKey] || '';
                        const todayStr = new Date().toISOString().split('T')[0];
                        const isExpired = Boolean(expDate && expDate < todayStr);
                        const daysLeft = expDate
                          ? Math.ceil(
                              (new Date(`${expDate}T00:00:00Z`).getTime() -
                                new Date(`${todayStr}T00:00:00Z`).getTime()) /
                                86400000
                            )
                          : null;

                        return (
                          <div
                            key={docCfg.key}
                            className="social-upload-card"
                            style={isExpired ? { borderColor: '#ef4444', background: '#fef2f2' } : undefined}
                          >
                            <strong>{docCfg.title}</strong>
                            <p>{docCfg.desc}</p>
                            <div className="social-upload-preview-row">
                              <span className={`social-doc-status ${fileUrl ? 'ok' : ''}`}>
                                {fileUrl ? docCfg.loadedText : docCfg.emptyText}
                              </span>
                              <label className="btn btn-outline social-upload-label">
                                <Upload size={15} />
                                {uploadingField === docCfg.key ? 'Analizando...' : docCfg.btnLabel}
                                <input
                                  type="file"
                                  accept=".pdf,image/*"
                                  onChange={(e) => handleUploadDocumentField(e, docCfg.key, `${docCfg.toastLabel} (Lado A)`)}
                                  hidden
                                />
                              </label>
                            </div>
                            {docCfg.sideBKey && (
                              <div className="social-upload-preview-row" style={{ marginTop: '6px' }}>
                                <span className={`social-doc-status ${fileBUrl ? 'ok' : ''}`}>
                                  {fileBUrl ? docCfg.loadedBText : docCfg.emptyBText}
                                </span>
                                <label className="btn btn-outline social-upload-label">
                                  <Upload size={15} />
                                  {uploadingField === docCfg.sideBKey ? 'Analizando...' : docCfg.btnBLabel}
                                  <input
                                    type="file"
                                    accept=".pdf,image/*"
                                    onChange={(e) => handleUploadDocumentField(e, docCfg.sideBKey, `${docCfg.toastLabel} (Lado B)`)}
                                    hidden
                                  />
                                </label>
                              </div>
                            )}
                            <div
                              style={{
                                marginTop: '8px',
                                paddingTop: '8px',
                                borderTop: '1px solid #e2e8f0',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '8px',
                                flexWrap: 'wrap',
                              }}
                            >
                              <label style={{ fontSize: '0.74rem', fontWeight: 700, color: '#475569', margin: 0 }}>
                                Vencimiento:
                              </label>
                              <input
                                type="date"
                                value={expDate}
                                onChange={(e) =>
                                  setProfileForm((prev) => ({ ...prev, [docCfg.expiryKey]: e.target.value }))
                                }
                                style={{
                                  padding: '4px 8px',
                                  borderRadius: '7px',
                                  border: isExpired ? '1.5px solid #ef4444' : '1px solid #cbd5e1',
                                  fontSize: '0.78rem',
                                  background: '#ffffff',
                                }}
                              />
                              {expDate && (
                                <span
                                  style={{
                                    fontSize: '0.72rem',
                                    fontWeight: 800,
                                    color: isExpired
                                      ? '#b91c1c'
                                      : daysLeft <= 30
                                        ? '#b45309'
                                        : '#166534',
                                  }}
                                >
                                  {isExpired
                                    ? '⛔ Vencido (Bloquea servicios)'
                                    : daysLeft <= 30
                                      ? `⚠️ Vence en ${daysLeft}d`
                                      : '✓ Vigente'}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}

                      {/* OTRAS CERTIFICACIONES / ALUMNO REGULAR */}
                      <div className="social-upload-card">
                        <strong>
                          {guideData.tipo === 'estudiante'
                            ? 'Certificado Alumno Regular / Egreso'
                            : 'Otras Certificaciones o Cursos'}
                        </strong>
                        <p>Adjunta certificados adicionales que respalden tu perfil.</p>
                        <div className="social-upload-preview-row">
                          <span className={`social-doc-status ${profileForm.url_otras_certificaciones ? 'ok' : ''}`}>
                            {profileForm.url_otras_certificaciones ? '✅ Documento Cargado' : 'No cargado'}
                          </span>
                          <label className="btn btn-outline social-upload-label">
                            <Upload size={15} />
                            {uploadingField === 'url_otras_certificaciones' ? 'Subiendo...' : 'Subir Archivo'}
                            <input
                              type="file"
                              accept=".pdf,image/*"
                              onChange={(e) =>
                                handleUploadDocumentField(
                                  e,
                                  'url_otras_certificaciones',
                                  'Certificación adicional'
                                )
                              }
                              hidden
                            />
                          </label>
                        </div>
                      </div>

                      {/* GALERÍA DE FOTOS EN TERRENO */}
                      <div className="social-upload-card">
                        <strong>Galería de Fotos en Terreno ({(profileForm.galeria_fotos || []).length}/6)</strong>
                        <p>Muestra tu trabajo guiando grupos o expediciones (sin logos de terceros ni teléfonos).</p>
                        <div className="social-upload-preview-row">
                          <label className="btn btn-outline social-upload-label">
                            <Plus size={15} />
                            {uploadingField === 'galeria_fotos' ? 'Subiendo...' : 'Agregar Foto en Terreno'}
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleUploadGalleryPhoto}
                              hidden
                            />
                          </label>
                        </div>
                        {Array.isArray(profileForm.galeria_fotos) && profileForm.galeria_fotos.length > 0 && (
                          <div className="social-gallery-thumbs">
                            {profileForm.galeria_fotos.map((imgUrl, idx) => (
                              <div key={idx} className="social-gallery-thumb">
                                <img src={imgUrl} alt={`Terreno ${idx + 1}`} />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setProfileForm((prev) => ({
                                      ...prev,
                                      galeria_fotos: prev.galeria_fotos.filter((_, i) => i !== idx),
                                    }))
                                  }
                                >
                                  ✕
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* SECCIÓN B: INFORMACIÓN PERSONAL Y TITULAR */}
                  <div className="social-form-section">
                    <h3>2. Información Personal y Resumen de Credencial</h3>
                    <div className="social-grid-3">
                      <div className="disp-form-group">
                        <label>Nombres *</label>
                        <input
                          type="text"
                          value={profileForm.nombres}
                          onChange={(e) => setProfileForm({ ...profileForm, nombres: e.target.value })}
                        />
                      </div>
                      <div className="disp-form-group">
                        <label>Apellido Paterno *</label>
                        <input
                          type="text"
                          value={profileForm.apellido_paterno}
                          onChange={(e) => setProfileForm({ ...profileForm, apellido_paterno: e.target.value })}
                        />
                      </div>
                      <div className="disp-form-group">
                        <label>Apellido Materno</label>
                        <input
                          type="text"
                          value={profileForm.apellido_materno}
                          onChange={(e) => setProfileForm({ ...profileForm, apellido_materno: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="social-grid-3">
                      <div className="disp-form-group">
                        <label>RUT / Documento Identidad (Privado) *</label>
                        <input
                          type="text"
                          placeholder="Ej: 12.345.678-9"
                          value={profileForm.rut}
                          onChange={(e) => setProfileForm({ ...profileForm, rut: e.target.value })}
                        />
                      </div>
                      <div className="disp-form-group">
                        <label>Edad *</label>
                        <input
                          type="number"
                          value={profileForm.edad}
                          onChange={(e) => setProfileForm({ ...profileForm, edad: e.target.value })}
                        />
                      </div>
                      <div className="disp-form-group">
                        <label>Teléfono (Privado para Admin) *</label>
                        <input
                          type="text"
                          value={profileForm.telefono}
                          onChange={(e) => setProfileForm({ ...profileForm, telefono: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="disp-form-group">
                      <label>Región Base de Operación *</label>
                      <select
                        className="social-select"
                        value={profileForm.ciudad_residencia}
                        onChange={(e) => setProfileForm({ ...profileForm, ciudad_residencia: e.target.value })}
                      >
                        {REGIONES_CHILE.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </div>

                    {guideData.tipo === 'estudiante' && (
                      <div className="disp-form-group">
                        <label>Institución Académica y Carrera *</label>
                        <input
                          type="text"
                          placeholder="Ej: DUOC UC - Administración en Ecoturismo (4° Año)"
                          value={profileForm.institucion}
                          onChange={(e) => setProfileForm({ ...profileForm, institucion: e.target.value })}
                        />
                      </div>
                    )}

                    <div className="disp-form-group">
                      <label>Titular Profesional (Aparece bajo tu nombre en el Perfil Público)</label>
                      <input
                        type="text"
                        placeholder="Ej: Guía Especialista en Alta Montaña, Enoturismo y Grupos Bilingües"
                        value={profileForm.titular_profesional}
                        onChange={(e) => setProfileForm({ ...profileForm, titular_profesional: e.target.value })}
                      />
                    </div>

                    <div className="disp-form-group">
                      <label>Biografía Profesional y Resumen de Credencial * (Mín. 30 caracteres)</label>
                      <textarea
                        rows={4}
                        className="social-textarea"
                        placeholder="Describe tu enfoque como guía, años de experiencia, liderazgo de grupos y valor agregado. (Recuerda no incluir teléfonos, correos ni redes sociales personales)."
                        value={profileForm.biografia}
                        onChange={(e) => setProfileForm({ ...profileForm, biografia: e.target.value })}
                      />
                    </div>
                  </div>

                  {/* SECCIÓN C: TIPOS DE GUÍA Y ESPECIALIDADES */}
                  <div className="social-form-section">
                    <h3>3. Tipos de Guía y Especialidades *</h3>
                    <TipoGuiaSelector
                      selected={profileForm.tipos_guia}
                      onChangeSelected={(list) => setProfileForm({ ...profileForm, tipos_guia: list })}
                      otros={profileForm.tipos_guia_otros}
                      onChangeOtros={(list) => setProfileForm({ ...profileForm, tipos_guia_otros: list })}
                    />
                  </div>

                  {/* SECCIÓN D: IDIOMAS, EXPERIENCIA Y FORMACIÓN */}
                  <div className="social-form-section">
                    <h3>4. Idiomas, Rutas Dominadas y Formación *</h3>

                    <div className="disp-form-group">
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
                        <label style={{ margin: 0, fontWeight: 700, fontSize: '0.96rem' }}>
                          <Mic size={17} style={{ verticalAlign: 'middle', marginRight: '6px', color: 'var(--c-primary)' }} />
                          Idiomas y Pitch de Presentación Oral (Requisito Obligatorio) *
                        </label>
                        <span style={{ fontSize: '0.78rem', color: '#0E5B4C', background: '#e6f4ea', padding: '3px 8px', borderRadius: '6px', fontWeight: 600 }}>
                          Audio o Video breve de 15 a 30s
                        </span>
                      </div>
                      <p style={{ fontSize: '0.82rem', color: '#64748b', marginTop: 0, marginBottom: '12px', lineHeight: 1.5 }}>
                        Para garantizar a las agencias B2B la fluidez real de guiado, <strong>cada idioma registrado debe incluir un pitch breve</strong> (audio o video) donde te presentes y saludes en ese idioma.
                      </p>

                      {/* EJEMPLOS DE AUDIO Y VIDEO DE REFERENCIA */}
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
                          gap: '14px',
                          marginBottom: '16px',
                          padding: '14px 16px',
                          borderRadius: '12px',
                          background: '#f8fafc',
                          border: '1px solid #e2e8f0',
                        }}
                      >
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#0A3B31' }}>
                              🎧 Ejemplo de Pitch en Audio (Diálogo de Presentación)
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                                  window.speechSynthesis.cancel();
                                  const utter = new SpeechSynthesisUtterance(
                                    'Hello! My name is Mateo Silva and I am a certified tour guide in Chile. I have over five years of experience leading private and corporate groups in Santiago, Valparaíso, and the Andes mountains. I focus on punctuality, safety, and creating authentic local stories for your guests. Looking forward to working together!'
                                  );
                                  utter.lang = 'en-US';
                                  utter.rate = 0.96;
                                  window.speechSynthesis.speak(utter);
                                }
                              }}
                              style={{
                                padding: '4px 10px',
                                borderRadius: '6px',
                                border: '1px solid #0E5B4C',
                                background: '#ffffff',
                                color: '#0A3B31',
                                fontSize: '0.73rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              🔊 Escuchar diálogo
                            </button>
                          </div>
                          <audio
                            controls
                            src="/audio/pitch-english.wav"
                            style={{ width: '100%', height: '34px' }}
                          />
                          <div
                            style={{
                              padding: '10px 12px',
                              borderRadius: '8px',
                              background: '#ffffff',
                              border: '1px solid #e2e8f0',
                              fontSize: '0.77rem',
                              lineHeight: 1.5,
                              color: '#334155',
                            }}
                          >
                            <strong style={{ color: '#0A3B31', display: 'block', marginBottom: '4px' }}>
                              Ejemplo de lo que puedes decir (20 seg):
                            </strong>
                            <em>
                              “Hello! My name is Mateo Silva, certified tour guide in Chile. I have 5+ years leading private and corporate groups across Santiago, Valparaíso, and the Andes. I focus on punctuality, safety, and authentic local stories. Looking forward to operating with your agency!”
                            </em>
                            <span style={{ display: 'block', marginTop: '5px', color: '#64748b', fontSize: '0.72rem' }}>
                              (Saludo → Nombre → Años y zonas de trabajo → Enfoque en seguridad/puntualidad → Cierre cordial)
                            </span>
                          </div>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#0A3B31' }}>
                            🎬 Ejemplo de Pitch en Video (Diálogo Frente a Cámara · 15–30s)
                          </span>
                          {demoExampleVideoUrl ? (
                            <video
                              controls
                              src={demoExampleVideoUrl}
                              style={{ width: '100%', maxHeight: '165px', borderRadius: '8px', background: '#0A3B31' }}
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={handlePreviewDemoVideo}
                              disabled={generatingDemoVideo}
                              style={{
                                alignSelf: 'flex-start',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                padding: '6px 12px',
                                borderRadius: '8px',
                                border: '1.5px solid #0E5B4C',
                                background: '#ffffff',
                                color: '#0A3B31',
                                fontWeight: 700,
                                fontSize: '0.8rem',
                                cursor: 'pointer',
                              }}
                            >
                              {generatingDemoVideo ? 'Generando muestra...' : '▶ Ver Video de Ejemplo con Diálogo'}
                            </button>
                          )}
                          <div
                            style={{
                              padding: '10px 12px',
                              borderRadius: '8px',
                              background: '#ffffff',
                              border: '1px solid #e2e8f0',
                              fontSize: '0.77rem',
                              lineHeight: 1.5,
                              color: '#334155',
                            }}
                          >
                            <strong style={{ color: '#0A3B31', display: 'block', marginBottom: '4px' }}>
                              Guion de presentación recomendado (Español / Inglés):
                            </strong>
                            <em>
                              “¡Hola! Soy Camila Rojas, guía certificada SERNATUR y WFR en Chile. Acompaño grupos privados y B2B en trekking cordillerano, rutas del vino y city tours, cuidando cada detalle logístico para que tus pasajeros vivan una experiencia segura e inolvidable.”
                            </em>
                            <span style={{ display: 'block', marginTop: '5px', color: '#64748b', fontSize: '0.72rem' }}>
                              Tip: Graba en vertical u horizontal con buena luz natural, mirando a la cámara y sonriendo.
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="social-idiomas-pitch-list" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                        {profileForm.idiomas.map((item, idx) => (
                          <div
                            key={idx}
                            className="social-idioma-card"
                            style={{
                              background: '#ffffff',
                              border: item.pitch_url ? '1.5px solid #a7f3d0' : '1.5px dashed #f59e0b',
                              borderRadius: '12px',
                              padding: '14px 16px',
                              boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
                            }}
                          >
                            <div
                              className="social-idioma-row"
                              style={{
                                display: 'grid',
                                gridTemplateColumns: '1.35fr 1fr auto',
                                gap: '10px',
                                alignItems: 'center',
                                marginBottom: '10px',
                              }}
                            >
                              <input
                                type="text"
                                placeholder="Idioma (Ej: Inglés, Portugués, Francés)"
                                value={item.idioma}
                                style={{
                                  width: '100%',
                                  minWidth: 0,
                                  padding: '8px 12px',
                                  borderRadius: '8px',
                                  border: '1px solid #cbd5e1',
                                  fontWeight: 600,
                                  color: '#0A3B31',
                                }}
                                onChange={(e) => {
                                  const next = [...profileForm.idiomas];
                                  next[idx].idioma = e.target.value;
                                  setProfileForm({ ...profileForm, idiomas: next });
                                }}
                              />
                              <select
                                className="social-select"
                                value={item.nivel}
                                style={{
                                  width: '100%',
                                  minWidth: 0,
                                  padding: '8px 12px',
                                  borderRadius: '8px',
                                  border: '1px solid #cbd5e1',
                                }}
                                onChange={(e) => {
                                  const next = [...profileForm.idiomas];
                                  next[idx].nivel = e.target.value;
                                  setProfileForm({ ...profileForm, idiomas: next });
                                }}
                              >
                                <option value="Nativo">Nativo</option>
                                <option value="Avanzado / C1-C2">Avanzado / C1-C2</option>
                                <option value="Intermedio / B1-B2">Intermedio / B1-B2</option>
                                <option value="Básico">Básico</option>
                              </select>
                              {profileForm.idiomas.length > 1 && (
                                <button
                                  type="button"
                                  className="social-btn-icon-danger"
                                  title="Eliminar este idioma"
                                  onClick={() =>
                                    setProfileForm({
                                      ...profileForm,
                                      idiomas: profileForm.idiomas.filter((_, i) => i !== idx),
                                    })
                                  }
                                >
                                  <Trash2 size={16} />
                                </button>
                              )}
                            </div>

                            {/* GUIÓN SUGERIDO SEGÚN IDIOMA Y NIVEL */}
                            <div
                              style={{
                                background: '#f8fafc',
                                border: '1px solid #e2e8f0',
                                borderRadius: '8px',
                                padding: '8px 12px',
                                marginBottom: '10px',
                                fontSize: '0.8rem',
                                color: '#334155',
                                lineHeight: 1.45,
                              }}
                            >
                              <strong style={{ color: '#0A3B31', display: 'block', marginBottom: '3px' }}>
                                💡 Pitch sugerido ({item.idioma || 'Idioma'} · {item.nivel}):
                              </strong>
                              <span style={{ fontStyle: 'italic' }}>
                                {getSuggestedPitchScript(item.idioma, item.nivel)}
                              </span>
                            </div>

                            {/* ESTADO Y CARGA DEL PITCH DE PRESENTACIÓN */}
                            <div
                              style={{
                                background: item.pitch_url ? '#f0fdf4' : '#fffbeb',
                                borderRadius: '8px',
                                padding: '10px 12px',
                                border: item.pitch_url ? '1px solid #bbf7d0' : '1px solid #fef3c7',
                              }}
                            >
                              {item.pitch_url ? (
                                <div>
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                      <CheckCircle size={16} color="#16a34a" />
                                      <span style={{ fontSize: '0.84rem', fontWeight: 600, color: '#166534' }}>
                                        Pitch verificado en {item.idioma || 'idioma'} ({item.pitch_tipo === 'video' ? 'Video' : 'Audio'})
                                      </span>
                                    </div>
                                    <button
                                      type="button"
                                      className="social-btn-icon-danger"
                                      style={{ padding: '3px 8px', fontSize: '0.78rem', height: 'auto', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                      onClick={() => handleRemovePitch(idx)}
                                    >
                                      <Trash2 size={13} /> Eliminar / Reemplazar
                                    </button>
                                  </div>

                                  <div style={{ marginTop: '8px' }}>
                                    {item.pitch_tipo === 'video' ? (
                                      <video
                                        controls
                                        src={item.pitch_url}
                                        style={{ width: '100%', maxHeight: '160px', borderRadius: '6px', background: '#000' }}
                                      />
                                    ) : (
                                      <audio
                                        controls
                                        src={item.pitch_url}
                                        style={{ width: '100%', height: '36px' }}
                                      />
                                    )}
                                  </div>
                                </div>
                              ) : (
                                <div>
                                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', marginBottom: '8px' }}>
                                    <AlertCircle size={16} color="#d97706" style={{ marginTop: '2px', flexShrink: 0 }} />
                                    <span style={{ fontSize: '0.82rem', color: '#92400e', lineHeight: 1.4 }}>
                                      <strong>Requisito obligatorio:</strong> Carga un pitch de 15–30s en <strong>{item.idioma || 'este idioma'}</strong> (saludo, presentación y tus fortalezas guiando).
                                    </span>
                                  </div>

                                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                                    <label
                                      className="btn btn-outline"
                                      style={{
                                        cursor: 'pointer',
                                        fontSize: '0.8rem',
                                        padding: '5px 12px',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        margin: 0,
                                        background: '#ffffff',
                                      }}
                                    >
                                      <Upload size={14} />
                                      {uploadingField === `pitch_${idx}` ? 'Subiendo pitch...' : 'Cargar Audio o Video'}
                                      <input
                                        type="file"
                                        accept="audio/*,video/*,.mp3,.wav,.m4a,.aac,.ogg,.mp4,.webm,.mov"
                                        style={{ display: 'none' }}
                                        disabled={uploadingField === `pitch_${idx}`}
                                        onChange={(e) => {
                                          const file = e.target.files?.[0];
                                          if (file) handleUploadLanguagePitch(idx, file);
                                        }}
                                      />
                                    </label>

                                    <button
                                      type="button"
                                      className="btn btn-outline"
                                      style={{
                                        fontSize: '0.8rem',
                                        padding: '5px 12px',
                                        color: '#0E5B4C',
                                        borderColor: '#0E5B4C',
                                        background: '#f0fdf4',
                                      }}
                                      title="Carga un archivo de audio de demostración para pruebas rápidas"
                                      onClick={() => handleUseDemoPitch(idx)}
                                    >
                                      <Sparkles size={13} /> Usar Audio Demo
                                    </button>

                                    <button
                                      type="button"
                                      className="btn btn-outline"
                                      style={{
                                        fontSize: '0.8rem',
                                        padding: '5px 12px',
                                        color: '#0A3B31',
                                        borderColor: '#0E5B4C',
                                        background: '#ecfdf5',
                                      }}
                                      disabled={generatingDemoVideo}
                                      title="Genera y carga un video de demostración para pruebas rápidas"
                                      onClick={() => handleUseDemoVideoPitch(idx)}
                                    >
                                      {generatingDemoVideo ? 'Generando...' : '🎬 Usar Video Demo'}
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>

                      <button
                        type="button"
                        className="btn btn-outline"
                        style={{ marginTop: '12px', fontSize: '0.84rem', padding: '6px 14px' }}
                        onClick={() =>
                          setProfileForm({
                            ...profileForm,
                            idiomas: [
                              ...profileForm.idiomas,
                              { idioma: '', nivel: 'Avanzado / C1-C2', pitch_url: '', pitch_tipo: 'audio', pitch_nombre: '' },
                            ],
                          })
                        }
                      >
                        <Plus size={14} /> Agregar otro idioma
                      </button>
                    </div>

                    {[
                      {
                        key: 'rutas',
                        label:
                          guideData.tipo === 'estudiante'
                            ? 'Experiencia en Terreno, Prácticas y Rutas Conocidas *'
                            : 'Rutas, Destinos Dominados y Experiencia en Terreno *',
                        hint: 'Agrega cada ruta, destino o práctica de a una para que se publique ordenada en tu ficha.',
                        placeholder: 'Ej: Circuito W Torres del Paine (5 temporadas)',
                        items: parseLinesList(
                          guideData.tipo === 'estudiante'
                            ? profileForm.experiencia_terreno || profileForm.rutas_experiencia
                            : profileForm.rutas_experiencia
                        ),
                        draft: rutaDraftInput,
                        setDraft: setRutaDraftInput,
                        onUpdateList: (nextList) => {
                          const joined = nextList.join('\n');
                          setProfileForm({
                            ...profileForm,
                            rutas_experiencia: joined,
                            experiencia_terreno: joined,
                          });
                        },
                      },
                      {
                        key: 'educacion',
                        label: 'Formación Académica, Cursos y Certificaciones',
                        hint: 'Agrega títulos, cursos o certificaciones vigentes (ej. WFR, SERNATUR) de forma individual.',
                        placeholder: 'Ej: Certificación Wilderness First Responder (WFR 80 hrs)',
                        items: parseLinesList(profileForm.educacion),
                        draft: educacionDraftInput,
                        setDraft: setEducacionDraftInput,
                        onUpdateList: (nextList) =>
                          setProfileForm({ ...profileForm, educacion: nextList.join('\n') }),
                      },
                    ].map((field) => (
                      <div key={field.key} className="disp-form-group">
                        <label>{field.label}</label>
                        <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '0 0 8px' }}>
                          {field.hint}
                        </p>

                        {field.items.length > 0 && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '10px' }}>
                            {field.items.map((entry, idxEntry) => (
                              <div
                                key={`${field.key}-${idxEntry}`}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: '10px',
                                  padding: '8px 12px',
                                  borderRadius: '10px',
                                  background: '#f8fafc',
                                  border: '1px solid #e2e8f0',
                                  fontSize: '0.86rem',
                                  color: '#0A3B31',
                                }}
                              >
                                <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <CheckCircle size={14} color="#0E5B4C" style={{ flexShrink: 0 }} />
                                  <span>{entry}</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    field.onUpdateList(field.items.filter((_, i) => i !== idxEntry))
                                  }
                                  title="Quitar elemento"
                                  style={{
                                    background: 'none',
                                    border: 'none',
                                    color: '#94a3b8',
                                    cursor: 'pointer',
                                    padding: '2px',
                                    display: 'inline-flex',
                                  }}
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}

                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <input
                            type="text"
                            placeholder={field.placeholder}
                            value={field.draft}
                            onChange={(e) => field.setDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                const clean = field.draft.trim();
                                if (!clean) return;
                                field.onUpdateList([...field.items, clean]);
                                field.setDraft('');
                              }
                            }}
                            style={{
                              flex: 1,
                              padding: '9px 12px',
                              borderRadius: '10px',
                              border: '1px solid #cbd5e1',
                              fontSize: '0.86rem',
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const clean = field.draft.trim();
                              if (!clean) return;
                              field.onUpdateList([...field.items, clean]);
                              field.setDraft('');
                            }}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              padding: '9px 14px',
                              borderRadius: '10px',
                              border: 'none',
                              background: '#0E5B4C',
                              color: '#ffffff',
                              fontWeight: 700,
                              fontSize: '0.84rem',
                              cursor: 'pointer',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            <Plus size={15} /> Agregar
                          </button>
                        </div>
                      </div>
                    ))}

                    {/* EQUIPAMIENTO Y MODALIDADES */}
                    <div className="social-grid-2">
                      {[
                        {
                          key: 'equipamiento',
                          title: 'Equipamiento Técnico Propio',
                          presets: EQUIPAMIENTO_OPCIONES,
                          selectedList: profileForm.equipamiento || [],
                          draft: equipamientoDraftInput,
                          setDraft: setEquipamientoDraftInput,
                          placeholder: 'Otro equipamiento (Ej: Crampones, Carpa 4 estaciones)',
                        },
                        {
                          key: 'modalidades',
                          title: 'Modalidades Operativas Disponibles',
                          presets: MODALIDADES_OPCIONES,
                          selectedList: profileForm.modalidades || [],
                          draft: modalidadDraftInput,
                          setDraft: setModalidadDraftInput,
                          placeholder: 'Otra modalidad (Ej: Tour Fotográfico, Birdwatching)',
                        },
                      ].map((group) => {
                        const allOptions = Array.from(
                          new Set([...group.presets, ...group.selectedList])
                        );
                        const addCustomOption = () => {
                          const clean = group.draft.trim();
                          if (!clean) return;
                          setProfileForm((prev) => ({
                            ...prev,
                            [group.key]: Array.from(
                              new Set([...(prev[group.key] || []), clean])
                            ),
                          }));
                          group.setDraft('');
                        };

                        return (
                          <div key={group.key}>
                            <label className="social-check-group-title">{group.title}</label>
                            <div className="social-check-pills">
                              {allOptions.map((opt) => {
                                const active = group.selectedList.includes(opt);
                                return (
                                  <button
                                    key={opt}
                                    type="button"
                                    className={`social-check-pill ${active ? 'active' : ''}`}
                                    onClick={() =>
                                      setProfileForm((prev) => ({
                                        ...prev,
                                        [group.key]: active
                                          ? (prev[group.key] || []).filter((x) => x !== opt)
                                          : [...(prev[group.key] || []), opt],
                                      }))
                                    }
                                  >
                                    {active ? '✓ ' : '+ '} {opt}
                                  </button>
                                );
                              })}
                            </div>

                            <div
                              style={{
                                display: 'flex',
                                gap: '6px',
                                alignItems: 'center',
                                marginTop: '10px',
                              }}
                            >
                              <input
                                type="text"
                                placeholder={group.placeholder}
                                value={group.draft}
                                onChange={(e) => group.setDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    addCustomOption();
                                  }
                                }}
                                style={{
                                  flex: 1,
                                  minWidth: 0,
                                  padding: '7px 11px',
                                  borderRadius: '9px',
                                  border: '1px solid #cbd5e1',
                                  fontSize: '0.82rem',
                                }}
                              />
                              <button
                                type="button"
                                onClick={addCustomOption}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '5px',
                                  padding: '7px 12px',
                                  borderRadius: '9px',
                                  border: 'none',
                                  background: '#0E5B4C',
                                  color: '#ffffff',
                                  fontWeight: 700,
                                  fontSize: '0.8rem',
                                  cursor: 'pointer',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                <Plus size={14} /> Agregar
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* SECCIÓN F: DATOS BANCARIOS PARA LIQUIDACIONES Y PAGOS */}
                  <div className="social-form-section">
                    <h3>6. Datos Bancarios para Transferencias y Pagos</h3>
                    <p className="social-section-desc">
                      Información estrictamente privada para Administración y emisión de transferencias de tus servicios. Nunca se muestra en tu Perfil Público.
                    </p>

                    <div className="social-grid-3">
                      <div className="disp-form-group">
                        <label>Banco *</label>
                        <select
                          className="social-select"
                          value={profileForm.banco}
                          onChange={(e) => setProfileForm({ ...profileForm, banco: e.target.value })}
                        >
                          <option value="">Selecciona tu banco...</option>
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

                      <div className="disp-form-group">
                        <label>Tipo de Cuenta *</label>
                        <select
                          className="social-select"
                          value={profileForm.tipo_cuenta}
                          onChange={(e) => setProfileForm({ ...profileForm, tipo_cuenta: e.target.value })}
                        >
                          <option value="Cuenta Corriente">Cuenta Corriente</option>
                          <option value="Cuenta Vista / CuentaRUT">Cuenta Vista / CuentaRUT</option>
                          <option value="Cuenta de Ahorro">Cuenta de Ahorro</option>
                        </select>
                      </div>

                      <div className="disp-form-group">
                        <label>Número de Cuenta *</label>
                        <input
                          type="text"
                          placeholder="Ej: 00-123-45678-9"
                          value={profileForm.numero_cuenta}
                          onChange={(e) => setProfileForm({ ...profileForm, numero_cuenta: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="social-grid-3" style={{ marginTop: '12px' }}>
                      <div className="disp-form-group">
                        <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                          <span>RUT del Titular *</span>
                          {profileForm.rut && profileForm.titular_rut !== profileForm.rut && (
                            <button
                              type="button"
                              onClick={() => setProfileForm({ ...profileForm, titular_rut: profileForm.rut })}
                              style={{
                                border: 'none',
                                background: 'transparent',
                                color: '#0E5B4C',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                textDecoration: 'underline',
                                padding: 0,
                              }}
                            >
                              Usar mi RUT
                            </button>
                          )}
                        </label>
                        <input
                          type="text"
                          placeholder="Ej: 12.345.678-9"
                          value={profileForm.titular_rut}
                          onChange={(e) => setProfileForm({ ...profileForm, titular_rut: e.target.value })}
                        />
                      </div>

                      <div className="disp-form-group">
                        <label>Nombre Completo del Titular *</label>
                        <input
                          type="text"
                          placeholder="Nombre tal como aparece en el banco"
                          value={profileForm.titular_nombre}
                          onChange={(e) => setProfileForm({ ...profileForm, titular_nombre: e.target.value })}
                        />
                      </div>

                      <div className="disp-form-group">
                        <label>Correo para Comprobante de Pago</label>
                        <input
                          type="email"
                          placeholder="correo@ejemplo.cl"
                          value={profileForm.email_pagos}
                          onChange={(e) => setProfileForm({ ...profileForm, email_pagos: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>

                  {/* BARRA INFERIOR DE GUARDADO Y PREVISUALIZACIÓN */}
                  <div className="social-bottom-save-bar">
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => setActiveTab('preview')}
                    >
                      <Eye size={17} /> Previsualizar Cómo Se Ve Mi Perfil
                    </button>

                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                      {guideData.estado !== 'aprobado' && (
                        <button
                          type="button"
                          className="btn btn-outline"
                          disabled={loading}
                          onClick={() => handleSaveProfile(false)}
                        >
                          <Save size={17} /> Guardar Avance (Borrador)
                        </button>
                      )}

                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={loading || (guideData.estado !== 'aprobado' && !completeness.isReadyForSubmission)}
                        onClick={() => handleSaveProfile(true)}
                      >
                        <Send size={17} />
                        {guideData.estado === 'aprobado'
                          ? 'Enviar Modificación a Aprobación (Sin Bajar mi Perfil Actual)'
                          : 'Guardar y Enviar Perfil a Aprobación'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* ==================== PESTAÑA 2: VISTA PREVIA EN VIVO ==================== */}
              {activeTab === 'preview' && (
                <div className="social-tab-pane">
                  {guideData.estado === 'aprobado' && pendingStagedEdits && (
                    <div className="social-preview-switcher">
                      <span>Estás previsualizando:</span>
                      <button
                        type="button"
                        className={`social-preview-switch-btn ${previewMode === 'working' ? 'active' : ''}`}
                        onClick={() => setPreviewMode('working')}
                      >
                        ✨ Versión con mis nuevos cambios (En revisión)
                      </button>
                      <button
                        type="button"
                        className={`social-preview-switch-btn ${previewMode === 'live' ? 'active' : ''}`}
                        onClick={() => setPreviewMode('live')}
                      >
                        🌐 Versión publicada actualmente en Nuestros Guías
                      </button>
                    </div>
                  )}

                  <Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center' }}>Cargando sección del portal...</div>}>
                    <PerfilGuiaPublico
                      previewRecord={previewMode === 'live' ? guideData : currentWorkingRecord}
                      previewRole={guideData.tipo}
                      isPreview={true}
                    />
                  </Suspense>
                </div>
              )}

              {/* ==================== PESTAÑA 3: MIS SERVICIOS (TIENDA) ==================== */}
              {activeTab === 'servicios' && (
                <Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center' }}>Cargando sección del portal...</div>}>
                  <GuiaServiciosTiendaSection
                    guideData={guideData}
                    myServices={myServices}
                    setMyServices={setMyServices}
                    uploadFileToStorage={uploadFileToStorage}
                    addToast={addToast}
                    REGIONES_CHILE={REGIONES_CHILE}
                    CATEGORIAS_SERVICIO={CATEGORIAS_SERVICIO}
                    IDIOMAS_COMUNES={IDIOMAS_COMUNES}
                  />
                </Suspense>
              )}

              {/* ==================== PESTAÑA 4: MI CALENDARIO ==================== */}
              {activeTab === 'calendario' && (
                <div className="social-tab-pane">
                  <div className="social-calendar-quick-actions">
                    <span>Selección rápida del mes en pantalla:</span>
                    <button type="button" className="social-quick-btn" onClick={() => markMonthDates('all')}>
                      📅 Marcar Todo el Mes Disponible
                    </button>
                    <button type="button" className="social-quick-btn" onClick={() => markMonthDates('weekends')}>
                      ⛰️ Marcar Fines de Semana
                    </button>
                    <button type="button" className="social-quick-btn clear" onClick={() => markMonthDates('clear')}>
                      Limpiar Mes
                    </button>
                  </div>

                  <div className="disp-legend">
                    <span className="legend-item"><span className="legend-dot new"></span> Nuevo</span>
                    <span className="legend-item"><span className="legend-dot saved"></span> Ya guardado</span>
                    <span className="legend-item"><span className="legend-dot removed"></span> Será eliminado</span>
                    <span className="legend-item"><span className="legend-dot blocked-legend"></span> Reservado por Empresa</span>
                  </div>

                  {renderCalendar()}

                  <div className="disp-actions">
                    <span style={{ color: '#475569', fontSize: '0.9rem', fontWeight: 600 }}>
                      Total seleccionados: <strong>{selectedDates.length} día(s)</strong>
                    </span>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={handleSaveAvailability}
                      disabled={loading || !hasChanges()}
                      style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                    >
                      <Save size={18} />
                      {loading
                        ? 'Guardando...'
                        : hasChanges()
                        ? `Guardar Disponibilidad (${selectedDates.length} días)`
                        : 'Disponibilidad al día'}
                    </button>
                  </div>
                </div>
              )}

              {/* ==================== PESTAÑA: SOLICITUD DE APOYO OPERATIVO ==================== */}
              {activeTab === 'apoyo' && (
                <Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center' }}>Cargando sección del portal...</div>}>
                  <GuiaApoyoSection
                    guideData={guideData}
                    profileForm={profileForm}
                    myServices={myServices}
                    supportRequests={supportRequests}
                    loadingSupportRequests={loadingSupportRequests}
                    refreshGuideSupportRequests={refreshGuideSupportRequests}
                    setActiveTab={setActiveTab}
                    setActiveChatChannel={setActiveChatChannel}
                    setMobileChatOpen={setMobileChatOpen}
                    addToast={addToast}
                    REGIONES_CHILE={REGIONES_CHILE}
                  />
                </Suspense>
              )}

              {/* ==================== PESTAÑA 4.5: OPERACIONES, TURNOS SOS Y BOLETAS SII ==================== */}
              {activeTab === 'operaciones' && (
                <Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center' }}>Cargando sección del portal...</div>}>
                  <GuiaOperacionesSection
                    guideData={guideData}
                    solicitudesMarketplace={solicitudesMarketplace}
                    assignedOrders={assignedOrders}
                    refreshGuideOperations={refreshGuideOperations}
                    ensureDocsNotExpired={ensureDocsNotExpired}
                    addToast={addToast}
                  />
                </Suspense>
              )}

              {/* ==================== PESTAÑA DEDICADA: SOLICITUDES DE GUÍA & S.O.S ==================== */}
              {(activeTab === 'bolsa-b2b' || activeTab === 'bolsa-sos') && (
                <Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center' }}>Cargando sección del portal...</div>}>
                  <GuiaBolsaTurnosSection
                    activeTab={activeTab}
                    setActiveTab={setActiveTab}
                    guideData={guideData}
                    openShiftsBoard={openShiftsBoard}
                    refreshGuideOperations={refreshGuideOperations}
                    ensureDocsNotExpired={ensureDocsNotExpired}
                    addToast={addToast}
                    REGIONES_CHILE={REGIONES_CHILE}
                  />
                </Suspense>
              )}

              {/* ==================== PESTAÑA 5: MENSAJES Y CHAT (SaaS 3-COLUMNAS) ==================== */}
              {activeTab === 'mensajes' && (
                <Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center' }}>Cargando sección del portal...</div>}>
                  <GuiaMensajesSection
                    guideData={guideData}
                    isStudent={isStudent}
                    guideChats={guideChats}
                    chatUnread={chatUnread}
                    assignedOrders={assignedOrders}
                    activeChatChannel={activeChatChannel}
                    setActiveChatChannel={setActiveChatChannel}
                    mobileChatOpen={mobileChatOpen}
                    setMobileChatOpen={setMobileChatOpen}
                    refreshGuideChats={refreshGuideChats}
                  />
                </Suspense>
              )}

              {/* ==================== PESTAÑA DEDICADA: CONTRATO DE MUTUO ACUERDO ==================== */}
              {activeTab === 'contrato-mutuo-acuerdo' && (
                <Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center' }}>Cargando sección del portal...</div>}>
                  <GuiaContratoSection
                    guideData={guideData}
                    setGuideData={setGuideData}
                    isStudent={isStudent}
                    migrationStatus={migrationStatus}
                    setMigrationModalOpen={setMigrationModalOpen}
                    addToast={addToast}
                  />
                </Suspense>
              )}

              {migrationModalOpen && (
                <Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center' }}>Cargando sección del portal...</div>}>
                  <LegacyGuideMigrationModal
                    isOpen={migrationModalOpen}
                    profile={guideData?.raw || guideData}
                    onClose={() => setMigrationModalOpen(false)}
                    onMigrationComplete={(updated) => {
                      const mergedRaw = { ...(guideData?.raw || {}), ...updated };
                      setGuideData((prev) => ({
                        ...prev,
                        ...updated,
                        raw: mergedRaw,
                      }));
                      setProfileForm((prev) => ({
                        ...prev,
                        rut: updated?.rut || prev.rut,
                        datos_bancarios: updated?.datos_bancarios || prev.datos_bancarios,
                        idiomas: Array.isArray(updated?.idiomas) ? updated.idiomas : prev.idiomas,
                      }));
                      setMigrationStatus(checkGuideMigrationStatus(mergedRaw));
                      setMigrationModalOpen(false);
                      addToast('✅ Ficha profesional completada y validada para el Marketplace.', 'success');
                    }}
                  />
                </Suspense>
              )}
            </div>
        </PanelShell>
      )}
    </div>
  );
};

export default Disponibilidad;
