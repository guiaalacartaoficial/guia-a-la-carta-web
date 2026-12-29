import React, { useState } from 'react';
import { Search } from 'lucide-react';
import ChatWindow from '../ChatWindow';
import { formatProtectedGuideName, getOfficialGuideCode } from '../../services/profileService';

const DEFAULT_DEMO_GUIDE_CHAT_ITEMS = [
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

const EmpresaMensajesSection = ({
  empresaUser,
  activeOperator,
  misReservas,
  empresaChats,
  chatUnreadByRoom,
  activeChatChannel,
  setActiveChatChannel,
  activeChatRoom,
  loadingChatRoom,
  mobileChatOpen,
  setMobileChatOpen,
  refreshEmpresaChats,
  demoGuideChatItems = DEFAULT_DEMO_GUIDE_CHAT_ITEMS,
}) => {
  const [chatSearchQuery, setChatSearchQuery] = useState('');

  const adminRoom = empresaChats.find((c) => c.tipo_sala === 'soporte_empresa');
  const adminUnread = adminRoom ? chatUnreadByRoom[adminRoom.id] || 0 : 0;
  const isDemoEmpresa = String(empresaUser?.id || '').startsWith('demo-');
  const baseGuias = Array.from(
    new Map(
      misReservas.filter((r) => r.guias).map((r) => [r.guias.id, r.guias])
    ).values()
  );
  const guiasUnicos = isDemoEmpresa
    ? [
        ...baseGuias,
        ...demoGuideChatItems.filter(
          (d) => !baseGuias.some((g) => String(g.id) === String(d.id))
        ),
      ]
    : baseGuias;

  const selectedGuide =
    activeChatChannel === 'ADMIN'
      ? null
      : guiasUnicos.find((g) => String(g.id) === String(activeChatChannel));
  const selectedReserva =
    activeChatChannel === 'ADMIN'
      ? null
      : misReservas.find((r) => String(r.guias?.id) === String(activeChatChannel)) ||
        (isDemoEmpresa
          ? demoGuideChatItems.find((d) => String(d.id) === String(activeChatChannel))
          : null);

  const chatTitle =
    activeChatChannel === 'ADMIN'
      ? 'Soporte Guía a la Carta'
      : selectedGuide
        ? `${formatProtectedGuideName(selectedGuide.nombre)} (${getOfficialGuideCode(selectedGuide)})`
        : 'Coordinación Operativa';

  const chatSubtitle =
    activeChatChannel === 'ADMIN'
      ? 'Canal Directo con Operaciones & Administración'
      : [
          selectedReserva?.nombre_servicio || 'Coordinación de Servicio',
          selectedReserva?.fecha &&
            new Date(selectedReserva.fecha + 'T12:00:00Z').toLocaleDateString('es-CL', {
              day: 'numeric',
              month: 'short',
            }),
        ]
          .filter(Boolean)
          .join(' · ');

  const qChat = chatSearchQuery.trim().toLowerCase();
  const guiasFiltered = guiasUnicos.filter((g) => {
    if (!qChat) return true;
    const label = `${formatProtectedGuideName(g.nombre)} ${getOfficialGuideCode(g)}`.toLowerCase();
    return label.includes(qChat);
  });

  return (
    <section className="portal-full-width-section" style={{ padding: '2rem' }}>
      <h3 style={{ marginTop: 0, color: '#0A3B31' }}>
        Centro de Mensajería y Coordinación B2B
      </h3>
      <p style={{ color: '#64748b', marginBottom: '1.5rem' }}>
        Comunícate con el Equipo de Operaciones o coordina detalles logísticos directamente con tus guías asignados.
      </p>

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
                placeholder="Buscar chats o guías..."
                aria-label="Buscar chats o guías"
              />
            </div>
          </div>

          <div className="b2b-msg-list">
            {(!qChat || 'soporte guía a la carta operaciones'.includes(qChat)) && (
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
                    <span className="b2b-msg-channel-name">Soporte Guía a la Carta</span>
                    {adminUnread > 0 && (
                      <span className="b2b-messaging-unread-badge">{adminUnread}</span>
                    )}
                  </div>
                  <span className="b2b-msg-channel-preview">
                    {adminRoom?.ultimo_mensaje_preview || 'Canal directo Operaciones B2B'}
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
              Guías de Mis Reservas
            </div>

            {guiasFiltered.length === 0 ? (
              <p style={{ fontSize: '0.78rem', color: '#94a3b8', padding: '0.5rem' }}>
                {guiasUnicos.length === 0
                  ? 'Cuando reserves un guía, aparecerá aquí su canal directo.'
                  : 'Sin resultados para esa búsqueda.'}
              </p>
            ) : (
              guiasFiltered.map((g) => {
                const roomForGuide = empresaChats.find(
                  (c) => String(c.guia_id) === String(g.id) && (!c.tipo_sala || c.tipo_sala === 'operacion')
                );
                const unread = roomForGuide ? chatUnreadByRoom[roomForGuide.id] || 0 : 0;
                const isActive = String(activeChatChannel) === String(g.id);
                const displayName = formatProtectedGuideName(g.nombre);
                const initials = (displayName || 'G').slice(0, 2).toUpperCase();

                return (
                  <button
                    type="button"
                    key={g.id}
                    onClick={() => {
                      setActiveChatChannel(String(g.id));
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
                        <span className="b2b-msg-channel-name">
                          {displayName} ({getOfficialGuideCode(g)})
                        </span>
                        {unread > 0 && (
                          <span className="b2b-messaging-unread-badge">{unread}</span>
                        )}
                      </div>
                      <span className="b2b-msg-channel-preview">
                        {roomForGuide?.ultimo_mensaje_preview || g.demoPreview || 'Coordinación de servicio'}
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
              autorTipo="empresa"
              autorNombre={
                activeOperator
                  ? `${activeOperator.nombre_completo} · ${empresaUser.nombre_empresa}`
                  : empresaUser.nombre_empresa
              }
              titulo={chatTitle}
              subtitulo={chatSubtitle}
              onReadUpdate={refreshEmpresaChats}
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
                : (formatProtectedGuideName(selectedGuide?.nombre) || 'G').slice(0, 2).toUpperCase()}
              <span className="b2b-msg-online-dot" />
            </div>
            <div style={{ minWidth: 0 }}>
              <strong style={{ display: 'block', fontSize: '0.88rem', color: '#0A3B31', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {chatTitle}
              </strong>
              <span style={{ fontSize: '0.74rem', color: '#16a34a', fontWeight: 700 }}>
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
              <strong>{activeChatChannel === 'ADMIN' ? 'Operaciones GAC' : (selectedReserva?.nombre_servicio || 'Guiado')}</strong>
            </div>
            {selectedReserva?.fecha && (
              <div className="b2b-ctx-row">
                <span>Fecha</span>
                <strong>{selectedReserva.fecha}</strong>
              </div>
            )}
            <div className="b2b-ctx-row">
              <span>Seguridad</span>
              <strong>Radar Activo</strong>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
};

export default EmpresaMensajesSection;
