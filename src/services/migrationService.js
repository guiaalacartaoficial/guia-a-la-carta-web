// ============================================================================
// PASO 8 — SERVICIO DE MIGRACIÓN E INTEGRACIÓN DE USUARIOS LEGACY (V2)
// Validador de RUT chileno (Módulo 11), normalizador de idiomas legacy,
// datos bancarios para payouts de guías, perfil tributario de empresas B2B
// y consola de métricas para Administración.
// ============================================================================

import { supabase } from './supabase';

const LS_MIGRATION_GUIDES = 'gac_p8_guides_migrated_v2';
const LS_MIGRATION_COMPANIES = 'gac_p8_companies_migrated_v2';

export const BANCOS_CHILE = [
  'BancoEstado / CuentaRUT',
  'Banco de Chile / Edwards',
  'Banco Santander Chile',
  'BCI (Banco de Crédito e Inversiones)',
  'Scotiabank Chile',
  'Itaú Corpbanca',
  'Banco BICE',
  'Banco Security',
  'Banco Falabella',
  'Banco Ripley',
  'Banco Consorcio',
  'Tenpo Prepago',
  'Mach (BCI)',
  'Coopeuch',
];

export const TIPOS_CUENTA_BANCARIA = [
  { id: 'corriente', label: 'Cuenta Corriente' },
  { id: 'vista', label: 'Cuenta Vista / Chequera Electrónica' },
  { id: 'rut', label: 'CuentaRUT (BancoEstado)' },
  { id: 'ahorro', label: 'Cuenta de Ahorro' },
];

// ----------------------------------------------------------------------------
// 1. VALIDADOR ESTRICTO DE RUT CHILENO (ALGORITMO MÓDULO 11)
// ----------------------------------------------------------------------------

export function cleanRut(rutStr) {
  if (!rutStr) return '';
  return String(rutStr).replace(/[^0-9kK]/g, '').toUpperCase();
}

