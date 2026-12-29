import React, { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '../services/supabase';
import { recordChatBypassAlert, updateChatLastMessage } from '../services/chatService';
import {
  Send,
  X,
  MessageCircle,
  ChevronDown,
  Paperclip,
  FileText,
  Download,
  Check,
  CheckCheck,
  AlertCircle,
  RotateCcw,
  Wifi,
  WifiOff,
} from 'lucide-react';
import './ChatWindow.css';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'gif',
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'txt',
]);

/**
 * ChatWindow — Panel de chat en tiempo real (Supabase Realtime) con adjuntos,
 * confirmación de lectura, envío optimista con reintento y estado de conexión.
 *
 * Props:
 *   chatId       {string}  UUID del chat
 *   autorTipo    {string}  'empresa' | 'guia' | 'admin'
 *   autorNombre  {string}  Nombre para mostrar en los mensajes
 *   titulo       {string}  Título del panel (ej: "Chat con Empresa XYZ")
 *   subtitulo    {string}  Subtítulo opcional (ej: "Tour Villarrica — 15 jul")
 *   onClose      {func}    Callback opcional para cerrar el panel
 *   onReadUpdate {func}    Callback opcional tras marcar mensajes como leídos
 */
function buildDemoSeedMessages(chatId, titulo, subtitulo, currentAutorTipo) {
  const now = Date.now();
  const isSupport = String(chatId).includes('soporte');
  if (isSupport) {
    return [
      {
        id: `${chatId}-seed-1`,
        chat_id: chatId,
        autor_tipo: currentAutorTipo === 'admin' ? 'empresa' : 'admin',
        autor_nombre: 'Equipo Operaciones Guía a la Carta',
        contenido:
          '¡Hola! Bienvenido al canal directo de Soporte y Coordinación. Aquí puedes resolver dudas sobre asignaciones, órdenes de servicio o facturación SII.',
        leido_empresa: true,
        leido_guia: true,
        leido_admin: true,
        created_at: new Date(now - 3600 * 1000).toISOString(),
      },
      {
        id: `${chatId}-seed-2`,
        chat_id: chatId,
        autor_tipo: currentAutorTipo,
        autor_nombre: currentAutorTipo === 'empresa' ? 'Coordinación Agencia' : 'Usuario',
        contenido:
          'Hola equipo, estamos revisando los detalles operativos de nuestras próximas reservas en el portal.',
        leido_empresa: true,
        leido_guia: true,
        leido_admin: true,
        created_at: new Date(now - 1800 * 1000).toISOString(),
      },
      {
        id: `${chatId}-seed-3`,
        chat_id: chatId,
        autor_tipo: currentAutorTipo === 'admin' ? 'empresa' : 'admin',
        autor_nombre: 'Equipo Operaciones Guía a la Carta',
        contenido:
          'Perfecto, quedamos atentos en línea. Puedes escribir o adjuntar documentos operativos cuando lo necesites.',
        leido_empresa: true,
        leido_guia: true,
        leido_admin: true,
        created_at: new Date(now - 600 * 1000).toISOString(),
      },
    ];
  }

  const peerType = currentAutorTipo === 'empresa' ? 'guia' : 'empresa';
  const peerName = titulo || (peerType === 'guia' ? 'Guía Certificado' : 'Agencia B2B');
  return [
    {
      id: `${chatId}-seed-1`,
      chat_id: chatId,
      autor_tipo: peerType,
      autor_nombre: peerName,
      contenido: `¡Hola! Ya tengo revisada la Orden de Servicio${subtitulo ? ` (${subtitulo})` : ''}. Confirmo disponibilidad y equipo listo.`,
      leido_empresa: true,
      leido_guia: true,
      leido_admin: true,
      created_at: new Date(now - 2700 * 1000).toISOString(),
    },
    {
      id: `${chatId}-seed-2`,
      chat_id: chatId,
      autor_tipo: currentAutorTipo,
      autor_nombre: currentAutorTipo === 'empresa' ? 'Coordinación Agencia' : 'Guía',
      contenido: 'Excelente, ¿nos confirmas por favor el punto de encuentro 15 minutos antes de la hora de citación?',
      leido_empresa: true,
      leido_guia: true,
      leido_admin: true,
      created_at: new Date(now - 1200 * 1000).toISOString(),
    },
    {
      id: `${chatId}-seed-3`,
      chat_id: chatId,
      autor_tipo: peerType,
      autor_nombre: peerName,
      contenido: 'Confirmado, estaré en el lobby principal con mi credencial oficial Guía a la Carta 15 minutos antes.',
      leido_empresa: true,
      leido_guia: true,
      leido_admin: true,
      created_at: new Date(now - 300 * 1000).toISOString(),
    },
  ];
}

