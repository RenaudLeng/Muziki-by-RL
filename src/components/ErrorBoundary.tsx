import {AlertTriangle, RotateCcw} from 'lucide-react';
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
          displayMsg = `Synchronisation Firebase (${parsed.operationType || 'read'} sur ${
            parsed.path || 'données'
          }) : ${parsed.error}`;
        }
      } catch {
        // Plain error message
      }

      return (
        <div className="flex min-h-screen items-center justify-center bg-black p-6 text-zinc-100">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0A0A0C] p-6 shadow-2xl">
            <BrandMark size="sm" />
            <div className="mt-4 flex items-center gap-3 text-red-500">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <h2 className="font-display text-lg font-semibold text-white">
                Interruption temporaire
              </h2>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-zinc-300 break-words">{displayMsg}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-500 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Recharger l’application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
