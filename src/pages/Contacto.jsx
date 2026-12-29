import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MapPin, Mail, Phone, Send, MessageCircle, CheckCircle2 } from 'lucide-react';
import { supabase } from '../services/supabase';
import emailService from '../services/emailService';
import SEOHead from '../components/SEOHead';
import './Contacto.css';

const Contacto = () => {
  const [searchParams] = useSearchParams();
  const [tipoServicio, setTipoServicio] = useState('Seleccione una opción...');
  const [enviado, setEnviado] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    contacto_nombre: '',
    empresa: '',
    cargo: '',
    telefono: '',
    email: '',
    idioma: '',
    comentarios: ''
  });

  useEffect(() => {
    const s = searchParams.get('servicio');
    if (s === 'giras-estudio') {
      setTipoServicio('Coordinación de Giras de Estudio');
    } else if (s === 'nieve') {
      setTipoServicio('Operación en Nieve y Centros Invernales');
    } else if (s === 'guia-sos') {
      setTipoServicio('Requerimientos de último minuto (Guía SOS)');
    } else if (s === 'provision-guias') {
      setTipoServicio('Provisión de guías por tour');
    }
  }, [searchParams]);

  const handleChange = (e) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const servicioElegido = tipoServicio !== 'Seleccione una opción...' ? tipoServicio : 'Consulta General';
      const resumenComentarios = [
        formData.cargo ? `Cargo: ${formData.cargo}` : '',
        `Servicio: ${servicioElegido}`,
        formData.comentarios || ''
      ].filter(Boolean).join(' | ');

      await supabase.from('reservas').insert([{
        empresa: formData.empresa || 'Particular / Empresa',
        contacto_nombre: formData.contacto_nombre,
        email: formData.email,
        telefono: formData.telefono,
        fecha_servicio: new Date().toISOString().slice(0, 10),
        pax: 1,
        destino: servicioElegido,
        idioma: formData.idioma || 'Español',
        nivel_guia: 'Por definir',
        comentarios: resumenComentarios,
        estado: 'nueva'
      }]);

      try {
        await emailService.send('contacto_corporativo', {
          tipo_solicitud: `Contacto Corporativo: ${servicioElegido}`,
          nombre: `${formData.contacto_nombre} (${formData.empresa || 'Sin empresa'})`,
          email: formData.email,
          mensaje: `Teléfono: ${formData.telefono}\nIdioma(s): ${formData.idioma || 'Español'}\nDetalle: ${resumenComentarios}`
        });
      } catch {
        // continuar si falla envío secundario de email
      }

      setEnviado(true);
    } catch (err) {
      console.error('Error al enviar formulario de contacto:', err);
      alert('Hubo un problema al enviar tu solicitud. Por favor intenta nuevamente o escríbenos por WhatsApp.');
    } finally {
      setLoading(false);
    }
  };
  return (
    <div className="section contacto-page">
      <SEOHead
        title="Contacto y Alianzas Comerciales | Guía a la Carta"
        description="Ponte en contacto con nuestro equipo comercial y operativo para cotizar servicios turísticos o resolver dudas operativas."
        canonical="/contacto"
      />
      <div className="container text-center mb-5">
        <h1 style={{color: 'var(--c-primary-dark)', marginBottom: '1rem'}}>Conversemos sobre tu operación</h1>
        <p style={{fontSize: '1.15rem', color: 'var(--c-text-light)', maxWidth: '700px', margin: '0 auto'}}>
          Si tu empresa necesita fortalecer su operación turística con guías certificados y una coordinación más confiable, escríbenos o agenda una reunión.
        </p>
      </div>

      <div className="footer-accent-bar" />

      <div className="container contacto-grid">
        
        <div className="contacto-info-card">
          <h3 className="mb-4">Información de Contacto</h3>
          
          <div style={{display: 'flex', flexDirection: 'column', gap: '2rem'}}>
            <div style={{display: 'flex', gap: '1rem', alignItems: 'flex-start'}}>
              <div style={{color: 'var(--c-accent)'}}><MapPin size={24}/></div>
              <div>
                <strong>Dirección Operativa</strong>
                <p>Santiago, Región Metropolitana, Chile</p>
              </div>
            </div>
            
            <div style={{display: 'flex', gap: '1rem', alignItems: 'flex-start'}}>
              <div style={{color: 'var(--c-accent)'}}><Phone size={24}/></div>
              <div>
                <strong>Teléfono / WhatsApp</strong>
                <p>+56 9 5604 8293</p>
              </div>
            </div>

            <div style={{display: 'flex', gap: '1rem', alignItems: 'flex-start'}}>
              <div style={{color: 'var(--c-accent)'}}><Mail size={24}/></div>
              <div>
                <strong>Email</strong>
                <p>guiaalacartaoficial@gmail.com</p>
              </div>
            </div>
          </div>

          <div className="mt-5">
            <a href="https://wa.me/56956048293" target="_blank" rel="noreferrer" className="btn btn-whatsapp-full">
              <MessageCircle size={20} style={{marginRight: '10px'}}/> Hablar por WhatsApp
            </a>
          </div>
        </div>

        <div className="contacto-form-card">
          {enviado ? (
            <div style={{ textAlign: 'center', padding: '2.5rem 1rem' }}>
              <CheckCircle2 size={56} style={{ color: '#0E5B4C', margin: '0 auto 1rem' }} />
              <h3 style={{ color: 'var(--c-primary-dark)', marginBottom: '0.75rem' }}>¡Solicitud Enviada con Éxito!</h3>
              <p style={{ color: 'var(--c-text-light)', marginBottom: '1.5rem', lineHeight: 1.6 }}>
                Hemos recibido tu requerimiento y nuestro equipo de operaciones se pondrá en contacto contigo a la brevedad.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setEnviado(false);
                  setFormData({ contacto_nombre: '', empresa: '', cargo: '', telefono: '', email: '', idioma: '', comentarios: '' });
                }}
              >
                Enviar otra solicitud
              </button>
            </div>
          ) : (
            <>
              <h3 className="mb-4">Envíanos una solicitud</h3>
              <form onSubmit={handleSubmit}>
                <div className="form-grid-2">
                  <div className="form-group">
                    <label className="form-label text-dark-blue">Nombre y Apellido *</label>
                    <input type="text" name="contacto_nombre" value={formData.contacto_nombre} onChange={handleChange} className="form-control" placeholder="Ej: Juan Pérez" required />
                  </div>
                  <div className="form-group">
                    <label className="form-label text-dark-blue">Empresa *</label>
                    <input type="text" name="empresa" value={formData.empresa} onChange={handleChange} className="form-control" placeholder="Nombre de tu empresa" required />
                  </div>
                </div>

                <div className="form-grid-2">
                  <div className="form-group">
                    <label className="form-label text-dark-blue">Cargo</label>
                    <input type="text" name="cargo" value={formData.cargo} onChange={handleChange} className="form-control" placeholder="Tu cargo actual" />
                  </div>
                  <div className="form-group">
                    <label className="form-label text-dark-blue">Teléfono / WhatsApp *</label>
                    <input type="tel" name="telefono" value={formData.telefono} onChange={handleChange} className="form-control" placeholder="+56 9..." required />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label text-dark-blue">Correo Electrónico *</label>
                  <input type="email" name="email" value={formData.email} onChange={handleChange} className="form-control" placeholder="tu@empresa.com" required />
                </div>

                <div className="form-grid-2">
                  <div className="form-group">
                    <label className="form-label text-dark-blue">Tipo de servicio requerido</label>
                    <select
                      className="form-control"
                      value={tipoServicio}
                      onChange={(e) => setTipoServicio(e.target.value)}
                    >
                      <option value="Seleccione una opción...">Seleccione una opción...</option>
                      <option value="Coordinación de Giras de Estudio">Coordinación de Giras de Estudio (Nuevo)</option>
                      <option value="Provisión de guías por tour">Provisión de guías por tour</option>
                      <option value="Cobertura de temporada alta">Cobertura de temporada alta</option>
                      <option value="Servicio operativo completo">Servicio operativo completo</option>
                      <option value="Requerimientos de último minuto (Guía SOS)">Requerimientos de último minuto (Guía SOS)</option>
                      <option value="Operación en Nieve y Centros Invernales">Operación en Nieve y Centros Invernales</option>
                      <option value="DrivePlus+ (Transporte + Conductor)">DrivePlus+ (Transporte + Conductor)</option>
                      <option value="Otro">Otro</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label text-dark-blue">Idioma(s)</label>
                    <input type="text" name="idioma" value={formData.idioma} onChange={handleChange} className="form-control" placeholder="Ej: Inglés, Portugués..." />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label text-dark-blue">
                    {tipoServicio === 'Coordinación de Giras de Estudio'
                      ? 'Detalles del programa de gira (Destino, fechas, cantidad y edad de estudiantes, requerimientos)'
                      : 'Mensaje o necesidad específica *'}
                  </label>
                  <textarea
                    name="comentarios"
                    value={formData.comentarios}
                    onChange={handleChange}
                    className="form-textarea"
                    placeholder={
                      tipoServicio === 'Coordinación de Giras de Estudio'
                        ? 'Indícanos: destino, duración, cantidad aproximada de estudiantes, edades, cantidad de adultos acompañantes y si requieres coordinadores de apoyo o jefatura...'
                        : 'Cuéntanos más sobre cómo podemos ayudarte con tu operación...'
                    }
                    rows="4"
                    required
                  ></textarea>
                </div>
                
                <button type="submit" disabled={loading} className="btn btn-primary" style={{width: '100%', fontSize: '1.1rem', marginTop: '1rem'}}>
                  <Send size={18} style={{marginRight: '8px', display: 'inline-block'}}/> {loading ? 'Enviando...' : 'Enviar Solicitud'}
                </button>
              </form>
            </>
          )}
        </div>

      </div>
    </div>
  );
};

export default Contacto;
