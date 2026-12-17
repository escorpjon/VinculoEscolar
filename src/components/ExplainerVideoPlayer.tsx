import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Film,
  GraduationCap,
  HeartPulse,
  LogIn,
  Music,
  Pause,
  Play,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserCheck,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';

interface Scene {
  id: number;
  title: string;
  shortLabel: string;
  durationSec: number;
  caption: string;
  voiceText: string;
  badge: string;
}

const SCENES: Scene[] = [
  {
    id: 0,
    badge: '0:00 · Tranquilidad Escolar',
    shortLabel: 'Inicio',
    title: 'Adiós al caos de WhatsApp. Bienvenida la tranquilidad familiar.',
    durationSec: 7,
    caption:
      'Las emergencias escolares ya no se pierden entre cientos de mensajes ni se exponen números privados.',
    voiceText:
      '¿Los avisos importantes del colegio se pierden en grupos de WhatsApp? Con Vínculo Escolar, madres, padres y planteles tienen control real y tranquilidad.',
  },
  {
    id: 1,
    badge: '0:07 · Instalación en 1 Toque',
    shortLabel: 'Instalar',
    title: 'Instala en tu celular, entra con Google y activa alertas sonoras',
    durationSec: 7,
    caption:
      'Sin descargas pesadas. Acceso privado por familia y notificaciones con sonido incluso con el teléfono bloqueado.',
    voiceText:
      'Instálala directo en tu teléfono en segundos. Ingresa con tu cuenta privada de Google y activa las alertas con sonido real.',
  },
  {
    id: 2,
    badge: '0:14 · Notas, Horarios y Reuniones',
    shortLabel: 'Horarios',
    title: 'Al ver las notas de tu hijo ves su salón, horarios y profesores',
    durationSec: 9,
    caption:
      'Boletín por lapso, salón inscrito, clase hora por hora con el nombre de cada profesor y calendario de reuniones.',
    voiceText:
      'Al revisar las calificaciones de tu hijo, ves al instante su salón, el horario de cada materia con su profesor y el calendario de reuniones.',
  },
  {
    id: 3,
    badge: '0:23 · Notificación Directa',
    shortLabel: 'Alertas',
    title: 'El docente notifica al instante; tú solo confirmas sin explicar nada',
    durationSec: 9,
    caption:
      'El profesor marca Presente, Tarde o Ausente o envía alerta médica. Suena en tu celular: solo pulsas Confirmar.',
    voiceText:
      'Si tu hijo faltó, llegó tarde o tuvo una novedad médica, el docente te notifica al instante. No tienes que escribir nada: solo pulsas confirmar.',
  },
  {
    id: 4,
    badge: '0:32 · QR Seguro y Respaldo',
    shortLabel: 'Solicitar',
    title: 'Retiro QR verificado, respaldo WhatsApp y solicitud en tu colegio',
    durationSec: 9,
    caption:
      'Pases únicos de retiro, respaldo automático a los 3 minutos y privacidad LOPNNA. ¡Lleva la tranquilidad de VínculoEscolar a tu institución!',
    voiceText:
      'Incluye pases Q R de retiro seguro, respaldo por WhatsApp y privacidad LOPNA. ¡Lleva la tranquilidad de Vínculo Escolar a tu institución: solicítalo en tu colegio hoy!',
  },
];

const TOTAL_SECONDS = SCENES.reduce((acc, s) => acc + s.durationSec, 0);

const SCENE_OFFSETS = SCENES.reduce<number[]>((acc, s, i) => {
  acc.push(i === 0 ? 0 : acc[i - 1] + SCENES[i - 1].durationSec);
  return acc;
}, []);

function pickFemaleLatamVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const maleNames = [
    'jorge',
    'pablo',
    'diego',
    'carlos',
    'raul',
    'alonso',
    'tomas',
    'andres',
    'juan',
    'enrique',
    'rodrigo',
    'male',
    'hombre',
  ];
  const femaleHints = [
    'paola',
    'sabina',
    'paulina',
    'salome',
    'paloma',
    'dalia',
    'camila',
    'lucia',
    'sofia',
    'valentina',
    'elena',
    'laura',
    'monica',
    'marisol',
    'ximena',
    'andrea',
    'female',
    'mujer',
    'natural',
  ];
  const normLang = (v: SpeechSynthesisVoice) => v.lang.replace(/_/g, '-').toLowerCase();
  const isSpanish = (v: SpeechSynthesisVoice) => {
    const l = normLang(v);
    const n = v.name.toLowerCase();
    return l.startsWith('es') || n.includes('español') || n.includes('spanish');
  };
  const isMale = (v: SpeechSynthesisVoice) =>
    maleNames.some((m) => v.name.toLowerCase().includes(m));
  const isFemale = (v: SpeechSynthesisVoice) =>
    !isMale(v) && femaleHints.some((f) => v.name.toLowerCase().includes(f));

  const latamLangs = ['es-ve', 'es-co', 'es-mx', 'es-us', 'es-419', 'es-ar', 'es-cl', 'es-pe', 'es-ec', 'es-do', 'es-pa'];
  const isLatam = (v: SpeechSynthesisVoice) => {
    const l = normLang(v);
    const n = v.name.toLowerCase();
    return latamLangs.some((code) => l.startsWith(code)) || n.includes('latam') || n.includes('latino') || n.includes('mexico') || n.includes('méxico') || n.includes('estados unidos');
  };

  return (
    voices.find((v) => isSpanish(v) && isLatam(v) && isFemale(v)) ||
    voices.find((v) => isSpanish(v) && isLatam(v) && !isMale(v)) ||
    voices.find((v) => isSpanish(v) && isFemale(v)) ||
    voices.find((v) => isSpanish(v) && !isMale(v)) ||
    voices.find((v) => isSpanish(v)) ||
    null
  );
}

// Ultra-lightweight calming ambient pad synthesizer (0 KB external download, stays softly under voice)
function startCalmBackgroundMusic(): () => void {
  if (typeof window === 'undefined') return () => {};
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return () => {};

  const ctx = new AudioCtx();
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, ctx.currentTime);
  master.gain.exponentialRampToValueAtTime(0.038, ctx.currentTime + 1.2);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(640, ctx.currentTime);

  master.connect(filter);
  filter.connect(ctx.destination);

  // Relaxing warm chord progression: Cmaj9 -> Am7 -> Fmaj7 -> G6
  const chords = [
    [261.63, 329.63, 392.0, 493.88],
    [220.0, 261.63, 329.63, 392.0],
    [174.61, 220.0, 261.63, 329.63],
    [196.0, 246.94, 293.66, 329.63],
  ];

  let chordIdx = 0;
  let stopped = false;

  const playWarmChord = () => {
    if (stopped || ctx.state === 'closed') return;
    const now = ctx.currentTime;
    const notes = chords[chordIdx % chords.length];
    chordIdx += 1;

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);

      noteGain.gain.setValueAtTime(0.0001, now);
      noteGain.gain.linearRampToValueAtTime(idx === 0 ? 0.28 : 0.18, now + 0.9);
      noteGain.gain.linearRampToValueAtTime(0.0001, now + 4.3);

      osc.connect(noteGain);
      noteGain.connect(master);
      osc.start(now);
      osc.stop(now + 4.4);
    });
  };

  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
  playWarmChord();
  const intervalId = window.setInterval(playWarmChord, 4000);

  return () => {
    stopped = true;
    window.clearInterval(intervalId);
    try {
      master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.25);
      window.setTimeout(() => {
        if (ctx.state !== 'closed') {
          void ctx.close().catch(() => {});
        }
      }, 450);
    } catch {
      // ignore cleanup errors
    }
  };
}

