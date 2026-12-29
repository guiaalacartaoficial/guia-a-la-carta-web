import { useEffect } from 'react';

/**
 * SEOHead - Componente nativo y liviano para gestión de Meta Tags y Schema JSON-LD
 * Totalmente compatible con React 19 sin dependencias externas propensas a conflictos.
 */
export default function SEOHead({
  title,
  description,
  canonical,
  ogImage = 'https://guiaalacarta.cl/logo.webp',
  ogType = 'website',
  keywords,
  schemaJson = null
}) {
  useEffect(() => {
    // 1. Título del Documento
    const fullTitle = title 
      ? (title.includes('Guía a la Carta') ? title : `${title} | Guía a la Carta`)
      : 'Guía a la Carta | Tu red confiable de guías en todo Chile';
    document.title = fullTitle;

    // Helper para actualizar o crear meta tags
    const setMetaTag = (attribute, name, content) => {
      if (!content) return;
      let el = document.querySelector(`meta[${attribute}="${name}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attribute, name);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    // Helper para link tags (canonical, etc.)
    const setLinkTag = (rel, href) => {
      if (!href) return;
      let el = document.querySelector(`link[rel="${rel}"]`);
      if (!el) {
        el = document.createElement('link');
        el.setAttribute('rel', rel);
        document.head.appendChild(el);
      }
      const absoluteHref = href.startsWith('http') ? href : `https://guiaalacarta.cl${href.startsWith('/') ? '' : '/'}${href}`;
      el.setAttribute('href', absoluteHref);
    };

    // 2. Meta básicos
    if (description) {
      setMetaTag('name', 'description', description);
    }
    if (keywords) {
      setMetaTag('name', 'keywords', keywords);
    }

    // 3. Canonical
    if (canonical) {
      setLinkTag('canonical', canonical);
    }

    // 4. Open Graph (Facebook, WhatsApp, LinkedIn)
    setMetaTag('property', 'og:title', fullTitle);
    if (description) {
      setMetaTag('property', 'og:description', description);
    }
    setMetaTag('property', 'og:type', ogType);
    setMetaTag('property', 'og:image', ogImage);
    const currentUrl = canonical 
      ? (canonical.startsWith('http') ? canonical : `https://guiaalacarta.cl${canonical.startsWith('/') ? '' : '/'}${canonical}`)
      : window.location.href;
    setMetaTag('property', 'og:url', currentUrl);

    // 5. Twitter Card
    setMetaTag('property', 'twitter:card', 'summary_large_image');
    setMetaTag('property', 'twitter:title', fullTitle);
    if (description) {
      setMetaTag('property', 'twitter:description', description);
    }
    setMetaTag('property', 'twitter:image', ogImage);

    // 6. Schema.org JSON-LD
    let scriptEl = document.getElementById('seo-schema-jsonld');
    if (schemaJson) {
      if (!scriptEl) {
        scriptEl = document.createElement('script');
        scriptEl.id = 'seo-schema-jsonld';
        scriptEl.type = 'application/ld+json';
        document.head.appendChild(scriptEl);
      }
      try {
        scriptEl.textContent = JSON.stringify(schemaJson, null, 2);
      } catch (err) {
        console.warn('Error serializando JSON-LD Schema:', err);
      }
    } else if (scriptEl) {
      // Si la página no tiene schema propio, limpiarlo para no heredar schema de otra ruta
      scriptEl.remove();
    }

    return () => {
      // Limpieza opcional de JSON-LD al desmontar para evitar colisiones
    };
  }, [title, description, canonical, ogImage, ogType, keywords, schemaJson]);

  return null;
}