export function formatRut(rutStr) {
  const clean = cleanRut(rutStr);
  if (!clean || clean.length < 2) return clean;
  const cuerpo = clean.slice(0, -1);
  const dv = clean.slice(-1);
  const formattedCuerpo = cuerpo.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${formattedCuerpo}-${dv}`;
}

export function validateRut(rutStr) {
  const clean = cleanRut(rutStr);
  if (!clean || clean.length < 7 || clean.length > 9) return false;

  const cuerpo = clean.slice(0, -1);
  const dv = clean.slice(-1).toUpperCase();

  // Validación algoritmo Módulo 11
  let suma = 0;
  let multiplo = 2;

  for (let i = cuerpo.length - 1; i >= 0; i--) {
    suma += multiplo * parseInt(cuerpo.charAt(i), 10);
    multiplo = multiplo < 7 ? multiplo + 1 : 2;
  }

  const dvr = 11 - (suma % 11);
  let dvEsperado = '';
  if (dvr === 11) dvEsperado = '0';
  else if (dvr === 10) dvEsperado = 'K';
  else dvEsperado = String(dvr);

  return dv === dvEsperado;
}

// ----------------------------------------------------------------------------
// 2. NORMALIZADOR INTELIGENTE DE IDIOMAS (STRING LEGACY -> ARRAY OBJETOS V2)
// ----------------------------------------------------------------------------

export function normalizeLegacyLanguages(rawLanguages) {
  if (!rawLanguages) {
    return [{ idioma: 'Español', nivel: 'Nativo', pitch_url: '', pitch_tipo: 'audio' }];
  }

  // Si ya es un array de objetos con la nueva estructura
  if (Array.isArray(rawLanguages) && rawLanguages.length > 0 && typeof rawLanguages[0] === 'object') {
    return rawLanguages.map((item) => ({
      idioma: item.idioma || 'Español',
      nivel: item.nivel || 'Intermedio',
      pitch_url: item.pitch_url || '',
      pitch_tipo: item.pitch_tipo || 'audio',
      pitch_nombre: item.pitch_nombre || '',
    }));
  }

  // Si es un array de strings (ej: ['Español', 'Inglés', 'Portugués'])
  if (Array.isArray(rawLanguages) && typeof rawLanguages[0] === 'string') {
    return rawLanguages.map((langStr) => {
      const isSpanish = langStr.toLowerCase().includes('español');
      return {
        idioma: langStr.trim(),
        nivel: isSpanish ? 'Nativo' : 'Avanzado',
        pitch_url: '',
        pitch_tipo: 'audio',
        pitch_nombre: '',
      };
    });
  }

  // Si es un string único separado por comas (ej: "Español nativo, Inglés C1, Francés")
  if (typeof rawLanguages === 'string') {
    return rawLanguages.split(',').map((piece) => {
      const clean = piece.trim();
      let nivel = 'Avanzado';
      if (clean.toLowerCase().includes('nativo')) nivel = 'Nativo';
      else if (clean.toLowerCase().includes('básico') || clean.toLowerCase().includes('a1') || clean.toLowerCase().includes('a2')) nivel = 'Básico';
      else if (clean.toLowerCase().includes('intermedio') || clean.toLowerCase().includes('b1') || clean.toLowerCase().includes('b2')) nivel = 'Intermedio';

      const nombreIdioma = clean.replace(/(nativo|básico|intermedio|avanzado|c1|c2|b1|b2|a1|a2)/gi, '').trim() || clean;
      return {
        idioma: nombreIdioma,
        nivel,
        pitch_url: '',
        pitch_tipo: 'audio',
        pitch_nombre: '',
      };
    });
  }

  return [{ idioma: 'Español', nivel: 'Nativo', pitch_url: '', pitch_tipo: 'audio' }];
}

// ----------------------------------------------------------------------------
// 3. EVALUADOR DE COMPLETITUD PARA GUÍAS LEGACY
// ----------------------------------------------------------------------------

export function checkGuideMigrationStatus(profile) {
  if (!profile) return { completo: true, faltantes: [], porcentaje: 100 };

  const id = String(profile.original_id || profile.id || '');
  const localOverrides = getLocalMigrationGuide(id);
  const data = { ...profile, ...localOverrides };

  const faltantes = [];

  // 1. RUT obligatorio con Módulo 11
  const tieneRut = data.rut && validateRut(data.rut);
  if (!tieneRut) {
    faltantes.push({
      campo: 'rut',
      titulo: 'RUT Personal Verificado',
      descripcion: 'Requerido para la emisión de órdenes de servicio y boletas de honorarios SII.',
    });
  }

  // 2. Datos bancarios para pagos de honorarios
  const banco = data.datos_bancarios || {};
  const tieneBanco = banco.banco && banco.tipo_cuenta && banco.numero_cuenta;
  if (!tieneBanco) {
    faltantes.push({
      campo: 'datos_bancarios',
      titulo: 'Cuenta Bancaria para Transferencias',
      descripcion: 'Para recibir el abono de tus honorarios tras ejecutar un servicio en el Marketplace.',
    });
  }

  // 3. Confirmación de Nivel Tarifario
  const tieneNivel = data.nivel && ['junior', 'full', 'senior'].includes(String(data.nivel).toLowerCase());
  if (!tieneNivel) {
    faltantes.push({
      campo: 'nivel',
      titulo: 'Nivel Profesional de Tarifas',
      descripcion: 'Define tu tarifa oficial en el catálogo (Junior, Full o Senior).',
    });
  }

  // 4. Idiomas con Pitch de presentación
  const idiomas = normalizeLegacyLanguages(data.idiomas);
  const idiomasSinPitch = idiomas.filter((i) => i.idioma.toLowerCase() !== 'español' && !i.pitch_url);
  const requierePitch = idiomasSinPitch.length > 0;
  if (requierePitch) {
    faltantes.push({
      campo: 'pitch_idiomas',
      titulo: 'Audio / Video Pitch de Idiomas',
      descripcion: `Falta registrar el pitch breve para: ${idiomasSinPitch.map((i) => i.idioma).join(', ')}.`,
    });
  }

  const totalRequisitos = 4;
  const completados = totalRequisitos - faltantes.length;
  const porcentaje = Math.round((completados / totalRequisitos) * 100);

  return {
    completo: faltantes.length === 0,
    faltantes,
    porcentaje,
    datosNormalizados: {
      ...data,
      rut: data.rut ? formatRut(data.rut) : '',
      datos_bancarios: tieneBanco ? banco : null,
      idiomas,
    },
  };
}

// ----------------------------------------------------------------------------
// 4. EVALUADOR DE COMPLETITUD PARA EMPRESAS LEGACY
// ----------------------------------------------------------------------------

export function checkCompanyMigrationStatus(empresa) {
  if (!empresa) return { completo: true, faltantes: [], porcentaje: 100 };

  const id = String(empresa.id || '');
  const localOverrides = getLocalMigrationCompany(id);
  const data = { ...empresa, ...localOverrides };

  const faltantes = [];

  // 1. RUT Empresa
  const tieneRut = data.rut_empresa && cleanRut(data.rut_empresa).length >= 8;
  if (!tieneRut) {
    faltantes.push({
      campo: 'rut_empresa',
      titulo: 'RUT de la Empresa',
      descripcion: 'Obligatorio para la facturación electrónica SII.',
    });
  }

  // 2. Razón Social y Giro
  const tieneFiscal = data.razon_social && data.giro_comercial;
  if (!tieneFiscal) {
    faltantes.push({
      campo: 'datos_fiscales',
      titulo: 'Razón Social y Giro Comercial',
      descripcion: 'Información tributaria legal ante el SII.',
    });
  }

  // 3. Aceptación de la política de Cobro Semanal (Lunes a Lunes + 3 días de gracia)
  const tieneAcuerdoSemanal = Boolean(data.acuerdo_semanal_aceptado_at || data.politica_semanal_ok);
  if (!tieneAcuerdoSemanal) {
    faltantes.push({
      campo: 'acuerdo_semanal',
      titulo: 'Acuerdo de Cobro Semanal B2B',
      descripcion: 'Aceptación de consolidación de lunes a lunes con 3 días de gracia.',
    });
  }

  const totalRequisitos = 3;
  const completados = totalRequisitos - faltantes.length;
  const porcentaje = Math.round((completados / totalRequisitos) * 100);

  return {
    completo: faltantes.length === 0,
    faltantes,
    porcentaje,
    datosNormalizados: data,
  };
}

// ----------------------------------------------------------------------------
// 5. GUARDADO Y PERSISTENCIA DE MIGRACIÓN
// ----------------------------------------------------------------------------

function getLocalMigrationGuidesMap() {
  try {
    const raw = localStorage.getItem(LS_MIGRATION_GUIDES);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function getLocalMigrationGuide(id) {
  const map = getLocalMigrationGuidesMap();
  return map[String(id)] || {};
}

export async function completeGuideMigration(guiaId, updates) {
  const id = String(guiaId);
  const map = getLocalMigrationGuidesMap();
  const current = map[id] || {};

  const merged = {
    ...current,
    ...updates,
    rut: updates.rut ? formatRut(updates.rut) : current.rut,
    migrado_v2: true,
    migrado_at: new Date().toISOString(),
  };

  map[id] = merged;
  localStorage.setItem(LS_MIGRATION_GUIDES, JSON.stringify(map));

  // Espejo en Supabase (postulaciones_guias)
  try {
    await supabase
      .from('postulaciones_guias')
      .update({
        rut: merged.rut,
        datos_bancarios: merged.datos_bancarios,
        nivel: merged.nivel || 'full',
        idiomas: merged.idiomas,
        migrado_v2: true,
      })
      .eq('id', id);
  } catch {
    console.info('Migración guardada localmente (modo demo):', id);
  }

  return merged;
}

function getLocalMigrationCompaniesMap() {
  try {
    const raw = localStorage.getItem(LS_MIGRATION_COMPANIES);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function getLocalMigrationCompany(id) {
  const map = getLocalMigrationCompaniesMap();
  return map[String(id)] || {};
}

export async function completeCompanyMigration(empresaId, updates) {
  const id = String(empresaId);
  const map = getLocalMigrationCompaniesMap();
  const current = map[id] || {};

  const merged = {
    ...current,
    ...updates,
    rut_empresa: updates.rut_empresa ? formatRut(updates.rut_empresa) : current.rut_empresa,
    acuerdo_semanal_aceptado_at: new Date().toISOString(),
    migrado_v2: true,
    migrado_at: new Date().toISOString(),
  };

  map[id] = merged;
  localStorage.setItem(LS_MIGRATION_COMPANIES, JSON.stringify(map));

  // Espejo en Supabase (empresas)
  try {
    await supabase
      .from('empresas')
      .update({
        rut_empresa: merged.rut_empresa,
        razon_social: merged.razon_social,
        giro_comercial: merged.giro_comercial,
        direccion_tributaria: merged.direccion_tributaria,
        terminos_aceptados_at: merged.acuerdo_semanal_aceptado_at,
        migrado_v2: true,
      })
      .eq('id', id);
  } catch {
    console.info('Migración empresa guardada localmente (modo demo):', id);
  }

  return merged;
}

// ----------------------------------------------------------------------------
// 6. MÉTRICAS GLOBALES DE MIGRACIÓN PARA EL PANEL ADMIN
// ----------------------------------------------------------------------------

export function getMigrationMetrics(guiasList = [], empresasList = []) {
  const guidesCount = guiasList.length;
  const companiesCount = empresasList.length;

  let guidesCompleted = 0;
  let guidesPendingBank = 0;
  let guidesPendingRut = 0;
  let guidesPendingPitch = 0;

  guiasList.forEach((g) => {
    const st = checkGuideMigrationStatus(g);
    if (st.completo) {
      guidesCompleted += 1;
    } else {
      st.faltantes.forEach((f) => {
        if (f.campo === 'datos_bancarios') guidesPendingBank += 1;
        if (f.campo === 'rut') guidesPendingRut += 1;
        if (f.campo === 'pitch_idiomas') guidesPendingPitch += 1;
      });
    }
  });

  let companiesCompleted = 0;
  let companiesPendingFiscal = 0;

  empresasList.forEach((c) => {
    const st = checkCompanyMigrationStatus(c);
    if (st.completo) companiesCompleted += 1;
    else companiesPendingFiscal += 1;
  });

  const guidesPct = guidesCount > 0 ? Math.round((guidesCompleted / guidesCount) * 100) : 100;
  const companiesPct = companiesCount > 0 ? Math.round((companiesCompleted / companiesCount) * 100) : 100;

  return {
    guides: {
      total: guidesCount,
      completed: guidesCompleted,
      pending: guidesCount - guidesCompleted,
      pct: guidesPct,
      pendingBank: guidesPendingBank,
      pendingRut: guidesPendingRut,
      pendingPitch: guidesPendingPitch,
    },
    companies: {
      total: companiesCount,
      completed: companiesCompleted,
      pending: companiesPendingFiscal,
      pct: companiesPct,
    },
  };
}
