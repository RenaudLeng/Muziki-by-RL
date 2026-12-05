import React from 'react';
import {PlatformConfig} from '../../types/miziki';

interface SuperAdminPlatformTabProps {
  platformConfig: PlatformConfig;
  savingConfig: boolean;
  onChange: (cfg: PlatformConfig) => void;
  onSubmit: (e: React.FormEvent) => Promise<void>;
}

export const SuperAdminPlatformTab: React.FC<SuperAdminPlatformTabProps> = ({
  platformConfig,
  savingConfig,
  onChange,
  onSubmit,
}) => {
  return (
    <form
      onSubmit={(e) => void onSubmit(e)}
      className="mt-6 max-w-2xl rounded-2xl border border-white/10 bg-[#0A0A0C] p-6"
    >
      <h2 className="font-display text-lg font-bold text-white">
        Paramètres globaux RL-Services Inc
      </h2>
      <p className="mt-1 text-xs text-zinc-400">
        Ces réglages définissent les valeurs par défaut des nouveaux établissements et l’état global de la plateforme.
      </p>

      <div className="mt-6 space-y-4">
        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-black p-4">
          <div>
            <p className="text-sm font-semibold text-white">Mode maintenance global</p>
            <p className="text-xs text-zinc-400">
              Affiche un avis de maintenance sur l’accueil et les écrans clients.
            </p>
          </div>
          <input
            type="checkbox"
            checked={platformConfig.maintenanceMode}
            onChange={(e) => onChange({...platformConfig, maintenanceMode: e.target.checked})}
            className="h-4 w-4 accent-red-600"
          />
        </label>

        <div>
          <label className="block text-xs text-zinc-400">Message de maintenance</label>
          <input
            type="text"
            maxLength={240}
            value={platformConfig.maintenanceMessage}
            onChange={(e) => onChange({...platformConfig, maintenanceMessage: e.target.value})}
            placeholder="Ex: Maintenance technique programmée par RL-Services Inc..."
            className="mt-1.5 w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
          />
        </div>

        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-black p-4">
          <div>
            <p className="text-sm font-semibold text-white">
              YouTube activé par défaut (nouveaux lieux)
            </p>
            <p className="text-xs text-zinc-400">
              Autorise la recherche YouTube dès la création d’un établissement.
            </p>
          </div>
          <input
            type="checkbox"
            checked={platformConfig.youtubeGloballyEnabled}
            onChange={(e) =>
              onChange({...platformConfig, youtubeGloballyEnabled: e.target.checked})
            }
            className="h-4 w-4 accent-red-600"
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs text-zinc-400">Durée max défaut (s)</label>
            <input
              type="number"
              min={30}
              max={600}
              value={platformConfig.defaultMaxTrackDurationSec}
              onChange={(e) =>
                onChange({
                  ...platformConfig,
                  defaultMaxTrackDurationSec: Number(e.target.value),
                })
              }
              className="mt-1.5 w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 font-mono text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-zinc-400">Récupération défaut (s)</label>
            <input
              type="number"
              min={0}
              max={3600}
              value={platformConfig.defaultCooldownSec}
              onChange={(e) =>
                onChange({
                  ...platformConfig,
                  defaultCooldownSec: Number(e.target.value),
                })
              }
              className="mt-1.5 w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 font-mono text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-zinc-400">File max défaut</label>
            <input
              type="number"
              min={1}
              max={50}
              value={platformConfig.defaultMaxQueueLength}
              onChange={(e) =>
                onChange({
                  ...platformConfig,
                  defaultMaxQueueLength: Number(e.target.value),
                })
              }
              className="mt-1.5 w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 font-mono text-sm text-white"
            />
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={savingConfig}
        className="mt-6 rounded-xl bg-red-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-50 cursor-pointer"
      >
        {savingConfig ? 'Enregistrement...' : 'Enregistrer la configuration globale'}
      </button>
    </form>
  );
};
