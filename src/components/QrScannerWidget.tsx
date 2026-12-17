import React, { useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CameraOff, Keyboard } from 'lucide-react';

export const QrScannerWidget: React.FC<{
  onScan: (decodedText: string) => void;
  placeholder?: string;
  submitLabel?: string;
}> = ({ onScan, placeholder = 'O pegue / escriba el código QR o de retiro...', submitLabel = 'Validar' }) => {
  const rawId = useId().replace(/:/g, '');
  const containerId = `qr-reader-${rawId}`;
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastScanRef = useRef<{ code: string; ts: number }>({ code: '', ts: 0 });

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [manualCode, setManualCode] = useState('');

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        scannerRef.current.clear();
      } catch {
        // ignore stop race
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    setCameraError('');
    try {
      const instance = new Html5Qrcode(containerId);
      scannerRef.current = instance;
      await instance.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          const now = Date.now();
          if (lastScanRef.current.code === decodedText && now - lastScanRef.current.ts < 2500) {
            return;
          }
          lastScanRef.current = { code: decodedText, ts: now };
          onScan(decodedText);
        },
        () => {
          // ignore frame decode misses
        }
      );
      setCameraActive(true);
    } catch {
      setCameraError('No se pudo acceder a la cámara en este dispositivo/iframe. Use el ingreso rápido de código abajo.');
      setCameraActive(false);
    }
  };

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, []);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    onScan(manualCode.trim());
    setManualCode('');
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[var(--ve-text-muted)]">
          Lector Óptico QR (Cámara trasera o lector USB)
        </span>
        {!cameraActive ? (
          <button
            type="button"
            onClick={startCamera}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--ve-primary)] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
          >
            <Camera className="w-4 h-4" />
            Activar Cámara QR
          </button>
        ) : (
          <button
            type="button"
            onClick={stopCamera}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
          >
            <CameraOff className="w-4 h-4" />
            Detener Cámara
          </button>
        )}
      </div>

      <div
        id={containerId}
        className={`w-full overflow-hidden rounded-xl border border-[var(--ve-border)] bg-slate-950 ${
          cameraActive ? 'min-h-[240px]' : 'h-0 border-0'
        }`}
      />

      {cameraError && (
        <p className="text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-xl p-2.5">
          {cameraError}
        </p>
      )}

      <form onSubmit={handleManualSubmit} className="flex items-center gap-2">
        <div className="relative flex-1">
          <Keyboard className="w-4 h-4 text-[var(--ve-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            placeholder={placeholder}
            className="w-full rounded-xl border border-[var(--ve-border)] bg-[var(--ve-bg)] pl-9 pr-3 py-2.5 text-sm font-mono-tabular"
          />
        </div>
        <button
          type="submit"
          className="rounded-xl border border-[var(--ve-border)] bg-[var(--ve-surface-alt)] px-4 py-2.5 text-xs font-semibold hover:opacity-80 cursor-pointer"
        >
          {submitLabel}
        </button>
      </form>
    </div>
  );
};
