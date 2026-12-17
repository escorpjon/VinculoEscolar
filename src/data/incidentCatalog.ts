import { IncidentCategory, IncidentGroup, SoundLevel } from '../types/domain';

export const INCIDENT_GROUP_META: Record<
  IncidentGroup,
  { label: string; description: string; accentClass: string; badgeClass: string }
> = {
  medico: {
    label: 'Grupo A — Médicos / Salud',
    description: 'Emergencias reales que activan ficha médica en 1 toque (excluye raspones o malestares leves).',
    accentClass: 'text-red-700 dark:text-red-400',
    badgeClass: 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900',
  },
  retiro: {
    label: 'Grupo B — Retiros y Salidas',
    description: 'Retiros anticipados, por salud, emergencia familiar o autorizaciones especiales.',
    accentClass: 'text-amber-700 dark:text-amber-400',
    badgeClass: 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-900',
  },
  asistencia: {
    label: 'Grupo C — Asistencia y Tardanzas',
    description: 'Control de puntualidad, inasistencias y ausencias o retardos justificados.',
    accentClass: 'text-blue-700 dark:text-blue-400',
    badgeClass: 'bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-900',
  },
  conducta_academico: {
    label: 'Grupo D — Conducta y Académico',
    description: 'Reconocimientos, citaciones con orientación, coordinación o dirección.',
    accentClass: 'text-indigo-700 dark:text-indigo-400',
    badgeClass: 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-200 dark:border-indigo-900',
  },
  suspension: {
    label: 'Grupo E — Suspensiones y Sanciones',
    description: 'Amonestaciones escritas, suspensiones temporales o retiros definitivos.',
    accentClass: 'text-orange-700 dark:text-orange-400',
    badgeClass: 'bg-orange-50 dark:bg-orange-950/50 border-orange-200 dark:border-orange-900',
  },
  otro: {
    label: 'Grupo F — Otros (Personalizados)',
    description: 'Categorías flexibles para casos administrativos o médicos particulares.',
    accentClass: 'text-slate-700 dark:text-slate-300',
    badgeClass: 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800',
  },
};

interface SeedCategorySpec {
  group: IncidentGroup;
  code: string;
  name: string;
  notifyParent: boolean;
  channels: string[];
  soundLevel: SoundLevel;
  requiresAck: boolean;
  internalRoles: string[];
  template: string;
}

