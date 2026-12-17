import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCheck,
  GraduationCap,
  HeartPulse,
  Phone,
  QrCode,
  Send,
  ShieldAlert,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { INCIDENT_GROUP_META } from '../data/incidentCatalog';
import { deleteGradeRecord, dispatchAlertIncident, recordAttendanceEvent, saveGradeRecord } from '../lib/schoolService';
import { playAlertSound, playScannerBeep } from '../lib/soundAlerts';
import { computeQrToken, formatDateFriendlyVE, formatNowHHMM, parseQrPayload } from '../lib/timeAndFormat';
import {
  GradeRecord,
  IncidentCategory,
  IncidentGroup,
  MedicalSheet,
  Salon,
  ScheduleBlock,
  School,
  Student,
  UserProfile,
} from '../types/domain';
import { QrScannerWidget } from './QrScannerWidget';

export const TeacherTerminal: React.FC<{
  school: School;
  profile: UserProfile;
  salons: Salon[];
  students: Student[];
  medicalSheets: Record<string, MedicalSheet>;
  categories: IncidentCategory[];
  schedules: ScheduleBlock[];
  grades: GradeRecord[];
  soundEnabled: boolean;
}> = ({
  school,
  profile,
  salons,
  students,
  medicalSheets,
  categories,
  schedules,
  grades,
  soundEnabled,
}) => {
  const activeSalons = useMemo(() => salons.filter((s) => s.active), [salons]);
  const [terminalTab, setTerminalTab] = useState<'asistencia' | 'notas'>('asistencia');
  const [selectedSalonId, setSelectedSalonId] = useState<string>(activeSalons[0]?.id || '');
  const [selectedSubject, setSelectedSubject] = useState<string>(schedules[0]?.subjectName || 'Matemáticas');
  const [attendanceMode, setAttendanceMode] = useState<'checklist' | 'qr'>('checklist');
  const [attendanceStatusMap, setAttendanceStatusMap] = useState<
    Record<string, 'presente' | 'tarde' | 'ausente'>
  >({});
  const [notifyAbsenceAlert, setNotifyAbsenceAlert] = useState(true);
  const [statusMessage, setStatusMessage] = useState('');
  const [savingBatch, setSavingBatch] = useState(false);

  // Grades state
  const [gradeLapso, setGradeLapso] = useState<GradeRecord['lapso']>('1er Lapso');
  const [gradeScale, setGradeScale] = useState<GradeRecord['scaleType']>('numerica_20');
  const [gradeEvalTitle, setGradeEvalTitle] = useState('Evaluación Continua');
  const [gradeStudentId, setGradeStudentId] = useState<string>('');
  const [gradeNumeric, setGradeNumeric] = useState<number>(18);
  const [gradeLiteral, setGradeLiteral] = useState<NonNullable<GradeRecord['literalScore']>>('A');
  const [gradeObs, setGradeObs] = useState('');
  const [gradeSaving, setGradeSaving] = useState(false);
  const [gradeFeedback, setGradeFeedback] = useState('');

  // Quick 1-Tap Alert Modal State
  const [alertStudent, setAlertStudent] = useState<Student | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<IncidentGroup>('medico');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [alertDescription, setAlertDescription] = useState('');
  const [sendingAlert, setSendingAlert] = useState(false);
  const [alertFeedback, setAlertFeedback] = useState<{ text: string; whatsappUrl?: string } | null>(null);

  const salonStudents = useMemo(
    () =>
      students.filter(
        (st) => st.academicStatus !== 'historico' && (!selectedSalonId || st.salonId === selectedSalonId)
      ),
    [students, selectedSalonId]
  );

  const currentSalon = activeSalons.find((s) => s.id === selectedSalonId);

  const activeCategories = useMemo(
    () => categories.filter((c) => c.active && c.group === selectedGroup),
    [categories, selectedGroup]
  );

  const selectedCategory =
    activeCategories.find((c) => c.id === selectedCategoryId) || activeCategories[0] || null;

  const medicalSheetForAlert = alertStudent ? medicalSheets[alertStudent.id] : undefined;

  const handleMarkAllPresent = () => {
    const next: Record<string, 'presente' | 'tarde' | 'ausente'> = {};
    salonStudents.forEach((st) => {
      next[st.id] = 'presente';
    });
    setAttendanceStatusMap(next);
    playScannerBeep(true, soundEnabled);
    setStatusMessage(`Todos marcados presentes (${salonStudents.length}). Marca Tarde o Ausente solo si alguien faltó y guarda.`);
  };

  const handleSaveClassAttendance = async () => {
    if (salonStudents.length === 0) return;
    setSavingBatch(true);
    setStatusMessage('');
    let queuedCount = 0;
    let alertCount = 0;
    const nowTime = formatNowHHMM();
    const absenceCategory =
      categories.find((c) => c.active && c.group === 'asistencia' && c.name.toLowerCase().includes('ausencia')) ||
      categories.find((c) => c.active && c.group === 'asistencia') ||
      categories[0];
    const lateCategory =
      categories.find((c) => c.active && c.group === 'asistencia' && c.name.toLowerCase().includes('tarde')) ||
      absenceCategory;

    try {
      for (const st of salonStudents) {
        const stState = attendanceStatusMap[st.id] ?? 'presente';
        const eventType =
          stState === 'presente'
            ? 'presente_clase'
            : stState === 'tarde'
            ? 'llegada_tarde'
            : 'ausente_clase';
        const res = await recordAttendanceEvent({
          schoolId: school.id,
          student: st,
          eventType,
          source: attendanceMode === 'qr' ? 'profesor_qr' : 'profesor_masivo',
          recordedByUid: profile.uid,
          recordedByName: profile.displayName,
          subjectName: selectedSubject,
          observation:
            stState === 'presente'
              ? `Presente en ${selectedSubject} (${nowTime})`
              : stState === 'tarde'
              ? `Llegada tarde a ${selectedSubject} (${nowTime})`
              : `Ausente en bloque ${selectedSubject} (${nowTime}) — verificar si está en el plantel`,
        });
        if (res.offlineQueued) queuedCount += 1;

        if (notifyAbsenceAlert && stState !== 'presente') {
          const cat = stState === 'tarde' ? lateCategory : absenceCategory;
          if (cat) {
            await dispatchAlertIncident({
              schoolId: school.id,
              schoolName: school.name,
              schoolWhatsapp: school.whatsapp,
              student: st,
              category: cat,
              reportedByUid: profile.uid,
              reportedByName: profile.displayName,
              reportedByRole: 'profesor',
              classroomName: currentSalon?.classroomName || selectedSubject,
              description:
                stState === 'tarde'
                  ? `Llegada tarde registrada en ${selectedSubject} a las ${nowTime}.`
                  : `Inasistencia registrada en ${selectedSubject} a las ${nowTime}.`,
              medicalSnapshotShown: false,
              parentPhoneFallback: medicalSheets[st.id]?.emergencyContactPhone,
            });
            alertCount += 1;
          }
        }
      }
      playScannerBeep(true, soundEnabled);
      setStatusMessage(
        `${
          queuedCount > 0
            ? `Asistencia guardada en cola offline (${queuedCount} registros)`
            : `Asistencia de ${salonStudents.length} alumnos registrada a las ${nowTime}`
        }${alertCount > 0 ? ` · ${alertCount} alerta(s) temprana(s) enviada(s) a representantes.` : '.'}`
      );
    } finally {
      setSavingBatch(false);
    }
  };

  const handleTeacherQrScan = async (raw: string) => {
    const parsed = parseQrPayload(raw);
    let matched: Student | undefined;
    if (parsed.kind === 'student_qr' && parsed.studentId) {
      matched = students.find((s) => s.id === parsed.studentId && s.schoolId === parsed.schoolId);
      if (matched) {
        const expected = computeQrToken(school.id, matched.id, matched.qrVersion, matched.qrSecretSeed);
        if (expected !== raw.trim()) {
          matched = undefined;
        }
      }
    } else {
      matched = students.find(
        (s) => s.linkCode.toUpperCase() === raw.trim().toUpperCase() || s.cedulaEscolar.toUpperCase() === raw.trim().toUpperCase()
      );
    }

    if (!matched) {
      playScannerBeep(false, soundEnabled);
      setStatusMessage('QR inválido o pertenece a una versión de carnet anulada.');
      return;
    }

    setAttendanceStatusMap((prev) => ({ ...prev, [matched!.id]: 'presente' }));
    const res = await recordAttendanceEvent({
      schoolId: school.id,
      student: matched,
      eventType: 'presente_clase',
      source: 'profesor_qr',
      recordedByUid: profile.uid,
      recordedByName: profile.displayName,
      subjectName: selectedSubject,
    });
    playScannerBeep(true, soundEnabled);
    setStatusMessage(
      `${matched.firstName} ${matched.lastName} marcado PRESENTE en ${selectedSubject} (${formatNowHHMM()})${
        res.offlineQueued ? ' [Cola Offline]' : ''
      }.`
    );
  };

  const handleSendAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!alertStudent || !selectedCategory) return;
    setSendingAlert(true);
    setAlertFeedback(null);
    try {
      const res = await dispatchAlertIncident({
        schoolId: school.id,
        schoolName: school.name,
        schoolWhatsapp: school.whatsapp,
        student: alertStudent,
        category: selectedCategory,
        reportedByUid: profile.uid,
        reportedByName: profile.displayName,
        reportedByRole: 'profesor',
        classroomName: currentSalon?.classroomName || selectedSubject,
        description: alertDescription,
        medicalSnapshotShown: selectedGroup === 'medico' && Boolean(medicalSheetForAlert),
        parentPhoneFallback: medicalSheetForAlert?.emergencyContactPhone,
      });
      playAlertSound(selectedCategory.soundLevel, soundEnabled);
      setAlertFeedback({
        text: res.offlineQueued
          ? 'Sin señal 3G/4G: Alerta guardada en cola prioritaria y se enviará al reconectar.'
          : `Alerta temprana "${selectedCategory.name}" despachada a las ${formatNowHHMM()} con respaldo WhatsApp a los ${selectedCategory.escalationMinutes} min.`,
        whatsappUrl: res.whatsappUrl,
      });
      setAlertDescription('');
    } finally {
      setSendingAlert(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold">Terminal Docente — Pase de Lista y Alerta Temprana</h2>
            <p className="text-xs text-[var(--ve-text-muted)]">
              Registra asistencia en segundos y dispara alertas con ficha médica en 1 toque.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[var(--ve-surface-alt)]">
              <button
                type="button"
                onClick={() => setTerminalTab('asistencia')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  terminalTab === 'asistencia' ? 'bg-[var(--ve-primary)] text-white' : 'text-[var(--ve-text-muted)]'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                Asistencia y Alertas
              </button>
              <button
                type="button"
                onClick={() => setTerminalTab('notas')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  terminalTab === 'notas' ? 'bg-[var(--ve-primary)] text-white' : 'text-[var(--ve-text-muted)]'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                Notas y Evaluaciones
              </button>
            </div>

            {terminalTab === 'asistencia' && (
              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[var(--ve-surface-alt)]">
                <button
                  type="button"
                  onClick={() => setAttendanceMode('checklist')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    attendanceMode === 'checklist' ? 'bg-[var(--ve-surface)] shadow-xs' : 'text-[var(--ve-text-muted)]'
                  }`}
                >
                  Lista Rápida
                </button>
                <button
                  type="button"
                  onClick={() => setAttendanceMode('qr')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    attendanceMode === 'qr' ? 'bg-[var(--ve-surface)] shadow-xs' : 'text-[var(--ve-text-muted)]'
                  }`}
                >
                  <QrCode className="w-3.5 h-3.5" />
                  QR
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Salón / Sección</label>
            <select
              value={selectedSalonId}
              onChange={(e) => setSelectedSalonId(e.target.value)}
              className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-sm"
            >
              <option value="">Todos los salones ({students.length})</option>
              {activeSalons.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.grade} {s.section} · {s.classroomName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Materia / Bloque</label>
            <input
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-sm"
            />
          </div>
          {terminalTab === 'asistencia' && (
            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={handleMarkAllPresent}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface-alt)] px-3 py-2 text-xs font-semibold hover:opacity-85 cursor-pointer"
              >
                <CheckCheck className="w-4 h-4 text-emerald-600" />
                Todos Presentes
              </button>
              <button
                type="button"
                onClick={handleSaveClassAttendance}
                disabled={savingBatch}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--ve-primary)] px-3 py-2 text-xs font-semibold text-white hover:opacity-90 cursor-pointer disabled:opacity-50"
              >
                <Check className="w-4 h-4" />
                {savingBatch ? 'Guardando...' : 'Guardar Bloque'}
              </button>
            </div>
          )}
        </div>

        {terminalTab === 'asistencia' && (
          <label className="inline-flex items-center gap-2 text-xs text-[var(--ve-text-muted)] cursor-pointer">
            <input
              type="checkbox"
              checked={notifyAbsenceAlert}
              onChange={(e) => setNotifyAbsenceAlert(e.target.checked)}
              className="h-4 w-4 accent-[var(--ve-primary)] cursor-pointer"
            />
            <span>
              Enviar alerta temprana automática al representante si marco a un alumno <strong>Ausente</strong> o <strong>Tarde</strong> al guardar el bloque.
            </span>
          </label>
        )}

        {terminalTab === 'asistencia' && statusMessage && (
          <div className="rounded-xl border border-emerald-300 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            {statusMessage}
          </div>
        )}

        {terminalTab === 'asistencia' && attendanceMode === 'qr' && (
          <div className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-4">
            <QrScannerWidget
              onScan={handleTeacherQrScan}
              placeholder="Escanea carnet QR o escribe cédula / código vínculo..."
              submitLabel="Marcar Presente"
            />
          </div>
        )}
      </div>

      {terminalTab === 'notas' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const target = salonStudents.find((s) => s.id === gradeStudentId) || salonStudents[0];
              if (!target) return;
              setGradeSaving(true);
              setGradeFeedback('');
              try {
                await saveGradeRecord(school.id, {
                  student: target,
                  subjectName: selectedSubject || 'Bloque General',
                  lapso: gradeLapso,
                  evalTitle: gradeEvalTitle,
                  scaleType: gradeScale,
                  numericScore: gradeScale === 'numerica_20' ? gradeNumeric : undefined,
                  literalScore: gradeScale === 'literal_ae' ? gradeLiteral : undefined,
                  observation: gradeObs,
                  recordedByUid: profile.uid,
                  recordedByName: profile.displayName,
                });
                playScannerBeep(true, soundEnabled);
                setGradeFeedback(`Nota publicada en el boletín de ${target.firstName} ${target.lastName}.`);
                setGradeObs('');
              } finally {
                setGradeSaving(false);
              }
            }}
            className="lg:col-span-5 rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-3"
          >
            <h3 className="text-base font-extrabold flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-[var(--ve-primary)]" />
              Cargar Calificación (Visible al Representante)
            </h3>
            {gradeFeedback && (
              <p className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 p-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                {gradeFeedback}
              </p>
            )}
            <div>
              <label className="block text-xs font-semibold mb-1">Estudiante</label>
              <select
                value={gradeStudentId || salonStudents[0]?.id || ''}
                onChange={(e) => setGradeStudentId(e.target.value)}
                className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-sm"
              >
                {salonStudents.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.firstName} {st.lastName} ({st.gradeLabel} {st.sectionLabel})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold mb-1">Lapso</label>
                <select
                  value={gradeLapso}
                  onChange={(e) => setGradeLapso(e.target.value as GradeRecord['lapso'])}
                  className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs font-semibold"
                >
                  <option value="1er Lapso">1er Lapso</option>
                  <option value="2do Lapso">2do Lapso</option>
                  <option value="3er Lapso">3er Lapso</option>
                  <option value="Final">Boletín Final</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Escala (Venezuela)</label>
                <select
                  value={gradeScale}
                  onChange={(e) => setGradeScale(e.target.value as GradeRecord['scaleType'])}
                  className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs font-semibold"
                >
                  <option value="numerica_20">Numérica (01 - 20 pts)</option>
                  <option value="literal_ae">Literal (A - E Primaria)</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block text-xs font-semibold mb-1">Evaluación / Actividad</label>
                <input
                  required
                  value={gradeEvalTitle}
                  onChange={(e) => setGradeEvalTitle(e.target.value)}
                  placeholder="Ej: Taller de Fracciones"
                  className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Nota</label>
                {gradeScale === 'numerica_20' ? (
                  <input
                    type="number"
                    min={0}
                    max={20}
                    step={0.5}
                    value={gradeNumeric}
                    onChange={(e) => setGradeNumeric(Number(e.target.value))}
                    className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-sm font-mono-tabular font-bold"
                  />
                ) : (
                  <select
                    value={gradeLiteral}
                    onChange={(e) => setGradeLiteral(e.target.value as NonNullable<GradeRecord['literalScore']>)}
                    className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-sm font-bold"
                  >
                    <option value="A">A</option>
                    <option value="B">B</option>
                    <option value="C">C</option>
                    <option value="D">D</option>
                    <option value="E">E</option>
                  </select>
                )}
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Observación pedagógica (opcional)</label>
              <textarea
                rows={2}
                value={gradeObs}
                onChange={(e) => setGradeObs(e.target.value)}
                placeholder="Ej: Excelente análisis en laboratorio..."
                className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={gradeSaving || salonStudents.length === 0}
              className="w-full rounded-xl bg-[var(--ve-primary)] py-2.5 text-sm font-bold text-white cursor-pointer disabled:opacity-50"
            >
              {gradeSaving ? 'Publicando...' : 'Publicar Nota al Boletín'}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-3">
            <h3 className="text-base font-extrabold">
              Notas Registradas en el Plantel ({grades.filter((g) => !selectedSalonId || g.salonId === selectedSalonId).length})
            </h3>
            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {grades
                .filter((g) => !selectedSalonId || g.salonId === selectedSalonId)
                .map((g) => (
                  <div
                    key={g.id}
                    className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-3.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-extrabold text-sm">{g.studentName}</p>
                      <p className="text-[var(--ve-text-muted)]">
                        {g.subjectName} · {g.lapso} · {g.evalTitle}
                      </p>
                      {g.observation && <p className="italic text-[var(--ve-text-muted)]">{g.observation}</p>}
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right font-mono-tabular">
                        <p className="text-lg font-extrabold text-[var(--ve-primary)]">
                          {g.scaleType === 'literal_ae' ? g.literalScore : `${g.numericScore}/20`}
                        </p>
                        <p className="text-[11px] text-[var(--ve-text-muted)]">{formatDateFriendlyVE(g.dateYYYYMMDD)}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteGradeRecord(school.id, g.id)}
                        title="Eliminar registro"
                        className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {terminalTab === 'asistencia' && (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {salonStudents.map((st) => {
          const stState = attendanceStatusMap[st.id] ?? 'presente';
          const med = medicalSheets[st.id];
          const hasAllergies = Boolean(med && (med.allergies.length > 0 || med.conditions.length > 0));
          return (
            <div
              key={st.id}
              className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-4 flex flex-col justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold">
                      {st.firstName} {st.lastName}
                    </h3>
                    <p className="text-xs text-[var(--ve-text-muted)] font-mono-tabular">
                      {st.gradeLabel} {st.sectionLabel} · {st.cedulaEscolar}
                    </p>
                  </div>
                  {hasAllergies && (
                    <span
                      title={`Condición médica registrada: ${[...med.allergies, ...med.conditions].join(', ')}`}
                      className="text-red-600 dark:text-red-400"
                    >
                      <HeartPulse className="w-4 h-4" />
                    </span>
                  )}
                </div>

                {st.academicStatus === 'reposo' && (
                  <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                    Estado: En reposo médico
                  </p>
                )}
              </div>

              <div className="space-y-2 pt-2 border-t border-[var(--ve-border)]">
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'presente', label: 'Presente', activeClass: 'bg-emerald-600 text-white' },
                      { id: 'tarde', label: 'Tarde', activeClass: 'bg-amber-600 text-white' },
                      { id: 'ausente', label: 'Ausente', activeClass: 'bg-slate-700 text-white' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAttendanceStatusMap((prev) => ({ ...prev, [st.id]: opt.id }))}
                      className={`rounded-xl py-2 text-xs font-bold transition-colors cursor-pointer ${
                        stState === opt.id
                          ? opt.activeClass
                          : 'bg-[var(--ve-surface-alt)] text-[var(--ve-text-muted)] hover:text-[var(--ve-text)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAlertStudent(st);
                    setSelectedGroup('medico');
                    setAlertFeedback(null);
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 px-3 py-2 text-xs font-bold text-white hover:bg-red-700 transition-colors cursor-pointer"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Incidencia / Alerta en 1 Toque
                </button>
              </div>
            </div>
          );
        })}
      </div>
      )}

      {/* Modal de Alerta Temprana + Ficha Médica en 1 Toque */}
      {alertStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-6 space-y-5 my-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-red-600 dark:text-red-400">
                  Despacho de Alerta Temprana · {formatNowHHMM()}
                </p>
                <h3 className="text-xl font-bold mt-0.5">
                  {alertStudent.firstName} {alertStudent.lastName}
                </h3>
                <p className="text-xs text-[var(--ve-text-muted)]">
                  {alertStudent.gradeLabel} {alertStudent.sectionLabel} · Cédula {alertStudent.cedulaEscolar}
                </p>
              </div>
              <button
                onClick={() => setAlertStudent(null)}
                className="p-2 rounded-lg hover:bg-[var(--ve-surface-alt)] cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Ficha Médica Instantánea en 1 Toque cuando hay datos o alerta médica */}
            {medicalSheetForAlert && (selectedGroup === 'medico' || medicalSheetForAlert.visibleToTeachers) && (
              <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-red-700 dark:text-red-300 font-bold text-sm">
                    <HeartPulse className="w-4 h-4" />
                    Ficha Médica de Emergencia (1 Toque)
                  </div>
                  <span className="font-mono-tabular text-sm font-extrabold text-red-700 dark:text-red-300">
                    Sangre: {medicalSheetForAlert.bloodType || 'N/D'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <p>
                    <strong>Alergias:</strong>{' '}
                    {medicalSheetForAlert.allergies.length > 0
                      ? medicalSheetForAlert.allergies.join(', ')
                      : 'Ninguna reportada'}
                  </p>
                  <p>
                    <strong>Condiciones:</strong>{' '}
                    {medicalSheetForAlert.conditions.length > 0
                      ? medicalSheetForAlert.conditions.join(', ')
                      : 'Sin condiciones crónicas'}
                  </p>
                  <p>
                    <strong>Medicamentos:</strong>{' '}
                    {medicalSheetForAlert.medications.length > 0
                      ? medicalSheetForAlert.medications.join(', ')
                      : 'Ninguno'}
                  </p>
                  <p>
                    <strong>Autorizaciones:</strong>{' '}
                    {medicalSheetForAlert.allowFirstAid ? 'Primeros auxilios Sí' : 'Sin auxilios'} ·{' '}
                    {medicalSheetForAlert.allowHospitalTransfer ? `Traslado a ${medicalSheetForAlert.preferredClinic || 'clínica'}` : 'Solo espera de padres'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {medicalSheetForAlert.pediatricianPhone && (
                    <a
                      href={`tel:${medicalSheetForAlert.pediatricianPhone}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-slate-900 border border-red-200 dark:border-red-800 px-3 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      Pediatra: {medicalSheetForAlert.pediatricianName} ({medicalSheetForAlert.pediatricianPhone})
                    </a>
                  )}
                  {medicalSheetForAlert.emergencyContactPhone && (
                    <a
                      href={`tel:${medicalSheetForAlert.emergencyContactPhone}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-slate-900 border border-red-200 dark:border-red-800 px-3 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      Alterno: {medicalSheetForAlert.emergencyContactName} ({medicalSheetForAlert.emergencyContactPhone})
                    </a>
                  )}
                </div>
              </div>
            )}

            <form onSubmit={handleSendAlert} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1.5">Grupo de Incidente / Alerta</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(Object.keys(INCIDENT_GROUP_META) as IncidentGroup[]).map((grp) => (
                    <button
                      type="button"
                      key={grp}
                      onClick={() => {
                        setSelectedGroup(grp);
                        setSelectedCategoryId('');
                      }}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold text-left transition-colors cursor-pointer ${
                        selectedGroup === grp
                          ? 'border-[var(--ve-primary)] bg-[var(--ve-primary)] text-white'
                          : 'border-[var(--ve-border)] bg-[var(--ve-bg)] text-[var(--ve-text)]'
                      }`}
                    >
                      {INCIDENT_GROUP_META[grp].label.split('—')[1]?.trim() || grp}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">Categoría Específica</label>
                <select
                  value={selectedCategory?.id || ''}
                  onChange={(e) => setSelectedCategoryId(e.target.value)}
                  className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3.5 py-2.5 text-sm"
                >
                  {activeCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name} ({cat.soundLevel === 'fuerte' ? 'Alarma Fuerte' : cat.soundLevel === 'normal' ? 'Aviso Normal' : 'Silencioso'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">Descripción breve para el representante</label>
                <textarea
                  rows={2}
                  value={alertDescription}
                  onChange={(e) => setAlertDescription(e.target.value)}
                  placeholder="Ej: Presentó fiebre alta durante educación física, trasladado a enfermería."
                  className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3.5 py-2 text-sm"
                />
              </div>

              {alertFeedback && (
                <div className="rounded-xl border border-emerald-300 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 p-3.5 space-y-2 text-xs">
                  <p className="font-semibold text-emerald-800 dark:text-emerald-300">{alertFeedback.text}</p>
                  {alertFeedback.whatsappUrl && (
                    <a
                      href={alertFeedback.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Abrir Respaldo WhatsApp Directo
                    </a>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAlertStudent(null)}
                  className="rounded-xl border border-[var(--ve-border)] px-4 py-2.5 text-sm font-semibold cursor-pointer"
                >
                  Cerrar
                </button>
                <button
                  type="submit"
                  disabled={sendingAlert || !selectedCategory}
                  className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-700 cursor-pointer disabled:opacity-50"
                >
                  <AlertTriangle className="w-4 h-4" />
                  {sendingAlert ? 'Enviando...' : 'Disparar Alerta Ahora'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
