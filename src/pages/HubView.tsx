import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Cable,
  ChevronRight,
  FlaskConical,
  HelpCircle,
  Lock,
  Menu,
  Music2,
  Radio,
  Share2,
  ShieldCheck,
  Sliders,
  Smartphone,
  UserCog,
  X,
} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import {BrandMark} from '../components/BrandMark';
import {HeroGabonShowcase} from '../components/HeroGabonShowcase';
import {NeonBarGlassIcon} from '../components/NeonBarGlassIcon';
import {PWAInstallButton} from '../components/PWAInstallButton';
import {
  FacebookRoundLogo,
  ShareAppModal,
  ShareDropdown,
  TikTokRoundLogo,
  YouTubeRoundLogo,
} from '../components/SocialAndShare';
import {WiringManualSection} from '../components/WiringManualSection';
import {
  StepCatalogSearchScene,
  StepQrScanScene,
  StepRegieModerationScene,
  StepTvSyncScene,
} from '../components/WorkflowStepScenes';
import {useAuthSession} from '../hooks/useAuthSession';
import {
  DEFAULT_VENUE_SLUG,
  fetchPlatformConfig,
  getPublicAppOrigin,
  normalizeExternalUrl,
  resolvePrimaryPublicBar,
} from '../services/mizikiEngine';
import {AppMode, BarDocument, PlatformConfig} from '../types/miziki';

interface HubViewProps {
  initialBarId: string;
  onNavigate: (
    mode: AppMode,
    barId: string,
    options?: {from?: 'regie' | 'workspace' | 'superadmin' | null; pair?: boolean}
  ) => void;
}

