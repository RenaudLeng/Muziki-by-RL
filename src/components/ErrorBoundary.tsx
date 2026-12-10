import {AlertTriangle, Home, RotateCcw} from 'lucide-react';
import React from 'react';
import {BrandMark} from './BrandMark';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{children: React.ReactNode}, State> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false, message: ''};
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Une erreur inattendue est survenue.',
    };
  }

  override render() {
    if (this.state.hasError) {
      let displayMsg = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as {
          error?: string;
          operationType?: string;
          path?: string;
        };
        if (parsed.error) {
          displayMsg = `Synchronisation interrompue (${parsed.operationType || 'lecture'}) : ${parsed.error}`;
        }
      } catch {
        // Plain error message
      }

      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#000000] px-6 py-10 text-center text-zinc-100">
          <div className="flex w-full max-w-md flex-col items-center">
            <BrandMark size="lg" />

            <div className="mt-6 w-full rounded-2xl border border-white/10 bg-[#0A0A0C] p-6 text-left shadow-2xl">
              <div className="flex items-center gap-3 text-red-400">
                <AlertTriangle className="h-5 w-5 shrink-0" />
                <h1 className="font-display text-lg font-bold text-white">
                  Interruption imprévue
                </h1>
              </div>

              <p className="mt-2.5 text-sm leading-relaxed text-zinc-300">
                L’écran a rencontré un incident technique. Vos musiques locales et les réglages de l’établissement sont conservés.
              </p>

              <p className="mt-3 rounded-xl border border-red-500/25 bg-black px-3.5 py-2.5 text-xs leading-relaxed text-red-200 break-words">
                {displayMsg}
              </p>

              <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-500 whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4 shrink-0" />
                  <span>Recharger</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.location.assign('/')}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-white/15 bg-black px-4 py-2.5 text-sm font-medium text-zinc-200 transition-colors hover:border-red-500/40 hover:text-white whitespace-nowrap cursor-pointer"
                >
                  <Home className="h-4 w-4 shrink-0" />
                  <span>Accueil</span>
                </button>
              </div>
            </div>

            <p className="mt-6 text-[11px] text-zinc-500">RL-Miziki · RL-Services Inc</p>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
