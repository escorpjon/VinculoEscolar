import React, { useState } from 'react';
import {
  BellRing,
  BookOpen,
  Building2,
  Bus,
  CheckCircle2,
  ChevronDown,
  Film,
  GraduationCap,
  KeyRound,
  Lock,
  LogIn,
  QrCode,
  Scale,
  ShieldCheck,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { VENEZUELA_STATES } from '../data/incidentCatalog';
import { signInWithGoogle } from '../lib/firebase';
import {
  createSchoolWithSeed,
  lookupSchoolByCode,
  requestParentLinkByCode,
  updateUserPreferences,
} from '../lib/schoolService';
import { ParentLink, School, UserProfile } from '../types/domain';
import { ExplainerVideoModal, ExplainerVideoPlayer } from './ExplainerVideoPlayer';
import { LegalTab } from './LegalSupportAndManuals';

const LOGO_URL = '/src/assets/images/vinculo_logo_1797451878922.jpg';
const HERO_URL = '/src/assets/images/hero_campus_banner_1797451879503.jpg';

const LANDING_FAQS = [
  {
    q: '¿Los estudiantes necesitan teléfono o instalar la aplicación?',
    a: 'No. Los alumnos nunca usan ni instalan la app. Cada estudiante recibe un Carnet QR impreso (o su código de vínculo) con el que portería y docentes registran entradas, salidas y novedades en un segundo.',
  },
  {
    q: '¿Un padre puede ver datos de hijos de otras familias?',
    a: 'Jamás. Cada representante inicia sesión con su cuenta independiente y solo accede a los expedientes, notas, alertas y fichas médicas de sus propios hijos aprobados por el plantel.',
  },
  {
    q: '¿Cómo llegan las alertas críticas si el colegio tiene señal 3G/4G intermitente?',
    a: 'El sistema guarda los eventos en cola local offline-first y los sincroniza al volver la conexión. Si un padre no confirma lectura en 3 minutos, se habilita el respaldo inmediato por WhatsApp.',
  },
  {
    q: '¿Qué pasa si un representante tiene cuotas pendientes en la mensualidad?',
    a: 'En cumplimiento estricto de la LOPNNA, el sistema nunca bloquea el ingreso físico del estudiante al plantel; la administración gestiona cuotas y estados en USD / Bs BCV de forma privada.',
  },
];

export const LoginLandingView: React.FC<{
  onShareClick: () => void;
  onOpenManuals: () => void;
  onOpenLegal: (tab: LegalTab) => void;
}> = ({ onShareClick, onOpenManuals, onOpenLegal }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const handleLogin = async () => {
    setLoading(true);
    setError('');
    try {
      await signInWithGoogle();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo iniciar sesión con Google.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--ve-bg)] text-[var(--ve-text)]">
      <header className="sticky top-0 z-30 bg-[var(--ve-surface)]/95 backdrop-blur-sm border-b border-[var(--ve-border)]">
        <div className="max-w-7xl mx-auto px-6 py-3.5 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
            <img
              src={LOGO_URL}
              alt="Logotipo VínculoEscolar"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-xl object-cover border border-[var(--ve-border)]"
            />
            <div>
              <span className="text-lg font-extrabold tracking-tight text-[var(--ve-primary)] block leading-none">
                VínculoEscolar
              </span>
              <span className="text-[11px] text-[var(--ve-text-muted)]">Venezuela · Multi-Plantel</span>
            </div>
          </div>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[var(--ve-text-muted)]">
            <a href="#portales" className="hover:text-[var(--ve-text)] whitespace-nowrap shrink-0">
              4 Portales
            </a>
            <button
              type="button"
              onClick={onOpenManuals}
              className="hover:text-[var(--ve-text)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Cómo Usar (Guía)
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('lopnna')}
              className="hover:text-[var(--ve-text)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Privacidad LOPNNA
            </button>
            <button
              type="button"
              onClick={onShareClick}
              className="hover:text-[var(--ve-text)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Compartir
            </button>
          </nav>

          <button
            onClick={handleLogin}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--ve-primary)] px-4 py-2.5 text-xs font-semibold text-white hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <LogIn className="w-4 h-4" />
            {loading ? 'Conectando...' : 'Iniciar Sesión'}
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-10 space-y-16">
        {/* HERO SECTION */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6 py-2">
            <p className="text-xs font-bold tracking-wide text-[var(--ve-primary)]">
              Diseñado para Colegios, Preescolares, Liceos y Transporte en Venezuela
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight text-balance">
              Alertas tempranas, QR en portería y boletines en tiempo real.
            </h1>
            <p className="text-base text-[var(--ve-text-muted)] leading-relaxed max-w-xl">
              Conecta la dirección, los docentes, la portería y las familias en un solo sistema privado:
              control de entradas y retiros por QR sin teléfonos para alumnos, ficha médica de emergencia
              en 1 toque, notas por lapso y respaldo por WhatsApp en 3 minutos.
            </p>

            {error && (
              <div className="rounded-xl border border-red-300 bg-red-50 dark:bg-red-950/40 dark:border-red-900 p-3 text-sm text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={handleLogin}
                disabled={loading}
                className="inline-flex items-center gap-2.5 rounded-xl bg-[var(--ve-primary)] px-6 py-3.5 text-sm font-bold text-white hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-60"
              >
                <LogIn className="w-4 h-4" />
                {loading ? 'Abriendo acceso seguro...' : 'Ingresar con Google (Padre o Colegio)'}
              </button>
              <button
                type="button"
                onClick={onOpenManuals}
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface)] px-5 py-3.5 text-sm font-semibold hover:bg-[var(--ve-surface-alt)] transition-colors cursor-pointer"
              >
                <BookOpen className="w-4 h-4 text-[var(--ve-primary)]" />
                Manual de Uso
              </button>
              <a
                href="#video-guia"
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface)] px-4 py-3.5 text-sm font-semibold hover:bg-[var(--ve-surface-alt)] transition-colors"
              >
                <Film className="w-4 h-4 text-amber-600" />
                Video Guía
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-5 text-xs text-[var(--ve-text-muted)] pt-1">
              <span>• Cuentas independientes por usuario</span>
              <span>• Cumplimiento LOPNNA</span>
              <span>• Funciona como App PWA Offline</span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[300px] lg:min-h-[420px] rounded-2xl overflow-hidden border border-[var(--ve-border)] bg-[var(--ve-surface)]">
              <img
                src={HERO_URL}
                alt="Plantel escolar moderno en Venezuela"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent flex flex-col justify-end p-6 text-white">
                <p className="text-xs font-medium text-white/85">
                  Aislamiento Multi-Plantel · 52 Categorías Médicas y Disciplinarias · Tasa BCV
                </p>
                <p className="text-lg font-bold mt-1">
                  De la puerta del plantel hasta el teléfono de mamá o papá en segundos.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 4 PORTALES ESPECIALIZADOS */}
        <section id="portales" className="space-y-6">
          <div className="max-w-2xl space-y-1.5">
            <p className="text-xs font-bold text-[var(--ve-primary)]">Ecosistema Completo en 4 Terminales</p>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Cada miembro del plantel tiene exactamente las herramientas que necesita
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-2.5">
              <Building2 className="w-6 h-6 text-[var(--ve-primary)]" />
              <h3 className="text-base font-extrabold">Panel Directivo</h3>
              <p className="text-xs text-[var(--ve-text-muted)] leading-relaxed">
                Matrícula masiva por Excel, carnets QR imprimibles, 52 categorías de alerta, invitación de docentes por Gmail, cuotas USD/Bs y respaldos JSON.
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-2.5">
              <GraduationCap className="w-6 h-6 text-emerald-600" />
              <h3 className="text-base font-extrabold">Terminal Docente</h3>
              <p className="text-xs text-[var(--ve-text-muted)] leading-relaxed">
                Pase de lista en 3 segundos, ficha médica de emergencia en 1 toque antes de alertar y carga directa de calificaciones numéricas (01–20) o literales (A–E).
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-2.5">
              <QrCode className="w-6 h-6 text-amber-600" />
              <h3 className="text-base font-extrabold">Portería QR Autónoma</h3>
              <p className="text-xs text-[var(--ve-text-muted)] leading-relaxed">
                Modo kiosco para tablet o celular que deduce entradas y salidas al escanear el carnet y valida códigos únicos VE-XXX-YYY de retiro por terceros.
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-2.5">
              <Users className="w-6 h-6 text-red-600" />
              <h3 className="text-base font-extrabold">Portal Familiar Privado</h3>
              <p className="text-xs text-[var(--ve-text-muted)] leading-relaxed">
                Alertas sonoras con acuse de lectura, boletín de notas imprimible, horarios, ficha médica editable, permisos de tardanza, PIN familiar y pases de retiro.
              </p>
            </div>
          </div>
        </section>

        {/* VIDEO COMERCIAL (40s · VOZ LATINA Y MÚSICA SUAVE) */}
        <section id="video-guia" className="space-y-4">
          <div className="max-w-2xl space-y-1">
            <p className="text-xs font-bold text-[var(--ve-primary)]">Video Comercial de 40 Segundos · Voz Latina y Música Relajante</p>
            <h2 className="text-2xl font-extrabold tracking-tight">
              Tranquilidad real para madres, padres y colegios
            </h2>
            <p className="text-sm text-[var(--ve-text-muted)]">
              Mira en 40 segundos sin pausas cómo funciona desde la instalación en el celular hasta notas, horarios con profesores, alertas y retiro seguro con QR.
            </p>
          </div>
          <ExplainerVideoPlayer />
        </section>

        {/* COMPARATIVA WHATSAPP VS VINCULOESCOLAR */}
        <section className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-6 sm:p-8 space-y-6">
          <div className="max-w-2xl space-y-1">
            <h2 className="text-2xl font-extrabold tracking-tight">
              ¿Por qué reemplazar los grupos informales de WhatsApp?
            </h2>
            <p className="text-sm text-[var(--ve-text-muted)]">
              Orden institucional, trazabilidad legal y cero exposición de datos personales de familias o menores.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/40 dark:bg-red-950/20 p-5 space-y-3">
              <p className="font-extrabold text-red-700 dark:text-red-400">Grupos de WhatsApp Tradicionales</p>
              <ul className="space-y-2 text-xs text-[var(--ve-text-muted)]">
                <li className="flex items-start gap-2">
                  <XCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                  Números privados de padres y docentes expuestos a todo el salón.
                </li>
                <li className="flex items-start gap-2">
                  <XCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                  Las emergencias médicas se pierden entre cientos de mensajes diarios.
                </li>
                <li className="flex items-start gap-2">
                  <XCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                  Sin registro de quién autorizó un retiro ni acuse formal de lectura.
                </li>
              </ul>
            </div>

            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 p-5 space-y-3">
              <p className="font-extrabold text-emerald-700 dark:text-emerald-400">Con VínculoEscolar</p>
              <ul className="space-y-2 text-xs text-[var(--ve-text-muted)]">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  Privacidad absoluta: cada padre solo ve los datos, alertas y boletín de sus hijos.
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  Alarma sonora diferenciada con respaldo automático por WhatsApp si no responde en 3 min.
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  Historial inalterable de entradas QR, retiros verificados, notas y asistencia.
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* CASOS DE USO + FAQ */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 space-y-4">
            <h2 className="text-xl font-extrabold">Adaptado a cada nivel educativo</h2>
            <div className="space-y-3 text-xs">
              <div className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-4 flex items-start gap-3">
                <BellRing className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-extrabold text-sm">Maternal, Guardería y Preescolar</p>
                  <p className="text-[var(--ve-text-muted)] mt-0.5">
                    Control riguroso de alergias, fiebre, alimentación y entregas con código QR único para abuelos o familiares.
                  </p>
                </div>
              </div>
              <div className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-4 flex items-start gap-3">
                <GraduationCap className="w-5 h-5 text-[var(--ve-primary)] shrink-0 mt-0.5" />
                <div>
                  <p className="font-extrabold text-sm">Primaria, Media y Liceos</p>
                  <p className="text-[var(--ve-text-muted)] mt-0.5">
                    Asistencia por bloque horario, boletín de calificaciones por lapso (01–20 o A–E), avisos y control de cuotas USD/Bs.
                  </p>
                </div>
              </div>
              <div className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-4 flex items-start gap-3">
                <Bus className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-extrabold text-sm">Transporte Escolar y Tareas Dirigidas</p>
                  <p className="text-[var(--ve-text-muted)] mt-0.5">
                    Confirmación inmediata de abordaje y llegada segura a la puerta del colegio o del hogar.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <h2 className="text-xl font-extrabold">Preguntas Frecuentes</h2>
            <div className="space-y-2.5">
              {LANDING_FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={idx} className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface)] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left text-sm font-bold cursor-pointer hover:bg-[var(--ve-surface-alt)]"
                    >
                      <span>{item.q}</span>
                      <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-4 text-xs text-[var(--ve-text-muted)] leading-relaxed border-t border-[var(--ve-border)] pt-3">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER LEGAL, MANUALES Y SOPORTE */}
      <footer className="border-t border-[var(--ve-border)] bg-[var(--ve-surface)] mt-8">
        <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 text-xs text-[var(--ve-text-muted)]">
          <div className="space-y-1">
            <p className="font-extrabold text-sm text-[var(--ve-primary)]">
              VínculoEscolar · Plataforma Nacional de Alerta Temprana Escolar
            </p>
            <p>© 2026 VínculoEscolar. Todos los derechos reservados. Prohibida la clonación o duplicación comercial no autorizada.</p>
          </div>

          <div className="flex flex-wrap items-center gap-4 font-semibold">
            <button
              type="button"
              onClick={() => onOpenLegal('lopnna')}
              className="inline-flex items-center gap-1 hover:text-[var(--ve-text)] cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Privacidad LOPNNA
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('terminos')}
              className="inline-flex items-center gap-1 hover:text-[var(--ve-text)] cursor-pointer"
            >
              <Scale className="w-3.5 h-3.5" />
              Términos Legales
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('copyright')}
              className="inline-flex items-center gap-1 hover:text-[var(--ve-text)] cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              Copyright y No Duplicidad
            </button>
            <button
              type="button"
              onClick={onOpenManuals}
              className="inline-flex items-center gap-1 hover:text-[var(--ve-text)] cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Manuales por Rol
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};

