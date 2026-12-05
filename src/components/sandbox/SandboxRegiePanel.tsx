import {
  ArrowDown,
  ArrowUp,
  Check,
  ExternalLink,
  FolderUp,
  Pause,
  Play,
  SkipForward,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import React, {useState} from 'react';
import {YouTubePlayer} from '../YouTubePlayer';
import {formatDuration} from '../../services/mizikiEngine';
import {
  applyAcceptAllPending,
  applyAcceptRequest,
  applyRejectRequest,
  applyRemoveQueueItem,
  applySwapQueueOrder,
  applyTogglePlayPause,
  applyUpdateConfig,
  SANDBOX_BAR_ID,
  SandboxState,
} from '../../services/sandboxStore';

interface SandboxRegiePanelProps {
  state: SandboxState;
  elapsedSec: number;
  remainingSec: number;
  maxDurationSec: number;
  progressPct: number;
  needsAudioUnlock: boolean;
  audioNotice: string | null;
  importingFiles: boolean;
  onUnlockAudio: () => void;
  onAdvance: (stopOnly?: boolean) => void;
  onImportAudioFiles: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onCommit: (updater: (prev: SandboxState) => SandboxState) => void;
}

export const SandboxRegiePanel: React.FC<SandboxRegiePanelProps> = ({
  state,
  elapsedSec,
  remainingSec,
  maxDurationSec,
  progressPct,
  needsAudioUnlock,
  audioNotice,
  importingFiles,
  onUnlockAudio,
  onAdvance,
  onImportAudioFiles,
  onCommit,
}) => {
  const [subTab, setSubTab] = useState<'console' | 'library' | 'settings'>('console');
  const currentTrack = state.bar.currentTrack || null;
  const pendingRequests = state.requests.filter((r) => r.status === 'pending');

  return (
    <div className="space-y-6">
      {/* Player Deck */}
      <section className="rounded-xl border border-white/10 bg-[#0A0A0C] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
          <span>
            {!currentTrack
              ? 'À l’arrêt'
              : currentTrack.status === 'playing'
              ? 'En lecture'
              : 'En pause'}
          </span>
          <div className="flex items-center gap-3">
            <a
              href="/?mode=sandbox&panel=client"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:text-white"
            >
              <span>Ouvrir Client</span>
              <ExternalLink className="h-3 w-3" />
            </a>
            <a
              href="/?mode=sandbox&panel=tv"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:text-white"
            >
              <span>Ouvrir TV</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        {currentTrack ? (
          <div className="mt-3 space-y-3">
            <div className="flex items-baseline justify-between gap-4">
              <div className="min-w-0">
                <h1 className="truncate font-display text-xl font-bold text-white">
                  {currentTrack.title}
                </h1>
                <p className="truncate text-xs text-zinc-400">
                  {currentTrack.artist} · {currentTrack.clientName}
                </p>
              </div>
              <span className="shrink-0 font-mono text-sm font-semibold text-red-400 tabular-nums">
                -{formatDuration(remainingSec)} / {formatDuration(maxDurationSec)}
              </span>
            </div>

            {currentTrack.source === 'youtube' && currentTrack.youtubeVideoId && (
              <YouTubePlayer
                videoId={currentTrack.youtubeVideoId}
                isPlaying={
                  currentTrack.status === 'playing' && !state.bar.configuration.globalPaused
                }
                volume={state.bar.configuration.volume}
                startAtSec={elapsedSec}
                onEnded={() => onAdvance(false)}
                className="aspect-video w-full max-w-lg"
              />
            )}

            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-red-600 transition-all duration-300"
                style={{width: `${progressPct}%`}}
              />
            </div>
          </div>
        ) : (
          <p className="mt-3 text-sm text-zinc-400">
            Aucun titre en cours. Cliquez sur Lire ou Suivant.
          </p>
        )}

        {needsAudioUnlock && (
          <button
            type="button"
            onClick={onUnlockAudio}
            className="mt-3 rounded-lg border border-white/20 bg-white/5 px-3 py-1.5 text-xs text-white cursor-pointer"
          >
            Activer le son du navigateur
          </button>
        )}

        {audioNotice && <p className="mt-2 text-xs text-red-400">{audioNotice}</p>}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (!currentTrack) onAdvance(false);
                else onCommit(applyTogglePlayPause);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
            >
              {currentTrack?.status === 'playing' ? (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  <span>Lire</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => onAdvance(false)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3.5 py-2 text-xs text-white hover:border-white/30 cursor-pointer"
            >
              <SkipForward className="h-3.5 w-3.5" />
              <span>Suivant</span>
            </button>
            <button
              type="button"
              disabled={!currentTrack}
              onClick={() => onAdvance(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-2 text-xs text-zinc-300 hover:border-white/30 disabled:opacity-40 cursor-pointer"
              aria-label="Stop"
            >
              <Square className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <Volume2 className="h-3.5 w-3.5 text-zinc-400" />
            <input
              type="range"
              min={0}
              max={100}
              value={state.bar.configuration.volume}
              onChange={(e) =>
                onCommit((prev) =>
                  applyUpdateConfig(prev, {
                    ...prev.bar.configuration,
                    volume: Number(e.target.value),
                  })
                )
              }
              className="w-24 accent-red-600 cursor-pointer"
            />
            <span className="w-8 text-right font-mono text-xs text-zinc-400">
              {state.bar.configuration.volume}%
            </span>
          </div>
        </div>
      </section>

      {/* Sub-tabs */}
      <div className="flex items-center gap-2 border-b border-white/10 pb-2 text-xs">
        {(
          [
            {id: 'console', label: `Modération & File (${pendingRequests.length}/${state.queue.length})`},
            {id: 'library', label: `Catalogue local (${state.localLibrary.length})`},
            {id: 'settings', label: 'Paramètres'},
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`rounded-lg px-3 py-1.5 font-medium cursor-pointer ${
              subTab === t.id ? 'bg-white/10 text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === 'console' && (
        <div className="grid gap-6 md:grid-cols-2">
          <section className="rounded-xl border border-white/10 bg-[#0A0A0C] p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-zinc-300">
                Demandes en attente ({pendingRequests.length})
              </h2>
              {pendingRequests.length > 1 && (
                <button
                  type="button"
                  onClick={() => onCommit(applyAcceptAllPending)}
                  className="text-xs text-emerald-400 hover:text-emerald-300 cursor-pointer"
                >
                  Tout accepter
                </button>
              )}
            </div>
            <div className="mt-3 space-y-2">
              {pendingRequests.length === 0 ? (
                <p className="py-4 text-xs text-zinc-500">Aucune demande en attente.</p>
              ) : (
                pendingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-black p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-white">{req.title}</p>
                      <p className="truncate text-[11px] text-zinc-400">
                        {req.nickname} · {req.source}
                        {req.dedication ? ` · « ${req.dedication} »` : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onCommit((prev) => applyAcceptRequest(prev, req.id))}
                        className="rounded-md bg-emerald-600 p-1.5 text-white hover:bg-emerald-500 cursor-pointer"
                        aria-label="Accepter"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onCommit((prev) => applyRejectRequest(prev, req.id))}
                        className="rounded-md border border-white/15 p-1.5 text-zinc-300 hover:text-red-400 cursor-pointer"
                        aria-label="Refuser"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="rounded-xl border border-white/10 bg-[#0A0A0C] p-4">
            <h2 className="text-xs font-semibold text-zinc-300">
              File officielle ({state.queue.length}/{state.bar.configuration.maxQueueLength})
            </h2>
            <div className="mt-3 space-y-2">
              {state.queue.length === 0 ? (
                <p className="py-4 text-xs text-zinc-500">File vide.</p>
              ) : (
                state.queue.map((item, idx) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-black p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-white">
                        <span className="mr-1.5 font-mono text-red-400">#{idx + 1}</span>
                        {item.title}
                      </p>
                      <p className="truncate text-[11px] text-zinc-400">
                        {item.clientName} · {formatDuration(item.durationSec)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onCommit((prev) => applySwapQueueOrder(prev, idx, idx - 1))}
                        className="rounded border border-white/10 p-1 text-zinc-400 hover:text-white disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === state.queue.length - 1}
                        onClick={() => onCommit((prev) => applySwapQueueOrder(prev, idx, idx + 1))}
                        className="rounded border border-white/10 p-1 text-zinc-400 hover:text-white disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onCommit((prev) => applyRemoveQueueItem(prev, item.id))}
                        className="rounded border border-white/10 p-1 text-zinc-400 hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {subTab === 'library' && (
        <section className="space-y-3 rounded-xl border border-white/10 bg-[#0A0A0C] p-4">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/15 bg-black px-3.5 py-2 text-xs font-medium text-white hover:border-red-500/50">
            <FolderUp className="h-3.5 w-3.5 text-red-400" />
            <span>{importingFiles ? 'Import...' : 'Importer MP3 / WAV'}</span>
            <input
              type="file"
              accept="audio/*"
              multiple
              className="hidden"
              onChange={onImportAudioFiles}
            />
          </label>

          <div className="space-y-2">
            {state.localLibrary.map((track) => (
              <div
                key={track.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-black p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-white">{track.title}</p>
                  <p className="truncate text-[11px] text-zinc-400">
                    {track.artist} · {formatDuration(track.durationSec)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onCommit((prev) => {
                      const nextInAmb = !track.inAmbient;
                      return {
                        ...prev,
                        localLibrary: prev.localLibrary.map((t) =>
                          t.id === track.id ? {...t, inAmbient: nextInAmb} : t
                        ),
                        ambientTracks: nextInAmb
                          ? [
                              ...prev.ambientTracks,
                              {
                                id: track.id,
                                barId: SANDBOX_BAR_ID,
                                ownerUid: prev.bar.ownerUid,
                                localTrackId: track.id,
                                title: track.title,
                                artist: track.artist,
                                durationSec: track.durationSec,
                                order: prev.ambientTracks.length + 1,
                              },
                            ]
                          : prev.ambientTracks.filter((a) => a.localTrackId !== track.id),
                      };
                    })
                  }
                  className={`rounded-md border px-2.5 py-1 text-[11px] cursor-pointer ${
                    track.inAmbient
                      ? 'border-emerald-500/40 text-emerald-300'
                      : 'border-white/10 text-zinc-400'
                  }`}
                >
                  {track.inAmbient ? 'Ambiance ON' : 'Ambiance OFF'}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {subTab === 'settings' && (
        <section className="max-w-lg space-y-4 rounded-xl border border-white/10 bg-[#0A0A0C] p-5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-zinc-300">File ouverte</span>
            <button
              type="button"
              onClick={() =>
                onCommit((prev) =>
                  applyUpdateConfig(prev, {
                    ...prev.bar.configuration,
                    queueOpen: !prev.bar.configuration.queueOpen,
                  })
                )
              }
              className={`rounded-md px-3 py-1 font-medium cursor-pointer ${
                state.bar.configuration.queueOpen
                  ? 'bg-emerald-600 text-white'
                  : 'bg-zinc-800 text-zinc-300'
              }`}
            >
              {state.bar.configuration.queueOpen ? 'Oui' : 'Non'}
            </button>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-zinc-300">Ambiance auto</span>
            <button
              type="button"
              onClick={() =>
                onCommit((prev) =>
                  applyUpdateConfig(prev, {
                    ...prev.bar.configuration,
                    ambientEnabled: !prev.bar.configuration.ambientEnabled,
                  })
                )
              }
              className={`rounded-md px-3 py-1 font-medium cursor-pointer ${
                state.bar.configuration.ambientEnabled
                  ? 'bg-emerald-600 text-white'
                  : 'bg-zinc-800 text-zinc-300'
              }`}
            >
              {state.bar.configuration.ambientEnabled ? 'Oui' : 'Non'}
            </button>
          </div>

          <div>
            <div className="flex justify-between text-zinc-300">
              <span>Durée max par passage</span>
              <span className="font-mono text-red-400">
                {state.bar.configuration.maxTrackDurationSec}s
              </span>
            </div>
            <input
              type="range"
              min={15}
              max={300}
              step={5}
              value={state.bar.configuration.maxTrackDurationSec}
              onChange={(e) =>
                onCommit((prev) =>
                  applyUpdateConfig(prev, {
                    ...prev.bar.configuration,
                    maxTrackDurationSec: Number(e.target.value),
                  })
                )
              }
              className="mt-1.5 w-full accent-red-600 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-zinc-300">
              <span>Récupération client</span>
              <span className="font-mono text-red-400">
                {state.bar.configuration.cooldownSec}s
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={180}
              step={5}
              value={state.bar.configuration.cooldownSec}
              onChange={(e) =>
                onCommit((prev) =>
                  applyUpdateConfig(prev, {
                    ...prev.bar.configuration,
                    cooldownSec: Number(e.target.value),
                  })
                )
              }
              className="mt-1.5 w-full accent-red-600 cursor-pointer"
            />
          </div>
        </section>
      )}
    </div>
  );
};
