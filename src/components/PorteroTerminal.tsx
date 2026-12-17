import React, { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Maximize2, Minimize2, ShieldAlert, XCircle } from 'lucide-react';
import { recordAttendanceEvent, validateAndUsePickupCode } from '../lib/schoolService';
import { playScannerBeep } from '../lib/soundAlerts';
import { computeQrToken, formatNowHHMM, parseQrPayload } from '../lib/timeAndFormat';
import { AttendanceRecord, School, Student, UserProfile } from '../types/domain';
import { QrScannerWidget } from './QrScannerWidget';

interface ScanResult {
  status: 'ok' | 'warning' | 'error';
  title: string;
  subtitle: string;
  detail: string;
  timeHHMM: string;
  morosoNote?: string;
}

export const PorteroTerminal: React.FC<{
  school: School;
  profile: UserProfile;
  students: Student[];
  todayAttendance: AttendanceRecord[];
  soundEnabled: boolean;
}> = ({ school, profile, students, todayAttendance, soundEnabled }) => {
  const [kioskMode, setKioskMode] = useState(Boolean(school.porteroKioskMode));
  const [autoResetSec, setAutoResetSec] = useState<number>(school.porteroAutoResetSec || 5);
  const [lastResult, setLastResult] = useState<ScanResult | null>(null);
  const [countdown, setCountdown] = useState<number>(0);

  useEffect(() => {
    if (!lastResult) return;
    setCountdown(autoResetSec);
    const interval = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          setLastResult(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [lastResult, autoResetSec]);

  const handleScan = async (raw: string) => {
    const nowHHMM = formatNowHHMM();
    const parsed = parseQrPayload(raw);

    // 1. Check Pickup Authorization QR / Code (VE-XXX-YYY or VERET|...)
    if (parsed.kind === 'pickup_code' && parsed.pickupCode) {
      const pickup = await validateAndUsePickupCode(school.id, parsed.pickupCode, profile.uid);
      if (!pickup) {
        playScannerBeep(false, soundEnabled);
        setLastResult({
          status: 'error',
          title: 'Código de Retiro Inválido o Ya Utilizado',
          subtitle: `Código consultado: ${parsed.pickupCode}`,
          detail: 'Solicite al representante emitir una nueva autorización temporal desde su app.',
          timeHHMM: nowHHMM,
        });
        return;
      }

      const student = students.find((s) => s.id === pickup.studentId);
      if (student) {
        await recordAttendanceEvent({
          schoolId: school.id,
          student,
          eventType: 'salida_plantel',
          source: 'portero_qr',
          recordedByUid: profile.uid,
          recordedByName: profile.displayName,
          observation: `Retiro autorizado (${pickup.code}) por ${pickup.authorizedPersonName} (${pickup.relationship})`,
        });
      }

      playScannerBeep(true, soundEnabled);
      setLastResult({
        status: 'ok',
        title: `Retiro Autorizado — ${pickup.studentName}`,
        subtitle: `Retira: ${pickup.authorizedPersonName} (${pickup.authorizedPersonCedula}) · ${pickup.relationship}`,
        detail: `Código ${pickup.code} consumido (uso único). Representantes notificados.`,
        timeHHMM: nowHHMM,
      });
      return;
    }

    // 2. Check Student Carnet QR or LinkCode / Cédula
    let matched: Student | undefined;
    if (parsed.kind === 'student_qr' && parsed.studentId) {
      matched = students.find((s) => s.id === parsed.studentId && s.schoolId === school.id);
      if (matched) {
        const expected = computeQrToken(school.id, matched.id, matched.qrVersion, matched.qrSecretSeed);
        if (expected !== raw.trim()) {
          playScannerBeep(false, soundEnabled);
          setLastResult({
            status: 'error',
            title: 'Carnet Anulado o Firma QR Inválida',
            subtitle: 'Versión de QR desactualizada',
            detail: 'Este carnet fue reemplazado por extravío o pertenece a otra institución.',
            timeHHMM: nowHHMM,
          });
          return;
        }
      }
    } else {
      const clean = raw.trim().toUpperCase();
      matched = students.find(
        (s) => s.linkCode.toUpperCase() === clean || s.cedulaEscolar.toUpperCase() === clean
      );
    }

    if (!matched) {
      playScannerBeep(false, soundEnabled);
      setLastResult({
        status: 'error',
        title: 'Código QR No Reconocido',
        subtitle: 'Regla de portería activa',
        detail:
          school.porteroQrUnknownRule === 'bloquear'
            ? 'Acceso bloqueado hasta verificación en secretaría.'
            : 'Registre incidencia manual si el alumno olvidó su carnet.',
        timeHHMM: nowHHMM,
      });
      return;
    }

    if (matched.academicStatus === 'suspendido' || matched.academicStatus === 'historico') {
      playScannerBeep(false, soundEnabled);
      setLastResult({
        status: 'error',
        title: `${matched.firstName} ${matched.lastName} — ${matched.academicStatus.toUpperCase()}`,
        subtitle: `${matched.gradeLabel} ${matched.sectionLabel}`,
        detail: 'Dirigir al representante o alumno a Dirección antes del ingreso.',
        timeHHMM: nowHHMM,
      });
      return;
    }

    // Auto-determine Entrada vs Salida from last log today
    const studentLogsToday = todayAttendance.filter(
      (a) =>
        a.studentId === matched!.id &&
        (a.eventType === 'entrada_plantel' || a.eventType === 'salida_plantel')
    );
    const lastLog = studentLogsToday[0];
    const nextEvent: AttendanceRecord['eventType'] =
      lastLog?.eventType === 'entrada_plantel' ? 'salida_plantel' : 'entrada_plantel';

    const res = await recordAttendanceEvent({
      schoolId: school.id,
      student: matched,
      eventType: nextEvent,
      source: 'portero_qr',
      recordedByUid: profile.uid,
      recordedByName: profile.displayName,
    });

    // Regla LOPNNA: Jamás se bloquea entrada por morosidad
    const hasRestWarning = matched.academicStatus === 'reposo';
    playScannerBeep(true, soundEnabled);
    setLastResult({
      status: hasRestWarning ? 'warning' : 'ok',
      title: `${nextEvent === 'entrada_plantel' ? 'ENTRADA REGISTRADA' : 'SALIDA REGISTRADA'} — ${matched.firstName} ${matched.lastName}`,
      subtitle: `${matched.gradeLabel} ${matched.sectionLabel} · ${matched.cedulaEscolar}`,
      detail: `${res.offlineQueued ? 'Guardado en cola offline 3G/4G.' : 'Notificación despachada a representantes.'}${
        hasRestWarning ? ' Atención: Alumno figura en reposo médico.' : ''
      }`,
      timeHHMM: nowHHMM,
      morosoNote:
        matched.financialStatus === 'moroso' && school.notifyMorosoOnEntry
          ? 'Nota administrativa interna: mensualidad pendiente (ingreso permitido por ley).'
          : undefined,
    });
  };

  return (
    <div className={`${kioskMode ? 'fixed inset-0 z-50 bg-[var(--ve-bg)] p-6 overflow-y-auto' : 'space-y-6'}`}>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold">Portería Autónoma — Escáner QR y Retiro Seguro</h2>
            <p className="text-xs text-[var(--ve-text-muted)]">
              El sistema deduce entrada o salida automáticamente y valida códigos únicos de retiro.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={autoResetSec}
              onChange={(e) => setAutoResetSec(Number(e.target.value))}
              aria-label="Tiempo de auto-limpieza"
              className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3 py-2 text-xs font-semibold font-mono-tabular"
            >
              <option value={3}>Auto-limpiar: 3s</option>
              <option value={5}>Auto-limpiar: 5s</option>
              <option value={10}>Auto-limpiar: 10s</option>
            </select>
            <button
              type="button"
              onClick={() => setKioskMode((k) => !k)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface-alt)] px-3.5 py-2 text-xs font-semibold cursor-pointer"
            >
              {kioskMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              {kioskMode ? 'Salir Kiosco' : 'Modo Kiosco'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-6 rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-4">
            <QrScannerWidget
              onScan={handleScan}
              placeholder="Escriba código vínculo (DEMO-100), cédula o retiro (VE-XXX-YYY)..."
              submitLabel="Escanear"
            />
            <div className="pt-2 border-t border-[var(--ve-border)]">
              <p className="text-xs font-semibold text-[var(--ve-text-muted)] mb-2">
                Acceso rápido de demostración (1 toque):
              </p>
              <div className="flex flex-wrap gap-2">
                {students.slice(0, 4).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => handleScan(st.linkCode)}
                    className="rounded-lg border border-[var(--ve-border)] bg-[var(--ve-bg)] px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--ve-surface-alt)] cursor-pointer"
                  >
                    {st.firstName} {st.lastName.split(' ')[0]} ({st.linkCode})
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-6 flex flex-col justify-center min-h-[260px]">
            {!lastResult ? (
              <div className="text-center space-y-2 py-8">
                <KeyRound className="w-10 h-10 mx-auto text-[var(--ve-primary)] opacity-70" />
                <p className="text-base font-bold">Listo para escanear carnet o retiro QR</p>
                <p className="text-xs text-[var(--ve-text-muted)]">
                  Cero clics adicionales: al leer el código se registra al instante en formato HH:MM.
                </p>
              </div>
            ) : (
              <div
                className={`rounded-xl p-5 space-y-3 border ${
                  lastResult.status === 'ok'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                    : lastResult.status === 'warning'
                    ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                    : 'bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-800 text-red-900 dark:text-red-200'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    {lastResult.status === 'ok' ? (
                      <CheckCircle2 className="w-7 h-7 text-emerald-600 shrink-0" />
                    ) : lastResult.status === 'warning' ? (
                      <ShieldAlert className="w-7 h-7 text-amber-600 shrink-0" />
                    ) : (
                      <XCircle className="w-7 h-7 text-red-600 shrink-0" />
                    )}
                    <div>
                      <h3 className="text-base font-extrabold">{lastResult.title}</h3>
                      <p className="text-xs font-semibold opacity-80">{lastResult.subtitle}</p>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-lg font-extrabold">{lastResult.timeHHMM}</span>
                </div>
                <p className="text-sm">{lastResult.detail}</p>
                {lastResult.morosoNote && (
                  <p className="text-xs font-semibold bg-white/60 dark:bg-black/30 rounded-lg p-2">
                    {lastResult.morosoNote}
                  </p>
                )}
                <p className="text-xs opacity-75 font-mono-tabular">
                  Limpiando pantalla en {countdown}s...
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
