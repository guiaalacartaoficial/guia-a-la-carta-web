// Banderas SVG locales (data URI) para evitar fallos de carga desde CDNs externos

const toDataUri = (svg) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

export const LANGUAGE_FLAG_SVGS = {
  es: toDataUri(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20"><rect width="30" height="20" fill="#AA151B"/><rect y="5" width="30" height="10" fill="#F1BF00"/><rect x="6" y="7" width="3.5" height="6" rx="0.8" fill="#AA151B"/></svg>'
  ),
  us: toDataUri(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20"><rect width="30" height="20" fill="#B22234"/><path d="M0 2.5h30M0 5.5h30M0 8.5h30M0 11.5h30M0 14.5h30M0 17.5h30" stroke="#FFF" stroke-width="1.5"/><rect width="13" height="10.5" fill="#3C3B6E"/><g fill="#FFF"><circle cx="2.5" cy="2.2" r="0.7"/><circle cx="5.5" cy="2.2" r="0.7"/><circle cx="8.5" cy="2.2" r="0.7"/><circle cx="11" cy="2.2" r="0.7"/><circle cx="4" cy="4.2" r="0.7"/><circle cx="7" cy="4.2" r="0.7"/><circle cx="10" cy="4.2" r="0.7"/><circle cx="2.5" cy="6.2" r="0.7"/><circle cx="5.5" cy="6.2" r="0.7"/><circle cx="8.5" cy="6.2" r="0.7"/><circle cx="11" cy="6.2" r="0.7"/><circle cx="4" cy="8.2" r="0.7"/><circle cx="7" cy="8.2" r="0.7"/><circle cx="10" cy="8.2" r="0.7"/></g></svg>'
  ),
  br: toDataUri(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20"><rect width="30" height="20" fill="#009C3B"/><polygon points="15,2.2 27.5,10 15,17.8 2.5,10" fill="#FFDF00"/><circle cx="15" cy="10" r="4.6" fill="#002776"/><path d="M10.7 9.1c2.7-1.1 6-0.7 8.5 1.1" fill="none" stroke="#FFF" stroke-width="1.1"/></svg>'
  ),
  fr: toDataUri(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20"><rect width="10" height="20" fill="#0055A4"/><rect x="10" width="10" height="20" fill="#FFFFFF"/><rect x="20" width="10" height="20" fill="#EF4135"/></svg>'
  ),
  de: toDataUri(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20"><rect width="30" height="6.67" fill="#000000"/><rect y="6.67" width="30" height="6.67" fill="#DD0000"/><rect y="13.34" width="30" height="6.67" fill="#FFCE00"/></svg>'
  ),
  it: toDataUri(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20"><rect width="10" height="20" fill="#009246"/><rect x="10" width="10" height="20" fill="#FFFFFF"/><rect x="20" width="10" height="20" fill="#CE2B37"/></svg>'
  ),
  cl: toDataUri(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20"><rect width="30" height="10" fill="#FFFFFF"/><rect y="10" width="30" height="10" fill="#D52B1E"/><rect width="10" height="10" fill="#0039A6"/><polygon points="5,2.2 5.9,4.9 8.7,4.9 6.4,6.5 7.3,9.2 5,7.6 2.7,9.2 3.6,6.5 1.3,4.9 4.1,4.9" fill="#FFFFFF"/></svg>'
  ),
};

export const getLanguageFlagSrc = (idioma = '') => {
  const normalized = String(idioma || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (!normalized) return '';
  if (normalized.includes('espanol') || normalized.includes('spanish')) return LANGUAGE_FLAG_SVGS.es;
  if (normalized.includes('ingles') || normalized.includes('english')) return LANGUAGE_FLAG_SVGS.us;
  if (normalized.includes('portugues') || normalized.includes('portuguese')) return LANGUAGE_FLAG_SVGS.br;
  if (normalized.includes('frances') || normalized.includes('french')) return LANGUAGE_FLAG_SVGS.fr;
  if (normalized.includes('aleman') || normalized.includes('german')) return LANGUAGE_FLAG_SVGS.de;
  if (normalized.includes('italiano') || normalized.includes('italian')) return LANGUAGE_FLAG_SVGS.it;
  if (normalized.includes('chile')) return LANGUAGE_FLAG_SVGS.cl;
  return '';
};
