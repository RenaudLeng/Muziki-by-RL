import {Clock, Crown, Heart, History} from 'lucide-react';
import React from 'react';
import {EveningLeaderboardEntry} from '../../services/venueExtensionsService';
import {HistoryEntryDocument, QueueItemDocument} from '../../types/miziki';

interface ClientQueueTabProps {
  queue: QueueItemDocument[];
  myVotedQueueIds?: Set<string>;
  recentHistory?: HistoryEntryDocument[];
  leaderboard?: EveningLeaderboardEntry[];
  votingId?: string | null;
  onToggleVote?: (item: QueueItemDocument) => Promise<void>;
}

export const ClientQueueTab: React.FC<ClientQueueTabProps> = ({
  queue,
  myVotedQueueIds,
  recentHistory = [],
  leaderboard = [],
  votingId = null,
  onToggleVote,
}) => {
  return (
    <div className="mt-4 space-y-5 sm:space-y-6">
      <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-white">Titres à suivre</h2>
          {onToggleVote && queue.length > 0 && (
            <span className="text-[11px] text-zinc-400">Touchez ♥ pour soutenir un titre</span>
          )}
        </div>
        {queue.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-white/10 px-4 py-10 text-center text-sm text-zinc-400">
            <Clock className="mx-auto h-7 w-7 text-zinc-500" />
            <p className="mt-2">Aucun titre en attente pour le moment.</p>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-white/10">
            {queue.map((item, idx) => {
              const hasVoted = Boolean(myVotedQueueIds?.has(item.id));
              const likesCount = item.likesCount || 0;
              return (
                <div key={item.id} className="flex items-center gap-3 py-3.5">
                  <span className="w-7 shrink-0 text-center font-mono text-sm font-bold text-red-400 tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-semibold leading-snug text-white sm:truncate">
                      {item.title}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-zinc-400">
                      {item.artist} · <span className="text-red-300">{item.clientName}</span>
                      {item.tableLabel ? ` · ${item.tableLabel}` : ''} ·{' '}
                      {item.source === 'youtube' ? 'YouTube' : 'Local'}
                    </p>
                  </div>
                  {onToggleVote ? (
                    <button
                      type="button"
                      disabled={votingId === item.id}
                      aria-pressed={hasVoted}
                      aria-label={hasVoted ? 'Retirer mon soutien' : 'Soutenir ce titre'}
                      onClick={() => void onToggleVote(item)}
                      className={`inline-flex min-h-[44px] min-w-[64px] shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-mono font-semibold tabular-nums transition-all active:scale-[0.95] cursor-pointer ${
                        hasVoted
                          ? 'border-red-500/50 bg-red-600/20 text-red-300'
                          : 'border-white/10 bg-black text-zinc-300 hover:border-red-500/35 hover:text-white'
                      }`}
                    >
                      <Heart
                        className={`h-4 w-4 ${hasVoted ? 'fill-red-500 text-red-500' : 'text-zinc-400'}`}
                      />
                      <span>{likesCount}</span>
                    </button>
                  ) : (
                    <span className="shrink-0 text-[11px] text-zinc-500">
                      {item.source === 'youtube' ? 'YouTube' : 'Local'}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {leaderboard.length > 0 && (
        <section className="rounded-2xl border border-amber-500/25 bg-[#0A0A0C] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Crown className="h-4 w-4 shrink-0 text-amber-400" />
              <h2 className="font-display text-base font-semibold text-white">
                Top Ambianceurs de la soirée
              </h2>
            </div>
            <span className="shrink-0 text-[11px] text-zinc-400">En direct</span>
          </div>
          <div className="mt-3 divide-y divide-white/10">
            {leaderboard.map((entry, idx) => (
              <div key={`${entry.name}-${idx}`} className="flex items-center justify-between gap-3 py-2.5">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold tabular-nums ${
                      idx === 0
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                        : 'bg-white/5 text-zinc-300 border border-white/10'
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">
                      {entry.name}
                      {entry.tableLabel ? (
                        <span className="ml-1.5 text-xs font-normal text-zinc-400">
                          · {entry.tableLabel}
                        </span>
                      ) : null}
                    </p>
                    <p className="text-[11px] text-zinc-400 tabular-nums">
                      {entry.tracksCount} son{entry.tracksCount > 1 ? 's' : ''}
                      {entry.likes > 0 ? ` · ${entry.likes} ♥` : ''}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 font-mono text-xs font-bold text-amber-300 tabular-nums">
                  {entry.points} pts
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {recentHistory.length > 0 && (
        <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-red-400" />
            <h2 className="font-display text-base font-semibold text-white">
              Derniers titres passés
            </h2>
          </div>
          <div className="mt-3 divide-y divide-white/10">
            {recentHistory.map((entry) => (
              <div key={entry.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm font-medium text-zinc-100 sm:truncate">
                    {entry.title}
                  </p>
                  <p className="truncate text-xs text-zinc-400">
                    {entry.artist} · {entry.clientName}
                  </p>
                </div>
                <span className="shrink-0 text-[11px] text-zinc-500">
                  {entry.source === 'youtube'
                    ? 'YouTube'
                    : entry.source === 'ambient'
                    ? 'Ambiance'
                    : 'Local'}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};