export const AccountOnboardingView: React.FC<{
  profile: UserProfile;
  ownedSchools: School[];
  onCompleted: (schoolId?: string) => void;
  onOpenLegal: (tab: LegalTab) => void;
}> = ({ profile, ownedSchools, onCompleted, onOpenLegal }) => {
  const [mode, setMode] = useState<'parent' | 'school'>('parent');
  const [schoolCode, setSchoolCode] = useState('');
  const [foundSchool, setFoundSchool] = useState<{ schoolId: string; schoolName: string; stateVe: string } | null>(null);
  const [linkCode, setLinkCode] = useState('');
  const [studentNameHint, setStudentNameHint] = useState('');
  const [relationship, setRelationship] = useState<ParentLink['relationship']>('madre');
  const [parentPhone, setParentPhone] = useState(profile.whatsappPhone || '');
  const [legalNote, setLegalNote] = useState('');

  // New school creation
  const [newSchoolName, setNewSchoolName] = useState('');
  const [newSchoolCode, setNewSchoolCode] = useState(
    () => `VE-CCS-${Math.floor(100 + Math.random() * 899)}`
  );
  const [newStateVe, setNewStateVe] = useState(VENEZUELA_STATES[0]);
  const [newLevel, setNewLevel] = useState<School['level']>('integral');
  const [schoolWhatsapp, setSchoolWhatsapp] = useState('+584140000000');
  const [includeDemo, setIncludeDemo] = useState(true);
  const [acceptedLopnna, setAcceptedLopnna] = useState(Boolean(profile.lopnnaAcceptedAt));

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [showVideoGuide, setShowVideoGuide] = useState(false);

  const handleCreateDemoSchoolQuick = async () => {
    setBusy(true);
    setError('');
    try {
      setAcceptedLopnna(true);
      await updateUserPreferences(profile.uid, {
        preferredRole: 'directivo',
        whatsappPhone: schoolWhatsapp,
        acceptLopnna: true,
      });
      const demoCode = `VE-DEMO-${Math.floor(100 + Math.random() * 899)}`;
      const createdId = await createSchoolWithSeed({
        ownerUid: profile.uid,
        ownerEmail: profile.email,
        ownerName: profile.displayName,
        schoolName: 'U.E. Colegio Prueba VínculoEscolar',
        schoolCode: demoCode,
        stateVe: 'Distrito Capital',
        level: 'integral',
        whatsapp: schoolWhatsapp,
        includeDemoData: true,
      });
      onCompleted(createdId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear el colegio de prueba.');
    } finally {
      setBusy(false);
    }
  };

  const handleSearchSchool = async () => {
    setError('');
    setFeedback('');
    setBusy(true);
    try {
      const entry = await lookupSchoolByCode(schoolCode);
      if (!entry) {
        setFoundSchool(null);
        setError('No se encontró un plantel activo con ese código. Verifique con la secretaría del colegio.');
      } else {
        setFoundSchool({ schoolId: entry.schoolId, schoolName: entry.schoolName, stateVe: entry.stateVe });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error consultando código del plantel');
    } finally {
      setBusy(false);
    }
  };

  const handleParentLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!foundSchool) return;
    if (!acceptedLopnna) {
      setError('Debe aceptar el consentimiento de privacidad LOPNNA para continuar.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await updateUserPreferences(profile.uid, {
        preferredRole: 'representante',
        whatsappPhone: parentPhone,
        acceptLopnna: true,
      });
      await requestParentLinkByCode({
        schoolId: foundSchool.schoolId,
        schoolName: foundSchool.schoolName,
        parentUid: profile.uid,
        parentEmail: profile.email,
        parentName: profile.displayName,
        parentPhone,
        linkCode,
        studentNameHint,
        relationship,
        legalDocNote: legalNote,
      });
      setFeedback(
        'Solicitud enviada de forma privada. La secretaría del plantel aprobará el vínculo con su hijo para habilitar sus alertas.'
      );
      window.setTimeout(() => onCompleted(), 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo enviar la solicitud');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!acceptedLopnna) {
      setError('Debe aceptar las condiciones de protección de menores (LOPNNA).');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await updateUserPreferences(profile.uid, {
        preferredRole: 'directivo',
        whatsappPhone: schoolWhatsapp,
        acceptLopnna: true,
      });
      const createdId = await createSchoolWithSeed({
        ownerUid: profile.uid,
        ownerEmail: profile.email,
        ownerName: profile.displayName,
        schoolName: newSchoolName,
        schoolCode: newSchoolCode,
        stateVe: newStateVe,
        level: newLevel,
        whatsapp: schoolWhatsapp,
        includeDemoData: includeDemo,
      });
      onCompleted(createdId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error creando el plantel');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[var(--ve-text-muted)]">
              Sesión privada verificada · {profile.email}
            </p>
            <h1 className="text-2xl font-bold mt-1">Bienvenido a VínculoEscolar, {profile.displayName}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowVideoGuide(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3.5 py-2 text-xs font-semibold hover:bg-[var(--ve-surface-alt)] cursor-pointer"
            >
              <Film className="w-3.5 h-3.5 text-amber-600" />
              Ver Video Guía Paso a Paso
            </button>
            {ownedSchools.length > 0 && (
              <button
                onClick={() => onCompleted(ownedSchools[0].id)}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
              >
                Entrar a {ownedSchools[0].name}
              </button>
            )}
          </div>
        </div>

        {/* ACCESO RÁPIDO A COLEGIO DE PRUEBA (1 CLIC) */}
        <div className="rounded-xl border border-amber-300 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/25 p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 max-w-xl">
            <p className="text-sm font-extrabold text-amber-900 dark:text-amber-300">
              ¿Quieres probar el sistema de inmediato con datos de ejemplo?
            </p>
            <p className="text-xs text-[var(--ve-text-muted)]">
              Crea en 1 clic un <strong>Colegio de Prueba</strong> con 10 alumnos venezolanos, 4 salones, 52 categorías de alerta, horarios, notas y un hijo de ejemplo conectado a tu Portal Familiar.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handleCreateDemoSchoolQuick}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-amber-700 cursor-pointer disabled:opacity-50 shrink-0"
          >
            <Building2 className="w-4 h-4" />
            {busy ? 'Creando colegio demo...' : 'Crear Colegio de Prueba (10 Alumnos)'}
          </button>
        </div>

        <div className="flex flex-wrap gap-2 p-1 rounded-xl bg-[var(--ve-surface-alt)] w-fit">
          <button
            onClick={() => setMode('parent')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'parent' ? 'bg-[var(--ve-surface)] text-[var(--ve-text)] shadow-xs' : 'text-[var(--ve-text-muted)]'
            }`}
          >
            <Users className="w-4 h-4" />
            Soy Padre / Representante
          </button>
          <button
            onClick={() => setMode('school')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'school' ? 'bg-[var(--ve-surface)] text-[var(--ve-text)] shadow-xs' : 'text-[var(--ve-text-muted)]'
            }`}
          >
            <Building2 className="w-4 h-4" />
            Registrar Nuevo Colegio / Institución
          </button>
        </div>

        <div className="flex items-start gap-3 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface-alt)] p-3.5 text-xs text-[var(--ve-text-muted)]">
          <input
            id="lopnna-accept-checkbox"
            type="checkbox"
            checked={acceptedLopnna}
            onChange={(e) => setAcceptedLopnna(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[var(--ve-primary)] cursor-pointer"
          />
          <label htmlFor="lopnna-accept-checkbox" className="cursor-pointer">
            Acepto la{' '}
            <button
              type="button"
              onClick={() => onOpenLegal('lopnna')}
              className="font-bold text-[var(--ve-primary)] underline cursor-pointer"
            >
              Política de Privacidad, Términos Legales y Cumplimiento LOPNNA
            </button>
            : los datos de menores se resguardan estrictamente por institución y vínculo familiar autorizado, sin rastreo GPS oculto ni bloqueo físico de ingreso por morosidad.
          </label>
        </div>

        {error && (
          <div className="rounded-xl border border-red-300 bg-red-50 dark:bg-red-950/40 dark:border-red-900 p-3 text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        )}
        {feedback && (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-900 p-3 text-sm text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {feedback}
          </div>
        )}

        {mode === 'parent' ? (
          <div className="space-y-4 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1.5">
                  Código del Plantel (suministrado por el colegio)
                </label>
                <input
                  value={schoolCode}
                  onChange={(e) => setSchoolCode(e.target.value.toUpperCase())}
                  placeholder="Ej: VE-CCS-001"
                  className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3.5 py-2.5 text-sm font-mono-tabular"
                />
              </div>
              <button
                type="button"
                onClick={handleSearchSchool}
                disabled={busy || !schoolCode.trim()}
                className="rounded-xl bg-[var(--ve-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 cursor-pointer disabled:opacity-50"
              >
                Buscar Plantel
              </button>
            </div>

            {foundSchool && (
              <form onSubmit={handleParentLinkSubmit} className="space-y-4 rounded-xl border border-[var(--ve-border)] p-4 bg-[var(--ve-bg)]">
                <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 text-sm font-bold">
                  <UserCheck className="w-4 h-4" />
                  Plantel verificado: {foundSchool.schoolName} ({foundSchool.stateVe})
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Código de vínculo o Cédula Escolar del hijo</label>
                    <input
                      required
                      value={linkCode}
                      onChange={(e) => setLinkCode(e.target.value)}
                      placeholder="Ej: LNK-7H2K9Q o V-31456789"
                      className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface)] px-3.5 py-2 text-sm font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Nombre completo del estudiante</label>
                    <input
                      required
                      value={studentNameHint}
                      onChange={(e) => setStudentNameHint(e.target.value)}
                      placeholder="Nombre y Apellido"
                      className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface)] px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Parentesco legal</label>
                    <select
                      value={relationship}
                      onChange={(e) => setRelationship(e.target.value as ParentLink['relationship'])}
                      className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface)] px-3.5 py-2 text-sm"
                    >
                      <option value="madre">Madre</option>
                      <option value="padre">Padre</option>
                      <option value="tutor_legal">Tutor Legal Acreditado</option>
                      <option value="familiar_autorizado">Familiar Autorizado (Abuelo/Hermano)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">WhatsApp para respaldo de alertas (3 min)</label>
                    <input
                      required
                      value={parentPhone}
                      onChange={(e) => setParentPhone(e.target.value)}
                      placeholder="+584141234567"
                      className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface)] px-3.5 py-2 text-sm font-mono-tabular"
                    />
                  </div>
                </div>
                {(relationship === 'tutor_legal' || relationship === 'familiar_autorizado') && (
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Referencia de documento legal / autorización LOPNNA
                    </label>
                    <input
                      value={legalNote}
                      onChange={(e) => setLegalNote(e.target.value)}
                      placeholder="Nro. de poder notariado o acta de autorización"
                      className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface)] px-3.5 py-2 text-sm"
                    />
                  </div>
                )}
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
                >
                  <KeyRound className="w-4 h-4" />
                  {busy ? 'Enviando...' : 'Solicitar Vínculo Privado con mi Hijo'}
                </button>
              </form>
            )}
          </div>
        ) : (
          <form onSubmit={handleCreateSchool} className="space-y-4 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Nombre Oficial del Colegio / Institución</label>
                <input
                  required
                  value={newSchoolName}
                  onChange={(e) => setNewSchoolName(e.target.value)}
                  placeholder="Ej: U.E. Colegio Libertador"
                  className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Código Único del Plantel (para padres)</label>
                <input
                  required
                  value={newSchoolCode}
                  onChange={(e) => setNewSchoolCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
                  placeholder="VE-CCS-001"
                  className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3.5 py-2.5 text-sm font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Estado (Venezuela)</label>
                <select
                  value={newStateVe}
                  onChange={(e) => setNewStateVe(e.target.value)}
                  className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3.5 py-2.5 text-sm"
                >
                  {VENEZUELA_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Nivel / Modalidad</label>
                <select
                  value={newLevel}
                  onChange={(e) => setNewLevel(e.target.value as School['level'])}
                  className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3.5 py-2.5 text-sm"
                >
                  <option value="integral">Integral (Preescolar + Primaria + Media)</option>
                  <option value="preescolar">Preescolar / Maternal</option>
                  <option value="primaria">Primaria</option>
                  <option value="media">Media / Liceo</option>
                  <option value="guarderia">Guardería / Tareas Dirigidas</option>
                  <option value="transporte">Transporte Escolar</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">WhatsApp de Emergencias de la Dirección</label>
                <input
                  required
                  value={schoolWhatsapp}
                  onChange={(e) => setSchoolWhatsapp(e.target.value)}
                  placeholder="+584140000000"
                  className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] px-3.5 py-2.5 text-sm font-mono-tabular"
                />
              </div>
            </div>

            <label className="flex items-center gap-3 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={includeDemo}
                onChange={(e) => setIncludeDemo(e.target.checked)}
                className="h-4 w-4 accent-[var(--ve-primary)]"
              />
              <span>
                Precargar matrícula de ejemplo (10 alumnos venezolanos, 4 salones, horarios, pagos y las 52 categorías de alerta listos para demostración, eliminables luego con la <strong>Limpieza Maestra</strong>)
              </span>
            </label>

            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--ve-primary)] px-6 py-3 text-sm font-bold text-white hover:opacity-90 cursor-pointer disabled:opacity-50"
            >
              <Building2 className="w-4 h-4" />
              {busy ? 'Creando plantel y sembrando 52 categorías...' : 'Crear Plantel e Iniciar Panel Directivo'}
            </button>
          </form>
        )}
      </div>
      <ExplainerVideoModal open={showVideoGuide} onClose={() => setShowVideoGuide(false)} />
    </div>
  );
};
