// ============================================================
// Función Serverless (Vercel): Mensajería Transaccional Centralizada
// Endpoint: POST /api/send-email
//
// Proveedor Primario: Resend REST API (https://api.resend.com/emails)
//   - RESEND_API_KEY
//   - RESEND_FROM_EMAIL (ej: "Guía a la Carta <notificaciones@guiaalacarta.cl>")
//   - ADMIN_NOTIFICATION_EMAIL (ej: "admin@guiaalacarta.cl")
//
// Proveedor Secundario (Fallback Server-Side): EmailJS REST API
//   - EMAILJS_SERVICE_ID
//   - EMAILJS_TEMPLATE_ID
//   - EMAILJS_PUBLIC_KEY
//   - EMAILJS_PRIVATE_KEY
//
// Modo Simulación Local:
//   - Si no existen llaves configuradas en el servidor, responde 200
//     { ok: true, provider: 'local_simulation' } para desarrollo local.
// ============================================================

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveEmailSubject(type, subject, params = {}) {
  if (subject && String(subject).trim()) return String(subject).trim();
  if (params.subject && String(params.subject).trim()) return String(params.subject).trim();
  if (params.tipo_solicitud) return `[Guía a la Carta] ${params.tipo_solicitud}`;
  if (params.tipo_postulacion) return `[Guía a la Carta] ${params.tipo_postulacion}`;

  const normalizedType = String(type || '').toLowerCase();
  if (normalizedType.includes('credencial') || normalizedType === 'credentials') {
    return 'Credenciales y Estado de Cuenta — Guía a la Carta Chile';
  }
  if (normalizedType.includes('correccion') || normalizedType.includes('editorial')) {
    return 'Observación Editorial / Perfil — Guía a la Carta Chile';
  }
  if (normalizedType.includes('recordatorio') || normalizedType.includes('finanzas')) {
    return 'Notificación Operativa y Finanzas — Guía a la Carta Chile';
  }
  if (normalizedType.includes('empresa') || normalizedType.includes('b2b')) {
    return 'Registro Corporativo B2B — Guía a la Carta Chile';
  }
  if (normalizedType.includes('solicitud') || normalizedType.includes('reserva')) {
    return 'Nueva Solicitud de Servicio — Guía a la Carta Chile';
  }
  return 'Notificación Oficial — Guía a la Carta Chile';
}

