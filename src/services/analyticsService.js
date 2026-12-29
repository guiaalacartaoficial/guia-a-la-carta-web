/**
 * analyticsService.js
 * Motor central de analítica y medición de embudo para Guía a la Carta Chile.
 * Soporta GA4 (Google Analytics 4 vía VITE_GA4_MEASUREMENT_ID) y modo demo/offline con eventos DOM.
 */

const GA_ID = import.meta.env.VITE_GA4_MEASUREMENT_ID || 'G-23M2MV0YLV';
const IS_DEV = import.meta.env.DEV;

// Inicialización diferida de Google Analytics 4
let isInitialized = false;

function initGA4() {
  if (isInitialized || typeof window === 'undefined' || !GA_ID) return;

  try {
    // Si la etiqueta de Google ya fue cargada en index.html, reutilizarla sin duplicar el script
    const existingTag = document.querySelector('script[src*="googletagmanager.com/"]');
    if (existingTag || typeof window.gtag === 'function') {
      window.dataLayer = window.dataLayer || [];
      if (typeof window.gtag !== 'function') {
        window.gtag = function gtag() {
          window.dataLayer.push(arguments);
        };
      }
      isInitialized = true;
      if (IS_DEV) console.info(`%c[Analytics]%c Etiqueta de Google detectada en index.html (${GA_ID})`, 'background:#0E5B4C;color:#fff;padding:2px 6px;border-radius:4px;', '');
      return;
    }

    // Fallback: inyectar script de Google si no está presente en el HTML
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtm.js?id=${GA_ID}`;
    document.head.appendChild(script);

    window.dataLayer = window.dataLayer || [];
    function gtag() {
      window.dataLayer.push(arguments);
    }
    window.gtag = gtag;
    gtag('js', new Date());
    gtag('config', GA_ID, {
      send_page_view: false // Gestionado manualmente en SPA
    });

    isInitialized = true;
    if (IS_DEV) console.info(`%c[Analytics]%c GA4 Inicializado con ID: ${GA_ID}`, 'background:#0E5B4C;color:#fff;padding:2px 6px;border-radius:4px;', '');
  } catch (err) {
    console.warn('[Analytics] Error inicializando GA4:', err);
  }
}

/**
 * Disparador unificado de eventos
 */
function sendEvent(eventName, params = {}) {
  // Inicializar GA si aún no se hizo
  if (!isInitialized && GA_ID) {
    initGA4();
  }

  const enrichedParams = {
    ...params,
    timestamp: new Date().toISOString(),
    platform: 'guiaalacarta_spa'
  };

  // 1. Enviar a Google Analytics si está disponible
  if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
    window.gtag('event', eventName, enrichedParams);
  }

  // 2. Disparar Evento en DOM local para auditoría o debugging
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('guia_analytics', {
        detail: { eventName, params: enrichedParams }
      })
    );
  }

  // 3. Logger en entorno de desarrollo
  if (IS_DEV) {
    console.log(
      `%c[Analytics: ${eventName}]%c`,
      'background:#0E5B4C;color:#9FC05A;font-weight:bold;padding:2px 6px;border-radius:3px;',
      '',
      enrichedParams
    );
  }
}

export const analyticsService = {
  /**
   * Registra una vista de página en el Router SPA
   */
  trackPageView(path, title) {
    sendEvent('page_view', {
      page_path: path,
      page_title: title || document.title,
      page_location: window.location.href
    });
  },

  /**
   * Registra filtros aplicados en el buscador de guías
   */
  trackSearchFilters({ region, idioma, especialidad, totalResults }) {
    sendEvent('search_guides', {
      search_term_region: region || 'todos',
      search_term_idioma: idioma || 'todos',
      search_term_especialidad: especialidad || 'todos',
      results_count: totalResults || 0
    });
  },

  /**
   * Vista de perfil de un guía individual
   */
  trackGuideProfileView(guideId, guideName, region) {
    sendEvent('view_guide_profile', {
      guide_id: guideId,
      guide_name: guideName,
      guide_region: region
    });
  },

  /**
   * Avance en el embudo del wizard de reserva / solicitud
   * Paso 1: Configuración (Tipo, Fechas, Idioma)
   * Paso 2: Selección de Guía o Match Automático
   * Paso 3: Identificación (B2B con RUT o Cliente Particular)
   * Paso 4: Confirmación & Envío a Webpay
   */
  trackFunnelStep(stepNumber, stepName, extraData = {}) {
    sendEvent('booking_funnel_step', {
      step_number: stepNumber,
      step_name: stepName,
      ...extraData
    });
  },

  /**
   * Solicitud de cotización o reserva enviada
   */
  trackBookingSubmission({ orderId, totalAmount, clientType, paymentType, guideCount }) {
    sendEvent('booking_submitted', {
      order_id: orderId,
      value: totalAmount,
      currency: 'CLP',
      client_type: clientType, // 'b2b_empresa' | 'particular'
      payment_type: paymentType, // 'webpay' | 'facturacion_semanal'
      items_count: guideCount || 1
    });
  },

  /**
   * Transacción en Webpay Plus
   */
  trackWebpayTransaction({ token, orderId, status, amount }) {
    sendEvent('webpay_transaction', {
      tbk_token: token,
      order_id: orderId,
      transaction_status: status, // 'AUTHORIZED', 'REJECTED', 'PENDING'
      value: amount,
      currency: 'CLP'
    });
  },

  /**
   * Registro de nueva empresa B2B
   */
  trackCompanyRegistration({ rut, region }) {
    sendEvent('company_registered', {
      company_rut: rut,
      region: region,
      status: 'pending_validation'
    });
  },

  /**
   * Valoración o reseña enviada a un guía
   */
  trackReviewSubmitted({ guideId, rating, badgesCount }) {
    sendEvent('review_submitted', {
      guide_id: guideId,
      rating: rating,
      badges_granted: badgesCount || 0
    });
  },

  /**
   * Interacción con el prompt PWA
   */
  trackPWAInstallPrompt(action) {
    sendEvent('pwa_prompt_interaction', {
      action: action // 'prompt_shown' | 'install_accepted' | 'install_dismissed'
    });
  }
};

export default analyticsService;
