import {Check, Copy, Moon, Trophy, Users, X} from 'lucide-react';
import React, {useState} from 'react';
import {EveningSummaryReport} from '../../types/miziki';

interface EveningSummaryModalProps {
  barName: string;
  report: EveningSummaryReport;
  onClose: () => void;
}

export const EveningSummaryModal: React.FC<EveningSummaryModalProps> = ({
  barName,
  report,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopySummary = async () => {
    const lines = [
      `Bilan de soirée · ${barName}`,
      `Date : ${new Date(report.closedAtMs).toLocaleDateString('fr-FR')}`,
      `Titres diffusés : ${report.totalPlays} (${report.clientPlays} clients / ${report.ambientPlays} ambiance)`,
      `Créneau fort : ${report.peakHourLabel}`,
      ...(report.topTracks.length > 0
        ? [
            'Top titres :',
            ...report.topTracks.map((t, i) => `${i + 1}. ${t.title} — ${t.artist} (${t.count}x)`),
          ]
        : []),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="evening-summary-title"
        className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#0A0A0C] p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-600/20 text-red-400">
              <Moon className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="evening-summary-title"
                className="font-display text-lg font-bold text-white"
              >
                Bilan de soirée · {barName}
              </h2>
              <p className="text-xs text-zinc-400">
                {new Date(report.closedAtMs).toLocaleString('fr-FR', {
                  day: '2-digit',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le bilan"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-white/10 bg-black p-3">
            <p className="text-[11px] text-zinc-400">Titres passés</p>
            <p className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
              {report.totalPlays}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-black p-3">
            <p className="text-[11px] text-zinc-400">Choix clients</p>
            <p className="mt-1 font-mono text-xl font-bold text-red-400 tabular-nums">
              {report.clientPlays}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-black p-3">
            <p className="text-[11px] text-zinc-400">Ambiance</p>
            <p className="mt-1 font-mono text-xl font-bold text-zinc-200 tabular-nums">
              {report.ambientPlays}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-black p-3">
            <p className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Users className="h-3 w-3 text-red-400" />
              Salle
            </p>
            <p className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
              {report.activeClients}
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-white/10 bg-black px-4 py-3 text-xs text-zinc-300 flex items-center justify-between">
          <span>Créneau le plus actif</span>
          <span className="font-mono font-semibold text-white">{report.peakHourLabel}</span>
        </div>

        <div className="mt-4 rounded-xl border border-white/10 bg-black p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Trophy className="h-4 w-4 text-amber-400" />
            <span>Top titres de l’établissement</span>
          </div>
          {report.topTracks.length === 0 ? (
            <p className="mt-2 text-xs text-zinc-500">Aucun titre enregistré pour le moment.</p>
          ) : (
            <div className="mt-2.5 divide-y divide-white/10">
              {report.topTracks.map((t, idx) => (
                <div
                  key={t.key}
                  className="flex items-center justify-between gap-2 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="mr-2 font-mono text-red-400">#{idx + 1}</span>
                    <span className="font-medium text-white">{t.title}</span>
                    <span className="text-zinc-400"> · {t.artist}</span>
                  </div>
                  <span className="shrink-0 font-mono font-semibold text-zinc-300 tabular-nums">
                    {t.count}x
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={() => void handleCopySummary()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-white/15 bg-black px-4 text-xs font-medium text-zinc-200 hover:bg-white/10 cursor-pointer"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copied ? 'Résumé copié' : 'Copier le bilan'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-xl bg-red-600 px-5 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
};
