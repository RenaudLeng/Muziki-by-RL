import {Volume2, VolumeX} from 'lucide-react';
import React, {useState} from 'react';
import {formatDuration} from '../../services/mizikiEngine';
import {SandboxState} from '../../services/sandboxStore';
import {LiveVisualizer} from '../LiveVisualizer';
import {TrackArtwork} from '../TrackArtwork';
import {TvDedicationTranscript} from '../tv/TvDedicationTranscript';
import {YouTubePlayer} from '../YouTubePlayer';

interface SandboxTvPanelProps {
  state: SandboxState;
  elapsedSec: number;
  remainingSec: number;
  maxDurationSec: number;
  progressPct: number;
  tvMuted?: boolean;
  onToggleTvMute?: () => void;
}

export const SandboxTvPanel: React.FC<SandboxTvPanelProps> = ({
  state,
  elapsedSec,
  remainingSec,
  maxDurationSec,
  progressPct,
  tvMuted: externalMuted,
  onToggleTvMute,
}) => {
  const [internalMuted, setInternalMuted] = useState(false);
  const tvMuted = externalMuted ?? internalMuted;
  const toggleMute = onToggleTvMute || (() => setInternalMuted((m) => !m));
  const currentTrack = state.bar.currentTrack || null;
  const isTvPlaying = Boolean(
    currentTrack && currentTrack.status === 'playing' && !state.bar.configuration.globalPaused
  );
  const safeStartAtSec =
    elapsedSec >= Math.max(0, maxDurationSec - 6) ? 0 : Math.floor(elapsedSec);

  return (
    <div className="relative overflow-hidden space-y-6 rounded-xl border border-white/10 bg-[#0A0A0C] p-6">
      {currentTrack && currentTrack.source !== 'youtube' && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -left-20 -top-20 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(220,38,38,0.22),transparent_70%)] blur-3xl transition-opacity duration-700 ${
            isTvPlaying ? 'rlm-stage-aurora opacity-80' : 'opacity-20'
          }`}
        />
      )}
      <div className="relative z-10 flex items-center justify-between border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <LiveVisualizer isPlaying={isTvPlaying} barCount={5} variant="badge" />
          <div>
            <p className="text-xs text-red-400">
              {isTvPlaying ? 'EN DIRECT' : 'EN PAUSE'}
            </p>
            <h1 className="font-display text-2xl font-bold text-white">{state.bar.name}</h1>
          </div>
        </div>
        {currentTrack && (
          <button
            type="button"
            onClick={toggleMute}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              tvMuted
                ? 'border-amber-400/50 bg-amber-950/40 text-amber-200'
                : 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
            }`}
          >
            {tvMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            <span>{tvMuted ? 'Son TV coupé · Activer' : 'Son TV actif'}</span>
          </button>
        )}
      </div>

      {currentTrack ? (
        <div className="relative z-10 space-y-5">
          {currentTrack.source === 'youtube' && currentTrack.youtubeVideoId ? (
            <YouTubePlayer
              videoId={currentTrack.youtubeVideoId}
              isPlaying={isTvPlaying}
              volume={state.bar.configuration.volume}
              muted={tvMuted}
              startAtSec={safeStartAtSec}
              onRequestUnmute={() => {
                if (tvMuted) toggleMute();
              }}
              className="aspect-video w-full max-w-2xl"
            />
          ) : (
            <div className="flex flex-col items-center gap-6 sm:flex-row">
              <div className="relative shrink-0">
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute -inset-4 rounded-full bg-red-600/25 blur-xl transition-opacity duration-500 ${
                    isTvPlaying ? 'opacity-90' : 'opacity-25'
                  }`}
                />
                {isTvPlaying && (
                  <div
                    aria-hidden="true"
                    className="rlm-beat-halo pointer-events-none absolute -inset-2 rounded-3xl border border-red-500/35"
                  />
                )}
                <TrackArtwork
                  title={currentTrack.title}
                  artist={currentTrack.artist}
                  size="lg"
                  isPlaying={isTvPlaying}
                  className="relative"
                />
              </div>
              <LiveVisualizer isPlaying={isTvPlaying} barCount={18} variant="tv" />
            </div>
          )}

          <div>
            <h2 className="font-display text-3xl font-bold text-white">{currentTrack.title}</h2>
            <p className="mt-1 text-base text-zinc-300">
              {currentTrack.artist} · Choisi par{' '}
              <span className="text-red-400">{currentTrack.clientName}</span>
            </p>
            {currentTrack.dedication && (
              <TvDedicationTranscript
                dedication={currentTrack.dedication}
                clientName={currentTrack.clientName}
                tableLabel={currentTrack.tableLabel}
                isPlaying={isTvPlaying}
                variant="sandbox"
                className="mt-4"
              />
            )}
          </div>

          <div>
            <div className="flex justify-between font-mono text-sm tabular-nums">
              <span className="font-bold text-red-400">{formatDuration(remainingSec)}</span>
              <span className="text-zinc-400">
                {formatDuration(elapsedSec)} / {formatDuration(maxDurationSec)}
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-red-600 transition-all duration-300"
                style={{width: `${progressPct}%`}}
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center py-8 text-center">
          <LiveVisualizer isPlaying={false} barCount={10} variant="idle" />
          <p className="mt-4 text-sm text-zinc-400">Aucun titre en cours.</p>
        </div>
      )}

      <div className="border-t border-white/10 pt-4">
        <p className="text-xs font-semibold text-zinc-400">À suivre ({state.queue.length})</p>
        <div className="mt-2 space-y-1.5">
          {state.queue.length === 0 ? (
            <p className="text-xs text-zinc-500">Aucun titre en attente.</p>
          ) : (
            state.queue.slice(0, 3).map((q, idx) => (
              <div key={q.id} className="flex justify-between text-xs text-zinc-200">
                <span>
                  <span className="mr-2 font-mono text-red-400">#{idx + 1}</span>
                  {q.title}
                </span>
                <span className="text-zinc-400">{q.clientName}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
