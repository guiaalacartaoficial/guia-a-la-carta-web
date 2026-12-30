import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Heart,
  MessageCircle,
  Share2,
  Camera,
  MapPin,
  Users,
  Building2,
  ShoppingBag,
  Plus,
  CheckCircle,
  Compass,
  Send,
  X,
  Clock,
  Sparkles,
} from 'lucide-react';
import {
  fetchGuideFeed,
  createGuidePost,
  togglePostLike,
  isPostLikedByUser,
  fetchPostComments,
  addPostComment,
} from '../services/socialFeedService';
import { formatCLP } from '../services/marketplaceService';
import './GuideSocialFeed.css';

// Generar o recuperar fingerprint único del navegador
function getBrowserFingerprint() {
  let fp = localStorage.getItem('gc_feed_user_fp');
  if (!fp) {
    fp = `user_${Math.random().toString(36).substring(2, 10)}_${Date.now()}`;
    localStorage.setItem('gc_feed_user_fp', fp);
  }
  return fp;
}

const GuideSocialFeed = ({
  guiaId,
  guideRecord = null,
  canPost = false,
  storeServices = [],
}) => {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userFp] = useState(getBrowserFingerprint);
  const [likedMap, setLikedMap] = useState({});

  // Formulario nueva publicación
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [postType, setPostType] = useState('bitacora'); // 'bitacora' | 'experiencia_tienda'
  const [postTitle, setPostTitle] = useState('');
  const [postContent, setPostContent] = useState('');
  const [postLugar, setPostLugar] = useState('');
  const [postPhotos, setPostPhotos] = useState(['', '', '']);
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [submittingPost, setSubmittingPost] = useState(false);

  // Hilos de comentarios abiertos y datos
  const [openCommentsPostId, setOpenCommentsPostId] = useState(null);
  const [commentsMap, setCommentsMap] = useState({});
  const [loadingComments, setLoadingComments] = useState(false);

  // Formulario nuevo comentario
  const [commentForm, setCommentForm] = useState({
    autor_nombre: '',
    autor_tipo: 'pasajero', // 'pasajero' | 'guia' | 'empresa' | 'anonimo'
    comentario: '',
  });
  const [submittingComment, setSubmittingComment] = useState(false);

  // Cargar publicaciones del guía
  const loadFeed = async () => {
    setLoading(true);
    try {
      const data = await fetchGuideFeed({
        guiaId,
      });
      setPosts(data);

      // Calcular mapa de likes del usuario actual
      const lm = {};
      data.forEach((p) => {
        lm[p.id] = isPostLikedByUser(p.id, userFp);
      });
      setLikedMap(lm);
    } catch (err) {
      console.warn('Error cargando feed social del guía:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (guiaId) {
      loadFeed();
    }
  }, [guiaId]);

  // Manejo de Like
  const handleLike = async (postId) => {
    const res = await togglePostLike(postId, userFp);
    setLikedMap((prev) => ({ ...prev, [postId]: res.liked }));
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, likes_count: res.likesCount } : p))
    );
  };

  // Manejo de Comentarios
  const handleToggleComments = async (postId) => {
    if (openCommentsPostId === postId) {
      setOpenCommentsPostId(null);
      return;
    }
    setOpenCommentsPostId(postId);

    if (!commentsMap[postId]) {
      setLoadingComments(true);
      try {
        const comms = await fetchPostComments(postId);
        setCommentsMap((prev) => ({ ...prev, [postId]: comms }));
      } catch (err) {
        console.warn('Error cargando comentarios:', err);
      } finally {
        setLoadingComments(false);
      }
    }
  };

  const handleAddComment = async (postId, e) => {
    e.preventDefault();
    if (!commentForm.comentario.trim()) return;

    setSubmittingComment(true);
    try {
      let badge = 'Viajero';
      if (commentForm.autor_tipo === 'guia') badge = 'Guía Verificado PRO';
      if (commentForm.autor_tipo === 'empresa') badge = 'Empresa Turística Verificada';
      if (commentForm.autor_tipo === 'pasajero') badge = 'Pasajero de la Expedición';

      const newComm = await addPostComment(postId, {
        autor_nombre: commentForm.autor_nombre || 'Viajero Explorador',
        autor_tipo: commentForm.autor_tipo,
        autor_badge: badge,
        comentario: commentForm.comentario,
      });

      setCommentsMap((prev) => ({
        ...prev,
        [postId]: [...(prev[postId] || []), newComm],
      }));

      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, comentarios_count: p.comentarios_count + 1 } : p))
      );

      setCommentForm({ autor_nombre: '', autor_tipo: 'pasajero', comentario: '' });
    } catch (err) {
      alert(err.message || 'Error al publicar comentario');
    } finally {
      setSubmittingComment(false);
    }
  };

  // Manejo de Compartir
  const handleShare = (post) => {
    const url = window.location.href;
    const title = post.titulo || 'Bitácora Guía a la Carta';
    if (navigator.share) {
      navigator.share({ title, url }).catch(() => {});
    } else {
      navigator.clipboard.writeText(url);
      alert('¡Enlace de la publicación copiado al portapapeles!');
    }
  };

  // Manejo de Publicación de Post
  const handleCreatePost = async (e) => {
    e.preventDefault();
    if (!postTitle.trim() || !postContent.trim()) {
      alert('Por favor ingresa un título y contenido para la publicación.');
      return;
    }

    setSubmittingPost(true);
    try {
      let storeServiceData = {};
      if (postType === 'experiencia_tienda' && selectedServiceId) {
        const foundServ = storeServices.find((s) => String(s.id) === String(selectedServiceId));
        if (foundServ) {
          storeServiceData = {
            servicio_tienda_id: foundServ.id,
            servicio_tienda_titulo: foundServ.titulo,
            servicio_tienda_precio: foundServ.tarifa_guia,
          };
        }
      }

      await createGuidePost({
        guia_id: guiaId,
        guia_nombre: guideRecord?.nombres
          ? [guideRecord.nombres, guideRecord.apellido_paterno].filter(Boolean).join(' ')
          : 'Guía Titular',
        guia_foto: guideRecord?.url_foto || '',
        tipo: postType,
        titulo: postTitle.trim(),
        contenido: postContent.trim(),
        lugar: postLugar.trim(),
        fotos: postPhotos.filter(Boolean),
        ...storeServiceData,
      });

      setShowCreateForm(false);
      setPostTitle('');
      setPostContent('');
      setPostLugar('');
      setPostPhotos(['', '', '']);
      setSelectedServiceId('');
      await loadFeed();
    } catch {
      alert('Error al publicar.');
    } finally {
      setSubmittingPost(false);
    }
  };

  return (
    <section className="guide-social-feed-container">
      {/* CABECERA DEL FEED */}
      <div className="feed-header-row">
        <div className="feed-header-title-area">
          <h3>
            <Compass size={22} color="#0E5B4C" /> Bitácora en Terreno & Comunidad
          </h3>
          <p>
            Expediciones en vivo, actualizaciones de ruta y valoraciones de colegas y viajeros.
          </p>
        </div>

        {canPost && (
          <button
            type="button"
            className="feed-new-post-btn"
            onClick={() => setShowCreateForm(!showCreateForm)}
          >
            {showCreateForm ? <X size={16} /> : <Plus size={16} />}
            {showCreateForm ? 'Cerrar' : 'Nueva Publicación'}
          </button>
        )}
      </div>

      {/* FORMULARIO DE NUEVA PUBLICACIÓN (SOLO SI CAN_POST ES TRUE) */}
      {showCreateForm && (
        <form onSubmit={handleCreatePost} className="feed-create-card">
          <div className="feed-create-types-row">
            <button
              type="button"
              className={`feed-create-type-pill ${postType === 'bitacora' ? 'active' : ''}`}
              onClick={() => setPostType('bitacora')}
            >
              🏔️ Relato de Ruta / Bitácora
            </button>
            <button
              type="button"
              className={`feed-create-type-pill ${postType === 'experiencia_tienda' ? 'active' : ''}`}
              onClick={() => setPostType('experiencia_tienda')}
            >
              🛒 Compartir Experiencia de la Tienda
            </button>
          </div>

          <div className="feed-create-field">
            <label>Título de la Publicación *</label>
            <input
              type="text"
              placeholder="Ej: Cumbre en Cerro El Plomo 5.424m o Condición de senderos hoy"
              value={postTitle}
              onChange={(e) => setPostTitle(e.target.value)}
              required
            />
          </div>

          {postType === 'experiencia_tienda' && storeServices.length > 0 && (
            <div className="feed-create-field">
              <label>Selecciona la Experiencia a Promocionar *</label>
              <select
                value={selectedServiceId}
                onChange={(e) => setSelectedServiceId(e.target.value)}
                required
              >
                <option value="">-- Elige un tour de tu Tienda --</option>
                {storeServices.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.titulo} ({formatCLP(s.tarifa_guia)})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="feed-create-field">
            <label>Contenido / Relato de la Actividad *</label>
            <textarea
              rows={4}
              placeholder="Cuéntale a tu comunidad cómo estuvo la ruta, el clima, el estado del sendero o qué equipo se requiere..."
              value={postContent}
              onChange={(e) => setPostContent(e.target.value)}
              required
            />
          </div>

          <div className="feed-create-field">
            <label>Lugar / Sendero / Cumbre</label>
            <input
              type="text"
              placeholder="Ej: Parque Nacional La Campana • Sendero El Andinista"
              value={postLugar}
              onChange={(e) => setPostLugar(e.target.value)}
            />
          </div>

          <div className="feed-create-field">
            <label>Fotos de la Expedición (URLs de imagen)</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '8px' }}>
              {postPhotos.map((url, idx) => (
                <input
                  key={idx}
                  type="url"
                  placeholder={`Foto ${idx + 1} (https://...)`}
                  value={url}
                  onChange={(e) => {
                    const copy = [...postPhotos];
                    copy[idx] = e.target.value;
                    setPostPhotos(copy);
                  }}
                />
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '1rem' }}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setShowCreateForm(false)}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submittingPost}
              style={{ background: '#0E5B4C' }}
            >
              {submittingPost ? 'Publicando...' : 'Publicar en mi Perfil'}
            </button>
          </div>
        </form>
      )}

      {/* STREAM DE PUBLICACIONES */}
      {loading ? (
        <p style={{ textAlign: 'center', color: '#64748b', padding: '2rem' }}>
          Cargando bitácora en terreno...
        </p>
      ) : posts.length === 0 ? (
        <div
          style={{
            background: '#f8fafc',
            border: '1px dashed #cbd5e1',
            borderRadius: '12px',
            padding: '2.25rem 1.25rem',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.5rem',
          }}
        >
          <div
            style={{
              width: '46px',
              height: '46px',
              borderRadius: '50%',
              background: '#e2e8f0',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#64748b',
            }}
          >
            <Compass size={22} />
          </div>
          <p style={{ margin: 0, fontSize: '0.96rem', fontWeight: 700, color: '#334155' }}>
            Aún no hay publicaciones ni servicios registrados
          </p>
          <p style={{ margin: 0, fontSize: '0.84rem', color: '#64748b', maxWidth: '420px', lineHeight: 1.45 }}>
            Este guía todavía no ha publicado relatos en su bitácora ni tiene actividades en terreno publicadas.
          </p>
        </div>
      ) : (
        <div className="feed-posts-stream">
          {posts.map((post) => {
            const isLiked = Boolean(likedMap[post.id]);
            const comments = commentsMap[post.id] || [];
            const isCommentsOpen = openCommentsPostId === post.id;
            const photos = Array.isArray(post.fotos) ? post.fotos.filter(Boolean) : [];

            return (
              <article
                key={post.id}
                className={`feed-post-card ${post.tipo === 'auto_servicio' ? 'auto-service' : ''}`}
              >
                {/* HEADER DE LA TARJETA */}
                <div className="feed-post-header">
                  <div className="feed-post-author-area">
                    {post.guia_foto ? (
                      <img src={post.guia_foto} alt={post.guia_nombre} className="feed-post-avatar" />
                    ) : (
                      <div className="feed-post-avatar-placeholder">
                        {(post.guia_nombre || 'G')[0]}
                      </div>
                    )}
                    <div className="feed-post-author-meta">
                      <h4>{post.guia_nombre}</h4>
                      <span className="feed-post-time">
                        <Clock size={12} />
                        {new Date(post.created_at).toLocaleDateString('es-CL', {
                          day: 'numeric',
                          month: 'short',
                        })}
                      </span>
                    </div>
                  </div>

                  {/* BADGES SEGÚN TIPO DE POST */}
                  <div>
                    {post.tipo === 'auto_servicio' && (
                      <span className={`feed-post-badge ${post.estado_operativo === 'en_terreno' ? 'en_terreno' : 'finalizado'}`}>
                        {post.estado_operativo === 'en_terreno'
                          ? '🟢 ¡En Terreno Hoy!'
                          : '✅ Servicio Ejecutado'}
                      </span>
                    )}
                    {post.tipo === 'bitacora' && (
                      <span className="feed-post-badge bitacora">
                        🏔️ Bitácora de Terreno
                      </span>
                    )}
                    {post.tipo === 'experiencia_tienda' && (
                      <span className="feed-post-badge experiencia_tienda">
                        🛒 Tour Disponible
                      </span>
                    )}
                  </div>
                </div>

                {/* TÍTULO Y TEXTO DEL POST */}
                <h3 className="feed-post-title">{post.titulo}</h3>
                <p className="feed-post-text">{post.contenido}</p>

                {/* TARJETA DE EXPERIENCIA EN LA TIENDA SI APLICA */}
                {post.servicio_tienda_id && (
                  <div className="feed-store-card-attachment">
                    <div className="feed-store-card-info">
                      <strong>{post.servicio_tienda_titulo || 'Experiencia en la Tienda'}</strong>
                      <span>
                        {post.servicio_tienda_precio
                          ? `Desde ${formatCLP(post.servicio_tienda_precio)} / persona`
                          : 'Cupos Disponibles'}
                      </span>
                    </div>
                    <Link
                      to={`/tienda/${post.servicio_tienda_id}`}
                      className="feed-store-card-btn"
                    >
                      Ver Experiencia y Reservar
                    </Link>
                  </div>
                )}

                {/* GALERÍA DE FOTOS RESPONSIVA */}
                {photos.length > 0 && (
                  <div className={`feed-post-gallery count-${Math.min(photos.length, 4)}`}>
                    {photos.slice(0, 4).map((url, pIdx) => (
                      <img
                        key={pIdx}
                        src={url}
                        alt={`Expedición ${pIdx + 1}`}
                        className="feed-post-photo"
                        onClick={() => window.open(url, '_blank')}
                      />
                    ))}
                  </div>
                )}

                {/* METADATOS: LUGAR, PASAJEROS, EMPRESA */}
                <div className="feed-post-meta-row">
                  {post.lugar && (
                    <span className="feed-meta-pill">
                      <MapPin size={13} color="#0E5B4C" /> {post.lugar}
                    </span>
                  )}
                  {post.cantidad_pax && (
                    <span className="feed-meta-pill">
                      <Users size={13} color="#0E5B4C" /> {post.cantidad_pax} Aventureros
                    </span>
                  )}
                  {post.empresa_contratante && (
                    <span className="feed-meta-pill">
                      <Building2 size={13} color="#0E5B4C" /> Operado para: {post.empresa_contratante}
                    </span>
                  )}
                </div>

                {/* BARRA DE ACCIONES: LIKES, COMENTARIOS, SHARE */}
                <div className="feed-post-actions-bar">
                  <button
                    type="button"
                    className={`feed-action-btn ${isLiked ? 'liked' : ''}`}
                    onClick={() => handleLike(post.id)}
                  >
                    <Heart size={18} />
                    <span>{post.likes_count || 0}</span>
                  </button>

                  <button
                    type="button"
                    className="feed-action-btn"
                    onClick={() => handleToggleComments(post.id)}
                  >
                    <MessageCircle size={18} />
                    <span>{post.comentarios_count || 0} comentarios</span>
                  </button>

                  <button
                    type="button"
                    className="feed-action-btn"
                    style={{ marginLeft: 'auto' }}
                    onClick={() => handleShare(post)}
                  >
                    <Share2 size={16} /> Compartir
                  </button>
                </div>

                {/* SECCIÓN DESPLEGABLE DE COMENTARIOS MULTINIVEL */}
                {isCommentsOpen && (
                  <div className="feed-comments-container">
                    <div className="feed-comments-list">
                      {loadingComments ? (
                        <p style={{ fontSize: '0.82rem', color: '#64748b' }}>Cargando comentarios...</p>
                      ) : comments.length === 0 ? (
                        <p style={{ fontSize: '0.82rem', color: '#64748b', fontStyle: 'italic' }}>
                          Sé el primero en dejar un comentario o felicitación a este servicio.
                        </p>
                      ) : (
                        comments.map((comm) => (
                          <div key={comm.id} className="feed-comment-bubble">
                            <div className="feed-comment-header">
                              <strong style={{ fontSize: '0.85rem', color: '#0f172a' }}>
                                {comm.autor_nombre}
                              </strong>
                              <span className={`feed-comment-author-badge ${comm.autor_tipo || 'anonimo'}`}>
                                {comm.autor_badge || 'Viajero'}
                              </span>
                            </div>
                            <p className="feed-comment-text">{comm.comentario}</p>
                          </div>
                        ))
                      )}
                    </div>

                    {/* FORMULARIO PARA COMENTAR (MULTINIVEL: GUÍA, EMPRESA, PASAJERO, VISITANTE) */}
                    <form
                      onSubmit={(e) => handleAddComment(post.id, e)}
                      className="feed-new-comment-form"
                    >
                      <div className="feed-comment-inputs-row">
                        <input
                          type="text"
                          placeholder="Tu Nombre o Alias (ej: Matías / Guía Carlos)"
                          value={commentForm.autor_nombre}
                          onChange={(e) =>
                            setCommentForm((prev) => ({ ...prev, autor_nombre: e.target.value }))
                          }
                          required
                        />

                        <select
                          value={commentForm.autor_tipo}
                          onChange={(e) =>
                            setCommentForm((prev) => ({ ...prev, autor_tipo: e.target.value }))
                          }
                        >
                          <option value="pasajero">🎒 Fui Pasajero de este servicio</option>
                          <option value="guia">🛡️ Soy Guía Colega</option>
                          <option value="empresa">🏢 Soy Empresa / Agencia</option>
                          <option value="anonimo">👤 Viajero Explorador</option>
                        </select>
                      </div>

                      <textarea
                        rows={2}
                        className="feed-comment-textarea"
                        placeholder="Escribe tu comentario, reseña o saludo..."
                        value={commentForm.comentario}
                        onChange={(e) =>
                          setCommentForm((prev) => ({ ...prev, comentario: e.target.value }))
                        }
                        required
                      />

                      <div className="feed-comment-footer">
                        <span className="feed-comment-disclaimer">
                          🔒 Teléfonos y correos son protegidos contra desintermediación.
                        </span>
                        <button
                          type="submit"
                          className="feed-comment-submit-btn"
                          disabled={submittingComment}
                        >
                          <Send size={12} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
                          {submittingComment ? 'Publicando...' : 'Comentar'}
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};

export default GuideSocialFeed;
