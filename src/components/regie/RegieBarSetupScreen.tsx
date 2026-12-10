import {LogOut, MonitorPlay} from 'lucide-react';
import React from 'react';
import gabonNeighborhoodBarScene from '../../assets/images/gabon_neighborhood_bar_scene_1796891011466.jpg';
import {
  DEFAULT_VENUE_SLUG,
  getPublicClientUrl,
  getPublicTvUrl,
  sanitizeBarSlug,
} from '../../services/mizikiEngine';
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
    <div className="flex min-h-screen items-center justify-center bg-[#000000] p-4 sm:p-8 text-zinc-100">
      <div className="grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-3xl border border-white/10 bg-[#0A0A0C] shadow-2xl lg:grid-cols-12">
        {/* Left Side: Authentic Gabonese Neighborhood Bar Scene */}
        <div className="relative min-h-[220px] overflow-hidden bg-[#07070A] sm:min-h-[280px] lg:col-span-6 lg:min-h-[560px]">
          <div
            className="absolute inset-0 bg-[radial-gradient(circle_at_35%_30%,rgba(239,68,68,0.18),transparent_60%)]"
            aria-hidden="true"
          />
          <img
            src={gabonNeighborhoodBarScene}
            alt="Ambiance conviviale dans un bar-buvette de quartier au Gabon avec ordinateur portable, enceinte, écran TV et clients"
            referrerPolicy="no-referrer"
            loading="eager"
            decoding="async"
            className="absolute inset-0 z-0 h-full w-full object-cover object-center"
          />
          <div
            className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-black/90 via-black/35 to-black/15 lg:bg-gradient-to-tr lg:from-black/90 lg:via-black/25 lg:to-transparent"
            aria-hidden="true"
          />
          <div className="relative z-20 flex h-full flex-col justify-end p-5 sm:p-7">
            <p className="text-xs font-semibold text-red-400">
              Ambiance de quartier · Gabon
            </p>
            <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-zinc-200 text-balance">
              Un ordinateur ou téléphone en régie, une enceinte, un écran TV et toute la bonne humeur de la salle.
            </p>
          </div>
        </div>

        {/* Right Side: Regie DJ Identification */}
        <div className="flex flex-col justify-center p-6 sm:p-8 lg:col-span-6 lg:p-10">
          <BrandMark size="lg" />
          <div className="mt-4">
            <h1 className="font-display text-xl font-bold text-white text-balance">
              Régie DJ & Modération
            </h1>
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
            className="mt-3 min-h-[42px] w-full rounded-xl border border-white/10 py-2.5 text-xs font-medium text-zinc-300 hover:bg-white/5 cursor-pointer"
          >
            Retour à l’accueil
          </button>
        </div>
      </div>
    </div>
  );
};

interface RegieBarSetupScreenProps {
  newBarName: string;
  assignedBarSlug?: string | null;
  creatingBar: boolean;
  barError: string | null;
  onNewBarNameChange: (name: string) => void;
  onCreateOrOpenBar: (e: React.FormEvent) => Promise<void>;
  onSignOut: () => Promise<void>;
  onExit: () => void;
}

export const RegieBarSetupScreen: React.FC<RegieBarSetupScreenProps> = ({
  newBarName,
  assignedBarSlug,
  creatingBar,
  barError,
  onNewBarNameChange,
  onCreateOrOpenBar,
  onSignOut,
  onExit,
}) => {
  const previewSlug = assignedBarSlug || sanitizeBarSlug(newBarName) || DEFAULT_VENUE_SLUG;
  const previewTvUrl = getPublicTvUrl(previewSlug);
  const previewClientUrl = getPublicClientUrl(previewSlug);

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

            <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3 space-y-1.5 text-[11px]">
              <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                <MonitorPlay className="h-3.5 w-3.5 shrink-0" />
                <span>Adresses générées depuis cet appareil</span>
              </div>
              <p className="font-mono text-amber-200 break-all">
                <span className="text-zinc-400">TV : </span>
                {previewTvUrl}
              </p>
              <p className="font-mono text-zinc-300 break-all">
                <span className="text-zinc-400">Clients : </span>
                {previewClientUrl}
              </p>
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
