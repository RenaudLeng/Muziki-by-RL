import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  FlaskConical,
  KeyRound,
  LogOut,
  MonitorPlay,
  QrCode,
  Shield,
  Sliders,
  Smartphone,
} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import gabonNeighborhoodBarScene from '../assets/images/gabon_neighborhood_bar_scene_1796891011466.jpg';
import {BrandMark} from '../components/BrandMark';
import {ChangePasswordModal} from '../components/ChangePasswordModal';
import {IdentifierLoginForm} from '../components/IdentifierLoginForm';
import {PWAInstallButton} from '../components/PWAInstallButton';
import {QRCodeModal} from '../components/QRCodeModal';
import {TvLaunchModal} from '../components/TvLaunchModal';
import {UnexpectedStateScreen} from '../components/UnexpectedStateScreen';
import {useAuthSession} from '../hooks/useAuthSession';
import {formatAccountLabel} from '../lib/firebase';
import {
  createOrOpenBar,
  DEFAULT_VENUE_NAME,
  DEFAULT_VENUE_SLUG,
  fetchBarBySlug,
  fetchPlatformConfig,
  getPublicClientUrl,
  listOwnerBars,
  sanitizeBarSlug,
} from '../services/mizikiEngine';
import {
  checkIsSuperAdmin,
  fetchStaffAccount,
  isSuperAdminBootstrapped,
} from '../services/superAdminService';
import {AppMode, BarDocument, PlatformConfig, StaffAccountRecord} from '../types/miziki';

interface WorkspaceViewProps {
  onNavigate: (mode: AppMode, barId: string) => void;
  onExit: () => void;
}

