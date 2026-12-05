import {Volume2, VolumeX} from 'lucide-react';
import React, {useState} from 'react';
import {YouTubePlayer} from '../YouTubePlayer';
import {formatDuration} from '../../services/mizikiEngine';
import {SandboxState} from '../../services/sandboxStore';

interface SandboxTvPanelProps {
  state: SandboxState;
  elapsedSec: number;
  remainingSec: number;
  maxDurationSec: number;
  progressPct: number;
}

export const SandboxTvPanel: React.FC<SandboxTvPanelProps> = ({
  state,
  elapsedSec,
  remainingSec,
  maxDurationSec,
  progressPct,
}) => {
  const [tvMuted, setTvMuted] = useState(true);
  const currentTrack = state.bar.currentTrack || null;

  return (
    <div className="space-y-6 rounded-xl border border-white/10 bg-[#0A0A0C] p-6">
      <div className="flex items-center justify-between border-b border-white/10 pb-4">
        <div>
          <p className="text-xs text-red-400">
            {currentTrack?.status === 'playing' ? 'EN DIRECT' : 'EN PAUSE'}
          </p>
          <h1 className="font-display text-2xl font-bold text-white">{state.bar.name}</h1>
        </div>
        {currentTrack?.source === 'youtube' && (
          <button
            type="button"
            onClick={() => setTvMuted((m) => !m)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-zinc-300 cursor-pointer"
          >
            {tvMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            <span>{tvMuted ? 'Son coupé' : 'Son actif'}</span>
          </button>
        )}
      </div>

      {currentTrack ? (
        <div className="space-y-4">
          {currentTrack.source === 'youtube' && currentTrack.youtubeVideoId && (
            <YouTubePlayer
              videoId={currentTrack.youtubeVideoId}
              isPlaying={
                currentTrack.status === 'playing' && !state.bar.configuration.globalPaused
              }
              volume={state.bar.configuration.volume}
              muted={tvMuted}
              startAtSec={elapsedSec}
              className="aspect-video w-full max-w-2xl"
            />
          )}

          <div>
            <h2 className="font-display text-3xl font-bold text-white">{currentTrack.title}</h2>
            <p className="mt-1 text-base text-zinc-300">
              {currentTrack.artist} · Choisi par{' '}
              <span className="text-red-400">{currentTrack.clientName}</span>
            </p>
            {currentTrack.dedication && (
              <p className="mt-3 border-l-2 border-red-500 pl-3 text-sm text-zinc-200">
                « {currentTrack.dedication} »
              </p>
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
        <p className="py-8 text-sm text-zinc-400">Aucun titre en cours.</p>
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
