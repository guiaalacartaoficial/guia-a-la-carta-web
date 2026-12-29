// ============================================================
// Servicio Cliente de Mensajería Transaccional
// Centraliza todos los envíos hacia el endpoint serverless `/api/send-email`
// eliminando cualquier exposición de serviceId, templateId o publicKey en el navegador.
// ============================================================

export async function sendTransactionalEmail({
  type = 'transactional',
  to,
  subject,
  templateParams = {},
} = {}) {
  const response = await fetch('/api/send-email', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      type,
      to,
      subject,
      templateParams,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || data?.ok === false) {
    throw new Error(data?.error || `Error HTTP ${response.status} al enviar correo transaccional`);
  }
  return data;
}

const emailService = {
  send(typeOrTemplate, templateParams = {}, options = {}) {
    const type = String(typeOrTemplate || 'transactional').trim();
    const to =
      options.to ||
      templateParams?.to_email ||
      templateParams?.email ||
      undefined;
    const subject =
      options.subject ||
      templateParams?.subject ||
      templateParams?.tipo_solicitud ||
      templateParams?.tipo_postulacion ||
      undefined;

    return sendTransactionalEmail({
      type,
      to,
      subject,
      templateParams,
    });
  },
};

export default emailService;
