import React, { useMemo, useState } from 'react';
import emailService from '../services/emailService';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Filter,
  Image as ImageIcon,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquarePlus,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Star,
  Trash2,
  Upload,
  User,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { ensureSupportChat, sendAdminChatMessage } from '../services/chatService';
import { supabase } from '../services/supabase';
import {
  RELATO_CATEGORIES,
  RELATO_REGIONS,
  RELATO_SAMPLE_COVERS,
  RELATO_SUGGESTED_STRUCTURE,
  approveAllPendingComments,
  createAdminEditorialComment,
  deleteAdminEditorialComment,
  deleteRelatoAdmin,
  findDuplicateRelatos,
  mergeRelatosWithLocal,
  saveRelatoAdmin,
  saveRelatoEditorialMeta,
  updateAdminEditorialComment,
  updateRelatoStatusAdmin,
} from '../services/relatosEditorialService';

const STATUS_LABELS = {
  aprobado: 'Publicado',
  pendiente: 'Pendiente',
  correccion: 'En Corrección',
  pausado: 'Pausado',
  rechazado: 'Rechazado',
};

const AUTHOR_PRESETS = [
  { value: 'editorial', label: 'Equipo Editorial de Guía a la Carta', defaultName: 'Equipo Editorial de Guía a la Carta' },
  { value: 'biblioteca', label: 'Biblioteca del Turismo', defaultName: 'Biblioteca del Turismo' },
  { value: 'red_guia', label: 'Guía / Estudiante de la Red', defaultName: '' },
  { value: 'custom', label: 'Autor Personalizado / Coautores', defaultName: '' },
];

const EDITORIAL_COMMENT_PRESETS = [
  'Equipo Editorial de Guía a la Carta',
  'Moderación Comunidad · GAC',
  'Biblioteca del Turismo',
];

function formatDateInputValue(isoOrDate) {
  if (!isoOrDate) return new Date().toISOString().slice(0, 10);
  const str = String(isoOrDate).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return new Date().toISOString().slice(0, 10);
  return parsed.toISOString().slice(0, 10);
}

