import React, { useState, useEffect } from 'react';
import {
  MessageCircle,
  Search,
} from 'lucide-react';
import ChatWindow from '../ChatWindow';
import {
  ensureOperationChat,
  ensureSupportChat,
} from '../../services/chatService';

const DEMO_AGENCY_CHAT_ITEMS = [
  {
    id: 'demo-chat-emp-1',
    empresa_id: 'demo-empresa-andes',
    empresa_nombre: 'Andes Trails DMC',
    nombre_servicio: 'Trekking Embalse El Yeso & Termas',
    fecha: new Date(Date.now() + 86400000).toISOString().split('T')[0],
    demoPreview: 'Confirmamos recogida 07:30 en Hotel Sheraton Providencia.',
  },
  {
    id: 'demo-chat-emp-2',
    empresa_id: 'demo-empresa-patagonia',
    empresa_nombre: 'Patagonia Explorer',
    nombre_servicio: 'Full Day Torres del Paine & Base',
    fecha: new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0],
    demoPreview: 'Enviamos nómina de 12 pax y requerimientos alimentarios.',
  },
  {
    id: 'demo-chat-emp-3',
    empresa_id: 'demo-empresa-santiago',
    empresa_nombre: 'Turismo Santiago VIP',
    nombre_servicio: 'City Tour Patrimonial & Viña Cousiño',
    fecha: new Date(Date.now() + 5 * 86400000).toISOString().split('T')[0],
    demoPreview: '¿Tienes disponibilidad para el próximo sábado 09:00?',
  },
];

