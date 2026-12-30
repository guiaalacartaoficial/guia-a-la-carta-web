import { supabase } from './supabase';

const STAGED_EDITS_STORAGE_KEY = 'gac_staged_profile_edits_v3';
const ADMIN_NOTES_STORAGE_KEY = 'gac_admin_profile_notes_v3';
const EXTRA_FIELDS_STORAGE_KEY = 'gac_profile_extra_fields_v3';
const STORE_SERVICES_STORAGE_KEY = 'gac_store_services_v3';

/**
 * Columnas estrictamente públicas permitidas en la vitrina (/guias y /guias/:id).
 * Excluye explícitamente PII, credenciales y documentos sensibles:
 * password, rut, datos_bancarios, banco, tipo_cuenta, numero_cuenta, titular_rut,
 * email_pagos, url_carnet, url_carnet_reverso, url_licencia_conducir,
 * url_licencia_conducir_reverso, url_cv, contrato_firma_data_url, contrato_pdf_url,
 * contrato_firmado_rut, telefono, whatsapp, email, cambios_pendientes, pin_acceso.
 */
export const PUBLIC_GUIDE_COLUMNS =
  'id, codigo, nombres, apellidos, nombre_visual, apellido_visual, edad, ciudad_residencia, ciudad_trabajo, localidades_extra, idiomas, url_foto, portada_url, galeria_fotos, biografia, educacion, rutas_experiencia, tipos_guia, tipos_guia_otros, titular_profesional, url_sernatur, url_primeros_auxilios, url_otras_certificaciones, nivel, equipamiento, modalidades, habilitado_sii, estado, created_at';

export const PUBLIC_GUIDE_FALLBACK_COLUMNS =
  'id, codigo, nombres, apellidos, nombre_visual, apellido_visual, edad, ciudad_residencia, ciudad_trabajo, localidades_extra, idiomas, url_foto, portada_url, galeria_fotos, biografia, educacion, rutas_experiencia, tipos_guia, tipos_guia_otros, titular_profesional, url_sernatur, url_primeros_auxilios, url_otras_certificaciones, nivel, equipamiento, modalidades, habilitado_sii, estado, created_at';

export const PUBLIC_STUDENT_FALLBACK_COLUMNS =
  'id, codigo, nombres, apellidos, nombre_visual, apellido_visual, edad, ciudad_residencia, ciudad_trabajo, idiomas, url_foto, portada_url, galeria_fotos, biografia, educacion, experiencia_terreno, tipos_guia, titular_profesional, url_certificaciones, carrera, equipamiento, modalidades, habilitado_sii, estado, created_at';

/**
 * Escudo de Hermeticidad: valida que un texto público (biografía, titular, experiencia o servicio)
 * no contenga teléfonos, correos ni usuarios de redes sociales para evitar evasión de comisiones.
 */
export function validatePublicTextNoContact(text, fieldLabel = 'El texto') {
  if (!text) return { valid: true };
  const raw = String(text);
  const lower = raw.toLowerCase();

  // 1. Detectar correos electrónicos
  if (/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(raw) || /\barroba\b/.test(lower)) {
    return {
      valid: false,
      reason: `${fieldLabel} contiene un correo electrónico. Por políticas de hermeticidad de Guía a la Carta, no está permitido publicar datos de contacto directo en el perfil público.`,
    };
  }

  // 2. Detectar números telefónicos (7 a 11 dígitos seguidos o separados por espacios/guiones)
  const digitsOnly = raw.replace(/\D/g, '');
  if (digitsOnly.length >= 8 && /(\+?56\s*9|9\s*\d{4}\s*\d{4}|\d{8,11})/.test(raw.replace(/[\s.-]/g, ''))) {
    return {
      valid: false,
      reason: `${fieldLabel} parece contener un número telefónico. Por seguridad comercial, el contacto con clientes y agencias se gestiona exclusivamente a través de Guía a la Carta.`,
    };
  }

  // 3. Detectar menciones a WhatsApp, Instagram o trato directo
  const forbiddenPatterns = [
    { regex: /\b(whatsapp|wsp|wasap|escr[ií]beme al|ll[aá]mame al)\b/i, label: 'mención a mensajería directa' },
    { regex: /\b(instagram|insta|telegram|tiktok)\b/i, label: 'red social externa' },
    { regex: /(^|\s)@[a-zA-Z0-9_.]{3,}/, label: 'usuario de red social (@usuario)' },
    { regex: /\b(trato directo|sin comisi[oó]n|por fuera de la p[aá]gina|pago directo)\b/i, label: 'frase de contacto externo' },
  ];

  for (const item of forbiddenPatterns) {
    if (item.regex.test(raw)) {
      return {
        valid: false,
        reason: `${fieldLabel} incluye una ${item.label}. Recuerda mantener toda tu presentación 100% institucional dentro de Guía a la Carta.`,
      };
    }
  }

  return { valid: true };
}

/**
 * Formatea el nombre público de un Guía o Estudiante protegiendo su apellido completo
 * para evitar búsquedas externas (Ej: "Sebastián M." + Código Oficial).
 */
export function formatProtectedGuideName(record) {
  if (!record) return 'Guía Certificado';
  const rawNombre = String(record.nombre_visual || record.nombres || record.nombre || 'Guía').trim();
  const primerNombre = rawNombre.split(/\s+/)[0] || 'Guía';

  const rawApellido = String(record.apellido_visual || record.apellidos || '').trim();
  const inicialApellido = rawApellido ? `${rawApellido.charAt(0).toUpperCase()}.` : '';

  return `${primerNombre} ${inicialApellido}`.trim();
}

/**
 * Genera el código oficial visible para un Guía o Estudiante
 */
export function getOfficialGuideCode(record, role = 'guia') {
  if (!record) return 'PRO:00000';
  if (record.codigo && String(record.codigo).trim()) {
    return String(record.codigo).trim().toUpperCase();
  }
  const prefix = role === 'estudiante' || record.tipo_guia === 'estudiante' ? 'EST' : 'PRO';
  return `${prefix}:${String(record.id || '00000').substring(0, 5).toUpperCase()}`;
}

/**
 * Portada paisajística chilena por defecto según la región del guía
 */
