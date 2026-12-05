import {MonitorPlay, Search, Smartphone, Trash2} from 'lucide-react';
import React from 'react';
import {AppMode, SuperAdminBarOverview} from '../../types/miziki';

export type BarFilter = 'all' | 'active' | 'suspended';

interface SuperAdminBarsTabProps {
  bars: SuperAdminBarOverview[];
  searchTerm: string;
  barFilter: BarFilter;
  busyBarId: string | null;
  confirmDeleteSlug: string | null;
  onSearchTermChange: (val: string) => void;
  onBarFilterChange: (filter: BarFilter) => void;
  onSetConfirmDeleteSlug: (slug: string | null) => void;
  onNavigate: (mode: AppMode, barId: string) => void;
  onToggleQueue: (item: SuperAdminBarOverview) => Promise<void>;
  onToggleSuspend: (item: SuperAdminBarOverview) => Promise<void>;
  onDeleteBar: (slug: string) => Promise<void>;
}

export const SuperAdminBarsTab: React.FC<SuperAdminBarsTabProps> = ({
  bars,
  searchTerm,
  barFilter,
  busyBarId,
  confirmDeleteSlug,
  onSearchTermChange,
  onBarFilterChange,
  onSetConfirmDeleteSlug,
  onNavigate,
  onToggleQueue,
  onToggleSuspend,
  onDeleteBar,
}) => {
  return (
    <section className="mt-6 rounded-2xl border border-white/10 bg-[#0A0A0C] p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => onSearchTermChange(e.target.value)}
            placeholder="Filtrer par nom, slug, email..."
            className="w-full rounded-xl border border-white/15 bg-black py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          {(
            [
              ['all', 'Tous'],
              ['active', 'Actifs'],
              ['suspended', 'Suspendus'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => onBarFilterChange(id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                barFilter === id
                  ? 'bg-red-600 text-white'
                  : 'border border-white/10 bg-black text-zinc-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {bars.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-white/10 py-12 text-center text-sm text-zinc-400">
          Aucun établissement ne correspond à ce filtre.
        </div>
      ) : (
        <div className="mt-5 divide-y divide-white/10">
          {bars.map((item) => {
            const {bar, ownerEmail, totalPlays} = item;
            const isBusy = busyBarId === bar.slug;
            return (
              <div
                key={bar.slug}
                className="flex flex-col justify-between gap-4 py-4 lg:flex-row lg:items-center"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-base font-bold text-white">{bar.name}</h3>
                    <span className="font-mono text-xs text-red-400">{bar.slug}</span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                        bar.suspended
                          ? 'border border-red-500/40 bg-red-600/20 text-red-300'
                          : 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                      }`}
                    >
                      {bar.suspended ? 'Suspendu' : 'Actif'}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400">
                    Gérant : <span className="text-zinc-200">{ownerEmail}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono tabular-nums">
                      {bar.publicState.connectedClientsCount} connectés
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono tabular-nums">
                      {bar.publicState.queueCount} en file
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono tabular-nums">{totalPlays} passages</span>
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('client', bar.slug)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-black px-2.5 py-1.5 text-xs text-zinc-200 hover:border-red-500/50 cursor-pointer"
                  >
                    <Smartphone className="h-3.5 w-3.5" />
                    <span>Client</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('tv', bar.slug)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-black px-2.5 py-1.5 text-xs text-zinc-200 hover:border-red-500/50 cursor-pointer"
                  >
                    <MonitorPlay className="h-3.5 w-3.5" />
                    <span>TV</span>
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void onToggleQueue(item)}
                    className="rounded-lg border border-white/15 bg-black px-2.5 py-1.5 text-xs text-zinc-200 hover:border-red-500/50 disabled:opacity-50 cursor-pointer"
                  >
                    {bar.configuration.queueOpen ? 'Fermer file' : 'Ouvrir file'}
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void onToggleSuspend(item)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-50 cursor-pointer ${
                      bar.suspended
                        ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                        : 'border border-red-500/40 bg-red-600/15 text-red-300 hover:bg-red-600/25'
                    }`}
                  >
                    {bar.suspended ? 'Réactiver' : 'Suspendre'}
                  </button>

                  {confirmDeleteSlug === bar.slug ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void onDeleteBar(bar.slug)}
                        className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
                      >
                        Confirmer
                      </button>
                      <button
                        type="button"
                        onClick={() => onSetConfirmDeleteSlug(null)}
                        className="rounded-lg border border-white/15 px-2 py-1.5 text-xs text-zinc-300 cursor-pointer"
                      >
                        Annuler
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSetConfirmDeleteSlug(bar.slug)}
                      className="rounded-lg p-1.5 text-red-400 hover:bg-red-500/15 cursor-pointer"
                      title="Supprimer définitivement"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
