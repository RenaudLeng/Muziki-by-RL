import {Award, CalendarCheck2, CheckCircle2, Disc3, Lock, Ticket, X} from 'lucide-react';
import React, {useEffect} from 'react';
import {ClientLoyaltySummary} from '../../services/clientRequestService';
import {BarSocialExtension} from '../../types/miziki';
import {ClientSocialLoyaltyCard} from './ClientSocialLoyaltyCard';

interface LoyaltyVipModalProps {
  barName: string;
  loyalty: ClientLoyaltySummary;
  social?: BarSocialExtension | null;
  useLoyaltyPriority: boolean;
  onToggleUseLoyaltyPriority: (next: boolean) => void;
  onClose: () => void;
}

export const LoyaltyVipModal: React.FC<LoyaltyVipModalProps> = ({
  barName,
  loyalty,
  social,
  useLoyaltyPriority,
  onToggleUseLoyaltyPriority,
  onClose,
}) => {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="loyalty-vip-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/85 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-3xl border border-white/15 bg-[#0A0A0C] px-5 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="mx-auto mb-3 mt-1 h-1.5 w-10 rounded-full bg-zinc-700 sm:hidden"
          aria-hidden="true"
        />
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                loyalty.unlocked
                  ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                  : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
              }`}
            >
              <Award className="h-5 w-5" />
            </div>
            <div>
              <h2 id="loyalty-vip-title" className="font-display text-base font-bold text-white">
                Statut Habitué · Priorité gratuite
              </h2>
              <p className="text-xs text-zinc-400">
                {barName} · Récompense de régularité
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Progression Card */}
        <div className="mt-4 rounded-xl border border-white/10 bg-black p-4">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-semibold text-zinc-200">
              {loyalty.unlocked
                ? 'Pass Habitué débloqué !'
                : 'Votre progression fidélité'}
            </span>
            <span className="font-mono text-sm font-bold text-amber-300 tabular-nums">
              {loyalty.score} / {loyalty.threshold}
            </span>
          </div>

          <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                loyalty.unlocked ? 'bg-emerald-500' : 'bg-amber-400'
              }`}
              style={{width: `${loyalty.progressPct}%`}}
            />
          </div>

          <p className="mt-2.5 text-xs leading-relaxed text-zinc-300">
            {loyalty.unlocked ? (
              <>
                Bravo ! Avec au moins{' '}
                <strong className="text-white">{loyalty.threshold} participations</strong>, vous passez en priorité dans la file gratuitement sur cet établissement.
              </>
            ) : (
              <>
                Encore{' '}
                <strong className="font-mono text-amber-300 tabular-nums">
                  {loyalty.remaining}
                </strong>{' '}
                participation{loyalty.remaining > 1 ? 's' : ''} pour débloquer automatiquement le passage prioritaire gratuit.
              </>
            )}
          </p>
        </div>

        {/* Breakdown: how participations add up */}
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
              <CalendarCheck2 className="h-3.5 w-3.5 text-red-400" />
              <span>Soirées connectées</span>
            </div>
            <p className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
              {loyalty.visitDays}
            </p>
            <p className="text-[11px] text-zinc-500">+1 par soirée</p>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
              <Disc3 className="h-3.5 w-3.5 text-amber-300" />
              <span>Titres joués</span>
            </div>
            <p className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
              {loyalty.playedTracks}
            </p>
            <p className="text-[11px] text-zinc-500">+1 par morceau passé</p>
          </div>
        </div>

        {/* Unlocked Status Action or Locked Note */}
        {loyalty.unlocked ? (
          <div className="mt-4 rounded-xl border border-emerald-500/40 bg-emerald-950/25 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <div>
                  <p className="text-xs font-semibold text-white">
                    Priorité Habitué active
                  </p>
                  <p className="mt-0.5 text-[11px] text-emerald-200/90">
                    Vos prochains choix passent en tête de file sans rien payer.
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={useLoyaltyPriority}
                onClick={() => onToggleUseLoyaltyPriority(!useLoyaltyPriority)}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                  useLoyaltyPriority
                    ? 'border-emerald-400 bg-emerald-600'
                    : 'border-white/20 bg-zinc-800'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 rounded-full bg-white transition-transform ${
                    useLoyaltyPriority ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs text-zinc-400">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
            <p className="leading-relaxed">
              Chaque soirée où vous ouvrez la salle (+1) et chaque morceau diffusé par le DJ (+1) rapprochent votre badge du niveau Habitué.
            </p>
          </div>
        )}

        <div className="mt-3 flex items-center gap-2 text-[11px] text-zinc-500">
          <Ticket className="h-3.5 w-3.5 shrink-0 text-amber-300/80" />
          <span>
            Un code cadeau du comptoir reste aussi utilisable à tout moment.
          </span>
        </div>

        <div className="mt-4">
          <ClientSocialLoyaltyCard barName={barName} social={social} compact />
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 min-h-[48px] w-full rounded-xl bg-red-600 py-2.5 text-sm font-semibold text-white transition-all hover:bg-red-500 active:scale-[0.98] cursor-pointer"
        >
          {loyalty.unlocked ? 'Continuer vers les musiques' : 'Compris'}
        </button>
      </div>
    </div>
  );
};