export function getRegionDefaultCover(region = '') {
  const r = String(region || '').toLowerCase();
  if (r.includes('magallanes') || r.includes('aysén') || r.includes('aysen')) {
    return 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1400&q=80';
  }
  if (r.includes('atacama') || r.includes('antofagasta') || r.includes('tarapac') || r.includes('arica')) {
    return 'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?auto=format&fit=crop&w=1400&q=80';
  }
  if (r.includes('lagos') || r.includes('ríos') || r.includes('rios') || r.includes('araucan')) {
    return 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1400&q=80';
  }
  return 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1400&q=80';
}

// Helpers de almacenamiento local complementario (respaldo si alguna columna nueva aún no se corrió en SQL)
function getLocalMap(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function setLocalMap(key, mapObj) {
  try {
    localStorage.setItem(key, JSON.stringify(mapObj));
  } catch {
    // ignore
  }
}

/**
 * Enriquece un registro de guía, estudiante o empresa con sus campos extra y su borrador pendiente (si existe)
 */
export function enrichProfileRecord(record, role = 'guia') {
  if (!record) return null;
  const extraMap = getLocalMap(EXTRA_FIELDS_STORAGE_KEY);
  const stagedMap = getLocalMap(STAGED_EDITS_STORAGE_KEY);
  const notesMap = getLocalMap(ADMIN_NOTES_STORAGE_KEY);

  const key = `${role}_${record.id}`;
  const localExtra = extraMap[key] || {};
  const localStaged = stagedMap[key] || null;
  const localNote = notesMap[key] || null;

  const merged = {
    ...localExtra,
    ...record,
    titular_profesional: record.titular_profesional || localExtra.titular_profesional || '',
    portada_url: record.portada_url || localExtra.portada_url || '',
    galeria_fotos: Array.isArray(record.galeria_fotos) && record.galeria_fotos.length > 0
      ? record.galeria_fotos
      : (localExtra.galeria_fotos || []),
    equipamiento: Array.isArray(record.equipamiento) && record.equipamiento.length > 0
      ? record.equipamiento
      : (localExtra.equipamiento || []),
    modalidades: Array.isArray(record.modalidades) && record.modalidades.length > 0
      ? record.modalidades
      : (Array.isArray(localExtra.modalidades) ? localExtra.modalidades : []),
    cambios_pendientes: record.cambios_pendientes || localStaged || null,
    estado_edicion: record.estado_edicion || (localStaged ? 'pendiente' : null),
    observacion_admin: record.observacion_admin || localNote || null,
  };

  return merged;
}

/**
 * Determina si un perfil tiene una modificación pendiente (`cambios_pendientes`) enviada a revisión del Admin.
 */
export function hasPendingProfileEdits(record) {
  if (!record) return false;
  return Boolean(
    record.estado_edicion === 'pendiente' ||
      (record.cambios_pendientes && Object.keys(record.cambios_pendientes).length > 0)
  );
}

/**
 * Devuelve el objeto de datos de trabajo del perfil:
 * Si tiene `cambios_pendientes`, los fusiona encima del registro actual para edición en el panel o previsualización.
 */
export function getWorkingProfileData(record, role = 'guia') {
  const enriched = enrichProfileRecord(record, role);
  if (!enriched) return {};
  if (enriched.cambios_pendientes && typeof enriched.cambios_pendientes === 'object') {
    return {
      ...enriched,
      ...enriched.cambios_pendientes,
    };
  }
  return enriched;
}

/**
 * Calcula el porcentaje de completitud del perfil (0% a 100%) y qué requisitos faltan
 * para que un Guía o Estudiante pueda enviar su perfil a aprobación del Admin.
 */
export function calculateProfileCompleteness(record, role = 'guia') {
  if (!record) {
    return {
      percent: 0,
      percentage: 0,
      items: [],
      isReadyForApproval: false,
      isReadyForSubmission: false,
      missingItems: [],
      missing: [],
    };
  }

  const isGuia = role === 'guia';
  const hasPhoto = Boolean(record.url_foto);
  const hasBio = Boolean(record.biografia && String(record.biografia).trim().length >= 25);
  const hasEducation = Boolean(record.educacion && String(record.educacion).trim().length >= 5);
  const expText = record.rutas_experiencia || record.experiencia_terreno || '';
  const hasExperience = Boolean(String(expText).trim().length >= 5);
  const hasLanguages =
    Array.isArray(record.idiomas) &&
    record.idiomas.length > 0 &&
    record.idiomas.every((i) => {
      if (typeof i === 'string') return i.trim().length > 0;
      return i && i.idioma && Boolean(i.pitch_url);
    });
  const hasTipos = !isGuia || (Array.isArray(record.tipos_guia) && record.tipos_guia.length > 0) || (Array.isArray(record.tipos_guia_otros) && record.tipos_guia_otros.length > 0);
  const hasCV = Boolean(record.url_cv);
  const hasSernatur = !isGuia || Boolean(record.url_sernatur);
  const hasWfr = !isGuia || Boolean(record.url_primeros_auxilios);
  const hasRut = Boolean(record.rut && String(record.rut).trim().length >= 7);
  const hasCarnet = Boolean(record.url_carnet && record.url_carnet_reverso);
  const hasBankData = Boolean(
    record.banco &&
      String(record.banco).trim() &&
      record.tipo_cuenta &&
      record.numero_cuenta &&
      String(record.numero_cuenta).trim().length >= 4 &&
      record.titular_nombre &&
      String(record.titular_nombre).trim()
  );

  const items = [
    { id: 'foto', label: 'Foto de Rostro Profesional', done: hasPhoto, required: true },
    { id: 'rut', label: 'RUT / Documento de Identidad', done: hasRut, required: true },
    { id: 'carnet', label: 'Carnet de Identidad (Lado A y Lado B)', done: hasCarnet, required: true },
    { id: 'bio', label: 'Biografía y Resumen Profesional (mín. 25 caracteres)', done: hasBio, required: true },
    { id: 'idiomas', label: 'Idiomas con Pitch de Audio o Video (15–30s)', done: hasLanguages, required: true },
    ...(isGuia ? [{ id: 'tipos', label: 'Especialidades / Tipo de Guía', done: hasTipos, required: true }] : []),
    { id: 'educacion', label: 'Formación Académica y Estudios', done: hasEducation, required: true },
    { id: 'experiencia', label: 'Experiencia y Rutas en Terreno', done: hasExperience, required: true },
    { id: 'cv', label: 'Currículum Vitae (PDF/Imagen)', done: hasCV, required: true },
    { id: 'bancarios', label: 'Datos Bancarios para Transferencias', done: hasBankData, required: true },
    ...(isGuia
      ? [
          { id: 'sernatur', label: 'Certificado Registro SERNATUR', done: hasSernatur, required: true },
          { id: 'wfr', label: 'Certificado Primeros Auxilios (WFR/WAFA)', done: hasWfr, required: true },
        ]
      : []),
  ];

  const completedCount = items.filter((i) => i.done).length;
  const percent = Math.round((completedCount / items.length) * 100);
  const isReadyForApproval = items.every((i) => i.done);

  const missingItems = items.filter((i) => !i.done);

  return {
    percent,
    percentage: percent,
    items,
    isReadyForApproval,
    isReadyForSubmission: isReadyForApproval,
    missingItems,
    missing: missingItems.map((i) => i.label),
  };
}

/**
 * Guarda cambios del perfil:
 * - Si el usuario YA ESTÁ APROBADO (record.estado === 'aprobado'), NO modifica su perfil público en vivo,
 *   sino que guarda la propuesta en `cambios_pendientes` con `estado_edicion = 'pendiente'` para que
 *   el Admin lo revise y apruebe mientras en /guias se sigue viendo la última versión aprobada.
 * - Si el usuario aún NO está aprobado ('borrador', 'correccion', 'pendiente'), actualiza sus datos
 *   directamente y, si submitForApproval = true, lo marca como 'pendiente' para que salte al Admin.
 */
export async function saveGuideOrStudentProfile({
  role,
  currentRecord,
  updatedFields,
  submitForApproval = false,
}) {
  const table = role === 'estudiante' ? 'postulaciones_estudiantes' : 'postulaciones_guias';
  const key = `${role}_${currentRecord.id}`;

  // 1. Validar hermeticidad en textos públicos
  const fieldsToValidate = [
    { value: updatedFields.biografia, label: 'La biografía profesional' },
    { value: updatedFields.titular_profesional, label: 'El titular profesional' },
    { value: updatedFields.rutas_experiencia || updatedFields.experiencia_terreno, label: 'La experiencia en terreno' },
    { value: updatedFields.educacion, label: 'La formación académica' },
  ];

  for (const check of fieldsToValidate) {
    const res = validatePublicTextNoContact(check.value, check.label);
    if (!res.valid) {
      throw new Error(res.reason);
    }
  }

  const isAlreadyApproved = currentRecord.estado === 'aprobado';

  // Guardar campos extra en mapa local de respaldo
  const extraMap = getLocalMap(EXTRA_FIELDS_STORAGE_KEY);
  extraMap[key] = {
    ...(extraMap[key] || {}),
    titular_profesional: updatedFields.titular_profesional || '',
    portada_url: updatedFields.portada_url || '',
    galeria_fotos: updatedFields.galeria_fotos || [],
    equipamiento: updatedFields.equipamiento || [],
    modalidades: Array.isArray(updatedFields.modalidades) ? updatedFields.modalidades : [],
  };
  setLocalMap(EXTRA_FIELDS_STORAGE_KEY, extraMap);

  if (isAlreadyApproved) {
    // CASO A: Usuario YA APROBADO -> Guardar en cambios_pendientes sin alterar el perfil público actual
    const stagedPayload = {
      ...updatedFields,
      submitted_at: new Date().toISOString(),
    };

    const stagedMap = getLocalMap(STAGED_EDITS_STORAGE_KEY);
    stagedMap[key] = stagedPayload;
    setLocalMap(STAGED_EDITS_STORAGE_KEY, stagedMap);

    // Intentar persistir cambios_pendientes en Supabase (si la columna ya existe)
    await supabase
      .from(table)
      .update({
        cambios_pendientes: stagedPayload,
        estado_edicion: 'pendiente',
      })
      .eq('id', currentRecord.id);

    return {
      mode: 'staged_for_approval',
      record: enrichProfileRecord(
        {
          ...currentRecord,
          cambios_pendientes: stagedPayload,
          estado_edicion: 'pendiente',
        },
        role
      ),
    };
  }

  // CASO B: Usuario en armado inicial ('borrador', 'correccion' o 'pendiente')
  const nextStatus = submitForApproval ? 'pendiente' : (currentRecord.estado || 'borrador');

  const coreDbFields = {
    nombres: updatedFields.nombres || currentRecord.nombres || '',
    apellidos:
      updatedFields.apellidos ||
      [updatedFields.apellido_paterno, updatedFields.apellido_materno]
        .filter(Boolean)
        .join(' ')
        .trim() ||
      currentRecord.apellidos ||
      '',
    nombre_visual: updatedFields.nombre_visual || null,
    apellido_visual: updatedFields.apellido_visual || null,
    telefono: updatedFields.telefono,
    nacionalidad: updatedFields.nacionalidad,
    edad: updatedFields.edad ? parseInt(updatedFields.edad, 10) : null,
    ciudad_residencia: updatedFields.ciudad_residencia,
    idiomas: updatedFields.idiomas,
    biografia: updatedFields.biografia,
    educacion: updatedFields.educacion,
    habilitado_sii: updatedFields.habilitado_sii || 'si',
    url_cv: updatedFields.url_cv || currentRecord.url_cv || null,
    url_foto: updatedFields.url_foto || currentRecord.url_foto || null,
    estado: nextStatus,
  };

  if (role === 'guia') {
    coreDbFields.ciudad_trabajo = updatedFields.ciudad_trabajo || '';
    coreDbFields.localidades_extra = updatedFields.localidades_extra || '';
    coreDbFields.rutas_experiencia = updatedFields.rutas_experiencia || '';
    coreDbFields.tipos_guia = updatedFields.tipos_guia || [];
    coreDbFields.tipos_guia_otros = updatedFields.tipos_guia_otros || [];
    coreDbFields.url_sernatur = updatedFields.url_sernatur || currentRecord.url_sernatur || null;
    coreDbFields.url_primeros_auxilios = updatedFields.url_primeros_auxilios || currentRecord.url_primeros_auxilios || null;
    coreDbFields.url_otras_certificaciones = updatedFields.url_otras_certificaciones || currentRecord.url_otras_certificaciones || null;
  } else {
    coreDbFields.experiencia_terreno = updatedFields.experiencia_terreno || updatedFields.rutas_experiencia || '';
    coreDbFields.url_certificaciones = updatedFields.url_certificaciones || currentRecord.url_certificaciones || null;
  }

  const extendedDbFields = {
    ...coreDbFields,
    titular_profesional: updatedFields.titular_profesional || null,
    portada_url: updatedFields.portada_url || null,
    galeria_fotos: updatedFields.galeria_fotos || [],
    equipamiento: updatedFields.equipamiento || [],
    modalidades: Array.isArray(updatedFields.modalidades) ? updatedFields.modalidades : [],
    url_carnet: updatedFields.url_carnet || currentRecord.url_carnet || null,
    url_carnet_reverso: updatedFields.url_carnet_reverso || currentRecord.url_carnet_reverso || null,
    carnet_vencimiento: updatedFields.carnet_vencimiento || null,
    url_licencia_conducir: updatedFields.url_licencia_conducir || currentRecord.url_licencia_conducir || null,
    url_licencia_conducir_reverso: updatedFields.url_licencia_conducir_reverso || currentRecord.url_licencia_conducir_reverso || null,
    licencia_conducir_vencimiento: updatedFields.licencia_conducir_vencimiento || null,
    sernatur_vencimiento: updatedFields.sernatur_vencimiento || null,
    primeros_auxilios_vencimiento: updatedFields.primeros_auxilios_vencimiento || null,
    rut: updatedFields.rut || currentRecord.rut || null,
    banco: updatedFields.banco || currentRecord.banco || null,
    tipo_cuenta: updatedFields.tipo_cuenta || currentRecord.tipo_cuenta || null,
    numero_cuenta: updatedFields.numero_cuenta || currentRecord.numero_cuenta || null,
    titular_rut: updatedFields.titular_rut || currentRecord.titular_rut || null,
    titular_nombre: updatedFields.titular_nombre || currentRecord.titular_nombre || null,
    email_pagos: updatedFields.email_pagos || currentRecord.email_pagos || null,
    ...(submitForApproval ? { observacion_admin: null, estado_edicion: 'enviado_inicial' } : {}),
  };

  let { error } = await supabase.from(table).update(extendedDbFields).eq('id', currentRecord.id);

  if (error) {
    // Respaldo con las columnas originales si aún no se ha corrido el SQL del Paso 3
    const retry = await supabase.from(table).update(coreDbFields).eq('id', currentRecord.id);
    if (retry.error) {
      throw new Error(`No se pudo guardar el perfil: ${retry.error.message}`);
    }
  }

  if (submitForApproval) {
    const notesMap = getLocalMap(ADMIN_NOTES_STORAGE_KEY);
    delete notesMap[key];
    setLocalMap(ADMIN_NOTES_STORAGE_KEY, notesMap);
  }

  return {
    mode: submitForApproval ? 'submitted_for_approval' : 'saved_draft',
    record: enrichProfileRecord({ ...currentRecord, ...extendedDbFields }, role),
  };
}

/**
 * Acción del Admin: Aprobar los cambios pendientes (`cambios_pendientes`) de un guía ya aprobado,
 * publicándolos finalmente en el perfil público en vivo.
 */
export async function approveStagedProfileChanges(table, record) {
  const role = table === 'postulaciones_estudiantes' ? 'estudiante' : 'guia';
  const key = `${role}_${record.id}`;
  const enriched = enrichProfileRecord(record, role);
  const pending = enriched.cambios_pendientes;

  if (!pending) {
    throw new Error('Este perfil no tiene modificaciones pendientes por aprobar.');
  }

  const coreUpdate = {
    nombres: pending.nombres ?? record.nombres,
    apellidos: pending.apellidos ?? record.apellidos,
    telefono: pending.telefono ?? record.telefono,
    nacionalidad: pending.nacionalidad ?? record.nacionalidad,
    edad: pending.edad ? parseInt(pending.edad, 10) : record.edad,
    ciudad_residencia: pending.ciudad_residencia ?? record.ciudad_residencia,
    idiomas: pending.idiomas ?? record.idiomas,
    biografia: pending.biografia ?? record.biografia,
    educacion: pending.educacion ?? record.educacion,
    url_foto: pending.url_foto ?? record.url_foto,
    url_cv: pending.url_cv ?? record.url_cv,
  };

  if (role === 'guia') {
    coreUpdate.ciudad_trabajo = pending.ciudad_trabajo ?? record.ciudad_trabajo;
    coreUpdate.localidades_extra = pending.localidades_extra ?? record.localidades_extra;
    coreUpdate.rutas_experiencia = pending.rutas_experiencia ?? record.rutas_experiencia;
    coreUpdate.tipos_guia = pending.tipos_guia ?? record.tipos_guia;
    coreUpdate.tipos_guia_otros = pending.tipos_guia_otros ?? record.tipos_guia_otros;
    coreUpdate.url_sernatur = pending.url_sernatur ?? record.url_sernatur;
    coreUpdate.url_primeros_auxilios = pending.url_primeros_auxilios ?? record.url_primeros_auxilios;
    coreUpdate.url_otras_certificaciones = pending.url_otras_certificaciones ?? record.url_otras_certificaciones;
  } else {
    coreUpdate.experiencia_terreno = pending.experiencia_terreno ?? pending.rutas_experiencia ?? record.experiencia_terreno;
    coreUpdate.url_certificaciones = pending.url_certificaciones ?? record.url_certificaciones;
  }

  const fullUpdate = {
    ...coreUpdate,
    titular_profesional: pending.titular_profesional ?? enriched.titular_profesional,
    portada_url: pending.portada_url ?? enriched.portada_url,
    galeria_fotos: pending.galeria_fotos ?? enriched.galeria_fotos,
    equipamiento: pending.equipamiento ?? enriched.equipamiento,
    url_carnet: pending.url_carnet ?? record.url_carnet ?? null,
    url_carnet_reverso: pending.url_carnet_reverso ?? record.url_carnet_reverso ?? null,
    carnet_vencimiento: pending.carnet_vencimiento ?? record.carnet_vencimiento ?? null,
    url_licencia_conducir: pending.url_licencia_conducir ?? record.url_licencia_conducir ?? null,
    url_licencia_conducir_reverso: pending.url_licencia_conducir_reverso ?? record.url_licencia_conducir_reverso ?? null,
    licencia_conducir_vencimiento: pending.licencia_conducir_vencimiento ?? record.licencia_conducir_vencimiento ?? null,
    sernatur_vencimiento: pending.sernatur_vencimiento ?? record.sernatur_vencimiento ?? null,
    primeros_auxilios_vencimiento: pending.primeros_auxilios_vencimiento ?? record.primeros_auxilios_vencimiento ?? null,
    rut: pending.rut ?? record.rut ?? null,
    banco: pending.banco ?? record.banco ?? null,
    tipo_cuenta: pending.tipo_cuenta ?? record.tipo_cuenta ?? null,
    numero_cuenta: pending.numero_cuenta ?? record.numero_cuenta ?? null,
    titular_rut: pending.titular_rut ?? record.titular_rut ?? null,
    titular_nombre: pending.titular_nombre ?? record.titular_nombre ?? null,
    email_pagos: pending.email_pagos ?? record.email_pagos ?? null,
    modalidades: pending.modalidades ?? enriched.modalidades,
    cambios_pendientes: null,
    estado_edicion: null,
    observacion_admin: null,
  };

  const { error } = await supabase.from(table).update(fullUpdate).eq('id', record.id);
  if (error) {
    const retry = await supabase.from(table).update(coreUpdate).eq('id', record.id);
    if (retry.error) throw retry.error;
  }

  const stagedMap = getLocalMap(STAGED_EDITS_STORAGE_KEY);
  delete stagedMap[key];
  setLocalMap(STAGED_EDITS_STORAGE_KEY, stagedMap);

  const notesMap = getLocalMap(ADMIN_NOTES_STORAGE_KEY);
  delete notesMap[key];
  setLocalMap(ADMIN_NOTES_STORAGE_KEY, notesMap);

  return true;
}

/**
 * Acción del Admin: Solicitar corrección al Guía/Estudiante con una nota explicativa
 * (sin rechazarlo definitivamente, o rechazando solo su edición pendiente manteniendo su perfil público).
 */
export async function requestProfileCorrection(table, record, noteText) {
  const role = table === 'postulaciones_estudiantes' ? 'estudiante' : 'guia';
  const key = `${role}_${record.id}`;
  const cleanNote = String(noteText || '').trim();

  if (!cleanNote) {
    throw new Error('Por favor escribe una nota indicando qué debe corregir el usuario.');
  }

  const notesMap = getLocalMap(ADMIN_NOTES_STORAGE_KEY);
  notesMap[key] = cleanNote;
  setLocalMap(ADMIN_NOTES_STORAGE_KEY, notesMap);

  const isAlreadyApproved = record.estado === 'aprobado';

  if (isAlreadyApproved) {
    // Si ya estaba aprobado, su perfil público sigue activo sin el cambio y le dejamos la nota
    await supabase
      .from(table)
      .update({
        observacion_admin: cleanNote,
        estado_edicion: 'correccion',
      })
      .eq('id', record.id);
  } else {
    // Si era una postulación en revisión, le dejamos la observación para que corrija y reenvíe
    await supabase
      .from(table)
      .update({
        observacion_admin: cleanNote,
        estado_edicion: 'correccion',
      })
      .eq('id', record.id);
  }

  return true;
}

// ============================================================================
// GESTIÓN DE SERVICIOS PARA LA TIENDA (/tienda) CON COMISIÓN AUTOMÁTICA
// ============================================================================

const DEFAULT_SEED_SERVICES = [
  {
    id: 'srv-seed-1',
    autor_id: 'seed-guia-1',
    autor_rol: 'guia',
    autor_nombre_publico: 'Benjamín M.',
    autor_codigo: 'PRO:001BM',
    autor_foto: '/guias/guia1.webp',
    autor_nivel: 'Senior',
    titulo: 'Trekking Geológico Embalse El Yeso & Termas de Colina',
    subtitulo: 'Interpretación de alta montaña, avistamiento de cóndores y seguridad WFR',
    categoria: 'Trekking y Montaña',
    region: 'Metropolitana',
    destino_especifico: 'Cajón del Maipo · Cordillera de los Andes',
    duracion: 'Full Day (9 horas)',
    modalidad: 'Solo Guiado Profesional',
    dificultad: 'Moderado',
    capacidad_max: 14,
    cupo_maximo: 14,
    idiomas: ['Español', 'Inglés', 'Portugués'],
    incluye: 'Guiado profesional certificado SERNATUR, Botiquín WFR de zona remota, Comunicación radial VHF y Bastones de trekking.',
    no_incluye: 'Transporte ni entradas a parque.',
    descripcion: 'Servicio de guiado especializado para agencias y grupos privados en el Cajón del Maipo, con paradas de interpretación glaciológica, historia ferroviaria del Volcán y protocolo completo de seguridad en montaña.',
    imagen_portada: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1000&q=80',
    foto_url: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1000&q=80',
    galeria_fotos: [
      '/gallery/temporada-2026-01.webp',
      '/gallery/temporada-2026-02.webp',
      '/gallery/temporada-2026-03.webp',
    ],
    operador_tipo: 'mismo',
    tarifa_liquida_guia: 75000,
    tarifa_guia: 75000,
    porcentaje_comision: 20,
    comision_porcentaje: 20,
    precio_publico: 90000,
    estado: 'aprobado',
    created_at: '2026-10-01T12:00:00Z',
  },
  {
    id: 'srv-seed-2',
    autor_id: 'seed-guia-2',
    autor_rol: 'guia',
    autor_nombre_publico: 'Joaquín G.',
    autor_codigo: 'PRO:005JG',
    autor_foto: '/guias/guia1.webp',
    autor_nivel: 'Full',
    titulo: 'Ruta Patrimonial y Enoturismo Valle de Casablanca & Valparaíso',
    subtitulo: 'Historia portuaria UNESCO, arquitectura patrimonial y maridaje en viñas',
    categoria: 'Vinos y Gastronomía',
    region: 'Valparaíso',
    destino_especifico: 'Casablanca y Cerros de Valparaíso',
    duracion: 'Full Day (8 horas)',
    modalidad: 'Solo Guiado Profesional',
    dificultad: 'Básico / Familiar',
    capacidad_max: 18,
    cupo_maximo: 18,
    idiomas: ['Español', 'Inglés', 'Portugués'],
    incluye: 'Guiado bilingüe certificado, coordinación de reservas en viñas y recorrido a pie por ascensores patrimoniales.',
    no_incluye: 'Tickets de degustación ni almuerzo.',
    descripcion: 'Recorrido diseñado para operadores receptivos y cruceros que conectan Santiago, el Valle de Casablanca y el casco histórico de Valparaíso.',
    imagen_portada: 'https://images.unsplash.com/photo-1506377247377-2a5b3b417ebb?auto=format&fit=crop&w=1000&q=80',
    foto_url: 'https://images.unsplash.com/photo-1506377247377-2a5b3b417ebb?auto=format&fit=crop&w=1000&q=80',
    galeria_fotos: [
      '/gallery/temporada-2026-04.webp',
      '/gallery/temporada-2026-05.webp',
      '/gallery/temporada-2026-06.webp',
    ],
    operador_tipo: 'mismo',
    tarifa_liquida_guia: 70000,
    tarifa_guia: 70000,
    porcentaje_comision: 20,
    comision_porcentaje: 20,
    precio_publico: 84000,
    estado: 'aprobado',
    created_at: '2026-10-05T12:00:00Z',
  },
  {
    id: 'srv-seed-3',
    autor_id: 'seed-guia-3',
    autor_rol: 'guia',
    autor_nombre_publico: 'Camila S.',
    autor_codigo: 'PRO:012CS',
    autor_foto: '/guias/guia2.webp',
    autor_nivel: 'Full',
    titulo: 'Coordinación y Apoyo Operativo para Giras de Estudio',
    subtitulo: 'Acompañamiento 24/7, dinámicas de grupo y control logístico en ruta',
    categoria: 'Giras de Estudio',
    region: 'Los Lagos',
    destino_especifico: 'Puerto Varas, Chiloé y Saltos del Petrohué',
    duracion: 'Por Jornada / Circuito Multi-día',
    modalidad: 'Apoyo Operativo B2B',
    dificultad: 'Básico / Familiar',
    capacidad_max: 40,
    cupo_maximo: 40,
    idiomas: ['Español', 'Inglés'],
    incluye: 'Coordinación en hotel y terreno, asistencia en check-in, manejo de contingencias y recreación educativa.',
    no_incluye: 'Alojamiento y alimentación del coordinador (cubierto por operador).',
    descripcion: 'Servicio de coordinación joven y profesional para operadores de giras de estudio en el sur de Chile, garantizando orden, seguridad y cercanía con delegaciones estudiantiles.',
    imagen_portada: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1000&q=80',
    foto_url: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1000&q=80',
    galeria_fotos: [
      '/gallery/temporada-2026-07.webp',
      '/gallery/temporada-2026-08.webp',
      '/gallery/temporada-2026-09.webp',
    ],
    operador_tipo: 'mismo',
    tarifa_liquida_guia: 50000,
    tarifa_guia: 50000,
    porcentaje_comision: 20,
    comision_porcentaje: 20,
    precio_publico: 60000,
    estado: 'aprobado',
    created_at: '2026-10-10T12:00:00Z',
  },
];

function getLocalStoreServices() {
  try {
    const raw = localStorage.getItem(STORE_SERVICES_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORE_SERVICES_STORAGE_KEY, JSON.stringify(DEFAULT_SEED_SERVICES));
      return DEFAULT_SEED_SERVICES;
    }
    return JSON.parse(raw);
  } catch {
    return DEFAULT_SEED_SERVICES;
  }
}

