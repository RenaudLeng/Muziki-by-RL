import {LogOut} from 'lucide-react';
import React from 'react';
import {sanitizeBarSlug} from '../../services/mizikiEngine';
import {BarDocument} from '../../types/miziki';
import {BrandMark} from '../BrandMark';

interface RegieAuthGateProps {
  authError: string | null;
  onSignInGoogle: () => Promise<void>;
  onExit: () => void;
}

export const RegieAuthGate: React.FC<RegieAuthGateProps> = ({
  authError,
  onSignInGoogle,
  onExit,
}) => {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#000000] p-6 text-zinc-100">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0A0A0C] p-8 shadow-2xl">
        <BrandMark size="md" />
        <div className="mt-4">
          <h1 className="font-display text-xl font-bold text-white">Régie DJ & Modération</h1>
          <p className="text-xs text-zinc-400">Accès gestionnaire sécurisé</p>
        </div>
        <p className="mt-5 text-sm leading-relaxed text-zinc-300">
          Connectez-vous avec votre compte Google pour ouvrir la régie de votre établissement, importer votre bibliothèque locale et contrôler la diffusion Bluetooth.
        </p>
        {authError && (
          <div className="mt-4 rounded-xl border border-red-500/30 bg-red-950/30 p-3 text-xs text-red-200">
            {authError}
          </div>
        )}
        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={() => void onSignInGoogle()}
            className="w-full rounded-xl bg-red-600 py-3 text-sm font-semibold text-white hover:bg-red-500 cursor-pointer"
          >
            Se connecter avec Google
          </button>
          <button
            type="button"
            onClick={onExit}
            className="w-full rounded-xl border border-white/10 py-2.5 text-xs font-medium text-zinc-300 hover:bg-white/5 cursor-pointer"
          >
            Retour à l’accueil
          </button>
        </div>
      </div>
    </div>
  );
};

interface RegieBarSetupScreenProps {
  barId: string;
  bar: BarDocument | null;
  ownerUid: string;
  ownerBars: BarDocument[];
  newBarName: string;
  newBarSlug: string;
  creatingBar: boolean;
  barError: string | null;
  onSelectBar: (barId: string) => void;
  onNewBarNameChange: (name: string) => void;
  onNewBarSlugChange: (slug: string) => void;
  onCreateOrOpenBar: (e: React.FormEvent) => Promise<void>;
  onSignOut: () => Promise<void>;
  onExit: () => void;
}

export const RegieBarSetupScreen: React.FC<RegieBarSetupScreenProps> = ({
  barId,
  bar,
  ownerUid,
  ownerBars,
  newBarName,
  newBarSlug,
  creatingBar,
  barError,
  onSelectBar,
  onNewBarNameChange,
  onNewBarSlugChange,
  onCreateOrOpenBar,
  onSignOut,
  onExit,
}) => {
  return (
    <div className="min-h-screen bg-[#000000] p-6 text-zinc-100">
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <BrandMark size="sm" />
            <span className="font-display text-lg font-bold text-white">
              Configuration de l’établissement
            </span>
          </div>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Déconnexion</span>
          </button>
        </div>

        {ownerBars.length > 0 && (
          <div className="mt-6 rounded-2xl border border-white/10 bg-[#0A0A0C] p-6">
            <h2 className="font-display text-base font-semibold text-white">
              Vos établissements existants
            </h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {ownerBars.map((b) => (
                <button
                  key={b.slug}
                  type="button"
                  onClick={() => onSelectBar(b.slug)}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-[#000000] px-4 py-3 text-left hover:border-red-500/40 cursor-pointer"
                >
                  <div>
                    <p className="text-sm font-semibold text-white">{b.name}</p>
                    <p className="font-mono text-xs text-zinc-400">{b.slug}</p>
                  </div>
                  <span className="text-xs font-semibold text-red-400">Ouvrir</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <form
          onSubmit={(e) => void onCreateOrOpenBar(e)}
          className="mt-6 rounded-2xl border border-white/10 bg-[#0A0A0C] p-6"
        >
          <h2 className="font-display text-lg font-semibold text-white">
            Créer un nouvel espace bar / lounge
          </h2>
          {bar && bar.ownerUid !== ownerUid && (
            <p className="mt-2 text-xs text-red-300">
              L’identifiant « {barId} » est déjà géré par un autre compte. Choisissez un nouvel identifiant pour votre établissement.
            </p>
          )}
          <div className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-300">
                Nom du bar ou restaurant
              </label>
              <input
                type="text"
                required
                value={newBarName}
                onChange={(e) => {
                  onNewBarNameChange(e.target.value);
                  onNewBarSlugChange(sanitizeBarSlug(e.target.value));
                }}
                className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#000000] px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-300">
                Identifiant URL (slug unique)
              </label>
              <input
                type="text"
                required
                value={newBarSlug}
                onChange={(e) => onNewBarSlugChange(sanitizeBarSlug(e.target.value))}
                className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#000000] px-3.5 py-2.5 font-mono text-sm text-white focus:border-red-500 focus:outline-none"
              />
            </div>
            {barError && <p className="text-xs text-red-400">{barError}</p>}
            <div className="flex gap-3">
              <button
                type="submit"
                disabled={creatingBar}
                className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-60 cursor-pointer"
              >
                {creatingBar ? 'Création...' : 'Créer et ouvrir la Régie'}
              </button>
              <button
                type="button"
                onClick={onExit}
                className="rounded-xl border border-white/10 px-4 py-2.5 text-xs text-zinc-300 hover:bg-white/5 cursor-pointer"
              >
                Accueil
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
