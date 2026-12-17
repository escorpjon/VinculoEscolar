import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Error inesperado en la aplicación' };
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) {
          friendly = `Acceso denegado o error de sincronización (${parsed.operationType || 'operación'} en ${parsed.path || 'colección'}): ${parsed.error}`;
        }
      } catch {
        // Not JSON
      }

      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--ve-bg)] text-[var(--ve-text)]">
          <div className="max-w-lg w-full rounded-2xl border border-[var(--ve-border)] bg-[var(--ve-surface)] p-8 space-y-4">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h1 className="text-xl font-bold">Protección de Seguridad e Integridad</h1>
            </div>
            <p className="text-sm text-[var(--ve-text-muted)] leading-relaxed">{friendly}</p>
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--ve-primary)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 transition-opacity cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Recargar VínculoEscolar
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
