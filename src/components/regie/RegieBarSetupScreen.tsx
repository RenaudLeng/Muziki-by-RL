import {LogOut} from 'lucide-react';
import React from 'react';
import {BrandMark} from '../BrandMark';
import {IdentifierLoginForm} from '../IdentifierLoginForm';

interface RegieAuthGateProps {
  authError: string | null;
  authBusy?: boolean;
  onSignInCredentials: (identifier: string, password: string) => Promise<unknown>;
  onSignInGoogle: () => Promise<void>;
  onExit: () => void;
}

export const RegieAuthGate: React.FC<RegieAuthGateProps> = ({
  authError,
  authBusy = false,
  onSignInCredentials,
  onSignInGoogle,
  onExit,
}) => {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#000000] p-4 sm:p-6 text-zinc-100">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0A0A0C] p-6 sm:p-8 shadow-2xl">
        <BrandMark size="lg" />
        <div className="mt-4">
          <h1 className="font-display text-xl font-bold text-white">Régie DJ & Modération</h1>
          <p className="text-xs text-zinc-400">Accès gérant & DJ sécurisé</p>
        </div>
        <p className="mt-4 text-sm leading-relaxed text-zinc-300">
          Connectez-vous avec l’identifiant et le mot de passe créés par le SuperAdmin pour ouvrir la régie musicale.
        </p>

        <div className="mt-5">
          <IdentifierLoginForm
            submitLabel="Ouvrir la Régie"
            identifierPlaceholder="Ex : dj-salon ou gerant-salon"
            busy={authBusy}
            error={authError}
            helperText="Compte gérant ou DJ créé depuis la console SuperAdmin."
            onSubmit={async (identifier, password) => {
              await onSignInCredentials(identifier, password);
            }}
            onOptionalGoogle={onSignInGoogle}
            googleLabel="Ou continuer avec Google"
          />
        </div>

        <button
          type="button"
          onClick={onExit}
          className="mt-3 w-full rounded-xl border border-white/10 py-2.5 text-xs font-medium text-zinc-300 hover:bg-white/5 cursor-pointer"
        >
          Retour à l’accueil
        </button>
      </div>
    </div>
  );
};

interface RegieBarSetupScreenProps {
  newBarName: string;
  creatingBar: boolean;
  barError: string | null;
  onNewBarNameChange: (name: string) => void;
  onCreateOrOpenBar: (e: React.FormEvent) => Promise<void>;
  onSignOut: () => Promise<void>;
  onExit: () => void;
}

export const RegieBarSetupScreen: React.FC<RegieBarSetupScreenProps> = ({
  newBarName,
  creatingBar,
  barError,
  onNewBarNameChange,
  onCreateOrOpenBar,
  onSignOut,
  onExit,
}) => {
  return (
    <div className="min-h-screen bg-[#000000] p-6 text-zinc-100">
      <div className="mx-auto max-w-xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <BrandMark size="md" />
            <span className="font-display text-lg font-bold text-white">
              Activation de l’établissement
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

        <form
          onSubmit={(e) => void onCreateOrOpenBar(e)}
          className="mt-8 rounded-2xl border border-white/10 bg-[#0A0A0C] p-6 sm:p-8"
        >
          <h2 className="font-display text-lg font-semibold text-white">
            Configurer votre établissement
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-zinc-400">
            Renseignez le nom affiché aux clients et sur l’écran TV. L’accès direct sur le site et le QR Code seront prêts immédiatement.
          </p>
          <div className="mt-5 space-y-4">
            <div>
              <label htmlFor="regie-setup-name" className="block text-xs font-medium text-zinc-300">
                Nom de l’établissement
              </label>
              <input
                id="regie-setup-name"
                type="text"
                required
                value={newBarName}
                onChange={(e) => onNewBarNameChange(e.target.value)}
                placeholder="Ex : Le Mbolo Lounge"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#000000] px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
              />
            </div>
            {barError && <p className="text-xs text-red-400">{barError}</p>}
            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={creatingBar}
                className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-60 cursor-pointer"
              >
                {creatingBar ? 'Activation...' : 'Activer et ouvrir la Régie'}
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
