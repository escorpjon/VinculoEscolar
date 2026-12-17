import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Archive,
  BellRing,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Columns2,
  DatabaseBackup,
  Download,
  FileSpreadsheet,
  Headphones,
  HeartPulse,
  Mail,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { INCIDENT_GROUP_META } from '../data/incidentCatalog';
import {
  detectHeadersAndRows,
  ExcelColumnMapping,
  exportStudentsToExcel,
  normalizeMappedRows,
  ParsedStudentRow,
} from '../lib/excelParser';
import { testConnection } from '../lib/firebase';
import { readOfflineQueue } from '../lib/offlineQueue';
import {
  addSchoolStaffMember,
  approveParentLinkRequest,
  createAnnouncementEvent,
  createIncidentCategory,
  createOperationEntry,
  createOrUpdatePayment,
  createOrUpdateSalon,
  createOrUpdateSubject,
  createScheduleBlock,
  createStudentRecord,
  deleteGradeRecord,
  deleteScheduleBlock,
  escalateOrResolveAlert,
  fetchSchoolSnapshotForBackup,
  inviteStaffByEmail,
  rejectParentLinkRequest,
  reviewJustification,
  revokeStaffInvite,
  runMasterDemoCleanup,
  saveGradeRecord,
  seedDemoDataForSchool,
  updateIncidentCategory,
  updateSchoolConfig,
  updateStudentRecord,
  upsertMedicalSheet,
} from '../lib/schoolService';
import {
  computeQrToken,
  formatDateFriendlyVE,
  formatTodayYYYYMMDD,
  generateLinkCode,
  normalizeVenezuelanId,
  renderAlertTemplate,
} from '../lib/timeAndFormat';
import {
  AlertIncident,
  AnnouncementEvent,
  AttendanceRecord,
  GradeRecord,
  IncidentCategory,
  IncidentGroup,
  JustificationTolerance,
  MedicalSheet,
  OperationLog,
  ParentLink,
  PaymentRecord,
  Salon,
  ScheduleBlock,
  School,
  SchoolMember,
  SoundLevel,
  StaffInvite,
  Student,
  Subject,
  UserProfile,
} from '../types/domain';
import { QrCanvas } from './PWAControls';

type DirectivoTab =
  | 'alumnos'
  | 'alertas'
  | 'categorias'
  | 'aprobaciones'
  | 'excel'
  | 'academico'
  | 'respaldos';

const WEEKDAYS_VE: Record<number, string> = {
  1: 'Lunes',
  2: 'Martes',
  3: 'Miércoles',
  4: 'Jueves',
  5: 'Viernes',
  6: 'Sábado',
};

