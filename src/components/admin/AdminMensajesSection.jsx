import React from 'react';
import {
  ArrowLeft,
  MessageCircle,
  Plus,
  Bell,
  RefreshCw,
  Search,
  X as CloseIcon,
  Trash2,
} from 'lucide-react';
import ChatWindow from '../ChatWindow';
import {
  seedDemoChatSecurityAlerts,
  clearDemoChatSecurityAlerts,
  resolveChatSecurityAlert,
  sendAdminChatMessage,
} from '../../services/chatService';

const AdminMensajesSection = React.memo(function AdminMensajesSection(props) {
  const {
    chatAlerts = [],
    setChatAlerts,
    showResolvedChatAlerts = false,
    setShowResolvedChatAlerts,
    adminChatSearch = '',
    setAdminChatSearch,
    adminChats = [],
    adminUnread = {},
    adminChatFilter = 'todas',
    setAdminChatFilter,
    resolveChatParticipantsMeta,
    adminActiveChatId,
    setAdminActiveChatId,
    addToast,
    loading = false,
    handleSendOfficialRadarWarning,
    setNewAdminChatModal,
    setBroadcastChatModal,
    loadAdminChats,
    loadAdminSecurityAlerts,
    handleArchiveAdminChatRoom,
    handleOpenParticipantProfileFromChat,
  } = props.ctx || props;

  const activeAlerts = chatAlerts.filter((a) => !a.resuelta);
  const resolvedAlerts = chatAlerts.filter((a) => a.resuelta);
  const alertsToDisplay = showResolvedChatAlerts ? chatAlerts : activeAlerts;
  const chatsWithAlertIds = new Set(activeAlerts.map((a) => String(a.chat_id || '')).filter(Boolean));
  const hasDemoAlerts = chatAlerts.some((a) => String(a.id || '').startsWith('alert-demo-'));

  const normChatSearch = adminChatSearch.trim().toLowerCase();
  const operacionCount = adminChats.filter((c) => (c.tipo_sala || 'operacion') === 'operacion').length;
  const soporteEmpresaCount = adminChats.filter((c) => c.tipo_sala === 'soporte_empresa').length;
  const soporteGuiaCount = adminChats.filter((c) => c.tipo_sala === 'soporte_guia').length;
  const chatsWithUnreadCount = adminChats.filter((c) => (adminUnread[c.id] || 0) > 0).length;
  const totalUnreadMsgs = Object.values(adminUnread).reduce((acc, n) => acc + Number(n || 0), 0);

  const filteredAdminChats = adminChats.filter((c) => {
    const sala = c.tipo_sala || 'operacion';
    if (adminChatFilter === 'no_leidos' && (adminUnread[c.id] || 0) === 0) return false;
    if (adminChatFilter === 'con_alerta' && !chatsWithAlertIds.has(String(c.id))) return false;
    if (
      ['operacion', 'soporte_empresa', 'soporte_guia'].includes(adminChatFilter) &&
      sala !== adminChatFilter
    ) {
      return false;
    }
    if (!normChatSearch) return true;
    const meta = resolveChatParticipantsMeta(c);
    const haystack = [
      meta.salaLabel,
      meta.resolvedEmpName,
      meta.resolvedGuiaName,
      c.nombre_servicio,
      c.ultimo_mensaje_preview,
      c.fecha_servicio,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(normChatSearch);
  });

  const activeChatObj = adminChats.find((c) => String(c.id) === String(adminActiveChatId)) || null;
  const activeChatMeta = activeChatObj ? resolveChatParticipantsMeta(activeChatObj) : null;

  const quickAdminReplies = [
    {
      id: 'saludo',
      label: '👋 Saludo Soporte',
      text: '¡Hola! Te escribimos desde Administración de Guía a la Carta. ¿En qué podemos apoyarte hoy con tu operación?',
    },
    {
      id: 'docs_sii',
      label: '📋 Solicitar Orden / Boleta SII',
      text: 'Por favor recuerda cargar tu documento tributario (Boleta de Honorarios / Factura SII) y verificar tus datos bancarios en el portal para agilizar la liquidación.',
    },
    {
      id: 'hermeticidad',
      label: '🛡️ Recordar Política Anti-Evasión',
      text: 'Recordatorio: toda coordinación operativa, tarifa y pago debe canalizarse dentro de la plataforma para resguardo contractual y garantía de servicio.',
    },
    {
      id: 'confirmado',
      label: '✅ Confirmar Coordinación',
      text: '✅ Coordinación revisada y respaldada por Administración. Quedamos atentos ante cualquier novedad en terreno.',
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* PANEL DEL RADAR SILENCIOSO ANTI-EVASIÓN */}
      <div style={{ background: '#fff1f2', border: '1.5px solid #fda4af', borderRadius: '16px', padding: '16px 20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
          <div>
            <h4 style={{ margin: 0, color: '#9f1239', fontSize: '1.04rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
              🚨 Radar Silencioso Anti-Evasión de Chat ({activeAlerts.length} activa{activeAlerts.length === 1 ? '' : 's'})
            </h4>
            <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: '#be123c' }}>
              Detecta automáticamente cuando un usuario comparte teléfonos, correos, redes sociales o frases como &ldquo;por fuera / trato directo&rdquo; sin bloquear la conversación.
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <button
              type="button"
              onClick={async () => {
                const updated = await seedDemoChatSecurityAlerts(adminChats);
                setChatAlerts(updated);
                addToast('🧪 Se simularon 2 alertas anti-evasión para probar el Radar.', 'info');
              }}
              style={{
                padding: '6px 11px',
                borderRadius: '8px',
                border: '1px solid #fecdd3',
                background: '#ffffff',
                color: '#9f1239',
                fontSize: '0.77rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              🧪 Simular 2 Alertas de Evasión
            </button>

            {hasDemoAlerts && (
              <button
                type="button"
                onClick={async () => {
                  const updated = await clearDemoChatSecurityAlerts();
                  setChatAlerts(updated);
                  addToast('🧹 Alertas demo eliminadas.', 'info');
                }}
                style={{
                  padding: '6px 11px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  background: '#f8fafc',
                  color: '#475569',
                  fontSize: '0.77rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                🧹 Limpiar Alertas Demo
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowResolvedChatAlerts(!showResolvedChatAlerts)}
              style={{
                padding: '6px 11px',
                borderRadius: '8px',
                border: showResolvedChatAlerts ? '1px solid #9f1239' : '1px solid #fecdd3',
                background: showResolvedChatAlerts ? '#9f1239' : '#fff',
                color: showResolvedChatAlerts ? '#fff' : '#9f1239',
                fontSize: '0.77rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {showResolvedChatAlerts
                ? `Ocultar Resueltas (${resolvedAlerts.length})`
                : `Ver Historial Resueltas (${resolvedAlerts.length})`}
            </button>
          </div>
        </div>

        {alertsToDisplay.length === 0 ? (
          <div style={{ fontSize: '0.84rem', color: '#166534', background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '10px 14px', borderRadius: '10px', fontWeight: 600 }}>
            ✅ Todo en orden: No hay alertas activas de traspaso de contacto directo ni evasión en los chats.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {alertsToDisplay.map((alerta) => (
              <div
                key={alerta.id}
                style={{
                  background: alerta.resuelta ? '#f8fafc' : '#ffffff',
                  border: `1px solid ${alerta.resuelta ? '#cbd5e1' : '#fecdd3'}`,
                  borderRadius: '12px',
                  padding: '12px 14px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '12px',
                  flexWrap: 'wrap',
                  opacity: alerta.resuelta ? 0.85 : 1,
                }}
              >
                <div style={{ flex: '1 1 320px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 800, color: alerta.resuelta ? '#475569' : '#9f1239' }}>
                      {alerta.titulo_chat || 'Conversación'} · {alerta.autor_nombre} ({alerta.autor_tipo})
                    </span>
                    {alerta.resuelta ? (
                      <span style={{ fontSize: '0.7rem', fontWeight: 800, padding: '2px 8px', borderRadius: '999px', background: '#dcfce7', color: '#166534' }}>
                        ✅ Revisada
                      </span>
                    ) : (
                      <span style={{ fontSize: '0.7rem', fontWeight: 800, padding: '2px 8px', borderRadius: '999px', background: '#fee2e2', color: '#b91c1c' }}>
                        🚨 Activa
                      </span>
                    )}
                    {alerta.created_at && (
                      <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                        {new Date(alerta.created_at).toLocaleString('es-CL')}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.88rem', color: '#0f172a', margin: '5px 0', fontStyle: 'italic', background: '#fff1f2', padding: '6px 10px', borderRadius: '8px' }}>
                    &ldquo;{alerta.contenido}&rdquo;
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.72rem', color: '#dc2626', fontWeight: 700 }}>Motivos:</span>
                    {(alerta.motivos || []).map((m, mIdx) => (
                      <span
                        key={`${alerta.id}-m-${mIdx}`}
                        style={{
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: '999px',
                          background: '#ffe4e6',
                          color: '#9f1239',
                        }}
                      >
                        {m}
                      </span>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '7px', flexWrap: 'wrap' }}>
                  {alerta.chat_id && (
                    <button
                      type="button"
                      onClick={() => {
                        setAdminChatFilter('todas');
                        setAdminActiveChatId(alerta.chat_id);
                      }}
                      style={{
                        background: '#0E5B4C',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '8px',
                        padding: '7px 11px',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      👁️ Abrir Chat
                    </button>
                  )}

                  {!alerta.resuelta && (
                    <>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => handleSendOfficialRadarWarning(alerta)}
                        style={{
                          background: '#fffbeb',
                          color: '#b45309',
                          border: '1px solid #fcd34d',
                          borderRadius: '8px',
                          padding: '7px 11px',
                          fontSize: '0.76rem',
                          fontWeight: 800,
                          cursor: 'pointer',
                        }}
                      >
                        ⚠️ Enviar Advertencia Oficial al Chat
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          const updated = await resolveChatSecurityAlert(alerta.id);
                          setChatAlerts(updated);
                          addToast('Alerta marcada como revisada.', 'info');
                        }}
                        style={{
                          background: '#f1f5f9',
                          color: '#475569',
                          border: '1px solid #cbd5e1',
                          borderRadius: '8px',
                          padding: '7px 11px',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        ✅ Marcar Revisada
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 5 TARJETAS KPI CLICABLES */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px' }}>
        <div
          onClick={() => setAdminChatFilter('todas')}
          style={{
            background: 'var(--card-bg, #fff)',
            border: adminChatFilter === 'todas' ? '2px solid #0E5B4C' : '1px solid var(--border-color, #e2e8f0)',
            borderRadius: '14px',
            padding: '13px 15px',
            cursor: 'pointer',
          }}
        >
          <span style={{ fontSize: '0.76rem', color: '#64748b', fontWeight: 600 }}>Total Conversaciones</span>
          <div style={{ fontSize: '1.4rem', fontWeight: 900, color: '#0A3B31', margin: '4px 0 2px' }}>{adminChats.length}</div>
          <small style={{ fontSize: '0.72rem', color: '#64748b' }}>Salas activas totales</small>
        </div>

        <div
          onClick={() => setAdminChatFilter('no_leidos')}
          style={{
            background: 'var(--card-bg, #fff)',
            border: adminChatFilter === 'no_leidos' ? '2px solid #dc2626' : '1px solid var(--border-color, #e2e8f0)',
            borderRadius: '14px',
            padding: '13px 15px',
            cursor: 'pointer',
          }}
        >
          <span style={{ fontSize: '0.76rem', color: '#b91c1c', fontWeight: 700 }}>🔴 Mensajes No Leídos</span>
          <div style={{ fontSize: '1.4rem', fontWeight: 900, color: '#dc2626', margin: '4px 0 2px' }}>{chatsWithUnreadCount}</div>
          <small style={{ fontSize: '0.72rem', color: '#64748b' }}>{totalUnreadMsgs} msg sin leer</small>
        </div>

        <div
          onClick={() => setAdminChatFilter('operacion')}
          style={{
            background: 'var(--card-bg, #fff)',
            border: adminChatFilter === 'operacion' ? '2px solid #0284c7' : '1px solid var(--border-color, #e2e8f0)',
            borderRadius: '14px',
            padding: '13px 15px',
            cursor: 'pointer',
          }}
        >
          <span style={{ fontSize: '0.76rem', color: '#0369a1', fontWeight: 700 }}>🧭 Operación B2B↔Guía</span>
          <div style={{ fontSize: '1.4rem', fontWeight: 900, color: '#0284c7', margin: '4px 0 2px' }}>{operacionCount}</div>
          <small style={{ fontSize: '0.72rem', color: '#64748b' }}>Coordinación en ruta</small>
        </div>

        <div
          onClick={() => setAdminChatFilter('soporte_empresa')}
          style={{
            background: 'var(--card-bg, #fff)',
            border: adminChatFilter === 'soporte_empresa' ? '2px solid #7c3aed' : '1px solid var(--border-color, #e2e8f0)',
            borderRadius: '14px',
            padding: '13px 15px',
            cursor: 'pointer',
          }}
        >
          <span style={{ fontSize: '0.76rem', color: '#6d28d9', fontWeight: 700 }}>🏢 Soporte Empresas B2B</span>
          <div style={{ fontSize: '1.4rem', fontWeight: 900, color: '#7c3aed', margin: '4px 0 2px' }}>{soporteEmpresaCount}</div>
          <small style={{ fontSize: '0.72rem', color: '#64748b' }}>Canal directo agencias</small>
        </div>

        <div
          onClick={() => setAdminChatFilter('soporte_guia')}
          style={{
            background: 'var(--card-bg, #fff)',
            border: adminChatFilter === 'soporte_guia' ? '2px solid #15803d' : '1px solid var(--border-color, #e2e8f0)',
            borderRadius: '14px',
            padding: '13px 15px',
            cursor: 'pointer',
          }}
        >
          <span style={{ fontSize: '0.76rem', color: '#15803d', fontWeight: 700 }}>🎒 Soporte Guías</span>
          <div style={{ fontSize: '1.4rem', fontWeight: 900, color: '#16a34a', margin: '4px 0 2px' }}>{soporteGuiaCount}</div>
          <small style={{ fontSize: '0.72rem', color: '#64748b' }}>Canal directo guías/junior</small>
        </div>
      </div>

      {/* CABECERA CENTRO DE MENSAJES + BUSCADOR + ACCIONES */}
      <div className="admin-header-panel-box" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '1rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h3 style={{ margin: '0 0 0.2rem 0', fontSize: '1.18rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <MessageCircle size={20} color="#0E5B4C" /> Centro de Mensajes Omnicanal ({adminChats.length})
            </h3>
            <p style={{ fontSize: '0.84rem', margin: 0, color: '#64748b' }}>
              Supervisa conversaciones operativas, atiende chats directos con guías/agencias y envía comunicados o respuestas rápidas.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              type="button"
              onClick={() =>
                setNewAdminChatModal({
                  tipo_sala: 'soporte_guia',
                  guia_id: '',
                  empresa_id: '',
                  nombre_servicio: '',
                  mensaje_inicial: '',
                })
              }
              style={{
                padding: '8px 13px',
                borderRadius: '10px',
                border: 'none',
                background: '#0E5B4C',
                color: '#fff',
                fontWeight: 700,
                fontSize: '0.82rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Plus size={15} /> Nuevo Chat
            </button>

            <button
              type="button"
              onClick={() =>
                setBroadcastChatModal({
                  target: 'soporte_guia',
                  mensaje: '',
                })
              }
              style={{
                padding: '8px 13px',
                borderRadius: '10px',
                border: '1px solid #bfdbfe',
                background: '#eff6ff',
                color: '#1d4ed8',
                fontWeight: 700,
                fontSize: '0.82rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Bell size={14} /> Comunicado Masivo
            </button>

            <button
              type="button"
              onClick={() => {
                loadAdminChats();
                loadAdminSecurityAlerts();
                addToast('Mensajes y Radar actualizados.', 'info');
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 14px',
                background: '#ecfdf5',
                color: '#059669',
                border: '1px solid #a7f3d0',
                borderRadius: '10px',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: '0.82rem',
              }}
            >
              <RefreshCw size={15} /> Actualizar
            </button>
          </div>
        </div>

        {/* BUSCADOR Y FILTROS */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', flex: '1 1 260px' }}>
              <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input
                type="text"
                value={adminChatSearch}
                onChange={(e) => setAdminChatSearch(e.target.value)}
                placeholder="Buscar conversación por empresa, guía, servicio o texto del mensaje..."
                className="form-control"
                style={{ paddingLeft: '36px', paddingRight: adminChatSearch ? '34px' : '12px' }}
              />
              {adminChatSearch && (
                <button
                  type="button"
                  onClick={() => setAdminChatSearch('')}
                  style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', border: 'none', background: 'transparent', color: '#64748b', cursor: 'pointer', display: 'inline-flex' }}
                >
                  <CloseIcon size={15} />
                </button>
              )}
            </div>
            <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>
              Mostrando {filteredAdminChats.length} de {adminChats.length}
            </span>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {[
              { id: 'todas', label: `Todas (${adminChats.length})` },
              { id: 'no_leidos', label: `🔴 No Leídos (${chatsWithUnreadCount})` },
              { id: 'operacion', label: `🧭 Operaciones (${operacionCount})` },
              { id: 'soporte_empresa', label: `🏢 Soporte Empresas (${soporteEmpresaCount})` },
              { id: 'soporte_guia', label: `🎒 Soporte Guías (${soporteGuiaCount})` },
              { id: 'con_alerta', label: `🚨 Con Alerta Radar (${chatsWithAlertIds.size})` },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setAdminChatFilter(f.id)}
                style={{
                  padding: '6px 12px',
                  borderRadius: '999px',
                  border: adminChatFilter === f.id ? '1px solid #0E5B4C' : '1px solid var(--border-color, #cbd5e1)',
                  background: adminChatFilter === f.id ? '#0E5B4C' : 'var(--card-bg, #f8fafc)',
                  color: adminChatFilter === f.id ? '#ffffff' : 'var(--text-main, #334155)',
                  fontSize: '0.77rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* SPLIT VIEW: BANDEJA DE SALAS + CONVERSACIÓN ACTIVA */}
      <div className={`adm-chat-split ${activeChatObj ? 'has-active-chat' : ''}`}>
        {/* COLUMNA IZQUIERDA: BANDEJA DE CONVERSACIONES */}
        <div
          className="adm-chat-list-pane"
          style={{
            background: 'var(--panel-bg, #fff)',
            border: '1px solid var(--border-color, #e2e8f0)',
            borderRadius: '16px',
            padding: '12px',
            maxHeight: '660px',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          {filteredAdminChats.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem 1.25rem', color: '#94a3b8' }}>
              <MessageCircle size={40} style={{ marginBottom: '0.75rem', color: '#cbd5e1' }} />
              <p style={{ margin: 0, fontWeight: 600 }}>No hay chats en esta categoría.</p>
              <p style={{ margin: '6px 0 12px', fontSize: '0.82rem' }}>
                Inicia una nueva conversación con cualquier guía o agencia usando &ldquo;➕ Nuevo Chat&rdquo;.
              </p>
              <button
                type="button"
                onClick={() =>
                  setNewAdminChatModal({
                    tipo_sala: 'soporte_guia',
                    guia_id: '',
                    empresa_id: '',
                    nombre_servicio: '',
                    mensaje_inicial: '',
                  })
                }
                className="btn btn-primary"
                style={{ fontSize: '0.8rem', padding: '7px 14px' }}
              >
                ➕ Iniciar Nuevo Chat
              </button>
            </div>
          ) : (
            filteredAdminChats.map((chat) => {
              const meta = resolveChatParticipantsMeta(chat);
              const unread = adminUnread[chat.id] || 0;
              const isActive = String(adminActiveChatId) === String(chat.id);
              const hasAlert = chatsWithAlertIds.has(String(chat.id));
              const typeBadge =
                meta.tipoSala === 'soporte_empresa'
                  ? { text: '🏢 Soporte B2B', bg: '#f5f3ff', color: '#6d28d9' }
                  : meta.tipoSala === 'soporte_guia'
                    ? { text: '🎒 Soporte Guía', bg: '#ecfdf5', color: '#065f46' }
                    : { text: '🧭 Operación', bg: '#eff6ff', color: '#1d4ed8' };

              return (
                <div
                  key={chat.id}
                  onClick={() => setAdminActiveChatId(chat.id)}
                  className={`admin-chat-session-card ${isActive ? 'active' : ''}`}
                  style={{
                    margin: 0,
                    borderColor: isActive ? '#0E5B4C' : hasAlert ? '#fda4af' : undefined,
                    background: isActive ? '#f0fdf4' : hasAlert ? '#fff1f2' : undefined,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', gap: '5px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '4px' }}>
                        <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '2px 7px', borderRadius: '999px', background: typeBadge.bg, color: typeBadge.color }}>
                          {typeBadge.text}
                        </span>
                        {hasAlert && (
                          <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '2px 7px', borderRadius: '999px', background: '#fee2e2', color: '#b91c1c' }}>
                            🚨 Alerta Radar
                          </span>
                        )}
                      </div>

                      <p className="admin-chat-title" style={{ margin: 0, fontSize: '0.92rem' }}>
                        {meta.tipoSala === 'operacion'
                          ? `${meta.resolvedEmpName} ↔ ${meta.resolvedGuiaName}`
                          : meta.tipoSala === 'soporte_empresa'
                            ? meta.resolvedEmpName
                            : meta.resolvedGuiaName}
                      </p>

                      <div style={{ marginTop: '4px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        <span className="admin-chat-subtitle" style={{ fontSize: '0.8rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {chat.ultimo_mensaje_preview || chat.nombre_servicio || 'Servicio de Guiado'}
                        </span>
                        <span className="admin-chat-meta" style={{ fontSize: '0.73rem' }}>
                          {chat.fecha_servicio
                            ? new Date(chat.fecha_servicio + 'T12:00:00Z').toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: 'numeric' })
                            : chat.ultimo_mensaje_at
                              ? new Date(chat.ultimo_mensaje_at).toLocaleString('es-CL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
                              : 'Canal activo'}
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '6px' }}>
                      {unread > 0 && (
                        <span
                          style={{
                            background: '#ef4444',
                            color: 'white',
                            borderRadius: '50%',
                            minWidth: '22px',
                            height: '22px',
                            padding: '0 6px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '0.74rem',
                            fontWeight: 800,
                          }}
                        >
                          {unread}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleArchiveAdminChatRoom(chat);
                        }}
                        title="Archivar / ocultar sala"
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#94a3b8',
                          cursor: 'pointer',
                          padding: '3px',
                          borderRadius: '6px',
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* COLUMNA DERECHA: VISOR EN VIVO + RESPUESTAS RÁPIDAS */}
        <div className="adm-chat-thread-pane" style={{ display: 'flex', flexDirection: 'column', gap: '10px', minWidth: 0 }}>
          {activeChatObj && (
            <button
              type="button"
              className="adm-chat-back-btn"
              onClick={() => setAdminActiveChatId(null)}
            >
              <ArrowLeft size={15} /> Volver a conversaciones
            </button>
          )}
          {activeChatObj && activeChatMeta ? (
            <>
              {/* BARRA DE RESPUESTAS RÁPIDAS 1-CLIC Y ACCESO DIRECTO A FICHA */}
              <div
                style={{
                  background: 'var(--panel-bg, #fff)',
                  border: '1px solid var(--border-color, #e2e8f0)',
                  borderRadius: '14px',
                  padding: '10px 14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <strong style={{ fontSize: '0.78rem', color: '#0A3B31' }}>
                    ⚡ Respuestas Rápidas de Administración (1 clic):
                  </strong>
                  {(activeChatMeta.guiaRec || activeChatMeta.empRec) && (
                    <button
                      type="button"
                      onClick={() => handleOpenParticipantProfileFromChat(activeChatMeta)}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        background: '#f8fafc',
                        color: '#0A3B31',
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {activeChatMeta.guiaRec ? '👤 Ver Ficha del Guía' : '🏢 Ver Ficha Empresa B2B'}
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {quickAdminReplies.map((qr) => (
                    <button
                      key={qr.id}
                      type="button"
                      onClick={async () => {
                        await sendAdminChatMessage({
                          chatId: activeChatObj.id,
                          contenido: qr.text,
                          autorNombre: 'Administrador',
                        });
                        await loadAdminChats();
                        addToast(`Mensaje rápido "${qr.label}" enviado al chat.`, 'success');
                      }}
                      style={{
                        padding: '5px 10px',
                        borderRadius: '999px',
                        border: '1px solid #cbd5e1',
                        background: '#f8fafc',
                        color: '#334155',
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {qr.label}
                    </button>
                  ))}
                </div>
              </div>

              <ChatWindow
                chatId={adminActiveChatId}
                autorTipo="admin"
                autorNombre="Administrador"
                titulo={activeChatMeta.modalTitle}
                subtitulo={[
                  activeChatObj.nombre_servicio,
                  activeChatObj.fecha_servicio &&
                    new Date(activeChatObj.fecha_servicio + 'T12:00:00Z').toLocaleDateString('es-CL', {
                      day: 'numeric',
                      month: 'long',
                    }),
                ]
                  .filter(Boolean)
                  .join(' · ')}
                onClose={() => {
                  setAdminActiveChatId(null);
                  loadAdminChats();
                }}
                onReadUpdate={loadAdminChats}
              />
            </>
          ) : (
            <div
              style={{
                background: 'var(--panel-bg, #fff)',
                border: '1px dashed #cbd5e1',
                borderRadius: '16px',
                padding: '4rem 2rem',
                textAlign: 'center',
                color: '#64748b',
              }}
            >
              <MessageCircle size={46} style={{ color: '#94a3b8', marginBottom: '0.75rem' }} />
              <h4 style={{ margin: '0 0 6px', color: '#0A3B31', fontWeight: 800 }}>
                Selecciona una conversación de la bandeja
              </h4>
              <p style={{ margin: '0 0 1rem', fontSize: '0.84rem' }}>
                Haz clic en cualquier tarjeta a la izquierda para responder en tiempo real, adjuntar archivos o enviar plantillas rápidas.
              </p>
              <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', flexWrap: 'wrap' }}>
                {filteredAdminChats.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setAdminActiveChatId(filteredAdminChats[0].id)}
                    className="btn btn-primary"
                    style={{ padding: '8px 14px', fontSize: '0.82rem' }}
                  >
                    Abrir Primera Conversación
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setNewAdminChatModal({
                      tipo_sala: 'soporte_guia',
                      guia_id: '',
                      empresa_id: '',
                      nombre_servicio: '',
                      mensaje_inicial: '',
                    })
                  }
                  className="btn btn-secondary"
                  style={{ padding: '8px 14px', fontSize: '0.82rem' }}
                >
                  ➕ Iniciar Nuevo Chat
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

export default AdminMensajesSection;
