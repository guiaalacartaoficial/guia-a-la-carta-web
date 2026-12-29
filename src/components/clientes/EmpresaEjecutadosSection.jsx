import React, { useState } from 'react';
import { RefreshCw, Star, Repeat } from 'lucide-react';
import { supabase } from '../../services/supabase';
import { formatProtectedGuideName } from '../../services/profileService';

const EmpresaEjecutadosSection = ({
  empresaUser,
  serviciosEjecutados,
  evaluacionesB2B,
  setEvaluacionesB2B,
  fetchPortalData,
  handleRepeatService,
}) => {
  const [evalForms, setEvalForms] = useState({});
  const [submittingEval, setSubmittingEval] = useState({});

  const handleEvalChange = (key, field, value) => {
    setEvalForms((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] || {
          nota_puntualidad: 5,
          nota_conocimiento: 5,
          nota_presentacion: 5,
          nota_manejo_grupo: 5,
          comentario: '',
        }),
        [field]: value,
      },
    }));
  };

  const handleSubmitEvaluation = async (resItem) => {
    const key = `${resItem.guias?.id}_${resItem.fecha}`;
    const formData = evalForms[key] || {
      nota_puntualidad: 5,
      nota_conocimiento: 5,
      nota_presentacion: 5,
      nota_manejo_grupo: 5,
      comentario: '',
    };

    setSubmittingEval((prev) => ({ ...prev, [key]: true }));

    try {
      const nPunt = parseInt(formData.nota_puntualidad, 10);
      const nCon = parseInt(formData.nota_conocimiento, 10);
      const nPres = parseInt(formData.nota_presentacion, 10);
      const nMan = parseInt(formData.nota_manejo_grupo, 10);
      const promedio = parseFloat(((nPunt + nCon + nPres + nMan) / 4).toFixed(2));

      const newEval = {
        guia_id: resItem.guias.id,
        empresa_id: empresaUser.id,
        fecha_servicio: resItem.fecha,
        nombre_servicio: resItem.nombre_servicio || null,
        nota_puntualidad: nPunt,
        nota_conocimiento: nCon,
        nota_presentacion: nPres,
        nota_manejo_grupo: nMan,
        promedio_general: promedio,
        comentario: formData.comentario || null,
      };

      if (!String(empresaUser.id).startsWith('demo-')) {
        const { data, error } = await supabase
          .from('evaluaciones_guias')
          .insert([newEval])
          .select()
          .single();
        if (error) throw error;
        setEvaluacionesB2B((prev) => ({ ...prev, [key]: data }));
      } else {
        setEvaluacionesB2B((prev) => ({ ...prev, [key]: newEval }));
      }
    } catch (err) {
      console.error('Error guardando evaluación:', err);
      alert('No se pudo guardar la evaluación.');
    } finally {
      setSubmittingEval((prev) => ({ ...prev, [key]: false }));
    }
  };

  return (
    <section className="portal-full-width-section" style={{ padding: '2rem' }}>
      <div
        className="tab-section-header"
        style={{ padding: 0, border: 'none', marginBottom: '2rem', background: 'none' }}
      >
        <div>
          <h3>Historial de Servicios Ejecutados y Evaluación</h3>
          <p style={{ color: '#64748b', fontSize: '0.92rem', marginTop: '4px' }}>
            Evalúa el desempeño de los guías o vuelve a programar el mismo servicio en otra fecha con 1 clic.
          </p>
        </div>
        <button onClick={fetchPortalData} className="btn-portal-refresh">
          <RefreshCw size={14} /> Actualizar
        </button>
      </div>

      {serviciosEjecutados.length === 0 ? (
        <div className="portal-empty-state">
          <div className="empty-icon">
            <Star size={30} />
          </div>
          <h4>Sin servicios ejecutados aún</h4>
          <p>Las reservas cuya fecha ya haya pasado aparecerán aquí.</p>
        </div>
      ) : (
        <div className="executed-services-grid">
          {serviciosEjecutados.map((res) => {
            const key = `${res.guias?.id}_${res.fecha}`;
            const existingEval = evaluacionesB2B[key];
            const formState = evalForms[key] || {
              nota_puntualidad: 5,
              nota_conocimiento: 5,
              nota_presentacion: 5,
              nota_manejo_grupo: 5,
              comentario: '',
            };
            const isSubmitting = submittingEval[key];

            return (
              <div key={res.id} className="executed-service-card">
                <div
                  style={{
                    padding: '1.25rem',
                    borderBottom: '1px solid #f1f5f9',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    backgroundColor: '#f8fafc',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <img
                      src={res.guias?.foto_url || '/logo.webp'}
                      alt={res.guias?.nombre}
                      style={{
                        width: '48px',
                        height: '48px',
                        borderRadius: '50%',
                        objectFit: 'cover',
                      }}
                    />
                    <div>
                      <h4 style={{ margin: 0, color: '#0f172a', fontSize: '1.05rem' }}>
                        {formatProtectedGuideName(res.guias?.nombre)}
                      </h4>
                      {res.nombre_servicio && (
                        <span
                          style={{
                            fontSize: '0.82rem',
                            color: '#0E5B4C',
                            fontWeight: 700,
                            display: 'block',
                          }}
                        >
                          🗺️ {res.nombre_servicio}
                        </span>
                      )}
                      <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                        Ejecutado el{' '}
                        {new Date(res.fecha + 'T00:00:00').toLocaleDateString('es-CL')}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="b2b-action-chip"
                    onClick={() => handleRepeatService(res)}
                    title="Volver a solicitar este mismo tour y guía para otra fecha"
                  >
                    <Repeat size={13} /> Repetir Tour
                  </button>
                </div>

                <div style={{ padding: '1.5rem' }}>
                  {existingEval ? (
                    <div>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          marginBottom: '0.75rem',
                        }}
                      >
                        <strong style={{ color: '#166534' }}>
                          ✓ Evaluación Corporativa Registrada
                        </strong>
                        <strong style={{ color: '#eab308' }}>
                          ★ {existingEval.promedio_general} / 5.0
                        </strong>
                      </div>
                      {existingEval.comentario && (
                        <p
                          style={{
                            margin: 0,
                            padding: '0.75rem',
                            background: '#f8fafc',
                            borderRadius: '8px',
                            fontStyle: 'italic',
                          }}
                        >
                          &ldquo;{existingEval.comentario}&rdquo;
                        </p>
                      )}
                    </div>
                  ) : (
                    <div>
                      <h5 style={{ marginTop: 0, marginBottom: '0.85rem' }}>
                        Calificar Desempeño del Guía
                      </h5>
                      {[
                        { id: 'nota_puntualidad', label: 'Puntualidad y Asistencia' },
                        { id: 'nota_conocimiento', label: 'Conocimiento de Ruta' },
                        { id: 'nota_presentacion', label: 'Presentación Personal' },
                        { id: 'nota_manejo_grupo', label: 'Liderazgo y Empatía' },
                      ].map((item) => (
                        <div
                          key={item.id}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginBottom: '0.5rem',
                          }}
                        >
                          <span style={{ fontSize: '0.85rem' }}>{item.label}</span>
                          <div style={{ display: 'flex', gap: '4px' }}>
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star
                                key={star}
                                size={18}
                                onClick={() => handleEvalChange(key, item.id, star)}
                                fill={formState[item.id] >= star ? '#eab308' : 'none'}
                                color={formState[item.id] >= star ? '#eab308' : '#cbd5e1'}
                                style={{ cursor: 'pointer' }}
                              />
                            ))}
                          </div>
                        </div>
                      ))}

                      <textarea
                        placeholder="Comentarios sobre el desempeño del guía..."
                        value={formState.comentario}
                        onChange={(e) => handleEvalChange(key, 'comentario', e.target.value)}
                        rows={2}
                        style={{
                          width: '100%',
                          padding: '0.65rem',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          marginTop: '0.5rem',
                          marginBottom: '0.75rem',
                        }}
                      />

                      <button
                        onClick={() => handleSubmitEvaluation(res)}
                        disabled={isSubmitting}
                        className="btn-book-guide"
                      >
                        {isSubmitting ? 'Guardando...' : 'Enviar Evaluación Oficial'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

export default EmpresaEjecutadosSection;
