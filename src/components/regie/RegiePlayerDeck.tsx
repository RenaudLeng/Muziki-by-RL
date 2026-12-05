import {Pause, Play, SkipForward, Square, Volume2} from 'lucide-react';
import React from 'react';
import {formatDuration, toggleTrackPlayPause, updateBarConfiguration} from '../../services/mizikiEngine';
import {BarDocument} from '../../types/miziki';
import {YouTubePlayer} from '../YouTubePlayer';

interface RegiePlayerDeckProps {
  barId: string;
  bar: BarDocument;
  elapsedSec: number;
  maxDurationSec: number;
  remainingSec: number;
  progressPct: number;
  canStartPlayback: boolean;
  audioError: string | null;
  needsAudioUnlock: boolean;
  onUnlockAudio: () => void;
  onSetAudioError: (msg: string | null) => void;
  onAdvance: (stopOnly: boolean) => Promise<void>;
  onMarkMissingLocalUnavailable: () => Promise<void>;
}

export const RegiePlayerDeck: React.FC<RegiePlayerDeckProps> = ({
  barId,
  bar,
  elapsedSec,
  maxDurationSec,
  remainingSec,
  progressPct,
  canStartPlayback,
  audioError,
  needsAudioUnlock,
  onUnlockAudio,
  onSetAudioError,
  onAdvance,
  onMarkMissingLocalUnavailable,
}) => {
  const currentTrack = bar.currentTrack || null;

  return (
    <section className="mb-6 rounded-2xl border border-white/10 bg-[#0A0A0C] p-6">
      <div className="grid items-center gap-6 lg:grid-cols-12">
        {/* Media Preview / YouTube Official Player */}
        <div className="lg:col-span-4">
          {currentTrack?.source === 'youtube' && currentTrack.youtubeVideoId ? (
            <YouTubePlayer
              videoId={currentTrack.youtubeVideoId}
              isPlaying={currentTrack.status === 'playing' && !bar.configuration.globalPaused}
              volume={bar.configuration.volume}
              startAtSec={elapsedSec}
              onEnded={() => void onAdvance(false)}
              onErrorFallback={(msg) => onSetAudioError(msg)}
              className="aspect-video w-full"
            />
          ) : (
            <div className="flex items-center gap-4">
              <img
                src="/src/assets/images/vinyl_lounge_cover_1796374918858.jpg"
                alt={currentTrack?.title || 'En attente'}
                referrerPolicy="no-referrer"
                className="h-24 w-24 shrink-0 rounded-2xl border border-red-500/20 object-cover"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-red-400">
                  {currentTrack
                    ? currentTrack.source === 'ambient'
                      ? 'Ambiance locale'
                      : 'Fichier local (IndexedDB)'
                    : 'Lecteur prêt'}
                </p>
                <h2 className="mt-1 truncate font-display text-xl font-bold text-white">
                  {currentTrack?.title || 'Aucun titre en lecture'}
                </h2>
                <p className="truncate text-sm text-zinc-300">
                  {currentTrack?.artist || 'Lancez la file ou la playlist d’ambiance'}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Track Info + Progress + Transport Controls */}
        <div className="space-y-4 lg:col-span-8">
          {currentTrack?.source === 'youtube' && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="truncate font-display text-xl font-bold text-white">
                  {currentTrack.title}
                </h2>
                <p className="truncate text-sm text-zinc-300">
                  {currentTrack.artist} · YouTube Officiel
                </p>
              </div>
              <span className="text-xs font-medium text-red-300">
                Demandé par {currentTrack.clientName}
              </span>
            </div>
          )}

          {currentTrack && currentTrack.source !== 'youtube' && (
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>
                Client : <strong className="text-red-300">{currentTrack.clientName}</strong>
              </span>
              <span>
                {currentTrack.status === 'paused' || bar.configuration.globalPaused
                  ? 'En pause'
                  : 'Lecture en cours'}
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
          </div>

          {audioError && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/30 bg-red-950/30 px-3.5 py-2.5 text-xs text-red-200">
              <span>{audioError}</span>
              <div className="flex items-center gap-2">
                {currentTrack?.localTrackId && (
                  <button
                    type="button"
                    onClick={() => void onMarkMissingLocalUnavailable()}
                    className="rounded-lg border border-red-400/40 px-2.5 py-1 font-medium text-red-200 hover:bg-red-500/20 cursor-pointer"
                  >
                    Masquer ce titre
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void onAdvance(false)}
                  className="rounded-lg bg-red-500 px-3 py-1 font-semibold text-white cursor-pointer"
                >
                  Passer au suivant
                </button>
              </div>
            </div>
          )}

          {needsAudioUnlock && (
            <button
              type="button"
              onClick={onUnlockAudio}
              className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
            >
              Activer la sortie audio du navigateur
            </button>
          )}

          {/* Controls Row */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              {!currentTrack ? (
                <button
                  type="button"
                  onClick={() => void onAdvance(false)}
                  disabled={!canStartPlayback}
                  className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-50 cursor-pointer"
                >
                  <Play className="h-4 w-4" />
                  <span>Lancer la lecture</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void toggleTrackPlayPause({barId, currentTrack})}
                  className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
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
                </button>
              )}

              <button
                type="button"
                onClick={() => void onAdvance(false)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-medium text-white hover:bg-white/10 cursor-pointer"
              >
                <SkipForward className="h-4 w-4" />
                <span>Suivant</span>
              </button>

              <button
                type="button"
                onClick={() => void onAdvance(true)}
                disabled={!currentTrack}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-medium text-zinc-300 hover:bg-white/10 disabled:opacity-40 cursor-pointer"
              >
                <Square className="h-3.5 w-3.5" />
                <span>Arrêter</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  void updateBarConfiguration({
                    barId,
                    config: {
                      ...bar.configuration,
                      globalPaused: !bar.configuration.globalPaused,
                    },
                  })
                }
                className={`rounded-xl border px-3 py-2.5 text-xs font-medium cursor-pointer ${
                  bar.configuration.globalPaused
                    ? 'border-red-500/40 bg-red-500/20 text-red-200'
                    : 'border-white/15 bg-white/5 text-zinc-300 hover:bg-white/10'
                }`}
              >
                {bar.configuration.globalPaused ? 'Pause générale ACTIVE' : 'Pause générale'}
              </button>
            </div>

            {/* Volume & Quick Toggles */}
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-xs text-zinc-300">
                <Volume2 className="h-4 w-4 text-red-400" />
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={bar.configuration.volume}
                  onChange={(e) =>
                    void updateBarConfiguration({
                      barId,
                      config: {
                        ...bar.configuration,
                        volume: Number(e.target.value),
                      },
                    })
                  }
                  className="w-24 accent-red-600 cursor-pointer"
                />
                <span className="w-8 font-mono tabular-nums">{bar.configuration.volume}%</span>
              </label>

              <button
                type="button"
                onClick={() =>
                  void updateBarConfiguration({
                    barId,
                    config: {
                      ...bar.configuration,
                      ambientEnabled: !bar.configuration.ambientEnabled,
                    },
                  })
                }
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  bar.configuration.ambientEnabled
                    ? 'border-red-500/40 bg-red-600/15 text-red-300'
                    : 'border-white/10 text-zinc-400'
                }`}
              >
                Ambiance auto : {bar.configuration.ambientEnabled ? 'ON' : 'OFF'}
              </button>

              <button
                type="button"
                onClick={() =>
                  void updateBarConfiguration({
                    barId,
                    config: {
                      ...bar.configuration,
                      queueOpen: !bar.configuration.queueOpen,
                    },
                  })
                }
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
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