function buildInstitutionalHtml({ type, subject, recipient, templateParams = {} }) {
  const title =
    templateParams.tipo_solicitud ||
    templateParams.tipo_postulacion ||
    subject ||
    'Notificación Oficial · Guía a la Carta';

  const recipientName =
    templateParams.to_name ||
    templateParams.name ||
    templateParams.nombre ||
    templateParams.nombres ||
    'Estimado/a usuario/a';

  const primaryMessage =
    templateParams.message ||
    templateParams.mensaje ||
    templateParams.motivacion ||
    '';

  const detailRows = [
    ['Tipo / Motivo', templateParams.tipo_solicitud || templateParams.tipo_postulacion || type || 'Notificación Transaccional'],
    ['Nombre / Entidad', templateParams.nombre || templateParams.name || [templateParams.nombres, templateParams.apellidos].filter(Boolean).join(' ')],
    ['Correo de Contacto', templateParams.email || templateParams.to_email || recipient],
    ['Teléfono', templateParams.telefono],
    ['RUT', templateParams.rut],
    ['Región / Ubicación', templateParams.nacionalidad || templateParams.region],
    ['Código de Acceso', templateParams.codigo_acceso],
  ].filter(([, val]) => val && String(val).trim() && String(val).trim() !== '-');

  const detailsTableHtml =
    detailRows.length > 0
      ? `
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 20px 0; border-collapse: collapse; background-color: #F8F7F2; border-radius: 10px; overflow: hidden; border: 1px solid #E2E8F0;">
        <tbody>
          ${detailRows
            .map(
              ([label, val]) => `
            <tr>
              <td style="padding: 10px 14px; font-size: 13px; font-weight: 700; color: #0A3B31; width: 38%; border-bottom: 1px solid #E5E7EB;">
                ${escapeHtml(label)}
              </td>
              <td style="padding: 10px 14px; font-size: 13px; color: #1E293B; border-bottom: 1px solid #E5E7EB;">
                ${escapeHtml(val)}
              </td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>`
      : '';

  const messageBlockHtml = primaryMessage
    ? `
      <div style="margin-top: 18px; padding: 18px 20px; background-color: #FFFFFF; border-left: 4px solid #0E5B4C; border-radius: 8px; border: 1px solid #E2E8F0; color: #1E293B; font-size: 14px; line-height: 1.65; white-space: pre-line;">
        ${escapeHtml(primaryMessage)}
      </div>`
    : '';

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #F8F7F2; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #F8F7F2; padding: 32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 620px; background-color: #FFFFFF; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 25px rgba(10, 59, 49, 0.08); border: 1px solid #E2E8F0;">
          <!-- Header Institucional -->
          <tr>
            <td style="background: linear-gradient(135deg, #0A3B31 0%, #0E5B4C 100%); padding: 28px 32px; color: #FFFFFF;">
              <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 1.5px; color: #A7F3D0; font-weight: 700; margin-bottom: 6px;">
                Guía a la Carta Chile · Plataforma B2B &amp; Red de Guías
              </div>
              <h1 style="margin: 0; font-size: 20px; line-height: 1.35; font-weight: 800; color: #FFFFFF;">
                ${escapeHtml(title)}
              </h1>
            </td>
          </tr>

          <!-- Cuerpo -->
          <tr>
            <td style="padding: 28px 32px; color: #1E293B;">
              <p style="margin: 0 0 14px 0; font-size: 15px; color: #0A3B31; font-weight: 700;">
                Hola ${escapeHtml(recipientName)},
              </p>

              ${detailsTableHtml}
              ${messageBlockHtml}

              <div style="margin-top: 26px; padding-top: 18px; border-top: 1px solid #E2E8F0; font-size: 12px; color: #64748B; line-height: 1.5;">
                Este mensaje fue generado por el sistema transaccional de <strong>Guía a la Carta Chile</strong> (<a href="https://www.guiaalacarta.cl" style="color: #0E5B4C; text-decoration: none; font-weight: 600;">www.guiaalacarta.cl</a>).
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #0A3B31; padding: 16px 32px; text-align: center; font-size: 12px; color: #CBD5E1;">
              © ${new Date().getFullYear()} Guía a la Carta Chile · Santiago, Región Metropolitana, Chile
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export default async function handler(req, res) {
  const sendJson = (status, payload) => {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify(payload));
  };

  if (req.method !== 'POST') {
    return sendJson(405, { ok: false, error: 'Método no permitido. Usa POST /api/send-email.' });
  }

  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const { type = 'transactional', to, subject, templateParams = {} } = body;

    const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL || 'guiaalacartaoficial@gmail.com';
    const ADMIN_INBOUND_TYPES = new Set([
      'contacto_corporativo',
      'registro_empresa_b2b',
      'solicitud_reserva',
      'nuevo_relato',
      'comentario_relato',
    ]);
    const isInboundAdminAlert = ADMIN_INBOUND_TYPES.has(String(type || '').toLowerCase());

    const rawRecipient = isInboundAdminAlert
      ? to || templateParams?.to_email || adminEmail
      : to || templateParams?.to_email || templateParams?.email || adminEmail;

    const recipient =
      rawRecipient === 'admin@guiaalacarta.cl'
        ? adminEmail
        : rawRecipient;

    const isToAdmin = String(recipient).toLowerCase() === String(adminEmail).toLowerCase();
    const replyTo = isToAdmin
      ? templateParams?.reply_to || (templateParams?.email && templateParams.email !== 'admin@guiaalacarta.cl' ? templateParams.email : undefined)
      : templateParams?.reply_to || adminEmail;

    const finalSubject = resolveEmailSubject(type, subject, templateParams);
    const html = buildInstitutionalHtml({
      type,
      subject: finalSubject,
      recipient,
      templateParams,
    });

    // 1. Proveedor Primario: Resend API
    if (process.env.RESEND_API_KEY) {
      const resendResponse = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: process.env.RESEND_FROM_EMAIL || 'Guía a la Carta <notificaciones@guiaalacarta.cl>',
          to: [recipient],
          reply_to: replyTo || undefined,
          subject: finalSubject,
          html,
        }),
      });

      const resendData = await resendResponse.json().catch(() => ({}));
      if (!resendResponse.ok) {
        return sendJson(resendResponse.status || 502, {
          ok: false,
          provider: 'resend',
          error: resendData?.message || resendData?.error || 'Error enviando correo vía Resend',
        });
      }

      return sendJson(200, {
        ok: true,
        provider: 'resend',
        id: resendData?.id || null,
        recipient,
      });
    }

    // 2. Proveedor Secundario de Respaldo Server-Side: EmailJS REST API
    if (process.env.EMAILJS_SERVICE_ID && process.env.EMAILJS_PUBLIC_KEY) {
      const templateId =
        process.env.EMAILJS_TEMPLATE_ID ||
        process.env.EMAILJS_BOOKING_TEMPLATE_ID ||
        process.env.EMAILJS_KYC_TEMPLATE_ID ||
        'template_default';

      const emailJsResponse = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          service_id: process.env.EMAILJS_SERVICE_ID,
          template_id: templateId,
          user_id: process.env.EMAILJS_PUBLIC_KEY,
          accessToken: process.env.EMAILJS_PRIVATE_KEY || undefined,
          template_params: {
            ...templateParams,
            to_email: recipient,
            subject: finalSubject,
          },
        }),
      });

      if (!emailJsResponse.ok) {
        const errText = await emailJsResponse.text().catch(() => 'Error EmailJS REST API');
        return sendJson(502, {
          ok: false,
          provider: 'emailjs_server',
          error: errText,
        });
      }

      return sendJson(200, {
        ok: true,
        provider: 'emailjs_server',
        recipient,
      });
    }

    // 3. Modo Simulación Desarrollo (sin llaves en entorno local)
    return sendJson(200, {
      ok: true,
      provider: 'local_simulation',
      recipient,
      subject: finalSubject,
    });
  } catch (err) {
    return sendJson(500, {
      ok: false,
      error: err?.message || 'Error interno en /api/send-email',
    });
  }
}
