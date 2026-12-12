import {Search, Send, X, Youtube} from 'lucide-react';
import React from 'react';
import {formatDuration, sanitizeThumbnailUrl} from '../../services/mizikiEngine';
import {YouTubeSearchResult} from '../../types/miziki';

interface ClientYouTubeTabProps {
  youtubeEnabled: boolean;
  ytQuery: string;
  ytResults: YouTubeSearchResult[];
  ytLoading: boolean;
  ytError: string | null;
  ytCachedHint: boolean;
  canSubmitNewRequest: boolean;
  submittingId: string | null;
  getDuplicateStatus?: (item: YouTubeSearchResult) => 'playing' | 'queued' | null;
  onYtQueryChange: (val: string) => void;
  onSearch: (e: React.FormEvent) => Promise<void>;
  onRequestYouTube: (item: YouTubeSearchResult) => Promise<void>;
}

export const ClientYouTubeTab: React.FC<ClientYouTubeTabProps> = ({
  youtubeEnabled,
  ytQuery,
  ytResults,
  ytLoading,
  ytError,
  ytCachedHint,
  canSubmitNewRequest,
  submittingId,
  getDuplicateStatus,
  onYtQueryChange,
  onSearch,
  onRequestYouTube,
}) => {
  return (
    <section className="mt-4 rounded-2xl border border-white/10 bg-[#0A0A0C] p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-lg font-semibold text-white">Recherche YouTube</h2>
        {ytCachedHint && <span className="text-[11px] text-zinc-400">Résultats en cache</span>}
      </div>

      {!youtubeEnabled ? (
        <div className="mt-4 rounded-xl border border-white/10 bg-[#000000] p-5 text-sm text-zinc-300">
          La recherche YouTube est désactivée pour le moment. Choisissez parmi les musiques du DJ.
        </div>
      ) : (
        <>
          <form onSubmit={(e) => void onSearch(e)} className="mt-3 flex gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                value={ytQuery}
                onChange={(e) => onYtQueryChange(e.target.value)}
                placeholder="Titre, artiste..."
                className="min-h-[46px] w-full rounded-xl border border-white/15 bg-[#000000] pl-3.5 pr-11 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
              />
              {ytQuery.length > 0 && (
                <button
                  type="button"
                  onClick={() => onYtQueryChange('')}
                  aria-label="Effacer la recherche"
                  className="absolute right-1 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={ytLoading}
              className="inline-flex min-h-[46px] min-w-[96px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-red-600 px-4 text-xs font-semibold text-white transition-all hover:bg-red-500 active:scale-[0.98] disabled:opacity-60 sm:min-w-[116px] cursor-pointer"
            >
              <Search className="h-4 w-4 shrink-0" />
              <span>{ytLoading ? '...' : 'Chercher'}</span>
            </button>
          </form>

          {ytError && (
            <div className="mt-4 rounded-xl border border-red-500/30 bg-[#000000] p-3.5 text-xs text-red-200">
              {ytError}
            </div>
          )}

          {ytResults.length > 0 ? (
            <div className="mt-4 divide-y divide-white/10">
              {ytResults.map((item) => {
                const dup = getDuplicateStatus ? getDuplicateStatus(item) : null;
                const safeThumb = sanitizeThumbnailUrl(item.thumbnailUrl);
                return (
                  <div
                    key={item.videoId}
                    className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      {safeThumb ? (
                        <img
                          src={safeThumb}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="h-14 w-24 shrink-0 rounded-xl border border-white/10 object-cover sm:h-12 sm:w-20 sm:rounded-lg"
                        />
                      ) : (
                        <div className="flex h-14 w-24 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#000000] sm:h-12 sm:w-20 sm:rounded-lg">
                          <Youtube className="h-5 w-5 text-red-400" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-sm font-semibold leading-snug text-white">
                          {item.title}
                        </p>
                        <p className="mt-1 truncate text-xs text-zinc-400">
                          {item.channelTitle}
                          {item.durationSec > 0 && (
                            <>
                              {' · '}
                              <span className="font-mono tabular-nums">
                                {formatDuration(item.durationSec)}
                              </span>
                            </>
                          )}
                          {!item.embeddable && (
                            <span className="text-red-400">
                              {' · '}Lecture intégrée bloquée par l’auteur
                            </span>
                          )}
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
                      disabled={
                        !canSubmitNewRequest ||
                        !item.embeddable ||
                        Boolean(dup) ||
                        submittingId === item.videoId
                      }
                      onClick={() => void onRequestYouTube(item)}
                      className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-1.5 rounded-xl bg-red-600 px-4 text-xs font-semibold text-white transition-all hover:bg-red-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-zinc-400 disabled:active:scale-100 whitespace-nowrap sm:w-auto sm:min-w-[112px] cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {!item.embeddable
                          ? 'Lecture bloquée'
                          : dup === 'playing'
                          ? 'Déjà en cours'
                          : dup === 'queued'
                          ? 'Déjà en file'
                          : submittingId === item.videoId
                          ? 'Envoi...'
                          : 'Choisir ce titre'}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            !ytError && (
              <div className="mt-6 rounded-xl border border-dashed border-white/10 px-4 py-10 text-center text-sm text-zinc-400">
                <Youtube className="mx-auto h-7 w-7 text-zinc-500" />
                <p className="mt-2">Recherchez un morceau ou clip officiel sur YouTube.</p>
              </div>
            )
          )}
        </>
      )}
    </section>
  );
};