export const DirectivoDashboard: React.FC<{
  school: School;
  profile: UserProfile;
  salons: Salon[];
  subjects: Subject[];
  schedules: ScheduleBlock[];
  students: Student[];
  medicalSheets: Record<string, MedicalSheet>;
  categories: IncidentCategory[];
  attendance: AttendanceRecord[];
  alerts: AlertIncident[];
  parentLinks: ParentLink[];
  justifications: JustificationTolerance[];
  payments: PaymentRecord[];
  announcements: AnnouncementEvent[];
  members: SchoolMember[];
  staffInvites: StaffInvite[];
  grades: GradeRecord[];
  operations: OperationLog[];
  onOpenSupport?: () => void;
}> = ({
  school,
  profile,
  salons,
  subjects,
  schedules,
  students,
  medicalSheets,
  categories,
  attendance,
  alerts,
  parentLinks,
  justifications,
  payments,
  announcements,
  members,
  staffInvites,
  grades,
  operations,
  onOpenSupport,
}) => {
  const [activeTab, setActiveTab] = useState<DirectivoTab>('alumnos');

  // Alumnos state
  const [studentSearch, setStudentSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'todos' | Student['academicStatus']>('activo');
  const [salonFilter, setSalonFilter] = useState('');
  const [dossierStudent, setDossierStudent] = useState<Student | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [showPrintCarnetsModal, setShowPrintCarnetsModal] = useState(false);
  const [showNewStudentModal, setShowNewStudentModal] = useState(false);
  const [newSt, setNewSt] = useState({
    cedulaEscolar: '',
    firstName: '',
    lastName: '',
    salonId: salons[0]?.id || '',
    financialStatus: 'solvente' as Student['financialStatus'],
    bloodType: 'O+',
  });
  const [transferSalonId, setTransferSalonId] = useState('');
  const [archiveReason, setArchiveReason] = useState('Egreso / Cambio de plantel');
  const [archiveDest, setArchiveDest] = useState('');

  // Categorías state
  const [openGroups, setOpenGroups] = useState<Record<IncidentGroup, boolean>>({
    medico: true,
    retiro: false,
    asistencia: false,
    conducta_academico: false,
    suspension: false,
    otro: false,
  });
  const [catSearch, setCatSearch] = useState('');
  const [catSoundFilter, setCatSoundFilter] = useState<'all' | SoundLevel>('all');
  const [editingCat, setEditingCat] = useState<IncidentCategory | null>(null);
  const [newCatForm, setNewCatForm] = useState({
    group: 'otro' as IncidentGroup,
    name: '',
    soundLevel: 'normal' as SoundLevel,
    requiresAck: true,
    notifyParent: true,
    template: '{nombre} presentó novedad a las {hora}. {descripcion}',
  });

  // Aprobaciones y Personal state
  const [approvalStudentPick, setApprovalStudentPick] = useState<Record<string, string>>({});
  const [staffAssignMode, setStaffAssignMode] = useState<'email' | 'uid'>('email');
  const [staffForm, setStaffForm] = useState({
    uid: '',
    email: '',
    displayName: '',
    role: 'profesor' as SchoolMember['role'],
    specialty: '',
    whatsappPhone: '',
  });
  const [staffFeedback, setStaffFeedback] = useState('');

  // Excel Mapper state
  const [excelHeaders, setExcelHeaders] = useState<string[]>([]);
  const [excelRawRows, setExcelRawRows] = useState<Record<string, string>[]>([]);
  const [excelMapping, setExcelMapping] = useState<ExcelColumnMapping | null>(null);
  const [excelPreview, setExcelPreview] = useState<ParsedStudentRow[]>([]);
  const [excelMsg, setExcelMsg] = useState('');
  const [excelImporting, setExcelImporting] = useState(false);

  // Académico, Pagos y Avisos state
  const [salonForm, setSalonForm] = useState({ grade: '2do Grado', section: 'A', classroomName: 'Aula 102', guideTeacherName: '' });
  const [subjectForm, setSubjectForm] = useState({ name: '', shortCode: '', colorHex: '#1A3A6B', teacherName: '' });
  const [scheduleForm, setScheduleForm] = useState({
    salonId: salons[0]?.id || '',
    subjectName: subjects[0]?.name || 'Matemáticas',
    subjectColor: subjects[0]?.colorHex || '#1A3A6B',
    teacherName: 'Prof. Titular',
    classroomName: 'Aula 101',
    dayOfWeek: 1,
    startHHMM: '08:00',
    endHHMM: '08:45',
  });
  const [paymentForm, setPaymentForm] = useState({
    studentId: students[0]?.id || '',
    concept: 'Mensualidad Escolar',
    amountUsd: 65,
    bcvRate: 46,
    status: 'pendiente' as PaymentRecord['status'],
    method: 'Pago Móvil',
    reference: '',
  });
  const [announceForm, setAnnounceForm] = useState({
    title: '',
    body: '',
    kind: 'aviso' as AnnouncementEvent['kind'],
    scope: 'todo_colegio' as AnnouncementEvent['scope'],
    salonId: salons[0]?.id || '',
    requiresAck: true,
  });
  const [gradeForm, setGradeForm] = useState<{
    studentId: string;
    subjectName: string;
    lapso: GradeRecord['lapso'];
    evalTitle: string;
    scaleType: GradeRecord['scaleType'];
    numericScore: number;
    literalScore: NonNullable<GradeRecord['literalScore']>;
    observation: string;
  }>({
    studentId: students[0]?.id || '',
    subjectName: subjects[0]?.name || 'Matemáticas',
    lapso: '1er Lapso',
    evalTitle: 'Evaluación Parcial',
    scaleType: 'numerica_20',
    numericScore: 18,
    literalScore: 'A',
    observation: '',
  });
  const [acadFeedback, setAcadFeedback] = useState('');

  // Respaldos, Diagnóstico & Limpieza Maestra
  const [diagResult, setDiagResult] = useState<string>('');
  const [cleanupText, setCleanupText] = useState('');
  const [cleanupMsg, setCleanupMsg] = useState('');
  const [seedingDemo, setSeedingDemo] = useState(false);
  const [configSavedMsg, setConfigSavedMsg] = useState('');
  const [schoolCfg, setSchoolCfg] = useState({
    globalToleranceMinutes: school.globalToleranceMinutes,
    whatsappEscalationMinutes: school.whatsappEscalationMinutes,
    notifyMorosoOnEntry: Boolean(school.notifyMorosoOnEntry),
    porteroQrUnknownRule: school.porteroQrUnknownRule || 'permitir_con_incidencia',
    porteroAutoResetSec: school.porteroAutoResetSec || 5,
  });

  // Derived KPI metrics
  const activeStudentsCount = useMemo(() => students.filter((s) => s.academicStatus !== 'historico').length, [students]);
  const todayStr = formatTodayYYYYMMDD();
  const todayAttendanceCount = useMemo(
    () => new Set(attendance.filter((a) => a.dateYYYYMMDD === todayStr).map((a) => a.studentId)).size,
    [attendance, todayStr]
  );
  const openAlertsCount = useMemo(() => alerts.filter((a) => a.status !== 'resuelta').length, [alerts]);
  const pendingLinks = useMemo(() => parentLinks.filter((l) => l.status === 'pendiente'), [parentLinks]);
  const pendingJusts = useMemo(() => justifications.filter((j) => j.status === 'pendiente'), [justifications]);

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return students.filter((st) => {
      if (statusFilter !== 'todos' && st.academicStatus !== statusFilter) return false;
      if (salonFilter && st.salonId !== salonFilter) return false;
      if (!q) return true;
      return (
        `${st.firstName} ${st.lastName}`.toLowerCase().includes(q) ||
        st.cedulaEscolar.toLowerCase().includes(q) ||
        st.linkCode.toLowerCase().includes(q)
      );
    });
  }, [students, studentSearch, statusFilter, salonFilter]);

  const compareStudents = useMemo(
    () => students.filter((s) => compareIds.includes(s.id)),
    [students, compareIds]
  );

  const toggleCompareId = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetSalon = salons.find((s) => s.id === newSt.salonId) || salons[0];
    const sid = await createStudentRecord(school.id, {
      cedulaEscolar: normalizeVenezuelanId(newSt.cedulaEscolar) || `V-${Date.now().toString().slice(-8)}`,
      firstName: newSt.firstName.trim(),
      lastName: newSt.lastName.trim(),
      salonId: targetSalon?.id || 'general',
      gradeLabel: targetSalon?.grade || '1er Grado',
      sectionLabel: targetSalon?.section || 'A',
      shift: targetSalon?.shift || 'manana',
      academicStatus: 'activo',
      financialStatus: newSt.financialStatus,
      attendanceRate: 100,
      conductScore: 100,
      imageConsent: true,
      isDemo: false,
      authorizedParentUids: [],
      authorizedParentEmails: [],
      sectionHistory: [],
      extracurriculars: [],
      extracurricularVisible: true,
    });
    if (sid) {
      await upsertMedicalSheet(school.id, sid, {
        bloodType: newSt.bloodType,
        allergies: [],
        conditions: [],
        medications: [],
        allowFirstAid: true,
        allowHospitalTransfer: true,
        visibleToTeachers: true,
        authorizedParentUids: [],
      });
    }
    setNewSt({ cedulaEscolar: '', firstName: '', lastName: '', salonId: salons[0]?.id || '', financialStatus: 'solvente', bloodType: 'O+' });
    setShowNewStudentModal(false);
  };

  const handleExcelFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExcelMsg('');
    const buf = await file.arrayBuffer();
    const detected = detectHeadersAndRows(buf);
    setExcelHeaders(detected.headers);
    setExcelRawRows(detected.rows);
    setExcelMapping(detected.autoMapping);
    setExcelPreview(normalizeMappedRows(detected.rows, detected.autoMapping));
  };

  const handleRecomputePreview = (nextMap: ExcelColumnMapping) => {
    setExcelMapping(nextMap);
    setExcelPreview(normalizeMappedRows(excelRawRows, nextMap));
  };

  const handleConfirmExcelImport = async () => {
    if (excelPreview.length === 0) return;
    setExcelImporting(true);
    setExcelMsg('');
    try {
      const targetSalon = salons[0];
      let imported = 0;
      for (const row of excelPreview.slice(0, 100)) {
        const sid = await createStudentRecord(school.id, {
          cedulaEscolar: row.cedulaEscolar,
          firstName: row.firstName,
          lastName: row.lastName,
          salonId: targetSalon?.id || 'general',
          gradeLabel: row.gradeLabel,
          sectionLabel: row.sectionLabel,
          shift: targetSalon?.shift || 'manana',
          academicStatus: 'activo',
          financialStatus: row.financialStatus,
          attendanceRate: 100,
          conductScore: 100,
          imageConsent: true,
          isDemo: false,
          authorizedParentUids: [],
          authorizedParentEmails: row.parentEmail ? [row.parentEmail] : [],
          sectionHistory: [],
        });
        if (sid) {
          await upsertMedicalSheet(school.id, sid, {
            bloodType: 'N/D',
            allergies: [],
            conditions: [],
            medications: [],
            allowFirstAid: true,
            allowHospitalTransfer: true,
            visibleToTeachers: true,
            authorizedParentUids: [],
          });
          imported += 1;
        }
      }
      await createOperationEntry(school.id, {
        kind: 'mapeo_excel',
        title: `Importación Excel (${imported} alumnos)`,
        status: 'completado',
        summary: `Se importaron ${imported} registros normalizados mediante el mapeador.`,
        actorUid: profile.uid,
        actorName: profile.displayName,
      });
      setExcelMsg(`Importación completada: ${imported} alumnos incorporados a la matrícula.`);
      setExcelPreview([]);
    } finally {
      setExcelImporting(false);
    }
  };

  const handleDownloadSnapshot = async () => {
    const snap = await fetchSchoolSnapshotForBackup(school.id);
    if (!snap) return;
    await createOperationEntry(school.id, {
      kind: 'respaldo',
      title: 'Respaldo JSON Descargado',
      status: 'completado',
      summary: `Respaldo completo de ${snap.students.length} estudiantes y 52 categorías.`,
      actorUid: profile.uid,
      actorName: profile.displayName,
    });
    const blob = new Blob([JSON.stringify(snap, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Respaldo_${school.schoolCode}_${formatTodayYYYYMMDD()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRunDiagnostics = async () => {
    const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
    const firestoreOk = await testConnection();
    const queueLen = readOfflineQueue().length;
    const notifPerm = typeof Notification !== 'undefined' ? Notification.permission : 'no soportado';
    setDiagResult(
      `Red: ${online ? 'En línea' : 'Offline'} · Firestore Servidor: ${firestoreOk ? 'OK' : 'Caché local'} · Cola Offline: ${queueLen} · Permiso Notificaciones: ${notifPerm} · Categorías activas: ${categories.filter((c) => c.active).length}`
    );
  };

  const handleMasterCleanup = async () => {
    if (cleanupText.trim().toUpperCase() !== 'CONFIRMAR') {
      setCleanupMsg('Debes escribir CONFIRMAR para ejecutar la Limpieza Maestra.');
      return;
    }
    await handleDownloadSnapshot();
    const deleted = await runMasterDemoCleanup({
      schoolId: school.id,
      actorUid: profile.uid,
      actorName: profile.displayName,
    });
    setCleanupText('');
    setCleanupMsg(`Limpieza Maestra ejecutada con respaldo previo: ${deleted} alumnos demo eliminados.`);
  };

  const handleSeedDemoOnSchool = async () => {
    setSeedingDemo(true);
    setCleanupMsg('');
    try {
      await seedDemoDataForSchool({
        schoolId: school.id,
        schoolName: school.name,
        actorUid: profile.uid,
        actorName: profile.displayName,
        ownerEmail: profile.email,
      });
      setCleanupMsg('¡Listo! Se cargaron los 10 alumnos de prueba, 4 salones, horarios y boletín demo.');
    } finally {
      setSeedingDemo(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-4">
          <p className="text-xs font-medium text-[var(--ve-text-muted)]">Matrícula Activa</p>
          <p className="text-2xl font-extrabold font-mono-tabular mt-1">{activeStudentsCount}</p>
          <p className="text-xs text-[var(--ve-text-muted)] mt-0.5">Código: {school.schoolCode}</p>
        </div>
        <div className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-4">
          <p className="text-xs font-medium text-[var(--ve-text-muted)]">Asistencia Hoy</p>
          <p className="text-2xl font-extrabold font-mono-tabular mt-1 text-emerald-600">{todayAttendanceCount}</p>
          <p className="text-xs text-[var(--ve-text-muted)] mt-0.5">{salons.length} salones activos</p>
        </div>
        <div className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-4">
          <p className="text-xs font-medium text-[var(--ve-text-muted)]">Alertas Abiertas</p>
          <p className={`text-2xl font-extrabold font-mono-tabular mt-1 ${openAlertsCount > 0 ? 'text-red-600' : ''}`}>
            {openAlertsCount}
          </p>
          <p className="text-xs text-[var(--ve-text-muted)] mt-0.5">Escalamiento: {school.whatsappEscalationMinutes} min</p>
        </div>
        <div className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-4">
          <p className="text-xs font-medium text-[var(--ve-text-muted)]">Solicitudes Pendientes</p>
          <p className="text-2xl font-extrabold font-mono-tabular mt-1 text-amber-600">
            {pendingLinks.length + pendingJusts.length}
          </p>
          <p className="text-xs text-[var(--ve-text-muted)] mt-0.5">
            {pendingLinks.length} vínculos · {pendingJusts.length} permisos
          </p>
        </div>
      </section>

      {/* Sub-Navegación Directivo */}
      <nav className="flex overflow-x-auto gap-1.5 p-1 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface)]">
        {(
          [
            { id: 'alumnos', label: `Alumnos (${students.length})`, icon: Users },
            { id: 'alertas', label: `Alertas (${openAlertsCount})`, icon: BellRing },
            { id: 'categorias', label: `52 Categorías`, icon: ShieldAlert },
            { id: 'aprobaciones', label: `Aprobaciones y Personal (${pendingLinks.length + pendingJusts.length})`, icon: UserCheck },
            { id: 'excel', label: 'Excel y Mapeador', icon: FileSpreadsheet },
            { id: 'academico', label: 'Académico, Pagos y Avisos', icon: BookOpen },
            { id: 'respaldos', label: 'Respaldos y Limpieza', icon: DatabaseBackup },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active ? 'bg-[var(--ve-primary)] text-white' : 'text-[var(--ve-text-muted)] hover:bg-[var(--ve-surface-alt)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* 1. ALUMNOS + DOSSIER + COMPARAR + HISTÓRICOS */}
      {activeTab === 'alumnos' && (
        <section className="space-y-4">
          <div className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ve-text-muted)]" />
                <input
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Buscar por nombre, cédula escolar o código vínculo..."
                  className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] pl-9 pr-3 py-2 text-sm"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'todos' | Student['academicStatus'])}
                className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs font-semibold"
              >
                <option value="activo">Activos</option>
                <option value="reposo">En Reposo</option>
                <option value="suspendido">Suspendidos</option>
                <option value="historico">Históricos / Egresados</option>
                <option value="todos">Todos</option>
              </select>
              <select
                value={salonFilter}
                onChange={(e) => setSalonFilter(e.target.value)}
                className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs font-semibold"
              >
                <option value="">Todos los salones</option>
                {salons.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.grade} {s.section}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {compareIds.length === 2 && (
                <button
                  type="button"
                  onClick={() => setShowCompareModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  <Columns2 className="w-4 h-4" />
                  Comparar (2)
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowPrintCarnetsModal(true)}
                disabled={filteredStudents.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface-alt)] px-3.5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Printer className="w-4 h-4" />
                Imprimir Carnets QR
              </button>
              <button
                type="button"
                onClick={() => exportStudentsToExcel(students, school.name)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface-alt)] px-3.5 py-2 text-xs font-semibold cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Exportar Excel
              </button>
              <button
                type="button"
                onClick={() => setShowNewStudentModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ve-primary)] px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Nuevo Alumno
              </button>
            </div>
          </div>

          {students.length === 0 && (
            <div className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/25 p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 max-w-xl">
                <p className="text-sm font-extrabold text-amber-900 dark:text-amber-300">
                  Este plantel aún no tiene alumnos registrados
                </p>
                <p className="text-xs text-[var(--ve-text-muted)]">
                  Puedes cargar los 10 alumnos venezolanos de ejemplo (con salones, fichas médicas, boletín y carnets QR) o importar tu archivo Excel.
                </p>
              </div>
              <button
                type="button"
                disabled={seedingDemo}
                onClick={handleSeedDemoOnSchool}
                className="rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-amber-700 cursor-pointer disabled:opacity-50"
              >
                {seedingDemo ? 'Cargando datos...' : 'Cargar 10 Alumnos de Prueba (Demo)'}
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredStudents.map((st) => {
              const med = medicalSheets[st.id];
              const isSelectedCompare = compareIds.includes(st.id);
              return (
                <div
                  key={st.id}
                  className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-extrabold">
                        {st.firstName} {st.lastName}
                      </h3>
                      <p className="text-xs text-[var(--ve-text-muted)] font-mono-tabular">
                        {st.gradeLabel} {st.sectionLabel} · {st.cedulaEscolar}
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-1 text-xs cursor-pointer text-[var(--ve-text-muted)]">
                      <input
                        type="checkbox"
                        checked={isSelectedCompare}
                        onChange={() => toggleCompareId(st.id)}
                        className="accent-[var(--ve-primary)]"
                      />
                      Comparar
                    </label>
                  </div>

                  <p className="text-xs text-[var(--ve-text-muted)] font-mono-tabular">
                    Vínculo: <strong>{st.linkCode}</strong> · {st.academicStatus.toUpperCase()} · {st.financialStatus.toUpperCase()}
                    {st.isDemo ? ' · DEMO' : ''}
                  </p>

                  {med && (med.allergies.length > 0 || med.conditions.length > 0) && (
                    <p className="text-xs text-red-600 dark:text-red-400 font-semibold flex items-center gap-1">
                      <HeartPulse className="w-3.5 h-3.5" />
                      {med.bloodType} · {[...med.allergies, ...med.conditions].join(', ')}
                    </p>
                  )}

                  <div className="flex items-center gap-2 pt-2 border-t border-[var(--ve-border)]">
                    <button
                      type="button"
                      onClick={() => {
                        setDossierStudent(st);
                        setTransferSalonId(st.salonId);
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--ve-surface-alt)] px-3 py-2 text-xs font-bold hover:opacity-85 cursor-pointer"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      Dossier y Carnet QR
                    </button>
                    {st.academicStatus === 'historico' && (
                      <button
                        type="button"
                        onClick={() => updateStudentRecord(school.id, st.id, { academicStatus: 'activo' })}
                        className="rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white cursor-pointer"
                      >
                        Reingresar
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. ALERTAS E INCIDENTES EN VIVO + ESCALAMIENTO 3 MIN */}
      {activeTab === 'alertas' && (
        <section className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-4">
          <div>
            <h2 className="text-lg font-extrabold">Monitor Nacional de Alertas e Incidencias</h2>
            <p className="text-xs text-[var(--ve-text-muted)]">
              Supervisa lectura de representantes y dispara el respaldo automático por WhatsApp si no responden en {school.whatsappEscalationMinutes} min.
            </p>
          </div>
          {alerts.length === 0 ? (
            <p className="text-sm text-[var(--ve-text-muted)]">No hay alertas registradas en este plantel.</p>
          ) : (
            <div className="space-y-3">
              {alerts.map((al) => (
                <div
                  key={al.id}
                  className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-4 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="space-y-1 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                      <span className={al.soundLevel === 'fuerte' ? 'text-red-600' : 'text-[var(--ve-primary)]'}>
                        {al.categoryName}
                      </span>
                      <span className="font-mono-tabular text-[var(--ve-text-muted)]">
                        {formatDateFriendlyVE(al.dateYYYYMMDD)} · {al.timeHHMM}
                      </span>
                      <span className="uppercase text-amber-700 dark:text-amber-400">[{al.status}]</span>
                    </div>
                    <p className="text-sm font-extrabold">
                      {al.studentName} ({al.gradeSection})
                    </p>
                    <p className="text-xs text-[var(--ve-text-muted)]">{al.description}</p>
                    <p className="text-xs font-semibold">
                      {al.ackAt
                        ? `Confirmado por ${al.ackByName}`
                        : al.requiresAck
                        ? 'Sin acuse de lectura del representante'
                        : 'Informativo'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {!al.ackAt && al.whatsappFallbackUrl && (
                      <a
                        href={al.whatsappFallbackUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => escalateOrResolveAlert(school.id, al.id, 'escalada')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Escalar WhatsApp
                      </a>
                    )}
                    {al.status !== 'resuelta' && (
                      <button
                        type="button"
                        onClick={() => escalateOrResolveAlert(school.id, al.id, 'resuelta')}
                        className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface)] px-3 py-2 text-xs font-semibold cursor-pointer"
                      >
                        Marcar Resuelta
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 3. 52 CATEGORÍAS EN 6 GRUPOS COLAPSABLES */}
      {activeTab === 'categorias' && (
        <section className="space-y-4">
          <div className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <input
                value={catSearch}
                onChange={(e) => setCatSearch(e.target.value)}
                placeholder="Filtrar entre las 52 categorías..."
                className="flex-1 min-w-[200px] rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3.5 py-2 text-sm"
              />
              <select
                value={catSoundFilter}
                onChange={(e) => setCatSoundFilter(e.target.value as 'all' | SoundLevel)}
                className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs font-semibold"
              >
                <option value="all">Todos los sonidos</option>
                <option value="fuerte">Alarma Fuerte</option>
                <option value="normal">Aviso Normal</option>
                <option value="silencioso">Silencioso</option>
              </select>
            </div>
            <p className="text-xs font-semibold text-[var(--ve-text-muted)]">
              Total configuradas: {categories.length} categorías en 6 grupos
            </p>
          </div>

          {(Object.keys(INCIDENT_GROUP_META) as IncidentGroup[]).map((grp) => {
            const meta = INCIDENT_GROUP_META[grp];
            const items = categories.filter((c) => {
              if (c.group !== grp) return false;
              if (catSoundFilter !== 'all' && c.soundLevel !== catSoundFilter) return false;
              if (catSearch && !c.name.toLowerCase().includes(catSearch.toLowerCase())) return false;
              return true;
            });
            const isOpen = openGroups[grp] || Boolean(catSearch);
            return (
              <div key={grp} className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenGroups((p) => ({ ...p, [grp]: !p[grp] }))}
                  className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-[var(--ve-surface-alt)] transition-colors cursor-pointer"
                >
                  <div>
                    <h3 className={`text-sm font-extrabold ${meta.accentClass}`}>
                      {meta.label} ({items.length})
                    </h3>
                    <p className="text-xs text-[var(--ve-text-muted)]">{meta.description}</p>
                  </div>
                  {isOpen ? <ChevronDown className="w-4 h-4 shrink-0" /> : <ChevronRight className="w-4 h-4 shrink-0" />}
                </button>

                {isOpen && (
                  <div className="border-t border-[var(--ve-border)] divide-y divide-[var(--ve-border)]">
                    {items.map((cat) => (
                      <div key={cat.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="space-y-0.5 max-w-xl">
                          <p className="font-bold text-sm">{cat.name}</p>
                          <p className="text-[var(--ve-text-muted)]">
                            Sonido: <strong>{cat.soundLevel}</strong> · Acuse: {cat.requiresAck ? 'Sí' : 'No'} ·{' '}
                            Notifica Padre: {cat.notifyParent ? 'Sí' : 'No'} · Canales: {cat.channels.join(', ')}
                          </p>
                          <p className="text-[var(--ve-text-muted)] italic">
                            Vista previa:{' '}
                            {renderAlertTemplate(cat.template, {
                              nombre: 'Mateo González',
                              fecha: formatDateFriendlyVE(todayStr),
                              hora: '09:15',
                              descripcion: 'Observación de ejemplo',
                              reportado_por: profile.displayName,
                              aula: 'Aula 101',
                            })}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => updateIncidentCategory(school.id, cat.id, { active: !cat.active })}
                            className={`rounded-lg px-3 py-1.5 font-semibold cursor-pointer ${
                              cat.active ? 'bg-emerald-600 text-white' : 'bg-slate-200 dark:bg-slate-800'
                            }`}
                          >
                            {cat.active ? 'Activa' : 'Pausada'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingCat(cat)}
                            className="rounded-lg border border-[var(--ve-border)] px-3 py-1.5 font-semibold cursor-pointer"
                          >
                            Editar
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {/* Crear Categoría Personalizada en Grupo F u otro */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newCatForm.name.trim()) return;
              await createIncidentCategory(school.id, {
                group: newCatForm.group,
                code: `cust_${Date.now().toString(36)}`,
                name: newCatForm.name.trim(),
                order: categories.length + 1,
                notifyParent: newCatForm.notifyParent,
                channels: ['push', 'email'],
                soundLevel: newCatForm.soundLevel,
                requiresAck: newCatForm.requiresAck,
                escalationMinutes: school.whatsappEscalationMinutes,
                internalRoles: ['directivo'],
                template: newCatForm.template,
                showInDossier: true,
                includeInReports: true,
                active: true,
              });
              setNewCatForm({ ...newCatForm, name: '' });
            }}
            className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-3"
          >
            <h3 className="text-sm font-extrabold">+ Nueva Categoría Personalizada</h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <select
                value={newCatForm.group}
                onChange={(e) => setNewCatForm({ ...newCatForm, group: e.target.value as IncidentGroup })}
                className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs font-semibold"
              >
                {(Object.keys(INCIDENT_GROUP_META) as IncidentGroup[]).map((g) => (
                  <option key={g} value={g}>
                    {INCIDENT_GROUP_META[g].label}
                  </option>
                ))}
              </select>
              <input
                required
                value={newCatForm.name}
                onChange={(e) => setNewCatForm({ ...newCatForm, name: e.target.value })}
                placeholder="Nombre de la categoría"
                className="sm:col-span-2 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-sm"
              />
              <select
                value={newCatForm.soundLevel}
                onChange={(e) => setNewCatForm({ ...newCatForm, soundLevel: e.target.value as SoundLevel })}
                className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs font-semibold"
              >
                <option value="fuerte">Sonido Fuerte</option>
                <option value="normal">Sonido Normal</option>
                <option value="silencioso">Silencioso</option>
              </select>
            </div>
            <button
              type="submit"
              className="rounded-xl bg-[var(--ve-primary)] px-4 py-2 text-xs font-bold text-white cursor-pointer"
            >
              Agregar Categoría
            </button>
          </form>
        </section>
      )}

      {/* 4. APROBACIONES DE VÍNCULOS, PERMISOS Y PERSONAL */}
      {activeTab === 'aprobaciones' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-3">
              <h3 className="text-base font-extrabold">Solicitudes de Vínculo Padre-Hijo ({pendingLinks.length})</h3>
              {pendingLinks.length === 0 ? (
                <p className="text-xs text-[var(--ve-text-muted)]">No hay solicitudes de representantes pendientes.</p>
              ) : (
                pendingLinks.map((lnk) => {
                  const guessed = students.find(
                    (s) =>
                      s.linkCode.toUpperCase() === (lnk.requestedLinkCode || '').toUpperCase() ||
                      s.cedulaEscolar.toUpperCase() === (lnk.requestedLinkCode || '').toUpperCase()
                  );
                  const chosenId = approvalStudentPick[lnk.id] || guessed?.id || students[0]?.id || '';
                  const targetStudent = students.find((s) => s.id === chosenId);
                  return (
                    <div key={lnk.id} className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-4 space-y-2.5 text-xs">
                      <div className="flex flex-wrap justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold">{lnk.parentName} ({lnk.relationship})</p>
                          <p className="text-[var(--ve-text-muted)]">
                            {lnk.parentEmail} · Tel: {lnk.parentPhone || 'N/D'}
                          </p>
                          <p className="mt-1">
                            Solicita alumno: <strong>{lnk.studentName}</strong> · Código ingresado:{' '}
                            <strong className="font-mono-tabular">{lnk.requestedLinkCode || 'N/D'}</strong>
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={chosenId}
                          onChange={(e) => setApprovalStudentPick((p) => ({ ...p, [lnk.id]: e.target.value }))}
                          className="flex-1 rounded-lg border border-[var(--ve-border)] bg-[var(--ve-surface)] px-2.5 py-1.5 text-xs"
                        >
                          {students.map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.firstName} {st.lastName} ({st.linkCode} · {st.cedulaEscolar})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={!targetStudent}
                          onClick={() =>
                            targetStudent &&
                            approveParentLinkRequest({
                              link: lnk,
                              student: targetStudent,
                              approverUid: profile.uid,
                              canPickup: true,
                              isPrimary: true,
                            })
                          }
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white cursor-pointer"
                        >
                          Aprobar Vínculo
                        </button>
                        <button
                          type="button"
                          onClick={() => rejectParentLinkRequest(lnk.id, profile.uid)}
                          className="rounded-lg border border-red-300 px-3 py-1.5 font-semibold text-red-600 cursor-pointer"
                        >
                          Rechazar
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-3">
              <h3 className="text-base font-extrabold">Justificaciones y Tolerancias ({pendingJusts.length})</h3>
              {pendingJusts.length === 0 ? (
                <p className="text-xs text-[var(--ve-text-muted)]">Sin solicitudes de tolerancia pendientes.</p>
              ) : (
                pendingJusts.map((j) => (
                  <div key={j.id} className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-3.5 text-xs space-y-2">
                    <div className="flex justify-between font-bold">
                      <span>{j.studentName} · {j.type.replaceAll('_', ' ')}</span>
                      <span className="font-mono-tabular">
                        {formatDateFriendlyVE(j.dateFrom)} → {formatDateFriendlyVE(j.dateTo)}
                      </span>
                    </div>
                    <p>{j.reason} (Solicita: {j.parentName})</p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => reviewJustification(school.id, j.id, 'aprobada', profile.uid, 'Aprobado por Dirección')}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white cursor-pointer"
                      >
                        Aprobar
                      </button>
                      <button
                        type="button"
                        onClick={() => reviewJustification(school.id, j.id, 'rechazada', profile.uid, 'Revisar en secretaría')}
                        className="rounded-lg border border-red-300 px-3 py-1.5 font-semibold text-red-600 cursor-pointer"
                      >
                        Rechazar
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Gestión de Personal del Plantel (Invitación por Gmail + UID opcional) */}
          <div className="lg:col-span-5 rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold">Personal del Plantel ({members.length})</h3>
                <p className="text-xs text-[var(--ve-text-muted)]">
                  Autoriza docentes, portería o enfermería solo con su correo Gmail; al iniciar sesión se vinculan automáticamente.
                </p>
              </div>
            </div>

            <div className="flex gap-1.5 p-1 rounded-xl bg-[var(--ve-surface-alt)] text-xs font-semibold">
              <button
                type="button"
                onClick={() => setStaffAssignMode('email')}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 cursor-pointer ${
                  staffAssignMode === 'email' ? 'bg-[var(--ve-surface)] shadow-xs text-[var(--ve-primary)]' : 'text-[var(--ve-text-muted)]'
                }`}
              >
                <Mail className="w-3.5 h-3.5" />
                Invitar por Gmail
              </button>
              <button
                type="button"
                onClick={() => setStaffAssignMode('uid')}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 cursor-pointer ${
                  staffAssignMode === 'uid' ? 'bg-[var(--ve-surface)] shadow-xs text-[var(--ve-primary)]' : 'text-[var(--ve-text-muted)]'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                Directo por UID
              </button>
            </div>

            {staffFeedback && (
              <p className="text-xs font-semibold text-emerald-600">{staffFeedback}</p>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setStaffFeedback('');
                if (staffAssignMode === 'email') {
                  await inviteStaffByEmail({
                    school,
                    staffEmail: staffForm.email,
                    displayName: staffForm.displayName,
                    role: staffForm.role,
                    specialty: staffForm.specialty,
                    invitedByUid: profile.uid,
                  });
                  setStaffFeedback(
                    `Invitación enviada para ${staffForm.email.toLowerCase()}. Al entrar con Google se activará como ${staffForm.role}.`
                  );
                } else {
                  await addSchoolStaffMember({
                    schoolId: school.id,
                    uid: staffForm.uid,
                    email: staffForm.email,
                    displayName: staffForm.displayName,
                    role: staffForm.role,
                    specialty: staffForm.specialty,
                    whatsappPhone: staffForm.whatsappPhone,
                  });
                  setStaffFeedback('Miembro del personal agregado directamente por UID.');
                }
                setStaffForm({ uid: '', email: '', displayName: '', role: 'profesor', specialty: '', whatsappPhone: '' });
              }}
              className="space-y-2.5"
            >
              {staffAssignMode === 'uid' && (
                <input
                  required
                  value={staffForm.uid}
                  onChange={(e) => setStaffForm({ ...staffForm, uid: e.target.value })}
                  placeholder="UID del usuario (visible en su barra superior)"
                  className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs font-mono-tabular"
                />
              )}
              <input
                required
                type="email"
                value={staffForm.email}
                onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                placeholder="Correo Google del docente / portero"
                className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-sm"
              />
              <input
                required
                value={staffForm.displayName}
                onChange={(e) => setStaffForm({ ...staffForm, displayName: e.target.value })}
                placeholder="Nombre completo"
                className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={staffForm.role}
                  onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value as SchoolMember['role'] })}
                  className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-sm"
                >
                  <option value="profesor">Profesor</option>
                  <option value="portero">Portero / Vigilancia</option>
                  <option value="enfermeria">Enfermería</option>
                  <option value="orientador">Orientador / Psicólogo</option>
                  <option value="secretaria">Secretaría</option>
                  <option value="directivo">Directivo</option>
                </select>
                <input
                  value={staffForm.specialty}
                  onChange={(e) => setStaffForm({ ...staffForm, specialty: e.target.value })}
                  placeholder="Materia / Cargo (opcional)"
                  className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--ve-primary)] py-2.5 text-xs font-bold text-white cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                {staffAssignMode === 'email' ? 'Pre-Autorizar por Correo Gmail' : 'Autorizar por UID'}
              </button>
            </form>

            {staffInvites.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[var(--ve-border)]">
                <p className="text-xs font-bold text-[var(--ve-text-muted)]">Invitaciones por Gmail ({staffInvites.length})</p>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {staffInvites.map((inv) => (
                    <div
                      key={inv.id}
                      className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-bold truncate">{inv.displayName}</p>
                        <p className="text-[var(--ve-text-muted)] truncate">
                          {inv.staffEmail} · <span className="uppercase">{inv.role}</span> ·{' '}
                          <strong className={inv.status === 'aceptada' ? 'text-emerald-600' : 'text-amber-600'}>
                            {inv.status}
                          </strong>
                        </p>
                      </div>
                      {inv.status === 'pendiente' && (
                        <button
                          type="button"
                          onClick={() => revokeStaffInvite(inv.id)}
                          className="text-red-600 hover:underline shrink-0 cursor-pointer font-semibold"
                        >
                          Revocar
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2 pt-2 border-t border-[var(--ve-border)] max-h-52 overflow-y-auto">
              <p className="text-xs font-bold text-[var(--ve-text-muted)]">Personal Activo</p>
              {members.map((m) => (
                <div key={m.uid} className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-3 text-xs flex justify-between items-center">
                  <div className="min-w-0">
                    <p className="font-bold truncate">{m.displayName}</p>
                    <p className="text-[var(--ve-text-muted)] truncate">{m.email}</p>
                  </div>
                  <span className="font-bold uppercase text-[var(--ve-primary)] shrink-0">{m.role}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 5. CARGA MASIVA EXCEL + MAPEADOR */}
      {activeTab === 'excel' && (
        <section className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-6 space-y-5">
          <div>
            <h2 className="text-lg font-extrabold">Importación Tolerante de Matrícula (Excel / CSV)</h2>
            <p className="text-xs text-[var(--ve-text-muted)]">
              Detecta cabeceras automáticamente incluso si hay filas vacías arriba, normaliza cédulas venezolanas (V-XXXXXXXX) y permite ajustar columnas antes de guardar.
            </p>
          </div>

          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleExcelFile}
            className="block w-full text-sm file:mr-4 file:rounded-xl file:border-0 file:bg-[var(--ve-primary)] file:px-4 file:py-2 file:text-xs file:font-bold file:text-white cursor-pointer"
          />

          {excelMsg && (
            <div className="rounded-xl border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs font-bold text-emerald-700 dark:text-emerald-300">
              {excelMsg}
            </div>
          )}

          {excelMapping && excelHeaders.length > 0 && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-4">
                {(
                  [
                    ['cedula', 'Cédula Escolar'],
                    ['firstName', 'Nombres'],
                    ['lastName', 'Apellidos'],
                    ['grade', 'Grado'],
                    ['section', 'Sección'],
                    ['parentEmail', 'Correo Representante'],
                    ['financialStatus', 'Estado Pago'],
                  ] as const
                ).map(([key, label]) => (
                  <div key={key}>
                    <label className="block text-xs font-semibold mb-1">{label}</label>
                    <select
                      value={excelMapping[key]}
                      onChange={(e) => handleRecomputePreview({ ...excelMapping, [key]: e.target.value })}
                      className="w-full rounded-lg border border-[var(--ve-border)] bg-[var(--ve-surface)] px-2 py-1.5 text-xs"
                    >
                      <option value="">-- Omitir --</option>
                      {excelHeaders.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              <div className="overflow-x-auto rounded-xl border border-[var(--ve-border)]">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[var(--ve-surface-alt)] font-bold">
                    <tr>
                      <th className="p-2.5">Cédula</th>
                      <th className="p-2.5">Estudiante</th>
                      <th className="p-2.5">Grado / Sec</th>
                      <th className="p-2.5">Correo Padre</th>
                      <th className="p-2.5">Pago</th>
                      <th className="p-2.5">Advertencias</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--ve-border)]">
                    {excelPreview.slice(0, 12).map((r) => (
                      <tr key={r.rowIndex}>
                        <td className="p-2.5 font-mono-tabular">{r.cedulaEscolar}</td>
                        <td className="p-2.5 font-semibold">{r.firstName} {r.lastName}</td>
                        <td className="p-2.5">{r.gradeLabel} {r.sectionLabel}</td>
                        <td className="p-2.5">{r.parentEmail || '—'}</td>
                        <td className="p-2.5 uppercase">{r.financialStatus}</td>
                        <td className="p-2.5 text-amber-600">{r.warnings.join(', ') || 'OK'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <button
                type="button"
                disabled={excelImporting || excelPreview.length === 0}
                onClick={handleConfirmExcelImport}
                className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white cursor-pointer disabled:opacity-50"
              >
                {excelImporting ? 'Importando...' : `Confirmar e Importar (${excelPreview.length} filas)`}
              </button>
            </div>
          )}
        </section>
      )}

      {/* 6. ACADÉMICO, PAGOS Y AVISOS GENERALES */}
      {activeTab === 'academico' && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {acadFeedback && (
            <div className="lg:col-span-2 rounded-xl border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs font-bold text-emerald-700 dark:text-emerald-300">
              {acadFeedback}
            </div>
          )}

          {/* Salones + Materias */}
          <div className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-4">
            <h3 className="text-base font-extrabold">Salones y Materias</h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await createOrUpdateSalon(school.id, {
                  period: '2026-2027',
                  grade: salonForm.grade,
                  section: salonForm.section,
                  shift: 'manana',
                  classroomName: salonForm.classroomName,
                  guideTeacherName: salonForm.guideTeacherName,
                  active: true,
                });
                setAcadFeedback(`Salón ${salonForm.grade} ${salonForm.section} creado.`);
              }}
              className="grid grid-cols-2 gap-2"
            >
              <input
                value={salonForm.grade}
                onChange={(e) => setSalonForm({ ...salonForm, grade: e.target.value })}
                placeholder="Grado (Ej: 4to Grado)"
                className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs"
              />
              <input
                value={salonForm.section}
                onChange={(e) => setSalonForm({ ...salonForm, section: e.target.value })}
                placeholder="Sección (A, B)"
                className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs"
              />
              <input
                value={salonForm.classroomName}
                onChange={(e) => setSalonForm({ ...salonForm, classroomName: e.target.value })}
                placeholder="Aula física"
                className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs"
              />
              <button type="submit" className="rounded-xl bg-[var(--ve-primary)] text-xs font-bold text-white cursor-pointer">
                + Crear Salón
              </button>
            </form>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!subjectForm.name.trim()) return;
                await createOrUpdateSubject(school.id, {
                  name: subjectForm.name.trim(),
                  shortCode: (subjectForm.shortCode || subjectForm.name.slice(0, 3)).toUpperCase(),
                  colorHex: subjectForm.colorHex,
                  teacherName: subjectForm.teacherName,
                  active: true,
                });
                setSubjectForm({ name: '', shortCode: '', colorHex: '#1A3A6B', teacherName: '' });
                setAcadFeedback('Materia agregada.');
              }}
              className="grid grid-cols-3 gap-2 pt-3 border-t border-[var(--ve-border)]"
            >
              <input
                value={subjectForm.name}
                onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })}
                placeholder="Nueva materia"
                className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs"
              />
              <input
                type="color"
                value={subjectForm.colorHex}
                onChange={(e) => setSubjectForm({ ...subjectForm, colorHex: e.target.value })}
                className="h-9 w-full rounded-xl border border-[var(--ve-border)] cursor-pointer"
              />
              <button type="submit" className="rounded-xl bg-[var(--ve-surface-alt)] border border-[var(--ve-border)] text-xs font-bold cursor-pointer">
                + Materia
              </button>
            </form>

            {/* Bloques de horario HH:MM */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const pickedSalon = salons.find((s) => s.id === (scheduleForm.salonId || salons[0]?.id));
                await createScheduleBlock(school.id, {
                  salonId: scheduleForm.salonId || salons[0]?.id || 'sal_1a',
                  subjectName: scheduleForm.subjectName.trim(),
                  subjectColor: scheduleForm.subjectColor,
                  teacherName: scheduleForm.teacherName.trim() || pickedSalon?.guideTeacherName || 'Prof. Titular',
                  classroomName: scheduleForm.classroomName.trim() || pickedSalon?.classroomName || 'Aula 101',
                  dayOfWeek: scheduleForm.dayOfWeek,
                  startHHMM: scheduleForm.startHHMM,
                  endHHMM: scheduleForm.endHHMM,
                  active: true,
                });
                setAcadFeedback('Bloque de horario publicado y visible para representantes.');
              }}
              className="grid grid-cols-2 gap-2 pt-3 border-t border-[var(--ve-border)]"
            >
              <select
                value={scheduleForm.salonId}
                onChange={(e) => {
                  const chosen = salons.find((s) => s.id === e.target.value);
                  setScheduleForm({
                    ...scheduleForm,
                    salonId: e.target.value,
                    classroomName: chosen?.classroomName || scheduleForm.classroomName,
                    teacherName: chosen?.guideTeacherName || scheduleForm.teacherName,
                  });
                }}
                className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-2.5 py-2 text-xs"
              >
                {salons.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.grade} {s.section}
                  </option>
                ))}
              </select>
              <select
                value={scheduleForm.dayOfWeek}
                onChange={(e) => setScheduleForm({ ...scheduleForm, dayOfWeek: Number(e.target.value) })}
                className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-2.5 py-2 text-xs"
              >
                {Object.entries(WEEKDAYS_VE).map(([num, label]) => (
                  <option key={num} value={num}>
                    {label}
                  </option>
                ))}
              </select>
              <input
                required
                value={scheduleForm.subjectName}
                onChange={(e) => setScheduleForm({ ...scheduleForm, subjectName: e.target.value })}
                placeholder="Materia"
                className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs"
              />
              <div className="flex gap-1">
                <input
                  type="time"
                  value={scheduleForm.startHHMM}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, startHHMM: e.target.value })}
                  className="flex-1 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-2 py-2 text-xs font-mono-tabular"
                />
                <input
                  type="time"
                  value={scheduleForm.endHHMM}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, endHHMM: e.target.value })}
                  className="flex-1 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-2 py-2 text-xs font-mono-tabular"
                />
              </div>
              <input
                required
                value={scheduleForm.teacherName}
                onChange={(e) => setScheduleForm({ ...scheduleForm, teacherName: e.target.value })}
                placeholder="Profesor(a) asignado(a)"
                className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs"
              />
              <input
                required
                value={scheduleForm.classroomName}
                onChange={(e) => setScheduleForm({ ...scheduleForm, classroomName: e.target.value })}
                placeholder="Salón / Aula (Ej: Aula 101)"
                className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs"
              />
              <button type="submit" className="col-span-2 rounded-xl bg-[var(--ve-primary)] py-2 text-xs font-bold text-white cursor-pointer">
                Publicar Bloque de Horario ({schedules.length} activos)
              </button>
            </form>

            {schedules.length > 0 && (
              <div className="space-y-1.5 max-h-48 overflow-y-auto pt-2 border-t border-[var(--ve-border)]">
                {[...schedules]
                  .sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startHHMM.localeCompare(b.startHHMM))
                  .map((sch) => {
                    const sal = salons.find((s) => s.id === sch.salonId);
                    return (
                      <div
                        key={sch.id}
                        className="rounded-lg border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-bold truncate">
                            {WEEKDAYS_VE[sch.dayOfWeek] || 'Día'} {sch.startHHMM}–{sch.endHHMM} · {sch.subjectName}
                          </p>
                          <p className="text-[var(--ve-text-muted)] truncate">
                            {sal ? `${sal.grade} ${sal.section}` : ''} · {sch.teacherName} · {sch.classroomName}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteScheduleBlock(school.id, sch.id)}
                          title="Eliminar bloque"
                          className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>

          {/* Comunicados / Emergencia General + Pagos */}
          <div className="space-y-5">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await createAnnouncementEvent(school.id, {
                  title: announceForm.title.trim(),
                  body: announceForm.body.trim(),
                  kind: announceForm.kind,
                  scope: announceForm.scope,
                  ...(announceForm.scope === 'salon' ? { salonId: announceForm.salonId } : {}),
                  eventDate: todayStr,
                  eventTimeHHMM: '08:00',
                  requiresAck: announceForm.requiresAck,
                  createdByUid: profile.uid,
                  createdByName: profile.displayName,
                });
                setAnnounceForm({ ...announceForm, title: '', body: '' });
                setAcadFeedback('Comunicado enviado a todos los representantes.');
              }}
              className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-3"
            >
              <h3 className="text-base font-extrabold">Publicar Aviso, Boletín o Emergencia General ({announcements.length})</h3>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={announceForm.kind}
                  onChange={(e) => setAnnounceForm({ ...announceForm, kind: e.target.value as AnnouncementEvent['kind'] })}
                  className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs"
                >
                  <option value="aviso">Aviso General</option>
                  <option value="evento">Evento / Acto</option>
                  <option value="boletin">Boletín Académico</option>
                  <option value="emergencia_general">Emergencia General del Plantel</option>
                </select>
                <select
                  value={announceForm.scope}
                  onChange={(e) => setAnnounceForm({ ...announceForm, scope: e.target.value as AnnouncementEvent['scope'] })}
                  className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs"
                >
                  <option value="todo_colegio">Todo el Colegio</option>
                  <option value="salon">Salón Específico</option>
                </select>
              </div>
              <input
                required
                value={announceForm.title}
                onChange={(e) => setAnnounceForm({ ...announceForm, title: e.target.value })}
                placeholder="Título del comunicado"
                className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-sm"
              />
              <textarea
                required
                rows={2}
                value={announceForm.body}
                onChange={(e) => setAnnounceForm({ ...announceForm, body: e.target.value })}
                placeholder="Detalle para las familias..."
                className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-sm"
              />
              <button type="submit" className="rounded-xl bg-[var(--ve-primary)] px-4 py-2 text-xs font-bold text-white cursor-pointer">
                Publicar Comunicado
              </button>
            </form>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const st = students.find((s) => s.id === paymentForm.studentId) || students[0];
                if (!st) return;
                await createOrUpdatePayment(school.id, {
                  studentId: st.id,
                  studentName: `${st.firstName} ${st.lastName}`,
                  concept: paymentForm.concept,
                  monthYYYYMM: todayStr.slice(0, 7),
                  amountUsd: Number(paymentForm.amountUsd),
                  amountBs: Number(paymentForm.amountUsd) * Number(paymentForm.bcvRate),
                  bcvRate: Number(paymentForm.bcvRate),
                  dueDate: todayStr,
                  status: paymentForm.status,
                  method: paymentForm.method,
                  reference: paymentForm.reference,
                  authorizedParentUids: st.authorizedParentUids,
                });
                setAcadFeedback(`Pago registrado para ${st.firstName} ${st.lastName}.`);
              }}
              className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-3"
            >
              <h3 className="text-base font-extrabold">Registro de Cuotas USD / Bs BCV ({payments.length})</h3>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={paymentForm.studentId}
                  onChange={(e) => setPaymentForm({ ...paymentForm, studentId: e.target.value })}
                  className="col-span-2 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs"
                >
                  {students.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.firstName} {st.lastName}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  value={paymentForm.amountUsd}
                  onChange={(e) => setPaymentForm({ ...paymentForm, amountUsd: Number(e.target.value) })}
                  placeholder="USD"
                  className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs font-mono-tabular"
                />
                <select
                  value={paymentForm.status}
                  onChange={(e) => setPaymentForm({ ...paymentForm, status: e.target.value as PaymentRecord['status'] })}
                  className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs"
                >
                  <option value="pagado">Pagado</option>
                  <option value="pendiente">Pendiente</option>
                  <option value="vencido">Vencido</option>
                </select>
              </div>
              <button type="submit" className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white cursor-pointer">
                Registrar Cuota / Pago
              </button>
            </form>
          </div>

          {/* Calificaciones y Boletines Escolares */}
          <div className="lg:col-span-2 rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold">Calificaciones y Boletín Escolar ({grades.length})</h3>
                <p className="text-xs text-[var(--ve-text-muted)]">
                  Registra notas numéricas (01–20) o literales (A–E) por lapso; se sincronizan al instante en el boletín privado del representante.
                </p>
              </div>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const st = students.find((s) => s.id === gradeForm.studentId) || students[0];
                if (!st) return;
                await saveGradeRecord(school.id, {
                  student: st,
                  subjectName: gradeForm.subjectName,
                  lapso: gradeForm.lapso,
                  evalTitle: gradeForm.evalTitle,
                  scaleType: gradeForm.scaleType,
                  ...(gradeForm.scaleType === 'numerica_20'
                    ? { numericScore: Number(gradeForm.numericScore) }
                    : { literalScore: gradeForm.literalScore }),
                  observation: gradeForm.observation,
                  recordedByUid: profile.uid,
                  recordedByName: profile.displayName,
                });
                setGradeForm({ ...gradeForm, observation: '' });
                setAcadFeedback(`Calificación guardada para ${st.firstName} ${st.lastName}.`);
              }}
              className="grid grid-cols-1 sm:grid-cols-6 gap-2.5"
            >
              <select
                value={gradeForm.studentId}
                onChange={(e) => setGradeForm({ ...gradeForm, studentId: e.target.value })}
                className="sm:col-span-2 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs"
              >
                {students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.firstName} {st.lastName} ({st.gradeLabel} {st.sectionLabel})
                  </option>
                ))}
              </select>
              <input
                required
                value={gradeForm.subjectName}
                onChange={(e) => setGradeForm({ ...gradeForm, subjectName: e.target.value })}
                placeholder="Materia"
                className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs"
              />
              <select
                value={gradeForm.lapso}
                onChange={(e) => setGradeForm({ ...gradeForm, lapso: e.target.value as GradeRecord['lapso'] })}
                className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs"
              >
                <option value="1er Lapso">1er Lapso</option>
                <option value="2do Lapso">2do Lapso</option>
                <option value="3er Lapso">3er Lapso</option>
                <option value="Final">Definitiva</option>
              </select>
              <select
                value={gradeForm.scaleType}
                onChange={(e) => setGradeForm({ ...gradeForm, scaleType: e.target.value as GradeRecord['scaleType'] })}
                className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs"
              >
                <option value="numerica_20">Escala 01–20</option>
                <option value="literal_ae">Literal A–E</option>
              </select>
              {gradeForm.scaleType === 'numerica_20' ? (
                <input
                  type="number"
                  min={1}
                  max={20}
                  step="0.5"
                  value={gradeForm.numericScore}
                  onChange={(e) => setGradeForm({ ...gradeForm, numericScore: Number(e.target.value) })}
                  className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs font-mono-tabular font-bold"
                />
              ) : (
                <select
                  value={gradeForm.literalScore}
                  onChange={(e) =>
                    setGradeForm({ ...gradeForm, literalScore: e.target.value as NonNullable<GradeRecord['literalScore']> })
                  }
                  className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs font-bold"
                >
                  <option value="A">A (Excelente)</option>
                  <option value="B">B (Sobresaliente)</option>
                  <option value="C">C (En proceso)</option>
                  <option value="D">D (Iniciado)</option>
                  <option value="E">E (Requiere apoyo)</option>
                </select>
              )}
              <input
                required
                value={gradeForm.evalTitle}
                onChange={(e) => setGradeForm({ ...gradeForm, evalTitle: e.target.value })}
                placeholder="Título evaluación (Ej: Prueba Escrita)"
                className="sm:col-span-2 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs"
              />
              <input
                value={gradeForm.observation}
                onChange={(e) => setGradeForm({ ...gradeForm, observation: e.target.value })}
                placeholder="Observación pedagógica (opcional)"
                className="sm:col-span-3 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs"
              />
              <button type="submit" className="rounded-xl bg-[var(--ve-primary)] px-4 py-2 text-xs font-bold text-white cursor-pointer">
                Guardar Nota
              </button>
            </form>

            {grades.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-60 overflow-y-auto pt-2 border-t border-[var(--ve-border)]">
                {grades.slice(0, 12).map((g) => (
                  <div
                    key={g.id}
                    className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-3 text-xs flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-bold truncate">{g.studentName}</p>
                      <p className="text-[var(--ve-text-muted)] truncate">
                        {g.subjectName} · {g.evalTitle}
                      </p>
                      <p className="text-[11px] text-[var(--ve-text-muted)]">
                        {g.lapso.replace('_', ' ').toUpperCase()} ·{' '}
                        <strong className="text-[var(--ve-primary)] font-mono-tabular">
                          {g.scaleType === 'numerica_20' ? `${g.numericScore}/20` : `Literal ${g.literalScore}`}
                        </strong>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteGradeRecord(school.id, g.id)}
                      title="Eliminar nota"
                      className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 7. RESPALDOS, DIAGNÓSTICO, REGLAS Y LIMPIEZA MAESTRA */}
      {activeTab === 'respaldos' && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-4">
            <h3 className="text-base font-extrabold flex items-center gap-2">
              <Settings className="w-4 h-4 text-[var(--ve-primary)]" />
              Reglas de Escalamiento y Portería
            </h3>
            {configSavedMsg && <p className="text-xs font-bold text-emerald-600">{configSavedMsg}</p>}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Tolerancia global (min)</label>
                <input
                  type="number"
                  value={schoolCfg.globalToleranceMinutes}
                  onChange={(e) => setSchoolCfg({ ...schoolCfg, globalToleranceMinutes: Number(e.target.value) })}
                  className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Escalamiento WhatsApp (min)</label>
                <input
                  type="number"
                  value={schoolCfg.whatsappEscalationMinutes}
                  onChange={(e) => setSchoolCfg({ ...schoolCfg, whatsappEscalationMinutes: Number(e.target.value) })}
                  className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">QR desconocido en portería</label>
                <select
                  value={schoolCfg.porteroQrUnknownRule}
                  onChange={(e) =>
                    setSchoolCfg({
                      ...schoolCfg,
                      porteroQrUnknownRule: e.target.value as NonNullable<School['porteroQrUnknownRule']>,
                    })
                  }
                  className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2"
                >
                  <option value="permitir_con_incidencia">Permitir con incidencia</option>
                  <option value="permitir_manual">Permitir búsqueda manual</option>
                  <option value="bloquear">Bloquear</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Auto-limpieza portería</label>
                <select
                  value={schoolCfg.porteroAutoResetSec}
                  onChange={(e) => setSchoolCfg({ ...schoolCfg, porteroAutoResetSec: Number(e.target.value) as 3 | 5 | 10 })}
                  className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 font-mono-tabular"
                >
                  <option value={3}>3 segundos</option>
                  <option value={5}>5 segundos</option>
                  <option value={10}>10 segundos</option>
                </select>
              </div>
            </div>
            <button
              type="button"
              onClick={async () => {
                await updateSchoolConfig(school.id, schoolCfg);
                setConfigSavedMsg('Configuración institucional guardada.');
              }}
              className="rounded-xl bg-[var(--ve-primary)] px-4 py-2 text-xs font-bold text-white cursor-pointer"
            >
              Guardar Parámetros
            </button>
          </div>

          <div className="space-y-5">
            <div className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-3">
              <h3 className="text-base font-extrabold flex items-center gap-2">
                <Activity className="w-4 h-4 text-emerald-600" />
                Respaldos y Auto-Diagnóstico del Sistema
              </h3>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleDownloadSnapshot}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ve-primary)] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Descargar Respaldo JSON
                </button>
                <button
                  type="button"
                  onClick={handleRunDiagnostics}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface-alt)] px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  Ejecutar Auto-Diagnóstico
                </button>
                {onOpenSupport && (
                  <button
                    type="button"
                    onClick={onOpenSupport}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-4 py-2 text-xs font-semibold hover:bg-[var(--ve-surface-alt)] cursor-pointer"
                  >
                    <Headphones className="w-4 h-4 text-[var(--ve-primary)]" />
                    Soporte Técnico (Solo Dirección)
                  </button>
                )}
              </div>
              {diagResult && (
                <p className="rounded-xl bg-[var(--ve-bg)] border border-[var(--ve-border)] p-3 text-xs font-mono-tabular">
                  {diagResult}
                </p>
              )}
              {operations.length > 0 && (
                <div className="text-xs text-[var(--ve-text-muted)] space-y-1 pt-2">
                  <p className="font-bold text-[var(--ve-text)]">Últimas auditorías:</p>
                  {operations.slice(0, 4).map((op) => (
                    <p key={op.id}>• {op.title}: {op.summary}</p>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-red-300 dark:border-red-900 bg-red-50/50 dark:bg-red-950/20 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-extrabold text-red-700 dark:text-red-400 flex items-center gap-2">
                  <Trash2 className="w-4 h-4" />
                  Datos Demo y Limpieza Maestra
                </h3>
                <button
                  type="button"
                  disabled={seedingDemo}
                  onClick={handleSeedDemoOnSchool}
                  className="rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700 cursor-pointer disabled:opacity-50"
                >
                  {seedingDemo ? 'Cargando...' : 'Cargar 10 Alumnos Demo'}
                </button>
              </div>
              <p className="text-xs text-[var(--ve-text-muted)]">
                Carga los 10 alumnos de prueba cuando desees ensayar o genera un respaldo descargable antes de borrar los registros demo escribiendo <strong>CONFIRMAR</strong>.
              </p>
              <div className="flex gap-2">
                <input
                  value={cleanupText}
                  onChange={(e) => setCleanupText(e.target.value)}
                  placeholder="Escribe CONFIRMAR"
                  className="flex-1 rounded-xl border border-red-300 dark:border-red-800 bg-[var(--ve-surface)] px-3 py-2 text-xs font-mono-tabular"
                />
                <button
                  type="button"
                  onClick={handleMasterCleanup}
                  className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  Ejecutar Limpieza
                </button>
              </div>
              {cleanupMsg && <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400">{cleanupMsg}</p>}
            </div>
          </div>
        </section>
      )}

      {/* MODAL HOJA DE PERSONAJE DEL ALUMNO + CARNET QR + TRASLADO + ARCHIVO HISTÓRICO */}
      {dossierStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-6 space-y-5 my-8">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-xl font-extrabold">
                  {dossierStudent.firstName} {dossierStudent.lastName}
                </h3>
                <p className="text-xs text-[var(--ve-text-muted)] font-mono-tabular">
                  {dossierStudent.gradeLabel} {dossierStudent.sectionLabel} · {dossierStudent.cedulaEscolar} · Vínculo {dossierStudent.linkCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDossierStudent(null)}
                className="p-2 rounded-lg hover:bg-[var(--ve-surface-alt)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-4">
              <div className="flex justify-center">
                <QrCanvas
                  value={computeQrToken(
                    school.id,
                    dossierStudent.id,
                    dossierStudent.qrVersion,
                    dossierStudent.qrSecretSeed
                  )}
                  size={170}
                />
              </div>
              <div className="space-y-2.5 text-xs">
                <p className="font-bold">Carnet QR Seguro (Versión v{dossierStudent.qrVersion})</p>
                <p className="text-[var(--ve-text-muted)]">
                  Si el estudiante extravía su carnet físico, regenera el QR aquí para invalidar inmediatamente el carnet anterior.
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    const nextV = dossierStudent.qrVersion + 1;
                    await updateStudentRecord(school.id, dossierStudent.id, { qrVersion: nextV });
                    setDossierStudent({ ...dossierStudent, qrVersion: nextV });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 font-bold text-white cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Regenerar QR (Invalidar Anterior)
                </button>
              </div>
            </div>

            {/* Traslado de Salón preservando historial */}
            <div className="rounded-xl border border-[var(--ve-border)] p-4 space-y-2.5 text-xs">
              <p className="font-bold">Cambio de Sección / Promoción de Grado</p>
              <div className="flex gap-2">
                <select
                  value={transferSalonId}
                  onChange={(e) => setTransferSalonId(e.target.value)}
                  className="flex-1 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2"
                >
                  {salons.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.grade} {s.section}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={async () => {
                    const target = salons.find((s) => s.id === transferSalonId);
                    if (!target) return;
                    const entry = `${todayStr}: ${dossierStudent.gradeLabel} ${dossierStudent.sectionLabel} → ${target.grade} ${target.section}`;
                    const nextHist = [...(dossierStudent.sectionHistory || []), entry];
                    await updateStudentRecord(school.id, dossierStudent.id, {
                      salonId: target.id,
                      gradeLabel: target.grade,
                      sectionLabel: target.section,
                      sectionHistory: nextHist,
                    });
                    setDossierStudent(null);
                  }}
                  className="rounded-xl bg-[var(--ve-primary)] px-4 py-2 font-bold text-white cursor-pointer"
                >
                  Mover Sección
                </button>
              </div>
            </div>

            {/* Archivar a Alumnos Históricos */}
            {dossierStudent.academicStatus !== 'historico' && (
              <div className="rounded-xl border border-amber-300 dark:border-amber-900 p-4 space-y-2.5 text-xs">
                <p className="font-bold flex items-center gap-1.5">
                  <Archive className="w-4 h-4 text-amber-600" />
                  Archivar a Alumnos Históricos (Conserva 100% de historial)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    value={archiveReason}
                    onChange={(e) => setArchiveReason(e.target.value)}
                    placeholder="Motivo de egreso"
                    className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2"
                  />
                  <input
                    value={archiveDest}
                    onChange={(e) => setArchiveDest(e.target.value)}
                    placeholder="Plantel destino (opcional)"
                    className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2"
                  />
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await updateStudentRecord(school.id, dossierStudent.id, {
                      academicStatus: 'historico',
                      exitDate: todayStr,
                      exitReason: archiveReason,
                      exitDestination: archiveDest,
                    });
                    setDossierStudent(null);
                  }}
                  className="rounded-xl bg-slate-800 dark:bg-slate-700 px-4 py-2 font-bold text-white cursor-pointer"
                >
                  Pasar a Histórico
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL NUEVO ALUMNO */}
      {showNewStudentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <form
            onSubmit={handleCreateStudent}
            className="w-full max-w-md rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold">Registrar Estudiante</h3>
              <button type="button" onClick={() => setShowNewStudentModal(false)} className="p-2 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              required
              value={newSt.cedulaEscolar}
              onChange={(e) => setNewSt({ ...newSt, cedulaEscolar: e.target.value })}
              placeholder="Cédula Escolar (Ej: V-32456789)"
              className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3.5 py-2 text-sm font-mono-tabular"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                value={newSt.firstName}
                onChange={(e) => setNewSt({ ...newSt, firstName: e.target.value })}
                placeholder="Nombres"
                className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-sm"
              />
              <input
                required
                value={newSt.lastName}
                onChange={(e) => setNewSt({ ...newSt, lastName: e.target.value })}
                placeholder="Apellidos"
                className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-sm"
              />
            </div>
            <select
              value={newSt.salonId}
              onChange={(e) => setNewSt({ ...newSt, salonId: e.target.value })}
              className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-sm"
            >
              {salons.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.grade} {s.section}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newSt.financialStatus}
                onChange={(e) => setNewSt({ ...newSt, financialStatus: e.target.value as Student['financialStatus'] })}
                className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs"
              >
                <option value="solvente">Solvente</option>
                <option value="pendiente">Pendiente</option>
                <option value="moroso">Moroso</option>
              </select>
              <input
                value={newSt.bloodType}
                onChange={(e) => setNewSt({ ...newSt, bloodType: e.target.value })}
                placeholder="Tipo de sangre (O+)"
                className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs font-mono-tabular"
              />
            </div>
            <button type="submit" className="w-full rounded-xl bg-[var(--ve-primary)] py-2.5 text-sm font-bold text-white cursor-pointer">
              Crear Alumno y Ficha Médica ({generateLinkCode().slice(0, 3)}...)
            </button>
          </form>
        </div>
      )}

      {/* MODAL MODO COMPARAR 2 ALUMNOS */}
      {showCompareModal && compareStudents.length === 2 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold flex items-center gap-2">
                <Columns2 className="w-5 h-5 text-[var(--ve-primary)]" />
                Comparativa de Expedientes (Modo Comparar)
              </h3>
              <button type="button" onClick={() => setShowCompareModal(false)} className="p-2 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {compareStudents.map((st) => {
                const med = medicalSheets[st.id];
                const stAlerts = alerts.filter((a) => a.studentId === st.id).length;
                return (
                  <div key={st.id} className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-4 space-y-2 text-xs">
                    <p className="text-base font-extrabold">{st.firstName} {st.lastName}</p>
                    <p className="font-mono-tabular text-[var(--ve-text-muted)]">{st.gradeLabel} {st.sectionLabel} · {st.cedulaEscolar}</p>
                    <p>Asistencia: <strong className="font-mono-tabular">{st.attendanceRate ?? 95}%</strong></p>
                    <p>Convivencia: <strong className="font-mono-tabular">{st.conductScore ?? 95}/100</strong></p>
                    <p>Alertas acumuladas: <strong className="font-mono-tabular">{stAlerts}</strong></p>
                    <p>Sangre: <strong>{med?.bloodType || 'N/D'}</strong></p>
                    <p>Estado pago: <strong className="uppercase">{st.financialStatus}</strong></p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* MODAL EDITAR CATEGORÍA */}
      {editingCat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await updateIncidentCategory(school.id, editingCat.id, {
                name: editingCat.name,
                soundLevel: editingCat.soundLevel,
                requiresAck: editingCat.requiresAck,
                notifyParent: editingCat.notifyParent,
                template: editingCat.template,
              });
              setEditingCat(null);
            }}
            className="w-full max-w-lg rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">Editar Categoría</h3>
              <button type="button" onClick={() => setEditingCat(null)} className="p-2 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              value={editingCat.name}
              onChange={(e) => setEditingCat({ ...editingCat, name: e.target.value })}
              className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3 text-xs">
              <select
                value={editingCat.soundLevel}
                onChange={(e) => setEditingCat({ ...editingCat, soundLevel: e.target.value as SoundLevel })}
                className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2"
              >
                <option value="fuerte">Alarma Fuerte</option>
                <option value="normal">Aviso Normal</option>
                <option value="silencioso">Silencioso</option>
              </select>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editingCat.requiresAck}
                  onChange={(e) => setEditingCat({ ...editingCat, requiresAck: e.target.checked })}
                />
                Requiere Acuse de Lectura
              </label>
            </div>
            <textarea
              rows={3}
              value={editingCat.template}
              onChange={(e) => setEditingCat({ ...editingCat, template: e.target.value })}
              className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs font-mono-tabular"
            />
            <button type="submit" className="w-full rounded-xl bg-[var(--ve-primary)] py-2.5 text-sm font-bold text-white cursor-pointer">
              Guardar Cambios
            </button>
          </form>
        </div>
      )}

      {/* MODAL IMPRESIÓN EN LOTE DE CARNETS QR */}
      {showPrintCarnetsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-4xl rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-6 space-y-5 my-8">
            <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
              <div>
                <h3 className="text-lg font-extrabold">Carnets Escolares QR ({filteredStudents.length})</h3>
                <p className="text-xs text-[var(--ve-text-muted)]">
                  Los alumnos no usan teléfono ni instalan apps: imprime o guarda en PDF estos carnets para entrada y salida rápida en portería.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ve-primary)] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  Imprimir / Guardar PDF
                </button>
                <button
                  type="button"
                  onClick={() => setShowPrintCarnetsModal(false)}
                  className="p-2 rounded-lg hover:bg-[var(--ve-surface-alt)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredStudents.map((st) => (
                <div
                  key={st.id}
                  className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-4 flex flex-col items-center text-center space-y-2 break-inside-avoid"
                >
                  <p className="text-[11px] font-extrabold uppercase tracking-wide text-[var(--ve-primary)]">
                    {school.name}
                  </p>
                  <QrCanvas
                    value={computeQrToken(school.id, st.id, st.qrVersion, st.qrSecretSeed)}
                    size={130}
                  />
                  <div>
                    <p className="text-sm font-extrabold">
                      {st.firstName} {st.lastName}
                    </p>
                    <p className="text-xs text-[var(--ve-text-muted)] font-mono-tabular">
                      {st.gradeLabel} {st.sectionLabel} · {st.cedulaEscolar}
                    </p>
                    <p className="text-[11px] text-[var(--ve-text-muted)] font-mono-tabular">
                      Vínculo: <strong>{st.linkCode}</strong> · v{st.qrVersion}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