function formatDisplayDate(isoOrDate) {
  if (!isoOrDate) return 'Sin fecha';
  const parsed = new Date(isoOrDate);
  if (Number.isNaN(parsed.getTime())) return 'Sin fecha';
  return parsed.toLocaleDateString('es-CL', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function buildGuideRoster(postulacionesGuias = [], postulacionesEstudiantes = []) {
  const formatEntry = (rec, isStudent) => {
    if (!rec || !rec.id) return null;
    const prefix = isStudent ? 'EST' : 'PRO';
    const fullName =
      `${rec.nombres || rec.nombre_visual || ''} ${rec.apellidos || rec.apellido_visual || ''}`.trim() ||
      rec.email ||
      `Guía ${prefix}`;
    const codigo = rec.codigo
      ? String(rec.codigo).trim().toUpperCase()
      : `${prefix}:${String(rec.id).substring(0, 5).toUpperCase()}`;
    return {
      id: String(rec.id),
      isStudent,
      actorTipo: isStudent ? 'estudiante' : 'guia',
      fullName,
      codigo,
      email: String(rec.email || '').trim(),
      estado: rec.estado || '',
      label: `${fullName} · ${codigo}${rec.email ? ` · ${rec.email}` : ''}`,
    };
  };

  const pros = (Array.isArray(postulacionesGuias) ? postulacionesGuias : [])
    .map((g) => formatEntry(g, false))
    .filter(Boolean);
  const ests = (Array.isArray(postulacionesEstudiantes) ? postulacionesEstudiantes : [])
    .map((e) => formatEntry(e, true))
    .filter(Boolean);

  return { pros, ests, all: [...pros, ...ests] };
}

function createEmptyDraft() {
  return {
    id: 'new',
    titulo: '',
    autor: 'Equipo Editorial de Guía a la Carta',
    authorSource: 'editorial',
    autor_tipo: 'editorial',
    autor_codigo: '',
    guia_id: '',
    categoria: RELATO_CATEGORIES[0],
    ubicacion: 'Territorio Nacional (Chile)',
    fecha: formatDateInputValue(new Date().toISOString()),
    estado: 'aprobado',
    destacado: false,
    etiquetasText: '',
    hook: '',
    contenido: '',
    datos_clave: '',
    como_se_cuenta: '',
    observacion_admin: '',
    imagen_url: '',
    galeria_urls: [],
  };
}

function createDraftFromRelato(rel) {
  const autorTipoRaw = String(rel.autor_tipo || '').toLowerCase();
  let authorSource = 'custom';
  if (rel.guia_id || autorTipoRaw === 'guia' || autorTipoRaw === 'estudiante') {
    authorSource = 'red_guia';
  } else if (
    autorTipoRaw === 'editorial' ||
    String(rel.autor || '').toLowerCase().includes('equipo editorial')
  ) {
    authorSource = 'editorial';
  } else if (
    autorTipoRaw === 'biblioteca' ||
    String(rel.autor || '').toLowerCase().includes('biblioteca del turismo')
  ) {
    authorSource = 'biblioteca';
  }

  return {
    id: rel.id,
    titulo: rel.titulo || '',
    autor: rel.autor || '',
    authorSource,
    autor_tipo: rel.autor_tipo || authorSource,
    autor_codigo: rel.autor_codigo || '',
    guia_id: rel.guia_id ? String(rel.guia_id) : '',
    categoria: rel.categoria || RELATO_CATEGORIES[0],
    ubicacion: rel.ubicacion || 'Chile · Bitácora Territorial',
    fecha: formatDateInputValue(rel.fecha),
    estado: rel.estado || 'pendiente',
    destacado: Boolean(rel.destacado),
    etiquetasText: Array.isArray(rel.etiquetas) ? rel.etiquetas.join(', ') : '',
    hook: rel.hook || '',
    contenido: rel.contenido || '',
    datos_clave: rel.datos_clave || '',
    como_se_cuenta: rel.como_se_cuenta || '',
    observacion_admin: rel.observacion_admin || '',
    imagen_url: rel.imagen_url || '',
    galeria_urls: Array.isArray(rel.galeria_urls) ? [...rel.galeria_urls] : [],
  };
}

export function AdminRelatosSection({
  relatos = [],
  comentarios = [],
  subTab = 'relatos',
  setSubTab,
  postulacionesGuias = [],
  postulacionesEstudiantes = [],
  fetchData,
  uploadFile,
  addToast,
  openFinanzasSupportChat,
  updateStatus,
  handleDelete,
}) {
  // Referencia de compatibilidad con handlers heredados del panel padre
  void updateStatus;
  void handleDelete;

  const [metaVersion, setMetaVersion] = useState(0);
  const [busyAction, setBusyAction] = useState(false);

  // Filtros en pestaña Relatos
  const [relatoSearch, setRelatoSearch] = useState('');
  const [relatoStatusFilter, setRelatoStatusFilter] = useState('todos');
  const [relatoCategoryFilter, setRelatoCategoryFilter] = useState('todas');

  // Filtros en pestaña Comentarios
  const [commentSearch, setCommentSearch] = useState('');
  const [commentStatusFilter, setCommentStatusFilter] = useState('todos');
  const [commentRelatoFilter, setCommentRelatoFilter] = useState('todos');

  // Modales y edición
  const [editorDraft, setEditorDraft] = useState(null);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [manualGalleryUrl, setManualGalleryUrl] = useState('');
  const [previewRelato, setPreviewRelato] = useState(null);
  const [correctionModal, setCorrectionModal] = useState(null);
  const [officialCommentModal, setOfficialCommentModal] = useState(null);
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editingCommentText, setEditingCommentText] = useState('');
  const [confirmModal, setConfirmModal] = useState(null);

  const notify = (msg, type = 'info') => {
    if (typeof addToast === 'function') {
      addToast(msg, type);
    } else {
      console.log(`[AdminRelatos:${type}]`, msg);
    }
  };

  const refreshAll = async () => {
    setMetaVersion((v) => v + 1);
    if (typeof fetchData === 'function') {
      await fetchData();
    }
  };

  const uploadAsset = async (file, bucket, path) => {
    if (!file) return null;
    if (typeof uploadFile === 'function') {
      return await uploadFile(file, bucket, path);
    }
    const fileExt = file.name.split('.').pop();
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${fileExt}`;
    const filePath = `${path}/${fileName}`;
    const { error: uploadError } = await supabase.storage.from(bucket).upload(filePath, file);
    if (uploadError) throw uploadError;
    const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);
    return data.publicUrl;
  };

  const guideRoster = useMemo(
    () => buildGuideRoster(postulacionesGuias, postulacionesEstudiantes),
    [postulacionesGuias, postulacionesEstudiantes]
  );

  const enrichedRelatos = useMemo(() => {
    // metaVersion fuerza recálculo al actualizar localStorage (destacados, observaciones, fallback local)
    void metaVersion;
    return mergeRelatosWithLocal(relatos);
  }, [relatos, metaVersion]);

  const commentsByRelatoId = useMemo(() => {
    const map = new Map();
    for (const com of Array.isArray(comentarios) ? comentarios : []) {
      const key = String(com.relato_id || '');
      if (!key) continue;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(com);
    }
    return map;
  }, [comentarios]);

  const duplicateInfo = useMemo(
    () => findDuplicateRelatos(enrichedRelatos),
    [enrichedRelatos]
  );

  const duplicateIdSet = useMemo(() => {
    const ids = new Set();
    for (const g of duplicateInfo.groups) {
      for (const item of g.items) {
        ids.add(String(item.id));
      }
    }
    return ids;
  }, [duplicateInfo]);

  // Métricas KPI
  const kpis = useMemo(() => {
    const aprobados = enrichedRelatos.filter((r) => r.estado === 'aprobado');
    const destacados = aprobados.filter((r) => r.destacado);
    const pendientes = enrichedRelatos.filter((r) => r.estado === 'pendiente');
    const correccion = enrichedRelatos.filter((r) => r.estado === 'correccion');
    const pausados = enrichedRelatos.filter((r) => r.estado === 'pausado');
    const rechazados = enrichedRelatos.filter((r) => r.estado === 'rechazado');

    const totalComments = Array.isArray(comentarios) ? comentarios.length : 0;
    const pendingComments = (Array.isArray(comentarios) ? comentarios : []).filter(
      (c) => c.estado === 'pendiente'
    );

    const uniqueAuthors = new Set(
      enrichedRelatos
        .map((r) => String(r.autor || '').trim().toLowerCase())
        .filter(Boolean)
    );

    return {
      aprobadosCount: aprobados.length,
      destacadosCount: destacados.length,
      pendientesCount: pendientes.length,
      correccionCount: correccion.length,
      porModerarCount: pendientes.length + correccion.length,
      pausadosCount: pausados.length,
      rechazadosCount: rechazados.length,
      pausadosRechazadosCount: pausados.length + rechazados.length,
      totalComments,
      pendingCommentsCount: pendingComments.length,
      pendingCommentIds: pendingComments.map((c) => c.id),
      uniqueAuthorsCount: uniqueAuthors.size,
    };
  }, [enrichedRelatos, comentarios]);

  // Relatos filtrados
  const filteredRelatos = useMemo(() => {
    const q = relatoSearch.trim().toLowerCase();
    return enrichedRelatos.filter((rel) => {
      if (relatoStatusFilter === 'destacados') {
        if (!rel.destacado) return false;
      } else if (relatoStatusFilter === 'por_moderar') {
        if (rel.estado !== 'pendiente' && rel.estado !== 'correccion') return false;
      } else if (relatoStatusFilter === 'pausado_rechazado') {
        if (rel.estado !== 'pausado' && rel.estado !== 'rechazado') return false;
      } else if (relatoStatusFilter === 'duplicados') {
        if (!duplicateIdSet.has(String(rel.id))) return false;
      } else if (relatoStatusFilter !== 'todos') {
        if (rel.estado !== relatoStatusFilter) return false;
      }

      if (relatoCategoryFilter !== 'todas' && rel.categoria !== relatoCategoryFilter) {
        return false;
      }

      if (q) {
        const hay = [
          rel.titulo,
          rel.autor,
          rel.ubicacion,
          rel.hook,
          rel.contenido,
          rel.categoria,
          rel.autor_codigo,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [enrichedRelatos, relatoSearch, relatoStatusFilter, relatoCategoryFilter, duplicateIdSet]);

  // Comentarios filtrados
  const filteredComments = useMemo(() => {
    const q = commentSearch.trim().toLowerCase();
    return (Array.isArray(comentarios) ? comentarios : []).filter((com) => {
      if (commentStatusFilter !== 'todos' && com.estado !== commentStatusFilter) {
        return false;
      }
      if (commentRelatoFilter !== 'todos' && String(com.relato_id) !== String(commentRelatoFilter)) {
        return false;
      }
      if (q) {
        const relatoTitle =
          com.relatos?.titulo ||
          enrichedRelatos.find((r) => String(r.id) === String(com.relato_id))?.titulo ||
          '';
        const hay = `${com.usuario_nombre || ''} ${com.texto || ''} ${relatoTitle}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [comentarios, commentSearch, commentStatusFilter, commentRelatoFilter, enrichedRelatos]);

  const activeRelatoFilterObj = useMemo(() => {
    if (commentRelatoFilter === 'todos') return null;
    return (
      enrichedRelatos.find((r) => String(r.id) === String(commentRelatoFilter)) || {
        id: commentRelatoFilter,
        titulo: `Relato #${commentRelatoFilter}`,
      }
    );
  }, [commentRelatoFilter, enrichedRelatos]);

  // ============================================================================
  // ACCIONES DE RELATOS
  // ============================================================================

  const handleOpenCreateModal = () => {
    setManualGalleryUrl('');
    setEditorDraft(createEmptyDraft());
  };

  const handleOpenEditModal = (rel) => {
    setManualGalleryUrl('');
    setEditorDraft(createDraftFromRelato(rel));
  };

  const handleAuthorSourceChange = (nextSource) => {
    setEditorDraft((prev) => {
      if (!prev) return prev;
      const preset = AUTHOR_PRESETS.find((p) => p.value === nextSource);
      if (nextSource === 'editorial' || nextSource === 'biblioteca') {
        return {
          ...prev,
          authorSource: nextSource,
          autor_tipo: nextSource,
          guia_id: '',
          autor_codigo: '',
          autor: preset?.defaultName || prev.autor,
        };
      }
      if (nextSource === 'red_guia') {
        return {
          ...prev,
          authorSource: 'red_guia',
          autor_tipo: 'guia',
        };
      }
      return {
        ...prev,
        authorSource: 'custom',
        autor_tipo: 'custom',
        guia_id: '',
        autor_codigo: '',
      };
    });
  };

  const handleGuideSelection = (guideId) => {
    const selected = guideRoster.all.find((g) => String(g.id) === String(guideId));
    setEditorDraft((prev) => {
      if (!prev) return prev;
      if (!selected) {
        return { ...prev, guia_id: '', autor_codigo: '' };
      }
      return {
        ...prev,
        guia_id: selected.id,
        autor: selected.fullName,
        autor_tipo: selected.actorTipo,
        autor_codigo: selected.codigo,
      };
    });
  };

  const handleCoverUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    try {
      const publicUrl = await uploadAsset(file, 'documentos', 'relatos');
      if (publicUrl) {
        setEditorDraft((prev) => (prev ? { ...prev, imagen_url: publicUrl } : prev));
        notify('Imagen de portada subida correctamente.', 'success');
      }
    } catch (err) {
      console.error('Error subiendo portada:', err);
      notify(`No se pudo subir la portada: ${err?.message || 'error de almacenamiento'}`, 'error');
    } finally {
      setUploadingCover(false);
      e.target.value = '';
    }
  };

  const handleGalleryUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadingGallery(true);
    try {
      const uploadedUrls = [];
      for (const file of files) {
        const url = await uploadAsset(file, 'documentos', 'relatos_galeria');
        if (url) uploadedUrls.push(url);
      }
      if (uploadedUrls.length > 0) {
        setEditorDraft((prev) =>
          prev
            ? {
                ...prev,
                galeria_urls: [...(prev.galeria_urls || []), ...uploadedUrls],
              }
            : prev
        );
        notify(`${uploadedUrls.length} imagen(es) agregadas a la galería.`, 'success');
      }
    } catch (err) {
      console.error('Error subiendo galería:', err);
      notify(`Error subiendo galería: ${err?.message || 'intenta nuevamente'}`, 'error');
    } finally {
      setUploadingGallery(false);
      e.target.value = '';
    }
  };

  const handleAddManualGalleryUrl = () => {
    const url = manualGalleryUrl.trim();
    if (!url) return;
    setEditorDraft((prev) =>
      prev
        ? {
            ...prev,
            galeria_urls: [...(prev.galeria_urls || []), url],
          }
        : prev
    );
    setManualGalleryUrl('');
  };

  const handleInsertStructure = () => {
    setEditorDraft((prev) => {
      if (!prev) return prev;
      const current = String(prev.contenido || '').trim();
      const nextContent = current
        ? `${current}\n\n${RELATO_SUGGESTED_STRUCTURE}`
        : RELATO_SUGGESTED_STRUCTURE;
      return { ...prev, contenido: nextContent };
    });
    notify('Estructura editorial sugerida insertada.', 'info');
  };

  const handleSaveEditorDraft = async (e) => {
    e.preventDefault();
    if (!editorDraft) return;
    if (!editorDraft.titulo.trim() || !editorDraft.autor.trim()) {
      notify('Completa al menos el título y el autor del relato.', 'warning');
      return;
    }

    setBusyAction(true);
    try {
      const payload = {
        ...editorDraft,
        etiquetas: editorDraft.etiquetasText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      };
      const result = await saveRelatoAdmin(payload, editorDraft.id);
      if (result.source === 'local') {
        notify(
          result.warning
            ? `Relato guardado en respaldo local (${result.warning}).`
            : 'Relato guardado en respaldo local correctamente.',
          'warning'
        );
      } else {
        notify(
          editorDraft.id === 'new'
            ? 'Relato creado y guardado en Guía a la Carta.'
            : 'Cambios del relato guardados correctamente.',
          'success'
        );
      }
      setEditorDraft(null);
      await refreshAll();
    } catch (err) {
      console.error('Error guardando relato:', err);
      notify(`No se pudo guardar el relato: ${err?.message || 'error inesperado'}`, 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleQuickStatusChange = async (rel, nextStatus) => {
    if (!rel || rel.estado === nextStatus) return;
    setBusyAction(true);
    try {
      const res = await updateRelatoStatusAdmin(rel, nextStatus);
      const label = STATUS_LABELS[nextStatus] || nextStatus;
      if (res.source === 'local') {
        notify(`Estado actualizado a "${label}" en respaldo local.`, 'info');
      } else {
        notify(`Estado del relato actualizado a "${label}".`, 'success');
      }
      await refreshAll();
    } catch (err) {
      console.error('Error cambiando estado del relato:', err);
      notify('No se pudo actualizar el estado del relato.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleToggleDestacado = (rel) => {
    const nextVal = !rel.destacado;
    saveRelatoEditorialMeta(rel.id, { destacado: nextVal });
    setMetaVersion((v) => v + 1);
    notify(
      nextVal
        ? `"${rel.titulo}" marcado como Relato Destacado.`
        : `"${rel.titulo}" quitado de Destacados.`,
      'success'
    );
  };

  const handleRequestDeleteRelato = (rel) => {
    setConfirmModal({
      title: 'Eliminar Relato',
      message: `¿Confirmas eliminar permanentemente "${rel.titulo}"? También se eliminarán sus comentarios asociados.`,
      confirmLabel: 'Sí, Eliminar Relato',
      danger: true,
      onConfirm: async () => {
        setBusyAction(true);
        try {
          await deleteRelatoAdmin(rel.id);
          notify(`Relato "${rel.titulo}" eliminado correctamente.`, 'success');
          setConfirmModal(null);
          await refreshAll();
        } catch (err) {
          console.error('Error eliminando relato:', err);
          notify('No se pudo eliminar el relato.', 'error');
        } finally {
          setBusyAction(false);
        }
      },
    });
  };

  const handleRequestCleanPendingDuplicates = () => {
    const ids = duplicateInfo.duplicatePendingIds || [];
    if (ids.length === 0) return;
    setConfirmModal({
      title: 'Limpiar Duplicados Pendientes',
      message: `Se eliminarán ${ids.length} relato(s) duplicado(s) en estado "Pendiente", conservando la versión aprobada/principal de cada título.`,
      confirmLabel: `Eliminar ${ids.length} Duplicado(s)`,
      danger: true,
      onConfirm: async () => {
        setBusyAction(true);
        try {
          for (const id of ids) {
            await deleteRelatoAdmin(id);
          }
          notify(`${ids.length} relato(s) duplicado(s) pendiente(s) eliminados.`, 'success');
          setConfirmModal(null);
          if (relatoStatusFilter === 'duplicados') {
            setRelatoStatusFilter('todos');
          }
          await refreshAll();
        } catch (err) {
          console.error('Error limpiando duplicados:', err);
          notify('Ocurrió un error al limpiar duplicados.', 'error');
        } finally {
          setBusyAction(false);
        }
      },
    });
  };

  // ============================================================================
  // MODAL DE CORRECCIÓN / AVISO AL AUTOR
  // ============================================================================

  const handleOpenCorrectionModal = (rel) => {
    const matchedById = rel.guia_id
      ? guideRoster.all.find((g) => String(g.id) === String(rel.guia_id))
      : null;
    const autorLower = String(rel.autor || '').trim().toLowerCase();
    const matchedByName =
      matchedById ||
      guideRoster.all.find((g) => g.fullName.toLowerCase() === autorLower) ||
      null;

    setCorrectionModal({
      relato: rel,
      guideId: matchedByName?.id || '',
      email: matchedByName?.email || '',
      targetStatus: 'correccion',
      sendChat: Boolean(matchedByName),
      sendEmail: Boolean(matchedByName?.email),
      message:
        rel.observacion_admin ||
        `Hola ${rel.autor || ''},\n\nRevisamos tu relato "${rel.titulo}" en Guía a la Carta y te sugerimos ajustar algunos puntos antes de su publicación definitiva:\n\n- \n\nUna vez actualizado, avísanos para aprobarlo. ¡Gracias por aportar a la bitácora!`,
    });
  };

  const handleSendCorrectionNotice = async (e) => {
    e.preventDefault();
    if (!correctionModal) return;

    const { relato, guideId, email, targetStatus, sendChat, sendEmail, message } = correctionModal;
    const cleanMsg = String(message || '').trim();
    if (!cleanMsg) {
      notify('Escribe una observación o mensaje para el autor.', 'warning');
      return;
    }

    setBusyAction(true);
    const channelsDone = [];
    try {
      saveRelatoEditorialMeta(relato.id, { observacion_admin: cleanMsg });
      setMetaVersion((v) => v + 1);

      if (targetStatus && targetStatus !== 'mantener' && targetStatus !== relato.estado) {
        await updateRelatoStatusAdmin(relato, targetStatus);
      }

      const targetGuide = guideRoster.all.find((g) => String(g.id) === String(guideId));
      if (sendChat && targetGuide) {
        try {
          const room = await ensureSupportChat({
            actorTipo: targetGuide.actorTipo,
            actorId: targetGuide.id,
            actorNombre: targetGuide.fullName,
          });
          if (room?.id) {
            await sendAdminChatMessage({
              chatId: room.id,
              contenido: `[Revisión Editorial · "${relato.titulo}"]\n${cleanMsg}`,
              autorNombre: 'Equipo Editorial · Guía a la Carta',
            });
            channelsDone.push(`Chat Interno (${targetGuide.fullName})`);
          }
        } catch (chatErr) {
          console.warn('Error enviando aviso por chat interno:', chatErr);
        }
      }

      const cleanEmail = String(email || '').trim();
      if (sendEmail && cleanEmail) {
        try {
          await emailService.send('correccion_editorial', {
            name: targetGuide?.fullName || relato.autor || 'Autor',
            email: cleanEmail,
            message: `Hola ${targetGuide?.fullName || relato.autor || ''},\n\nObservación editorial sobre tu relato "${relato.titulo}":\n\n${cleanMsg}\n\nEquipo Guía a la Carta`,
          });
          channelsDone.push(`Correo (${cleanEmail})`);
        } catch (mailErr) {
          console.warn('Error enviando correo de corrección:', mailErr);
        }
      }

      const summary =
        channelsDone.length > 0
          ? `Observación guardada y enviada vía ${channelsDone.join(' y ')}.`
          : 'Observación editorial guardada en el relato.';
      notify(summary, 'success');
      setCorrectionModal(null);
      await refreshAll();
    } catch (err) {
      console.error('Error enviando corrección:', err);
      notify('Hubo un error al registrar la corrección.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  // ============================================================================
  // MODERACIÓN Y COMENTARIOS OFICIALES
  // ============================================================================

  const handleOpenOfficialCommentModal = (relatoId = '', replyToAuthor = '') => {
    const dbRelatos = enrichedRelatos.filter((r) => !String(r.id).startsWith('local-relato-'));
    const defaultId = relatoId || dbRelatos[0]?.id || enrichedRelatos[0]?.id || '';
    setOfficialCommentModal({
      relato_id: String(defaultId),
      usuario_nombre: 'Equipo Editorial de Guía a la Carta',
      texto: replyToAuthor ? `@${replyToAuthor} ` : '',
    });
  };

  const handlePublishOfficialComment = async (e) => {
    e.preventDefault();
    if (!officialCommentModal) return;
    if (!officialCommentModal.relato_id || !officialCommentModal.texto.trim()) {
      notify('Selecciona un relato y redacta el comentario.', 'warning');
      return;
    }
    if (String(officialCommentModal.relato_id).startsWith('local-relato-')) {
      notify('Los comentarios en Supabase requieren un relato publicado en base de datos.', 'warning');
      return;
    }

    setBusyAction(true);
    try {
      await createAdminEditorialComment({
        relato_id: officialCommentModal.relato_id,
        usuario_nombre: officialCommentModal.usuario_nombre,
        texto: officialCommentModal.texto,
        estado: 'aprobado',
      });
      notify('Comentario editorial publicado y aprobado en el relato.', 'success');
      setOfficialCommentModal(null);
      await refreshAll();
    } catch (err) {
      console.error('Error publicando comentario oficial:', err);
      notify(`No se pudo publicar el comentario: ${err?.message || 'error en DB'}`, 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleUpdateCommentStatus = async (commentId, nextEstado) => {
    setBusyAction(true);
    try {
      await updateAdminEditorialComment(commentId, { estado: nextEstado });
      notify(
        nextEstado === 'aprobado'
          ? 'Comentario aprobado y visible en comunidad.'
          : 'Comentario rechazado.',
        'success'
      );
      await refreshAll();
    } catch (err) {
      console.error('Error moderando comentario:', err);
      notify('No se pudo actualizar el estado del comentario.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveInlineCommentEdit = async (commentId) => {
    const clean = editingCommentText.trim();
    if (!clean) {
      notify('El texto del comentario no puede quedar vacío.', 'warning');
      return;
    }
    setBusyAction(true);
    try {
      await updateAdminEditorialComment(commentId, { texto: clean });
      notify('Texto del comentario actualizado.', 'success');
      setEditingCommentId(null);
      setEditingCommentText('');
      await refreshAll();
    } catch (err) {
      console.error('Error editando comentario:', err);
      notify('No se pudo guardar la edición del comentario.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleRequestDeleteComment = (com) => {
    setConfirmModal({
      title: 'Eliminar Comentario',
      message: `¿Eliminar el comentario de "${com.usuario_nombre}"? Esta acción no se puede deshacer.`,
      confirmLabel: 'Sí, Eliminar',
      danger: true,
      onConfirm: async () => {
        setBusyAction(true);
        try {
          await deleteAdminEditorialComment(com.id);
          notify('Comentario eliminado correctamente.', 'success');
          setConfirmModal(null);
          await refreshAll();
        } catch (err) {
          console.error('Error eliminando comentario:', err);
          notify('No se pudo eliminar el comentario.', 'error');
        } finally {
          setBusyAction(false);
        }
      },
    });
  };

  const handleApproveAllPendingComments = async () => {
    if (kpis.pendingCommentIds.length === 0) return;
    setBusyAction(true);
    try {
      const res = await approveAllPendingComments(kpis.pendingCommentIds);
      notify(`${res.updated} comentario(s) pendiente(s) aprobados.`, 'success');
      await refreshAll();
    } catch (err) {
      console.error('Error aprobando comentarios:', err);
      notify('No se pudieron aprobar todos los comentarios.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  // Cálculos en vivo dentro del editor
  const editorWordCount = useMemo(() => {
    if (!editorDraft) return 0;
    const raw = String(editorDraft.contenido || '').trim();
    return raw ? raw.split(/\s+/).filter(Boolean).length : 0;
  }, [editorDraft]);

  const editorReadMinutes = Math.max(1, Math.ceil(editorWordCount / 180));

  return (
    <div className="gac-relatos-editorial-root">
      <style>{`
        .gac-relatos-editorial-root {
          display: flex;
          flex-direction: column;
          gap: 18px;
        }
        .gac-rel-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 14px;
          flex-wrap: wrap;
        }
        .gac-rel-header h2 {
          margin: 0;
          font-size: 1.35rem;
          font-weight: 800;
          color: var(--text-main, #0F2E28);
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .gac-rel-header p {
          margin: 4px 0 0;
          font-size: 0.86rem;
          color: var(--text-muted, #64748B);
        }
        .gac-rel-kpi-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
          gap: 12px;
        }
        .gac-rel-kpi-card {
          text-align: left;
          background: var(--panel-bg, #ffffff);
          border: 1px solid var(--border, #e2e8f0);
          border-top: 3px solid var(--primary, #0E5B4C);
          border-radius: 13px;
          padding: 13px 15px;
          cursor: pointer;
          transition: transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease;
          display: flex;
          flex-direction: column;
          gap: 4px;
        }
        .gac-rel-kpi-card:hover {
          transform: translateY(-2px);
          box-shadow: var(--shadow-md, 0 8px 20px rgba(0,0,0,0.08));
          border-color: var(--primary, #0E5B4C);
        }
        .gac-rel-kpi-card.is-warn { border-top-color: #d97706; }
        .gac-rel-kpi-card.is-muted { border-top-color: #64748b; }
        .gac-rel-kpi-card.is-comm { border-top-color: #0284c7; }
        .gac-rel-kpi-card.is-auth { border-top-color: #7c3aed; }
        .gac-rel-kpi-label {
          font-size: 0.72rem;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.04em;
          color: var(--text-muted, #64748b);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 6px;
        }
        .gac-rel-kpi-val {
          font-size: 1.6rem;
          font-weight: 800;
          color: var(--text-main, #0F2E28);
          line-height: 1.15;
        }
        .gac-rel-kpi-sub {
          font-size: 0.76rem;
          color: var(--text-muted, #64748b);
        }
        .gac-rel-dup-banner {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 12px;
          padding: 13px 16px;
          border-radius: 12px;
          background: #fffbeb;
          border: 1px solid #fde68a;
          border-left: 4px solid #d97706;
          color: #92400e;
        }
        .admin-dashboard-pro.dark .gac-rel-dup-banner {
          background: rgba(180, 83, 9, 0.18);
          border-color: rgba(251, 191, 36, 0.35);
          color: #fde68a;
        }
        .gac-rel-toolbar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 10px;
          padding: 8px 10px;
          background: var(--panel-bg, #ffffff);
          border: 1px solid var(--border, #e2e8f0);
          border-radius: 13px;
        }
        .gac-rel-subtabs {
          display: flex;
          align-items: center;
          gap: 6px;
          flex-wrap: wrap;
        }
        .gac-rel-subtab-btn {
          padding: 8px 14px;
          border-radius: 9px;
          border: 1px solid transparent;
          background: transparent;
          color: var(--text-muted, #475569);
          font-weight: 700;
          font-size: 0.85rem;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 7px;
          transition: all 0.15s ease;
        }
        .gac-rel-subtab-btn:hover {
          background: var(--admin-bg, #f4f6f5);
          color: var(--text-main, #072d26);
        }
        .gac-rel-subtab-btn.active {
          background: #0E5B4C;
          color: #ffffff;
          border-color: #0A3B31;
        }
        .gac-rel-toolbar-actions {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
        }
        .gac-rel-btn-primary {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 9px 15px;
          border-radius: 10px;
          border: none;
          background: #0E5B4C;
          color: #ffffff;
          font-weight: 700;
          font-size: 0.84rem;
          cursor: pointer;
          transition: background 0.15s ease, transform 0.15s ease;
        }
        .gac-rel-btn-primary:hover:not(:disabled) {
          background: #0A3B31;
          transform: translateY(-1px);
        }
        .gac-rel-btn-primary:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        .gac-rel-btn-secondary {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 8px 13px;
          border-radius: 10px;
          border: 1px solid var(--border, #cbd5e1);
          background: var(--panel-bg, #ffffff);
          color: var(--text-main, #0F2E28);
          font-weight: 700;
          font-size: 0.82rem;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .gac-rel-btn-secondary:hover:not(:disabled) {
          border-color: var(--primary, #0E5B4C);
          color: var(--primary, #0E5B4C);
        }
        .gac-rel-filters {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          align-items: center;
          padding: 12px 14px;
          background: var(--panel-bg, #ffffff);
          border: 1px solid var(--border, #e2e8f0);
          border-radius: 12px;
        }
        .gac-rel-search-box {
          flex: 1 1 240px;
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 0 11px;
          border: 1px solid var(--border, #cbd5e1);
          background: var(--admin-bg, #f8fafc);
          border-radius: 9px;
          color: var(--text-muted, #64748b);
        }
        .gac-rel-search-box input {
          width: 100%;
          border: none;
          background: transparent;
          padding: 8px 0;
          color: var(--text-main, #0F2E28);
          font-size: 0.85rem;
          outline: none;
        }
        .gac-rel-select {
          padding: 8px 11px;
          border-radius: 9px;
          border: 1px solid var(--border, #cbd5e1);
          background: var(--admin-bg, #f8fafc);
          color: var(--text-main, #0F2E28);
          font-size: 0.84rem;
          font-weight: 600;
          outline: none;
        }
        .gac-rel-cell-story {
          display: flex;
          align-items: flex-start;
          gap: 12px;
          min-width: 240px;
        }
        .gac-rel-thumb {
          width: 56px;
          height: 56px;
          border-radius: 10px;
          object-fit: cover;
          flex-shrink: 0;
          border: 1px solid var(--border, #e2e8f0);
          background: var(--admin-bg, #f1f5f9);
        }
        .gac-rel-thumb-placeholder {
          width: 56px;
          height: 56px;
          border-radius: 10px;
          flex-shrink: 0;
          border: 1px dashed var(--border, #cbd5e1);
          background: var(--admin-bg, #f8fafc);
          color: var(--text-muted, #64748b);
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .gac-rel-pills {
          display: flex;
          flex-wrap: wrap;
          gap: 5px;
          margin-top: 5px;
        }
        .gac-rel-pill {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          font-size: 0.71rem;
          font-weight: 700;
          padding: 2px 8px;
          border-radius: 999px;
          background: var(--admin-bg, #f1f5f9);
          color: var(--text-main, #334155);
          border: 1px solid var(--border, #e2e8f0);
          white-space: nowrap;
        }
        .gac-rel-pill.featured {
          background: #fef3c7;
          color: #92400e;
          border-color: #fcd34d;
        }
        .gac-rel-pill.category {
          background: #E6F4F1;
          color: #0E5B4C;
          border-color: #a7f3d0;
        }
        .gac-rel-pill.code {
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          background: #eff6ff;
          color: #1d4ed8;
          border-color: #bfdbfe;
        }
        .gac-rel-pill.local {
          background: #fff7ed;
          color: #9a3412;
          border-color: #fdba74;
        }
        .status-badge.correccion {
          background: #eff6ff;
          color: #1d4ed8;
          border: 1px solid #bfdbfe;
        }
        .status-badge.correccion::before {
          background: #2563eb;
        }
        .gac-rel-quality-badge {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          font-size: 0.72rem;
          font-weight: 800;
          padding: 2px 8px;
          border-radius: 999px;
          cursor: help;
        }
        .gac-rel-quality-badge.high { background: #ecfdf5; color: #059669; border: 1px solid #a7f3d0; }
        .gac-rel-quality-badge.mid { background: #fffbeb; color: #d97706; border: 1px solid #fde68a; }
        .gac-rel-quality-badge.low { background: #fef2f2; color: #dc2626; border: 1px solid #fecaca; }
        .gac-rel-comments-link {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          margin-top: 6px;
          padding: 3px 9px;
          border-radius: 8px;
          border: 1px solid var(--border, #cbd5e1);
          background: var(--admin-bg, #f8fafc);
          color: var(--primary, #0E5B4C);
          font-size: 0.74rem;
          font-weight: 700;
          cursor: pointer;
        }
        .gac-rel-comments-link:hover {
          border-color: var(--primary, #0E5B4C);
          background: var(--primary-light, #E6F4F1);
        }
        .gac-rel-modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(15, 23, 42, 0.62);
          backdrop-filter: blur(4px);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1200;
          padding: 16px;
        }
        .gac-rel-modal-card {
          background: var(--panel-bg, #ffffff);
          color: var(--text-main, #0F2E28);
          border-radius: 18px;
          border: 1px solid var(--border, #e2e8f0);
          box-shadow: 0 25px 60px rgba(10, 30, 25, 0.3);
          width: 100%;
          max-height: 90dvh;
          overflow-y: auto;
        }
        @media (max-width: 560px) {
          .gac-rel-modal-overlay {
            padding: 6px;
            align-items: flex-end;
          }
          .gac-rel-modal-card {
            max-height: 94dvh;
            border-radius: 16px;
          }
          .gac-rel-modal-head,
          .gac-rel-modal-body,
          .gac-rel-modal-foot {
            padding: 12px 14px;
          }
          .gac-rel-modal-foot > button {
            flex: 1 1 auto;
            justify-content: center;
          }
        }
        .gac-rel-modal-head {
          position: sticky;
          top: 0;
          z-index: 5;
          background: var(--panel-bg, #ffffff);
          border-bottom: 1px solid var(--border, #e2e8f0);
          padding: 16px 22px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
        }
        .gac-rel-modal-body {
          padding: 20px 22px;
        }
        .gac-rel-modal-foot {
          position: sticky;
          bottom: 0;
          z-index: 5;
          background: var(--panel-bg, #ffffff);
          border-top: 1px solid var(--border, #e2e8f0);
          padding: 14px 22px;
          display: flex;
          justify-content: flex-end;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
        }
        .gac-rel-cover-samples {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(145px, 1fr));
          gap: 8px;
          margin-top: 8px;
        }
        .gac-rel-sample-btn {
          border: 2px solid var(--border, #e2e8f0);
          border-radius: 10px;
          overflow: hidden;
          background: var(--admin-bg, #f8fafc);
          padding: 0;
          cursor: pointer;
          text-align: left;
          transition: border-color 0.15s ease, transform 0.15s ease;
        }
        .gac-rel-sample-btn:hover,
        .gac-rel-sample-btn.selected {
          border-color: #0E5B4C;
          transform: translateY(-1px);
        }
        .gac-rel-sample-btn img {
          width: 100%;
          height: 64px;
          object-fit: cover;
          display: block;
        }
        .gac-rel-sample-btn span {
          display: block;
          padding: 5px 7px;
          font-size: 0.7rem;
          font-weight: 700;
          color: var(--text-main, #0F2E28);
          line-height: 1.25;
        }
        .gac-rel-gallery-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(105px, 1fr));
          gap: 10px;
          margin-top: 10px;
        }
        .gac-rel-gallery-item {
          position: relative;
          border-radius: 10px;
          overflow: hidden;
          border: 1px solid var(--border, #e2e8f0);
          height: 90px;
          background: var(--admin-bg, #f1f5f9);
        }
        .gac-rel-gallery-item img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
        }
        .gac-rel-gallery-remove {
          position: absolute;
          top: 5px;
          right: 5px;
          width: 24px;
          height: 24px;
          border-radius: 50%;
          border: none;
          background: rgba(220, 38, 38, 0.9);
          color: #ffffff;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }
        @media (max-width: 768px) {
          .gac-rel-modal-card {
            max-height: 95vh;
          }
          .gac-rel-modal-head,
          .gac-rel-modal-body,
          .gac-rel-modal-foot {
            padding: 14px 16px;
          }
        }
      `}</style>

      {/* CABECERA */}
      <div className="gac-rel-header">
        <div>
          <h2>
            <BookOpen size={22} color="#0E5B4C" />
            Centro Editorial de Relatos y Moderación de Comunidad
          </h2>
          <p>
            Gestiona historias territoriales, curaduría editorial, autores de la red y moderación de comentarios.
          </p>
        </div>
        <div className="gac-rel-toolbar-actions">
          <button type="button" className="gac-rel-btn-primary" onClick={handleOpenCreateModal}>
            <Plus size={16} /> Crear / Publicar Nuevo Relato
          </button>
          <button
            type="button"
            className="gac-rel-btn-secondary"
            onClick={refreshAll}
            disabled={busyAction}
          >
            <RefreshCw size={15} /> Actualizar
          </button>
        </div>
      </div>

      {/* 5 TARJETAS KPI CLICKEABLES */}
      <div className="gac-rel-kpi-grid">
        <button
          type="button"
          className="gac-rel-kpi-card"
          onClick={() => {
            setSubTab?.('relatos');
            setRelatoStatusFilter('aprobado');
          }}
        >
          <span className="gac-rel-kpi-label">
            Relatos Publicados <CheckCircle2 size={15} color="#059669" />
          </span>
          <span className="gac-rel-kpi-val">{kpis.aprobadosCount}</span>
          <span className="gac-rel-kpi-sub">{kpis.destacadosCount} ⭐ Destacados en portada</span>
        </button>

        <button
          type="button"
          className="gac-rel-kpi-card is-warn"
          onClick={() => {
            setSubTab?.('relatos');
            setRelatoStatusFilter('por_moderar');
          }}
        >
          <span className="gac-rel-kpi-label">
            Por Moderar / En Corrección <Clock size={15} color="#d97706" />
          </span>
          <span className="gac-rel-kpi-val">{kpis.porModerarCount}</span>
          <span className="gac-rel-kpi-sub">
            {kpis.pendientesCount} pendientes · {kpis.correccionCount} en corrección
          </span>
        </button>

        <button
          type="button"
          className="gac-rel-kpi-card is-muted"
          onClick={() => {
            setSubTab?.('relatos');
            setRelatoStatusFilter('pausado_rechazado');
          }}
        >
          <span className="gac-rel-kpi-label">
            Pausados / Rechazados <PauseCircle size={15} color="#64748b" />
          </span>
          <span className="gac-rel-kpi-val">{kpis.pausadosRechazadosCount}</span>
          <span className="gac-rel-kpi-sub">
            {kpis.pausadosCount} pausados · {kpis.rechazadosCount} rechazados
          </span>
        </button>

        <button
          type="button"
          className="gac-rel-kpi-card is-comm"
          onClick={() => {
            setSubTab?.('comentarios');
            setCommentStatusFilter(kpis.pendingCommentsCount > 0 ? 'pendiente' : 'todos');
          }}
        >
          <span className="gac-rel-kpi-label">
            Comentarios Comunidad <MessageCircle size={15} color="#0284c7" />
          </span>
          <span className="gac-rel-kpi-val">{kpis.totalComments}</span>
          <span className="gac-rel-kpi-sub">
            {kpis.pendingCommentsCount} pendiente(s) por aprobar
          </span>
        </button>

        <button
          type="button"
          className="gac-rel-kpi-card is-auth"
          onClick={() => {
            setSubTab?.('relatos');
            setRelatoStatusFilter('todos');
            setRelatoCategoryFilter('todas');
            setRelatoSearch('');
          }}
        >
          <span className="gac-rel-kpi-label">
            Autores Activos <Users size={15} color="#7c3aed" />
          </span>
          <span className="gac-rel-kpi-val">{kpis.uniqueAuthorsCount}</span>
          <span className="gac-rel-kpi-sub">Ver catálogo completo de relatos</span>
        </button>
      </div>

      {/* BANNER DETECTOR AUTOMÁTICO DE DUPLICADOS */}
      {duplicateInfo.groups.length > 0 && (
        <div className="gac-rel-dup-banner">
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', flex: '1 1 320px' }}>
            <AlertTriangle size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div style={{ fontSize: '0.85rem', lineHeight: 1.45 }}>
              <strong>
                Detector de Duplicados: {duplicateInfo.groups.length} título(s) repetido(s) ({duplicateInfo.duplicateIds.length} copia(s) extra)
              </strong>
              <div style={{ marginTop: '3px', opacity: 0.9 }}>
                {duplicateInfo.groups.slice(0, 3).map((g) => (
                  <div key={g.key}>
                    • “{g.titulo}” ({g.items.length} registros:{' '}
                    {g.items.map((x) => STATUS_LABELS[x.estado] || x.estado).join(' + ')})
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {duplicateInfo.duplicatePendingIds.length > 0 && (
              <button
                type="button"
                className="gac-rel-btn-primary"
                style={{ background: '#b45309' }}
                onClick={handleRequestCleanPendingDuplicates}
                disabled={busyAction}
              >
                <Copy size={14} /> Limpiar Duplicados Pendientes ({duplicateInfo.duplicatePendingIds.length})
              </button>
            )}
            <button
              type="button"
              className="gac-rel-btn-secondary"
              onClick={() => {
                setSubTab?.('relatos');
                setRelatoStatusFilter((prev) => (prev === 'duplicados' ? 'todos' : 'duplicados'));
              }}
            >
              {relatoStatusFilter === 'duplicados' ? 'Ver Todos' : 'Revisar Duplicados'}
            </button>
          </div>
        </div>
      )}

      {/* BARRA DE SUB-PESTAÑAS Y ACCIONES GLOBALES */}
      <div className="gac-rel-toolbar">
        <div className="gac-rel-subtabs">
          <button
            type="button"
            className={`gac-rel-subtab-btn ${subTab === 'relatos' ? 'active' : ''}`}
            onClick={() => setSubTab?.('relatos')}
          >
            <BookOpen size={15} /> Relatos ({enrichedRelatos.length})
          </button>
          <button
            type="button"
            className={`gac-rel-subtab-btn ${subTab === 'comentarios' ? 'active' : ''}`}
            onClick={() => setSubTab?.('comentarios')}
          >
            <MessageCircle size={15} /> Comentarios ({kpis.totalComments})
            {kpis.pendingCommentsCount > 0 && (
              <span
                style={{
                  background: subTab === 'comentarios' ? '#fef3c7' : '#d97706',
                  color: subTab === 'comentarios' ? '#92400e' : '#ffffff',
                  borderRadius: '999px',
                  padding: '1px 7px',
                  fontSize: '0.72rem',
                  fontWeight: 800,
                }}
              >
                {kpis.pendingCommentsCount} pend.
              </span>
            )}
          </button>
        </div>

        <div className="gac-rel-toolbar-actions">
          {subTab === 'comentarios' && (
            <>
              <button
                type="button"
                className="gac-rel-btn-primary"
                onClick={() =>
                  handleOpenOfficialCommentModal(
                    commentRelatoFilter !== 'todos' ? commentRelatoFilter : ''
                  )
                }
              >
                <MessageSquarePlus size={15} /> Publicar Respuesta / Comentario Editorial
              </button>
              {kpis.pendingCommentsCount > 0 && (
                <button
                  type="button"
                  className="gac-rel-btn-secondary"
                  style={{ borderColor: '#059669', color: '#059669' }}
                  onClick={handleApproveAllPendingComments}
                  disabled={busyAction}
                >
                  <CheckCircle2 size={15} /> Aprobar Todos los Pendientes ({kpis.pendingCommentsCount})
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* VISTA SUBTAB: RELATOS */}
      {subTab === 'relatos' && (
        <>
          <div className="gac-rel-filters">
            <div className="gac-rel-search-box">
              <Search size={15} />
              <input
                type="text"
                placeholder="Buscar por título, autor, código, ubicación, hook o contenido..."
                value={relatoSearch}
                onChange={(e) => setRelatoSearch(e.target.value)}
              />
              {relatoSearch && (
                <button
                  type="button"
                  onClick={() => setRelatoSearch('')}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit' }}
                  aria-label="Limpiar búsqueda"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <select
              className="gac-rel-select"
              value={relatoStatusFilter}
              onChange={(e) => setRelatoStatusFilter(e.target.value)}
              aria-label="Filtrar por estado"
            >
              <option value="todos">Estado: Todos ({enrichedRelatos.length})</option>
              <option value="aprobado">Publicados / Aprobados</option>
              <option value="pendiente">Pendientes de Moderación</option>
              <option value="correccion">En Corrección</option>
              <option value="por_moderar">Por Moderar + En Corrección</option>
              <option value="pausado">Pausados</option>
              <option value="rechazado">Rechazados</option>
              <option value="pausado_rechazado">Pausados + Rechazados</option>
              <option value="destacados">⭐ Solo Destacados</option>
              {duplicateInfo.groups.length > 0 && (
                <option value="duplicados">⚠️ Títulos Duplicados</option>
              )}
            </select>

            <select
              className="gac-rel-select"
              value={relatoCategoryFilter}
              onChange={(e) => setRelatoCategoryFilter(e.target.value)}
              aria-label="Filtrar por categoría"
            >
              <option value="todas">Categoría: Todas</option>
              {RELATO_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            {(relatoSearch || relatoStatusFilter !== 'todos' || relatoCategoryFilter !== 'todas') && (
              <button
                type="button"
                className="gac-rel-btn-secondary"
                onClick={() => {
                  setRelatoSearch('');
                  setRelatoStatusFilter('todos');
                  setRelatoCategoryFilter('todas');
                }}
              >
                <Filter size={14} /> Limpiar Filtros
              </button>
            )}
          </div>

          <div className="table-wrapper">
            <table className="pro-table">
              <thead>
                <tr>
                  <th>Relato / Autor</th>
                  <th>Ubicación / Fecha &amp; Calidad</th>
                  <th>Estado</th>
                  <th className="text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredRelatos.length === 0 ? (
                  <tr>
                    <td colSpan="4" style={{ textAlign: 'center', padding: '36px 20px' }}>
                      <BookOpen size={30} style={{ opacity: 0.4, marginBottom: '8px' }} />
                      <div className="main-text">No hay relatos que coincidan con los filtros actuales</div>
                      <div className="sub-text">Ajusta los filtros o crea un nuevo relato editorial.</div>
                    </td>
                  </tr>
                ) : (
                  filteredRelatos.map((rel) => {
                    const relatoComments = commentsByRelatoId.get(String(rel.id)) || [];
                    const qualityClass =
                      rel.completitud_pct >= 85 ? 'high' : rel.completitud_pct >= 55 ? 'mid' : 'low';
                    const qualityTooltip =
                      rel.faltantes.length > 0
                        ? `Faltan campos: ${rel.faltantes.join(', ')}`
                        : 'Ficha editorial completa (7/7 campos)';

                    return (
                      <tr key={rel.id}>
                        <td data-label="Relato / Autor">
                          <div className="gac-rel-cell-story">
                            {rel.imagen_url ? (
                              <img
                                src={rel.imagen_url}
                                alt={rel.titulo}
                                className="gac-rel-thumb"
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none';
                                }}
                              />
                            ) : (
                              <div className="gac-rel-thumb-placeholder">
                                <BookOpen size={20} />
                              </div>
                            )}

                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div className="main-text" style={{ lineHeight: 1.3 }}>
                                {rel.titulo || 'Sin título'}
                              </div>
                              <div className="gac-rel-pills">
                                {rel.destacado && (
                                  <span className="gac-rel-pill featured">
                                    <Star size={11} fill="#d97706" color="#d97706" /> Destacado
                                  </span>
                                )}
                                <span className="gac-rel-pill category">{rel.categoria}</span>
                                <span className="gac-rel-pill">
                                  <Clock size={11} /> {rel.tiempo_lectura_min} min lectura
                                </span>
                                {(rel._localFallback || String(rel.id).startsWith('local-relato-')) && (
                                  <span className="gac-rel-pill local">Respaldo Local</span>
                                )}
                              </div>
                              <div
                                className="sub-text"
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  flexWrap: 'wrap',
                                  gap: '6px',
                                  marginTop: '6px',
                                }}
                              >
                                <span>
                                  <User size={12} style={{ verticalAlign: 'middle' }} /> {rel.autor || 'Anónimo'}
                                </span>
                                {rel.autor_codigo && (
                                  <span className="gac-rel-pill code">{rel.autor_codigo}</span>
                                )}
                                {rel.observacion_admin && (
                                  <span
                                    title={rel.observacion_admin}
                                    style={{
                                      fontSize: '0.72rem',
                                      color: '#b45309',
                                      fontWeight: 700,
                                    }}
                                  >
                                    · Nota editorial
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td data-label="Ubicación / Fecha & Calidad">
                          <div className="main-text" style={{ fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <MapPin size={13} color="#0E5B4C" />
                            <span>{rel.ubicacion}</span>
                          </div>
                          <div className="sub-text" style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginTop: '4px' }}>
                            <span>
                              <Calendar size={12} style={{ verticalAlign: 'middle' }} />{' '}
                              {formatDisplayDate(rel.fecha)}
                            </span>
                            <span
                              className={`gac-rel-quality-badge ${qualityClass}`}
                              title={qualityTooltip}
                            >
                              {rel.completitud_pct}% ficha
                            </span>
                          </div>
                          <button
                            type="button"
                            className="gac-rel-comments-link"
                            onClick={() => {
                              setCommentRelatoFilter(String(rel.id));
                              setSubTab?.('comentarios');
                            }}
                          >
                            <MessageCircle size={12} /> {relatoComments.length} comentario(s)
                          </button>
                        </td>

                        <td data-label="Estado">
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'flex-start' }}>
                            <span className={`status-badge ${rel.estado}`}>
                              {STATUS_LABELS[rel.estado] || rel.estado}
                            </span>
                            <select
                              className="gac-rel-select"
                              style={{ padding: '4px 8px', fontSize: '0.76rem' }}
                              value={rel.estado}
                              disabled={busyAction}
                              onChange={(e) => handleQuickStatusChange(rel, e.target.value)}
                              aria-label={`Cambiar estado de ${rel.titulo}`}
                            >
                              <option value="aprobado">Publicado (Aprobado)</option>
                              <option value="pendiente">Pendiente</option>
                              <option value="correccion">En Corrección</option>
                              <option value="pausado">Pausado</option>
                              <option value="rechazado">Rechazado</option>
                            </select>
                          </div>
                        </td>

                        <td data-label="Acciones">
                          <div className="admin-actions">
                            <button
                              type="button"
                              className="btn-action"
                              title="Previsualizar experiencia de lectura"
                              onClick={() => setPreviewRelato(rel)}
                            >
                              <Eye size={15} />
                            </button>
                            <button
                              type="button"
                              className="btn-action"
                              title="Editar relato completo"
                              onClick={() => handleOpenEditModal(rel)}
                            >
                              <Edit3 size={15} />
                            </button>
                            <button
                              type="button"
                              className="btn-action"
                              title={rel.destacado ? 'Quitar de Destacados' : 'Marcar como Destacado'}
                              style={
                                rel.destacado
                                  ? { background: '#fef3c7', borderColor: '#f59e0b', color: '#b45309' }
                                  : undefined
                              }
                              onClick={() => handleToggleDestacado(rel)}
                            >
                              <Star size={15} fill={rel.destacado ? '#d97706' : 'none'} />
                            </button>
                            <button
                              type="button"
                              className="btn-action"
                              title="Enviar corrección o aviso al autor"
                              onClick={() => handleOpenCorrectionModal(rel)}
                            >
                              <MessageCircle size={15} />
                            </button>
                            <button
                              type="button"
                              className="btn-action"
                              title={rel.estado === 'pausado' ? 'Reactivar y publicar' : 'Pausar publicación'}
                              disabled={busyAction}
                              onClick={() =>
                                handleQuickStatusChange(
                                  rel,
                                  rel.estado === 'pausado' ? 'aprobado' : 'pausado'
                                )
                              }
                            >
                              {rel.estado === 'pausado' ? (
                                <PlayCircle size={15} color="#059669" />
                              ) : (
                                <PauseCircle size={15} />
                              )}
                            </button>
                            {rel.estado !== 'aprobado' && (
                              <button
                                type="button"
                                className="btn-action"
                                title="Aprobar y publicar ahora"
                                disabled={busyAction}
                                style={{ color: '#059669', borderColor: '#a7f3d0' }}
                                onClick={() => handleQuickStatusChange(rel, 'aprobado')}
                              >
                                <Check size={15} />
                              </button>
                            )}
                            {rel.estado !== 'rechazado' && (
                              <button
                                type="button"
                                className="btn-action"
                                title="Rechazar relato"
                                disabled={busyAction}
                                style={{ color: '#dc2626' }}
                                onClick={() => handleQuickStatusChange(rel, 'rechazado')}
                              >
                                <XCircle size={15} />
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn-action"
                              title="Eliminar relato"
                              disabled={busyAction}
                              style={{ color: '#dc2626' }}
                              onClick={() => handleRequestDeleteRelato(rel)}
                            >
                              <Trash2 size={15} />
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
        </>
      )}

      {/* VISTA SUBTAB: COMENTARIOS */}
      {subTab === 'comentarios' && (
        <>
          <div className="gac-rel-filters">
            <div className="gac-rel-search-box">
              <Search size={15} />
              <input
                type="text"
                placeholder="Buscar por usuario, comentario o título de relato..."
                value={commentSearch}
                onChange={(e) => setCommentSearch(e.target.value)}
              />
              {commentSearch && (
                <button
                  type="button"
                  onClick={() => setCommentSearch('')}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit' }}
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <select
              className="gac-rel-select"
              value={commentStatusFilter}
              onChange={(e) => setCommentStatusFilter(e.target.value)}
              aria-label="Filtrar comentarios por estado"
            >
              <option value="todos">Estado: Todos ({kpis.totalComments})</option>
              <option value="pendiente">Pendientes ({kpis.pendingCommentsCount})</option>
              <option value="aprobado">Aprobados</option>
              <option value="rechazado">Rechazados</option>
            </select>

            <select
              className="gac-rel-select"
              value={commentRelatoFilter}
              onChange={(e) => setCommentRelatoFilter(e.target.value)}
              aria-label="Filtrar comentarios por relato"
            >
              <option value="todos">Relato: Todos</option>
              {enrichedRelatos.map((r) => (
                <option key={r.id} value={String(r.id)}>
                  {r.titulo}
                </option>
              ))}
            </select>

            {activeRelatoFilterObj && (
              <span
                className="gac-rel-pill category"
                style={{ padding: '5px 10px', gap: '6px' }}
              >
                Filtrando: {activeRelatoFilterObj.titulo}
                <button
                  type="button"
                  onClick={() => setCommentRelatoFilter('todos')}
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'inherit',
                    display: 'inline-flex',
                    padding: 0,
                  }}
                  title="Quitar filtro por relato"
                >
                  <X size={13} />
                </button>
              </span>
            )}
          </div>

          <div className="table-wrapper">
            <table className="pro-table">
              <thead>
                <tr>
                  <th>Usuario / Comentario</th>
                  <th>Relato Asociado</th>
                  <th>Fecha</th>
                  <th>Estado</th>
                  <th className="text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredComments.length === 0 ? (
                  <tr>
                    <td colSpan="5" style={{ textAlign: 'center', padding: '36px 20px' }}>
                      <MessageCircle size={30} style={{ opacity: 0.4, marginBottom: '8px' }} />
                      <div className="main-text">No hay comentarios para mostrar</div>
                      <div className="sub-text">
                        Puedes responder oficialmente o cambiar los filtros de búsqueda.
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredComments.map((com) => {
                    const relatoMatch = enrichedRelatos.find(
                      (r) => String(r.id) === String(com.relato_id)
                    );
                    const relatoTitle =
                      com.relatos?.titulo || relatoMatch?.titulo || 'Relato no encontrado';
                    const isEditingThis = editingCommentId === com.id;

                    return (
                      <tr key={com.id}>
                        <td data-label="Usuario / Comentario">
                          <div className="main-text" style={{ fontSize: '0.92rem' }}>
                            {com.usuario_nombre || 'Usuario'}
                          </div>
                          {isEditingThis ? (
                            <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                              <textarea
                                className="form-control"
                                rows={3}
                                value={editingCommentText}
                                onChange={(e) => setEditingCommentText(e.target.value)}
                              />
                              <div style={{ display: 'flex', gap: '6px' }}>
                                <button
                                  type="button"
                                  className="btn-save"
                                  style={{ padding: '6px 12px', fontSize: '0.78rem', cursor: 'pointer' }}
                                  disabled={busyAction}
                                  onClick={() => handleSaveInlineCommentEdit(com.id)}
                                >
                                  Guardar
                                </button>
                                <button
                                  type="button"
                                  className="btn-cancel"
                                  style={{ padding: '6px 12px', fontSize: '0.78rem', cursor: 'pointer' }}
                                  onClick={() => {
                                    setEditingCommentId(null);
                                    setEditingCommentText('');
                                  }}
                                >
                                  Cancelar
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="sub-text" style={{ fontStyle: 'italic', marginTop: '4px' }}>
                              “{com.texto}”
                            </div>
                          )}
                        </td>

                        <td data-label="Relato Asociado">
                          <div className="main-text" style={{ fontSize: '0.86rem' }}>
                            {relatoTitle}
                          </div>
                        </td>

                        <td data-label="Fecha">
                          <span className="sub-text">{formatDisplayDate(com.fecha)}</span>
                        </td>

                        <td data-label="Estado">
                          <span className={`status-badge ${com.estado}`}>{com.estado}</span>
                        </td>

                        <td data-label="Acciones">
                          <div className="admin-actions">
                            <button
                              type="button"
                              className="btn-action"
                              title="Editar texto del comentario"
                              onClick={() => {
                                setEditingCommentId(com.id);
                                setEditingCommentText(com.texto || '');
                              }}
                            >
                              <Edit3 size={15} />
                            </button>
                            <button
                              type="button"
                              className="btn-action"
                              title="Responder en este relato"
                              onClick={() =>
                                handleOpenOfficialCommentModal(
                                  String(com.relato_id || ''),
                                  com.usuario_nombre || ''
                                )
                              }
                            >
                              <MessageSquarePlus size={15} />
                            </button>
                            {com.estado !== 'aprobado' && (
                              <button
                                type="button"
                                className="btn-action"
                                title="Aprobar comentario"
                                style={{ color: '#059669' }}
                                disabled={busyAction}
                                onClick={() => handleUpdateCommentStatus(com.id, 'aprobado')}
                              >
                                <Check size={15} />
                              </button>
                            )}
                            {com.estado !== 'rechazado' && (
                              <button
                                type="button"
                                className="btn-action"
                                title="Rechazar comentario"
                                style={{ color: '#dc2626' }}
                                disabled={busyAction}
                                onClick={() => handleUpdateCommentStatus(com.id, 'rechazado')}
                              >
                                <XCircle size={15} />
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn-action"
                              title="Eliminar comentario"
                              style={{ color: '#dc2626' }}
                              disabled={busyAction}
                              onClick={() => handleRequestDeleteComment(com)}
                            >
                              <Trash2 size={15} />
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
        </>
      )}

      {/* ===================================================================== */}
      {/* MODAL 1: EDITOR EDITORIAL DE RELATOS (CREAR Y EDITAR)                 */}
      {/* ===================================================================== */}
      {editorDraft && (
        <div className="gac-rel-modal-overlay" onClick={() => !busyAction && setEditorDraft(null)}>
          <div
            className="gac-rel-modal-card"
            style={{ maxWidth: '880px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="gac-rel-modal-head">
              <div>
                <h3 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 800 }}>
                  {editorDraft.id === 'new'
                    ? 'Crear y Publicar Nuevo Relato Editorial'
                    : `Editar Relato: ${editorDraft.titulo || 'Sin título'}`}
                </h3>
                <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--text-muted, #64748b)' }}>
                  Completa los campos narrativos, ficha territorial, portada y galería multimedia.
                </p>
              </div>
              <button
                type="button"
                className="btn-action"
                onClick={() => setEditorDraft(null)}
                aria-label="Cerrar editor"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveEditorDraft}>
              <div className="gac-rel-modal-body">
                <div className="edit-form-grid">
                  <div className="full-width-divider">1. Autoría e Identidad Editorial</div>

                  <div className="form-group">
                    <label>Tipo de Autor</label>
                    <select
                      className="form-control"
                      value={editorDraft.authorSource}
                      onChange={(e) => handleAuthorSourceChange(e.target.value)}
                    >
                      {AUTHOR_PRESETS.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {editorDraft.authorSource === 'red_guia' && (
                    <div className="form-group">
                      <label>Seleccionar Guía o Estudiante de la Red</label>
                      <select
                        className="form-control"
                        value={editorDraft.guia_id || ''}
                        onChange={(e) => handleGuideSelection(e.target.value)}
                      >
                        <option value="">-- Selecciona un perfil --</option>
                        <optgroup label="Guías PRO">
                          {guideRoster.pros.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.label}
                            </option>
                          ))}
                        </optgroup>
                        <optgroup label="Guías Junior / Estudiantes">
                          {guideRoster.ests.map((est) => (
                            <option key={est.id} value={est.id}>
                              {est.label}
                            </option>
                          ))}
                        </optgroup>
                      </select>
                    </div>
                  )}

                  <div className="form-group">
                    <label>Nombre Público del Autor *</label>
                    <input
                      type="text"
                      className="form-control"
                      required
                      value={editorDraft.autor}
                      onChange={(e) =>
                        setEditorDraft((prev) => ({ ...prev, autor: e.target.value }))
                      }
                      placeholder="Ej: Camila Rojas / Equipo Editorial"
                    />
                  </div>

                  <div className="form-group">
                    <label>Código de Guía (Opcional)</label>
                    <input
                      type="text"
                      className="form-control"
                      value={editorDraft.autor_codigo}
                      onChange={(e) =>
                        setEditorDraft((prev) => ({ ...prev, autor_codigo: e.target.value }))
                      }
                      placeholder="Ej: PRO:7307D o EST:JUN01"
                    />
                  </div>

                  <div className="full-width-divider">2. Clasificación Territorial y Publicación</div>

                  <div className="form-group full-width">
                    <label>Título del Relato *</label>
                    <input
                      type="text"
                      className="form-control"
                      required
                      value={editorDraft.titulo}
                      onChange={(e) =>
                        setEditorDraft((prev) => ({ ...prev, titulo: e.target.value }))
                      }
                      placeholder="Ej: Chile antes de Chile: los pueblos que habitaron nuestro territorio"
                    />
                  </div>

                  <div className="form-group">
                    <label>Categoría Editorial</label>
                    <select
                      className="form-control"
                      value={editorDraft.categoria}
                      onChange={(e) =>
                        setEditorDraft((prev) => ({ ...prev, categoria: e.target.value }))
                      }
                    >
                      {RELATO_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Ubicación / Territorio</label>
                    <input
                      type="text"
                      list="gac-relato-regions"
                      className="form-control"
                      value={editorDraft.ubicacion}
                      onChange={(e) =>
                        setEditorDraft((prev) => ({ ...prev, ubicacion: e.target.value }))
                      }
                      placeholder="Selecciona o escribe zona de Chile..."
                    />
                    <datalist id="gac-relato-regions">
                      {RELATO_REGIONS.map((reg) => (
                        <option key={reg} value={reg} />
                      ))}
                    </datalist>
                  </div>

                  <div className="form-group">
                    <label>Fecha de Publicación</label>
                    <input
                      type="date"
                      className="form-control"
                      value={editorDraft.fecha}
                      onChange={(e) =>
                        setEditorDraft((prev) => ({ ...prev, fecha: e.target.value }))
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>Estado de Publicación</label>
                    <select
                      className="form-control"
                      value={editorDraft.estado}
                      onChange={(e) =>
                        setEditorDraft((prev) => ({ ...prev, estado: e.target.value }))
                      }
                    >
                      <option value="aprobado">Publicado (Aprobado)</option>
                      <option value="pendiente">Pendiente de Moderación</option>
                      <option value="correccion">En Corrección</option>
                      <option value="pausado">Pausado (Oculto)</option>
                      <option value="rechazado">Rechazado</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Etiquetas (separadas por coma)</label>
                    <input
                      type="text"
                      className="form-control"
                      value={editorDraft.etiquetasText}
                      onChange={(e) =>
                        setEditorDraft((prev) => ({ ...prev, etiquetasText: e.target.value }))
                      }
                      placeholder="Ej: Cordillera, Arqueología, Incas"
                    />
                  </div>

                  <div className="form-group" style={{ justifyContent: 'center' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', textTransform: 'none', fontSize: '0.86rem' }}>
                      <input
                        type="checkbox"
                        checked={Boolean(editorDraft.destacado)}
                        onChange={(e) =>
                          setEditorDraft((prev) => ({ ...prev, destacado: e.target.checked }))
                        }
                      />
                      <span>
                        <strong>Marcar como Relato Destacado ⭐</strong> (prioridad en portada)
                      </span>
                    </label>
                  </div>

                  <div className="full-width-divider">3. Narrativa y Contenido de Terreno</div>

                  <div className="form-group full-width">
                    <label>Hook / Gancho Inicial (Bajada de Tarjeta)</label>
                    <textarea
                      className="form-control"
                      rows={2}
                      value={editorDraft.hook}
                      onChange={(e) =>
                        setEditorDraft((prev) => ({ ...prev, hook: e.target.value }))
                      }
                      placeholder="Frase breve y cautivadora que invita a leer la crónica..."
                    />
                  </div>

                  <div className="form-group full-width">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '8px',
                      }}
                    >
                      <label style={{ margin: 0 }}>
                        Contenido Completo ({editorWordCount} palabras · ~{editorReadMinutes} min lectura)
                      </label>
                      <button
                        type="button"
                        className="gac-rel-btn-secondary"
                        style={{ padding: '4px 10px', fontSize: '0.76rem' }}
                        onClick={handleInsertStructure}
                      >
                        <Sparkles size={13} /> Insertar Estructura Sugerida
                      </button>
                    </div>
                    <textarea
                      className="form-control"
                      rows={8}
                      value={editorDraft.contenido}
                      onChange={(e) =>
                        setEditorDraft((prev) => ({ ...prev, contenido: e.target.value }))
                      }
                      placeholder="Desarrolla el relato completo con rigor histórico, geográfico y narrativo..."
                    />
                  </div>

                  <div className="form-group">
                    <label>Datos Clave del Relato</label>
                    <textarea
                      className="form-control"
                      rows={4}
                      value={editorDraft.datos_clave}
                      onChange={(e) =>
                        setEditorDraft((prev) => ({ ...prev, datos_clave: e.target.value }))
                      }
                      placeholder="Altitud, época recomendada, hitos cronológicos, recomendaciones de seguridad..."
                    />
                  </div>

                  <div className="form-group">
                    <label>¿Cómo se cuenta este relato en terreno?</label>
                    <textarea
                      className="form-control"
                      rows={4}
                      value={editorDraft.como_se_cuenta}
                      onChange={(e) =>
                        setEditorDraft((prev) => ({ ...prev, como_se_cuenta: e.target.value }))
                      }
                      placeholder="Consejos prácticos para guías: en qué parada contarlo, tono narrativo, recursos visuales..."
                    />
                  </div>

                  <div className="form-group full-width">
                    <label>Observación Editorial Interna (Admin / Correcciones)</label>
                    <textarea
                      className="form-control"
                      rows={2}
                      value={editorDraft.observacion_admin}
                      onChange={(e) =>
                        setEditorDraft((prev) => ({ ...prev, observacion_admin: e.target.value }))
                      }
                      placeholder="Notas internas de curaduría o indicaciones enviadas al autor..."
                    />
                  </div>

                  <div className="full-width-divider">4. Portada y Galería Fotográfica</div>

                  <div className="form-group full-width">
                    <label>Foto de Portada (Principal)</label>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))', gap: '10px', alignItems: 'center' }}>
                      <input
                        type="url"
                        className="form-control"
                        value={editorDraft.imagen_url}
                        onChange={(e) =>
                          setEditorDraft((prev) => ({ ...prev, imagen_url: e.target.value }))
                        }
                        placeholder="Pega una URL de imagen o sube un archivo..."
                      />
                      <label className="gac-rel-btn-secondary" style={{ margin: 0, cursor: 'pointer', textTransform: 'none' }}>
                        <Upload size={14} /> {uploadingCover ? 'Subiendo...' : 'Subir Portada'}
                        <input
                          type="file"
                          accept="image/*"
                          hidden
                          disabled={uploadingCover}
                          onChange={handleCoverUpload}
                        />
                      </label>
                    </div>

                    {editorDraft.imagen_url && (
                      <div style={{ marginTop: '10px', position: 'relative', borderRadius: '12px', overflow: 'hidden', border: '1px solid var(--border, #e2e8f0)', maxHeight: '180px' }}>
                        <img
                          src={editorDraft.imagen_url}
                          alt="Vista previa portada"
                          style={{ width: '100%', height: '180px', objectFit: 'cover', display: 'block' }}
                        />
                      </div>
                    )}

                    <div style={{ marginTop: '10px' }}>
                      <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-muted, #64748b)', marginBottom: '4px' }}>
                        O elige una portada curada en 1 clic:
                      </div>
                      <div className="gac-rel-cover-samples">
                        {RELATO_SAMPLE_COVERS.map((sample) => (
                          <button
                            key={sample.url}
                            type="button"
                            className={`gac-rel-sample-btn ${editorDraft.imagen_url === sample.url ? 'selected' : ''}`}
                            onClick={() =>
                              setEditorDraft((prev) => ({
                                ...prev,
                                imagen_url: sample.url,
                                categoria: prev.categoria || sample.categoria,
                                ubicacion: prev.ubicacion || sample.ubicacion,
                              }))
                            }
                          >
                            <img src={sample.url} alt={sample.label} />
                            <span>{sample.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="form-group full-width">
                    <label>Galería de Fotos Adicionales ({(editorDraft.galeria_urls || []).length})</label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                      <label className="gac-rel-btn-secondary" style={{ margin: 0, cursor: 'pointer', textTransform: 'none' }}>
                        <ImageIcon size={14} /> {uploadingGallery ? 'Subiendo fotos...' : 'Subir Varias Fotos'}
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          hidden
                          disabled={uploadingGallery}
                          onChange={handleGalleryUpload}
                        />
                      </label>
                      <input
                        type="url"
                        className="form-control"
                        style={{ flex: '1 1 220px' }}
                        value={manualGalleryUrl}
                        onChange={(e) => setManualGalleryUrl(e.target.value)}
                        placeholder="Agregar URL de imagen a la galería..."
                      />
                      <button
                        type="button"
                        className="gac-rel-btn-secondary"
                        onClick={handleAddManualGalleryUrl}
                      >
                        <Plus size={14} /> Agregar URL
                      </button>
                    </div>

                    {(editorDraft.galeria_urls || []).length > 0 && (
                      <div className="gac-rel-gallery-grid">
                        {editorDraft.galeria_urls.map((url, idx) => (
                          <div key={`${url}-${idx}`} className="gac-rel-gallery-item">
                            <img src={url} alt={`Galería ${idx + 1}`} />
                            <button
                              type="button"
                              className="gac-rel-gallery-remove"
                              title="Quitar imagen"
                              onClick={() =>
                                setEditorDraft((prev) => ({
                                  ...prev,
                                  galeria_urls: prev.galeria_urls.filter((_, i) => i !== idx),
                                }))
                              }
                            >
                              <X size={13} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="gac-rel-modal-foot">
                <button
                  type="button"
                  className="btn-cancel"
                  style={{ padding: '9px 16px', cursor: 'pointer' }}
                  disabled={busyAction}
                  onClick={() => setEditorDraft(null)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="gac-rel-btn-primary"
                  disabled={busyAction || uploadingCover || uploadingGallery}
                >
                  <FileText size={15} />{' '}
                  {busyAction
                    ? 'Guardando...'
                    : editorDraft.id === 'new'
                      ? 'Publicar / Guardar Relato'
                      : 'Guardar Cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 2: PREVISUALIZACIÓN EXPERIENCIA DE LECTURA REAL                 */}
      {/* ===================================================================== */}
      {previewRelato && (
        <div className="gac-rel-modal-overlay" onClick={() => setPreviewRelato(null)}>
          <div
            className="gac-rel-modal-card"
            style={{ maxWidth: '820px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="gac-rel-modal-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span className={`status-badge ${previewRelato.estado}`}>
                  {STATUS_LABELS[previewRelato.estado] || previewRelato.estado}
                </span>
                <span className="gac-rel-pill category">{previewRelato.categoria}</span>
                {previewRelato.destacado && (
                  <span className="gac-rel-pill featured">⭐ Destacado</span>
                )}
              </div>
              <button
                type="button"
                className="btn-action"
                onClick={() => setPreviewRelato(null)}
                aria-label="Cerrar previsualización"
              >
                <X size={16} />
              </button>
            </div>

            <div className="gac-rel-modal-body" style={{ padding: 0 }}>
              {/* Hero simulado */}
              <div
                style={{
                  minHeight: '260px',
                  position: 'relative',
                  backgroundImage: `url(${
                    previewRelato.imagen_url ||
                    'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80'
                  })`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                  display: 'flex',
                  alignItems: 'flex-end',
                  padding: '28px 24px',
                  color: '#ffffff',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background:
                      'linear-gradient(to top, rgba(7, 45, 38, 0.92) 0%, rgba(7, 45, 38, 0.45) 60%, rgba(0,0,0,0.25) 100%)',
                  }}
                />
                <div style={{ position: 'relative', zIndex: 2, maxWidth: '720px' }}>
                  <h2 style={{ margin: '0 0 10px', color: '#ffffff', fontSize: '1.65rem', lineHeight: 1.25 }}>
                    {previewRelato.titulo}
                  </h2>
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '14px',
                      fontSize: '0.86rem',
                      color: 'rgba(255,255,255,0.9)',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <User size={15} /> {previewRelato.autor}
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <MapPin size={15} /> {previewRelato.ubicacion}
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <Calendar size={15} /> {formatDisplayDate(previewRelato.fecha)}
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <Clock size={15} /> {previewRelato.tiempo_lectura_min} min de lectura
                    </span>
                  </div>
                </div>
              </div>

              <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
                {previewRelato.hook && (
                  <p
                    style={{
                      margin: 0,
                      fontSize: '1.04rem',
                      fontStyle: 'italic',
                      color: 'var(--primary, #0E5B4C)',
                      fontWeight: 600,
                      lineHeight: 1.55,
                    }}
                  >
                    “{previewRelato.hook}”
                  </p>
                )}

                {previewRelato.datos_clave && (
                  <div
                    style={{
                      background: 'var(--admin-bg, #f8fafc)',
                      borderLeft: '4px solid #0E5B4C',
                      borderRadius: '10px',
                      padding: '16px 18px',
                    }}
                  >
                    <h4 style={{ margin: '0 0 8px', fontSize: '0.96rem', fontWeight: 800 }}>
                      Datos Clave
                    </h4>
                    <p style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: '0.9rem', lineHeight: 1.6 }}>
                      {previewRelato.datos_clave}
                    </p>
                  </div>
                )}

                <div style={{ whiteSpace: 'pre-wrap', fontSize: '0.96rem', lineHeight: 1.75 }}>
                  {previewRelato.contenido || 'Sin contenido redactado.'}
                </div>

                {previewRelato.como_se_cuenta && (
                  <div
                    style={{
                      background: 'var(--admin-bg, #f8fafc)',
                      borderLeft: '4px solid #9FC05A',
                      borderRadius: '10px',
                      padding: '16px 18px',
                    }}
                  >
                    <h4 style={{ margin: '0 0 8px', fontSize: '0.96rem', fontWeight: 800 }}>
                      ¿Cómo se cuenta en terreno?
                    </h4>
                    <p style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: '0.9rem', lineHeight: 1.6 }}>
                      {previewRelato.como_se_cuenta}
                    </p>
                  </div>
                )}

                {previewRelato.galeria_urls && previewRelato.galeria_urls.length > 0 && (
                  <div>
                    <h4 style={{ margin: '0 0 10px', fontSize: '0.96rem', fontWeight: 800 }}>
                      Galería del Relato ({previewRelato.galeria_urls.length})
                    </h4>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
                        gap: '10px',
                      }}
                    >
                      {previewRelato.galeria_urls.map((url, idx) => (
                        <img
                          key={idx}
                          src={url}
                          alt={`Galería ${idx + 1}`}
                          style={{
                            width: '100%',
                            height: '130px',
                            objectFit: 'cover',
                            borderRadius: '10px',
                          }}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {previewRelato.observacion_admin && (
                  <div
                    style={{
                      background: '#fffbeb',
                      border: '1px solid #fde68a',
                      borderRadius: '10px',
                      padding: '12px 15px',
                      color: '#92400e',
                      fontSize: '0.84rem',
                    }}
                  >
                    <strong>Nota Editorial Interna:</strong> {previewRelato.observacion_admin}
                  </div>
                )}

                <div style={{ borderTop: '1px solid var(--border, #e2e8f0)', paddingTop: '16px' }}>
                  <h4 style={{ margin: '0 0 10px', fontSize: '0.96rem', fontWeight: 800 }}>
                    Comentarios en este Relato ({(commentsByRelatoId.get(String(previewRelato.id)) || []).length})
                  </h4>
                  {(commentsByRelatoId.get(String(previewRelato.id)) || []).length === 0 ? (
                    <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted, #64748b)' }}>
                      No hay comentarios registrados todavía.
                    </p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {(commentsByRelatoId.get(String(previewRelato.id)) || []).map((c) => (
                        <div
                          key={c.id}
                          style={{
                            padding: '10px 12px',
                            borderRadius: '9px',
                            background: 'var(--admin-bg, #f8fafc)',
                            border: '1px solid var(--border, #e2e8f0)',
                            fontSize: '0.85rem',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', marginBottom: '4px' }}>
                            <strong>{c.usuario_nombre}</strong>
                            <span className={`status-badge ${c.estado}`}>{c.estado}</span>
                          </div>
                          <div style={{ color: 'var(--text-muted, #475569)' }}>{c.texto}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="gac-rel-modal-foot">
              <a
                href={`/relatos/${previewRelato.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="gac-rel-btn-secondary"
                style={{ textDecoration: 'none' }}
              >
                <ExternalLink size={14} /> Abrir Vista Pública (/relatos/{previewRelato.id})
              </a>
              <button
                type="button"
                className="gac-rel-btn-primary"
                onClick={() => {
                  const target = previewRelato;
                  setPreviewRelato(null);
                  handleOpenEditModal(target);
                }}
              >
                <Edit3 size={14} /> Editar este Relato
              </button>
              <button
                type="button"
                className="btn-cancel"
                style={{ padding: '8px 15px', cursor: 'pointer' }}
                onClick={() => setPreviewRelato(null)}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 3: ENVIAR CORRECCIÓN / AVISO AL AUTOR                           */}
      {/* ===================================================================== */}
      {correctionModal && (
        <div
          className="gac-rel-modal-overlay"
          onClick={() => !busyAction && setCorrectionModal(null)}
        >
          <div
            className="gac-rel-modal-card"
            style={{ maxWidth: '620px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="gac-rel-modal-head">
              <div>
                <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 800 }}>
                  Enviar Corrección o Aviso al Autor
                </h3>
                <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--text-muted, #64748b)' }}>
                  Relato: <strong>{correctionModal.relato.titulo}</strong>
                </p>
              </div>
              <button
                type="button"
                className="btn-action"
                onClick={() => setCorrectionModal(null)}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSendCorrectionNotice}>
              <div className="gac-rel-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div className="form-group">
                  <label>Vincular a Guía / Estudiante (para Chat Interno)</label>
                  <select
                    className="form-control"
                    value={correctionModal.guideId}
                    onChange={(e) => {
                      const found = guideRoster.all.find(
                        (g) => String(g.id) === String(e.target.value)
                      );
                      setCorrectionModal((prev) => ({
                        ...prev,
                        guideId: e.target.value,
                        email: found?.email || prev.email,
                        sendChat: Boolean(found),
                        sendEmail: Boolean(found?.email || prev.email),
                      }));
                    }}
                  >
                    <option value="">-- Sin vínculo a guía de la red --</option>
                    {guideRoster.all.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>Correo Electrónico del Autor (opcional)</label>
                  <input
                    type="email"
                    className="form-control"
                    value={correctionModal.email}
                    onChange={(e) =>
                      setCorrectionModal((prev) => ({ ...prev, email: e.target.value }))
                    }
                    placeholder="autor@ejemplo.cl"
                  />
                </div>

                <div className="form-group">
                  <label>Actualizar Estado del Relato al Enviar</label>
                  <select
                    className="form-control"
                    value={correctionModal.targetStatus}
                    onChange={(e) =>
                      setCorrectionModal((prev) => ({ ...prev, targetStatus: e.target.value }))
                    }
                  >
                    <option value="correccion">Mover a "En Corrección"</option>
                    <option value="pendiente">Dejar en "Pendiente"</option>
                    <option value="pausado">Pausar Relato</option>
                    <option value="aprobado">Mantener / Aprobar</option>
                    <option value="mantener">No cambiar estado actual ({correctionModal.relato.estado})</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Mensaje de Corrección / Observación Editorial *</label>
                  <textarea
                    className="form-control"
                    rows={5}
                    required
                    value={correctionModal.message}
                    onChange={(e) =>
                      setCorrectionModal((prev) => ({ ...prev, message: e.target.value }))
                    }
                  />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '12px', borderRadius: '10px', background: 'var(--admin-bg, #f8fafc)', border: '1px solid var(--border, #e2e8f0)' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.84rem', fontWeight: 700 }}>
                    <input
                      type="checkbox"
                      checked={Boolean(correctionModal.sendChat)}
                      disabled={!correctionModal.guideId}
                      onChange={(e) =>
                        setCorrectionModal((prev) => ({ ...prev, sendChat: e.target.checked }))
                      }
                    />
                    <MessageCircle size={15} color="#0E5B4C" />
                    Enviar por Chat Interno de la plataforma
                    {!correctionModal.guideId && (
                      <span style={{ fontWeight: 400, color: 'var(--text-muted, #64748b)' }}>
                        (selecciona un guía arriba)
                      </span>
                    )}
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.84rem', fontWeight: 700 }}>
                    <input
                      type="checkbox"
                      checked={Boolean(correctionModal.sendEmail)}
                      disabled={!correctionModal.email}
                      onChange={(e) =>
                        setCorrectionModal((prev) => ({ ...prev, sendEmail: e.target.checked }))
                      }
                    />
                    <Mail size={15} color="#0284c7" />
                    Enviar por Correo Electrónico Transaccional
                  </label>
                </div>
              </div>

              <div className="gac-rel-modal-foot">
                {correctionModal.guideId && typeof openFinanzasSupportChat === 'function' && (
                  <button
                    type="button"
                    className="gac-rel-btn-secondary"
                    onClick={() => {
                      const g = guideRoster.all.find(
                        (item) => String(item.id) === String(correctionModal.guideId)
                      );
                      if (g) {
                        setCorrectionModal(null);
                        openFinanzasSupportChat({
                          actorTipo: g.actorTipo,
                          actorId: g.id,
                          actorNombre: g.fullName,
                          filter: 'soporte_guia',
                        });
                      }
                    }}
                  >
                    <MessageCircle size={14} /> Abrir Chat en Mensajería
                  </button>
                )}
                <button
                  type="button"
                  className="btn-cancel"
                  style={{ padding: '8px 15px', cursor: 'pointer' }}
                  onClick={() => setCorrectionModal(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="gac-rel-btn-primary" disabled={busyAction}>
                  <Send size={14} /> {busyAction ? 'Enviando...' : 'Guardar y Enviar Aviso'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 4: PUBLICAR COMENTARIO / RESPUESTA OFICIAL                      */}
      {/* ===================================================================== */}
      {officialCommentModal && (
        <div
          className="gac-rel-modal-overlay"
          onClick={() => !busyAction && setOfficialCommentModal(null)}
        >
          <div
            className="gac-rel-modal-card"
            style={{ maxWidth: '560px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="gac-rel-modal-head">
              <div>
                <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 800 }}>
                  Publicar Comentario / Respuesta Editorial
                </h3>
                <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--text-muted, #64748b)' }}>
                  Se publicará inmediatamente con estado aprobado en el relato seleccionado.
                </p>
              </div>
              <button
                type="button"
                className="btn-action"
                onClick={() => setOfficialCommentModal(null)}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handlePublishOfficialComment}>
              <div className="gac-rel-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div className="form-group">
                  <label>Relato Destino *</label>
                  <select
                    className="form-control"
                    required
                    value={officialCommentModal.relato_id}
                    onChange={(e) =>
                      setOfficialCommentModal((prev) => ({ ...prev, relato_id: e.target.value }))
                    }
                  >
                    <option value="">Selecciona un relato...</option>
                    {enrichedRelatos.map((r) => (
                      <option key={r.id} value={String(r.id)}>
                        {r.titulo} ({STATUS_LABELS[r.estado] || r.estado})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>Nombre Público del Remitente *</label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    value={officialCommentModal.usuario_nombre}
                    onChange={(e) =>
                      setOfficialCommentModal((prev) => ({
                        ...prev,
                        usuario_nombre: e.target.value,
                      }))
                    }
                  />
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '6px' }}>
                    {EDITORIAL_COMMENT_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        className="gac-rel-pill"
                        style={{ cursor: 'pointer' }}
                        onClick={() =>
                          setOfficialCommentModal((prev) => ({ ...prev, usuario_nombre: preset }))
                        }
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="form-group">
                  <label>Texto del Comentario o Respuesta *</label>
                  <textarea
                    className="form-control"
                    rows={4}
                    required
                    value={officialCommentModal.texto}
                    onChange={(e) =>
                      setOfficialCommentModal((prev) => ({ ...prev, texto: e.target.value }))
                    }
                    placeholder="Escribe una respuesta oficial, agradecimiento o contexto adicional para la comunidad..."
                  />
                </div>
              </div>

              <div className="gac-rel-modal-foot">
                <button
                  type="button"
                  className="btn-cancel"
                  style={{ padding: '8px 15px', cursor: 'pointer' }}
                  onClick={() => setOfficialCommentModal(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="gac-rel-btn-primary" disabled={busyAction}>
                  <Send size={14} /> {busyAction ? 'Publicando...' : 'Publicar Comentario'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 5: CONFIRMACIÓN ÚNICA PARA ELIMINACIÓN / LIMPIEZA               */}
      {/* ===================================================================== */}
      {confirmModal && (
        <div
          className="gac-rel-modal-overlay"
          onClick={() => !busyAction && setConfirmModal(null)}
        >
          <div
            className="gac-rel-modal-card"
            style={{ maxWidth: '450px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="gac-rel-modal-head">
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>
                {confirmModal.title}
              </h3>
              <button
                type="button"
                className="btn-action"
                onClick={() => setConfirmModal(null)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="gac-rel-modal-body">
              <p style={{ margin: 0, fontSize: '0.92rem', lineHeight: 1.55 }}>
                {confirmModal.message}
              </p>
            </div>
            <div className="gac-rel-modal-foot">
              <button
                type="button"
                className="btn-cancel"
                style={{ padding: '8px 15px', cursor: 'pointer' }}
                disabled={busyAction}
                onClick={() => setConfirmModal(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="gac-rel-btn-primary"
                style={confirmModal.danger ? { background: '#dc2626' } : undefined}
                disabled={busyAction}
                onClick={confirmModal.onConfirm}
              >
                {busyAction ? 'Procesando...' : confirmModal.confirmLabel || 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminRelatosSection;
