/**
 * Utilidad de impresión / exportación a PDF limpia mediante iframe aislado.
 * Evita que `window.print()` capture sidebars, backdrops de modales o páginas en blanco.
 */

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function printServiceOrderPdf(order = {}, companyName = '') {
  if (typeof document === 'undefined') return;

  const folio = order.folio || order.id || `OS-${Date.now().toString(36).toUpperCase()}`;
  const servicio = order.nombre_servicio || order.titulo || 'Operación Guiada B2B';
  const fecha = order.fecha || order.fecha_servicio || 'Por confirmar';
  const horaCitacion = order.hora_citacion || '08:30';
  const guiaNombre = order.guia_nombre || 'Guía Verificado';
  const guiaCodigo = order.guia_codigo || 'GAC';
  const puntoEncuentro = order.punto_encuentro || 'Por definir en briefing';
  const pax = order.cantidad_pax || order.pax || 1;
  const idioma = order.idioma_operacion || order.idioma || 'Español';
  const transporte = order.datos_transporte || 'Coordinado por agencia';
  const notas = order.observaciones_operativas || order.comentarios || '';
  const emitidoEl = new Date().toLocaleString('es-CL', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Orden de Servicio ${escapeHtml(folio)} - Guía a la Carta</title>
  <style>
    @page { size: A4; margin: 18mm; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Segoe UI', Roboto, Arial, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 0;
      background: #ffffff;
    }
    .doc-wrap {
      max-width: 720px;
      margin: 0 auto;
      border: 1px solid #cbd5e1;
      border-radius: 14px;
      overflow: hidden;
    }
    .doc-header {
      background: #0e5b4c;
      color: #ffffff;
      padding: 22px 26px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
    }
    .doc-brand h1 {
      margin: 0;
      font-size: 20px;
      font-weight: 800;
      letter-spacing: -0.01em;
    }
    .doc-brand p {
      margin: 4px 0 0;
      font-size: 12px;
      opacity: 0.9;
    }
    .doc-folio {
      text-align: right;
    }
    .doc-folio span {
      display: block;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      opacity: 0.85;
    }
    .doc-folio strong {
      display: inline-block;
      margin-top: 4px;
      background: rgba(255, 255, 255, 0.16);
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 13px;
    }
    .doc-body {
      padding: 24px 26px;
    }
    .doc-grid {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 18px;
    }
    .doc-grid td {
      padding: 10px 12px;
      border-bottom: 1px solid #e2e8f0;
      vertical-align: top;
      font-size: 13px;
    }
    .doc-grid td.label {
      width: 32%;
      font-weight: 700;
      color: #475569;
      text-transform: uppercase;
      font-size: 11px;
      letter-spacing: 0.04em;
    }
    .doc-grid td.val {
      font-weight: 600;
      color: #0f172a;
    }
    .doc-notes {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 12px 14px;
      font-size: 12.5px;
      line-height: 1.5;
      margin-top: 10px;
    }
    .doc-footer {
      padding: 14px 26px;
      background: #f8fafc;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      color: #64748b;
    }
  </style>
</head>
<body>
  <div class="doc-wrap">
    <div class="doc-header">
      <div class="doc-brand">
        <h1>GUÍA A LA CARTA · ORDEN DE SERVICIO</h1>
        <p>Documento Operativo Oficial · Red de Guías Certificados Chile</p>
      </div>
      <div class="doc-folio">
        <span>Folio Operativo</span>
        <strong>#${escapeHtml(folio)}</strong>
      </div>
    </div>
    <div class="doc-body">
      <table class="doc-grid">
        <tr><td class="label">Agencia / Cliente</td><td class="val">${escapeHtml(companyName || order.empresa_nombre || 'Cliente Corporativo B2B')}</td></tr>
        <tr><td class="label">Servicio Requerido</td><td class="val">${escapeHtml(servicio)}</td></tr>
        <tr><td class="label">Fecha y Citación</td><td class="val">${escapeHtml(fecha)} · ${escapeHtml(horaCitacion)} hrs</td></tr>
        <tr><td class="label">Guía Asignado</td><td class="val">${escapeHtml(guiaNombre)} (${escapeHtml(guiaCodigo)})</td></tr>
        <tr><td class="label">Punto de Encuentro</td><td class="val">${escapeHtml(puntoEncuentro)}</td></tr>
        <tr><td class="label">Grupo e Idioma</td><td class="val">${escapeHtml(pax)} pasajero(s) · Idioma: ${escapeHtml(idioma)}</td></tr>
        <tr><td class="label">Transporte / Logística</td><td class="val">${escapeHtml(transporte)}</td></tr>
      </table>
      ${notas ? `<div class="doc-notes"><strong>Observaciones Operativas / Briefing:</strong><br/>${escapeHtml(notas)}</div>` : ''}
    </div>
    <div class="doc-footer">
      <span>Emitido el ${escapeHtml(emitidoEl)}</span>
      <span>www.guiaalacarta.cl · Operación Verificada</span>
    </div>
  </div>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  const triggerPrint = () => {
    try {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    } finally {
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }
  };

  setTimeout(triggerPrint, 200);
}
