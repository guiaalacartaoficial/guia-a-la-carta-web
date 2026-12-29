import { supabase } from './supabase';

const SESSION_KEY = 'gac_session_v2';
const EMPRESA_LEGACY_KEY = 'empresa_b2b';
const GUIA_SESSION_KEY = 'guia_session';
const CHANGED_PASS_SET_KEY = 'gac_changed_passwords_v2';

export const TEST_DEMO_ACCOUNTS = import.meta.env.DEV ? {
  'guia.prueba@guiaalacarta.cl': {
    password: 'Guia2026!',
    role: 'guia',
    tipo_guia: 'guia',
    id: 'demo-guia-aprobado-1',
    email: 'guia.prueba@guiaalacarta.cl',
    nombres: 'Matías Ignacio',
    apellidos: 'Valdivia Rojas',
    apellido_paterno: 'Valdivia',
    apellido_materno: 'Rojas',
    nombre_visual: 'Matías',
    apellido_visual: 'V.',
    edad: 32,
    telefono: '+56 9 8765 4321',
    ciudad_residencia: 'Metropolitana',
    ciudad_trabajo: 'Metropolitana, Valparaíso y Los Lagos',
    titular_profesional: 'Guía Senior de Montaña, Enoturismo y Grupos Bilingües',
    biografia:
      'Guía profesional certificado con más de 8 años liderando expediciones de trekking en los Andes Centrales, rutas patrimoniales en Valparaíso y programas corporativos bilingües. Certificado WFR vigente y registro SERNATUR al día.',
    educacion:
      'Administración en Ecoturismo — UNAB\nCertificación Wilderness First Responder (WFR 80 hrs)\nRegistro Nacional de Guías de Turismo SERNATUR',
    rutas_experiencia:
      'Cajón del Maipo: Glaciar El Morado, Embalse El Yeso y Termas de Colina\nParque Nacional La Campana y Valle de Casablanca\nCircuito W Torres del Paine y Parque Nacional Vicente Pérez Rosales',
    idiomas: [
      {
        idioma: 'Español',
        nivel: 'Nativo',
        pitch_url: '/audio/pitch-sample.wav',
        pitch_tipo: 'audio',
        pitch_nombre: 'Pitch_Espanol_Matias.wav',
      },
      {
        idioma: 'Inglés',
        nivel: 'Avanzado / C1-C2',
        pitch_url: '/audio/pitch-english.wav',
        pitch_tipo: 'audio',
        pitch_nombre: 'Pitch_English_Matias.wav',
      },
      {
        idioma: 'Portugués',
        nivel: 'Intermedio / B1-B2',
        pitch_url: '/audio/pitch-portuguese.wav',
        pitch_tipo: 'audio',
        pitch_nombre: 'Pitch_Portugues_Matias.wav',
      },
    ],
    tipos_guia: [
      'Guía de Senderismo / Trekking',
      'Guía de Naturaleza / Ecoturismo',
      'Guía Enológico y Gastronómico',
    ],
    equipamiento: [
      'Botiquín Primeros Auxilios WFR',
      'Radio VHF / UHF',
      'Comunicador Satelital (InReach / Spot)',
      'Bastones de Trekking de Apoyo',
    ],
    modalidades: [
      'Guiado Día Completo (Full Day)',
      'Guiado Medio Día (Half Day)',
      'Coordinación de Grupos Corporativos / VIP',
    ],
    url_foto: '/logo.webp',
    url_cv: 'https://guiaalacarta.cl/cv-demo.pdf',
    url_sernatur: 'https://guiaalacarta.cl/sernatur-demo.pdf',
    url_primeros_auxilios: 'https://guiaalacarta.cl/wfr-demo.pdf',
    nivel: 'senior',
    codigo: 'PRO:DEMO1',
    estado: 'aprobado',
    requiere_cambio_clave: false,
  },
  'borrador.prueba@guiaalacarta.cl': {
    password: 'Guia2026!',
    role: 'guia',
    tipo_guia: 'guia',
    id: 'demo-guia-borrador-2',
    email: 'borrador.prueba@guiaalacarta.cl',
    nombres: 'Valentina Paz',
    apellidos: 'Soto Morales',
    apellido_paterno: 'Soto',
    apellido_materno: 'Morales',
    nombre_visual: 'Valentina',
    apellido_visual: 'S.',
    edad: 27,
    telefono: '+56 9 5544 3322',
    ciudad_residencia: 'Los Lagos',
    titular_profesional: 'Guía de Naturaleza y Patrimonio Sur de Chile',
    biografia:
      'Guía especializada en interpretación de bosque templado lluvioso, parques nacionales de la Región de Los Lagos y atención de cruceros en Puerto Montt y Puerto Varas.',
    educacion: 'Técnico en Turismo de Aventura',
    rutas_experiencia: 'Saltos del Petrohué, Volcán Osorno, Parque Nacional Alerce Andino',
    idiomas: [
      { idioma: 'Español', nivel: 'Nativo' },
      { idioma: 'Inglés', nivel: 'Avanzado / C1-C2' },
    ],
    tipos_guia: ['Guía de Naturaleza / Ecoturismo'],
    url_foto: '/logo.webp',
    url_cv: '',
    url_sernatur: '',
    url_primeros_auxilios: '',
    nivel: 'full',
    codigo: 'PRO:DEMO2',
    estado: 'borrador',
    requiere_cambio_clave: false,
  },
  'inscrito.prueba@guiaalacarta.cl': {
    password: 'GC-PRUEBA',
    role: 'guia',
    tipo_guia: 'guia',
    id: 'demo-guia-inscrito-3',
    email: 'inscrito.prueba@guiaalacarta.cl',
    nombres: 'Cristóbal',
    apellidos: 'Fuentes Lagos',
    apellido_paterno: 'Fuentes',
    edad: 35,
    telefono: '+56 9 7788 9900',
    ciudad_residencia: 'Valparaíso',
    biografia: 'Guía histórico y patrimonial de Valparaíso y Viña del Mar.',
    educacion: 'Licenciado en Historia y Guía Patrimonial',
    rutas_experiencia: 'Cerro Alegre, Cerro Concepción, Valle de Casablanca',
    idiomas: [
      {
        idioma: 'Español',
        nivel: 'Nativo',
        pitch_url: '/audio/pitch-sample.wav',
        pitch_tipo: 'audio',
        pitch_nombre: 'Pitch_Espanol_Cristobal.wav',
      },
      {
        idioma: 'Inglés',
        nivel: 'Avanzado / C1-C2',
        pitch_url: '/audio/pitch-english.wav',
        pitch_tipo: 'audio',
        pitch_nombre: 'Pitch_English_Cristobal.wav',
      },
    ],
    tipos_guia: ['Guía Patrimonial / Histórico'],
    url_foto: '/logo.webp',
    url_cv: 'https://guiaalacarta.cl/cv-demo.pdf',
    url_sernatur: 'https://guiaalacarta.cl/sernatur-demo.pdf',
    url_primeros_auxilios: 'https://guiaalacarta.cl/wfr-demo.pdf',
    nivel: 'full',
    codigo: 'PRO:DEMO3',
    estado: 'aprobado',
    requiere_cambio_clave: true,
  },
  'estudiante.prueba@guiaalacarta.cl': {
    password: 'Guia2026!',
    role: 'estudiante',
    tipo_guia: 'estudiante',
    id: 'demo-estudiante-aprobado-4',
    email: 'estudiante.prueba@guiaalacarta.cl',
    nombres: 'Camila Andrea',
    apellidos: 'Romero Lagos',
    apellido_paterno: 'Romero',
    apellido_materno: 'Lagos',
    nombre_visual: 'Camila',
    apellido_visual: 'R.',
    edad: 23,
    telefono: '+56 9 6677 8899',
    ciudad_residencia: 'Metropolitana',
    ciudad_trabajo: 'Metropolitana y Valparaíso',
    titular_profesional: 'Guía Junior de Turismo Aventura y Apoyo en Terreno',
    biografia:
      'Estudiante de último año de Ecoturismo con formación en primeros auxilios en zonas agrestes y liderazgo de grupos escolares y giras de estudio. Gran entusiasmo y responsabilidad en apoyo logístico.',
    educacion: 'Administración en Ecoturismo (en titulación) — Duoc UC',
    rutas_experiencia: 'Parque Metropolitano, Cajón del Maipo, City Tour Histórico Santiago',
    idiomas: [
      {
        idioma: 'Español',
        nivel: 'Nativo',
        pitch_url: '/audio/pitch-sample.wav',
        pitch_tipo: 'audio',
        pitch_nombre: 'Pitch_Espanol_Camila.wav',
      },
      {
        idioma: 'Inglés',
        nivel: 'Intermedio / B1-B2',
        pitch_url: '/audio/pitch-english.wav',
        pitch_tipo: 'audio',
        pitch_nombre: 'Pitch_English_Camila.wav',
      },
    ],
    tipos_guia: ['Guía Junior / Asistente en Terreno', 'Giras de Estudio / Escolar'],
    equipamiento: ['Botiquín Básico de Terreno', 'Radio VHF'],
    modalidades: ['Medio Día (Half Day)', 'Día Completo (Full Day)'],
    url_foto: '/logo.webp',
    url_cv: 'https://guiaalacarta.cl/cv-camila.pdf',
    url_sernatur: '',
    url_primeros_auxilios: 'https://guiaalacarta.cl/primeros-auxilios.pdf',
    nivel: 'junior',
    codigo: 'EST:DEMO4',
    estado: 'aprobado',
    requiere_cambio_clave: false,
  },
  'empresa.prueba@guiaalacarta.cl': {
    password: 'Empresa2026!',
    role: 'empresa',
    id: 'demo-empresa-b2b-1',
    email: 'empresa.prueba@guiaalacarta.cl',
    nombre: 'Andes Expediciones Tour Operador',
    nombre_empresa: 'Andes Expediciones Tour Operador',
    contacto_nombre: 'Carolina Méndez',
    telefono: '+56 9 9123 4567',
    estado: 'activo',
    requiere_cambio_clave: false,
  },
} : {};

