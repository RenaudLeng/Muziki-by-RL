import {Trash2} from 'lucide-react';
import React from 'react';
import {clearSingleHistory} from '../../services/mizikiEngine';
import {BarStatisticsDocument, HistoryEntryDocument} from '../../types/miziki';

interface RegieAnalyticsSectionProps {
  barId: string;
  stats: BarStatisticsDocument | null;
  history: HistoryEntryDocument[];
}

export const RegieAnalyticsSection: React.FC<RegieAnalyticsSectionProps> = ({
  barId,
  stats,
  history,
}) => {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
          <p className="text-xs text-zinc-400">Total passages</p>
          <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
            {stats?.totalPlays ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
          <p className="text-xs text-zinc-400">Source locale</p>
          <p className="mt-2 font-mono text-2xl font-bold text-red-400 tabular-nums">
            {stats?.localPlays ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
          <p className="text-xs text-zinc-400">Source YouTube</p>
          <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
            {stats?.youtubePlays ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
          <p className="text-xs text-zinc-400">Ambiance bar</p>
          <p className="mt-2 font-mono text-2xl font-bold text-zinc-300 tabular-nums">
            {stats?.ambientPlays ?? 0}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
          <h3 className="font-display text-base font-semibold text-white">
            Morceaux les plus demandés
          </h3>
          {!stats?.topTracks?.length ? (
            <p className="mt-4 text-sm text-zinc-400">Aucune statistique enregistrée.</p>
          ) : (
            <div className="mt-3 divide-y divide-white/10">
              {stats.topTracks.slice(0, 10).map((t, i) => (
                <div key={t.key} className="flex items-center justify-between py-2.5 text-sm">
                  <div className="min-w-0">
                    <span className="mr-2 font-mono text-xs text-red-400 tabular-nums">
                      #{i + 1}
                    </span>
                    <span className="font-medium text-white">{t.title}</span>
                    <span className="text-xs text-zinc-400"> · {t.artist}</span>
                  </div>
                  <span className="font-mono text-xs font-semibold text-red-300 tabular-nums">
                    {t.count}x
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
          <h3 className="font-display text-base font-semibold text-white">Historique récent</h3>
          {history.length === 0 ? (
            <p className="mt-4 text-sm text-zinc-400">Aucun passage terminé.</p>
          ) : (
            <div className="mt-3 divide-y divide-white/10">
              {history.map((h) => (
                <div key={h.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-white">{h.title}</p>
                    <p className="truncate text-xs text-zinc-400">
                      {h.artist} · {h.clientName}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-xs text-zinc-400">
                      {h.source === 'youtube'
                        ? 'YouTube'
                        : h.source === 'ambient'
                        ? 'Ambiance'
                        : 'Local'}
                    </span>
                    <button
                      type="button"
                      onClick={() => void clearSingleHistory({barId, historyId: h.id})}
                      className="rounded-lg p-1 text-zinc-500 hover:bg-red-500/15 hover:text-red-400 cursor-pointer"
                      title="Supprimer de l’historique"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