const GuiaMensajesSection = ({
  guideData,
  isStudent = false,
  guideChats = [],
  chatUnread = {},
  assignedOrders = [],
  activeChatChannel = 'ADMIN',
  setActiveChatChannel = () => {},
  mobileChatOpen = false,
  setMobileChatOpen = () => {},
  refreshGuideChats = () => {},
}) => {
  const [activeChatRoom, setActiveChatRoom] = useState(null);
  const [loadingChatRoom, setLoadingChatRoom] = useState(false);
  const [chatSearchQuery, setChatSearchQuery] = useState('');

  useEffect(() => {
    if (!guideData?.original_id) return;

    let cancelled = false;
    const resolveRoom = async () => {
      setLoadingChatRoom(true);
      try {
        let room = null;
        if (activeChatChannel === 'ADMIN') {
          room = await ensureSupportChat({
            actorTipo: isStudent ? 'estudiante' : 'guia',
            actorId: String(guideData.original_id),
            actorNombre: guideData.nombre_mostrar,
          });
        } else {
          const isDemoGuide = String(guideData.original_id).startsWith('demo-');
          const matchedOrder = assignedOrders.find(
            (o) => String(o.empresa_id || o.bloqueado_por || o.id) === String(activeChatChannel)
          );
          const matchedChat = guideChats.find(
            (c) =>
              (!c.tipo_sala || c.tipo_sala === 'operacion') &&
              String(c.empresa_id || c.id) === String(activeChatChannel)
          );
          const demoItem = isDemoGuide
            ? DEMO_AGENCY_CHAT_ITEMS.find(
                (d) =>
                  String(d.empresa_id) === String(activeChatChannel) ||
                  String(d.id) === String(activeChatChannel)
              )
            : null;

          if (matchedChat && !isDemoGuide) {
            room = matchedChat;
          } else if (matchedOrder || matchedChat || demoItem) {
            const empId =
              matchedOrder?.empresa_id ||
              matchedChat?.empresa_id ||
              demoItem?.empresa_id ||
              String(activeChatChannel);
            const empName =
              matchedOrder?.empresa_nombre ||
              matchedChat?.empresa_nombre ||
              demoItem?.empresa_nombre ||
              'Agencia B2B';
            room = await ensureOperationChat({
              disponibilidadId:
                matchedOrder?.id || matchedChat?.disponibilidad_id || `demo-disp-${empId}`,
              empresaId: String(empId),
              empresaNombre: empName,
              guiaId: String(guideData.original_id),
              guiaNombre: guideData.nombre_mostrar,
              tipoGuia: isStudent ? 'estudiante' : 'guia',
              nombreServicio:
                matchedOrder?.nombre_servicio ||
                matchedChat?.nombre_servicio ||
                demoItem?.nombre_servicio ||
                'Coordinación Operativa',
              fechaServicio:
                matchedOrder?.fecha || matchedChat?.fecha_servicio || demoItem?.fecha || null,
            });
          }
        }
        if (!cancelled) {
          setActiveChatRoom(room);
          if (room && !String(guideData.original_id).startsWith('demo-')) {
            refreshGuideChats(guideData.original_id);
          }
        }
      } finally {
        if (!cancelled) setLoadingChatRoom(false);
      }
    };

    resolveRoom();
    return () => {
      cancelled = true;
    };
  }, [activeChatChannel, guideData?.original_id, assignedOrders, guideChats.length, isStudent]);

  const isDemoGuide = String(guideData?.original_id || '').startsWith('demo-');
  const adminRoom = guideChats.find((c) => c.tipo_sala === 'soporte_guia');
  const adminUnread = adminRoom ? chatUnread[adminRoom.id] || 0 : 0;

  // Construir lista única de agencias con reservas activas o chats existentes
  const agenciesMap = new Map();
  assignedOrders.forEach((ord) => {
    const empId = String(ord.empresa_id || ord.bloqueado_por || ord.id);
    if (!agenciesMap.has(empId)) {
      agenciesMap.set(empId, {
        id: empId,
        empresa_id: empId,
        empresa_nombre: ord.empresa_nombre || 'Agencia B2B',
        nombre_servicio: ord.nombre_servicio || 'Coordinación Operativa',
        fecha: ord.fecha || null,
        demoPreview: null,
      });
    }
  });
  guideChats
    .filter((c) => !c.tipo_sala || c.tipo_sala === 'operacion')
    .forEach((c) => {
      const empId = String(c.empresa_id || c.id);
      if (!agenciesMap.has(empId)) {
        agenciesMap.set(empId, {
          id: empId,
          empresa_id: empId,
          empresa_nombre: c.empresa_nombre || 'Agencia B2B',
          nombre_servicio: c.nombre_servicio || 'Coordinación Operativa',
          fecha: c.fecha_servicio || null,
          demoPreview: c.ultimo_mensaje_preview || null,
        });
      }
    });

  if (isDemoGuide) {
    DEMO_AGENCY_CHAT_ITEMS.forEach((d) => {
      if (!agenciesMap.has(String(d.empresa_id))) {
        agenciesMap.set(String(d.empresa_id), d);
      }
    });
  }

  const agenciesList = Array.from(agenciesMap.values());
  const selectedAgency =
    activeChatChannel === 'ADMIN'
      ? null
      : agenciesList.find(
          (a) =>
            String(a.empresa_id) === String(activeChatChannel) ||
            String(a.id) === String(activeChatChannel)
        );

  const chatTitle =
    activeChatChannel === 'ADMIN'
      ? 'Soporte Guía a la Carta'
      : selectedAgency?.empresa_nombre || 'Coordinación Operativa';

  const chatSubtitle =
    activeChatChannel === 'ADMIN'
      ? 'Canal Directo con Operaciones & Administración'
      : [
          selectedAgency?.nombre_servicio || 'Coordinación de Servicio',
          selectedAgency?.fecha &&
            new Date(selectedAgency.fecha + 'T12:00:00Z').toLocaleDateString('es-CL', {
              day: 'numeric',
              month: 'short',
            }),
        ]
          .filter(Boolean)
          .join(' · ');

  const qChat = chatSearchQuery.trim().toLowerCase();
  const agenciesFiltered = agenciesList.filter((a) => {
    if (!qChat) return true;
    const label = `${a.empresa_nombre || ''} ${a.nombre_servicio || ''}`.toLowerCase();
    return label.includes(qChat);
  });

  return (
    <div className="social-tab-pane">
      <div className="social-form-section" style={{ padding: '1.5rem' }}>
        <div style={{ marginBottom: '1rem' }}>
          <h3 style={{ margin: 0, color: '#0A3B31', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <MessageCircle size={20} color="#0E5B4C" />
            Centro de Mensajería Operativa
          </h3>
          <p className="social-section-subtitle" style={{ marginBottom: 0, marginTop: '4px' }}>
            Comunícate en tiempo real con las agencias contratantes y el equipo de Soporte Guía a la Carta.
          </p>
        </div>

        <div className={`b2b-messaging-grid ${mobileChatOpen ? 'mobile-chat-open' : ''}`}>
          {/* COLUMNA 1: BUSCADOR + CONVERSACIONES */}
          <div className="b2b-messaging-sidebar">
            <div className="b2b-msg-sidebar-head">
              <div className="b2b-msg-search-wrap">
                <Search size={14} style={{ color: '#94a3b8', flexShrink: 0 }} />
                <input
                  type="text"
                  value={chatSearchQuery}
                  onChange={(e) => setChatSearchQuery(e.target.value)}
                  placeholder="Buscar chats o empresas..."
                  aria-label="Buscar chats o empresas"
                />
              </div>
            </div>

            <div className="b2b-msg-list">
              {(!qChat || 'soporte administración guía a la carta operaciones'.includes(qChat)) && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveChatChannel('ADMIN');
                    setMobileChatOpen(true);
                  }}
                  className={`b2b-messaging-channel-btn ${activeChatChannel === 'ADMIN' ? 'active' : ''}`}
                >
                  <div className="b2b-msg-avatar support">
                    GC
                    <span className="b2b-msg-online-dot" />
                  </div>
                  <div className="b2b-msg-channel-info">
                    <div className="b2b-msg-channel-top">
                      <span className="b2b-msg-channel-name">Soporte Administración</span>
                      {adminUnread > 0 && (
                        <span className="b2b-messaging-unread-badge">{adminUnread}</span>
                      )}
                    </div>
                    <span className="b2b-msg-channel-preview">
                      {adminRoom?.ultimo_mensaje_preview || 'Canal directo Operaciones GAC'}
                    </span>
                  </div>
                </button>
              )}

              <div
                style={{
                  padding: '0.55rem 0.5rem 0.2rem',
                  color: '#94a3b8',
                  fontSize: '0.68rem',
                  fontWeight: 800,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                }}
              >
                Agencias de Mis Reservas
              </div>

              {agenciesFiltered.length === 0 ? (
                <p style={{ fontSize: '0.78rem', color: '#94a3b8', padding: '0.5rem' }}>
                  {agenciesList.length === 0
                    ? 'Cuando tengas una reserva activa, aparecerá aquí el canal directo con la agencia.'
                    : 'Sin resultados para esa búsqueda.'}
                </p>
              ) : (
                agenciesFiltered.map((ag) => {
                  const roomForAgency = guideChats.find(
                    (c) =>
                      (!c.tipo_sala || c.tipo_sala === 'operacion') &&
                      String(c.empresa_id) === String(ag.empresa_id)
                  );
                  const unread = roomForAgency ? chatUnread[roomForAgency.id] || 0 : 0;
                  const isActive =
                    String(activeChatChannel) === String(ag.empresa_id) ||
                    String(activeChatChannel) === String(ag.id);
                  const initials = (ag.empresa_nombre || 'AG').slice(0, 2).toUpperCase();

                  return (
                    <button
                      type="button"
                      key={ag.empresa_id || ag.id}
                      onClick={() => {
                        setActiveChatChannel(String(ag.empresa_id || ag.id));
                        setMobileChatOpen(true);
                      }}
                      className={`b2b-messaging-channel-btn ${isActive ? 'active' : ''}`}
                    >
                      <div className="b2b-msg-avatar">
                        {initials}
                        <span className="b2b-msg-online-dot" />
                      </div>
                      <div className="b2b-msg-channel-info">
                        <div className="b2b-msg-channel-top">
                          <span className="b2b-msg-channel-name">{ag.empresa_nombre}</span>
                          {unread > 0 && (
                            <span className="b2b-messaging-unread-badge">{unread}</span>
                          )}
                        </div>
                        <span className="b2b-msg-channel-preview">
                          {roomForAgency?.ultimo_mensaje_preview ||
                            ag.demoPreview ||
                            ag.nombre_servicio ||
                            'Coordinación de servicio'}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* COLUMNA 2: CONVERSACIÓN CENTRAL */}
          <div className="b2b-messaging-main">
            <button
              type="button"
              className="b2b-messaging-mobile-back"
              onClick={() => setMobileChatOpen(false)}
            >
              ← Volver a conversaciones
            </button>

            {loadingChatRoom ? (
              <div
                style={{
                  padding: '3rem 1.5rem',
                  textAlign: 'center',
                  color: '#64748b',
                  margin: 'auto',
                }}
              >
                Abriendo canal seguro...
              </div>
            ) : activeChatRoom?.id ? (
              <ChatWindow
                chatId={activeChatRoom.id}
                autorTipo={isStudent ? 'estudiante' : 'guia'}
                autorNombre={guideData?.nombre_mostrar}
                titulo={chatTitle}
                subtitulo={chatSubtitle}
                onReadUpdate={() => refreshGuideChats(guideData?.original_id)}
              />
            ) : (
              <div
                style={{
                  padding: '3rem 1.5rem',
                  textAlign: 'center',
                  color: '#64748b',
                  margin: 'auto',
                }}
              >
                Selecciona una conversación para iniciar el chat.
              </div>
            )}
          </div>

          {/* COLUMNA 3: FICHA DE CONTEXTO OPERATIVO */}
          <aside className="b2b-messaging-context" aria-label="Detalles de coordinación">
            <div className="b2b-ctx-profile">
              <div className={`b2b-msg-avatar ${activeChatChannel === 'ADMIN' ? 'support' : ''}`}>
                {activeChatChannel === 'ADMIN'
                  ? 'GC'
                  : (selectedAgency?.empresa_nombre || 'AG').slice(0, 2).toUpperCase()}
                <span className="b2b-msg-online-dot" />
              </div>
              <div style={{ minWidth: 0 }}>
                <strong
                  style={{
                    display: 'block',
                    fontSize: '0.88rem',
                    color: '#0A3B31',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {chatTitle}
                </strong>
                <span style={{ fontSize: '0.74rem', color: '#0E5B4C', fontWeight: 700 }}>
                  ● Canal Activo
                </span>
              </div>
            </div>

            <div className="b2b-ctx-rows">
              <div className="b2b-ctx-row">
                <span>Tipo</span>
                <strong>{activeChatChannel === 'ADMIN' ? 'Soporte Directo' : 'Operación B2B'}</strong>
              </div>
              <div className="b2b-ctx-row">
                <span>Servicio</span>
                <strong>
                  {activeChatChannel === 'ADMIN'
                    ? 'Operaciones GAC'
                    : selectedAgency?.nombre_servicio || 'Guiado'}
                </strong>
              </div>
              {selectedAgency?.fecha && (
                <div className="b2b-ctx-row">
                  <span>Fecha</span>
                  <strong>{selectedAgency.fecha}</strong>
                </div>
              )}
              <div className="b2b-ctx-row">
                <span>Seguridad</span>
                <strong>Radar Activo</strong>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};

export default GuiaMensajesSection;