/**
 * Obtiene la lista local de IDs que ya cambiaron su contraseña en este navegador
 * (respaldo en caso de que aún no se haya ejecutado la columna SQL requiere_cambio_clave)
 */
function getLocallyChangedIds() {
  try {
    const raw = localStorage.getItem(CHANGED_PASS_SET_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function markLocallyChangedId(id) {
  try {
    const list = getLocallyChangedIds();
    if (!list.includes(id)) {
      list.push(id);
      localStorage.setItem(CHANGED_PASS_SET_KEY, JSON.stringify(list));
    }
  } catch {
    // ignore storage errors
  }
}

/**
 * Determina si una cuenta debe ser enviada de inmediato a cambiar su contraseña:
 * - Si la columna requiere_cambio_clave viene en true desde la BD
 * - O si su contraseña empieza con 'GC-' (contraseña temporal generada para inscritos/admin)
 *   y aún no ha sido cambiada por el usuario.
 */
export function checkMustChangePassword(record, inputPassword = '') {
  if (!record) return false;
  if (record.requiere_cambio_clave === true) return true;
  if (record.requiere_cambio_clave === false && record.terminos_aceptados_at) return false;

  const changedIds = getLocallyChangedIds();
  if (record.id && changedIds.includes(record.id)) return false;

  const pwdToCheck = String(record.password || inputPassword || '').trim();
  if (pwdToCheck.toUpperCase().startsWith('GC-')) {
    return true;
  }
  return false;
}

/**
 * Guarda la sesión unificada y sincroniza las claves de compatibilidad para
 * /disponibilidad y /portal-b2b, disparando un evento para actualizar el Navbar.
 */
export function saveUnifiedSession(sessionData) {
  if (!sessionData) return;
  localStorage.setItem(SESSION_KEY, JSON.stringify(sessionData));

  if (sessionData.role === 'empresa') {
    localStorage.setItem(
      EMPRESA_LEGACY_KEY,
      JSON.stringify({
        id: sessionData.id,
        nombre_empresa: sessionData.nombre_empresa || sessionData.nombre,
        contacto_nombre: sessionData.contacto_nombre || '',
        email: sessionData.email,
        telefono: sessionData.telefono || '',
        requiere_cambio_clave: Boolean(sessionData.requiere_cambio_clave),
      })
    );
  } else if (sessionData.role === 'guia' || sessionData.role === 'estudiante') {
    localStorage.setItem(
      GUIA_SESSION_KEY,
      JSON.stringify({
        id: sessionData.id,
        nombres: sessionData.nombres || '',
        apellidos: sessionData.apellidos || '',
        email: sessionData.email || '',
        codigo: sessionData.codigo || '',
        tipo_guia: sessionData.tipo_guia || sessionData.role,
        nivel: sessionData.nivel || (sessionData.role === 'estudiante' ? 'Junior' : 'Full'),
        url_foto: sessionData.url_foto || '',
        estado: sessionData.estado || 'aprobado',
        requiere_cambio_clave: Boolean(sessionData.requiere_cambio_clave),
      })
    );
  }

  window.dispatchEvent(new Event('gac-auth-changed'));
}

/**
 * Lee la sesión activa actual desde localStorage
 */
export function getUnifiedSession() {
  try {
    const isInvalidProdDemo = (obj) =>
      !import.meta.env.DEV &&
      Boolean(obj && (obj.isDemo === true || String(obj.id || '').startsWith('demo-')));

    const raw = localStorage.getItem(SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (isInvalidProdDemo(parsed)) {
        localStorage.removeItem(SESSION_KEY);
      } else {
        return parsed;
      }
    }
    // Compatibilidad si había sesión previa en /portal-b2b o /disponibilidad
    const rawEmp = localStorage.getItem(EMPRESA_LEGACY_KEY);
    if (rawEmp) {
      const emp = JSON.parse(rawEmp);
      if (isInvalidProdDemo(emp)) {
        localStorage.removeItem(EMPRESA_LEGACY_KEY);
      } else {
        return {
          role: 'empresa',
          id: emp.id,
          email: emp.email,
          nombre: emp.nombre_empresa,
          nombre_empresa: emp.nombre_empresa,
          contacto_nombre: emp.contacto_nombre,
          telefono: emp.telefono,
          requiere_cambio_clave: Boolean(emp.requiere_cambio_clave),
        };
      }
    }
    const rawGuia = localStorage.getItem(GUIA_SESSION_KEY);
    if (rawGuia) {
      const g = JSON.parse(rawGuia);
      if (isInvalidProdDemo(g)) {
        localStorage.removeItem(GUIA_SESSION_KEY);
      } else {
        return {
          role: g.tipo_guia === 'estudiante' ? 'estudiante' : 'guia',
          tipo_guia: g.tipo_guia || 'guia',
          id: g.id,
          email: g.email,
          nombres: g.nombres,
          apellidos: g.apellidos,
          nombre: `${g.nombres || ''} ${g.apellidos || ''}`.trim(),
          codigo: g.codigo,
          nivel: g.nivel,
          url_foto: g.url_foto,
          requiere_cambio_clave: Boolean(g.requiere_cambio_clave),
        };
      }
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Cierra todas las sesiones activas (Guía, Estudiante, Empresa y Admin de Supabase Auth)
 */
export async function clearUnifiedSession() {
  localStorage.removeItem(SESSION_KEY);
  localStorage.removeItem(EMPRESA_LEGACY_KEY);
  localStorage.removeItem(GUIA_SESSION_KEY);
  localStorage.removeItem('gac_admin_session');
  try {
    await supabase.auth.signOut();
  } catch {
    // ignore
  }
  window.dispatchEvent(new Event('gac-auth-changed'));
}

/**
 * Devuelve la ruta de destino según el rol del usuario autenticado
 */
export function getDashboardPathForRole(role) {
  if (role === 'admin') return '/admin';
  if (role === 'empresa') return '/portal-b2b';
  if (role === 'guia' || role === 'estudiante') return '/disponibilidad';
  return '/';
}

/**
 * Inicio de Sesión Unificado:
 * Acepta Correo Electrónico (para Guías, Estudiantes, Empresas y Admin)
 * o Código PRO:XXXXX / EST:XXXXX como respaldo para guías antiguos.
 */
export async function unifiedLogin(identifier, password) {
  const cleanId = String(identifier || '').trim();
  const cleanPass = String(password || '').trim();

  if (!cleanId || !cleanPass) {
    throw new Error('Por favor ingresa tu correo electrónico y tu contraseña.');
  }

  // 0. Verificar cuentas de prueba locales (solo disponibles en entorno de desarrollo)
  const demoAccount = import.meta.env.DEV ? TEST_DEMO_ACCOUNTS[cleanId.toLowerCase()] : null;
  if (demoAccount) {
    const customPassMapRaw = localStorage.getItem('gac_demo_custom_passwords_v1');
    const customPassMap = customPassMapRaw ? JSON.parse(customPassMapRaw) : {};
    const expectedPass = customPassMap[demoAccount.id] || demoAccount.password;

    if (cleanPass !== expectedPass && cleanPass !== demoAccount.password) {
      throw new Error('La contraseña de prueba ingresada no coincide.');
    }

    const mustChange = checkMustChangePassword(
      { ...demoAccount, password: expectedPass },
      cleanPass
    );
    const sessionObj = {
      ...demoAccount,
      isDemo: true,
      nombre:
        demoAccount.nombre ||
        `${demoAccount.nombres || ''} ${demoAccount.apellidos || ''}`.trim(),
      requiere_cambio_clave: mustChange,
    };
    return {
      status: 'ok',
      session: sessionObj,
      mustChangePassword: mustChange,
    };
  }

  // 1. Intentar primero mediante el RPC unificado en Supabase (si ya se ejecutó setup_paso2_auth_unificado.sql)
  try {
    const { data: rpcResult, error: rpcErr } = await supabase.rpc('verify_unified_login', {
      input_identifier: cleanId,
      input_password: cleanPass,
    });

    if (!rpcErr && rpcResult && rpcResult.status && rpcResult.status !== 'not_found') {
      if (rpcResult.status === 'pendiente') {
        return {
          status: 'pendiente',
          role: rpcResult.role,
          nombre: rpcResult.nombre || cleanId,
        };
      }
      if (rpcResult.status === 'inactivo') {
        return {
          status: 'inactivo',
          role: rpcResult.role,
        };
      }
      if (rpcResult.status === 'invalid_password') {
        throw new Error('La contraseña ingresada es incorrecta. Verifica tus datos e inténtalo nuevamente.');
      }
      if (rpcResult.status === 'ok') {
        const mustChange = checkMustChangePassword(rpcResult, cleanPass);
        const sessionObj = {
          ...rpcResult,
          nombre: rpcResult.nombre_completo || rpcResult.nombre_empresa || cleanId,
          requiere_cambio_clave: mustChange,
        };
        return {
          status: 'ok',
          session: sessionObj,
          mustChangePassword: mustChange,
        };
      }
    }
  } catch (err) {
    if (err.message?.includes('contraseña ingresada es incorrecta')) {
      throw err;
    }
    // Si el RPC aún no existe en la BD, continuamos con la verificación directa
  }

  // 2. Respaldo exclusivamente vía RPCs seguros (verify_guia_login / verify_empresa_login) o Supabase Auth (sin descargas .select('*'))
  const isEmail = cleanId.includes('@');
  const upperId = cleanId.toUpperCase();

  const buildGuiaSessionFromRpc = (g, tipoDefault = 'guia') => {
    const tipo = g.tipo_guia || g.role || tipoDefault;
    const isEst = tipo === 'estudiante';
    const prefix = isEst ? 'EST' : 'PRO';
    const mustChange = checkMustChangePassword(g, cleanPass);
    const sessionObj = {
      role: isEst ? 'estudiante' : 'guia',
      tipo_guia: isEst ? 'estudiante' : 'guia',
      id: g.id,
      email: g.email || '',
      nombres: g.nombres || '',
      apellidos: g.apellidos || '',
      nombre: `${g.nombres || ''} ${g.apellidos || ''}`.trim(),
      codigo: g.codigo || `${prefix}:${String(g.id || '').substring(0, 5).toUpperCase()}`,
      codigo_publico: g.codigo || `${prefix}-${String(g.id || '').substring(0, 5).toUpperCase()}`,
      nivel: g.nivel || (isEst ? 'Junior' : 'Full'),
      url_foto: g.url_foto || '',
      estado: g.estado || 'aprobado',
      requiere_cambio_clave: mustChange,
    };
    return {
      status: 'ok',
      session: sessionObj,
      mustChangePassword: mustChange,
    };
  };

  const buildEmpresaSessionFromRpc = (emp) => {
    const mustChange = checkMustChangePassword(emp, cleanPass);
    const sessionObj = {
      role: 'empresa',
      id: emp.id,
      email: emp.email,
      nombre: emp.nombre_empresa,
      nombre_empresa: emp.nombre_empresa,
      contacto_nombre: emp.contacto_nombre || '',
      telefono: emp.telefono || '',
      requiere_cambio_clave: mustChange,
    };
    return {
      status: 'ok',
      session: sessionObj,
      mustChangePassword: mustChange,
    };
  };

  if (isEmail) {
    // 2A. Respaldo vía RPC verify_empresa_login
    const { data: rpcEmp } = await supabase.rpc('verify_empresa_login', {
      input_email: cleanId,
      input_password: cleanPass,
    });
    if (rpcEmp) {
      if (Array.isArray(rpcEmp) && rpcEmp.length > 0) {
        return buildEmpresaSessionFromRpc(rpcEmp[0]);
      }
      if (rpcEmp.success === true && rpcEmp.empresa) {
        return buildEmpresaSessionFromRpc(rpcEmp.empresa);
      }
      if (rpcEmp.success === false && rpcEmp.error === 'Contraseña incorrecta') {
        throw new Error('La contraseña ingresada es incorrecta. Verifica tus datos e inténtalo nuevamente.');
      }
    }

    // 2B. Respaldo vía RPC verify_guia_login por correo
    const { data: rpcGuiaByEmail } = await supabase.rpc('verify_guia_login', {
      search_code: cleanId,
      input_password: cleanPass,
    });
    if (rpcGuiaByEmail) {
      if (Array.isArray(rpcGuiaByEmail) && rpcGuiaByEmail.length > 0) {
        return buildGuiaSessionFromRpc(rpcGuiaByEmail[0]);
      }
      if (rpcGuiaByEmail.success === true && rpcGuiaByEmail.guia) {
        return buildGuiaSessionFromRpc(rpcGuiaByEmail.guia, rpcGuiaByEmail.tipo || 'guia');
      }
      if (rpcGuiaByEmail.success === false && rpcGuiaByEmail.error === 'Contraseña incorrecta') {
        throw new Error('La contraseña ingresada es incorrecta. Verifica tus datos e inténtalo nuevamente.');
      }
    }

    // 2C. Intentar login como Administrador en Supabase Auth
    const { data: adminAuth, error: adminErr } = await supabase.auth.signInWithPassword({
      email: cleanId,
      password: cleanPass,
    });

    if (!adminErr && adminAuth?.session) {
      const sessionObj = {
        role: 'admin',
        id: adminAuth.user.id,
        email: adminAuth.user.email,
        nombre: 'Administrador',
        requiere_cambio_clave: false,
      };
      return {
        status: 'ok',
        session: sessionObj,
        mustChangePassword: false,
      };
    }
  } else {
    // 2D. Respaldo vía RPC verify_guia_login si escribió un código PRO: o EST:
    const { data: rpcGuia } = await supabase.rpc('verify_guia_login', {
      search_code: upperId,
      input_password: cleanPass,
    });
    if (rpcGuia) {
      if (Array.isArray(rpcGuia) && rpcGuia.length > 0) {
        return buildGuiaSessionFromRpc(rpcGuia[0], upperId.startsWith('EST') ? 'estudiante' : 'guia');
      }
      if (rpcGuia.success === true && rpcGuia.guia) {
        return buildGuiaSessionFromRpc(rpcGuia.guia, rpcGuia.tipo || (upperId.startsWith('EST') ? 'estudiante' : 'guia'));
      }
      if (rpcGuia.success === false && rpcGuia.error === 'Contraseña incorrecta') {
        throw new Error('La contraseña ingresada es incorrecta. Verifica tus datos e inténtalo nuevamente.');
      }
    }
  }

  throw new Error('No encontramos una cuenta activa con ese correo o las credenciales no coinciden.');
}

/**
 * Actualiza inmediatamente la contraseña personal de un usuario (Guía, Estudiante o Empresa)
 * usando pgcrypto en servidor y desactiva la bandera requiere_cambio_clave.
 */
export async function updateAccountPassword({ role, id, newPassword }) {
  const cleanNewPass = String(newPassword || '').trim();
  if (cleanNewPass.length < 6) {
    throw new Error('La nueva contraseña debe tener al menos 6 caracteres.');
  }
  if (cleanNewPass.toUpperCase().startsWith('GC-')) {
    throw new Error('Por seguridad, tu nueva contraseña personal no puede comenzar con el prefijo temporal "GC-".');
  }

  const tableMap = {
    guia: 'postulaciones_guias',
    estudiante: 'postulaciones_estudiantes',
    empresa: 'empresas',
  };

  const tableName = tableMap[role];
  if (!tableName || !id) {
    throw new Error('No se pudo identificar la cuenta para actualizar la contraseña.');
  }

  // Si es una cuenta demo de prueba local, guardamos su nueva contraseña en localStorage (solo en desarrollo)
  if (String(id).startsWith('demo-') || id?.isDemo === true) {
    if (!import.meta.env.DEV) {
      throw new Error('Las cuentas de demostración no están habilitadas en producción.');
    }
    try {
      const raw = localStorage.getItem('gac_demo_custom_passwords_v1');
      const map = raw ? JSON.parse(raw) : {};
      map[id] = cleanNewPass;
      localStorage.setItem('gac_demo_custom_passwords_v1', JSON.stringify(map));
    } catch {
      // ignore
    }
    markLocallyChangedId(id);
    const current = getUnifiedSession();
    if (current && current.id === id) {
      saveUnifiedSession({
        ...current,
        requiere_cambio_clave: false,
      });
    }
    return true;
  }

  // 1. Vía primaria: RPC seguro con hashing bcrypt (pgcrypto) en servidor
  const { data: rpcData, error: rpcErr } = await supabase.rpc('change_unified_password', {
    p_role: role,
    p_id: id,
    p_new_password: cleanNewPass,
  });

  if (rpcErr || (rpcData && rpcData.success === false)) {
    // 2. Respaldo (si la función RPC aún no fue desplegada; el trigger BEFORE UPDATE hasheará la contraseña)
    const { error: fullErr } = await supabase
      .from(tableName)
      .update({
        password: cleanNewPass,
        requiere_cambio_clave: false,
        terminos_aceptados_at: new Date().toISOString(),
      })
      .eq('id', id);

    if (fullErr) {
      const { error: basicErr } = await supabase
        .from(tableName)
        .update({ password: cleanNewPass })
        .eq('id', id);

      if (basicErr) {
        throw new Error(`No se pudo guardar la nueva contraseña: ${basicErr.message}`);
      }
    }
  }

  markLocallyChangedId(id);

  // Actualizar la sesión activa si existe
  const current = getUnifiedSession();
  if (current && current.id === id) {
    saveUnifiedSession({
      ...current,
      requiere_cambio_clave: false,
    });
  }

  return true;
}
