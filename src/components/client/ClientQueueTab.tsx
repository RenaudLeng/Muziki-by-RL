import {Clock} from 'lucide-react';
import React from 'react';
import {QueueItemDocument} from '../../types/miziki';

interface ClientQueueTabProps {
  queue: QueueItemDocument[];
}

export const ClientQueueTab: React.FC<ClientQueueTabProps> = ({queue}) => {
  return (
    <section className="mt-4 rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
      <h2 className="font-display text-lg font-semibold text-white">File d’attente officielle</h2>
      {queue.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-white/10 py-10 text-center text-sm text-zinc-400">
          <Clock className="mx-auto h-7 w-7 text-zinc-500" />
          <p className="mt-2">Aucun passage en attente pour le moment.</p>
        </div>
      ) : (
        <div className="mt-4 divide-y divide-white/10">
          {queue.map((item, idx) => (
            <div key={item.id} className="flex items-center gap-3 py-3.5">
              <span className="w-7 text-center font-mono text-sm font-bold text-red-400 tabular-nums">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">{item.title}</p>
                <p className="truncate text-xs text-zinc-400">
                  {item.artist} · Demandé par{' '}
                  <span className="text-red-300">{item.clientName}</span>
                </p>
              </div>
              <span className="text-[11px] text-zinc-500">
                {item.source === 'youtube' ? 'YouTube' : 'Local'}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