export const HubView: React.FC<HubViewProps> = ({initialBarId, onNavigate}) => {
  const {user} = useAuthSession(false);

  const [primaryBar, setPrimaryBar] = useState<BarDocument | null>(null);
  const [loadingVenue, setLoadingVenue] = useState(true);
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig | null>(null);
  const [wiringExpanded, setWiringExpanded] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);

  const scrollToSection = (sectionId: string, expandWiring = false) => {
    setMobileMenuOpen(false);
    if (expandWiring) {
      setWiringExpanded(true);
    }
    window.setTimeout(
      () => {
        document.getElementById(sectionId)?.scrollIntoView({behavior: 'smooth', block: 'start'});
      },
      expandWiring ? 50 : 20,
    );
  };

  const isManagerSignedIn = Boolean(user && !user.isAnonymous);

  useEffect(() => {
    void fetchPlatformConfig()
      .then(setPlatformConfig)
      .catch(() => {
        /* ignore optional maintenance fetch error */
      });

    void resolvePrimaryPublicBar(initialBarId)
      .then(setPrimaryBar)
      .finally(() => setLoadingVenue(false));
  }, [initialBarId]);

  const targetBarSlug = primaryBar?.slug || initialBarId || DEFAULT_VENUE_SLUG;

  const handleOpenManagerWorkspace = () => {
    onNavigate('workspace', primaryBar?.slug || '');
  };

  const handleOpenClientDirect = () => {
    onNavigate('client', targetBarSlug);
  };

  const publicShareUrl = getPublicAppOrigin();
  const facebookUrl = normalizeExternalUrl(platformConfig?.facebookUrl);
  const tiktokUrl = normalizeExternalUrl(platformConfig?.tiktokUrl);
  const youtubeUrl = normalizeExternalUrl(platformConfig?.youtubeUrl);

  return (
    <div className="min-h-screen bg-black text-zinc-100">
      {/* 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-black/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2.5 sm:gap-6 sm:px-6">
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

          <nav className="hidden items-center gap-3 text-xs font-medium text-zinc-200 md:flex lg:gap-6 lg:text-sm">
            <a
              href="#comment-ca-marche"
              className="group inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-white/[0.06] hover:text-white whitespace-nowrap shrink-0"
            >
              <HelpCircle className="h-3.5 w-3.5 shrink-0 text-red-400/90 transition-colors group-hover:text-red-400" />
              <span>Comment ça marche</span>
            </a>
            <a
              href="#apropos"
              className="group inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-white/[0.06] hover:text-white whitespace-nowrap shrink-0"
            >
              <BookOpen className="h-3.5 w-3.5 shrink-0 text-red-400/90 transition-colors group-hover:text-red-400" />
              <span>Notre histoire</span>
            </a>
            <a
              href="#manuel-branchements"
              onClick={(e) => {
                e.preventDefault();
                setWiringExpanded(true);
                window.setTimeout(() => {
                  document
                    .getElementById('manuel-branchements')
                    ?.scrollIntoView({behavior: 'smooth'});
                }, 40);
              }}
              className="group inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-white/[0.06] hover:text-white whitespace-nowrap shrink-0"
            >
              <Cable className="h-3.5 w-3.5 shrink-0 text-red-400/90 transition-colors group-hover:text-red-400" />
              <span>Branchements</span>
            </a>
          </nav>

          <div className="flex items-center gap-1.5 shrink-0 sm:gap-2.5">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={handleOpenClientDirect}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-2.5 py-2 text-xs font-semibold text-white transition-colors hover:border-red-500/50 hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer sm:px-3.5"
            >
              <Smartphone className="h-3.5 w-3.5 shrink-0 text-red-400" />
              <span>Client</span>
            </button>
            <button
              type="button"
              onClick={handleOpenManagerWorkspace}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-red-600 px-2.5 py-2 text-xs font-semibold text-white shadow-sm shadow-red-950/50 transition-colors hover:bg-red-500 whitespace-nowrap shrink-0 cursor-pointer sm:px-3.5"
            >
              <UserCog className="h-3.5 w-3.5 shrink-0" />
              <span>{isManagerSignedIn ? 'Mon espace' : 'Gérant'}</span>
              <ArrowRight className="hidden h-3.5 w-3.5 shrink-0 sm:inline" />
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-zinc-200 transition-colors hover:border-red-500/50 hover:text-white md:hidden shrink-0 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Navigation rapide mobile"
            className="border-t border-white/10 bg-[#0A0A0C] px-4 py-3 md:hidden"
          >
            <div className="mx-auto flex max-w-6xl flex-col gap-1.5">
              <button
                type="button"
                onClick={() => scrollToSection('comment-ca-marche')}
                className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-white/10 bg-black/70 px-3.5 py-2.5 text-left text-sm font-medium text-zinc-100 transition-colors hover:border-red-500/40 cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <HelpCircle className="h-4 w-4 shrink-0 text-red-400" />
                  <span>Comment ça marche</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" />
              </button>

              <button
                type="button"
                onClick={() => scrollToSection('manuel-branchements', true)}
                className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-white/10 bg-black/70 px-3.5 py-2.5 text-left text-sm font-medium text-zinc-100 transition-colors hover:border-red-500/40 cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Cable className="h-4 w-4 shrink-0 text-red-400" />
                  <span>Manuel de branchements</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" />
              </button>

              <button
                type="button"
                onClick={() => scrollToSection('apropos')}
                className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-white/10 bg-black/70 px-3.5 py-2.5 text-left text-sm font-medium text-zinc-100 transition-colors hover:border-red-500/40 cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <BookOpen className="h-4 w-4 shrink-0 text-red-400" />
                  <span>Notre histoire</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" />
              </button>
            </div>
          </nav>
        )}
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10 lg:py-14">
        {platformConfig?.maintenanceMode && (
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-red-500/40 bg-red-950/25 p-4 text-sm text-red-100">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
            <div>
              <p className="font-semibold text-white">Information service · RL-Services Inc</p>
              <p className="mt-0.5 text-xs text-red-200">
                {platformConfig.maintenanceMessage ||
                  'Une maintenance rapide est en cours sur la plateforme.'}
              </p>
            </div>
          </div>
        )}

        {/* Section 1: Hero + Direct Access */}
        <section className="grid items-stretch gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="rlm-neon-fiber-card relative flex flex-col justify-between overflow-hidden rounded-2xl border border-sky-400/25 bg-[#0A0A0C] p-6 sm:p-8 lg:col-span-7">
            <div
              aria-hidden="true"
              className="rlm-neon-fiber-line pointer-events-none absolute inset-x-0 top-0"
            />
            <div>
              <div className="flex items-center gap-3.5">
                <NeonBarGlassIcon size="md" />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-baseline gap-x-2.5 text-xs font-semibold">
                    {loadingVenue ? (
                      <span className="text-emerald-400">Jukebox connecté</span>
                    ) : primaryBar ? (
                      <>
                        <span className="font-script text-2xl font-normal tracking-wide text-sky-400 drop-shadow-[0_0_12px_rgba(56,189,248,0.45)] sm:text-3xl">
                          {primaryBar.name}
                        </span>
                        <span className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-400">
                          <span className="relative inline-flex h-2.5 w-2.5 items-center justify-center" aria-hidden="true">
                            <span className="rlm-live-wave-1 absolute inset-0 rounded-full border border-emerald-400/80 bg-emerald-400/20" />
                            <span className="rlm-live-wave-2 absolute inset-0 rounded-full border border-emerald-300/70" />
                            <span className="rlm-live-dot relative h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
                          </span>
                          <span className="rlm-live-text tracking-wide drop-shadow-[0_0_8px_rgba(52,211,153,0.45)]">
                            En direct
                          </span>
                        </span>
                      </>
                    ) : (
                      <span className="text-red-500">Jukebox partagé · Sans application</span>
                    )}
                  </p>
                  <div className="rlm-neon-fiber-line mt-1.5 max-w-[260px]" aria-hidden="true" />
                </div>
              </div>
              <h1 className="mt-3.5 max-w-xl font-display text-xl font-bold leading-snug tracking-tight text-white sm:text-2xl lg:text-[1.75rem] text-balance">
                Chacun choisit sa musique, à tour de rôle.
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-zinc-300 sm:text-base">
                Fini la bagarre pour connecter son téléphone à l’enceinte. Proposez votre chanson depuis votre mobile, le DJ valide et tout le monde profite de la soirée à égalité.
              </p>

              {/* Quick 3-point summary inside hero so nothing feels scattered */}
              <div className="mt-6 grid gap-3 border-t border-white/10 pt-5 text-xs text-zinc-300 sm:grid-cols-3">
                <div>
                  <p className="font-semibold text-white">1. Simple</p>
                  <p className="mt-0.5 text-zinc-400">Rien à installer, ouvrez et choisissez.</p>
                </div>
                <div>
                  <p className="font-semibold text-white">2. Équitable</p>
                  <p className="mt-0.5 text-zinc-400">Un titre par personne, chacun son tour.</p>
                </div>
                <div>
                  <p className="font-semibold text-white">3. En direct</p>
                  <p className="mt-0.5 text-zinc-400">Votre prénom et dédicace à l’écran TV.</p>
                </div>
              </div>
              {primaryBar?.currentTrack && (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/75 px-3.5 py-2.5 text-xs">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="relative inline-flex h-2.5 w-2.5 shrink-0 items-center justify-center" aria-hidden="true">
                      <span className="rlm-live-wave-1 absolute inset-0 rounded-full border border-emerald-400/80 bg-emerald-400/20" />
                      <span className="rlm-live-wave-2 absolute inset-0 rounded-full border border-emerald-300/65" />
                      <span className="rlm-live-dot relative h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]" />
                    </span>
                    <span className="rlm-live-text shrink-0 font-semibold text-emerald-400">
                      En direct maintenant :
                    </span>
                    <span className="truncate font-medium text-white">
                      {primaryBar.currentTrack.title} — {primaryBar.currentTrack.artist}
                    </span>
                  </div>
                  <span className="shrink-0 font-mono text-zinc-400 tabular-nums">
                    {primaryBar.publicState.connectedClientsCount} connectés
                  </span>
                </div>
              )}
            </div>

            <div className="mt-6 flex flex-col gap-3 border-t border-white/10 pt-6 sm:flex-row sm:flex-wrap sm:items-center">
              <button
                type="button"
                onClick={handleOpenClientDirect}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-red-500 sm:w-auto whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Music2 className="h-4 w-4" />
                <span>Choisir un morceau</span>
              </button>

              <button
                type="button"
                onClick={handleOpenManagerWorkspace}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-black px-5 py-3 text-sm font-semibold text-zinc-100 transition-colors hover:border-red-500/50 hover:text-white sm:w-auto whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserCog className="h-4 w-4 text-red-500" />
                <span>{isManagerSignedIn ? 'Ouvrir la Régie' : 'Espace Gérant'}</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('sandbox', '')}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-zinc-200 transition-colors hover:border-red-500/40 hover:text-white sm:w-auto whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FlaskConical className="h-4 w-4 text-red-400" />
                <span>Tester l’app</span>
              </button>

              <button
                type="button"
                onClick={() => setShareModalOpen(true)}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-zinc-200 transition-colors hover:border-red-500/40 hover:text-white sm:w-auto whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Share2 className="h-4 w-4 text-red-400" />
                <span>Partager l’app</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <HeroGabonShowcase />
          </div>
        </section>

        {/* Section 2: How It Works (4 clean visual cards) */}
        <section id="comment-ca-marche" className="mt-12 border-t border-white/10 pt-10 sm:mt-16 sm:pt-12">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-red-500">Mode d’emploi</p>
            <h2 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
              Comment ça marche en 4 étapes
            </h2>
          </div>

          <div className="mt-6 grid gap-5 md:grid-cols-12">
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0A0A0C] md:col-span-6">
              <StepQrScanScene />
              <div className="p-5 sm:p-6">
                <h3 className="font-display text-lg font-bold text-white">
                  01. Ouvrez la salle sur votre téléphone
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                  Appuyez sur « Choisir un morceau » sur ce site ou scannez le QR Code posé sur la table, puis entrez votre prénom.
                </p>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0A0A0C] md:col-span-6">
              <StepCatalogSearchScene />
              <div className="p-5 sm:p-6">
                <h3 className="font-display text-lg font-bold text-white">
                  02. Trouvez votre chanson
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                  Piochez dans les musiques préparées par le DJ ou cherchez directement un titre sur YouTube avec un petit mot dédicace.
                </p>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0A0A0C] md:col-span-5">
              <StepRegieModerationScene />
              <div className="p-5 sm:p-6">
                <h3 className="font-display text-lg font-bold text-white">
                  03. Le DJ valide et diffuse
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                  Seul le poste du bar reste relié à l’enceinte. Le DJ accepte les demandes et garde le contrôle du son à tout moment.
                </p>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0A0A0C] md:col-span-7">
              <StepTvSyncScene />
              <div className="p-5 sm:p-6">
                <h3 className="font-display text-lg font-bold text-white">
                  04. Tout s’affiche sur l’écran TV
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                  La télé de la salle montre le clip en cours, le prénom de la personne qui l’a choisi, les 3 prochains titres et le QR Code pour tout le monde.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Story + Quote + Concrete Benefits */}
        <section id="apropos" className="mt-12 border-t border-white/10 pt-10 sm:mt-16 sm:pt-12">
          <div className="grid items-start gap-8 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <p className="text-xs font-semibold text-red-500">À propos · L’origine du projet</p>
              <h2 className="mt-2 font-display text-2xl font-bold leading-snug text-white sm:text-3xl text-balance">
                Fini les disputes de Bluetooth : la musique se partage à tour de rôle.
              </h2>

              <blockquote className="mt-5 rounded-2xl border border-red-500/30 bg-[#0A0A0C] px-5 py-4">
                <p className="font-display text-base leading-relaxed text-white sm:text-lg">
                  <span
                    aria-hidden="true"
                    className="mr-1.5 inline-block align-top font-display text-3xl font-extrabold leading-none text-red-500"
                  >
                    &ldquo;
                  </span>
                  <mark className="rounded bg-red-600/30 px-2 py-0.5 italic font-semibold text-white box-decoration-clone">
                    Les dates situent les événements dans le temps, mais la musique les fait vivre bien mieux.
                  </mark>
                  <span
                    aria-hidden="true"
                    className="ml-1.5 inline-block align-bottom font-display text-3xl font-extrabold leading-none text-red-500"
                  >
                    &rdquo;
                  </span>
                </p>
              </blockquote>

              <p className="mt-5 text-sm leading-relaxed text-zinc-300 sm:text-base">
                Tout est parti d’une situation connue dans les bars et lounges : une seule personne garde le Bluetooth toute la soirée. Avec RL-Miziki, chacun choisit un morceau à son tour, et tout le monde profite de l’ambiance.
              </p>
              <p className="mt-3 text-sm leading-relaxed text-zinc-400">
                Inspiré des jukebox des années 2000 dans les salles de jeux — où chacun mettait une pièce pour sa chanson — mais en version moderne, depuis votre téléphone.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-6">
              <div className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
                <Radio className="h-5 w-5 text-red-500" />
                <h3 className="mt-2.5 font-display text-base font-bold text-white">
                  Musique locale & YouTube
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                  Alternez entre les morceaux du DJ sur place et la recherche YouTube avec clips sur l’écran TV.
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
                <ShieldCheck className="h-5 w-5 text-red-500" />
                <h3 className="mt-2.5 font-display text-base font-bold text-white">
                  Chacun son tour
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                  Une seule demande active par client et un temps d’attente réglable pour éviter qu’une table monopolise le son.
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
                <Smartphone className="h-5 w-5 text-red-500" />
                <h3 className="mt-2.5 font-display text-base font-bold text-white">
                  Dédicaces à l’écran
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                  Ajoutez un petit mot avec votre chanson : il s’affiche en direct sur la télé quand votre titre passe.
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
                <Sliders className="h-5 w-5 text-red-500" />
                <h3 className="mt-2.5 font-display text-base font-bold text-white">
                  Tout au même endroit
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                  Une seule structure claire : accès client direct, régie DJ, écran TV et réglages techniques réunis sans détour.
                </p>
              </div>
            </div>
          </div>

          <WiringManualSection
            expanded={wiringExpanded}
            onToggleExpanded={() => setWiringExpanded((v) => !v)}
          />
        </section>

        {/* Section 4: Unified Direct Launch Band */}
        <section
          id="rejoindre"
          className="mt-12 rounded-2xl border border-red-600/30 bg-[#0A0A0C] p-6 sm:mt-14 sm:p-8"
        >
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <p className="flex flex-wrap items-baseline gap-x-2 text-xs font-semibold">
                {primaryBar ? (
                  <>
                    <span className="inline-flex items-center gap-2 text-emerald-400">
                      <span className="relative inline-flex h-2.5 w-2.5 items-center justify-center" aria-hidden="true">
                        <span className="rlm-live-wave-1 absolute inset-0 rounded-full border border-emerald-400/80 bg-emerald-400/20" />
                        <span className="rlm-live-wave-2 absolute inset-0 rounded-full border border-emerald-300/65" />
                        <span className="rlm-live-dot relative h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
                      </span>
                      <span className="rlm-live-text">En direct</span>
                    </span>
                    <span className="text-zinc-500">·</span>
                    <span className="font-script text-lg font-normal tracking-wide text-sky-400">
                      {primaryBar.name}
                    </span>
                  </>
                ) : (
                  <span className="text-red-500">Prêt à démarrer</span>
                )}
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-white">
                {primaryBar
                  ? 'Envie de passer votre morceau ?'
                  : 'Activez votre salle en moins d’une minute'}
              </h2>
              <p className="mt-2 text-sm text-zinc-300">
                {primaryBar
                  ? `Pas besoin de QR Code ici : entrez directement dans la file (${primaryBar.configuration.queueOpen ? 'ouverte' : 'en pause'} · ${primaryBar.publicState.connectedClientsCount} connectés).`
                  : 'Ouvrez l’Espace Gérant pour nommer votre établissement, ou essayez tout de suite le mode démo.'}
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center shrink-0">
              <button
                type="button"
                onClick={handleOpenClientDirect}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-red-600 px-6 py-3 text-sm font-semibold text-white hover:bg-red-500 whitespace-nowrap cursor-pointer"
              >
                <Smartphone className="h-4 w-4" />
                <span>{primaryBar ? 'Entrer dans la salle' : 'Vue Client'}</span>
              </button>
              <button
                type="button"
                onClick={handleOpenManagerWorkspace}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-black px-5 py-3 text-sm font-semibold text-white hover:border-red-500/50 whitespace-nowrap cursor-pointer"
              >
                <UserCog className="h-4 w-4 text-red-500" />
                <span>Espace Gérant</span>
              </button>
              <button
                type="button"
                onClick={() => setShareModalOpen(true)}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-semibold text-zinc-100 hover:border-red-500/50 hover:text-white whitespace-nowrap cursor-pointer"
              >
                <Share2 className="h-4 w-4 text-red-400" />
                <span>Partager</span>
              </button>
            </div>
          </div>
        </section>

        {/* Section 5: Share & Spread RL-Miziki */}
        <section
          id="partager"
          className="mt-8 rounded-2xl border border-white/10 bg-[#0A0A0C] p-6 sm:p-7"
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="max-w-lg">
              <p className="text-xs font-semibold text-red-500">Vulgarisation · Partage rapide</p>
              <h2 className="mt-1 font-display text-lg font-bold text-white sm:text-xl">
                Faites connaître RL-Miziki autour de vous
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                Cliquez sur le bouton de partage pour diffuser le lien direct vers WhatsApp, Facebook, Telegram, X, LinkedIn ou vos applis mobiles.
              </p>
            </div>

            <div className="shrink-0">
              <ShareDropdown
                url={publicShareUrl}
                title="RL-Miziki — Jukebox connecté pour bars & lounges"
                text="Découvrez RL-Miziki : chacun choisit sa musique à tour de rôle depuis son téléphone, sans téléchargement !"
                buttonLabel="Partager l’app"
                align="right"
              />
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto mt-10 flex max-w-6xl flex-wrap items-center justify-between gap-4 border-t border-white/10 px-6 py-6 text-xs text-zinc-400">
        <BrandMark size="sm" />

        <p className="text-center text-zinc-400">
          Application conçue par <span className="font-semibold text-white">RL-Services Inc</span>
          <span aria-hidden="true"> · </span>
          <span>© 2026</span>
        </p>

        <div className="flex items-center gap-3">
          {facebookUrl ? (
            <a
              href={facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Page Facebook RL-Miziki"
              title="Facebook"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full transition-transform hover:scale-110"
            >
              <FacebookRoundLogo className="h-8 w-8" />
            </a>
          ) : (
            <span
              title="Lien Facebook à renseigner dans SuperAdmin"
              aria-label="Facebook (lien non renseigné)"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full opacity-40 grayscale"
            >
              <FacebookRoundLogo className="h-8 w-8" />
            </span>
          )}

          {tiktokUrl ? (
            <a
              href={tiktokUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Compte TikTok RL-Miziki"
              title="TikTok"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full transition-transform hover:scale-110"
            >
              <TikTokRoundLogo className="h-8 w-8" />
            </a>
          ) : (
            <span
              title="Lien TikTok à renseigner dans SuperAdmin"
              aria-label="TikTok (lien non renseigné)"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full opacity-40 grayscale"
            >
              <TikTokRoundLogo className="h-8 w-8" />
            </span>
          )}

          {youtubeUrl ? (
            <a
              href={youtubeUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Chaîne YouTube RL-Miziki"
              title="YouTube"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full transition-transform hover:scale-110"
            >
              <YouTubeRoundLogo className="h-8 w-8" />
            </a>
          ) : (
            <span
              title="Lien YouTube à renseigner dans SuperAdmin"
              aria-label="YouTube (lien non renseigné)"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full opacity-40 grayscale"
            >
              <YouTubeRoundLogo className="h-8 w-8" />
            </span>
          )}

          <button
            type="button"
            onClick={() => onNavigate('superadmin', '')}
            aria-label="Accès SuperAdmin RL-Services Inc"
            title="SuperAdmin RL-Services Inc"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/5 text-zinc-400 transition-colors hover:bg-red-600/20 hover:text-red-400 cursor-pointer"
          >
            <Lock className="h-4 w-4" />
          </button>
        </div>
      </footer>

      {shareModalOpen && (
        <ShareAppModal
          url={publicShareUrl}
          title="Partager RL-Miziki"
          description="Envoyez le lien de l’application à vos amis, DJs et gérants d’établissements."
          shareText="Découvrez RL-Miziki : chacun choisit sa musique à tour de rôle depuis son téléphone, sans téléchargement !"
          onClose={() => setShareModalOpen(false)}
        />
      )}
    </div>
  );
};
