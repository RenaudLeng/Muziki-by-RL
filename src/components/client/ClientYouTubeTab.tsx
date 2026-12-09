import {Search, Send, Youtube} from 'lucide-react';
import React from 'react';
import {formatDuration} from '../../services/mizikiEngine';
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
    <section className="mt-4 rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
      <div className="flex items-center justify-between">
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
            <input
              type="text"
              value={ytQuery}
              onChange={(e) => onYtQueryChange(e.target.value)}
              placeholder="Nom de la chanson ou de l’artiste..."
              className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#000000] px-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={ytLoading}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-60 cursor-pointer"
            >
              <Search className="h-4 w-4" />
              <span>{ytLoading ? 'Recherche...' : 'Chercher'}</span>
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
                return (
                  <div key={item.videoId} className="flex items-center justify-between gap-3 py-3.5">
                    <div className="flex min-w-0 items-center gap-3">
                      {item.thumbnailUrl ? (
                        <img
                          src={item.thumbnailUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="h-12 w-20 shrink-0 rounded-lg border border-white/10 object-cover"
                        />
                      ) : (
                        <div className="flex h-12 w-20 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#000000]">
                          <Youtube className="h-5 w-5 text-red-400" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="line-clamp-2 text-sm font-semibold text-white">{item.title}</p>
                        <p className="mt-0.5 truncate text-xs text-zinc-400">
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
                      className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-red-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-red-500 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-zinc-400 whitespace-nowrap cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>
                        {!item.embeddable
                          ? 'Bloqué'
                          : dup === 'playing'
                          ? 'En cours'
                          : dup === 'queued'
                          ? 'En file'
                          : submittingId === item.videoId
                          ? '...'
                          : 'Choisir'}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            !ytError && (
              <div className="mt-6 rounded-xl border border-dashed border-white/10 py-10 text-center text-sm text-zinc-400">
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
