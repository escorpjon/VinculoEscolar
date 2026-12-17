import React, { useState } from 'react';
import {
  BookOpen,
  Building2,
  CheckCircle2,
  Copyright,
  FileText,
  Film,
  GraduationCap,
  Headphones,
  HeartHandshake,
  HelpCircle,
  Lock,
  Mail,
  MessageCircle,
  QrCode,
  Scale,
  Send,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { createSupportTicket } from '../lib/schoolService';
import { buildWhatsAppLink } from '../lib/timeAndFormat';
import { SupportTicket } from '../types/domain';
import { ExplainerVideoPlayer } from './ExplainerVideoPlayer';

export const VINCULO_SUPPORT_EMAIL = 'rapidcomputercaracas@gmail.com';
export const VINCULO_SUPPORT_WHATSAPP = '+584140000000';

export type LegalTab = 'terminos' | 'lopnna' | 'copyright';

export const LegalAndLopnnaModal: React.FC<{
  open: boolean;
  initialTab?: LegalTab;
  onClose: () => void;
}> = ({ open, initialTab = 'lopnna', onClose }) => {
  const [tab, setTab] = useState<LegalTab>(initialTab);

  React.useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="w-full max-w-3xl rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-6 space-y-5 my-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[var(--ve-primary)]">
              Marco Legal Venezolano · VínculoEscolar
            </p>
            <h2 className="text-xl font-extrabold mt-0.5">
              Términos Legales, Privacidad LOPNNA y Copyright
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-[var(--ve-surface-alt)] cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[var(--ve-surface-alt)]">
          <button
            type="button"
            onClick={() => setTab('lopnna')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
              tab === 'lopnna' ? 'bg-[var(--ve-primary)] text-white' : 'text-[var(--ve-text-muted)]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Privacidad y LOPNNA
          </button>
          <button
            type="button"
            onClick={() => setTab('terminos')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
              tab === 'terminos' ? 'bg-[var(--ve-primary)] text-white' : 'text-[var(--ve-text-muted)]'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            Términos y Condiciones
          </button>
          <button
            type="button"
            onClick={() => setTab('copyright')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
              tab === 'copyright' ? 'bg-[var(--ve-primary)] text-white' : 'text-[var(--ve-text-muted)]'
            }`}
          >
            <Copyright className="w-3.5 h-3.5" />
            Copyright y No Duplicidad
          </button>
        </div>

        <div className="max-h-[58vh] overflow-y-auto pr-2 space-y-4 text-sm text-[var(--ve-text-muted)] leading-relaxed">
          {tab === 'lopnna' && (
            <>
              <div className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-4 space-y-2">
                <h3 className="text-sm font-extrabold text-[var(--ve-text)]">
                  1. Protección de Datos de Niños, Niñas y Adolescentes (LOPNNA Art. 65 y 80)
                </h3>
                <p>
                  En cumplimiento estricto de la Ley Orgánica para la Protección de Niños, Niñas y Adolescentes (LOPNNA), los menores de edad <strong>no crean cuentas, no descargan ni operan esta aplicación</strong>. Toda interacción corresponde exclusivamente a directivos, docentes acreditados y padres o representantes legales verificados.
                </p>
              </div>
              <div className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-4 space-y-2">
                <h3 className="text-sm font-extrabold text-[var(--ve-text)]">
                  2. Aislamiento Criptográfico Multi-Plantel y Familiar
                </h3>
                <p>
                  Cada institución educativa opera como un recinto aislado. Las reglas de seguridad del servidor impiden que cualquier representante vea listas, calificaciones, asistencia, pagos o fichas médicas de alumnos que no estén explícitamente vinculados a su identificador único autenticado.
                </p>
              </div>
              <div className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-4 space-y-2">
                <h3 className="text-sm font-extrabold text-[var(--ve-text)]">
                  3. Prohibición de Rastreo GPS Oculto y Bloqueo por Morosidad
                </h3>
                <p>
                  VínculoEscolar <strong>no realiza rastreo GPS en segundo plano</strong> sobre menores ni permite bloquear el derecho constitucional a la educación en portería por cuotas o mensualidades vencidas. El estado administrativo solo genera notas internas para Dirección.
                </p>
              </div>
              <div className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-4 space-y-2">
                <h3 className="text-sm font-extrabold text-[var(--ve-text)]">
                  4. Derecho de Portabilidad, Consentimiento de Imagen y PIN Familiar
                </h3>
                <p>
                  Cada representante puede activar o revocar el consentimiento de fotografía escolar, proteger su sesión con PIN local y descargar en un clic el respaldo completo de los datos de sus hijos desde la pestaña <em>PIN y LOPNNA</em>.
                </p>
              </div>
            </>
          )}

          {tab === 'terminos' && (
            <>
              <div className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-4 space-y-2">
                <h3 className="text-sm font-extrabold text-[var(--ve-text)]">
                  1. Naturaleza del Servicio y Uso Autorizado
                </h3>
                <p>
                  VínculoEscolar provee herramientas digitales de alerta temprana, registro de asistencia, gestión académica y control de retiro seguro para planteles educativos en la República Bolivariana de Venezuela. El uso de la plataforma implica la aceptación de estos términos por parte de directivos, personal y representantes.
                </p>
              </div>
              <div className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-4 space-y-2">
                <h3 className="text-sm font-extrabold text-[var(--ve-text)]">
                  2. Responsabilidad en Verificación de Identidad y Retiros
                </h3>
                <p>
                  La aprobación de vínculos familiares (madre, padre o tutor acreditado) y la verificación física de la cédula de identidad al momento de validar un código QR de retiro en portería son responsabilidad exclusiva de la autoridad del plantel educativo.
                </p>
              </div>
              <div className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-4 space-y-2">
                <h3 className="text-sm font-extrabold text-[var(--ve-text)]">
                  3. Escalamiento de Emergencias y Disponibilidad Móvil
                </h3>
                <p>
                  Las alertas críticas activan notificaciones push, alarma sonora y respaldo pre-llenado por WhatsApp tras el tiempo de tolerancia (3 minutos por defecto). La recepción inmediata en segundo plano depende de la conectividad del dispositivo y permisos de notificación otorgados por el usuario.
                </p>
              </div>
              <div className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-4 space-y-2">
                <h3 className="text-sm font-extrabold text-[var(--ve-text)]">
                  4. Continuidad y Respaldos Institucionales
                </h3>
                <p>
                  Cada dirección escolar cuenta con exportación instantánea de matrícula en Excel y respaldo JSON completo para resguardo administrativo propio.
                </p>
              </div>
            </>
          )}

          {tab === 'copyright' && (
            <>
              <div className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-4 space-y-2">
                <h3 className="text-sm font-extrabold text-[var(--ve-text)]">
                  © 2026 VínculoEscolar — Propiedad Intelectual Reservada
                </h3>
                <p>
                  La marca <strong>VínculoEscolar</strong>, su logotipo original, arquitectura multi-plantel, catálogo estructurado de 52 categorías de alerta temprana, diseño de interfaces, flujos de retiro QR y código fuente son propiedad intelectual exclusiva de su creador y titulares autorizados.
                </p>
              </div>
              <div className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-4 space-y-2">
                <h3 className="text-sm font-extrabold text-[var(--ve-text)]">
                  Prohibición de Duplicidad, Clonación y Uso Comercial No Autorizado
                </h3>
                <p>
                  Queda estrictamente prohibida la reproducción total o parcial, copia de código, ingeniería inversa, suplantación de identidad visual o comercialización paralela de esta plataforma sin licencia escrita emitida por el titular de VínculoEscolar.
                </p>
              </div>
              <div className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-4 space-y-2">
                <h3 className="text-sm font-extrabold text-[var(--ve-text)]">
                  Propiedad de los Datos del Plantel
                </h3>
                <p>
                  Aunque el software pertenece a VínculoEscolar, toda la información académica, médica y administrativa ingresada por cada colegio sigue siendo propiedad exclusiva de esa institución y sus representantes legales.
                </p>
              </div>
            </>
          )}
        </div>

        <div className="flex justify-end pt-2 border-t border-[var(--ve-border)]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[var(--ve-primary)] px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
          >
            Entendido y Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};

type GuideRole = 'directivo' | 'docente' | 'portero' | 'padre';

const ROLE_GUIDES: Record<
  GuideRole,
  {
    title: string;
    subtitle: string;
    steps: { heading: string; detail: string }[];
  }
> = {
  directivo: {
    title: 'Guía del Creador, Directivo y Secretaría',
    subtitle: 'Cómo levantar un colegio en 5 minutos y administrarlo sin errores.',
    steps: [
      {
        heading: '1. Crear el plantel y obtener el Código Único',
        detail:
          'Al entrar con Google ve a "+ Plantel" > "Registrar Nuevo Colegio". Define un código fácil (ej: VE-CCS-001). Marca datos de prueba si deseas explorar primero, luego podrás borrarlos con 1 clic.',
      },
      {
        heading: '2. Agregar Docentes, Porteros y Enfermería por Correo Gmail',
        detail:
          'En Dirección > "Aprobaciones y Personal", escribe el correo Gmail del profesor o portero y elige su rol. Apenas esa persona inicie sesión con Google quedará conectada automáticamente al colegio.',
      },
      {
        heading: '3. Cargar Matrícula (Uno a uno o Excel masivo)',
        detail:
          'Usa "Nuevo Alumno" o sube tu archivo .xlsx/.csv en "Excel y Mapeador". El sistema normaliza cédulas venezolanas (V-XXXXXXXX), genera códigos de vínculo familiar y emite cada Carnet QR.',
      },
      {
        heading: '4. Imprimir Carnets QR y aprobar Padres',
        detail:
          'Desde la pestaña Alumnos imprime los carnets QR por salón para que el alumno no necesite teléfono. Cuando un padre solicite vínculo con su código, apruébalo en "Aprobaciones y Personal".',
      },
      {
        heading: '5. Configurar las 52 Categorías, Respaldos y Limpieza Maestra',
        detail:
          'Personaliza sonidos, acuses de lectura y plantillas en "52 Categorías". Descarga respaldos JSON o elimina todos los datos de ejemplo desde "Respaldos y Limpieza" escribiendo CONFIRMAR.',
      },
    ],
  },
  docente: {
    title: 'Guía del Docente, Enfermería y Orientación',
    subtitle: 'Pase de lista ultrarrápido, ficha médica en 1 toque y carga de notas.',
    steps: [
      {
        heading: '1. Entrar al colegio asignado',
        detail:
          'Inicia sesión con el correo Gmail que autorizó la Dirección. Tu pestaña "Docente" aparecerá arriba automáticamente (o usa "Entrar como Personal" con el código del plantel).',
      },
      {
        heading: '2. Pasar lista en segundos (3 modos)',
        detail:
          'Selecciona Salón y Materia. Puedes tocar "Todos Presentes" y desmarcar solo a quien faltó, marcar uno a uno o usar la pestaña "Escáner QR" con la cámara del teléfono.',
      },
      {
        heading: '3. Disparar Alerta Temprana + Ver Ficha Médica',
        detail:
          'Toca el botón rojo "Alerta" en la tarjeta del alumno. Verás al instante su tipo de sangre, alergias, medicamentos y teléfono de pediatra/alterno antes de enviar la alerta sonora al representante.',
      },
      {
        heading: '4. Cargar Notas y Evaluaciones por Lapso',
        detail:
          'Cambia a la pestaña "Notas y Evaluaciones" dentro de la Terminal Docente, elige el Lapso (1.º, 2.º, 3.º o Final), escala (01–20 puntos o Literal A–E), escribe la nota y observación y guarda para el boletín del padre.',
      },
    ],
  },
  portero: {
    title: 'Guía de Portería Autónoma y Vigilancia',
    subtitle: 'Control de entradas, salidas y retiros por terceros en 1 segundo.',
    steps: [
      {
        heading: '1. Activar Modo Kiosco en tablet o teléfono',
        detail:
          'Entra a la pestaña "Portería" y pulsa "Modo Kiosco" para pantalla completa. Ajusta la auto-limpieza en 3s, 5s o 10s según el flujo de entrada.',
      },
      {
        heading: '2. Escaneo automático de Entrada y Salida',
        detail:
          'Al escanear el carnet QR del alumno (o escribir su código vínculo/cédula), el sistema deduce solo si es Entrada o Salida del plantel y notifica a sus padres con la hora exacta (HH:MM).',
      },
      {
        heading: '3. Validar Retiros Autorizados (Código único VE-XXX-YYY)',
        detail:
          'Cuando un familiar autorizado retire a un alumno, escanea su QR de retiro o escribe el código VE-XXX-YYY. Verifica su cédula física: el código se marca como USADO al instante y no puede reutilizarse.',
      },
      {
        heading: '4. Cumplimiento LOPNNA en puerta',
        detail:
          'Si un alumno tiene mensualidad pendiente, la portería permite el ingreso sin bloqueo físico; únicamente se muestra una nota interna informativa si Dirección la activó.',
      },
    ],
  },
  padre: {
    title: 'Guía del Padre, Madre o Representante',
    subtitle: 'Privacidad total: solo ves a tus hijos, alertas en vivo y retiros seguros.',
    steps: [
      {
        heading: '1. Sesión privada y vínculo de tus hijos',
        detail:
          'Inicia sesión con tu Google personal. Ingresa el Código del Plantel y el Código de Vínculo (o Cédula Escolar) entregado por el colegio. Puedes repetir esto si tienes hijos en distintos colegios.',
      },
      {
        heading: '2. Activar Alertas Push, Audio e Instalar App',
        detail:
          'En la barra superior toca "Activar Push" y "Instalar App" para agregar VínculoEscolar a tu pantalla de inicio. Así recibirás las alertas urgentes con sonido diferenciado.',
      },
      {
        heading: '3. Confirmar lectura antes de 3 minutos',
        detail:
          'Cuando recibas una alerta médica o de asistencia, toca "CONFIRMAR LECTURA". Si no puedes responder en 3 minutos, el plantel tiene respaldo automático directo por WhatsApp.',
      },
      {
        heading: '4. Revisar Notas, Ficha Médica, Pagos y Emitir Retiros',
        detail:
          'En el expediente de tu hijo mantén al día sus alergias/pediatra, consulta su Boletín de Notas por lapso, solicita tolerancias de llegada tarde, activa tu PIN de 4 dígitos y emite códigos QR únicos de retiro.',
      },
    ],
  },
};

export const UserManualsModal: React.FC<{
  open: boolean;
  initialRole?: GuideRole;
  onClose: () => void;
}> = ({ open, initialRole = 'directivo', onClose }) => {
  const [role, setRole] = useState<GuideRole>(initialRole);
  const [showVideo, setShowVideo] = useState(false);

  React.useEffect(() => {
    if (open) {
      setRole(initialRole);
      setShowVideo(false);
    }
  }, [open, initialRole]);

  if (!open) return null;

  const guide = ROLE_GUIDES[role];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="w-full max-w-3xl rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-6 space-y-5 my-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[var(--ve-primary)] flex items-center gap-1.5">
              <HelpCircle className="w-4 h-4" />
              Centro de Capacitación · Paso a Paso
            </p>
            <h2 className="text-xl font-extrabold mt-0.5">Cómo Usar VínculoEscolar</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowVideo((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold cursor-pointer ${
                showVideo
                  ? 'border-[var(--ve-primary)] bg-[var(--ve-primary)] text-white'
                  : 'border-[var(--ve-border)] bg-[var(--ve-bg)] hover:bg-[var(--ve-surface-alt)]'
              }`}
            >
              <Film className="w-3.5 h-3.5" />
              {showVideo ? 'Ver Guía Escrita' : 'Ver Video Guía'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-[var(--ve-surface-alt)] cursor-pointer"
              aria-label="Cerrar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {showVideo ? (
          <ExplainerVideoPlayer compact />
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  { id: 'directivo', label: 'Directivo / Creador', icon: Building2 },
                  { id: 'docente', label: 'Docente / Notas', icon: GraduationCap },
                  { id: 'portero', label: 'Portería QR', icon: QrCode },
                  { id: 'padre', label: 'Padre / Familia', icon: Users },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = role === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setRole(item.id)}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold cursor-pointer transition-colors ${
                      active
                        ? 'border-[var(--ve-primary)] bg-[var(--ve-primary)] text-white'
                        : 'border-[var(--ve-border)] bg-[var(--ve-bg)] text-[var(--ve-text)] hover:bg-[var(--ve-surface-alt)]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-4">
              <h3 className="text-base font-extrabold">{guide.title}</h3>
              <p className="text-xs text-[var(--ve-text-muted)] mt-0.5">{guide.subtitle}</p>
            </div>

            <div className="max-h-[50vh] overflow-y-auto pr-1 space-y-3">
              {guide.steps.map((st, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-4 space-y-1"
                >
                  <p className="text-sm font-extrabold text-[var(--ve-primary)]">{st.heading}</p>
                  <p className="text-xs text-[var(--ve-text-muted)] leading-relaxed">{st.detail}</p>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--ve-border)] text-xs text-[var(--ve-text-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5" />
            Los alumnos no instalan ni usan la app; todo funciona con su Carnet QR.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[var(--ve-primary)] px-5 py-2 font-bold text-white cursor-pointer"
          >
            ¡Listo, empezar!
          </button>
        </div>
      </div>
    </div>
  );
};

export const SupportCenterModal: React.FC<{
  open: boolean;
  onClose: () => void;
  userUid?: string;
  userEmail?: string;
  userName?: string;
  roleContext?: string;
  schoolCode?: string;
}> = ({ open, onClose, userUid, userEmail, userName, roleContext, schoolCode }) => {
  const [category, setCategory] = useState<SupportTicket['category']>('tecnico');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sentTicketId, setSentTicketId] = useState('');
  const [error, setError] = useState('');

  if (!open) return null;

  const waUrl = buildWhatsAppLink(
    VINCULO_SUPPORT_WHATSAPP,
    `Soporte Técnico VínculoEscolar${schoolCode ? ` (Plantel ${schoolCode})` : ''}: ${subject || 'Consulta general'} - ${message}`
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userUid || !userEmail) return;
    setSending(true);
    setError('');
    try {
      const id = await createSupportTicket({
        senderUid: userUid,
        senderEmail: userEmail,
        senderName: userName || userEmail,
        roleContext,
        schoolCode,
        category,
        subject,
        message,
      });
      setSentTicketId(id);
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo enviar el ticket.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="w-full max-w-xl rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-6 space-y-5 my-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[var(--ve-primary)] flex items-center gap-1.5">
              <Headphones className="w-4 h-4" />
              Canal Exclusivo para Dirección del Plantel
            </p>
            <h2 className="text-xl font-extrabold mt-0.5">Soporte Técnico Institucional</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-[var(--ve-surface-alt)] cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-xl border border-emerald-300 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 flex items-center gap-3 hover:opacity-90"
          >
            <MessageCircle className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <p className="font-extrabold text-emerald-800 dark:text-emerald-300">WhatsApp Directo</p>
              <p className="text-[var(--ve-text-muted)]">Atención exclusiva para directivos</p>
            </div>
          </a>
          <a
            href={`mailto:${VINCULO_SUPPORT_EMAIL}?subject=${encodeURIComponent('Soporte VínculoEscolar')}`}
            className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-3.5 flex items-center gap-3 hover:bg-[var(--ve-surface-alt)]"
          >
            <Mail className="w-5 h-5 text-[var(--ve-primary)] shrink-0" />
            <div className="min-w-0">
              <p className="font-extrabold">Correo Oficial</p>
              <p className="text-[var(--ve-text-muted)] truncate">{VINCULO_SUPPORT_EMAIL}</p>
            </div>
          </a>
        </div>

        {userUid ? (
          <form onSubmit={handleSubmit} className="space-y-3 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-4">
            <p className="text-xs font-extrabold flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-[var(--ve-primary)]" />
              Enviar Ticket de Soporte Técnico al Creador
            </p>
            {sentTicketId && (
              <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 p-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Ticket #{sentTicketId.slice(0, 8)} registrado. El equipo de VínculoEscolar revisará tu caso.
              </div>
            )}
            {error && <p className="text-xs font-semibold text-red-600">{error}</p>}

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as SupportTicket['category'])}
              className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface)] px-3 py-2 text-xs font-semibold"
            >
              <option value="tecnico">Falla técnica o configuración</option>
              <option value="plantel">Activación o migración de colegio</option>
              <option value="vinculo_familiar">Ayuda vinculando hijo / representante</option>
              <option value="legal_lopnna">Consulta de privacidad LOPNNA</option>
              <option value="sugerencia">Sugerencia de mejora</option>
            </select>
            <input
              required
              minLength={3}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Asunto breve"
              className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface)] px-3 py-2 text-sm"
            />
            <textarea
              required
              minLength={5}
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Describe tu consulta o solicitud..."
              className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface)] px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={sending}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--ve-primary)] py-2.5 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              {sending ? 'Enviando ticket...' : 'Enviar Ticket Técnico'}
            </button>
          </form>
        ) : (
          <div className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] p-4 text-xs text-[var(--ve-text-muted)] flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-[var(--ve-primary)] shrink-0 mt-0.5" />
            <p>
              Para abrir un ticket interno con seguimiento de tu plantel o cuenta, inicia sesión primero con Google o escríbenos directo por WhatsApp / correo arriba.
            </p>
          </div>
        )}

        <div className="flex items-center justify-between text-[11px] text-[var(--ve-text-muted)] pt-1">
          <span className="inline-flex items-center gap-1">
            <HeartHandshake className="w-3.5 h-3.5" />
            Soporte nacional para instituciones educativas en Venezuela
          </span>
          <span>© 2026 VínculoEscolar</span>
        </div>
      </div>
    </div>
  );
};
