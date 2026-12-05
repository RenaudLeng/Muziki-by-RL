import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCheck,
  HardDrive,
  ListMusic,
  Play,
  Trash2,
  Users,
  X,
  Youtube,
} from 'lucide-react';
import React from 'react';
import {
  clearEntireQueue,
  rejectRequest,
  removeQueueItem,
  swapQueueOrder,
} from '../../services/regieQueueService';
import {BarDocument, QueueItemDocument, TrackRequestDocument} from '../../types/miziki';

interface RegieConsoleSectionProps {
  barId: string;
  bar: BarDocument;
  pendingRequests: TrackRequestDocument[];
  queue: QueueItemDocument[];
  activePresenceCount: number;
  onAcceptRequest: (req: TrackRequestDocument, startImmediately?: boolean) => Promise<void>;
  onAcceptAllPending: () => Promise<void>;
}

export const RegieConsoleSection: React.FC<RegieConsoleSectionProps> = ({
  barId,
  bar,
  pendingRequests,
  queue,
  activePresenceCount,
  onAcceptRequest,
  onAcceptAllPending,
}) => {
  const currentTrack = bar.currentTrack || null;

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Pending Requests Moderation */}
      <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5 lg:col-span-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg font-semibold text-white">
            Demandes à valider ({pendingRequests.length})
          </h3>
          <div className="flex items-center gap-3">
            {pendingRequests.length > 1 && queue.length < bar.configuration.maxQueueLength && (
              <button
                type="button"
                onClick={() => void onAcceptAllPending()}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                <span>Tout accepter</span>
              </button>
            )}
            <span className="inline-flex items-center gap-1.5 font-mono text-xs text-zinc-400 tabular-nums">
              <Users className="h-3.5 w-3.5 text-red-400" />
              {activePresenceCount} clients
            </span>
          </div>
        </div>

        {pendingRequests.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-white/10 py-10 text-center text-sm text-zinc-400">
            Aucune demande en attente de modération.
          </div>
        ) : (
          <div className="mt-4 divide-y divide-white/10">
            {pendingRequests.map((req) => (
              <div key={req.id} className="flex items-center justify-between gap-3 py-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  {req.source === 'youtube' ? (
                    <Youtube className="h-5 w-5 shrink-0 text-red-400" />
                  ) : (
                    <HardDrive className="h-5 w-5 shrink-0 text-zinc-300" />
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{req.title}</p>
                    <p className="truncate text-xs text-zinc-400">
                      {req.artist} · Client : <span className="text-red-300">{req.nickname}</span> ·{' '}
                      {req.source === 'youtube' ? 'YouTube' : 'Local'}
                    </p>
                    {req.dedication && (
                      <p className="mt-1 line-clamp-2 text-xs text-red-200/90">
                        Dédicace : « {req.dedication} »
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {(!currentTrack || currentTrack.source === 'ambient') &&
                    !bar.configuration.globalPaused && (
                      <button
                        type="button"
                        onClick={() => void onAcceptRequest(req, true)}
                        className="inline-flex h-9 items-center gap-1 rounded-lg bg-red-600 px-2.5 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
                        title="Accepter et lire maintenant"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Lire</span>
                      </button>
                    )}
                  <button
                    type="button"
                    onClick={() => void onAcceptRequest(req, false)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 cursor-pointer"
                    title="Accepter dans la file"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void rejectRequest({
                        barId,
                        requestId: req.id,
                        clientUid: req.uid,
                      })
                    }
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-red-500/15 text-red-300 hover:bg-red-500/25 cursor-pointer"
                    title="Refuser"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Official Queue */}
      <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5 lg:col-span-6">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold text-white">
            File officielle ({queue.length} / {bar.configuration.maxQueueLength})
          </h3>
          {queue.length > 0 && (
            <button
              type="button"
              onClick={() => void clearEntireQueue({barId, items: queue})}
              className="text-xs font-medium text-red-300 hover:text-red-200 cursor-pointer"
            >
              Vider la file
            </button>
          )}
        </div>

        {queue.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-white/10 py-10 text-center text-sm text-zinc-400">
            <ListMusic className="mx-auto h-7 w-7 text-zinc-500" />
            <p className="mt-2">
              File vide —{' '}
              {bar.configuration.ambientEnabled
                ? 'la playlist d’ambiance prend le relais.'
                : 'en attente de passages.'}
            </p>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-white/10">
            {queue.map((item, idx) => (
              <div key={item.id} className="flex items-center justify-between gap-3 py-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="w-6 font-mono text-sm font-bold text-red-400 tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{item.title}</p>
                    <p className="truncate text-xs text-zinc-400">
                      {item.artist} · <span className="text-red-300">{item.clientName}</span> ·{' '}
                      {item.source === 'youtube' ? 'YouTube' : 'Local'}
                    </p>
                    {item.dedication && (
                      <p className="mt-0.5 truncate text-xs text-red-200/85">
                        « {item.dedication} »
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() =>
                      void swapQueueOrder({
                        barId,
                        first: item,
                        second: queue[idx - 1],
                      })
                    }
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white disabled:opacity-30 cursor-pointer"
                    title="Monter"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === queue.length - 1}
                    onClick={() =>
                      void swapQueueOrder({
                        barId,
                        first: item,
                        second: queue[idx + 1],
                      })
                    }
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white disabled:opacity-30 cursor-pointer"
                    title="Descendre"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void removeQueueItem({
                        barId,
                        item,
                        remainingCount: queue.length - 1,
                      })
                    }
                    className="rounded-lg p-1.5 text-red-400 hover:bg-red-500/15 cursor-pointer"
                    title="Retirer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
