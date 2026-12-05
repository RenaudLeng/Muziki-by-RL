import {
  AlertTriangle,
  ArrowRight,
  FlaskConical,
  Lock,
  Plus,
  Radio,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import {BrandMark} from '../components/BrandMark';
import {HeroMusicCartoonScene} from '../components/HeroMusicCartoonScene';
import {PWAInstallButton} from '../components/PWAInstallButton';
import {
  StepCatalogSearchScene,
  StepQrScanScene,
  StepRegieModerationScene,
  StepTvSyncScene,
} from '../components/WorkflowStepScenes';
import {useAuthSession} from '../hooks/useAuthSession';
import {
  fetchBarBySlug,
  fetchPlatformConfig,
  sanitizeBarSlug,
} from '../services/mizikiEngine';
import {AppMode, PlatformConfig} from '../types/miziki';

interface HubViewProps {
  initialBarId: string;
  onNavigate: (mode: AppMode, barId: string) => void;
}

export const HubView: React.FC<HubViewProps> = ({initialBarId, onNavigate}) => {
  const {user} = useAuthSession(false);

  const [clientSlug, setClientSlug] = useState(
    initialBarId && initialBarId !== 'le-mbolo-lounge' ? initialBarId : ''
  );
  const [clientLookupError, setClientLookupError] = useState<string | null>(null);
  const [checkingClientBar, setCheckingClientBar] = useState(false);
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig | null>(null);

  const isManagerSignedIn = Boolean(user && !user.isAnonymous);

  useEffect(() => {
    void fetchPlatformConfig()
      .then(setPlatformConfig)
      .catch(() => {
        /* ignore optional maintenance fetch error */
      });
  }, []);

  const handleOpenManagerWorkspace = () => {
    onNavigate('workspace', '');
  };

  const handleJoinClientByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const slug = sanitizeBarSlug(clientSlug);
    if (slug.length < 2) {
      setClientLookupError('Saisissez le code indiqué dans l’établissement.');
      return;
    }
    setCheckingClientBar(true);
    setClientLookupError(null);
    try {
      const found = await fetchBarBySlug(slug);
      if (!found) {
        setClientLookupError(
          `Aucun établissement actif trouvé pour « ${slug} ». Vérifiez le code affiché en salle.`
        );
        return;
      }
      onNavigate('client', found.slug);
    } finally {
      setCheckingClientBar(false);
    }
  };

  return (
    <div className="min-h-screen bg-black text-zinc-100">
      {/* 3-Zone Top Bar Contract (Fixed/Sticky) */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-black/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:gap-8 sm:px-6">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({top: 0, behavior: 'smooth'});
            }}
            className="flex items-center shrink-0"
            aria-label="RL-Miziki Accueil"
          >
            <BrandMark size="md" />
          </a>

          <nav className="hidden items-center gap-6 text-sm font-medium text-zinc-300 md:flex">
            <a
              href="#fonctionnement"
              className="hover:text-red-500 transition-colors whitespace-nowrap shrink-0"
            >
              Fonctionnement
            </a>
            <a
              href="#apropos"
              className="hover:text-red-500 transition-colors whitespace-nowrap shrink-0"
            >
              À propos
            </a>
            <a
              href="#avantages"
              className="hover:text-red-500 transition-colors whitespace-nowrap shrink-0"
            >
              Équité
            </a>
            <a
              href="#rejoindre"
              className="hover:text-red-500 transition-colors whitespace-nowrap shrink-0"
            >
              Accès Client
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => onNavigate('sandbox', '')}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-300 transition-colors hover:bg-amber-500/20 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              <span>Test pré-prod</span>
            </button>
            <button
              type="button"
              onClick={handleOpenManagerWorkspace}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-500 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{isManagerSignedIn ? 'Mon espace' : 'Espace Gérant'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-10 lg:py-16">
        {platformConfig?.maintenanceMode && (
          <div className="mb-8 flex items-start gap-3 rounded-2xl border border-red-500/40 bg-red-950/25 p-4 text-sm text-red-100">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
            <div>
              <p className="font-semibold text-white">Avis de maintenance · RL-Services Inc</p>
              <p className="mt-0.5 text-xs text-red-200">
                {platformConfig.maintenanceMessage ||
                  'Une opération technique est en cours sur la plateforme.'}
              </p>
            </div>
          </div>
        )}

        {/* Hero Split */}
        <section className="grid items-stretch gap-8 lg:grid-cols-12">
          <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0A0A0C] p-8 lg:col-span-7">
            <div>
              <p className="text-xs font-semibold tracking-wide text-red-500">
                Jukebox connecté · Bars, Lounges, Snacks & Restaurants
              </p>
              <h1 className="mt-3 max-w-xl font-display text-3xl font-extrabold leading-[1.12] tracking-tight text-white sm:text-4xl text-balance">
                Le jukebox réinventé où votre régie garde la main.
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-zinc-300">
                Un simple QR Code sur vos tables : vos clients proposent leurs titres depuis leur téléphone, votre régie valide et diffuse sur l’enceinte à tour de rôle — sans jamais céder le contrôle du son.
              </p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-white/10 pt-6">
              <button
                type="button"
                onClick={handleOpenManagerWorkspace}
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-red-500 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>
                  {isManagerSignedIn ? 'Ouvrir mon espace' : 'Créer et essayer maintenant'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('sandbox', '')}
                className="inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-5 py-3 text-sm font-semibold text-amber-200 transition-colors hover:bg-amber-500/20 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FlaskConical className="h-4 w-4 text-amber-400" />
                <span>Accès direct test pré-prod</span>
              </button>

              <a
                href="#rejoindre"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-black px-5 py-3 text-sm font-medium text-zinc-100 transition-colors hover:border-red-500/50 hover:text-white whitespace-nowrap shrink-0"
              >
                <Smartphone className="h-4 w-4 text-red-500" />
                <span>Rejoindre une salle</span>
              </a>
            </div>
          </div>

          <div className="lg:col-span-5">
            <HeroMusicCartoonScene />
          </div>
        </section>

        {/* Workflow Section */}
        <section id="fonctionnement" className="mt-16 border-t border-white/10 pt-12">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-red-500">En quatre temps</p>
            <h2 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
              Comment fonctionne RL-Miziki en salle
            </h2>
          </div>

          <div className="mt-6 grid gap-5 md:grid-cols-12">
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0A0A0C] md:col-span-6">
              <StepQrScanScene />
              <div className="p-6">
                <h3 className="font-display text-lg font-bold text-white">
                  01. Scan QR Code sans téléchargement
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                  Le client ouvre le lien de votre établissement directement dans son navigateur mobile, indique son prénom et suit la file en direct.
                </p>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0A0A0C] md:col-span-6">
              <StepCatalogSearchScene />
              <div className="p-6">
                <h3 className="font-display text-lg font-bold text-white">
                  02. Catalogue DJ ou recherche YouTube
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                  Chaque invité choisit un morceau parmi les titres préparés par votre régie ou via la recherche vidéo officielle intégrée.
                </p>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0A0A0C] md:col-span-4">
              <StepRegieModerationScene />
              <div className="p-6">
                <h3 className="font-display text-lg font-bold text-white">
                  03. Modération en Régie
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                  Votre poste connecté à l’enceinte accepte, refuse ou réorganise les demandes et reprend l’ambiance automatique dès que la file est vide.
                </p>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0A0A0C] md:col-span-8">
              <StepTvSyncScene />
              <div className="p-6">
                <h3 className="font-display text-lg font-bold text-white">
                  04. Affichage Écran TV synchronisé
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                  L’écran de la salle met à l’honneur le titre en cours, le prénom du client qui a la main, les trois prochains passages et le QR Code permanent pour les nouveaux arrivants.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* About / Story Section */}
        <section id="apropos" className="mt-14 border-t border-white/10 pt-12">
          <div className="grid items-start gap-8 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <p className="text-xs font-semibold text-red-500">À propos · L’origine du projet</p>
              <h2 className="mt-2 font-display text-2xl font-bold leading-snug text-white sm:text-3xl text-balance">
                Fini les disputes de Bluetooth : la musique se partage à tour de rôle.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-zinc-300 sm:text-base">
                Tout est parti d’un constat vécu dans les bars, snacks et lounges : une seule table ou un seul téléphone finit toujours par monopoliser l’enceinte toute la soirée. RL-Miziki ramène une règle simple et conviviale : chacun choisit son morceau à son tour, et on profite avec plaisir de la sélection du voisin en attendant la sienne.
              </p>
              <p className="mt-3 text-sm leading-relaxed text-zinc-400">
                Inspiré des machines jukebox des années 2000 dans les salles de jeux — où chacun glissait une pièce pour programmer sa chanson à tour de rôle — l’expérience va aujourd’hui beaucoup plus loin.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-6">
              <div className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
                <p className="text-xs font-semibold text-red-400">Pré-enregistré & en ligne</p>
                <h3 className="mt-1.5 font-display text-base font-bold text-white">
                  Double source musicale
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                  Alternez librement entre les morceaux pré-chargés par le DJ de l’établissement et la recherche musicale en ligne instantanée.
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
                <p className="text-xs font-semibold text-red-400">Vidéo directe en salle</p>
                <h3 className="mt-1.5 font-display text-base font-bold text-white">
                  Clips vidéo sur grand écran
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                  Lorsque le morceau choisi possède un clip officiel, la vidéo passe directement sur l’Écran TV synchronisé de la salle.
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
                <p className="text-xs font-semibold text-red-400">Lien humain en direct</p>
                <h3 className="mt-1.5 font-display text-base font-bold text-white">
                  Messages dédicaces à l’écran
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                  Depuis son téléphone connecté, chaque client peut accompagner son titre d’un petit mot dédicace affiché en direct à l’écran.
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
                <p className="text-xs font-semibold text-red-400">Respect du rythme</p>
                <h3 className="mt-1.5 font-display text-base font-bold text-white">
                  Chacun écoute le voisin
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                  Une demande active par personne et une file claire : plus de bagarre pour le contrôle du son, place à la découverte collective.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Three Interfaces Overview */}
        <section id="experience" className="mt-14 border-t border-white/10 pt-12">
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-6">
              <p className="text-xs font-semibold text-red-500">Pour vos clients</p>
              <h3 className="mt-2 font-display text-xl font-bold text-white">
                Mobile instantané
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                Aucune application à installer. Estimation du temps d’attente en temps réel et notification claire lorsque son titre passe en salle.
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-6">
              <p className="text-xs font-semibold text-red-500">Pour le DJ & le gérant</p>
              <h3 className="mt-2 font-display text-xl font-bold text-white">
                Régie centrale protégée
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                Seul votre poste diffuse le son sur l’enceinte. Gérez le volume, le mode pause global, la playlist d’ambiance et les préférences de votre salle.
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-6">
              <p className="text-xs font-semibold text-red-500">Pour la salle</p>
              <h3 className="mt-2 font-display text-xl font-bold text-white">
                Grand écran TV dédié
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                Anime vos écrans de télévision avec les clips en cours, le compte à rebours du passage et un QR Code toujours visible.
              </p>
            </div>
          </div>
        </section>

        {/* Fairness & Venue Independence */}
        <section id="avantages" className="mt-14 grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-6">
            <Radio className="h-5 w-5 text-red-500" />
            <h3 className="mt-3 font-display text-lg font-bold text-white">
              Équité automatique en salle
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-300">
              Un seul passage actif par personne, une durée maximale réglable et un temps de récupération entre deux demandes assurent que tout le monde profite de la soirée.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-6">
            <ShieldCheck className="h-5 w-5 text-red-500" />
            <h3 className="mt-3 font-display text-lg font-bold text-white">
              Un espace propre à chaque établissement
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-300">
              Gérez un ou plusieurs lieux depuis le même compte gérant. Chaque salle dispose de son QR Code unique, de sa file dédiée et de ses propres horaires d’ouverture.
            </p>
          </div>
        </section>

        {/* Guest Quick Join Section */}
        <section
          id="rejoindre"
          className="mt-14 rounded-2xl border border-white/10 bg-[#0A0A0C] p-6 sm:p-8"
        >
          <div className="grid items-center gap-6 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <p className="text-xs font-semibold text-red-500">Espace Client · Sans installation</p>
              <h2 className="mt-1 font-display text-2xl font-bold text-white">
                Vous êtes dans un établissement ?
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                Scannez le QR Code affiché sur les tables ou saisissez le code de la salle ci-contre pour proposer votre morceau.
              </p>
            </div>

            <form
              onSubmit={(e) => void handleJoinClientByCode(e)}
              className="lg:col-span-6"
            >
              <label htmlFor="client-join-slug" className="block text-xs font-medium text-zinc-400">
                Code de l’établissement
              </label>
              <div className="mt-2 flex flex-col gap-3 sm:flex-row">
                <input
                  id="client-join-slug"
                  type="text"
                  value={clientSlug}
                  onChange={(e) => {
                    setClientSlug(e.target.value);
                    if (clientLookupError) setClientLookupError(null);
                  }}
                  placeholder="Code indiqué sur le QR Code"
                  className="min-h-[44px] w-full rounded-xl border border-white/15 bg-black px-4 py-3 font-mono text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={checkingClientBar}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Smartphone className="h-4 w-4" />
                  <span>{checkingClientBar ? 'Vérification...' : 'Entrer'}</span>
                </button>
              </div>
              {clientLookupError && (
                <p className="mt-2.5 text-xs text-red-400">{clientLookupError}</p>
              )}
            </form>
          </div>
        </section>
      </main>

      <footer className="mx-auto mt-12 flex max-w-7xl flex-wrap items-center justify-between gap-4 border-t border-white/10 px-6 py-6 text-xs text-zinc-400">
        <BrandMark size="sm" />

        <p className="text-center text-zinc-400">
          Application conçue et développée par{' '}
          <span className="font-semibold text-white">RL-Services Inc</span>
          <span aria-hidden="true"> · </span>
          <span>© 2026</span>
        </p>

        <button
          type="button"
          onClick={() => onNavigate('superadmin', '')}
          aria-label="Accès SuperAdmin RL-Services Inc"
          title="SuperAdmin RL-Services Inc"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#0A0A0C] text-zinc-400 transition-colors hover:border-red-500/50 hover:text-red-400 cursor-pointer"
        >
          <Lock className="h-3.5 w-3.5" />
        </button>
      </footer>
    </div>
  );
};
