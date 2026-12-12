import {
  Award,
  CalendarCheck2,
  CheckCircle2,
  Disc3,
  Lock,
  ShieldCheck,
  Ticket,
  X,
} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import {LinkGoogleResult} from '../../hooks/useAuthSession';
import {ClientLoyaltySummary} from '../../services/clientRequestService';
import {BarSocialExtension} from '../../types/miziki';
import {ClientSocialLoyaltyCard} from './ClientSocialLoyaltyCard';

interface LoyaltyVipModalProps {
  barName: string;
  loyalty: ClientLoyaltySummary;
  social?: BarSocialExtension | null;
  useLoyaltyPriority: boolean;
  isGoogleLinked?: boolean;
  linkedEmail?: string | null;
  googleBusy?: boolean;
  onLinkGoogle?: () => Promise<LinkGoogleResult>;
  onToggleUseLoyaltyPriority: (next: boolean) => void;
  onClose: () => void;
}

const GoogleMark: React.FC<{className?: string}> = ({className = 'h-4 w-4'}) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      fill="#EA4335"
      d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
    />
    <path
      fill="#34A853"
      d="M3.5 7.4l3.2 2.3C7.6 7.9 9.6 6.6 12 6.6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.3 14.6 2.4 12 2.4c-3.7 0-6.9 2.1-8.5 5z"
    />
    <path
      fill="#FBBC05"
      d="M12 21.6c2.5 0 4.6-.8 6.2-2.2l-2.9-2.4c-.8.6-1.8 1-3.3 1-2.5 0-4.7-1.7-5.5-4l-3.2 2.5c1.6 3.1 4.9 5.1 8.7 5.1z"
    />
    <path
      fill="#4285F4"
      d="M21.2 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.5c-.3 1.4-1.1 2.4-2.2 3.1l2.9 2.4c1.7-1.6 3-4 3-7.8z"
    />
  </svg>
);

export const LoyaltyVipModal: React.FC<LoyaltyVipModalProps> = ({
  barName,
  loyalty,
  social,
  useLoyaltyPriority,
  isGoogleLinked = false,
  linkedEmail = null,
  googleBusy = false,
  onLinkGoogle,
  onToggleUseLoyaltyPriority,
  onClose,
}) => {
  const [linkFeedback, setLinkFeedback] = useState<LinkGoogleResult | null>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const handleGoogleAction = async () => {
    if (!onLinkGoogle) return;
    setLinkFeedback(null);
    const res = await onLinkGoogle();
    setLinkFeedback(res);
  };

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

        {/* Option A: Save / Restore Loyalty Pass with 1-Click Google Link */}
        {onLinkGoogle && (
          <div className="mt-4 rounded-xl border border-white/10 bg-black p-3.5">
            {isGoogleLinked ? (
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex min-w-0 items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white">
                      Pass sauvegardé avec Google
                    </p>
                    <p className="truncate text-[11px] text-zinc-400">
                      {linkedEmail || 'Compte Google connecté'} · Valable sur tout appareil
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={googleBusy}
                  onClick={() => void handleGoogleAction()}
                  className="min-h-[40px] shrink-0 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/10 disabled:opacity-50 cursor-pointer"
                >
                  {googleBusy ? 'Patientez...' : 'Changer'}
                </button>
              </div>
            ) : (
              <div>
                <p className="text-xs font-semibold text-white">
                  Ne perdez jamais vos points
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
                  En 1 clic avec Google, gardez votre fidélité si vous changez de téléphone ou videz votre navigateur.
                </p>
                <button
                  type="button"
                  disabled={googleBusy}
                  onClick={() => void handleGoogleAction()}
                  className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white transition-colors hover:border-white/30 hover:bg-white/10 disabled:opacity-60 cursor-pointer"
                >
                  <GoogleMark className="h-4 w-4 shrink-0" />
                  <span>
                    {googleBusy
                      ? 'Connexion à Google...'
                      : 'Sauvegarder ou retrouver avec Google'}
                  </span>
                </button>
              </div>
            )}

            {linkFeedback && (
              <div
                className={`mt-2.5 rounded-lg border px-3 py-2 text-[11px] leading-relaxed ${
                  linkFeedback.ok
                    ? 'border-emerald-500/35 bg-emerald-950/30 text-emerald-200'
                    : 'border-red-500/35 bg-red-950/30 text-red-200'
                }`}
              >
                {linkFeedback.message}
              </div>
            )}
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