export const WorkspaceView: React.FC<WorkspaceViewProps> = ({onNavigate, onExit}) => {
  const {
    user,
    authReady,
    authBusy,
    authError,
    isPasswordUser,
    signInWithCredentials,
    changeOwnPassword,
    signInGoogle,
    signOutUser,
  } = useAuthSession(false);

  const [staffAccount, setStaffAccount] = useState<StaffAccountRecord | null>(null);
  const [isSuperAdminUser, setIsSuperAdminUser] = useState(false);
  const [bootstrapped, setBootstrapped] = useState<boolean | null>(null);
  const [primaryBar, setPrimaryBar] = useState<BarDocument | null>(null);
  const [loadingBar, setLoadingBar] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [venueName, setVenueName] = useState(DEFAULT_VENUE_NAME);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [showQr, setShowQr] = useState(false);
  const [showTvModal, setShowTvModal] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig | null>(null);

  const isManagerSignedIn = Boolean(user && !user.isAnonymous);
  const hasOperatorRole = Boolean(
    isManagerSignedIn &&
      (isSuperAdminUser || Boolean(staffAccount?.active) || Boolean(user?.emailVerified))
  );

  useEffect(() => {
    void fetchPlatformConfig()
      .then(setPlatformConfig)
      .catch(() => {
        /* ignore optional config load error */
      });
    void isSuperAdminBootstrapped().then(setBootstrapped);
  }, []);

  useEffect(() => {
    if (!user || user.isAnonymous) {
      setStaffAccount(null);
      setIsSuperAdminUser(false);
      setPrimaryBar(null);
      setLoadError(null);
      return;
    }
    let active = true;
    setLoadingBar(true);
    setLoadError(null);

    void (async () => {
      const [account, superAdminOk] = await Promise.all([
        fetchStaffAccount(user.uid),
        checkIsSuperAdmin(user),
      ]);
      if (!active) return;
      setStaffAccount(account);
      setIsSuperAdminUser(superAdminOk);

      if (account && !account.active) {
        setPrimaryBar(null);
        return;
      }

      if (!superAdminOk && !account && !user.emailVerified) {
        setPrimaryBar(null);
        return;
      }

      if (account?.assignedBarSlug) {
        const assignedBar = await fetchBarBySlug(account.assignedBarSlug);
        if (!active) return;
        if (assignedBar) {
          setPrimaryBar(assignedBar);
          return;
        }
      }

      const bars = await listOwnerBars(user.uid);
      if (!active) return;
      let chosen: BarDocument | null =
        bars.find((b) => b.slug === DEFAULT_VENUE_SLUG) || bars[0] || null;

      if (!chosen && superAdminOk) {
        chosen = await fetchBarBySlug(DEFAULT_VENUE_SLUG);
        if (!active) return;
      }

      setPrimaryBar(chosen);
    })()
      .catch((err) => {
        if (active) {
          setLoadError(
            err instanceof Error
              ? err.message
              : 'Impossible de charger votre établissement.'
          );
        }
      })
      .finally(() => {
        if (active) setLoadingBar(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  const handleActivateSingleVenue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || user.isAnonymous) return;
    const cleanName = venueName.trim() || DEFAULT_VENUE_NAME;
    setCreating(true);
    setCreateError(null);
    const targetSlug = staffAccount?.assignedBarSlug || DEFAULT_VENUE_SLUG;
    try {
      let created: BarDocument;
      try {
        created = await createOrOpenBar({
          slug: targetSlug,
          name: cleanName,
          ownerUid: user.uid,
          ownerEmail: user.email || staffAccount?.authEmail || '',
        });
      } catch (firstErr) {
        if (firstErr instanceof Error && firstErr.message.includes('appartient déjà')) {
          const fallbackSlug =
            sanitizeBarSlug(cleanName) || `etablissement-${user.uid.slice(0, 6).toLowerCase()}`;
          created = await createOrOpenBar({
            slug: fallbackSlug,
            name: cleanName,
            ownerUid: user.uid,
            ownerEmail: user.email || '',
          });
        } else {
          throw firstErr;
        }
      }
      setPrimaryBar(created);
      onNavigate('regie', created.slug);
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : 'Impossible d’activer votre établissement.'
      );
    } finally {
      setCreating(false);
    }
  };

  const handleCopyClientLink = async (slug: string) => {
    const url = getPublicClientUrl(slug);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      /* clipboard blocked fallback */
    }
  };

  if (isManagerSignedIn && staffAccount && !staffAccount.active) {
    return (
      <UnexpectedStateScreen
        variant="account_disabled"
        eyebrow="Accès suspendu"
        title="Compte gérant désactivé"
        description={`L’accès pour ${staffAccount.username} a été suspendu par le SuperAdmin. Contactez l’administrateur pour le réactiver.`}
        primaryAction={{
          label: 'Se déconnecter',
          onClick: () => void signOutUser(),
          icon: 'logout',
        }}
        secondaryAction={{
          label: 'Retour à l’accueil',
          onClick: onExit,
          icon: 'home',
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-black text-zinc-100">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-black/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-2 sm:px-6">
          <button
            type="button"
            onClick={onExit}
            className="flex items-center gap-3 text-left cursor-pointer shrink-0"
            aria-label="Retour à l’accueil RL-Miziki"
          >
            <BrandMark size="md" />
          </button>

          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={onExit}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-red-500/40 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Accueil</span>
            </button>
            {isManagerSignedIn && isSuperAdminUser && (
              <button
                type="button"
                onClick={() => onNavigate('superadmin', '')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-red-500/35 bg-red-600/15 px-3 py-2 text-xs font-semibold text-red-200 hover:bg-red-600/25 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Shield className="h-3.5 w-3.5 text-red-400" />
                <span className="hidden sm:inline">SuperAdmin</span>
              </button>
            )}
            {isManagerSignedIn && isPasswordUser && (
              <button
                type="button"
                onClick={() => setShowChangePassword(true)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 px-3 py-2 text-xs text-zinc-200 hover:border-red-500/40 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                <KeyRound className="h-3.5 w-3.5 text-red-400" />
                <span className="hidden sm:inline">Mot de passe</span>
              </button>
            )}
            {isManagerSignedIn && (
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 px-3 py-2 text-xs text-zinc-300 hover:border-red-500/40 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Déconnexion</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
        {platformConfig?.maintenanceMode && (
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-red-500/40 bg-red-950/25 p-4 text-sm text-red-100">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
            <div>
              <p className="font-semibold text-white">Information service · RL-Services Inc</p>
              <p className="mt-0.5 text-xs text-red-200">
                {platformConfig.maintenanceMessage ||
                  'Une maintenance est en cours sur la plateforme.'}
              </p>
            </div>
          </div>
        )}

        <div className="border-b border-white/10 pb-5">
          <p className="text-xs font-semibold text-red-500">Espace Gérant</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            {primaryBar ? primaryBar.name : 'Mon établissement'}
          </h1>
          {isManagerSignedIn && (
            <p className="mt-1 text-xs text-zinc-400">
              Connecté :{' '}
              <span className="font-medium text-zinc-200">
                {formatAccountLabel(user?.email, staffAccount?.displayName || staffAccount?.username)}
              </span>
              {isSuperAdminUser ? (
                <span className="text-red-400"> · SuperAdmin RL-Services Inc</span>
              ) : staffAccount ? (
                <span>
                  {' '}
                  · {staffAccount.role === 'dj' ? 'Rôle DJ' : 'Rôle Gérant'} (
                  {staffAccount.assignedBarSlug})
                </span>
              ) : user?.emailVerified ? (
                <span> · Gestionnaire Google</span>
              ) : (
                <span className="text-amber-300"> · Accès non attribué</span>
              )}
            </p>
          )}
        </div>

        {(authError || loadError) && (
          <div className="mt-6 rounded-xl border border-red-500/35 bg-red-950/30 p-4 text-xs text-red-200">
            {authError || loadError}
          </div>
        )}

        {!authReady ? (
          <p className="mt-8 text-sm text-zinc-400">Vérification de votre session...</p>
        ) : !isManagerSignedIn ? (
          <section className="mt-8 grid grid-cols-1 overflow-hidden rounded-3xl border border-white/10 bg-[#0A0A0C] shadow-2xl lg:grid-cols-12">
            {/* Left Side: Authentic Gabonese Neighborhood Bar Scene */}
            <div className="relative min-h-[240px] overflow-hidden bg-[#07070A] sm:min-h-[300px] lg:col-span-6 lg:min-h-[540px]">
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
                onError={(e) => {
                  const img = e.currentTarget;
                  if (!img.dataset.fallbackStep) {
                    img.dataset.fallbackStep = '1';
                    img.src = '/src/assets/images/gabon_neighborhood_bar_scene_1796891011466.jpg';
                  } else if (img.dataset.fallbackStep === '1') {
                    img.dataset.fallbackStep = '2';
                    img.src = '/assets/aistudio/t_l_chargement__13__d579b4d5.jfif';
                  } else {
                    img.style.display = 'none';
                  }
                }}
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
                  Même dans un maquis ou une buvette simple où il fait bon vivre, la régie musicale, l’enceinte et les envies des clients s’animent ensemble.
                </p>
              </div>
            </div>

            {/* Right Side: Manager & DJ Identification Form */}
            <div className="flex flex-col justify-center p-6 sm:p-8 lg:col-span-6 lg:p-10">
              <h2 className="font-display text-xl font-bold text-white sm:text-2xl text-balance">
                Connexion Gérant & DJ
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                Entrez l’identifiant et le mot de passe fournis par le SuperAdmin pour ouvrir la régie et l’écran TV.
              </p>

              <div className="mt-5">
                <IdentifierLoginForm
                  submitLabel="Accéder à mon espace"
                  identifierPlaceholder="Ex : gerant-salon ou dj-salon"
                  busy={authBusy}
                  error={authError}
                  onSubmit={async (identifier, password) => {
                    await signInWithCredentials(identifier, password);
                  }}
                  onOptionalGoogle={signInGoogle}
                  googleLabel="Ou continuer avec Google"
                />
              </div>

              <div className="mt-4 border-t border-white/10 pt-4">
                <button
                  type="button"
                  onClick={() => onNavigate('sandbox', '')}
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-xs font-semibold text-zinc-200 transition-colors hover:border-red-500/40 hover:text-white cursor-pointer"
                >
                  <FlaskConical className="h-4 w-4 text-red-400" />
                  <span>Tester librement sans compte</span>
                </button>
              </div>
            </div>
          </section>
        ) : loadingBar ? (
          <p className="mt-8 text-sm text-zinc-400">Chargement de votre salle...</p>
        ) : !hasOperatorRole ? (
          <div className="mt-8 max-w-xl rounded-2xl border border-amber-500/35 bg-[#0A0A0C] p-6 sm:p-8">
            <h2 className="font-display text-xl font-bold text-white">
              Compte non rattaché à une salle
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-300">
              L’identifiant{' '}
              <span className="font-mono text-white">
                {formatAccountLabel(user?.email)}
              </span>{' '}
              n’est pas encore enregistré comme compte Gérant/DJ ni SuperAdmin.
            </p>
            <ul className="mt-3 space-y-1.5 text-xs text-zinc-400">
              <li>
                · Pour un <strong className="text-zinc-200">Gérant ou DJ</strong> : créez son identifiant depuis la Console SuperAdmin → onglet <strong className="text-zinc-200">Comptes Gérants & DJ</strong>.
              </li>
              <li>
                · Ou connectez-vous directement avec votre compte <strong className="text-zinc-200">Google</strong> pour gérer un établissement.
              </li>
            </ul>

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void signInGoogle()}
                className="min-h-[44px] rounded-xl bg-red-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
              >
                Continuer avec Google
              </button>
              {bootstrapped === false && (
                <button
                  type="button"
                  onClick={() => onNavigate('superadmin', '')}
                  className="min-h-[44px] rounded-xl border border-red-500/40 bg-red-600/15 px-4 py-2.5 text-xs font-semibold text-red-200 hover:bg-red-600/25 cursor-pointer"
                >
                  Activer la Console SuperAdmin
                </button>
              )}
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="min-h-[44px] rounded-xl border border-white/15 px-4 py-2.5 text-xs font-medium text-zinc-300 hover:bg-white/5 cursor-pointer"
              >
                Changer d’identifiant
              </button>
            </div>
          </div>
        ) : !primaryBar ? (
          <form
            onSubmit={(e) => void handleActivateSingleVenue(e)}
            className="mt-8 max-w-xl rounded-2xl border border-white/10 bg-[#0A0A0C] p-6 sm:p-8"
          >
            <h2 className="font-display text-xl font-bold text-white">
              Nommez votre établissement
            </h2>
            <p className="mt-2 text-sm text-zinc-300">
              C’est le nom que verront vos clients sur leur téléphone et sur votre écran TV.
            </p>
            <div className="mt-5 space-y-4">
              <div>
                <label htmlFor="single-venue-name" className="block text-xs font-medium text-zinc-400">
                  Nom du lieu
                </label>
                <input
                  id="single-venue-name"
                  type="text"
                  required
                  value={venueName}
                  onChange={(e) => setVenueName(e.target.value)}
                  placeholder="Ex : Le Mbolo Lounge"
                  className="mt-1.5 min-h-[48px] w-full rounded-xl border border-white/15 bg-black px-4 py-3 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
                />
              </div>
              {createError && <p className="text-xs text-red-400">{createError}</p>}
              <button
                type="submit"
                disabled={creating}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-6 py-3 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50 sm:w-auto cursor-pointer"
              >
                <Sliders className="h-4 w-4" />
                <span>{creating ? 'Ouverture...' : 'Démarrer et ouvrir la Régie'}</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-8 space-y-6">
            {/* Primary Launch Card */}
            <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-6 sm:p-8">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="truncate font-display text-2xl font-bold text-white">
                      {primaryBar.name}
                    </h2>
                    {primaryBar.suspended && (
                      <span className="text-xs font-semibold text-red-400">· Suspendu</span>
                    )}
                  </div>
                  <p className="mt-1.5 text-sm text-zinc-400">
                    <span className="font-mono tabular-nums text-zinc-200">
                      {primaryBar.publicState.connectedClientsCount} connectés
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span>{primaryBar.configuration.queueOpen ? 'File ouverte' : 'File fermée'}</span>
                    <span aria-hidden="true"> · </span>
                    <span>
                      {primaryBar.configuration.youtubeEnabled ? 'YouTube actif' : 'Musiques locales'}
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('regie', primaryBar.slug)}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-6 py-3 text-sm font-semibold text-white hover:bg-red-500 lg:w-auto whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sliders className="h-4 w-4" />
                  <span>Ouvrir la Régie DJ</span>
                </button>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3 border-t border-white/10 pt-6 sm:grid-cols-4">
                <button
                  type="button"
                  onClick={() => setShowTvModal(true)}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-black px-4 py-2.5 text-xs font-medium text-zinc-100 hover:border-red-500/50 cursor-pointer"
                >
                  <MonitorPlay className="h-4 w-4 text-red-400" />
                  <span>Écran TV</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('client', primaryBar.slug)}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-black px-4 py-2.5 text-xs font-medium text-zinc-100 hover:border-red-500/50 cursor-pointer"
                >
                  <Smartphone className="h-4 w-4 text-red-400" />
                  <span>Vue Client</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowQr(true)}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-black px-4 py-2.5 text-xs font-medium text-zinc-100 hover:border-red-500/50 cursor-pointer"
                >
                  <QrCode className="h-4 w-4 text-red-400" />
                  <span>QR Code</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyClientLink(primaryBar.slug)}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-black px-4 py-2.5 text-xs font-medium text-zinc-100 hover:border-red-500/50 cursor-pointer"
                >
                  {copiedLink ? (
                    <Check className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <Copy className="h-4 w-4 text-zinc-400" />
                  )}
                  <span>{copiedLink ? 'Lien copié' : 'Copier le lien'}</span>
                </button>
              </div>
            </section>

            {/* Simple 3-Step Guide */}
            <div className="grid gap-4 rounded-2xl border border-white/10 bg-[#0A0A0C] p-6 md:grid-cols-3">
              <div>
                <p className="text-xs font-semibold text-red-400">1. Sur l’ordinateur du son</p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                  Ouvrez la <strong className="text-zinc-200">Régie DJ</strong> pour valider les titres, régler le volume et gérer les paramètres techniques.
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-red-400">2. Pour les clients</p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                  Ils ouvrent directement la salle depuis l’accueil du site ou scannent le <strong className="text-zinc-200">QR Code</strong>.
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-red-400">3. Sur la télé du bar</p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                  Affichez l’<strong className="text-zinc-200">Écran TV</strong> pour voir les clips, les dédicaces et les 3 prochains morceaux.
                </p>
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="mx-auto mt-10 flex max-w-5xl flex-wrap items-center justify-between gap-4 border-t border-white/10 px-6 py-6 text-xs text-zinc-500">
        <BrandMark size="sm" />
        <p>Application conçue par RL-Services Inc · © 2026</p>
      </footer>

      {showQr && primaryBar && (
        <QRCodeModal
          barId={primaryBar.slug}
          barName={primaryBar.name}
          onClose={() => setShowQr(false)}
        />
      )}

      {showTvModal && primaryBar && (
        <TvLaunchModal
          barId={primaryBar.slug}
          barName={primaryBar.name}
          from="workspace"
          onOpenCurrentScreen={() => onNavigate('tv', primaryBar.slug)}
          onClose={() => setShowTvModal(false)}
        />
      )}

      {showChangePassword && user && (
        <ChangePasswordModal
          accountLabel={formatAccountLabel(user.email, staffAccount?.displayName || staffAccount?.username)}
          onChangePassword={changeOwnPassword}
          onClose={() => setShowChangePassword(false)}
        />
      )}
    </div>
  );
};
