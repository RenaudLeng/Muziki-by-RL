import {Pause, Play, PlusCircle, SkipForward, Square, Volume2} from 'lucide-react';
import React, {useState} from 'react';
import {FIRESTORE_DATABASE_ID} from '../../lib/firebase';
import {
  extendCurrentTrackDuration,
  formatDuration,
  toggleTrackPlayPause,
  updateBarConfiguration,
} from '../../services/mizikiEngine';
import {BarDocument} from '../../types/miziki';
import {TrackArtwork} from '../TrackArtwork';
import {YouTubePlayer} from '../YouTubePlayer';

export interface RegieNextUpSummary {
  title: string;
  artist: string;
  clientName: string;
  isAmbient?: boolean;
}

interface RegiePlayerDeckProps {
  barId: string;
  bar: BarDocument;
  elapsedSec: number;
  maxDurationSec: number;
  remainingSec: number;
  progressPct: number;
  canStartPlayback: boolean;
  nextUpTrack?: RegieNextUpSummary | null;
  audioError: string | null;
  needsAudioUnlock: boolean;
  isPasswordUnverified?: boolean;
  onSignInGoogle?: () => Promise<void>;
  onOpenDiagnostic?: () => void;
  onUnlockAudio: () => void;
  onSetAudioError: (msg: string | null) => void;
  onAdvance: (stopOnly: boolean) => Promise<void>;
  onMarkMissingLocalUnavailable: () => Promise<void>;
}

function formatDeckError(err: unknown, fallback: string, isPasswordUnverified: boolean): string {
  let code = (err as {code?: string})?.code || '';
  const rawMsg = err instanceof Error ? err.message : String(err);
  let parsedPath: string | null = null;
  let parsedOp: string | null = null;
  let innerError = rawMsg;
  if (rawMsg.startsWith('{')) {
    try {
      const parsed = JSON.parse(rawMsg) as {
        error?: string;
        errorCode?: string;
        path?: string | null;
        operationType?: string;
      };
      if (!code && parsed.errorCode) code = parsed.errorCode;
      if (parsed.path) parsedPath = parsed.path;
      if (parsed.operationType) parsedOp = parsed.operationType;
      if (parsed.error) innerError = parsed.error;
    } catch {
      // Ignore non-JSON error message
    }
  }
  const msg = innerError.toLowerCase();
  if (code === 'permission-denied' || msg.includes('permission') || msg.includes('insufficient')) {
    const dbShort = FIRESTORE_DATABASE_ID ? FIRESTORE_DATABASE_ID.slice(-8) : 'default';
    const target = parsedPath ? `${parsedOp ? `${parsedOp}:` : ''}${parsedPath}` : '';
    const detail = ` (${target ? `${target} · ` : ''}db:${dbShort})`;
    return isPasswordUnverified
      ? `Autorisation refusée pour ce compte par mot de passe${detail} : vérifiez que les règles Firestore à jour sont publiées sur cette base ou cliquez sur « Continuer avec Google ».`
      : `Autorisation refusée pour piloter cette salle${detail}. Vérifiez que votre compte Gérant/DJ est actif pour cet établissement et que les règles Firestore sont publiées sur cette base.`;
  }
  if (code === 'unavailable' || msg.includes('offline')) {
    return 'Connexion internet interrompue. Vérifiez le réseau et réessayez.';
  }
  return fallback;
}

