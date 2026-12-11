import {Award, MapPin, MessageSquareQuote, Send, Ticket, User, X} from 'lucide-react';
import React, {useState} from 'react';
import {ClientLoyaltySummary} from '../../services/clientRequestService';
import {formatDuration} from '../../services/mizikiEngine';
import {TrackArtwork} from '../TrackArtwork';

export interface PendingSelectionTrack {
  id: string;
  title: string;
  artist: string;
  source: 'local' | 'youtube';
  genre?: string;
  thumbnailUrl?: string;
  durationSec: number;
}

interface ClientRequestConfirmModalProps {
  track: PendingSelectionTrack;
  nickname: string;
  tableLabel: string;
  dedication: string;
  priorityCode: string;
  submitting: boolean;
  loyalty?: ClientLoyaltySummary;
  useLoyaltyPriority?: boolean;
  onNicknameChange: (val: string) => void;
  onTableLabelChange: (val: string) => void;
  onDedicationChange: (val: string) => void;
  onPriorityCodeChange: (val: string) => void;
  onToggleUseLoyaltyPriority?: (next: boolean) => void;
  onOpenLoyaltyModal?: () => void;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

export const ClientRequestConfirmModal: React.FC<ClientRequestConfirmModalProps> = ({
  track,
  nickname,
  tableLabel,
  dedication,
  priorityCode,
  submitting,
  loyalty,
  useLoyaltyPriority = true,
  onNicknameChange,
  onTableLabelChange,
  onDedicationChange,
  onPriorityCodeChange,
  onToggleUseLoyaltyPriority,
  onOpenLoyaltyModal,
  onConfirm,
  onClose,
}) => {
  const [showVipInput, setShowVipInput] = useState(Boolean(priorityCode.trim()));

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, submitting]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nickname.trim() || submitting) return;
    void onConfirm();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-track-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/85 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-3xl border border-white/15 bg-[#0A0A0C] px-5 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:p-6">
        <div
          className="mx-auto mb-3 mt-1 h-1.5 w-10 rounded-full bg-zinc-700 sm:hidden"
          aria-hidden="true"
        />
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
          <div className="flex min-w-0 items-center gap-3">
            <TrackArtwork
              title={track.title}
              artist={track.artist}
              genre={track.genre}
              thumbnailUrl={track.thumbnailUrl}
              size="sm"
            />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-red-400">
                {track.source === 'youtube' ? 'Clip YouTube' : track.genre || 'Catalogue DJ'}
                {track.durationSec > 0 ? ` · ${formatDuration(track.durationSec)}` : ''}
              </p>
              <h2
                id="confirm-track-title"
                className="truncate font-display text-base font-bold text-white"
              >
                {track.title}
              </h2>
              <p className="truncate text-xs text-zinc-400">{track.artist}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label
              htmlFor="quick-send-nickname"
              className="flex items-center gap-1.5 text-xs font-medium text-zinc-300"
            >
              <User className="h-3.5 w-3.5 text-red-400" />
              <span>Votre prénom (affiché sur l’écran TV)</span>
            </label>
            <input
              id="quick-send-nickname"
              type="text"
              required
              autoFocus={!nickname.trim()}
              maxLength={40}
              value={nickname}
              onChange={(e) => onNicknameChange(e.target.value)}
              placeholder="Ex : Marc, Nadia..."
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-black px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="quick-send-table"
              className="flex items-center gap-1.5 text-xs font-medium text-zinc-400"
            >
              <MapPin className="h-3.5 w-3.5 text-red-400" />
              <span>Table ou zone (facultatif)</span>
            </label>
            <input
              id="quick-send-table"
              type="text"
              maxLength={24}
              value={tableLabel}
              onChange={(e) => onTableLabelChange(e.target.value)}
              placeholder="Ex : Table 4, Terrasse..."
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-black px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs font-medium text-zinc-300">
              <label htmlFor="quick-send-dedication" className="flex items-center gap-1.5">
                <MessageSquareQuote className="h-3.5 w-3.5 text-red-400" />
                <span>Petit mot dédicace (facultatif)</span>
              </label>
              <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                {dedication.length}/140
              </span>
            </div>
            <input
              id="quick-send-dedication"
              type="text"
              maxLength={140}
              value={dedication}
              onChange={(e) => onDedicationChange(e.target.value)}
              placeholder="Ex : Joyeux anniversaire à la Table 4 !"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-black px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
            />
          </div>

          {loyalty?.enabled && (
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                loyalty.unlocked
                  ? 'border-emerald-500/40 bg-emerald-950/25'
                  : 'border-white/10 bg-black'
              }`}
            >
              {loyalty.unlocked ? (
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <Award className="h-4 w-4 shrink-0 text-emerald-400" />
                    <div className="min-w-0">
                      <p className="font-semibold text-white">
                        Priorité Habitué débloquée ({loyalty.score}/{loyalty.threshold})
                      </p>
                      <p className="text-[11px] text-emerald-200/90">
                        Passe en tête de file gratuitement
                      </p>
                    </div>
                  </div>
                  {onToggleUseLoyaltyPriority && (
                    <button
                      type="button"
                      onClick={() => onToggleUseLoyaltyPriority(!useLoyaltyPriority)}
                      className={`inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl px-3 text-xs font-semibold transition-all active:scale-[0.97] cursor-pointer ${
                        useLoyaltyPriority
                          ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                          : 'border border-white/15 bg-white/5 text-zinc-300'
                      }`}
                    >
                      {useLoyaltyPriority ? 'Activée' : 'Désactivée'}
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0 text-zinc-300">
                    <Award className="h-4 w-4 shrink-0 text-amber-300" />
                    <span className="truncate">
                      Fidélité <strong className="font-mono text-amber-300 tabular-nums">{loyalty.score}/{loyalty.threshold}</strong> · encore {loyalty.remaining} pour la priorité
                    </span>
                  </div>
                  {onOpenLoyaltyModal && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenLoyaltyModal();
                      }}
                      className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 cursor-pointer"
                    >
                      Voir
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {showVipInput ? (
            <div className="space-y-2">
              <label
                htmlFor="quick-send-vip"
                className="flex items-center gap-1.5 text-xs font-medium text-amber-300"
              >
                <Ticket className="h-3.5 w-3.5" />
                <span>Code VIP Comptoir (cadeau DJ, facultatif)</span>
              </label>
              <input
                id="quick-send-vip"
                type="text"
                maxLength={12}
                value={priorityCode}
                onChange={(e) =>
                  onPriorityCodeChange(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                }
                placeholder="Ex : K7P2"
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-black px-3.5 py-2 font-mono text-sm uppercase tracking-widest text-amber-200 placeholder:normal-case placeholder:tracking-normal placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowVipInput(true)}
              className="-ml-2 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 text-xs font-medium text-zinc-400 hover:text-amber-300 cursor-pointer"
            >
              <Ticket className="h-3.5 w-3.5" />
              <span>J’ai un code cadeau du comptoir</span>
            </button>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="inline-flex min-h-[48px] flex-[1] items-center justify-center rounded-xl border border-white/15 bg-white/5 px-4 text-xs font-semibold text-zinc-300 transition-all hover:bg-white/10 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={!nickname.trim() || submitting}
              className="inline-flex min-h-[48px] flex-[2] items-center justify-center gap-2 rounded-xl bg-red-600 px-5 text-sm font-semibold text-white transition-all hover:bg-red-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Send className="h-4 w-4" />
              <span>{submitting ? 'Envoi...' : 'Envoyer au DJ'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
