import {Music2, Search, Send, Youtube} from 'lucide-react';
import React from 'react';
import {formatDuration} from '../../services/mizikiEngine';
import {LocalTrackMetaDocument} from '../../types/miziki';

interface ClientLocalCatalogTabProps {
  totalLocalCount: number;
  filteredTracks: LocalTrackMetaDocument[];
  genres: string[];
  localFilter: string;
  genreFilter: string;
  youtubeEnabled: boolean;
  canSubmitNewRequest: boolean;
  submittingId: string | null;
  getDuplicateStatus?: (track: LocalTrackMetaDocument) => 'playing' | 'queued' | null;
  onLocalFilterChange: (val: string) => void;
  onGenreFilterChange: (val: string) => void;
  onSwitchToYouTube: () => void;
  onRequestLocal: (track: LocalTrackMetaDocument) => Promise<void>;
}

export const ClientLocalCatalogTab: React.FC<ClientLocalCatalogTabProps> = ({
  totalLocalCount,
  filteredTracks,
  genres,
  localFilter,
  genreFilter,
  youtubeEnabled,
  canSubmitNewRequest,
  submittingId,
  getDuplicateStatus,
  onLocalFilterChange,
  onGenreFilterChange,
  onSwitchToYouTube,
  onRequestLocal,
}) => {
  return (
    <section className="mt-4 rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-display text-lg font-semibold text-white">Musiques du DJ</h2>
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={localFilter}
            onChange={(e) => onLocalFilterChange(e.target.value)}
            placeholder="Filtrer titre, artiste..."
            className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#000000] pl-9 pr-3 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
          />
        </div>
      </div>

      {genres.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {genres.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => onGenreFilterChange(g)}
              className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-lg px-3 text-xs font-medium transition-colors cursor-pointer ${
                genreFilter === g
                  ? 'border border-red-500/40 bg-red-600/20 text-red-300'
                  : 'border border-white/10 bg-[#000000] text-zinc-400 hover:text-white'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      )}

      {filteredTracks.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-white/10 px-4 py-10 text-center text-sm text-zinc-400">
          <Music2 className="mx-auto h-7 w-7 text-zinc-500" />
          <p className="mt-2">
            {totalLocalCount === 0
              ? 'Le DJ n’a pas encore importé de morceaux locaux.'
              : 'Aucun morceau ne correspond à votre filtre.'}
          </p>
          {youtubeEnabled && (
            <button
              type="button"
              onClick={onSwitchToYouTube}
              className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
            >
              <Youtube className="h-4 w-4" />
              <span>Rechercher sur YouTube</span>
            </button>
          )}
        </div>
      ) : (
        <div className="mt-4 divide-y divide-white/10">
          {filteredTracks.map((track) => {
            const dup = getDuplicateStatus ? getDuplicateStatus(track) : null;
            return (
              <div key={track.id} className="flex items-center justify-between gap-3 py-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  <img
                    src="/src/assets/images/vinyl_lounge_cover_1796374918858.jpg"
                    alt={track.title}
                    referrerPolicy="no-referrer"
                    className="h-11 w-11 shrink-0 rounded-lg border border-white/10 object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{track.title}</p>
                    <p className="truncate text-xs text-zinc-400">
                      {track.artist} · {track.genre} ·{' '}
                      <span className="font-mono tabular-nums">
                        {formatDuration(track.durationSec)}
                      </span>
                      {dup && (
                        <span className="text-amber-300">
                          {' · '}
                          {dup === 'playing' ? 'En cours' : 'Déjà en file'}
                        </span>
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!canSubmitNewRequest || Boolean(dup) || submittingId === track.id}
                  onClick={() => void onRequestLocal(track)}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-red-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-red-500 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-zinc-400 whitespace-nowrap cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>
                    {dup === 'playing'
                      ? 'En cours'
                      : dup === 'queued'
                      ? 'En file'
                      : submittingId === track.id
                      ? '...'
                      : 'Choisir'}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
