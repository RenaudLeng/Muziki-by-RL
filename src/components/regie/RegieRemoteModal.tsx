import {
  Cake,
  Check,
  Crown,
  Flame,
  Lock,
  Pause,
  Play,
  SkipForward,
  Smartphone,
  Sparkles,
  Unlock,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import {toggleTrackPlayPause, updateBarConfiguration} from '../../services/mizikiEngine';
import {rejectRequest} from '../../services/regieQueueService';
import {
  clearBarSpotlight,
  SPOTLIGHT_META,
  triggerBarSpotlight,
} from '../../services/venueExtensionsService';
import {
  BarDocument,
  BarSpotlightExtension,
  SpotlightKind,
  TrackRequestDocument,
} from '../../types/miziki';

interface RegieRemoteModalProps {
  barId: string;
  bar: BarDocument;
  pendingRequests: TrackRequestDocument[];
  queueCount: number;
  canStartPlayback: boolean;
  spotlight: BarSpotlightExtension | null;
  onAdvance: (stopOnly: boolean) => Promise<void>;
  onAcceptRequest: (req: TrackRequestDocument, startImmediately?: boolean) => Promise<void>;
  onActionError: (err: unknown, fallback: string) => void;
  onClose: () => void;
}

export const RegieRemoteModal: React.FC<RegieRemoteModalProps> = ({
  barId,
  bar,
  pendingRequests,
  queueCount,
  canStartPlayback,
  spotlight,
  onAdvance,
  onAcceptRequest,
  onActionError,
  onClose,
}) => {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const currentTrack = bar.currentTrack || null;
  const topPending = pendingRequests[0] || null;
  const activeSpotlight =
    spotlight && spotlight.active && spotlight.endsAtMs > nowMs ? spotlight : null;

  const flashFeedback = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 2200);
  };

  const handleTogglePlay = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (!currentTrack) {
        await onAdvance(false);
      } else {
        await toggleTrackPlayPause({barId, currentTrack});
      }
    } catch (err) {
      onActionError(err, 'Impossible de modifier la lecture.');
    } finally {
      setBusy(false);
    }
  };

  const handleSkip = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onAdvance(false);
      flashFeedback('Passage au titre suivant.');
    } finally {
      setBusy(false);
    }
  };

  const handleVolumeDelta = async (nextVolRaw: number) => {
    if (busy) return;
    const nextVol = Math.max(0, Math.min(100, Math.round(nextVolRaw)));
    setBusy(true);
    try {
      await updateBarConfiguration({
        barId,
        config: {
          ...bar.configuration,
          volume: nextVol,
        },
      });
    } catch (err) {
      onActionError(err, 'Impossible de régler le volume.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleQueueOpen = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await updateBarConfiguration({
        barId,
        config: {
          ...bar.configuration,
          queueOpen: !bar.configuration.queueOpen,
        },
      });
      flashFeedback(!bar.configuration.queueOpen ? 'File ouverte aux clients.' : 'File mise en pause.');
    } catch (err) {
      onActionError(err, 'Impossible de modifier l’accès à la file.');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickApprove = async () => {
    if (!topPending || busy) return;
    setBusy(true);
    try {
      await onAcceptRequest(topPending, false);
      flashFeedback(`Validé : ${topPending.title}`);
    } finally {
      setBusy(false);
    }
  };

  const handleQuickReject = async () => {
    if (!topPending || busy) return;
    setBusy(true);
    try {
      await rejectRequest({
        barId,
        requestId: topPending.id,
        clientUid: topPending.uid,
      });
      flashFeedback('Demande refusée.');
    } catch (err) {
      onActionError(err, 'Impossible de refuser cette demande.');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickSpotlight = async (kind: SpotlightKind) => {
    if (busy) return;
    setBusy(true);
    try {
      const meta = SPOTLIGHT_META[kind];
      await triggerBarSpotlight({
        barId,
        ownerUid: bar.ownerUid,
        kind,
        headline: meta.defaultHeadline,
        message: meta.defaultMessage,
        durationSec: 14,
      });
      flashFeedback(`Projecteur « ${meta.label} » envoyé sur l’écran TV.`);
    } finally {
      setBusy(false);
    }
  };

  const handleStopSpotlight = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await clearBarSpotlight(barId);
      flashFeedback('Coup de projecteur retiré.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Télécommande DJ Live"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-3xl border border-white/15 bg-[#0A0A0C] p-5 shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-600/20 text-red-400">
              <Smartphone className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-white">Télécommande DJ Live</h2>
              <p className="text-[11px] text-zinc-400">
                Pilotage rapide en salle · {queueCount} en file
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la télécommande"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 text-zinc-300 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {feedback && (
          <div className="mt-3 rounded-xl border border-emerald-500/35 bg-emerald-950/35 px-3 py-2 text-xs font-medium text-emerald-200">
            {feedback}
          </div>
        )}

        {/* Current track + main transport */}
        <div className="mt-4 rounded-2xl border border-white/10 bg-black p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-red-400">
            {currentTrack
              ? currentTrack.status === 'playing' && !bar.configuration.globalPaused
                ? 'En lecture'
                : 'En pause'
              : 'Lecteur prêt'}
          </p>
          <p className="mt-1 truncate font-display text-base font-bold text-white">
            {currentTrack?.title || 'Aucun titre en cours'}
          </p>
          <p className="truncate text-xs text-zinc-400">
            {currentTrack
              ? `${currentTrack.artist} · ${currentTrack.clientName}`
              : 'Lancez la file ou l’ambiance'}
          </p>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={busy || (!currentTrack && !canStartPlayback)}
              onClick={() => void handleTogglePlay()}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {currentTrack?.status === 'playing' ? (
                <>
                  <Pause className="h-4 w-4" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  <span>{currentTrack ? 'Reprendre' : 'Lancer'}</span>
                </>
              )}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSkip()}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-sm font-semibold text-white hover:bg-white/10 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <SkipForward className="h-4 w-4" />
              <span>Suivant</span>
            </button>
          </div>
        </div>

        {/* Volume & Queue Lock */}
        <div className="mt-3 grid grid-cols-4 gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleVolumeDelta(bar.configuration.volume - 10)}
            className="inline-flex min-h-[46px] items-center justify-center rounded-xl border border-white/10 bg-black text-xs font-semibold text-zinc-200 hover:border-red-500/40 cursor-pointer tabular-nums"
          >
            -10%
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void handleVolumeDelta(bar.configuration.volume === 0 ? 80 : 0)
            }
            className="inline-flex min-h-[46px] items-center justify-center gap-1 rounded-xl border border-white/10 bg-black text-xs font-semibold text-zinc-200 hover:border-red-500/40 cursor-pointer tabular-nums"
          >
            {bar.configuration.volume === 0 ? (
              <VolumeX className="h-3.5 w-3.5 text-red-400" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-red-400" />
            )}
            <span>{bar.configuration.volume}%</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleVolumeDelta(bar.configuration.volume + 10)}
            className="inline-flex min-h-[46px] items-center justify-center rounded-xl border border-white/10 bg-black text-xs font-semibold text-zinc-200 hover:border-red-500/40 cursor-pointer tabular-nums"
          >
            +10%
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleToggleQueueOpen()}
            className={`inline-flex min-h-[46px] items-center justify-center gap-1 rounded-xl border px-2 text-xs font-semibold cursor-pointer whitespace-nowrap ${
              bar.configuration.queueOpen
                ? 'border-emerald-500/35 bg-emerald-950/30 text-emerald-200'
                : 'border-red-500/40 bg-red-950/30 text-red-200'
            }`}
          >
            {bar.configuration.queueOpen ? (
              <>
                <Unlock className="h-3.5 w-3.5" />
                <span>Ouverte</span>
              </>
            ) : (
              <>
                <Lock className="h-3.5 w-3.5" />
                <span>Fermée</span>
              </>
            )}
          </button>
        </div>

        {/* Top pending request 1-tap moderation */}
        <div className="mt-3 rounded-2xl border border-white/10 bg-black p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-zinc-300">Prochaine demande</span>
            <span className="font-mono text-zinc-500 tabular-nums">
              {pendingRequests.length} en attente
            </span>
          </div>
          {topPending ? (
            <div className="mt-2 flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">{topPending.title}</p>
                <p className="truncate text-xs text-zinc-400">
                  {topPending.nickname}
                  {topPending.tableLabel ? ` · ${topPending.tableLabel}` : ''}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleQuickApprove()}
                  aria-label="Valider cette demande"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
                >
                  <Check className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleQuickReject()}
                  aria-label="Refuser cette demande"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 text-zinc-300 hover:bg-red-500/20 hover:text-red-300 disabled:opacity-50 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            <p className="mt-1.5 text-xs text-zinc-500">Aucune demande client à modérer.</p>
          )}
        </div>

        {/* 1-tap TV Spotlight triggers */}
        <div className="mt-3 rounded-2xl border border-white/10 bg-black p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              <span>Flash Écran TV (14s)</span>
            </span>
            {activeSpotlight && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleStopSpotlight()}
                className="text-[11px] font-semibold text-red-400 underline hover:text-red-300 cursor-pointer"
              >
                Retirer
              </button>
            )}
          </div>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleQuickSpotlight('birthday')}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 cursor-pointer whitespace-nowrap"
            >
              <Cake className="h-3.5 w-3.5 shrink-0" />
              <span>Anniv.</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleQuickSpotlight('vip')}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-red-500/35 bg-red-500/10 px-2 text-xs font-semibold text-red-200 hover:bg-red-500/20 cursor-pointer whitespace-nowrap"
            >
              <Crown className="h-3.5 w-3.5 shrink-0" />
              <span>Table VIP</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleQuickSpotlight('happy_hour')}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20 cursor-pointer whitespace-nowrap"
            >
              <Flame className="h-3.5 w-3.5 shrink-0" />
              <span>Happy Hr</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
