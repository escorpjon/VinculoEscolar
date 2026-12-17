import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Download,
  FileText,
  GraduationCap,
  HeartPulse,
  KeyRound,
  Lock,
  Megaphone,
  Plus,
  Printer,
  QrCode,
  Send,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  acknowledgeAlertAsParent,
  createJustificationRequest,
  createPickupAuthorization,
  lookupSchoolByCode,
  markAnnouncementAck,
  requestParentLinkByCode,
  updateMedicalSheetFields,
  updateStudentRecord,
  updateUserPreferences,
} from '../lib/schoolService';
import {
  buildWhatsAppLink,
  computeQrToken,
  formatDateFriendlyVE,
  formatTodayYYYYMMDD,
  generatePickupCode,
} from '../lib/timeAndFormat';
import {
  AlertIncident,
  AnnouncementEvent,
  AttendanceRecord,
  GradeRecord,
  JustificationTolerance,
  MedicalSheet,
  ParentLink,
  PaymentRecord,
  PickupAuthorization,
  ScheduleBlock,
  School,
  Student,
  UserProfile,
} from '../types/domain';
import { QrCanvas } from './PWAControls';

type DossierTab = 'resumen' | 'notas' | 'asistencia' | 'medica' | 'justificaciones' | 'pagos' | 'avisos' | 'seguridad';

const WEEKDAYS_VE: Record<number, string> = {
  1: 'Lunes',
  2: 'Martes',
  3: 'Miércoles',
  4: 'Jueves',
  5: 'Viernes',
  6: 'Sábado',
  7: 'Domingo',
};

function getTimestampMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export const ParentPortal: React.FC<{
  profile: UserProfile;
  parentLinks: ParentLink[];
  schoolsById: Record<string, School>;
  studentsById: Record<string, Student>;
  medicalByStudentId: Record<string, MedicalSheet>;
  alerts: AlertIncident[];
  attendance: AttendanceRecord[];
  grades: GradeRecord[];
  schedules: ScheduleBlock[];
  pickups: PickupAuthorization[];
  justifications: JustificationTolerance[];
  payments: PaymentRecord[];
  announcements: AnnouncementEvent[];
  onCancelPickup: (schoolId: string, pickupId: string) => Promise<void>;
  onProfileUpdated: (next: Partial<UserProfile>) => void;
}> = ({
  profile,
  parentLinks,
  schoolsById,
  studentsById,
  medicalByStudentId,
  alerts,
  attendance,
  grades,
  schedules,
  pickups,
  justifications,
  payments,
  announcements,
  onCancelPickup,
  onProfileUpdated,
}) => {
  const activeLinks = useMemo(() => parentLinks.filter((l) => l.status === 'activo'), [parentLinks]);
  const pendingLinks = useMemo(() => parentLinks.filter((l) => l.status === 'pendiente'), [parentLinks]);

  const [selectedLinkId, setSelectedLinkId] = useState<string>(activeLinks[0]?.id || '');
  const [activeTab, setActiveTab] = useState<DossierTab>('resumen');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [showLinkModal, setShowLinkModal] = useState(false);

  // Link another child state
  const [searchCode, setSearchCode] = useState('');
  const [foundSchool, setFoundSchool] = useState<{ schoolId: string; schoolName: string; stateVe: string } | null>(null);
  const [linkCodeInput, setLinkCodeInput] = useState('');
  const [studentNameInput, setStudentNameInput] = useState('');
  const [relationshipInput, setRelationshipInput] = useState<ParentLink['relationship']>('madre');
  const [linkFeedback, setLinkFeedback] = useState('');
  const [linkError, setLinkError] = useState('');

  // Pickup authorization form state
  const [pickupName, setPickupName] = useState('');
  const [pickupCedula, setPickupCedula] = useState('');
  const [pickupRelation, setPickupRelation] = useState('Tía / Familiar');
  const [pickupReason, setPickupReason] = useState('');
  const [pickupBusy, setPickupBusy] = useState(false);

  // Medical editor state
  const [medSavedMsg, setMedSavedMsg] = useState('');
  const [medForm, setMedForm] = useState({
    bloodType: 'O+',
    allergies: '',
    conditions: '',
    medications: '',
    pediatricianName: '',
    pediatricianPhone: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    preferredClinic: '',
    allowFirstAid: true,
    allowHospitalTransfer: true,
    visibleToTeachers: true,
  });

  // Justification form state
  const [justType, setJustType] = useState<JustificationTolerance['type']>('tolerancia_llegada_tarde');
  const [justReason, setJustReason] = useState('');
  const [justFrom, setJustFrom] = useState(() => formatTodayYYYYMMDD());
  const [justTo, setJustTo] = useState(() => formatTodayYYYYMMDD());
  const [justMinutes, setJustMinutes] = useState(20);
  const [justMsg, setJustMsg] = useState('');

  // PIN lock setup
  const [pinInput, setPinInput] = useState('');
  const [pinSavedMsg, setPinSavedMsg] = useState('');

  useEffect(() => {
    if (activeLinks.length > 0 && !activeLinks.some((l) => l.id === selectedLinkId)) {
      setSelectedLinkId(activeLinks[0].id);
    }
  }, [activeLinks, selectedLinkId]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 15000);
    return () => window.clearInterval(id);
  }, []);

  const currentLink = activeLinks.find((l) => l.id === selectedLinkId) || activeLinks[0];
  const currentStudent = currentLink ? studentsById[currentLink.studentId] : undefined;
  const currentSchool = currentLink ? schoolsById[currentLink.schoolId] : undefined;
  const currentMed = currentStudent ? medicalByStudentId[currentStudent.id] : undefined;

  useEffect(() => {
    if (currentMed) {
      setMedForm({
        bloodType: currentMed.bloodType || 'O+',
        allergies: (currentMed.allergies || []).join(', '),
        conditions: (currentMed.conditions || []).join(', '),
        medications: (currentMed.medications || []).join(', '),
        pediatricianName: currentMed.pediatricianName || '',
        pediatricianPhone: currentMed.pediatricianPhone || '',
        emergencyContactName: currentMed.emergencyContactName || '',
        emergencyContactPhone: currentMed.emergencyContactPhone || '',
        preferredClinic: currentMed.preferredClinic || '',
        allowFirstAid: currentMed.allowFirstAid,
        allowHospitalTransfer: currentMed.allowHospitalTransfer,
        visibleToTeachers: currentMed.visibleToTeachers,
      });
    }
  }, [currentStudent?.id, currentMed]);

  const unackAlertsAll = useMemo(
    () => alerts.filter((a) => a.requiresAck && !a.ackAt && a.status !== 'resuelta'),
    [alerts]
  );

  const childAlerts = useMemo(
    () => (currentStudent ? alerts.filter((a) => a.studentId === currentStudent.id) : []),
    [alerts, currentStudent]
  );

  const childAttendance = useMemo(
    () => (currentStudent ? attendance.filter((a) => a.studentId === currentStudent.id) : []),
    [attendance, currentStudent]
  );

  const childGrades = useMemo(
    () => (currentStudent ? grades.filter((g) => g.studentId === currentStudent.id) : []),
    [grades, currentStudent]
  );

  const childSchedules = useMemo(
    () =>
      currentStudent
        ? schedules
            .filter((s) => s.salonId === currentStudent.salonId && s.active)
            .sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startHHMM.localeCompare(b.startHHMM))
        : [],
    [schedules, currentStudent]
  );

  const childPickups = useMemo(
    () => (currentStudent ? pickups.filter((p) => p.studentId === currentStudent.id) : []),
    [pickups, currentStudent]
  );

  const childJustifications = useMemo(
    () => (currentStudent ? justifications.filter((j) => j.studentId === currentStudent.id) : []),
    [justifications, currentStudent]
  );

  const childPayments = useMemo(
    () => (currentStudent ? payments.filter((p) => p.studentId === currentStudent.id) : []),
    [payments, currentStudent]
  );

  const childAnnouncements = useMemo(() => {
    if (!currentLink || !currentStudent) return [];
    return announcements.filter(
      (a) => a.schoolId === currentLink.schoolId && (a.scope === 'todo_colegio' || a.salonId === currentStudent.salonId)
    );
  }, [announcements, currentLink, currentStudent]);

  const handleAckAlert = async (alert: AlertIncident) => {
    await acknowledgeAlertAsParent(alert.schoolId, alert.id, profile.uid, profile.displayName);
  };

  const handleCreatePickup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentStudent || !currentLink) return;
    setPickupBusy(true);
    try {
      const code = generatePickupCode();
      await createPickupAuthorization({
        schoolId: currentLink.schoolId,
        studentId: currentStudent.id,
        studentName: `${currentStudent.firstName} ${currentStudent.lastName}`,
        parentUid: profile.uid,
        parentName: profile.displayName,
        code,
        authorizedPersonName: pickupName.trim(),
        authorizedPersonCedula: pickupCedula.trim().toUpperCase(),
        relationship: pickupRelation.trim(),
        reason: pickupReason.trim() || undefined,
        authorizedParentUids: currentStudent.authorizedParentUids,
      });
      setPickupName('');
      setPickupCedula('');
      setPickupReason('');
    } finally {
      setPickupBusy(false);
    }
  };

  const handleSaveMedical = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentStudent || !currentLink) return;
    setMedSavedMsg('');
    const splitList = (val: string) =>
      val
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean)
        .slice(0, 15);
    await updateMedicalSheetFields(currentLink.schoolId, currentStudent.id, {
      bloodType: medForm.bloodType.trim() || 'N/D',
      allergies: splitList(medForm.allergies),
      conditions: splitList(medForm.conditions),
      medications: splitList(medForm.medications),
      pediatricianName: medForm.pediatricianName.trim(),
      pediatricianPhone: medForm.pediatricianPhone.trim(),
      emergencyContactName: medForm.emergencyContactName.trim(),
      emergencyContactPhone: medForm.emergencyContactPhone.trim(),
      preferredClinic: medForm.preferredClinic.trim(),
      allowFirstAid: medForm.allowFirstAid,
      allowHospitalTransfer: medForm.allowHospitalTransfer,
      visibleToTeachers: medForm.visibleToTeachers,
    });
    setMedSavedMsg('Ficha médica de emergencia actualizada y sincronizada.');
  };

  const handleCreateJustification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentStudent || !currentLink) return;
    setJustMsg('');
    await createJustificationRequest({
      schoolId: currentLink.schoolId,
      studentId: currentStudent.id,
      studentName: `${currentStudent.firstName} ${currentStudent.lastName}`,
      parentUid: profile.uid,
      parentName: profile.displayName,
      type: justType,
      reason: justReason.trim(),
      dateFrom: justFrom,
      dateTo: justTo,
      toleranceMinutes: justType === 'tolerancia_llegada_tarde' ? Number(justMinutes) : 0,
      authorizedParentUids: currentStudent.authorizedParentUids,
    });
    setJustReason('');
    setJustMsg('Solicitud enviada a la dirección del plantel para su aprobación.');
  };

  const handleExportLopnnaJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      representante: {
        uid: profile.uid,
        nombre: profile.displayName,
        email: profile.email,
        telefono: profile.whatsappPhone || null,
      },
      hijosAutorizados: activeLinks.map((l) => ({
        colegio: l.schoolName,
        alumno: studentsById[l.studentId] || l.studentName,
        fichaMedica: medicalByStudentId[l.studentId] || null,
        asistencia: attendance.filter((a) => a.studentId === l.studentId),
        alertas: alerts.filter((a) => a.studentId === l.studentId),
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `VinculoEscolar_MisDatos_LOPNNA_${formatTodayYYYYMMDD()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSearchSchool = async () => {
    setLinkError('');
    setFoundSchool(null);
    const entry = await lookupSchoolByCode(searchCode);
    if (!entry) {
      setLinkError('No se encontró un plantel activo con ese código.');
    } else {
      setFoundSchool({ schoolId: entry.schoolId, schoolName: entry.schoolName, stateVe: entry.stateVe });
    }
  };

  const handleRequestLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!foundSchool) return;
    setLinkError('');
    setLinkFeedback('');
    try {
      await requestParentLinkByCode({
        schoolId: foundSchool.schoolId,
        schoolName: foundSchool.schoolName,
        parentUid: profile.uid,
        parentEmail: profile.email,
        parentName: profile.displayName,
        parentPhone: profile.whatsappPhone,
        linkCode: linkCodeInput,
        studentNameHint: studentNameInput,
        relationship: relationshipInput,
      });
      setLinkFeedback('Solicitud enviada. La secretaría aprobará el vínculo de tu hijo.');
      setLinkCodeInput('');
      setStudentNameInput('');
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : 'Error al enviar solicitud');
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner de Alertas Críticas Pendientes de Acuse */}
      {unackAlertsAll.length > 0 && (
        <section className="rounded-2xl border-2 border-red-500 bg-red-50 dark:bg-red-950/40 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-red-700 dark:text-red-300">
              <BellRing className="w-6 h-6 shrink-0" />
              <div>
                <h2 className="text-base font-extrabold">
                  {unackAlertsAll.length === 1
                    ? 'Alerta Escolar Prioritaria Pendiente de Confirmación'
                    : `${unackAlertsAll.length} Alertas Escolares Pendientes de Confirmación`}
                </h2>
                <p className="text-xs opacity-85">
                  No necesitas escribir ni explicar nada: solo pulsa <strong>Confirmar Lectura</strong> para avisar al docente que viste la notificación.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {unackAlertsAll.map((al) => {
              const createdMs = getTimestampMillis(al.createdAt);
              const elapsedMin = createdMs > 0 ? Math.floor((nowMs - createdMs) / 60000) : 0;
              const escalationReady = elapsedMin >= 3 || al.status === 'escalada';
              return (
                <div
                  key={al.id}
                  className="rounded-xl border border-red-200 dark:border-red-900 bg-[var(--ve-surface)] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-red-600 dark:text-red-400">
                        {al.categoryName} · {al.timeHHMM}
                      </p>
                      <h3 className="text-sm font-extrabold mt-0.5">{al.studentName}</h3>
                      <p className="text-xs text-[var(--ve-text-muted)]">
                        {al.gradeSection} · {al.classroomName} · Reportó: {al.reportedByName}
                      </p>
                    </div>
                    <span className="text-xs font-mono-tabular font-bold text-red-700 dark:text-red-300">
                      {escalationReady ? '3+ min' : `~${Math.max(0, 3 - elapsedMin)} min`}
                    </span>
                  </div>
                  <p className="text-sm">{al.description}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleAckAlert(al)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-700 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      CONFIRMAR LECTURA
                    </button>
                    {al.whatsappFallbackUrl && (
                      <a
                        href={al.whatsappFallbackUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        <Send className="w-3.5 h-3.5" />
                        WhatsApp
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Selector Multi-Hijo y Multi-Colegio */}
      <section className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[var(--ve-text-muted)]">
              Portal Privado Familiar · Sólo visualizas tus hijos autorizados
            </p>
            <h1 className="text-xl font-extrabold mt-0.5">Mis Hijos y Alertas Tempranas</h1>
          </div>
          <button
            type="button"
            onClick={() => setShowLinkModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface-alt)] px-3.5 py-2 text-xs font-semibold hover:opacity-85 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            Vincular otro hijo
          </button>
        </div>

        {activeLinks.length > 0 ? (
          <div className="flex flex-wrap gap-2.5">
            {activeLinks.map((lnk) => {
              const selected = lnk.id === currentLink?.id;
              return (
                <button
                  key={lnk.id}
                  type="button"
                  onClick={() => setSelectedLinkId(lnk.id)}
                  className={`rounded-xl border px-4 py-2.5 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-[var(--ve-primary)] bg-[var(--ve-primary)] text-white'
                      : 'border-[var(--ve-border)] bg-[var(--ve-bg)] text-[var(--ve-text)] hover:bg-[var(--ve-surface-alt)]'
                  }`}
                >
                  <p className="text-sm font-bold">{lnk.studentName}</p>
                  <p className={`text-xs ${selected ? 'text-white/80' : 'text-[var(--ve-text-muted)]'}`}>
                    {lnk.schoolName} {lnk.gradeSection ? `· ${lnk.gradeSection}` : ''}
                  </p>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-5 text-sm text-[var(--ve-text-muted)] space-y-2">
            <p className="font-semibold text-[var(--ve-text)]">Aún no tienes estudiantes activos vinculados.</p>
            <p>
              Usa el botón <strong>Vincular otro hijo</strong> con el código del plantel y el código de vínculo entregado por la secretaría del colegio.
            </p>
          </div>
        )}

        {pendingLinks.length > 0 && (
          <div className="rounded-xl border border-amber-300 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 p-3.5 text-xs space-y-1">
            <p className="font-bold text-amber-800 dark:text-amber-300">
              Solicitudes en revisión por secretaría ({pendingLinks.length}):
            </p>
            {pendingLinks.map((pl) => (
              <p key={pl.id} className="text-amber-700 dark:text-amber-400">
                {pl.studentName} en {pl.schoolName} · Código {pl.requestedLinkCode || 'N/D'} (pendiente de aprobación)
              </p>
            ))}
          </div>
        )}
      </section>

      {/* Dossier Completo del Hijo Seleccionado */}
      {currentStudent && currentLink && (
        <section className="space-y-5">
          {/* Sub-navegación de la Hoja del Alumno */}
          <div className="flex overflow-x-auto gap-1.5 p-1 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface)]">
            {(
              [
                { id: 'resumen', label: 'Carnet QR y Retiro', icon: QrCode },
                { id: 'notas', label: `Notas y Horarios (${childGrades.length})`, icon: GraduationCap },
                { id: 'asistencia', label: 'Asistencia y Horario', icon: CalendarClock },
                { id: 'medica', label: 'Ficha Médica', icon: HeartPulse },
                { id: 'justificaciones', label: 'Permisos y Tolerancias', icon: ClipboardCheck },
                { id: 'pagos', label: 'Pagos', icon: CreditCard },
                { id: 'avisos', label: `Avisos (${childAnnouncements.length})`, icon: Megaphone },
                { id: 'seguridad', label: 'PIN y LOPNNA', icon: Lock },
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
          </div>

          {/* TAB 1: RESUMEN + CARNET QR + RETIRO SEGURO */}
          {activeTab === 'resumen' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 space-y-5">
                <div className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[var(--ve-primary)]">{currentLink.schoolName}</p>
                      <h2 className="text-lg font-extrabold mt-0.5">
                        {currentStudent.firstName} {currentStudent.lastName}
                      </h2>
                      <p className="text-xs text-[var(--ve-text-muted)] font-mono-tabular">
                        {currentStudent.gradeLabel} {currentStudent.sectionLabel} · {currentStudent.cedulaEscolar}
                      </p>
                    </div>
                    <span className="text-xs font-bold uppercase text-emerald-700 dark:text-emerald-400">
                      {currentStudent.academicStatus}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-center">
                    <div className="rounded-xl bg-[var(--ve-surface-alt)] p-3">
                      <p className="text-xs text-[var(--ve-text-muted)]">Asistencia</p>
                      <p className="text-xl font-extrabold font-mono-tabular">
                        {currentStudent.attendanceRate ?? 96}%
                      </p>
                    </div>
                    <div className="rounded-xl bg-[var(--ve-surface-alt)] p-3">
                      <p className="text-xs text-[var(--ve-text-muted)]">Convivencia</p>
                      <p className="text-xl font-extrabold font-mono-tabular">
                        {currentStudent.conductScore ?? 95}/100
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col items-center gap-2 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-4">
                    <QrCanvas
                      value={computeQrToken(
                        currentLink.schoolId,
                        currentStudent.id,
                        currentStudent.qrVersion,
                        currentStudent.qrSecretSeed
                      )}
                      size={165}
                    />
                    <p className="text-xs font-semibold">Carnet Digital del Alumno (v{currentStudent.qrVersion})</p>
                    <p className="text-xs text-[var(--ve-text-muted)] text-center">
                      El alumno no usa la app; puedes mostrar este QR en portería si olvidó su carnet impreso.
                    </p>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-[var(--ve-border)] text-xs">
                    <label className="flex items-center justify-between gap-2 cursor-pointer">
                      <span>Autorizar uso de imagen en actos escolares</span>
                      <input
                        type="checkbox"
                        checked={currentStudent.imageConsent}
                        onChange={(e) =>
                          updateStudentRecord(currentLink.schoolId, currentStudent.id, {
                            imageConsent: e.target.checked,
                          })
                        }
                        className="h-4 w-4 accent-[var(--ve-primary)]"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-2 cursor-pointer">
                      <span>Mostrar actividades extracurriculares en perfil</span>
                      <input
                        type="checkbox"
                        checked={currentStudent.extracurricularVisible ?? true}
                        onChange={(e) =>
                          updateStudentRecord(currentLink.schoolId, currentStudent.id, {
                            extracurricularVisible: e.target.checked,
                          })
                        }
                        className="h-4 w-4 accent-[var(--ve-primary)]"
                      />
                    </label>
                  </div>
                </div>

                {/* Historial de alertas del estudiante */}
                <div className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-3">
                  <h3 className="text-sm font-bold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    Historial Reciente de Incidencias ({childAlerts.length})
                  </h3>
                  {childAlerts.length === 0 ? (
                    <p className="text-xs text-[var(--ve-text-muted)]">Sin alertas registradas para este alumno.</p>
                  ) : (
                    <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                      {childAlerts.map((al) => (
                        <div key={al.id} className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-3 text-xs space-y-1">
                          <div className="flex items-center justify-between font-bold">
                            <span>{al.categoryName}</span>
                            <span className="font-mono-tabular text-[var(--ve-text-muted)]">
                              {formatDateFriendlyVE(al.dateYYYYMMDD)} · {al.timeHHMM}
                            </span>
                          </div>
                          <p className="text-[var(--ve-text-muted)]">{al.description}</p>
                          <p className="font-semibold text-emerald-700 dark:text-emerald-400">
                            {al.ackAt ? `Leído por ${al.ackByName}` : `Estado: ${al.status}`}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Retiro Seguro con QR de un solo uso */}
              <div className="lg:col-span-7 space-y-5">
                <div className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-4">
                  <div>
                    <h3 className="text-base font-extrabold flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-[var(--ve-primary)]" />
                      Autorizar Retiro Seguro por Tercero (Código Único)
                    </h3>
                    <p className="text-xs text-[var(--ve-text-muted)] mt-0.5">
                      Genera un código QR irrepetible para que un familiar retire a {currentStudent.firstName} en portería. Se invalida al instante tras el escaneo.
                    </p>
                  </div>

                  <form onSubmit={handleCreatePickup} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      required
                      value={pickupName}
                      onChange={(e) => setPickupName(e.target.value)}
                      placeholder="Nombre completo quien retira"
                      className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3.5 py-2 text-sm"
                    />
                    <input
                      required
                      value={pickupCedula}
                      onChange={(e) => setPickupCedula(e.target.value)}
                      placeholder="Cédula (Ej: V-14223344)"
                      className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3.5 py-2 text-sm font-mono-tabular"
                    />
                    <input
                      required
                      value={pickupRelation}
                      onChange={(e) => setPickupRelation(e.target.value)}
                      placeholder="Parentesco (Abuela, Tío, Transporte)"
                      className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3.5 py-2 text-sm"
                    />
                    <input
                      value={pickupReason}
                      onChange={(e) => setPickupReason(e.target.value)}
                      placeholder="Motivo opcional (cita médica, etc.)"
                      className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3.5 py-2 text-sm"
                    />
                    <div className="sm:col-span-2">
                      <button
                        type="submit"
                        disabled={pickupBusy}
                        className="inline-flex items-center gap-2 rounded-xl bg-[var(--ve-primary)] px-5 py-2.5 text-sm font-bold text-white hover:opacity-90 cursor-pointer disabled:opacity-50"
                      >
                        <Plus className="w-4 h-4" />
                        {pickupBusy ? 'Generando autorización...' : 'Emitir Código QR de Retiro Seguro'}
                      </button>
                    </div>
                  </form>

                  <div className="space-y-3 pt-2">
                    {childPickups.length === 0 ? (
                      <p className="text-xs text-[var(--ve-text-muted)]">No has generado retiros temporales recientemente.</p>
                    ) : (
                      childPickups.map((pk) => {
                        const waText = `AUTORIZACIÓN DE RETIRO (${currentLink.schoolName}): Alumno ${pk.studentName}. Persona autorizada: ${pk.authorizedPersonName} (${pk.authorizedPersonCedula}, ${pk.relationship}). Código único de portería: ${pk.code}`;
                        return (
                          <div
                            key={pk.id}
                            className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-4 flex flex-wrap items-center justify-between gap-4"
                          >
                            <div className="flex items-center gap-4">
                              {pk.status === 'activa' && <QrCanvas value={`VERET|${pk.code}`} size={92} />}
                              <div className="space-y-1">
                                <p className="text-sm font-extrabold font-mono-tabular">{pk.code}</p>
                                <p className="text-xs font-semibold">
                                  {pk.authorizedPersonName} · {pk.authorizedPersonCedula} ({pk.relationship})
                                </p>
                                <p className="text-xs text-[var(--ve-text-muted)]">
                                  Válido: {formatDateFriendlyVE(pk.validDate)} · Estado:{' '}
                                  <strong className="uppercase">{pk.status}</strong>
                                </p>
                              </div>
                            </div>
                            {pk.status === 'activa' && (
                              <div className="flex items-center gap-2">
                                <a
                                  href={buildWhatsAppLink('', waText)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                                >
                                  <Send className="w-3.5 h-3.5" />
                                  Enviar por WhatsApp
                                </a>
                                <button
                                  type="button"
                                  onClick={() => onCancelPickup(pk.schoolId, pk.id)}
                                  className="rounded-xl border border-red-300 dark:border-red-900 px-3 py-2 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                                >
                                  Cancelar
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB: NOTAS Y BOLETÍN POR LAPSO */}
          {activeTab === 'notas' && (
            <div className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-extrabold flex items-center gap-2">
                    <GraduationCap className="w-5 h-5 text-[var(--ve-primary)]" />
                    Boletín Académico de {currentStudent.firstName} {currentStudent.lastName}
                  </h3>
                  <p className="text-xs text-[var(--ve-text-muted)]">
                    {currentLink.schoolName} · {currentStudent.gradeLabel} {currentStudent.sectionLabel}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface-alt)] px-3.5 py-2 text-xs font-bold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Imprimir / Guardar PDF
                </button>
              </div>

              {childGrades.length === 0 ? (
                <p className="text-xs text-[var(--ve-text-muted)]">
                  Aún no hay evaluaciones o calificaciones publicadas por los docentes para este período.
                </p>
              ) : (
                <div className="space-y-4">
                  {(['1er Lapso', '2do Lapso', '3er Lapso', 'Final'] as const).map((lapso) => {
                    const list = childGrades.filter((g) => g.lapso === lapso);
                    if (list.length === 0) return null;
                    const numericVals = list
                      .map((g) => g.numericScore)
                      .filter((n): n is number => typeof n === 'number');
                    const avg =
                      numericVals.length > 0
                        ? (numericVals.reduce((a, b) => a + b, 0) / numericVals.length).toFixed(1)
                        : null;
                    return (
                      <div key={lapso} className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <h4 className="text-sm font-extrabold text-[var(--ve-primary)]">{lapso}</h4>
                          {avg && (
                            <span className="text-xs font-mono-tabular font-bold">
                              Promedio Referencial: {avg}/20
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {list.map((g) => (
                            <div
                              key={g.id}
                              className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-3 flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="space-y-0.5">
                                <p className="font-extrabold">{g.subjectName}</p>
                                <p className="text-[var(--ve-text-muted)]">{g.evalTitle}</p>
                                {g.observation && (
                                  <p className="text-[var(--ve-text-muted)] italic">{g.observation}</p>
                                )}
                              </div>
                              <div className="text-right font-mono-tabular shrink-0">
                                <p className="text-lg font-extrabold text-[var(--ve-primary)]">
                                  {g.scaleType === 'literal_ae' ? g.literalScore : `${g.numericScore}/20`}
                                </p>
                                <p className="text-[11px] text-[var(--ve-text-muted)]">
                                  {formatDateFriendlyVE(g.dateYYYYMMDD)}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              {/* Horario de Clases y Profesores visible directamente junto a las Calificaciones */}
              <div className="pt-4 border-t border-[var(--ve-border)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-extrabold flex items-center gap-2">
                    <CalendarClock className="w-4 h-4 text-[var(--ve-primary)]" />
                    Horario de Clases y Profesores de {currentStudent.firstName} ({currentStudent.gradeLabel} {currentStudent.sectionLabel})
                  </h4>
                  <span className="text-xs text-[var(--ve-text-muted)]">
                    {childSchedules.length} bloques semanales activos
                  </span>
                </div>
                {childSchedules.length === 0 ? (
                  <p className="text-xs text-[var(--ve-text-muted)]">
                    El plantel aún no ha publicado bloques de horario para esta sección.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {childSchedules.map((sch) => (
                      <div key={sch.id} className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-3 flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: sch.subjectColor }} />
                          <div className="min-w-0">
                            <p className="font-bold truncate">{sch.subjectName}</p>
                            <p className="text-[var(--ve-text-muted)] truncate">
                              {WEEKDAYS_VE[sch.dayOfWeek] || 'Día'} · {sch.teacherName} · {sch.classroomName}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono-tabular font-bold shrink-0">
                          {sch.startHHMM} – {sch.endHHMM}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: ASISTENCIA Y HORARIO (ESTRICTAMENTE HH:MM) */}
          {activeTab === 'asistencia' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-3">
                <h3 className="text-base font-bold">Entradas, Salidas y Asistencia por Materia</h3>
                {childAttendance.length === 0 ? (
                  <p className="text-xs text-[var(--ve-text-muted)]">Sin registros de asistencia todavía.</p>
                ) : (
                  <div className="space-y-2 max-h-96 overflow-y-auto">
                    {childAttendance.map((att) => (
                      <div key={att.id} className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-3 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <p className="font-bold capitalize">{att.eventType.replaceAll('_', ' ')}</p>
                          <p className="text-[var(--ve-text-muted)]">
                            {att.subjectName ? `${att.subjectName} · ` : ''}
                            {att.observation || `Por ${att.recordedByName}`}
                          </p>
                        </div>
                        <div className="text-right font-mono-tabular shrink-0">
                          <p className="font-bold">{att.timeHHMM}</p>
                          <p className="text-[var(--ve-text-muted)]">{formatDateFriendlyVE(att.dateYYYYMMDD)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-3">
                <h3 className="text-base font-bold">Horario Semanal Oficial ({currentStudent.gradeLabel} {currentStudent.sectionLabel})</h3>
                {childSchedules.length === 0 ? (
                  <p className="text-xs text-[var(--ve-text-muted)]">El plantel aún no ha publicado bloques de horario para esta sección.</p>
                ) : (
                  <div className="space-y-2">
                    {childSchedules.map((sch) => (
                      <div key={sch.id} className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-3 flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2.5">
                          <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: sch.subjectColor }} />
                          <div>
                            <p className="font-bold">{sch.subjectName}</p>
                            <p className="text-[var(--ve-text-muted)]">
                              {WEEKDAYS_VE[sch.dayOfWeek] || 'Día'} · {sch.teacherName} · {sch.classroomName}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono-tabular font-bold">
                          {sch.startHHMM} – {sch.endHHMM}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: FICHA MÉDICA EDITABLE POR EL REPRESENTANTE */}
          {activeTab === 'medica' && (
            <form onSubmit={handleSaveMedical} className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-extrabold flex items-center gap-2">
                    <HeartPulse className="w-5 h-5 text-red-600" />
                    Ficha Médica de Emergencia de {currentStudent.firstName}
                  </h3>
                  <p className="text-xs text-[var(--ve-text-muted)]">
                    El docente y enfermería ven esta ficha en 1 toque ante cualquier emergencia médica.
                  </p>
                </div>
                {currentSchool?.whatsapp && (
                  <a
                    href={buildWhatsAppLink(currentSchool.whatsapp, `Hola Dirección ${currentSchool.name}, consulta médica de ${currentStudent.firstName} ${currentStudent.lastName}`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white"
                  >
                    WhatsApp Plantel
                  </a>
                )}
              </div>

              {medSavedMsg && (
                <div className="rounded-xl border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-900 p-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  {medSavedMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Tipo de Sangre</label>
                  <input
                    value={medForm.bloodType}
                    onChange={(e) => setMedForm({ ...medForm, bloodType: e.target.value })}
                    className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-sm font-mono-tabular"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Alergias (separadas por coma)</label>
                  <input
                    value={medForm.allergies}
                    onChange={(e) => setMedForm({ ...medForm, allergies: e.target.value })}
                    placeholder="Penicilina, Maní, Picadura de abeja"
                    className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Condiciones Crónicas</label>
                  <input
                    value={medForm.conditions}
                    onChange={(e) => setMedForm({ ...medForm, conditions: e.target.value })}
                    placeholder="Asma, Epilepsia controlada"
                    className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Medicamentos de Rescate / Habituales</label>
                  <input
                    value={medForm.medications}
                    onChange={(e) => setMedForm({ ...medForm, medications: e.target.value })}
                    placeholder="Salbutamol inhalador SOS"
                    className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Pediatra / Médico</label>
                  <input
                    value={medForm.pediatricianName}
                    onChange={(e) => setMedForm({ ...medForm, pediatricianName: e.target.value })}
                    className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Teléfono Pediatra</label>
                  <input
                    value={medForm.pediatricianPhone}
                    onChange={(e) => setMedForm({ ...medForm, pediatricianPhone: e.target.value })}
                    className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-sm font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Clínica Preferida</label>
                  <input
                    value={medForm.preferredClinic}
                    onChange={(e) => setMedForm({ ...medForm, preferredClinic: e.target.value })}
                    className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Contacto Alterno</label>
                  <input
                    value={medForm.emergencyContactName}
                    onChange={(e) => setMedForm({ ...medForm, emergencyContactName: e.target.value })}
                    className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Teléfono Alterno (WhatsApp)</label>
                  <input
                    value={medForm.emergencyContactPhone}
                    onChange={(e) => setMedForm({ ...medForm, emergencyContactPhone: e.target.value })}
                    className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-sm font-mono-tabular"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-5 pt-2 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={medForm.allowFirstAid}
                    onChange={(e) => setMedForm({ ...medForm, allowFirstAid: e.target.checked })}
                    className="h-4 w-4 accent-[var(--ve-primary)]"
                  />
                  Autorizar primeros auxilios en enfermería
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={medForm.allowHospitalTransfer}
                    onChange={(e) => setMedForm({ ...medForm, allowHospitalTransfer: e.target.checked })}
                    className="h-4 w-4 accent-[var(--ve-primary)]"
                  />
                  Autorizar traslado de emergencia a clínica
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={medForm.visibleToTeachers}
                    onChange={(e) => setMedForm({ ...medForm, visibleToTeachers: e.target.checked })}
                    className="h-4 w-4 accent-[var(--ve-primary)]"
                  />
                  Visible para docentes en alertas de aula
                </label>
              </div>

              <button
                type="submit"
                className="rounded-xl bg-[var(--ve-primary)] px-5 py-2.5 text-sm font-bold text-white hover:opacity-90 cursor-pointer"
              >
                Guardar Ficha Médica
              </button>
            </form>
          )}

          {/* TAB 4: JUSTIFICACIONES Y TOLERANCIAS DE LLEGADA TARDE */}
          {activeTab === 'justificaciones' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleCreateJustification}
                className="lg:col-span-5 rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-3"
              >
                <h3 className="text-base font-bold">Solicitar Tolerancia o Justificación</h3>
                {justMsg && (
                  <p className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 p-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    {justMsg}
                  </p>
                )}
                <div>
                  <label className="block text-xs font-semibold mb-1">Tipo</label>
                  <select
                    value={justType}
                    onChange={(e) => setJustType(e.target.value as JustificationTolerance['type'])}
                    className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-sm"
                  >
                    <option value="tolerancia_llegada_tarde">Tolerancia de llegada tarde</option>
                    <option value="justificacion_ausencia">Justificación de inasistencia</option>
                    <option value="reposo_medico">Notificación de reposo médico</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Desde</label>
                    <input
                      type="date"
                      value={justFrom}
                      onChange={(e) => setJustFrom(e.target.value)}
                      className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Hasta</label>
                    <input
                      type="date"
                      value={justTo}
                      onChange={(e) => setJustTo(e.target.value)}
                      className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs font-mono-tabular"
                    />
                  </div>
                </div>
                {justType === 'tolerancia_llegada_tarde' && (
                  <div>
                    <label className="block text-xs font-semibold mb-1">Minutos de tolerancia solicitados</label>
                    <input
                      type="number"
                      min={5}
                      max={120}
                      value={justMinutes}
                      onChange={(e) => setJustMinutes(Number(e.target.value))}
                      className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-sm font-mono-tabular"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold mb-1">Motivo / Observación</label>
                  <textarea
                    required
                    rows={3}
                    value={justReason}
                    onChange={(e) => setJustReason(e.target.value)}
                    placeholder="Ej: Control pediátrico matutino, llega a las 07:45."
                    className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-xl bg-[var(--ve-primary)] py-2.5 text-sm font-bold text-white cursor-pointer"
                >
                  Enviar Solicitud al Plantel
                </button>
              </form>

              <div className="lg:col-span-7 rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-3">
                <h3 className="text-base font-bold">Solicitudes Enviadas ({childJustifications.length})</h3>
                {childJustifications.length === 0 ? (
                  <p className="text-xs text-[var(--ve-text-muted)]">No hay solicitudes registradas.</p>
                ) : (
                  <div className="space-y-2.5">
                    {childJustifications.map((j) => (
                      <div key={j.id} className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-3.5 text-xs space-y-1">
                        <div className="flex items-center justify-between font-bold">
                          <span className="capitalize">{j.type.replaceAll('_', ' ')}</span>
                          <span
                            className={`uppercase ${
                              j.status === 'aprobada'
                                ? 'text-emerald-600'
                                : j.status === 'rechazada'
                                ? 'text-red-600'
                                : 'text-amber-600'
                            }`}
                          >
                            {j.status}
                          </span>
                        </div>
                        <p>{j.reason}</p>
                        <p className="text-[var(--ve-text-muted)] font-mono-tabular">
                          {formatDateFriendlyVE(j.dateFrom)} → {formatDateFriendlyVE(j.dateTo)}
                          {j.toleranceMinutes > 0 ? ` · +${j.toleranceMinutes} min` : ''}
                        </p>
                        {j.reviewNote && <p className="text-[var(--ve-primary)] font-semibold">Nota dirección: {j.reviewNote}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: PAGOS USD / BS */}
          {activeTab === 'pagos' && (
            <div className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold">Estado de Mensualidades y Aranceles (USD / Bs BCV)</h3>
                <p className="text-xs text-[var(--ve-text-muted)]">
                  Regla LOPNNA: ningún alumno es retenido o bloqueado en portería por cuotas pendientes.
                </p>
              </div>
              {childPayments.length === 0 ? (
                <p className="text-xs text-[var(--ve-text-muted)]">Sin cuotas registradas para este estudiante.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {childPayments.map((pay) => (
                    <div key={pay.id} className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-4 flex items-center justify-between gap-3 text-xs">
                      <div className="space-y-1">
                        <p className="text-sm font-bold">{pay.concept}</p>
                        <p className="text-[var(--ve-text-muted)] font-mono-tabular">
                          Mes: {pay.monthYYYYMM} · Vence: {formatDateFriendlyVE(pay.dueDate)}
                        </p>
                        {pay.reference && (
                          <p className="text-[var(--ve-text-muted)]">
                            {pay.method} · Ref: {pay.reference}
                          </p>
                        )}
                      </div>
                      <div className="text-right font-mono-tabular">
                        <p className="text-base font-extrabold">${pay.amountUsd.toFixed(2)}</p>
                        {pay.amountBs && <p className="text-[var(--ve-text-muted)]">Bs. {pay.amountBs.toLocaleString('es-VE')}</p>}
                        <p
                          className={`font-bold uppercase mt-1 ${
                            pay.status === 'pagado'
                              ? 'text-emerald-600'
                              : pay.status === 'vencido'
                              ? 'text-red-600'
                              : 'text-amber-600'
                          }`}
                        >
                          {pay.status}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 6: AVISOS, EVENTOS Y BOLETINES CON ACUSE */}
          {activeTab === 'avisos' && (
            <div className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-3">
              <h3 className="text-base font-bold">Comunicados y Eventos del Plantel</h3>
              {childAnnouncements.length === 0 ? (
                <p className="text-xs text-[var(--ve-text-muted)]">No hay comunicados publicados.</p>
              ) : (
                <div className="space-y-3">
                  {childAnnouncements.map((av) => {
                    const acknowledged = av.ackUids.includes(profile.uid);
                    return (
                      <div key={av.id} className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-4 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase text-[var(--ve-primary)]">
                            {av.kind.replaceAll('_', ' ')}
                          </span>
                          {av.eventDate && (
                            <span className="text-xs font-mono-tabular text-[var(--ve-text-muted)]">
                              {formatDateFriendlyVE(av.eventDate)} {av.eventTimeHHMM || ''}
                            </span>
                          )}
                        </div>
                        <h4 className="text-sm font-extrabold">{av.title}</h4>
                        <p className="text-xs text-[var(--ve-text-muted)] leading-relaxed">{av.body}</p>
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-xs text-[var(--ve-text-muted)]">Publicado por {av.createdByName}</span>
                          {av.requiresAck && (
                            <button
                              type="button"
                              disabled={acknowledged}
                              onClick={() => markAnnouncementAck(av.schoolId, av.id, av.ackUids, profile.uid)}
                              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                                acknowledged
                                  ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-[var(--ve-primary)] text-white'
                              }`}
                            >
                              {acknowledged ? 'Lectura Confirmada' : 'Confirmar Lectura'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 7: PRIVACIDAD LOPNNA Y PIN DE BLOQUEO */}
          {activeTab === 'seguridad' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-3">
                <h3 className="text-base font-bold flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[var(--ve-primary)]" />
                  Bloqueo Rápido por PIN (4 dígitos)
                </h3>
                <p className="text-xs text-[var(--ve-text-muted)]">
                  Protege la información médica y escolar de tus hijos si prestas tu teléfono en casa.
                </p>
                {pinSavedMsg && <p className="text-xs font-semibold text-emerald-600">{pinSavedMsg}</p>}
                <div className="flex gap-2">
                  <input
                    type="password"
                    maxLength={6}
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                    placeholder="Ej: 2468"
                    className="flex-1 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3.5 py-2 text-sm font-mono-tabular"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (pinInput.length < 4) return;
                      await updateUserPreferences(profile.uid, { pinHash: pinInput });
                      onProfileUpdated({ pinHash: pinInput });
                      setPinInput('');
                      setPinSavedMsg('PIN guardado.');
                    }}
                    className="rounded-xl bg-[var(--ve-primary)] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    Activar PIN
                  </button>
                  {profile.pinHash && (
                    <button
                      type="button"
                      onClick={async () => {
                        await updateUserPreferences(profile.uid, { pinHash: '' });
                        onProfileUpdated({ pinHash: '' });
                        setPinSavedMsg('PIN desactivado.');
                      }}
                      className="rounded-xl border border-[var(--ve-border)] px-3 py-2 text-xs font-semibold cursor-pointer"
                    >
                      Quitar
                    </button>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-3">
                <h3 className="text-base font-bold flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Portabilidad y Privacidad LOPNNA
                </h3>
                <p className="text-xs text-[var(--ve-text-muted)]">
                  Tu cuenta está aislada criptográficamente en la base de datos: sólo accedes a los registros donde tu identificador está autorizado.
                </p>
                <button
                  type="button"
                  onClick={handleExportLopnnaJson}
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface-alt)] px-4 py-2.5 text-xs font-bold hover:opacity-85 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Descargar Mis Datos (JSON LOPNNA)
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Modal para vincular otro hijo (incluso en otro colegio) */}
      {showLinkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <FileText className="w-5 h-5 text-[var(--ve-primary)]" />
                Vincular Otro Hijo (Mismo u Otro Colegio)
              </h3>
              <button
                type="button"
                onClick={() => setShowLinkModal(false)}
                className="p-2 rounded-lg hover:bg-[var(--ve-surface-alt)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex gap-2">
              <input
                value={searchCode}
                onChange={(e) => setSearchCode(e.target.value.toUpperCase())}
                placeholder="Código del plantel (Ej: VE-CCS-001)"
                className="flex-1 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3.5 py-2 text-sm font-mono-tabular"
              />
              <button
                type="button"
                onClick={handleSearchSchool}
                className="rounded-xl bg-[var(--ve-primary)] px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                Buscar
              </button>
            </div>

            {linkError && <p className="text-xs font-semibold text-red-600">{linkError}</p>}
            {linkFeedback && <p className="text-xs font-semibold text-emerald-600">{linkFeedback}</p>}

            {foundSchool && (
              <form onSubmit={handleRequestLink} className="space-y-3 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-4">
                <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                  {foundSchool.schoolName} ({foundSchool.stateVe})
                </p>
                <input
                  required
                  value={linkCodeInput}
                  onChange={(e) => setLinkCodeInput(e.target.value)}
                  placeholder="Código de vínculo o Cédula Escolar"
                  className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface)] px-3 py-2 text-sm font-mono-tabular"
                />
                <input
                  required
                  value={studentNameInput}
                  onChange={(e) => setStudentNameInput(e.target.value)}
                  placeholder="Nombre completo del alumno"
                  className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface)] px-3 py-2 text-sm"
                />
                <select
                  value={relationshipInput}
                  onChange={(e) => setRelationshipInput(e.target.value as ParentLink['relationship'])}
                  className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface)] px-3 py-2 text-sm"
                >
                  <option value="madre">Madre</option>
                  <option value="padre">Padre</option>
                  <option value="tutor_legal">Tutor Legal</option>
                  <option value="familiar_autorizado">Familiar Autorizado</option>
                </select>
                <button
                  type="submit"
                  className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white cursor-pointer"
                >
                  Enviar Solicitud de Vínculo
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
