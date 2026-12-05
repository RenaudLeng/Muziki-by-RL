import React from 'react';
import {BarConfiguration} from '../../types/miziki';

interface RegieSettingsSectionProps {
  barNameDraft: string;
  configDraft: BarConfiguration;
  savedNotice: boolean;
  onBarNameChange: (name: string) => void;
  onConfigChange: (config: BarConfiguration) => void;
  onSaveSettings: (e: React.FormEvent) => Promise<void>;
}

export const RegieSettingsSection: React.FC<RegieSettingsSectionProps> = ({
  barNameDraft,
  configDraft,
  savedNotice,
  onBarNameChange,
  onConfigChange,
  onSaveSettings,
}) => {
  return (
    <form
      onSubmit={(e) => void onSaveSettings(e)}
      className="max-w-2xl rounded-2xl border border-white/10 bg-[#0A0A0C] p-6"
    >
      <h3 className="font-display text-lg font-semibold text-white">
        Paramètres d’équité et de diffusion
      </h3>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="block text-xs text-zinc-400">Nom de l’établissement</label>
          <input
            type="text"
            required
            value={barNameDraft}
            onChange={(e) => onBarNameChange(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#000000] px-3.5 py-2.5 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-zinc-400">
            Durée maximale par passage (secondes)
          </label>
          <input
            type="number"
            min={30}
            max={600}
            value={configDraft.maxTrackDurationSec}
            onChange={(e) =>
              onConfigChange({
                ...configDraft,
                maxTrackDurationSec: Number(e.target.value),
              })
            }
            className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#000000] px-3.5 py-2.5 font-mono text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-zinc-400">
            Délai de récupération client (secondes)
          </label>
          <input
            type="number"
            min={0}
            max={3600}
            value={configDraft.cooldownSec}
            onChange={(e) =>
              onConfigChange({...configDraft, cooldownSec: Number(e.target.value)})
            }
            className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#000000] px-3.5 py-2.5 font-mono text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-zinc-400">
            Nombre maximum de demandes en file
          </label>
          <input
            type="number"
            min={1}
            max={50}
            value={configDraft.maxQueueLength}
            onChange={(e) =>
              onConfigChange({...configDraft, maxQueueLength: Number(e.target.value)})
            }
            className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#000000] px-3.5 py-2.5 font-mono text-sm text-white"
          />
        </div>
        <div className="flex items-end pb-2">
          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-zinc-200">
            <input
              type="checkbox"
              checked={configDraft.youtubeEnabled}
              onChange={(e) =>
                onConfigChange({...configDraft, youtubeEnabled: e.target.checked})
              }
              className="accent-red-600"
            />
            <span>Autoriser les recherches YouTube</span>
          </label>
        </div>
      </div>

      <div className="mt-6 flex items-center gap-3">
        <button
          type="submit"
          className="rounded-xl bg-red-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
        >
          Enregistrer les réglages
        </button>
        {savedNotice && (
          <span className="text-xs font-medium text-emerald-400">
            Paramètres mis à jour en temps réel.
          </span>
        )}
      </div>
    </form>
  );
};