const ChatWindow = ({
  chatId,
  autorTipo,
  autorNombre,
  titulo,
  subtitulo,
  onClose,
  onReadUpdate,
}) => {
  const [mensajes, setMensajes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');
  const [realtimeStatus, setRealtimeStatus] = useState('connecting'); // 'connecting' | 'connected' | 'reconnecting' | 'error'
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const [unreadBelow, setUnreadBelow] = useState(0);

  const bottomRef = useRef(null);
  const bodyRef = useRef(null);
  const channelRef = useRef(null);
  const fileInputRef = useRef(null);
  const isNearBottomRef = useRef(true);

  const normalizedAutorTipo =
    autorTipo === 'empresa' || autorTipo === 'admin' ? autorTipo : 'guia';
  const isDemoChat =
    String(chatId || '').startsWith('demo-') ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(chatId || ''));

  const getReadField = useCallback(() => {
    if (normalizedAutorTipo === 'empresa') return 'leido_empresa';
    if (normalizedAutorTipo === 'admin') return 'leido_admin';
    return 'leido_guia';
  }, [normalizedAutorTipo]);

  const scrollToBottom = useCallback((behavior = 'smooth') => {
    const el = bodyRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior });
    }
    setUnreadBelow(0);
    setShowScrollBtn(false);
    isNearBottomRef.current = true;
  }, []);

  const marcarLeidos = useCallback(
    async (msgs) => {
      if (!msgs || msgs.length === 0) return;
      const campo = getReadField();
      const noLeidos = msgs
        .filter((m) => !m._temp && m.autor_tipo !== normalizedAutorTipo && !m[campo])
        .map((m) => m.id);
      if (noLeidos.length === 0) return;

      const { error } = await supabase
        .from('chat_mensajes')
        .update({ [campo]: true })
        .in('id', noLeidos);

      if (!error) {
        setMensajes((prev) =>
          prev.map((m) => (noLeidos.includes(m.id) ? { ...m, [campo]: true } : m))
        );
        if (onReadUpdate) onReadUpdate(chatId);
      }
    },
    [chatId, getReadField, normalizedAutorTipo, onReadUpdate]
  );

  const marcarLeidoSingle = useCallback(
    async (msg) => {
      if (!msg || msg.autor_tipo === normalizedAutorTipo) return;
      const campo = getReadField();
      if (msg[campo]) return;

      const { error } = await supabase
        .from('chat_mensajes')
        .update({ [campo]: true })
        .eq('id', msg.id);

      if (!error && onReadUpdate) {
        onReadUpdate(chatId);
      }
    },
    [chatId, getReadField, normalizedAutorTipo, onReadUpdate]
  );

  const loadMessages = useCallback(
    async (silent = false) => {
      if (!chatId) return;
      if (isDemoChat) {
        const storageKey = `gac_demo_chat_msgs_${chatId}`;
        try {
          const raw = localStorage.getItem(storageKey);
          if (raw) {
            setMensajes(JSON.parse(raw));
          } else {
            const seeded = buildDemoSeedMessages(chatId, titulo, subtitulo, normalizedAutorTipo);
            localStorage.setItem(storageKey, JSON.stringify(seeded));
            setMensajes(seeded);
          }
        } catch {
          setMensajes(buildDemoSeedMessages(chatId, titulo, subtitulo, normalizedAutorTipo));
        }
        setRealtimeStatus('connected');
        setErrorBanner('');
        if (!silent) {
          requestAnimationFrame(() => scrollToBottom('auto'));
        }
        return;
      }

      if (!silent) setLoading(true);
      try {
        const { data, error } = await supabase
          .from('chat_mensajes')
          .select('*')
          .eq('chat_id', chatId)
          .order('created_at', { ascending: true });

        if (error) throw error;

        const loaded = data || [];
        setMensajes((prev) => {
          const failedOptimistic = prev.filter((m) => m._status === 'error');
          if (failedOptimistic.length === 0) return loaded;
          return [...loaded, ...failedOptimistic];
        });
        setErrorBanner('');
        await marcarLeidos(loaded);

        if (!silent) {
          requestAnimationFrame(() => scrollToBottom('auto'));
        }
      } catch (err) {
        console.error('Error cargando mensajes:', err);
        try {
          const fallbackRaw = localStorage.getItem(`gac_demo_chat_msgs_${chatId}`);
          if (fallbackRaw) {
            setMensajes(JSON.parse(fallbackRaw));
            setErrorBanner('');
          } else {
            setErrorBanner('No se pudieron cargar los mensajes. Verifica tu conexión.');
          }
        } catch {
          setErrorBanner('No se pudieron cargar los mensajes. Verifica tu conexión.');
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [chatId, isDemoChat, marcarLeidos, normalizedAutorTipo, scrollToBottom, subtitulo, titulo]
  );

  // Carga inicial + Suscripción Realtime (INSERT + UPDATE) + Evento local + Re-sincronización al recuperar foco
  useEffect(() => {
    if (!chatId) {
      setMensajes([]);
      return;
    }

    setMensajes([]);
    setErrorBanner('');
    setRealtimeStatus(isDemoChat ? 'connected' : 'connecting');
    isNearBottomRef.current = true;
    loadMessages(false);

    const handleCustomMessageSent = (e) => {
      if (String(e?.detail?.chatId || '') === String(chatId)) {
        loadMessages(true);
        requestAnimationFrame(() => scrollToBottom('smooth'));
      }
    };
    window.addEventListener('gac_chat_message_sent', handleCustomMessageSent);

    if (isDemoChat) {
      return () => {
        window.removeEventListener('gac_chat_message_sent', handleCustomMessageSent);
      };
    }

    const channel = supabase
      .channel(`chat-${chatId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'chat_mensajes', filter: `chat_id=eq.${chatId}` },
        (payload) => {
          const incoming = payload.new;
          setMensajes((prev) => {
            if (prev.some((m) => m.id === incoming.id)) return prev;
            return [...prev, incoming];
          });

          if (incoming.autor_tipo !== normalizedAutorTipo) {
            marcarLeidoSingle(incoming);
          }

          if (isNearBottomRef.current || incoming.autor_tipo === normalizedAutorTipo) {
            requestAnimationFrame(() => scrollToBottom('smooth'));
          } else {
            setUnreadBelow((c) => c + 1);
            setShowScrollBtn(true);
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'chat_mensajes', filter: `chat_id=eq.${chatId}` },
        (payload) => {
          const updated = payload.new;
          setMensajes((prev) =>
            prev.map((m) => (m.id === updated.id ? { ...m, ...updated } : m))
          );
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setRealtimeStatus('connected');
        } else if (status === 'TIMED_OUT' || status === 'CLOSED') {
          setRealtimeStatus('reconnecting');
        } else if (status === 'CHANNEL_ERROR') {
          setRealtimeStatus('error');
        }
      });

    channelRef.current = channel;

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        loadMessages(true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('gac_chat_message_sent', handleCustomMessageSent);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [chatId, isDemoChat, loadMessages, marcarLeidoSingle, normalizedAutorTipo, scrollToBottom]);

  const handleScroll = () => {
    if (!bodyRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = bodyRef.current;
    const distanceFromBottom = scrollHeight - scrollTop - clientHeight;
    const nearBottom = distanceFromBottom <= 120;
    isNearBottomRef.current = nearBottom;
    setShowScrollBtn(!nearBottom);
    if (nearBottom && unreadBelow > 0) {
      setUnreadBelow(0);
    }
  };

  const dispatchMessage = async (texto, existingTempId = null) => {
    const tempId = existingTempId || `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const optimisticMsg = {
      id: tempId,
      _temp: true,
      _status: 'sending',
      chat_id: chatId,
      autor_tipo: normalizedAutorTipo,
      autor_nombre: autorNombre || 'Usuario',
      contenido: texto,
      leido_empresa: normalizedAutorTipo === 'empresa',
      leido_guia: normalizedAutorTipo === 'guia',
      leido_admin: normalizedAutorTipo === 'admin',
      created_at: new Date().toISOString(),
    };

    if (existingTempId) {
      setMensajes((prev) =>
        prev.map((m) => (m.id === existingTempId ? { ...m, _status: 'sending' } : m))
      );
    } else {
      setMensajes((prev) => [...prev, optimisticMsg]);
      requestAnimationFrame(() => scrollToBottom('smooth'));
    }

    if (isDemoChat) {
      const demoSaved = {
        ...optimisticMsg,
        id: `demo-msg-${Date.now()}`,
        _temp: false,
        _status: 'sent',
      };
      setMensajes((prev) => {
        const next = existingTempId
          ? prev.map((m) => (m.id === existingTempId ? demoSaved : m))
          : [...prev.filter((m) => m.id !== tempId), demoSaved];
        try {
          localStorage.setItem(`gac_demo_chat_msgs_${chatId}`, JSON.stringify(next));
        } catch {
          // ignorar cuota
        }
        return next;
      });
      setErrorBanner('');
      updateChatLastMessage(chatId, texto);
      recordChatBypassAlert({
        chatId,
        autorTipo: normalizedAutorTipo,
        autorNombre: autorNombre || 'Usuario',
        tituloChat: titulo,
        contenido: texto,
      });
      return;
    }

    const dbPayload = {
      chat_id: chatId,
      autor_tipo: normalizedAutorTipo,
      autor_nombre: autorNombre || 'Usuario',
      contenido: texto,
      leido_empresa: normalizedAutorTipo === 'empresa',
      leido_guia: normalizedAutorTipo === 'guia',
      leido_admin: normalizedAutorTipo === 'admin',
    };

    try {
      const { data, error } = await supabase
        .from('chat_mensajes')
        .insert(dbPayload)
        .select('*')
        .single();

      if (error) throw error;

      setMensajes((prev) => {
        const withoutTemp = prev.filter((m) => m.id !== tempId);
        if (withoutTemp.some((m) => m.id === data.id)) return withoutTemp;
        return [...withoutTemp, data];
      });
      setErrorBanner('');

      // Tareas secundarias en paralelo sin bloquear al usuario
      updateChatLastMessage(chatId, texto);
      recordChatBypassAlert({
        chatId,
        autorTipo: normalizedAutorTipo,
        autorNombre: autorNombre || 'Usuario',
        tituloChat: titulo,
        contenido: texto,
      });
    } catch (err) {
      console.error('Error enviando mensaje:', err);
      setMensajes((prev) =>
        prev.map((m) => (m.id === tempId ? { ...m, _status: 'error' } : m))
      );
      setErrorBanner('No se pudo enviar el mensaje. Puedes reintentar desde la burbuja.');
    }
  };

  const handleSend = async (e) => {
    if (e) e.preventDefault();
    const texto = input.trim();
    if (!texto || sending || !chatId) return;

    setSending(true);
    setInput('');
    await dispatchMessage(texto);
    setSending(false);
  };

  // Subir archivos e imágenes al Storage con validación MIME/tamaño y rollback
  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || uploading || !chatId) return;

    setErrorBanner('');
    const fileExt = (file.name.split('.').pop() || '').toLowerCase();

    if (!ALLOWED_EXTENSIONS.has(fileExt)) {
      setErrorBanner(
        `Formato .${fileExt || '?'} no permitido. Usa imágenes (JPG, PNG, WEBP, GIF), PDF, Word, Excel o TXT.`
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setErrorBanner('El archivo supera el máximo permitido de 10 MB.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setUploading(true);
    try {
      const safeName = file.name.replace(/[:[\]]/g, '_');
      const randomKey = `${Date.now()}-${Math.random().toString(36).substring(2, 10)}`;
      const filePath = `chat_adjuntos/${chatId}/${randomKey}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('documentos')
        .upload(filePath, file, { contentType: file.type || undefined });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage.from('documentos').getPublicUrl(filePath);
      const fileUrl = urlData.publicUrl;
      const adjuntoMeta = `[archivo:${fileUrl}:${safeName}]`;

      await dispatchMessage(adjuntoMeta);
    } catch (err) {
      console.error('Error al subir archivo:', err);
      setErrorBanner('Error al subir el archivo adjunto. Inténtalo de nuevo.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const formatTime = (ts) => {
    if (!ts) return '';
    const d = new Date(ts);
    return d.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
  };

  const formatDate = (ts) => {
    if (!ts) return '';
    const d = new Date(ts);
    const hoy = new Date();
    if (d.toDateString() === hoy.toDateString()) return 'Hoy';
    const ayer = new Date();
    ayer.setDate(ayer.getDate() - 1);
    if (d.toDateString() === ayer.toDateString()) return 'Ayer';
    return d.toLocaleDateString('es-CL', { day: 'numeric', month: 'short' });
  };

  const getMsgGroups = () => {
    const groups = [];
    let lastDate = null;
    mensajes.forEach((m) => {
      const fecha = new Date(m.created_at).toDateString();
      if (fecha !== lastDate) {
        groups.push({ type: 'separator', fecha: m.created_at, id: `sep-${m.id}` });
        lastDate = fecha;
      }
      groups.push({ type: 'message', data: m });
    });
    return groups;
  };

  const getAutorColor = (tipo) => {
    if (tipo === 'empresa') return 'var(--chat-empresa)';
    if (tipo === 'guia') return 'var(--chat-guia)';
    return 'var(--chat-admin)';
  };

  const isOwnMessage = (msg) => msg.autor_tipo === normalizedAutorTipo;

  const isMessageReadByOther = (msg) => {
    if (normalizedAutorTipo === 'empresa') return Boolean(msg.leido_guia || msg.leido_admin);
    if (normalizedAutorTipo === 'guia') return Boolean(msg.leido_empresa || msg.leido_admin);
    return Boolean(msg.leido_empresa || msg.leido_guia);
  };

  const renderMessageContent = (contenido) => {
    const str = String(contenido || '');
    const match = str.match(/^\[archivo:(https?:\/\/[^\]\s]+):([^\]]+)\]$/);

    if (match) {
      const url = match[1];
      const nombre = match[2];
      const ext = (nombre.split('.').pop() || '').toLowerCase();
      const esImagen = ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext);

      if (esImagen) {
        return (
          <div className="chat-attachment-image">
            <a href={url} target="_blank" rel="noopener noreferrer">
              <img
                src={url}
                alt={nombre}
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            </a>
            <span className="chat-attachment-caption">{nombre}</span>
          </div>
        );
      }

      return (
        <div className="chat-attachment-file">
          <FileText size={20} className="chat-attachment-icon" />
          <div className="chat-attachment-meta">
            <p>{nombre}</p>
          </div>
          <a
            href={url}
            download={nombre}
            target="_blank"
            rel="noopener noreferrer"
            className="chat-attachment-download"
            title="Descargar"
          >
            <Download size={14} />
          </a>
        </div>
      );
    }

    return <div className="chat-bubble-text">{str}</div>;
  };

  const statusMeta =
    realtimeStatus === 'connected'
      ? { label: 'En línea', cls: 'connected' }
      : realtimeStatus === 'reconnecting'
        ? { label: 'Reconectando...', cls: 'reconnecting' }
        : realtimeStatus === 'error'
          ? { label: 'Sin Realtime', cls: 'error' }
          : { label: 'Conectando...', cls: 'connecting' };

  return (
    <div className="chat-window" role="dialog" aria-label="Chat en tiempo real">
      {/* Header */}
      <div className="chat-header">
        <div className="chat-header-info">
          <div className="chat-avatar">
            <MessageCircle size={18} />
          </div>
          <div className="chat-header-text">
            <div className="chat-title">{titulo || 'Conversación'}</div>
            {subtitulo && <div className="chat-subtitle">{subtitulo}</div>}
          </div>
        </div>
        <div className="chat-header-actions">
          <span className={`chat-status-pill ${statusMeta.cls}`} title={`Estado: ${statusMeta.label}`}>
            {realtimeStatus === 'error' ? <WifiOff size={11} /> : <Wifi size={11} />}
            <span>{statusMeta.label}</span>
          </span>
          {onClose && (
            <button
              type="button"
              className="chat-close-btn"
              onClick={onClose}
              aria-label="Cerrar chat"
            >
              <X size={18} />
            </button>
          )}
        </div>
      </div>

      {/* Banner de errores */}
      {errorBanner && (
        <div className="chat-error-banner" role="alert">
          <AlertCircle size={15} />
          <span>{errorBanner}</span>
          <button
            type="button"
            className="chat-error-dismiss"
            onClick={() => setErrorBanner('')}
            aria-label="Cerrar aviso"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Body */}
      <div className="chat-body" ref={bodyRef} onScroll={handleScroll}>
        {loading && (
          <div className="chat-empty">
            <div className="spinner-mini" />
            <p>Cargando conversación...</p>
          </div>
        )}

        {!loading && mensajes.length === 0 && (
          <div className="chat-empty">
            <MessageCircle size={32} />
            <p>Sé el primero en enviar un mensaje</p>
            <span>Los mensajes y adjuntos quedan respaldados en la plataforma</span>
          </div>
        )}

        {!loading &&
          getMsgGroups().map((item) => {
            if (item.type === 'separator') {
              return (
                <div key={item.id} className="chat-date-separator">
                  <span>{formatDate(item.fecha)}</span>
                </div>
              );
            }

            const msg = item.data;
            const esPropio = isOwnMessage(msg);
            const leido = esPropio && isMessageReadByOther(msg);

            return (
              <div key={msg.id} className={`chat-msg-row ${esPropio ? 'own' : 'other'}`}>
                {!esPropio && (
                  <div
                    className="chat-msg-avatar"
                    style={{ background: getAutorColor(msg.autor_tipo) }}
                    title={msg.autor_nombre}
                  >
                    {(msg.autor_nombre || '?')[0].toUpperCase()}
                  </div>
                )}
                <div
                  className={`chat-bubble ${esPropio ? 'own' : 'other'} ${
                    msg._status === 'error' ? 'failed' : ''
                  }`}
                >
                  {!esPropio && (
                    <span
                      className="chat-bubble-author"
                      style={{ color: getAutorColor(msg.autor_tipo) }}
                    >
                      {msg.autor_nombre}
                      <span className="chat-bubble-role">
                        {msg.autor_tipo === 'empresa'
                          ? ' · Empresa'
                          : msg.autor_tipo === 'admin'
                            ? ' · Admin'
                            : ' · Guía'}
                      </span>
                    </span>
                  )}

                  {renderMessageContent(msg.contenido)}

                  <div className="chat-bubble-meta">
                    <span className="chat-bubble-time">{formatTime(msg.created_at)}</span>
                    {esPropio && (
                      <span
                        className={`chat-read-tick ${leido ? 'read' : ''}`}
                        title={
                          msg._status === 'error'
                            ? 'Error al enviar'
                            : msg._status === 'sending'
                              ? 'Enviando...'
                              : leido
                                ? 'Leído'
                                : 'Enviado'
                        }
                      >
                        {msg._status === 'error' ? (
                          <button
                            type="button"
                            className="chat-retry-btn"
                            onClick={() => dispatchMessage(msg.contenido, msg.id)}
                          >
                            <RotateCcw size={11} /> Reintentar
                          </button>
                        ) : msg._status === 'sending' ? (
                          '···'
                        ) : leido ? (
                          <CheckCheck size={13} />
                        ) : (
                          <Check size={13} />
                        )}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

        <div ref={bottomRef} />
      </div>

      {/* Botón scroll to bottom */}
      {showScrollBtn && (
        <button
          type="button"
          className="chat-scroll-btn"
          onClick={() => scrollToBottom('smooth')}
          aria-label="Ir al final"
        >
          <ChevronDown size={18} />
          {unreadBelow > 0 && <span className="chat-scroll-badge">{unreadBelow}</span>}
        </button>
      )}

      {/* Footer / Input */}
      <form className="chat-footer" onSubmit={handleSend}>
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileUpload}
          accept=".jpg,.jpeg,.png,.webp,.gif,.pdf,.doc,.docx,.xls,.xlsx,.txt"
          style={{ display: 'none' }}
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="chat-attach-btn"
          disabled={uploading || sending || !chatId}
          title={uploading ? 'Subiendo archivo...' : 'Adjuntar archivo o imagen (máx. 10 MB)'}
        >
          {uploading ? <div className="spinner-mini" /> : <Paperclip size={18} />}
        </button>

        <input
          className="chat-input"
          type="text"
          placeholder={chatId ? 'Escribe un mensaje...' : 'Selecciona una conversación'}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={sending || uploading || !chatId}
          maxLength={1000}
          autoComplete="off"
        />
        <button
          className="chat-send-btn"
          type="submit"
          disabled={!input.trim() || sending || uploading || !chatId}
          aria-label="Enviar mensaje"
        >
          <Send size={18} />
        </button>
      </form>
    </div>
  );
};

export default ChatWindow;
