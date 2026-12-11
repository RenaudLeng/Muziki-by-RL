import {Music2, Search, Send, X, Youtube} from 'lucide-react';
import React from 'react';
import {formatDuration} from '../../services/mizikiEngine';
import {LocalTrackMetaDocument} from '../../types/miziki';
import {TrackArtwork} from '../TrackArtwork';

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
    <section className="mt-4 rounded-2xl border border-white/10 bg-[#0A0A0C] p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-display text-lg font-semibold text-white">Musiques du DJ</h2>
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={localFilter}
            onChange={(e) => onLocalFilterChange(e.target.value)}
            placeholder="Filtrer titre, artiste..."
            className="min-h-[46px] w-full rounded-xl border border-white/15 bg-[#000000] pl-9 pr-11 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
          />
          {localFilter.length > 0 && (
            <button
              type="button"
              onClick={() => onLocalFilterChange('')}
              aria-label="Effacer le filtre"
              className="absolute right-1 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {genres.length > 1 && (
        <div className="-mx-4 mt-3 flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          {genres.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => onGenreFilterChange(g)}
              className={`min-h-[42px] shrink-0 snap-start whitespace-nowrap rounded-xl px-3.5 text-xs font-semibold transition-all active:scale-[0.97] sm:min-h-[38px] cursor-pointer ${
                genreFilter === g
                  ? 'border border-red-500/45 bg-red-600/20 text-red-300'
                  : 'border border-white/10 bg-[#000000] text-zinc-300 hover:border-white/25 hover:text-white'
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
              className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 text-xs font-semibold text-white transition-all hover:bg-red-500 active:scale-[0.98] sm:w-auto cursor-pointer"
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
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <TrackArtwork
                    title={track.title}
                    artist={track.artist}
                    genre={track.genre}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-semibold leading-snug text-white sm:truncate">
                      {track.title}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-zinc-400">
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
                  className="inline-flex min-h-[44px] min-w-[92px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-red-600 px-3.5 text-xs font-semibold text-white transition-all hover:bg-red-500 active:scale-[0.97] disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-zinc-400 disabled:active:scale-100 whitespace-nowrap sm:min-w-[104px] cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5 shrink-0" />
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