export const RegiePlayerDeck: React.FC<RegiePlayerDeckProps> = ({
  barId,
  bar,
  elapsedSec,
  maxDurationSec,
  remainingSec,
  progressPct,
  canStartPlayback,
  nextUpTrack,
  audioError,
  needsAudioUnlock,
  isPasswordUnverified = false,
  onSignInGoogle,
  onOpenDiagnostic,
  onUnlockAudio,
  onSetAudioError,
  onAdvance,
  onMarkMissingLocalUnavailable,
}) => {
  const currentTrack = bar.currentTrack || null;
  const [extending, setExtending] = useState(false);

  const handleExtend60s = async () => {
    if (!currentTrack || extending) return;
    setExtending(true);
    try {
      await extendCurrentTrackDuration({barId, currentTrack, extraSec: 60});
      onSetAudioError(null);
    } catch (err) {
      onSetAudioError(
        formatDeckError(err, 'Impossible de prolonger le morceau.', isPasswordUnverified)
      );
    } finally {
      setExtending(false);
    }
  };

  const handleTogglePlayPause = async () => {
    if (!currentTrack) return;
    try {
      await toggleTrackPlayPause({barId, currentTrack});
      onSetAudioError(null);
    } catch (err) {
      onSetAudioError(
        formatDeckError(err, 'Impossible de modifier la lecture.', isPasswordUnverified)
      );
    }
  };

  const handleConfigPatch = async (patch: Partial<BarDocument['configuration']>, fallback: string) => {
    try {
      await updateBarConfiguration({
        barId,
        config: {
          ...bar.configuration,
          ...patch,
        },
      });
      onSetAudioError(null);
    } catch (err) {
      onSetAudioError(formatDeckError(err, fallback, isPasswordUnverified));
    }
  };

  const isPermissionAlert = Boolean(
    audioError && audioError.toLowerCase().includes('autorisation refusée')
  );
  const isLocalAudioMissingAlert = Boolean(
    audioError &&
      (audioError.toLowerCase().includes('introuvable') ||
        audioError.toLowerCase().includes('fichier audio'))
  );

  const isYouTubeDeck = Boolean(
    currentTrack?.source === 'youtube' && currentTrack.youtubeVideoId
  );
  const isDeckPlaying = Boolean(
    currentTrack?.status === 'playing' && !bar.configuration.globalPaused
  );

  return (
    <section className="mb-5 rounded-2xl border border-white/10 bg-[#0A0A0C] p-4 sm:p-5">
      <div className="grid items-center gap-5 lg:grid-cols-12">
        {/* Media Preview / YouTube Official Player */}
        <div className={isYouTubeDeck ? 'lg:col-span-4' : 'lg:col-span-5'}>
          {isYouTubeDeck && currentTrack?.youtubeVideoId ? (
            <YouTubePlayer
              videoId={currentTrack.youtubeVideoId}
              isPlaying={isDeckPlaying}
              volume={bar.configuration.volume}
              startAtSec={elapsedSec >= Math.max(0, maxDurationSec - 5) ? 0 : elapsedSec}
              onEnded={() => void onAdvance(false)}
              onErrorFallback={(msg) => onSetAudioError(msg)}
              className="aspect-video w-full"
            />
          ) : (
            <div className="flex items-center gap-4 sm:gap-5">
              <div className="relative shrink-0 pr-3 sm:pr-4">
                <div
                  aria-hidden="true"
                  className={`rlm-disc-spin pointer-events-none absolute right-0 top-1/2 h-20 w-20 -translate-y-1/2 rounded-full border border-white/15 bg-[radial-gradient(circle,#27272a_0%,#09090b_55%,#18181b_76%,#000000_100%)] shadow-xl ${
                    isDeckPlaying ? '' : 'rlm-disc-paused opacity-75'
                  }`}
                >
                  <div className="absolute inset-3 rounded-full border border-white/10" />
                  <div className="absolute inset-6 rounded-full border border-red-500/35" />
                </div>
                <TrackArtwork
                  title={currentTrack?.title}
                  artist={currentTrack?.artist}
                  size="lg"
                  isPlaying={isDeckPlaying}
                  className="relative shadow-[0_10px_28px_rgba(0,0,0,0.85)]"
                />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold tracking-wide text-red-400">
                  {currentTrack
                    ? currentTrack.source === 'ambient'
                      ? 'Ambiance auto'
                      : 'Musique de l’appareil'
                    : 'Lecteur prêt'}
                </p>
                <h2 className="mt-1 line-clamp-2 font-display text-lg font-bold leading-snug text-white sm:text-xl">
                  {currentTrack?.title || 'Aucun titre en lecture'}
                </h2>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-400 sm:text-sm">
                  {currentTrack?.artist ||
                    'Lancez la file d’attente ou l’ambiance du bar.'}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Track Info + Progress + Transport Controls */}
        <div className={`space-y-4 ${isYouTubeDeck ? 'lg:col-span-8' : 'lg:col-span-7'}`}>
          {currentTrack?.source === 'youtube' && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="truncate font-display text-xl font-bold text-white">
                  {currentTrack.title}
                </h2>
                <p className="truncate text-sm text-zinc-300">
                  {currentTrack.artist} · YouTube
                </p>
              </div>
              <span className="text-xs font-medium text-red-300">
                Choisi par {currentTrack.clientName}
              </span>
            </div>
          )}

          {currentTrack && currentTrack.source !== 'youtube' && (
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>
                Choisi par <strong className="text-red-300">{currentTrack.clientName}</strong>
              </span>
              <span>
                {currentTrack.status === 'paused' || bar.configuration.globalPaused
                  ? 'En pause'
                  : 'En cours'}
              </span>
            </div>
          )}

          {currentTrack?.dedication && (
            <div className="rounded-xl border border-red-500/25 bg-black px-3.5 py-2 text-xs text-red-100">
              Dédicace à l’écran :{' '}
              <span className="font-medium text-white">« {currentTrack.dedication} »</span>
            </div>
          )}

          {/* Progress & Chronometer */}
          <div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-red-600 transition-all duration-300"
                style={{width: `${progressPct}%`}}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between font-mono text-xs text-zinc-400 tabular-nums">
              <span>Écoulé : {formatDuration(elapsedSec)}</span>
              <span className="font-semibold text-red-400">
                Restant : {formatDuration(remainingSec)}
              </span>
              <span>Max : {formatDuration(maxDurationSec)}</span>
            </div>
            {nextUpTrack && (
              <p className="mt-2 truncate border-t border-white/5 pt-2 text-xs text-zinc-400">
                <span className="font-semibold text-red-400">À suivre :</span>{' '}
                <span className="font-medium text-zinc-200">{nextUpTrack.title}</span> —{' '}
                {nextUpTrack.artist}
                <span className="text-zinc-500">
                  {nextUpTrack.isAmbient ? ' · Ambiance auto' : ` · ${nextUpTrack.clientName}`}
                </span>
              </p>
            )}
          </div>

          {audioError && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/30 bg-red-950/30 px-3.5 py-2.5 text-xs text-red-200">
              <span className="min-w-0 flex-1">{audioError}</span>
              <div className="flex flex-wrap items-center gap-2">
                {isPermissionAlert && isPasswordUnverified && onSignInGoogle && (
                  <button
                    type="button"
                    onClick={() => void onSignInGoogle()}
                    className="min-h-[38px] rounded-lg bg-white px-3 py-1 font-semibold text-black hover:bg-zinc-200 cursor-pointer"
                  >
                    Continuer avec Google
                  </button>
                )}
                {isPermissionAlert && onOpenDiagnostic && (
                  <button
                    type="button"
                    onClick={onOpenDiagnostic}
                    className="min-h-[38px] rounded-lg border border-red-400/40 bg-red-500/15 px-3 py-1 font-semibold text-red-100 hover:bg-red-500/25 whitespace-nowrap cursor-pointer"
                  >
                    Diagnostic Firestore
                  </button>
                )}
                {isLocalAudioMissingAlert && currentTrack?.localTrackId && (
                  <button
                    type="button"
                    onClick={() => void onMarkMissingLocalUnavailable()}
                    className="min-h-[38px] rounded-lg border border-red-400/40 px-2.5 py-1 font-medium text-red-200 hover:bg-red-500/20 cursor-pointer"
                  >
                    Masquer ce titre
                  </button>
                )}
                {!isPermissionAlert && (currentTrack || isLocalAudioMissingAlert) && (
                  <button
                    type="button"
                    onClick={() => void onAdvance(false)}
                    className="min-h-[38px] rounded-lg bg-red-500 px-3 py-1 font-semibold text-white cursor-pointer"
                  >
                    Passer au suivant
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onSetAudioError(null)}
                  className="min-h-[38px] rounded-lg border border-white/15 px-2.5 py-1 font-medium text-zinc-300 hover:bg-white/10 cursor-pointer"
                >
                  Fermer
                </button>
              </div>
            </div>
          )}

          {needsAudioUnlock && (
            <button
              type="button"
              onClick={onUnlockAudio}
              className="min-h-[44px] rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
            >
              Activer le son sur cet appareil
            </button>
          )}

          {/* Controls Row */}
          <div className="flex flex-col gap-3 pt-1 xl:flex-row xl:items-center xl:justify-between">
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
              {!currentTrack ? (
                <button
                  type="button"
                  onClick={() => void onAdvance(false)}
                  disabled={!canStartPlayback}
                  title="Lancer la lecture (touche Espace)"
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <Play className="h-4 w-4" />
                  <span>Lancer</span>
                  <kbd className="hidden rounded border border-white/25 bg-black/35 px-1.5 py-0.5 font-mono text-[10px] font-medium text-white/90 md:inline">
                    Espace
                  </kbd>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleTogglePlayPause()}
                  title="Lecture / Pause (touche Espace)"
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer whitespace-nowrap"
                >
                  {currentTrack.status === 'playing' ? (
                    <>
                      <Pause className="h-4 w-4" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" />
                      <span>Reprendre</span>
                    </>
                  )}
                  <kbd className="hidden rounded border border-white/25 bg-black/35 px-1.5 py-0.5 font-mono text-[10px] font-medium text-white/90 md:inline">
                    Espace
                  </kbd>
                </button>
              )}

              <button
                type="button"
                onClick={() => void onAdvance(false)}
                title="Morceau suivant (touche N)"
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-medium text-white hover:bg-white/10 cursor-pointer whitespace-nowrap"
              >
                <SkipForward className="h-4 w-4" />
                <span>Suivant</span>
                <kbd className="hidden rounded border border-white/15 bg-black/50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-zinc-400 md:inline">
                  N
                </kbd>
              </button>

              <button
                type="button"
                onClick={() => void handleExtend60s()}
                disabled={!currentTrack || extending}
                title="Ajouter 60 secondes au morceau en cours"
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-medium text-zinc-200 hover:border-red-500/40 hover:bg-white/10 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                <PlusCircle className="h-3.5 w-3.5 text-red-400" />
                <span>+60s</span>
              </button>

              <button
                type="button"
                onClick={() => void onAdvance(true)}
                disabled={!currentTrack}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-medium text-zinc-300 hover:bg-white/10 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                <Square className="h-3.5 w-3.5" />
                <span>Arrêter</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  void handleConfigPatch(
                    {globalPaused: !bar.configuration.globalPaused},
                    'Impossible de changer la pause générale.'
                  )
                }
                className={`min-h-[44px] rounded-xl border px-3 py-2.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                  bar.configuration.globalPaused
                    ? 'border-red-500/40 bg-red-500/20 text-red-200'
                    : 'border-white/15 bg-white/5 text-zinc-300 hover:bg-white/10'
                }`}
              >
                {bar.configuration.globalPaused ? 'En pause générale' : 'Pause générale'}
              </button>
            </div>

            {/* Volume & Quick Toggles */}
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex min-h-[44px] items-center gap-2 rounded-xl border border-white/10 bg-black/60 px-3 text-xs text-zinc-300">
                <Volume2 className="h-4 w-4 shrink-0 text-red-400" />
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={bar.configuration.volume}
                  onChange={(e) =>
                    void handleConfigPatch(
                      {volume: Number(e.target.value)},
                      'Impossible de modifier le volume.'
                    )
                  }
                  className="w-24 accent-red-600 cursor-pointer"
                />
                <span className="w-8 font-mono tabular-nums">{bar.configuration.volume}%</span>
              </label>

              <button
                type="button"
                onClick={() =>
                  void handleConfigPatch(
                    {ambientEnabled: !bar.configuration.ambientEnabled},
                    'Impossible de modifier la musique d’ambiance.'
                  )
                }
                className={`min-h-[44px] rounded-xl border px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                  bar.configuration.ambientEnabled
                    ? 'border-red-500/40 bg-red-600/15 text-red-300'
                    : 'border-white/10 text-zinc-400'
                }`}
              >
                Ambiance : {bar.configuration.ambientEnabled ? 'ON' : 'OFF'}
              </button>

              <button
                type="button"
                onClick={() =>
                  void handleConfigPatch(
                    {queueOpen: !bar.configuration.queueOpen},
                    'Impossible d’ouvrir ou fermer la file.'
                  )
                }
                className={`min-h-[44px] rounded-xl border px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                  bar.configuration.queueOpen
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                    : 'border-red-500/30 bg-red-500/10 text-red-300'
                }`}
              >
                File : {bar.configuration.queueOpen ? 'Ouverte' : 'Fermée'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