const RAW_52_CATEGORIES: SeedCategorySpec[] = [
  // GRUPO A — Médicos (11) — Sin rasponcito ni malestar leve
  { group: 'medico', code: 'med_malestar_fuerte', name: 'Malestar fuerte (vómitos, fiebre alta)', notifyParent: true, channels: ['push', 'email', 'whatsapp_fallback'], soundLevel: 'fuerte', requiresAck: true, internalRoles: ['directivo', 'enfermeria'], template: '{nombre} presentó malestar fuerte a las {hora} en {aula}. {descripcion}' },
  { group: 'medico', code: 'med_desmayo', name: 'Desmayo', notifyParent: true, channels: ['push', 'email', 'whatsapp_fallback'], soundLevel: 'fuerte', requiresAck: true, internalRoles: ['directivo', 'enfermeria', 'orientador'], template: 'URGENTE: {nombre} sufrió un desmayo a las {hora} ({aula}). {descripcion}' },
  { group: 'medico', code: 'med_fractura', name: 'Fractura', notifyParent: true, channels: ['push', 'email', 'whatsapp_fallback'], soundLevel: 'fuerte', requiresAck: true, internalRoles: ['directivo', 'enfermeria'], template: 'URGENTE: {nombre} sufrió posible fractura a las {hora} en {aula}. {descripcion}' },
  { group: 'medico', code: 'med_hospitalizacion', name: 'Hospitalización', notifyParent: true, channels: ['push', 'email', 'whatsapp_fallback'], soundLevel: 'fuerte', requiresAck: true, internalRoles: ['directivo', 'enfermeria'], template: 'EMERGENCIA: Traslado o hospitalización de {nombre} a las {hora}. {descripcion}' },
  { group: 'medico', code: 'med_emergencia_grave', name: 'Emergencia médica grave', notifyParent: true, channels: ['push', 'email', 'whatsapp_fallback'], soundLevel: 'fuerte', requiresAck: true, internalRoles: ['directivo', 'enfermeria', 'orientador'], template: 'EMERGENCIA MÉDICA GRAVE: {nombre} a las {hora} en {aula}. {descripcion}' },
  { group: 'medico', code: 'med_epileptica', name: 'Crisis epiléptica', notifyParent: true, channels: ['push', 'email', 'whatsapp_fallback'], soundLevel: 'fuerte', requiresAck: true, internalRoles: ['directivo', 'enfermeria'], template: 'URGENTE: {nombre} presentó crisis epiléptica a las {hora}. {descripcion}' },
  { group: 'medico', code: 'med_asmatica', name: 'Crisis asmática', notifyParent: true, channels: ['push', 'email', 'whatsapp_fallback'], soundLevel: 'fuerte', requiresAck: true, internalRoles: ['directivo', 'enfermeria'], template: 'URGENTE: {nombre} presentó crisis asmática a las {hora} en {aula}. {descripcion}' },
  { group: 'medico', code: 'med_alergia', name: 'Alergia / reacción alérgica', notifyParent: true, channels: ['push', 'email', 'whatsapp_fallback'], soundLevel: 'normal', requiresAck: true, internalRoles: ['directivo', 'enfermeria'], template: '{nombre} presentó reacción alérgica a las {hora}. {descripcion}' },
  { group: 'medico', code: 'med_corte_herida', name: 'Corte / herida', notifyParent: true, channels: ['push', 'email', 'whatsapp_fallback'], soundLevel: 'normal', requiresAck: true, internalRoles: ['directivo', 'enfermeria'], template: '{nombre} sufrió corte/herida que requiere atención a las {hora}. {descripcion}' },
  { group: 'medico', code: 'med_golpe_cabeza', name: 'Golpe en la cabeza', notifyParent: true, channels: ['push', 'email', 'whatsapp_fallback'], soundLevel: 'fuerte', requiresAck: true, internalRoles: ['directivo', 'enfermeria'], template: 'URGENTE: {nombre} sufrió golpe en la cabeza a las {hora} en {aula}. {descripcion}' },
  { group: 'medico', code: 'med_intoxicacion', name: 'Intoxicación', notifyParent: true, channels: ['push', 'email', 'whatsapp_fallback'], soundLevel: 'fuerte', requiresAck: true, internalRoles: ['directivo', 'enfermeria'], template: 'URGENTE: Sospecha de intoxicación en {nombre} a las {hora}. {descripcion}' },

  // GRUPO B — Retiros (9)
  { group: 'retiro', code: 'ret_salud', name: 'Retiro por salud', notifyParent: true, channels: ['push', 'email'], soundLevel: 'normal', requiresAck: true, internalRoles: ['directivo', 'portero'], template: '{nombre} fue retirado por motivo de salud a las {hora}. {descripcion}' },
  { group: 'retiro', code: 'ret_autorizacion', name: 'Retiro por autorización del representante', notifyParent: true, channels: ['push'], soundLevel: 'normal', requiresAck: false, internalRoles: ['portero', 'secretaria'], template: '{nombre} se retiró del plantel con autorización validada a las {hora}. {descripcion}' },
  { group: 'retiro', code: 'ret_salida_anticipada', name: 'Salida anticipada', notifyParent: true, channels: ['push'], soundLevel: 'normal', requiresAck: false, internalRoles: ['directivo', 'portero'], template: 'Salida anticipada registrada para {nombre} a las {hora}. {descripcion}' },
  { group: 'retiro', code: 'ret_emergencia_familiar', name: 'Retiro por emergencia familiar', notifyParent: true, channels: ['push', 'email'], soundLevel: 'normal', requiresAck: true, internalRoles: ['directivo', 'portero'], template: '{nombre} se retiró por emergencia familiar a las {hora}. {descripcion}' },
  { group: 'retiro', code: 'ret_cita_medica', name: 'Retiro por cita médica programada', notifyParent: true, channels: ['push'], soundLevel: 'silencioso', requiresAck: false, internalRoles: ['portero'], template: 'Retiro programado por cita médica de {nombre} a las {hora}.' },
  { group: 'retiro', code: 'ret_viaje_familiar', name: 'Retiro por viaje familiar', notifyParent: true, channels: ['push'], soundLevel: 'silencioso', requiresAck: false, internalRoles: ['secretaria'], template: 'Retiro por viaje familiar de {nombre} a las {hora}.' },
  { group: 'retiro', code: 'ret_duelo', name: 'Retiro por duelo', notifyParent: true, channels: ['push'], soundLevel: 'silencioso', requiresAck: false, internalRoles: ['directivo', 'orientador'], template: 'Retiro por duelo familiar de {nombre} a las {hora}.' },
  { group: 'retiro', code: 'ret_tramite_legal', name: 'Retiro por trámite legal', notifyParent: true, channels: ['push'], soundLevel: 'silencioso', requiresAck: false, internalRoles: ['secretaria'], template: 'Retiro por trámite legal de {nombre} a las {hora}.' },
  { group: 'retiro', code: 'ret_viaje_escolar', name: 'Retiro por viaje escolar / excursión', notifyParent: true, channels: ['push'], soundLevel: 'normal', requiresAck: false, internalRoles: ['directivo', 'portero'], template: '{nombre} salió con grupo en actividad/excursión escolar a las {hora}.' },

  // GRUPO C — Asistencia (9)
  { group: 'asistencia', code: 'asi_llegada_tarde', name: 'Llegada tarde', notifyParent: true, channels: ['push'], soundLevel: 'normal', requiresAck: false, internalRoles: ['secretaria'], template: '{nombre} ingresó tarde al plantel o clase a las {hora}. {descripcion}' },
  { group: 'asistencia', code: 'asi_llegada_justificada', name: 'Llegada tarde justificada', notifyParent: false, channels: ['push'], soundLevel: 'silencioso', requiresAck: false, internalRoles: [], template: 'Llegada tarde de {nombre} a las {hora} cubierta por tolerancia.' },
  { group: 'asistencia', code: 'asi_inasistencia', name: 'Inasistencia', notifyParent: true, channels: ['push', 'email'], soundLevel: 'normal', requiresAck: true, internalRoles: ['directivo'], template: 'Alerta de inasistencia: {nombre} no asistió en {aula} ({hora}). {descripcion}' },
  { group: 'asistencia', code: 'asi_ausencia_justificada', name: 'Ausencia justificada', notifyParent: true, channels: ['push'], soundLevel: 'silencioso', requiresAck: false, internalRoles: [], template: 'Ausencia de {nombre} registrada como justificada ({fecha}).' },
  { group: 'asistencia', code: 'asi_tardanza_recurrente', name: 'Llegada tarde recurrente', notifyParent: true, channels: ['push', 'email'], soundLevel: 'normal', requiresAck: true, internalRoles: ['directivo', 'orientador'], template: 'Aviso: {nombre} acumula llegadas tarde recurrentes ({hora}). {descripcion}' },
  { group: 'asistencia', code: 'asi_ausencia_enfermedad', name: 'Ausencia por enfermedad', notifyParent: true, channels: ['push'], soundLevel: 'silencioso', requiresAck: false, internalRoles: ['enfermeria'], template: 'Ausencia por reposo/enfermedad registrada para {nombre}.' },
  { group: 'asistencia', code: 'asi_ausencia_viaje', name: 'Ausencia por viaje familiar', notifyParent: false, channels: ['push'], soundLevel: 'silencioso', requiresAck: false, internalRoles: [], template: 'Ausencia por viaje familiar de {nombre} ({fecha}).' },
  { group: 'asistencia', code: 'asi_ausencia_duelo', name: 'Ausencia por duelo', notifyParent: false, channels: ['push'], soundLevel: 'silencioso', requiresAck: false, internalRoles: ['orientador'], template: 'Ausencia por duelo de {nombre} ({fecha}).' },
  { group: 'asistencia', code: 'asi_ausencia_tramite', name: 'Ausencia por trámite legal', notifyParent: false, channels: ['push'], soundLevel: 'silencioso', requiresAck: false, internalRoles: [], template: 'Ausencia por trámite legal de {nombre} ({fecha}).' },

  // GRUPO D — Conducta / Académico (12)
  { group: 'conducta_academico', code: 'con_observacion', name: 'Observación de conducta', notifyParent: true, channels: ['push'], soundLevel: 'normal', requiresAck: false, internalRoles: ['orientador'], template: 'Observación registrada para {nombre} a las {hora} por {reportado_por}: {descripcion}' },
  { group: 'conducta_academico', code: 'con_falta_respeto', name: 'Falta de respeto', notifyParent: true, channels: ['push', 'email'], soundLevel: 'normal', requiresAck: true, internalRoles: ['directivo', 'orientador'], template: 'Incidencia de conducta: {nombre} ({hora}). {descripcion}' },
  { group: 'conducta_academico', code: 'con_reconocimiento', name: 'Reconocimiento / felicitación', notifyParent: true, channels: ['push'], soundLevel: 'normal', requiresAck: false, internalRoles: [], template: 'Felicitación para {nombre} en {aula}: {descripcion}' },
  { group: 'conducta_academico', code: 'con_cita_orientacion', name: 'Cita con orientación', notifyParent: true, channels: ['push', 'email'], soundLevel: 'normal', requiresAck: true, internalRoles: ['orientador'], template: 'Citación con Orientación para el representante de {nombre}. {descripcion}' },
  { group: 'conducta_academico', code: 'con_cita_psicologo', name: 'Cita con psicólogo', notifyParent: true, channels: ['push', 'email'], soundLevel: 'normal', requiresAck: true, internalRoles: ['orientador'], template: 'Citación con Psicología escolar para el representante de {nombre}. {descripcion}' },
  { group: 'conducta_academico', code: 'con_bajo_rendimiento', name: 'Bajo rendimiento académico', notifyParent: true, channels: ['push', 'email'], soundLevel: 'normal', requiresAck: true, internalRoles: ['directivo', 'orientador'], template: 'Alerta académica preventiva sobre {nombre} en {aula}. {descripcion}' },
  { group: 'conducta_academico', code: 'con_problema_companero', name: 'Problema con compañero', notifyParent: true, channels: ['push', 'email'], soundLevel: 'normal', requiresAck: true, internalRoles: ['directivo', 'orientador'], template: 'Conflicto entre compañeros reportado con {nombre} a las {hora}. {descripcion}' },
  { group: 'conducta_academico', code: 'con_dano_propiedad', name: 'Daño a propiedad del colegio', notifyParent: true, channels: ['push', 'email'], soundLevel: 'normal', requiresAck: true, internalRoles: ['directivo'], template: 'Reporte de daño a mobiliario/propiedad del plantel por {nombre}. {descripcion}' },
  { group: 'conducta_academico', code: 'con_excelencia', name: 'Excelencia académica', notifyParent: true, channels: ['push'], soundLevel: 'normal', requiresAck: false, internalRoles: [], template: 'Reconocimiento por excelencia académica para {nombre}. {descripcion}' },
  { group: 'conducta_academico', code: 'con_participacion', name: 'Participación destacada', notifyParent: true, channels: ['push'], soundLevel: 'silencioso', requiresAck: false, internalRoles: [], template: 'Participación destacada de {nombre} en {aula}: {descripcion}' },
  { group: 'conducta_academico', code: 'con_cita_coordinador', name: 'Cita con coordinador', notifyParent: true, channels: ['push', 'email'], soundLevel: 'normal', requiresAck: true, internalRoles: ['directivo'], template: 'Citación con Coordinación para el representante de {nombre}. {descripcion}' },
  { group: 'conducta_academico', code: 'con_cita_director', name: 'Cita con director', notifyParent: true, channels: ['push', 'email'], soundLevel: 'normal', requiresAck: true, internalRoles: ['directivo'], template: 'Citación urgente con Dirección para el representante de {nombre}. {descripcion}' },

  // GRUPO E — Suspensiones y Sanciones (8)
  { group: 'suspension', code: 'sus_suspension', name: 'Suspensión', notifyParent: true, channels: ['push', 'email', 'whatsapp_fallback'], soundLevel: 'fuerte', requiresAck: true, internalRoles: ['directivo', 'portero'], template: 'Notificación de suspensión para {nombre}. {descripcion}' },
  { group: 'suspension', code: 'sus_expulsion', name: 'Expulsión', notifyParent: true, channels: ['push', 'email', 'whatsapp_fallback'], soundLevel: 'fuerte', requiresAck: true, internalRoles: ['directivo'], template: 'Resolución disciplinaria definitiva sobre {nombre}. {descripcion}' },
  { group: 'suspension', code: 'sus_retiro_definitivo', name: 'Retiro definitivo del colegio', notifyParent: true, channels: ['push', 'email'], soundLevel: 'normal', requiresAck: true, internalRoles: ['directivo', 'secretaria'], template: 'Registro de retiro definitivo de {nombre} del plantel. {descripcion}' },
  { group: 'suspension', code: 'sus_temporal_1_3', name: 'Suspensión temporal (1-3 días)', notifyParent: true, channels: ['push', 'email'], soundLevel: 'normal', requiresAck: true, internalRoles: ['directivo', 'portero'], template: 'Suspensión temporal (1-3 días) asignada a {nombre}. {descripcion}' },
  { group: 'suspension', code: 'sus_prolongada', name: 'Suspensión prolongada (>3 días)', notifyParent: true, channels: ['push', 'email', 'whatsapp_fallback'], soundLevel: 'fuerte', requiresAck: true, internalRoles: ['directivo', 'portero'], template: 'Suspensión prolongada asignada a {nombre}. {descripcion}' },
  { group: 'suspension', code: 'sus_amonestacion_verbal', name: 'Amonestación verbal', notifyParent: false, channels: ['push'], soundLevel: 'silencioso', requiresAck: false, internalRoles: ['orientador'], template: 'Amonestación verbal registrada en expediente de {nombre}. {descripcion}' },
  { group: 'suspension', code: 'sus_amonestacion_escrita', name: 'Amonestación escrita', notifyParent: true, channels: ['push', 'email'], soundLevel: 'normal', requiresAck: true, internalRoles: ['directivo', 'orientador'], template: 'Amonestación escrita levantada para {nombre}. {descripcion}' },
  { group: 'suspension', code: 'sus_condicional', name: 'Condicional (última oportunidad)', notifyParent: true, channels: ['push', 'email'], soundLevel: 'fuerte', requiresAck: true, internalRoles: ['directivo', 'orientador'], template: 'Acta condicional disciplinaria para {nombre}. {descripcion}' },

  // GRUPO F — Otros (3)
  { group: 'otro', code: 'otr_personalizado', name: 'Otro (personalizado)', notifyParent: true, channels: ['push'], soundLevel: 'normal', requiresAck: false, internalRoles: ['directivo'], template: 'Notificación sobre {nombre} ({hora}): {descripcion}' },
  { group: 'otro', code: 'otr_medico', name: 'Otro médico (personalizado)', notifyParent: true, channels: ['push', 'email'], soundLevel: 'normal', requiresAck: true, internalRoles: ['enfermeria', 'directivo'], template: 'Aviso de enfermería sobre {nombre} ({hora}): {descripcion}' },
  { group: 'otro', code: 'otr_administrativo', name: 'Otro administrativo (personalizado)', notifyParent: true, channels: ['push'], soundLevel: 'silencioso', requiresAck: false, internalRoles: ['secretaria'], template: 'Aviso administrativo sobre {nombre}: {descripcion}' },
];

