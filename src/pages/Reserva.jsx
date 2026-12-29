import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { getUnifiedSession } from '../services/authService';
import SolicitudWizard from '../components/SolicitudWizard';
import SEOHead from '../components/SEOHead';
import '../components/Marketplace.css';

/**
 * /reservar — Punto único de entrada del embudo del Marketplace (Paso 6).
 * Recibe contexto desde la Tienda, el perfil público del guía, el calendario o Servicios:
 *   ?guia_id= &guia_nombre= &codigo= &servicio_id= &servicio= &precio= &nivel= &region= &fecha= &tipo=
 */
const Reserva = () => {
  const [params] = useSearchParams();
  const session = getUnifiedSession();

  // Compatibilidad con enlaces antiguos (?guia=Nombre (CODIGO))
  const legacyGuia = params.get('guia') || '';
  const legacyCodigo = params.get('codigo') || '';

  const initial = {
    guia_id: params.get('guia_id') || '',
    guia_nombre: params.get('guia_nombre') || (params.get('guia_id') ? legacyGuia : ''),
    codigo: legacyCodigo,
    servicio_id: params.get('servicio_id') || '',
    servicio: params.get('servicio') || '',
    precio: params.get('precio') || '',
    nivel: params.get('nivel') || '',
    region: params.get('region') || '',
    fecha: params.get('fecha') || '',
    tipo: params.get('tipo') || 'guiado',
  };

  return (
    <div className="m6-page">
      <SEOHead
        title="Cotizar y Reservar Guías o Servicios Operativos | Guía a la Carta"
        description="Wizard de reserva y cotización transparente para guías de turismo en Chile. Match inteligente, confirmación con Webpay Plus o facturación semanal para agencias."
        canonical="/reservar"
        keywords="reservar guia chile, cotizar guia turistico, contratar guia de viaje, webpay guias"
      />
      <section className="m6-hero">
        <div className="container">
          <h1>Solicita tu guía o servicio operativo</h1>
          <p>
            Asistente en 4 pasos con precio transparente. Si tu empresa tiene cuenta, el servicio se acumula en tu estado de
            cuenta semanal; si no, pagas con Webpay una vez que el guía acepta.
          </p>
        </div>
      </section>
      <section className="container m6-container">
        <SolicitudWizard key={`${initial.guia_id}-${initial.servicio_id}-${initial.fecha}`} session={session} initial={initial} />
      </section>
    </div>
  );
};

export default Reserva;