function setLocalStoreServices(list) {
  try {
    localStorage.setItem(STORE_SERVICES_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export async function fetchStoreServices({ onlyApproved = false, autorId = null } = {}) {
  let dbServices = [];
  try {
    let query = supabase.from('servicios_tienda').select('*').order('created_at', { ascending: false });
    if (onlyApproved) query = query.eq('estado', 'aprobado');
    if (autorId) query = query.eq('autor_id', autorId);
    const { data, error } = await query;
    if (!error && Array.isArray(data)) {
      dbServices = data;
    }
  } catch {
    // Fallback local si la tabla servicios_tienda aún no fue creada en Supabase
  }

  const localList = getLocalStoreServices();
  const combinedMap = new Map();

  for (const item of localList) {
    combinedMap.set(item.id, item);
  }
  for (const item of dbServices) {
    combinedMap.set(item.id, item);
  }

  let result = Array.from(combinedMap.values());
  const targetAuthorId = autorId || arguments[0]?.authorId || null;
  if (onlyApproved) {
    result = result.filter(
      (s) =>
        s.estado === 'aprobado' &&
        s.autor_rol !== 'estudiante' &&
        !String(s.autor_codigo || '').startsWith('EST:')
    );
  }
  if (targetAuthorId) {
    result = result.filter((s) => String(s.autor_id) === String(targetAuthorId));
  }

  return result;
}

export async function fetchStoreServiceById(id) {
  if (!id) return null;
  const list = await fetchStoreServices({ onlyApproved: false });
  return list.find((s) => String(s.id) === String(id)) || null;
}

export async function saveStoreService(serviceData, authorRecord = null) {
  // Validar hermeticidad en título, descripción e itinerario
  for (const check of [
    { val: serviceData.titulo, label: 'El título del servicio' },
    { val: serviceData.subtitulo, label: 'El subtítulo del servicio' },
    { val: serviceData.descripcion, label: 'La descripción del servicio' },
    { val: serviceData.incluye, label: 'El detalle de qué incluye' },
  ]) {
    const validRes = validatePublicTextNoContact(check.val, check.label);
    if (!validRes.valid) {
      throw new Error(validRes.reason);
    }
  }

  const tarifaLiquida = Math.max(
    0,
    parseInt(serviceData.tarifa_guia ?? serviceData.tarifa_liquida_guia ?? 0, 10)
  );
  const comisionPct = parseFloat(
    serviceData.comision_porcentaje ?? serviceData.porcentaje_comision ?? 18
  );
  const precioPublico = Math.round(tarifaLiquida * (1 + comisionPct / 100));

  const autorId =
    serviceData.autor_id || authorRecord?.original_id || authorRecord?.id || 'autor';
  const autorRol =
    serviceData.autor_rol || authorRecord?.tipo || authorRecord?.role || 'guia';

  if (
    autorRol === 'estudiante' ||
    authorRecord?.tipo === 'estudiante' ||
    authorRecord?.role === 'estudiante'
  ) {
    throw new Error('Solo los Guías Profesionales certificados pueden publicar servicios en la Tienda.');
  }
  const autorNombrePublico =
    serviceData.autor_nombre_publico ||
    (authorRecord ? formatProtectedGuideName(authorRecord) : 'Guía Verificado');
  const autorCodigo =
    serviceData.autor_codigo ||
    (authorRecord ? getOfficialGuideCode(authorRecord, autorRol) : 'PRO:VERIF');
  const autorFoto = serviceData.autor_foto || authorRecord?.url_foto || '/logo.webp';

  const localList = getLocalStoreServices();
  const prevExisting = serviceData.id
    ? localList.find((s) => String(s.id) === String(serviceData.id)) || null
    : null;

  let nextEstado = serviceData.estado || prevExisting?.estado || 'pendiente';
  let nextObservacion =
    serviceData.observacion_admin !== undefined
      ? serviceData.observacion_admin
      : (prevExisting?.observacion_admin ?? null);

  if (prevExisting && (prevExisting.estado === 'correccion' || prevExisting.estado === 'pendiente')) {
    nextEstado = 'pendiente';
    nextObservacion = null;
  }

  const payload = {
    ...serviceData,
    id: serviceData.id || `srv-${Date.now()}`,
    autor_id: autorId,
    autor_rol: autorRol,
    autor_nombre_publico: autorNombrePublico,
    autor_codigo: autorCodigo,
    autor_foto: autorFoto,
    tarifa_guia: tarifaLiquida,
    tarifa_liquida_guia: tarifaLiquida,
    comision_porcentaje: comisionPct,
    porcentaje_comision: comisionPct,
    precio_publico: precioPublico,
    estado: nextEstado, // Pasa por aprobación de Administración para publicarse a terceros
    observacion_admin: nextObservacion,
    updated_at: new Date().toISOString(),
    created_at: serviceData.created_at || prevExisting?.created_at || new Date().toISOString(),
  };

  // Guardar en lista local de respaldo
  const existingIdx = localList.findIndex((s) => String(s.id) === String(payload.id));
  if (existingIdx >= 0) {
    localList[existingIdx] = payload;
  } else {
    localList.unshift(payload);
  }
  setLocalStoreServices(localList);

  // Intentar guardar en tabla servicios_tienda de Supabase
  try {
    const { id, idiomasText: _idiomasText, ...dbPayload } = payload;
    if (String(id).startsWith('srv-')) {
      await supabase.from('servicios_tienda').insert([dbPayload]);
    } else {
      await supabase.from('servicios_tienda').update(dbPayload).eq('id', id);
    }
  } catch {
    // continúa con respaldo local
  }

  return payload;
}

export async function updateStoreServiceAdmin(serviceId, serviceData = {}) {
  const localList = getLocalStoreServices();
  const isNew = !serviceId || serviceId === 'new';
  const prev = !isNew ? localList.find((s) => String(s.id) === String(serviceId)) || null : null;
  const targetId = isNew ? `srv-${Date.now()}` : String(serviceId);

  const tarifaLiquida = Math.max(
    0,
    parseInt(serviceData.tarifa_guia ?? serviceData.tarifa_liquida_guia ?? prev?.tarifa_guia ?? 0, 10) || 0
  );
  const rawComision = serviceData.comision_porcentaje ?? serviceData.porcentaje_comision ?? prev?.comision_porcentaje;
  const comisionPct = Number.isFinite(parseFloat(rawComision)) ? parseFloat(rawComision) : 20;
  const precioPublico = serviceData.precio_publico_manual
    ? Math.max(0, parseInt(serviceData.precio_publico, 10) || 0)
    : Math.round(tarifaLiquida * (1 + comisionPct / 100));

  const rawIdiomas = serviceData.idiomas !== undefined ? serviceData.idiomas : prev?.idiomas;
  const normalizedIdiomas = Array.isArray(rawIdiomas)
    ? rawIdiomas.map((x) => String(x || '').trim()).filter(Boolean)
    : typeof rawIdiomas === 'string'
      ? rawIdiomas.split(',').map((x) => x.trim()).filter(Boolean)
      : ['Español'];

  const rawGaleria = serviceData.galeria_fotos !== undefined ? serviceData.galeria_fotos : prev?.galeria_fotos;
  const normalizedGaleria = Array.isArray(rawGaleria)
    ? rawGaleria.map((u) => String(u || '').trim()).filter(Boolean)
    : [];

  const cupoInt = Math.max(
    1,
    parseInt(serviceData.cupo_maximo ?? serviceData.capacidad_max ?? prev?.cupo_maximo ?? prev?.capacidad_max ?? 12, 10) || 12
  );

  const coverUrl =
    serviceData.foto_url ||
    serviceData.imagen_portada ||
    prev?.foto_url ||
    prev?.imagen_portada ||
    '/fondo-hero.webp';

  const nextEstado = serviceData.estado || prev?.estado || 'aprobado';
  const nextObservacion =
    serviceData.observacion_admin !== undefined
      ? serviceData.observacion_admin
      : (prev?.observacion_admin ?? null);

  const nowIso = new Date().toISOString();
  const payload = {
    ...(prev || {}),
    ...serviceData,
    id: targetId,
    autor_id: serviceData.autor_id ?? prev?.autor_id ?? 'admin',
    autor_rol: serviceData.autor_rol ?? prev?.autor_rol ?? 'guia',
    autor_nombre_publico: serviceData.autor_nombre_publico ?? prev?.autor_nombre_publico ?? 'Guía a la Carta',
    autor_codigo: serviceData.autor_codigo ?? prev?.autor_codigo ?? 'PRO:ADMIN',
    autor_foto: serviceData.autor_foto ?? prev?.autor_foto ?? '/logo.webp',
    idiomas: normalizedIdiomas.length > 0 ? normalizedIdiomas : ['Español'],
    galeria_fotos: normalizedGaleria,
    cupo_maximo: cupoInt,
    capacidad_max: cupoInt,
    foto_url: coverUrl,
    imagen_portada: coverUrl,
    tarifa_guia: tarifaLiquida,
    tarifa_liquida_guia: tarifaLiquida,
    comision_porcentaje: comisionPct,
    porcentaje_comision: comisionPct,
    precio_publico: precioPublico,
    estado: nextEstado,
    observacion_admin: nextObservacion,
    updated_at: nowIso,
    created_at: serviceData.created_at || prev?.created_at || nowIso,
  };

  const existingIdx = localList.findIndex((s) => String(s.id) === String(targetId));
  if (existingIdx >= 0) {
    localList[existingIdx] = payload;
  } else {
    localList.unshift(payload);
  }
  setLocalStoreServices(localList);

  try {
    const { id: _id, idiomasText: _idiomasText, precio_publico_manual: _precio_publico_manual, ...dbPayload } = payload;
    if (isNew || String(targetId).startsWith('srv-')) {
      const { error: insErr } = await supabase.from('servicios_tienda').insert([dbPayload]);
      if (insErr) {
        await supabase.from('servicios_tienda').update(dbPayload).eq('id', targetId);
      }
    } else {
      await supabase.from('servicios_tienda').update(dbPayload).eq('id', targetId);
    }
  } catch {
    // Fallback silencioso sin romper
  }

  return payload;
}

export async function updateStoreServiceStatus(serviceId, newStatus, observacionAdmin = null) {
  const localList = getLocalStoreServices();
  const nowIso = new Date().toISOString();
  let resolvedObs = observacionAdmin;

  const updated = localList.map((s) => {
    if (String(s.id) !== String(serviceId)) return s;
    const obsToSave =
      observacionAdmin === undefined
        ? (s.observacion_admin ?? null)
        : newStatus === 'aprobado' && observacionAdmin === null
          ? null
          : observacionAdmin;
    resolvedObs = obsToSave;
    return { ...s, estado: newStatus, observacion_admin: obsToSave, updated_at: nowIso };
  });
  setLocalStoreServices(updated);

  try {
    const updatePayload = { estado: newStatus, updated_at: nowIso };
    if (observacionAdmin !== undefined) {
      updatePayload.observacion_admin = resolvedObs;
    }
    await supabase
      .from('servicios_tienda')
      .update(updatePayload)
      .eq('id', serviceId);
  } catch {
    // ignore
  }
  return true;
}

export async function deleteStoreService(serviceId) {
  const localList = getLocalStoreServices().filter((s) => s.id !== serviceId);
  setLocalStoreServices(localList);
  try {
    await supabase.from('servicios_tienda').delete().eq('id', serviceId);
  } catch {
    // ignore
  }
  return true;
}

// ============================================================================
// RADAR ANTI-EVASIÓN SILENCIOSO PARA EL CHAT (ALERTAS PARA ADMINISTRACIÓN)
// ============================================================================

const CHAT_ALERTS_STORAGE_KEY = 'gac_chat_security_alerts_v1';

export function getChatBypassAlerts() {
  try {
    const raw = localStorage.getItem(CHAT_ALERTS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function resolveChatBypassAlert(alertId) {
  try {
    const list = getChatBypassAlerts().map((a) =>
      a.id === alertId ? { ...a, resuelta: true } : a
    );
    localStorage.setItem(CHAT_ALERTS_STORAGE_KEY, JSON.stringify(list));
    return list;
  } catch {
    return [];
  }
}

export function detectChatBypassAttempt(contenido) {
  if (!contenido) return [];

  const text = String(contenido);
  const lower = text.toLowerCase();
  const reasons = [];

  if (text.startsWith('[archivo:')) {
    reasons.push('Archivo o imagen adjunta compartida en chat (verificar que no contenga contacto directo)');
    return reasons;
  }

  // 1. Correo electrónico o arroba
  if (/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(text) || /\b(arroba|gmail|hotmail|outlook)\b/i.test(lower)) {
    reasons.push('Posible correo electrónico detectado');
  }

  // 2. Número telefónico (7+ dígitos o formato +569)
  const digitsOnly = text.replace(/\D/g, '');
  if (digitsOnly.length >= 8 || /(\+?56\s*9|\b9\s*\d{4}\s*\d{4}\b)/.test(text)) {
    reasons.push('Posible número telefónico detectado');
  }

  // 3. Números escritos en palabras (4 o más números escritos)
  const writtenNums = lower.match(/\b(cero|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve)\b/g);
  if (writtenNums && writtenNums.length >= 4) {
    reasons.push('Secuencia de números escritos en palabras detectada');
  }

  // 4. Redes sociales o mensajería externa
  if (/\b(whatsapp|wsp|wasap|insta|instagram|telegram|facebook|fb|tiktok|linkedin)\b/i.test(lower)) {
    reasons.push('Mención a red social o mensajería externa (WhatsApp / Instagram)');
  }

  // 5. Frases de evasión comercial
  if (
    /\b(por fuera|sin comisi[oó]n|trato directo|hablamos directo|ll[aá]mame directo|escr[ií]beme directo|ahorrar la comisi[oó]n|transferencia directa)\b/i.test(
      lower
    )
  ) {
    reasons.push('Frase de posible evasión comercial ("por fuera / trato directo")');
  }

  return reasons;
}

/**
 * Analiza silenciosamente un mensaje de chat sin bloquear su envío.
 * Si detecta intento de traspaso de teléfono, correo, redes sociales o frases de evasión,
 * genera una alerta silenciosa para el Panel de Administración (/admin).
 */
export function analyzeAndRecordChatBypassAlert({
  chatId,
  autorTipo,
  autorNombre,
  tituloChat,
  contenido,
}) {
  if (!contenido || autorTipo === 'admin') return null;

  const text = String(contenido);
  const reasons = detectChatBypassAttempt(text);
  if (reasons.length === 0) return null;

  const newAlert = {
    id: `alert-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    chat_id: chatId,
    autor_tipo: autorTipo,
    autor_nombre: autorNombre || 'Usuario',
    titulo_chat: tituloChat || 'Conversación',
    contenido: text,
    motivos: reasons,
    created_at: new Date().toISOString(),
    resuelta: false,
  };

  try {
    const current = getChatBypassAlerts();
    const updated = [newAlert, ...current].slice(0, 100);
    localStorage.setItem(CHAT_ALERTS_STORAGE_KEY, JSON.stringify(updated));
  } catch (e) {
    console.warn('Error guardando alerta de seguridad de chat:', e);
  }

  return newAlert;
}