export function buildDefault52Categories(schoolId: string): Omit<IncidentCategory, 'id'>[] {
  return RAW_52_CATEGORIES.map((item, idx) => ({
    schoolId,
    group: item.group,
    code: item.code,
    name: item.name,
    order: idx + 1,
    notifyParent: item.notifyParent,
    channels: item.channels,
    soundLevel: item.soundLevel,
    requiresAck: item.requiresAck,
    escalationMinutes: 3,
    internalRoles: item.internalRoles,
    template: item.template,
    showInDossier: true,
    includeInReports: true,
    active: true,
  }));
}

export const DEFAULT_SUBJECTS_SEED = [
  { name: 'Matemáticas', shortCode: 'MAT', colorHex: '#1A3A6B', teacherName: 'Prof. Carlos Mendoza' },
  { name: 'Castellano', shortCode: 'CAS', colorHex: '#2E7D32', teacherName: 'Prof. Elena Rojas' },
  { name: 'Ciencias Naturales', shortCode: 'CIE', colorHex: '#0284C7', teacherName: 'Prof. Luis Herrera' },
  { name: 'Historia de Venezuela', shortCode: 'HIS', colorHex: '#B45309', teacherName: 'Prof. Marisol Díaz' },
  { name: 'Inglés', shortCode: 'ING', colorHex: '#7C3AED', teacherName: 'Prof. Andrés Silva' },
  { name: 'Educación Física', shortCode: 'EDF', colorHex: '#DC2626', teacherName: 'Prof. Jorge Paredes' },
  { name: 'Arte y Patrimonio', shortCode: 'ART', colorHex: '#DB2777', teacherName: 'Prof. Sofía Vargas' },
  { name: 'Música', shortCode: 'MUS', colorHex: '#0D9488', teacherName: 'Prof. Rafael León' },
];

export const VENEZUELA_STATES = [
  'Distrito Capital',
  'Miranda',
  'Carabobo',
  'Zulia',
  'Aragua',
  'Lara',
  'Anzoátegui',
  'Bolívar',
  'Táchira',
  'Mérida',
  'Monagas',
  'Nueva Esparta',
  'Sucre',
  'Falcón',
  'Barinas',
  'Portuguesa',
  'Guárico',
  'Trujillo',
  'Yaracuy',
  'Vargas (La Guaira)',
  'Apure',
  'Cojedes',
  'Delta Amacuro',
  'Amazonas',
];
