import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../services/supabase';
import { MessageCircle, Calendar, User, ArrowRight, BookOpen, Send, Clock, X, MapPin, Star } from 'lucide-react';
import emailService from '../services/emailService';
import { mergeRelatosWithLocal } from '../services/relatosEditorialService';
import './Relatos.css';

const Relatos = () => {
  const [relatos, setRelatos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [newRelato, setNewRelato] = useState({ titulo: '', autor: '', hook: '', contenido: '', datos_clave: '', como_se_cuenta: '' });
  const [selectedFile, setSelectedFile] = useState(null);
  const [galleryFiles, setGalleryFiles] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchRelatos();
  }, []);

  const fetchRelatos = async () => {
    setLoading(true);
    try {
      let remoteData = [];
      const { data, error } = await supabase
        .from('relatos')
        .select('*, comentarios_relatos(count)')
        .eq('estado', 'aprobado')
        .order('fecha', { ascending: false });

      if (error) {
        console.error("Error fetching relatos:", error);
      } else {
        remoteData = data || [];
      }

      const enriched = mergeRelatosWithLocal(remoteData)
        .filter((r) => r.estado === 'aprobado')
        .sort((a, b) => {
          if (Boolean(a.destacado) !== Boolean(b.destacado)) {
            return a.destacado ? -1 : 1;
          }
          return new Date(b.fecha || 0).getTime() - new Date(a.fecha || 0).getTime();
        });

      setRelatos(enriched);
    } catch (error) {
      console.error("Error fetching relatos:", error);
      const localApproved = mergeRelatosWithLocal([])
        .filter((r) => r.estado === 'aprobado')
        .sort((a, b) => {
          if (Boolean(a.destacado) !== Boolean(b.destacado)) {
            return a.destacado ? -1 : 1;
          }
          return new Date(b.fecha || 0).getTime() - new Date(a.fecha || 0).getTime();
        });
      setRelatos(localApproved);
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

  const handleSumbitRelato = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      // Subir imagen primero
      let imageUrl = '';
      if (selectedFile) {
        imageUrl = await uploadFile(selectedFile, 'documentos', 'relatos');
      }

      let galleryUrls = [];
      if (galleryFiles && galleryFiles.length > 0) {
        for (let i = 0; i < galleryFiles.length; i++) {
          const url = await uploadFile(galleryFiles[i], 'documentos', 'relatos_galeria');
          if (url) galleryUrls.push(url);
        }
      }

      const { error } = await supabase.from('relatos').insert([{
        titulo: newRelato.titulo,
        autor: newRelato.autor,
        hook: newRelato.hook,
        contenido: newRelato.contenido,
        datos_clave: newRelato.datos_clave,
        como_se_cuenta: newRelato.como_se_cuenta,
        imagen_url: imageUrl,
        galeria_urls: galleryUrls,
        estado: 'pendiente',
        fecha: new Date().toISOString()
      }]);
      if (error) throw error;

      // Notificar al admin vía servicio transaccional
      try {
        await emailService.send('nuevo_relato', {
          tipo_solicitud: 'Nuevo Relato para Moderación',
          nombre: newRelato.autor,
          email: 'admin@guiaalacarta.cl',
          mensaje: `El usuario ${newRelato.autor} ha enviado un nuevo relato titulado "${newRelato.titulo}". Revisa el panel administrativo para aprobarlo.`
        });
      } catch (err) {
        console.error("Error al notificar relato:", err);
      }

      alert("¡Gracias! Tu relato ha sido enviado y está pendiente de moderación.");
      setIsFormOpen(false);
      setNewRelato({ titulo: '', autor: '', hook: '', contenido: '', datos_clave: '', como_se_cuenta: '' });
      setSelectedFile(null);
      setGalleryFiles([]);
    } catch (error) {
      console.error("Error submitting relato:", error);
      alert("Hubo un problema al enviar tu relato. Por favor, intenta nuevamente.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relatos-page">
      <section className="relatos-header">
        <div className="relatos-hero-bg"></div>
        <div className="container text-center">
          <span className="pre-title">Bitácora de Experiencias</span>
          <h1>Relatos de Chile</h1>
          <p className="bajada">Historias que transforman un recorrido en una experiencia real</p>
        </div>
      </section>

      <div className="footer-accent-bar" />

      <section className="relatos-grid-section">
        <div className="container">
          {loading ? (
            <div className="relatos-grid">
              {[1, 2, 3].map(n => (
                <div key={n} className="skeleton-loader">
                  <div className="skeleton-img"></div>
                  <div className="skeleton-content">
                    <div className="skeleton-line title"></div>
                    <div className="skeleton-line subtitle"></div>
                    <div className="skeleton-line text"></div>
                    <div className="skeleton-line text short"></div>
                  </div>
                </div>
              ))}
            </div>
          ) : relatos.length > 0 ? (
            <div className="relatos-grid">
              {relatos.map((relato) => (
                <div key={relato.id} className="relato-card">
                  <div className="relato-card-image" style={{ backgroundImage: `url(${relato.imagen_url || 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=800&q=80'})` }}>
                    <div className="relato-card-overlay" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', right: '15px' }}>
                      <span className="relato-tag">{relato.categoria || 'Historia Local'}</span>
                      {relato.destacado && (
                        <span
                          className="relato-tag"
                          style={{
                            background: '#fef3c7',
                            color: '#92400e',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                        >
                          <Star size={12} fill="#d97706" color="#d97706" /> Destacado
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="relato-card-content">
                    <div className="relato-meta" style={{ flexWrap: 'wrap', rowGap: '6px' }}>
                      <span><Calendar size={14} /> {new Date(relato.fecha).toLocaleDateString('es-CL')}</span>
                      <span><User size={14} /> {relato.autor}</span>
                      {relato.ubicacion && (
                        <span><MapPin size={14} /> {relato.ubicacion}</span>
                      )}
                      <span><Clock size={14} /> {relato.tiempo_lectura_min || 1} min lectura</span>
                    </div>
                    <h3>{relato.titulo}</h3>
                    <p>{relato.hook || relato.resumen}</p>
                    <div className="relato-card-footer">
                      <span className="comentarios-count">
                        <MessageCircle size={16} /> {relato.comentarios_relatos?.[0]?.count || 0}
                      </span>
                      <Link to={`/relatos/${relato.id}`} className="read-more-btn">
                        Leer más <ArrowRight size={16} />
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state text-center" style={{ padding: '4rem', background: 'rgba(255, 255, 255, 0.3)', borderRadius: '16px', border: '1px dashed rgba(14, 91, 76, 0.2)' }}>
              <BookOpen size={48} color="#94a3b8" style={{ marginBottom: '1rem' }} />
              <h3>Aún no hay relatos publicados</h3>
              <p>Sé el primero en compartir una experiencia única.</p>
              <button onClick={() => setIsFormOpen(true)} className="btn btn-primary mt-4">Escribir el primer relato</button>
            </div>
          )}
        </div>
      </section>

      <div className="footer-accent-bar" />

      <section className="relatos-cta">
        <div className="container text-center">
          <div className="cta-glass-box">
            <h2>¿Tienes una historia que contar?</h2>
            <p>Nuestra comunidad crece con las vivencias de cada guía. Si quieres compartir tu experiencia, envíanos tu relato ahora.</p>
            <button onClick={() => setIsFormOpen(true)} className="btn btn-primary">Escribir un relato</button>
          </div>
        </div>
      </section>

      <div className="footer-accent-bar" />

      {/* SECCIÓN COLABORADOR */}
      <section className="relatos-colaborador-section" style={{ padding: '80px 0', backgroundColor: '#CDE0CC' }}>
        <div className="container" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', maxWidth: '800px' }}>
          <img 
            src="/biblioteca-turismo-logo.webp" 
            alt="Biblioteca del Turismo" 
            className="colaborador-logo"
            loading="lazy"
          />
          <h3 style={{ color: 'var(--c-primary-dark)', fontSize: '1.8rem', marginBottom: '20px' }}>
            Contenido desarrollado en colaboración con la Biblioteca del Turismo
          </h3>
          <p style={{ color: '#555', fontSize: '1.1rem', lineHeight: '1.7', marginBottom: '15px' }}>
            Esta iniciativa busca rescatar, preservar y compartir relatos que forman parte del patrimonio cultural y turístico de Chile.
          </p>
          <p style={{ color: '#555', fontSize: '1.1rem', lineHeight: '1.7', marginBottom: '25px' }}>
            La Biblioteca del Turismo aporta contenido validado, contribuyendo a que guías y viajeros accedan a información confiable y de calidad.
          </p>
          <p style={{ fontWeight: 'bold', color: 'var(--c-primary)', fontSize: '1.2rem' }}>
            ¡Únete y descubre más contenidos!
          </p>
        </div>
      </section>

      <div className="footer-accent-bar" />

      {/* MODAL FORMULARIO DE RELATO */}
      {isFormOpen && (
        <div className="modal-overlay">
          <div className="modal-content relato-form-modal">
            <button className="close-modal" onClick={() => setIsFormOpen(false)}><X /></button>
            <div className="modal-header">
              <h2>Compartir mi Historia</h2>
              <p>Tu relato será revisado por nuestro equipo antes de ser publicado.</p>
            </div>
            <form onSubmit={handleSumbitRelato} className="relato-form" style={{ opacity: submitting ? 0.6 : 1, pointerEvents: submitting ? 'none' : 'auto', transition: 'opacity 0.3s' }}>
              <div className="form-grid">
                <div className="form-group">
                  <label>Título del Relato</label>
                  <input 
                    type="text" 
                    placeholder="Ej: Amanecer en las Torres del Paine" 
                    className="form-control"
                    value={newRelato.titulo}
                    onChange={e => setNewRelato({...newRelato, titulo: e.target.value})}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Nombre del Autor o Actores Múltiples</label>
                  <input 
                    type="text" 
                    placeholder="Ej: Juan Pérez y María Gómez" 
                    className="form-control"
                    value={newRelato.autor}
                    onChange={e => setNewRelato({...newRelato, autor: e.target.value})}
                    required
                  />
                </div>
              </div>
              <div className="form-group">
                <label>Hook (Gancho del relato)</label>
                <textarea 
                  placeholder="Una frase cautivadora para atrapar al lector..." 
                  className="form-control"
                  style={{ height: '80px' }}
                  value={newRelato.hook}
                  onChange={e => setNewRelato({...newRelato, hook: e.target.value})}
                  required
                ></textarea>
              </div>
              <div className="form-group">
                <label>Contenido del Relato</label>
                <textarea 
                  placeholder="Escribe tu historia aquí con todo el detalle posible..." 
                  className="form-control"
                  style={{ height: '200px' }}
                  value={newRelato.contenido}
                  onChange={e => setNewRelato({...newRelato, contenido: e.target.value})}
                  required
                ></textarea>
              </div>
              <div className="form-group">
                <label>Datos Clave del Relato</label>
                <textarea 
                  placeholder="Ej: Altitud, dificultad, mejor época para ir, flora/fauna importante..." 
                  className="form-control"
                  style={{ height: '100px' }}
                  value={newRelato.datos_clave}
                  onChange={e => setNewRelato({...newRelato, datos_clave: e.target.value})}
                  required
                ></textarea>
              </div>
              <div className="form-group">
                <label>¿Cómo se cuenta este relato en terreno?</label>
                <textarea 
                  placeholder="Explica en qué momento del tour lo cuentas, en qué lugar específico, de qué manera..." 
                  className="form-control"
                  style={{ height: '100px' }}
                  value={newRelato.como_se_cuenta}
                  onChange={e => setNewRelato({...newRelato, como_se_cuenta: e.target.value})}
                  required
                ></textarea>
              </div>
              <div className="form-group">
                <label>Foto de Portada (Principal)</label>
                <div className="file-upload-wrapper">
                  <input 
                    type="file" 
                    accept="image/*"
                    className="form-control"
                    onChange={e => setSelectedFile(e.target.files[0])}
                    required
                  />
                  <p className="file-help">Sube una imagen representativa principal de tu historia (JPG, PNG).</p>
                </div>
              </div>
              <div className="form-group">
                <label>Galería de Fotos Adicionales</label>
                <div className="file-upload-wrapper">
                  <input 
                    type="file" 
                    accept="image/*"
                    multiple
                    className="form-control"
                    onChange={e => setGalleryFiles(Array.from(e.target.files))}
                  />
                  <p className="file-help">Sube otras imágenes para acompañar tu relato en una galería.</p>
                </div>
              </div>
              <button type="submit" className="btn btn-primary w-full" disabled={submitting}>
                {submitting ? 'Subiendo imagen y relato...' : 'Enviar para Revisión'} <Send size={18} style={{ marginLeft: '10px' }} />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Relatos;
