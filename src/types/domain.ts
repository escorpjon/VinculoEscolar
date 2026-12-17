export type UserRole =
  | 'super_admin'
  | 'directivo'
  | 'secretaria'
  | 'enfermeria'
  | 'orientador'
  | 'profesor'
  | 'portero'
  | 'representante';

export type ThemePreference = 'claro' | 'oscuro' | 'institucional' | 'alto_contraste';

export type IncidentGroup =
  | 'medico'
  | 'retiro'
  | 'asistencia'
  | 'conducta_academico'
  | 'suspension'
  | 'otro';

export type SoundLevel = 'silencioso' | 'normal' | 'fuerte';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoUrl?: string;
  preferredRole: UserRole;
  activeSchoolId?: string;
  cedula?: string;
  whatsappPhone?: string;
  themePreference: ThemePreference;
  soundEnabled: boolean;
  notificationsEnabled: boolean;
  pinHash?: string;
  lopnnaAcceptedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SchoolDirectoryEntry {
  schoolCode: string;
  schoolId: string;
  schoolName: string;
  stateVe: string;
  allowSelfRegister: boolean;
  active: boolean;
}

export interface School {
  id: string;
  schoolCode: string;
  name: string;
  rif?: string;
  level: 'preescolar' | 'primaria' | 'media' | 'integral' | 'guarderia' | 'transporte';
  stateVe: string;
  municipality?: string;
  whatsapp?: string;
  email?: string;
  primaryColor?: string;
  secondaryColor?: string;
  ownerUid: string;
  incidentModuleEnabled: boolean;
  medicalModuleEnabled: boolean;
  gradesPhase: 1 | 2 | 3;
  globalToleranceMinutes: number;
  whatsappEscalationMinutes: number;
  notifyMorosoOnEntry?: boolean;
  allowSelfRegisterParents?: boolean;
  porteroQrUnknownRule?: 'bloquear' | 'permitir_con_incidencia' | 'permitir_manual';
  porteroRestRule?: 'bloquear' | 'alerta' | 'permitir';
  porteroOutOfScheduleRule?: 'bloquear' | 'alerta' | 'permitir';
  porteroKioskMode?: boolean;
  porteroAutoResetSec?: 3 | 5 | 10;
  porteroSound?: boolean;
  backupDailyTimeHHMM?: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SchoolMember {
  id?: string;
  uid: string;
  schoolId: string;
  email: string;
  displayName: string;
  role: 'directivo' | 'secretaria' | 'enfermeria' | 'orientador' | 'profesor' | 'portero';
  specialty?: string;
  whatsappPhone?: string;
  inviteId?: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ParentLink {
  id: string;
  schoolId: string;
  schoolName: string;
  studentId: string;
  studentName: string;
  gradeSection?: string;
  parentUid?: string;
  parentEmail: string;
  parentName: string;
  parentPhone?: string;
  relationship: 'padre' | 'madre' | 'tutor_legal' | 'familiar_autorizado';
  isPrimary: boolean;
  canPickup: boolean;
  receivesAlerts: boolean;
  status: 'pendiente' | 'activo' | 'rechazado';
  requestedLinkCode?: string;
  legalDocNote?: string;
  approvedByUid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Salon {
  id: string;
  schoolId: string;
  period: string;
  grade: string;
  section: string;
  shift: 'manana' | 'tarde' | 'noche' | 'sabatino' | 'especial';
  classroomName: string;
  guideTeacherName?: string;
  active: boolean;
  createdAt?: unknown;
}

export interface Subject {
  id: string;
  schoolId: string;
  name: string;
  shortCode: string;
  colorHex: string;
  teacherName?: string;
  active: boolean;
  createdAt?: unknown;
}

export interface ScheduleBlock {
  id: string;
  schoolId: string;
  salonId: string;
  studentId?: string;
  subjectId?: string;
  subjectName: string;
  subjectColor: string;
  teacherUid?: string;
  teacherName: string;
  classroomName: string;
  dayOfWeek: number;
  startHHMM: string;
  endHHMM: string;
  active: boolean;
  createdAt?: unknown;
}

export interface Student {
  id: string;
  schoolId: string;
  cedulaEscolar: string;
  firstName: string;
  lastName: string;
  salonId: string;
  gradeLabel: string;
  sectionLabel: string;
  shift: 'manana' | 'tarde' | 'noche' | 'sabatino' | 'especial';
  qrSecretSeed: string;
  qrVersion: number;
  linkCode: string;
  academicStatus: 'activo' | 'reposo' | 'suspendido' | 'historico';
  financialStatus: 'solvente' | 'pendiente' | 'moroso';
  attendanceRate?: number;
  conductScore?: number;
  exitDate?: string;
  exitReason?: string;
  exitDestination?: string;
  imageConsent: boolean;
  isDemo: boolean;
  authorizedParentUids: string[];
  authorizedParentEmails: string[];
  sectionHistory?: string[];
  extracurriculars?: string[];
  extracurricularVisible?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MedicalSheet {
  schoolId: string;
  studentId: string;
  bloodType: string;
  allergies: string[];
  conditions: string[];
  medications: string[];
  pediatricianName?: string;
  pediatricianPhone?: string;
  insuranceName?: string;
  policyNumber?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  allowFirstAid: boolean;
  allowHospitalTransfer: boolean;
  preferredClinic?: string;
  visibleToTeachers: boolean;
  authorizedParentUids: string[];
  updatedAt?: unknown;
}

export interface IncidentCategory {
  id: string;
  schoolId: string;
  group: IncidentGroup;
  code: string;
  name: string;
  order: number;
  notifyParent: boolean;
  channels: string[];
  soundLevel: SoundLevel;
  requiresAck: boolean;
  escalationMinutes: number;
  internalRoles: string[];
  template: string;
  showInDossier: boolean;
  includeInReports: boolean;
  active: boolean;
}

export interface AttendanceRecord {
  id: string;
  schoolId: string;
  studentId: string;
  studentName: string;
  salonId: string;
  dateYYYYMMDD: string;
  timeHHMM: string;
  eventType:
    | 'entrada_plantel'
    | 'salida_plantel'
    | 'presente_clase'
    | 'ausente_clase'
    | 'llegada_tarde'
    | 'salida_anticipada'
    | 'justificado';
  source:
    | 'portero_qr'
    | 'portero_manual'
    | 'profesor_qr'
    | 'profesor_checklist'
    | 'profesor_masivo'
    | 'sistema';
  subjectName?: string;
  recordedByUid: string;
  recordedByName: string;
  observation?: string;
  offlineClientUuid: string;
  authorizedParentUids: string[];
  createdAt?: unknown;
}

export interface AlertIncident {
  id: string;
  schoolId: string;
  studentId: string;
  studentName: string;
  gradeSection?: string;
  categoryId: string;
  categoryName: string;
  group: IncidentGroup;
  reportedByUid: string;
  reportedByName: string;
  reportedByRole?: string;
  classroomName?: string;
  timeHHMM: string;
  dateYYYYMMDD: string;
  description: string;
  soundLevel: SoundLevel;
  requiresAck: boolean;
  notifyParent: boolean;
  ackByUid?: string;
  ackByName?: string;
  ackAt?: unknown;
  escalatedAt?: unknown;
  whatsappFallbackUrl?: string;
  status: 'abierta' | 'en_atencion' | 'resuelta' | 'escalada';
  medicalSnapshotShown?: boolean;
  offlineClientUuid: string;
  authorizedParentUids: string[];
  createdAtMs?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PickupAuthorization {
  id: string;
  schoolId: string;
  studentId: string;
  studentName: string;
  parentUid: string;
  parentName: string;
  code: string;
  authorizedPersonName: string;
  authorizedPersonCedula: string;
  relationship: string;
  reason?: string;
  validDate?: string;
  status: 'activa' | 'usada' | 'expirada' | 'cancelada';
  usedAt?: unknown;
  validatedByUid?: string;
  authorizedParentUids: string[];
  createdAt?: unknown;
}

export interface JustificationTolerance {
  id: string;
  schoolId: string;
  studentId: string;
  studentName: string;
  parentUid: string;
  parentName: string;
  type: 'justificacion_ausencia' | 'tolerancia_llegada_tarde' | 'reposo_medico';
  reason: string;
  dateFrom: string;
  dateTo: string;
  toleranceMinutes: number;
  suppressParentAlert: boolean;
  status: 'pendiente' | 'aprobada' | 'rechazada';
  reviewedByUid?: string;
  reviewNote?: string;
  authorizedParentUids: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentRecord {
  id: string;
  schoolId: string;
  studentId: string;
  studentName: string;
  concept: string;
  monthYYYYMM: string;
  amountUsd: number;
  amountBs?: number;
  bcvRate?: number;
  dueDate: string;
  paidDate?: string;
  status: 'pendiente' | 'pagado' | 'vencido' | 'exonerado';
  method?: string;
  reference?: string;
  authorizedParentUids: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AnnouncementEvent {
  id: string;
  schoolId: string;
  title: string;
  body: string;
  kind: 'aviso' | 'evento' | 'boletin' | 'emergencia_general';
  scope: 'todo_colegio' | 'salon';
  salonId?: string;
  eventDate?: string;
  eventTimeHHMM?: string;
  requiresAck: boolean;
  ackUids: string[];
  createdByUid: string;
  createdByName: string;
  createdAt?: unknown;
}

export interface OperationLog {
  id: string;
  schoolId: string;
  kind: 'mapeo_excel' | 'respaldo' | 'auditoria' | 'solicitud_horario';
  title: string;
  status: string;
  summary: string;
  actorUid: string;
  actorName: string;
  metadata?: Record<string, unknown>;
  createdAt?: unknown;
}

export interface OfflineQueueItem {
  id: string;
  kind: 'attendance' | 'alert';
  schoolId: string;
  docId: string;
  payload: Record<string, unknown>;
  createdAtIso: string;
  attempts: number;
}

export interface GradeRecord {
  id: string;
  schoolId: string;
  studentId: string;
  studentName: string;
  salonId: string;
  subjectName: string;
  lapso: '1er Lapso' | '2do Lapso' | '3er Lapso' | 'Final';
  evalTitle: string;
  scaleType: 'numerica_20' | 'literal_ae';
  numericScore?: number;
  literalScore?: 'A' | 'B' | 'C' | 'D' | 'E';
  observation?: string;
  recordedByUid: string;
  recordedByName: string;
  dateYYYYMMDD: string;
  authorizedParentUids: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StaffInvite {
  id: string;
  schoolId: string;
  schoolCode: string;
  schoolName: string;
  staffEmail: string;
  displayName: string;
  role: SchoolMember['role'];
  specialty?: string;
  status: 'pendiente' | 'aceptada' | 'revocada';
  invitedByUid: string;
  acceptedUid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SupportTicket {
  id: string;
  senderUid: string;
  senderEmail: string;
  senderName: string;
  roleContext?: string;
  schoolCode?: string;
  category: 'tecnico' | 'vinculo_familiar' | 'plantel' | 'sugerencia' | 'legal_lopnna';
  subject: string;
  message: string;
  status: 'abierto' | 'en_revision' | 'resuelto';
  createdAt?: unknown;
}
