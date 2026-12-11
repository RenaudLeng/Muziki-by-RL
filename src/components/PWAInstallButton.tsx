import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Copy,
  Download,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import {usePWAInstall} from '../hooks/usePWAInstall';
import {BrandMark} from './BrandMark';

export const PWAInstallButton: React.FC<{compact?: boolean; fullWidth?: boolean}> = ({
  compact = false,
  fullWidth = false,
}) => {
  const {isInstallable, isInstalled, isIOS, isIOSSafari, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    if (!showIOSGuide) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowIOSGuide(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showIOSGuide]);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white transition-all hover:border-red-500/50 hover:bg-white/10 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer sm:px-3.5 ${
          fullWidth ? 'w-full' : ''
        }`}
      >
        <Download className="h-4 w-4 text-red-500" />
        <span>{compact ? 'Installer' : 'Installer l’application'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-red-500/35 bg-red-600/10 px-3 py-2 text-xs font-semibold text-red-200 transition-all hover:bg-red-600/20 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer sm:px-3.5 ${
            fullWidth ? 'w-full' : ''
          }`}
          aria-label="Installer RL-Miziki sur iPhone"
        >
          <Smartphone className="h-4 w-4 shrink-0 text-red-400" />
          <span>{compact ? 'Installer' : 'Installer sur iPhone'}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/85 p-3 backdrop-blur-sm sm:items-center sm:p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="ios-install-title"
              className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0A0A0C] p-5 shadow-2xl sm:p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <BrandMark size="sm" />
                  <h3
                    id="ios-install-title"
                    className="mt-2 font-display text-lg font-bold text-white"
                  >
                    Installer sur iPhone (Safari)
                  </h3>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    Ajoutez l’application à votre écran d’accueil en 3 gestes simples.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-zinc-400 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
                  aria-label="Fermer le guide"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {!isIOSSafari && (
                <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-950/25 p-3 text-xs text-amber-100">
                  <Compass className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <p className="leading-relaxed">
                    Vous semblez ouvrir ce lien hors de Safari (WhatsApp ou autre navigateur). Ouvrez d’abord cette page dans <strong className="text-white">Safari</strong> pour voir l’option d’installation.
                  </p>
                </div>
              )}

              {/* Aperçu visuel barre Safari iPhone */}
              <div className="mt-4 rounded-xl border border-white/10 bg-black/80 px-4 py-2.5">
                <p className="mb-2 text-[11px] font-medium text-zinc-400">
                  Repère en bas de votre écran Safari :
                </p>
                <div className="flex items-center justify-between rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-zinc-500">
                  <ChevronLeft className="h-4 w-4" />
                  <ChevronRight className="h-4 w-4 opacity-50" />
                  <div className="flex items-center gap-1.5 rounded-lg border border-sky-400/50 bg-sky-500/15 px-2.5 py-1 text-sky-300">
                    <Share className="h-4 w-4" />
                    <span className="text-[11px] font-semibold">Partager</span>
                  </div>
                  <BookOpen className="h-4 w-4" />
                  <Copy className="h-4 w-4" />
                </div>
              </div>

              <ol className="mt-4 space-y-2.5">
                <li className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 text-sky-400">
                    <Share className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white">
                      1. Touchez « Partager »
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">
                      C’est l’icône carré avec une flèche vers le haut dans la barre de Safari.
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-600/15 text-red-400">
                    <PlusSquare className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white">
                      2. Choisissez « Sur l’écran d’accueil »
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">
                      Faites glisser le menu vers le haut puis sélectionnez cette option.
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white">
                      3. Touchez « Ajouter »
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">
                      L’icône RL-Miziki apparaît directement sur votre iPhone en plein écran.
                    </p>
                  </div>
                </li>
              </ol>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 min-h-[44px] w-full rounded-xl bg-red-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-500 cursor-pointer"
              >
                Compris
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
