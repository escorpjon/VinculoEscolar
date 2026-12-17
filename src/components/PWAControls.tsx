import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, Share2, WifiOff, X } from 'lucide-react';
import { buildWhatsAppLink } from '../lib/timeAndFormat';
import { readOfflineQueue } from '../lib/offlineQueue';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return { isInstallable: Boolean(deferredPrompt), isInstalled, isIOS, install };
}

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        onClick={install}
        title="Instalar VínculoEscolar en tu teléfono o PC como aplicación independiente"
        className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-4 h-4" />
        {compact ? 'Instalar' : 'Instalar App'}
      </button>
    );
  }

  return (
    <>
      <button
        onClick={() => setShowGuide(true)}
        title="Cómo instalar la app en Android o iPhone para recibir alertas prioritarias"
        className="inline-flex items-center gap-2 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface)] px-3 py-2 text-xs font-semibold text-[var(--ve-text)] hover:bg-[var(--ve-surface-alt)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-4 h-4" />
        {compact ? 'Instalar' : 'Instalar en Teléfono'}
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">Instalar VínculoEscolar en tu Teléfono</h3>
              <button
                onClick={() => setShowGuide(false)}
                className="p-2 rounded-lg hover:bg-[var(--ve-surface-alt)] cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {isIOS ? (
              <div className="text-sm text-[var(--ve-text-muted)] space-y-2 leading-relaxed">
                <p>1. Toca el botón <strong>Compartir</strong> en la barra inferior de Safari.</p>
                <p>2. Selecciona <strong>Agregar a inicio</strong> para instalar VínculoEscolar en tu pantalla.</p>
                <p>3. Abre la app desde tu pantalla de inicio y activa las notificaciones.</p>
              </div>
            ) : (
              <div className="text-sm text-[var(--ve-text-muted)] space-y-2 leading-relaxed">
                <p>1. Abre el menú de Chrome o Edge (tres puntos arriba a la derecha).</p>
                <p>2. Toca <strong>Instalar aplicación</strong> o <strong>Agregar a pantalla principal</strong>.</p>
                <p>3. Para alertas médicas en segundo plano, permite notificaciones y desactiva el ahorro de batería para esta app.</p>
              </div>
            )}
            <button
              onClick={() => setShowGuide(false)}
              className="w-full rounded-xl bg-[var(--ve-primary)] py-2.5 text-sm font-semibold text-white cursor-pointer"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC<{ onSyncNow?: () => void }> = ({ onSyncNow }) => {
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [queuedCount, setQueuedCount] = useState(() => readOfflineQueue().length);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      setQueuedCount(readOfflineQueue().length);
      onSyncNow?.();
    };
    const onOffline = () => {
      setIsOnline(false);
      setQueuedCount(readOfflineQueue().length);
    };
    const refreshQueue = () => setQueuedCount(readOfflineQueue().length);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('storage', refreshQueue);
    const timer = window.setInterval(refreshQueue, 4000);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('storage', refreshQueue);
      window.clearInterval(timer);
    };
  }, [onSyncNow]);

  if (isOnline && queuedCount === 0) return null;

  return (
    <div className="fixed bottom-4 left-4 z-40 flex items-center gap-3 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg">
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>
        {!isOnline
          ? `Sin conexión 3G/4G · Cola local activa (${queuedCount})`
          : `${queuedCount} registro(s) listos para sincronizar`}
      </span>
      {isOnline && queuedCount > 0 && onSyncNow && (
        <button
          onClick={onSyncNow}
          className="rounded-lg bg-white/20 px-2.5 py-1 hover:bg-white/30 transition-colors cursor-pointer"
        >
          Sincronizar
        </button>
      )}
    </div>
  );
};

export const QrCanvas: React.FC<{ value: string; size?: number; className?: string }> = ({
  value,
  size = 180,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!canvasRef.current || !value) return;
    QRCode.toCanvas(canvasRef.current, value, {
      width: size,
      margin: 2,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    }).catch(() => {});
  }, [value, size]);

  return <canvas ref={canvasRef} className={`rounded-xl bg-white p-1.5 ${className}`} />;
};

export const ShareAppModal: React.FC<{
  open: boolean;
  onClose: () => void;
  schoolCode?: string;
  schoolName?: string;
}> = ({ open, onClose, schoolCode, schoolName }) => {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const shareText = schoolCode
    ? `Accede a VínculoEscolar (${schoolName || 'nuestro plantel'}) para recibir alertas escolares en tiempo real y gestionar retiros seguros. Código del plantel: ${schoolCode}. Enlace: ${appUrl}`
    : `Conoce VínculoEscolar: plataforma de alertas tempranas escolares, control QR y comunicación directa con representantes en Venezuela. Enlace: ${appUrl}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'VínculoEscolar — Alerta Temprana Escolar',
          text: shareText,
          url: appUrl,
        });
      } catch {
        // cancelled
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold">Compartir VínculoEscolar</h3>
            <p className="text-xs text-[var(--ve-text-muted)]">
              Envía el acceso seguro a representantes, docentes o directivos.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-[var(--ve-surface-alt)] cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface-alt)] p-4">
          <QrCanvas value={appUrl} size={170} />
          <p className="text-xs text-[var(--ve-text-muted)] text-center font-mono-tabular break-all">
            {appUrl}
          </p>
          {schoolCode && (
            <p className="text-xs font-semibold text-[var(--ve-primary)] font-mono-tabular">
              Código del plantel: {schoolCode}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            onClick={handleCopy}
            className="flex items-center justify-center gap-2 rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface)] px-4 py-2.5 text-sm font-semibold hover:bg-[var(--ve-surface-alt)] transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Enlace copiado' : 'Copiar enlace'}
          </button>

          <a
            href={buildWhatsAppLink('', shareText)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
          >
            <Share2 className="w-4 h-4" />
            Enviar por WhatsApp
          </a>
        </div>

        {typeof navigator !== 'undefined' && 'share' in navigator && (
          <button
            onClick={handleNativeShare}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-[var(--ve-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 transition-opacity cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            Compartir con otra aplicación
          </button>
        )}
      </div>
    </div>
  );
};