export const ExplainerVideoPlayer: React.FC<{
  compact?: boolean;
}> = ({ compact = false }) => {
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [voiceOn, setVoiceOn] = useState(true);
  const [musicOn, setMusicOn] = useState(true);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const isSpeakingRef = useRef(false);
  const voiceAdvanceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const syncVoices = () => {
      const list = window.speechSynthesis.getVoices();
      voicesRef.current = list;
      setVoices(list);
    };
    syncVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', syncVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', syncVoices);
    };
  }, []);

  const { sceneIndex, sceneElapsed } = useMemo(() => {
    for (let i = 0; i < SCENES.length; i++) {
      const start = SCENE_OFFSETS[i];
      const end = start + SCENES[i].durationSec;
      if (elapsed < end || i === SCENES.length - 1) {
        return { sceneIndex: i, sceneElapsed: Math.max(0, elapsed - start) };
      }
    }
    return { sceneIndex: 0, sceneElapsed: 0 };
  }, [elapsed]);

  const activeScene = SCENES[sceneIndex];

  const jumpToScene = useCallback((idx: number, autoPlay = true) => {
    const clamped = Math.max(0, Math.min(SCENES.length - 1, idx));
    isSpeakingRef.current = false;
    setElapsed(SCENE_OFFSETS[clamped]);
    if (autoPlay) setPlaying(true);
  }, []);

  // Visual progress timer: when voice is active, clamps cleanly at end of scene until utter.onend finishes the last word
  useEffect(() => {
    if (!playing) return;
    const sceneEnd = SCENE_OFFSETS[sceneIndex] + SCENES[sceneIndex].durationSec;
    const hasTts = voiceOn && typeof window !== 'undefined' && 'speechSynthesis' in window;

    const timer = window.setInterval(() => {
      setElapsed((prev) => {
        const next = Number((prev + 0.1).toFixed(2));
        if (hasTts && isSpeakingRef.current) {
          return Math.min(next, Number((sceneEnd - 0.12).toFixed(2)));
        }
        if (next >= TOTAL_SECONDS) {
          setPlaying(false);
          return TOTAL_SECONDS;
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(timer);
  }, [playing, voiceOn, sceneIndex]);

  // Calming background music lifecycle
  useEffect(() => {
    if (!playing || !musicOn) return;
    const stopMusic = startCalmBackgroundMusic();
    return () => stopMusic();
  }, [playing, musicOn]);

  // Female Latin American voiceover + complete-sentence auto-advance (zero mid-word cutoffs)
  useEffect(() => {
    if (voiceAdvanceTimerRef.current) {
      window.clearTimeout(voiceAdvanceTimerRef.current);
      voiceAdvanceTimerRef.current = null;
    }
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    window.speechSynthesis.cancel();
    isSpeakingRef.current = false;

    if (playing && voiceOn) {
      const utter = new SpeechSynthesisUtterance(activeScene.voiceText);
      const freshVoices = window.speechSynthesis.getVoices();
      const available =
        freshVoices.length > 0
          ? freshVoices
          : voicesRef.current.length > 0
          ? voicesRef.current
          : voices;
      const selectedVoice = pickFemaleLatamVoice(available);
      if (selectedVoice) {
        utter.voice = selectedVoice;
      }
      utter.lang = 'es-MX';
      utter.rate = 1.0;
      utter.pitch = 1.08;
      utter.volume = 1;

      isSpeakingRef.current = true;

      const advanceCleanly = () => {
        isSpeakingRef.current = false;
        voiceAdvanceTimerRef.current = window.setTimeout(() => {
          if (sceneIndex < SCENES.length - 1) {
            setElapsed(SCENE_OFFSETS[sceneIndex + 1]);
          } else {
            setElapsed(TOTAL_SECONDS);
            setPlaying(false);
          }
        }, 420);
      };

      utter.onend = advanceCleanly;
      utter.onerror = () => {
        isSpeakingRef.current = false;
      };

      window.speechSynthesis.speak(utter);
    }

    return () => {
      if (voiceAdvanceTimerRef.current) {
        window.clearTimeout(voiceAdvanceTimerRef.current);
        voiceAdvanceTimerRef.current = null;
      }
      isSpeakingRef.current = false;
      window.speechSynthesis.cancel();
    };
    // Intentionally exclude `voices` array so async voiceschanged doesn't interrupt mid-speech
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceneIndex, playing, voiceOn, activeScene.voiceText]);

  const handleTogglePlay = () => {
    if (elapsed >= TOTAL_SECONDS) {
      setElapsed(0);
    }
    setPlaying((p) => !p);
  };

  const formatMMSS = (sec: number) => {
    const s = Math.min(TOTAL_SECONDS, Math.floor(sec));
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  };

  const progressPct = Math.min(100, (elapsed / TOTAL_SECONDS) * 100);
  const phase =
    sceneElapsed < activeScene.durationSec * 0.34
      ? 0
      : sceneElapsed < activeScene.durationSec * 0.68
      ? 1
      : 2;

  return (
    <div className="rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] overflow-hidden">
      {/* Top Bar */}
      <div className="px-4 py-3 border-b border-[var(--ve-border)] bg-[var(--ve-surface-alt)] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 font-bold">
          <Film className="w-4 h-4 text-[var(--ve-primary)]" />
          <span>Video Comercial · {TOTAL_SECONDS} seg (Sin pausas · Voz Latina)</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMusicOn((m) => !m)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold cursor-pointer ${
              musicOn
                ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                : 'border-[var(--ve-border)] bg-[var(--ve-surface)] text-[var(--ve-text-muted)]'
            }`}
          >
            <Music className="w-3.5 h-3.5" />
            {musicOn ? 'Música Suave' : 'Música Off'}
          </button>
          <button
            type="button"
            onClick={() => setVoiceOn((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold cursor-pointer ${
              voiceOn
                ? 'border-[var(--ve-primary)] bg-[var(--ve-primary)] text-white'
                : 'border-[var(--ve-border)] bg-[var(--ve-surface)] text-[var(--ve-text-muted)]'
            }`}
          >
            {voiceOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            {voiceOn ? 'Voz Activa' : 'Voz Off'}
          </button>
          <span className="font-mono-tabular text-[var(--ve-text-muted)] font-semibold">
            {formatMMSS(elapsed)} / {formatMMSS(TOTAL_SECONDS)}
          </span>
        </div>
      </div>

      {/* Graphic Animated Screen Canvas (Tap center to Play/Pause like YouTube) */}
      <div
        onClick={handleTogglePlay}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleTogglePlay();
          }
        }}
        aria-label={playing ? 'Pausar video' : 'Reproducir video'}
        className={`relative bg-gradient-to-br from-slate-950 via-[#0d1b36] to-slate-950 text-white px-4 sm:px-6 ${
          compact ? 'py-5 min-h-[280px]' : 'py-7 min-h-[330px]'
        } flex flex-col justify-between gap-4 overflow-hidden cursor-pointer select-none`}
      >
        {!playing && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2.5 bg-slate-950/60 backdrop-blur-[2px] transition-opacity">
            <span className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-red-600 hover:bg-red-500 shadow-2xl border-2 border-white/25 flex items-center justify-center text-white transition-transform hover:scale-105">
              {elapsed >= TOTAL_SECONDS ? (
                <RotateCcw className="w-7 h-7 sm:w-8 sm:h-8" />
              ) : (
                <Play className="w-7 h-7 sm:w-8 sm:h-8 fill-current ml-1" />
              )}
            </span>
            <span className="rounded-lg bg-black/75 border border-white/15 px-3.5 py-1 text-xs font-extrabold text-white">
              {elapsed >= TOTAL_SECONDS
                ? 'Toca para ver de nuevo (40 seg)'
                : elapsed > 0
                ? 'Continuar video'
                : 'Reproducir Video (40 seg · Español)'}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-mono-tabular font-bold text-amber-400">{activeScene.badge}</span>
          <span className="text-slate-300 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            Escena {sceneIndex + 1} de {SCENES.length}
          </span>
        </div>

        {/* Scene Visuals */}
        <div className="my-auto max-w-2xl mx-auto w-full">
          {/* SCENE 1: GANCHO COMERCIAL WHATSAPP VS VINCULOESCOLAR */}
          {sceneIndex === 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div
                className={`rounded-xl border p-4 space-y-2 transition-all duration-300 ${
                  phase === 0
                    ? 'border-red-500 bg-red-950/50 scale-[1.02]'
                    : 'border-red-900/50 bg-red-950/25 opacity-75'
                }`}
              >
                <p className="font-extrabold text-red-300 flex items-center gap-1.5">
                  <XCircle className="w-4 h-4 text-red-400" />
                  Grupos de WhatsApp
                </p>
                <p className="text-[11px] text-red-100">• 240 mensajes sin leer en el chat</p>
                <p className="text-[11px] text-red-100">• Tu número privado visible a desconocidos</p>
                <p className="text-[11px] text-red-100">• Emergencias que nadie ve a tiempo</p>
              </div>

              <div
                className={`rounded-xl border p-4 space-y-2 transition-all duration-300 ${
                  phase >= 1
                    ? 'border-emerald-400 bg-emerald-500/20 scale-[1.03]'
                    : 'border-slate-700 bg-slate-900/90'
                }`}
              >
                <p className="font-extrabold text-emerald-300 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  Con VínculoEscolar
                </p>
                <p className="text-[11px] text-emerald-50">• Alerta directa y segura para cada familia</p>
                <p className="text-[11px] text-emerald-50">• Control de entradas, notas y horarios</p>
                <p className="text-[11px] text-emerald-50">• Paz mental para mamá y papá todo el día</p>
              </div>
            </div>
          )}

          {/* SCENE 2: INSTALACIÓN 1 TOQUE, PRIVACIDAD Y SONIDO */}
          {sceneIndex === 1 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div
                className={`rounded-xl border p-3.5 space-y-2 transition-all duration-300 ${
                  phase === 0 ? 'border-sky-400 bg-sky-500/20 scale-[1.03]' : 'border-slate-800 bg-slate-900/85'
                }`}
              >
                <Smartphone className="w-5 h-5 text-sky-400" />
                <p className="font-extrabold">1. Instala en 1 toque</p>
                <div className="rounded-lg bg-sky-600 px-2.5 py-1.5 text-[11px] font-bold flex items-center justify-center gap-1">
                  <Download className="w-3.5 h-3.5" />
                  Instalar App
                </div>
              </div>
              <div
                className={`rounded-xl border p-3.5 space-y-2 transition-all duration-300 ${
                  phase === 1 ? 'border-emerald-400 bg-emerald-500/20 scale-[1.03]' : 'border-slate-800 bg-slate-900/85'
                }`}
              >
                <LogIn className="w-5 h-5 text-emerald-400" />
                <p className="font-extrabold">2. Cuenta Privada</p>
                <div className="rounded-lg bg-emerald-700 px-2.5 py-1.5 text-[11px] font-bold text-center">
                  Google Seguro
                </div>
              </div>
              <div
                className={`rounded-xl border p-3.5 space-y-2 transition-all duration-300 ${
                  phase === 2 ? 'border-amber-400 bg-amber-500/20 scale-[1.03]' : 'border-slate-800 bg-slate-900/85'
                }`}
              >
                <BellRing className={`w-5 h-5 text-amber-400 ${phase === 2 ? 'animate-bounce' : ''}`} />
                <p className="font-extrabold">3. Alarma Activa</p>
                <div className="rounded-lg bg-amber-600 px-2.5 py-1.5 text-[11px] font-bold text-center">
                  Sonido Real ✓
                </div>
              </div>
            </div>
          )}

          {/* SCENE 3: NOTAS + HORARIOS CON PROFESORES + REUNIONES */}
          {sceneIndex === 2 && (
            <div className="rounded-xl border border-slate-800 bg-slate-900/95 p-4 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
                <span className="font-extrabold text-sm flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4 text-sky-400" />
                  Boletín y Horarios · Sofía Pérez (1er Grado A · Aula 101)
                </span>
                <span className="rounded-md bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.5 font-mono-tabular font-bold text-emerald-300">
                  Nota: 19/20 · Literal A
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div
                  className={`rounded-lg border px-3 py-2 flex items-center justify-between transition-all duration-300 ${
                    phase <= 1 ? 'border-sky-400 bg-sky-500/15' : 'border-slate-800 bg-slate-800/50'
                  }`}
                >
                  <div>
                    <p className="font-bold text-white">Castellano · Aula 101</p>
                    <p className="text-[11px] text-emerald-300">Prof. Elena Rojas</p>
                  </div>
                  <span className="font-mono-tabular font-bold text-amber-300 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> 07:15
                  </span>
                </div>
                <div
                  className={`rounded-lg border px-3 py-2 flex items-center justify-between transition-all duration-300 ${
                    phase === 1 ? 'border-sky-400 bg-sky-500/15' : 'border-slate-800 bg-slate-800/50'
                  }`}
                >
                  <div>
                    <p className="font-bold text-white">Matemáticas · Aula 101</p>
                    <p className="text-[11px] text-emerald-300">Prof. Carlos Mendoza</p>
                  </div>
                  <span className="font-mono-tabular font-bold text-amber-300 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> 08:00
                  </span>
                </div>
              </div>

              <div
                className={`rounded-lg border px-3 py-2 flex items-center justify-between transition-all duration-300 ${
                  phase === 2 ? 'border-amber-400 bg-amber-500/15' : 'border-slate-800 bg-slate-800/40'
                }`}
              >
                <span className="flex items-center gap-1.5 font-bold text-amber-300">
                  <CalendarDays className="w-4 h-4" />
                  Reunión General de Padres · Viernes 08:00
                </span>
                <span className="rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-bold">Confirmado ✓</span>
              </div>
            </div>
          )}

          {/* SCENE 4: DOCENTE NOTIFICA -> REPRESENTANTE SOLO CONFIRMA */}
          {sceneIndex === 3 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div
                className={`rounded-xl border p-3.5 space-y-2 transition-all duration-300 ${
                  phase === 0 ? 'border-emerald-400 bg-emerald-500/15' : 'border-slate-800 bg-slate-900/90'
                }`}
              >
                <div className="flex items-center justify-between font-extrabold text-emerald-300">
                  <span className="flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4" />
                    Docente en Salón
                  </span>
                  <HeartPulse className="w-4 h-4 text-red-400" />
                </div>
                <div className="flex gap-1.5">
                  <span className="rounded bg-emerald-700 px-2 py-1 font-bold">Presente</span>
                  <span className="rounded bg-amber-600 px-2 py-1 font-bold">Tarde</span>
                  <span className="rounded bg-red-600 px-2 py-1 font-bold">Ausente</span>
                </div>
                <p className="text-[11px] text-slate-300">
                  O alerta médica en 1 toque (alergias y sangre visibles).
                </p>
              </div>

              <div
                className={`rounded-xl border p-3.5 space-y-2 transition-all duration-300 ${
                  phase >= 1 ? 'border-red-400 bg-red-950/50 scale-[1.02]' : 'border-slate-800 bg-slate-900/90'
                }`}
              >
                <p className="font-extrabold text-red-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-red-400" />
                  Teléfono del Representante
                </p>
                <p className="text-[11px] text-slate-200">
                  No necesitas explicar ni escribir nada.
                </p>
                <div
                  className={`rounded-lg py-2 px-3 text-center font-extrabold transition-colors ${
                    phase === 2 ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white animate-pulse'
                  }`}
                >
                  {phase === 2 ? 'LECTURA CONFIRMADA ✓' : 'PULSAR: CONFIRMAR LECTURA'}
                </div>
              </div>
            </div>
          )}

          {/* SCENE 5: QR SEGURO + RESPALDO WHATSAPP + CIERRE COMERCIAL */}
          {sceneIndex === 4 && (
            <div className="rounded-xl border border-emerald-500/40 bg-slate-900/95 p-4 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-center">
                <div className="rounded-lg border border-slate-800 bg-slate-800/60 p-2.5 space-y-1">
                  <QrCode className="w-4 h-4 mx-auto text-sky-400" />
                  <p className="font-bold">Pase QR Único</p>
                  <p className="text-[10px] text-amber-300 font-mono-tabular">VE-482-910</p>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-800/60 p-2.5 space-y-1">
                  <CheckCircle2 className="w-4 h-4 mx-auto text-emerald-400" />
                  <p className="font-bold">WhatsApp 3 min</p>
                  <p className="text-[10px] text-slate-300">Respaldo automático</p>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-800/60 p-2.5 space-y-1">
                  <ShieldCheck className="w-4 h-4 mx-auto text-emerald-400" />
                  <p className="font-bold">Privacidad LOPNNA</p>
                  <p className="text-[10px] text-slate-300">Datos protegidos</p>
                </div>
              </div>

              <div className="rounded-xl bg-gradient-to-r from-[#1A3A6B] to-emerald-700 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-extrabold text-sm text-white">
                  <Building2 className="w-4 h-4 text-amber-300" />
                  Lleva VínculoEscolar a tu institución educativa
                </div>
                <span className="rounded-lg bg-amber-500 text-slate-950 px-3 py-1 font-extrabold">
                  Solicítalo en tu Colegio
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Subtitles / Caption Bar */}
        <div className="rounded-xl bg-black/70 border border-slate-800 px-4 py-2.5 text-center space-y-0.5">
          <p className="text-xs sm:text-sm font-extrabold text-white">{activeScene.title}</p>
          <p className="text-xs text-slate-300 leading-relaxed">{activeScene.caption}</p>
        </div>
      </div>

      {/* Controls & Chapter Timeline */}
      <div className="p-4 space-y-3 bg-[var(--ve-surface)]">
        <div className="w-full h-2 rounded-full bg-[var(--ve-surface-alt)] overflow-hidden">
          <div
            className="h-full bg-[var(--ve-primary)] transition-all duration-150"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleTogglePlay}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ve-primary)] px-4 py-2 text-xs font-bold text-white cursor-pointer"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {playing ? 'Pausar' : elapsed >= TOTAL_SECONDS ? 'Ver de Nuevo' : 'Reproducir Video'}
            </button>
            <button
              type="button"
              onClick={() => jumpToScene(sceneIndex - 1, playing)}
              disabled={sceneIndex === 0}
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--ve-border)] px-3 py-2 text-xs font-semibold hover:bg-[var(--ve-surface-alt)] disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Anterior
            </button>
            <button
              type="button"
              onClick={() => jumpToScene(sceneIndex + 1, playing)}
              disabled={sceneIndex === SCENES.length - 1}
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--ve-border)] px-3 py-2 text-xs font-semibold hover:bg-[var(--ve-surface-alt)] disabled:opacity-40 cursor-pointer"
            >
              Siguiente
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setElapsed(0);
                setPlaying(true);
              }}
              title="Reiniciar"
              className="p-2 rounded-xl border border-[var(--ve-border)] hover:bg-[var(--ve-surface-alt)] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {SCENES.map((sc, idx) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => jumpToScene(idx)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition-colors ${
                  idx === sceneIndex
                    ? 'bg-[var(--ve-primary)] text-white'
                    : 'border border-[var(--ve-border)] bg-[var(--ve-bg)] text-[var(--ve-text-muted)] hover:text-[var(--ve-text)]'
                }`}
              >
                {idx + 1}. {sc.shortLabel}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const ExplainerVideoModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="w-full max-w-3xl rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-5 space-y-4 my-8">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[var(--ve-primary)]">
              Video Comercial · Voz Latina y Música Suave
            </p>
            <h2 className="text-lg font-extrabold">Cómo Funciona VínculoEscolar (40 seg)</h2>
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

        <ExplainerVideoPlayer compact />
      </div>
    </div>
  );
};
