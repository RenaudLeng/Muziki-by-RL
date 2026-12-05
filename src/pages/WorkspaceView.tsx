import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  FlaskConical,
  LogOut,
  MonitorPlay,
  Plus,
  QrCode,
  Sliders,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import {BrandMark} from '../components/BrandMark';
import {PWAInstallButton} from '../components/PWAInstallButton';
import {QRCodeModal} from '../components/QRCodeModal';
import {useAuthSession} from '../hooks/useAuthSession';
import {
  createOrOpenBar,
  fetchPlatformConfig,
  listOwnerBars,
  sanitizeBarSlug,
} from '../services/mizikiEngine';
import {AppMode, BarDocument, PlatformConfig} from '../types/miziki';

interface WorkspaceViewProps {
  onNavigate: (mode: AppMode, barId: string) => void;
  onExit: () => void;
}

export const WorkspaceView: React.FC<WorkspaceViewProps> = ({onNavigate, onExit}) => {
  const {user, authReady, authError, signInGoogle, signOutUser} = useAuthSession(false);

  const [ownerBars, setOwnerBars] = useState<BarDocument[]>([]);
  const [loadingBars, setLoadingBars] = useState(false);
  const [barsLoadError, setBarsLoadError] = useState<string | null>(null);

  const [newName, setNewName] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [justCreatedBar, setJustCreatedBar] = useState<BarDocument | null>(null);
  const [qrTarget, setQrTarget] = useState<{slug: string; name: string} | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig | null>(null);

  const isManagerSignedIn = Boolean(user && !user.isAnonymous);

  useEffect(() => {
    void fetchPlatformConfig()
      .then(setPlatformConfig)
      .catch(() => {
        /* ignore optional config load error */
      });
  }, []);

  useEffect(() => {
    if (!user || user.isAnonymous) {
      setOwnerBars([]);
      setBarsLoadError(null);
      return;
    }
    setLoadingBars(true);
    setBarsLoadError(null);
    void listOwnerBars(user.uid)
      .then((bars) => {
        setOwnerBars(bars);
      })
      .catch((err) => {
        setBarsLoadError(
          err instanceof Error
            ? err.message
            : 'Impossible de charger vos établissements.'
        );
      })
      .finally(() => setLoadingBars(false));
  }, [user]);

  const handleCreateVenue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || user.isAnonymous) return;
    const slug = sanitizeBarSlug(newSlug || newName);
    if (slug.length < 2) {
      setCreateError('Choisissez un nom d’au moins 2 caractères alphanumériques.');
      return;
    }
    setCreating(true);
    setCreateError(null);
    try {
      const created = await createOrOpenBar({
        slug,
        name: newName.trim() || slug,
        ownerUid: user.uid,
        ownerEmail: user.email || '',
      });
      setOwnerBars((prev) => {
        const exists = prev.some((b) => b.slug === created.slug);
        return exists ? prev : [created, ...prev];
      });
      setJustCreatedBar(created);
      setNewName('');
      setNewSlug('');
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : 'Impossible de créer cet établissement.'
      );
    } finally {
      setCreating(false);
    }
  };

  const handleCreateDemoVenue = async () => {
    if (!user || user.isAnonymous) return;
    const suffix = Math.random().toString(36).slice(2, 6);
    const demoSlug = `salon-demo-${suffix}`;
    setCreating(true);
    setCreateError(null);
    try {
      const created = await createOrOpenBar({
        slug: demoSlug,
        name: 'Mon Salon Démo',
        ownerUid: user.uid,
        ownerEmail: user.email || '',
      });
      setOwnerBars((prev) => [created, ...prev]);
      setJustCreatedBar(created);
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : 'Impossible de créer l’espace de test.'
      );
    } finally {
      setCreating(false);
    }
  };

  const handleCopyClientLink = async (slug: string) => {
    const url = `${window.location.origin}/?mode=client&bar=${encodeURIComponent(slug)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedSlug(slug);
      setTimeout(() => setCopiedSlug(null), 2000);
    } catch {
      /* clipboard blocked fallback */
    }
  };

  return (
    <div className="min-h-screen bg-black text-zinc-100">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-black/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:gap-8 sm:px-6">
          <button
            type="button"
            onClick={onExit}
            className="flex items-center gap-3 text-left cursor-pointer shrink-0"
            aria-label="Retour à l’accueil RL-Miziki"
          >
            <BrandMark size="md" />
          </button>

          <div className="flex items-center gap-3 shrink-0">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-red-500/40 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Site public</span>
            </button>
            {isManagerSignedIn && (
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs text-zinc-300 hover:border-red-500/40 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Déconnexion</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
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

        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <p className="text-xs font-semibold text-red-500">Espace Gérant & DJ</p>
            <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-white">
              Mes établissements
            </h1>
            {isManagerSignedIn && user?.email && (
              <p className="mt-1 text-xs text-zinc-400">Connecté en tant que {user.email}</p>
            )}
          </div>

          {isManagerSignedIn && (
            <button
              type="button"
              disabled={creating}
              onClick={() => void handleCreateDemoVenue()}
              className="inline-flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-600/15 px-4 py-2.5 text-xs font-semibold text-red-300 hover:bg-red-600/25 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="h-4 w-4 text-red-400" />
              <span>Créer un salon d’essai en 1 clic</span>
            </button>
          )}
        </div>

        {(authError || barsLoadError) && (
          <div className="mt-6 rounded-xl border border-red-500/35 bg-red-950/30 p-4 text-xs text-red-200">
            {authError || barsLoadError}
          </div>
        )}

        {!authReady ? (
          <p className="mt-8 text-sm text-zinc-400">Vérification de votre session...</p>
        ) : !isManagerSignedIn ? (
          <section className="mt-8 max-w-xl rounded-2xl border border-white/10 bg-[#0A0A0C] p-8">
            <h2 className="font-display text-2xl font-bold text-white">
              Connectez-vous pour gérer vos salles
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-300">
              Créez votre établissement en quelques secondes, générez votre QR Code de table et ouvrez votre Régie DJ ainsi que votre Écran TV synchronisé.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void signInGoogle()}
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white hover:bg-red-500 cursor-pointer"
              >
                <span>Continuer avec Google</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('sandbox', '')}
                className="inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm font-semibold text-amber-200 hover:bg-amber-500/20 cursor-pointer"
              >
                <FlaskConical className="h-4 w-4 text-amber-400" />
                <span>Tester sans connexion (Pré-prod)</span>
              </button>
            </div>
          </section>
        ) : (
          <div className="mt-8 space-y-8">
            {/* Create Venue Form */}
            <form
              onSubmit={(e) => void handleCreateVenue(e)}
              className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-6"
            >
              <h2 className="font-display text-base font-bold text-white">
                Créer un nouvel établissement
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-12">
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => {
                    setNewName(e.target.value);
                    setNewSlug(sanitizeBarSlug(e.target.value));
                  }}
                  placeholder="Nom du lieu (ex : Le Mbolo Lounge)"
                  className="min-h-[44px] rounded-xl border border-white/15 bg-black px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none sm:col-span-5"
                />
                <input
                  type="text"
                  required
                  value={newSlug}
                  onChange={(e) => setNewSlug(sanitizeBarSlug(e.target.value))}
                  placeholder="identifiant-unique"
                  className="min-h-[44px] rounded-xl border border-white/15 bg-black px-3.5 py-2.5 font-mono text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none sm:col-span-4"
                />
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-50 cursor-pointer sm:col-span-3"
                >
                  <Plus className="h-4 w-4" />
                  <span>{creating ? 'Création...' : 'Créer'}</span>
                </button>
              </div>
              {createError && <p className="mt-2.5 text-xs text-red-400">{createError}</p>}
            </form>

            {/* Quick Launch Banner After Creating a Venue */}
            {justCreatedBar && (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-500/35 bg-emerald-950/25 p-5">
                <div className="flex items-start gap-3 text-xs text-emerald-200">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <div>
                    <p className="text-sm font-semibold text-white">{justCreatedBar.name} est prêt</p>
                    <p className="mt-0.5 text-emerald-200/90">
                      Ouvrez la Régie DJ sur ce poste pour diffuser la musique, ou scannez le QR Code depuis votre téléphone pour tester l’interface client.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQrTarget({slug: justCreatedBar.slug, name: justCreatedBar.name})}
                    className="rounded-lg border border-white/15 bg-black px-3 py-2 text-xs font-medium text-white hover:border-red-500/50 cursor-pointer"
                  >
                    QR Code
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('client', justCreatedBar.slug)}
                    className="rounded-lg border border-white/15 bg-black px-3 py-2 text-xs font-medium text-white hover:border-red-500/50 cursor-pointer"
                  >
                    Tester vue Client
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('regie', justCreatedBar.slug)}
                    className="rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
                  >
                    Ouvrir la Régie DJ
                  </button>
                </div>
              </div>
            )}

            {/* Venues List */}
            {loadingBars ? (
              <p className="text-sm text-zinc-400">Chargement de vos établissements...</p>
            ) : ownerBars.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/15 bg-[#0A0A0C] p-10 text-center">
                <p className="font-display text-lg font-bold text-white">
                  Aucun établissement actif pour le moment
                </p>
                <p className="mx-auto mt-2 max-w-md text-sm text-zinc-400">
                  Saisissez le nom de votre bar ci-dessus ou cliquez sur « Créer un salon d’essai en 1 clic » pour tester immédiatement la Régie DJ, la vue Client et l’Écran TV.
                </p>
                <button
                  type="button"
                  disabled={creating}
                  onClick={() => void handleCreateDemoVenue()}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50 cursor-pointer"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Créer un salon d’essai en 1 clic</span>
                </button>
              </div>
            ) : (
              <div className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-[#0A0A0C]">
                {ownerBars.map((b) => (
                  <div
                    key={b.slug}
                    className="flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="truncate font-display text-lg font-bold text-white">
                          {b.name}
                        </h3>
                        {b.suspended && (
                          <span className="rounded-md border border-red-500/40 bg-red-600/20 px-2 py-0.5 text-[11px] font-semibold text-red-300">
                            Suspendu
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-zinc-400">
                        <span className="font-mono text-red-400">{b.slug}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono tabular-nums">
                          {b.publicState.connectedClientsCount} connectés
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>{b.configuration.queueOpen ? 'File ouverte' : 'File fermée'}</span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleCopyClientLink(b.slug)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-black px-3 py-2 text-xs font-medium text-zinc-200 hover:border-red-500/50 cursor-pointer"
                      >
                        {copiedSlug === b.slug ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="h-3.5 w-3.5 text-zinc-400" />
                        )}
                        <span>{copiedSlug === b.slug ? 'Lien copié' : 'Lien Client'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setQrTarget({slug: b.slug, name: b.name})}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-black px-3 py-2 text-xs font-medium text-zinc-200 hover:border-red-500/50 cursor-pointer"
                      >
                        <QrCode className="h-3.5 w-3.5 text-red-500" />
                        <span>QR Code</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('client', b.slug)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-black px-3 py-2 text-xs font-medium text-zinc-200 hover:border-red-500/50 cursor-pointer"
                      >
                        <Smartphone className="h-3.5 w-3.5" />
                        <span>Tester Client</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('tv', b.slug)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-black px-3 py-2 text-xs font-medium text-zinc-200 hover:border-red-500/50 cursor-pointer"
                      >
                        <MonitorPlay className="h-3.5 w-3.5" />
                        <span>Écran TV</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('regie', b.slug)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
                      >
                        <Sliders className="h-3.5 w-3.5" />
                        <span>Régie DJ</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Quick Testing Guide */}
            <div className="grid gap-4 rounded-2xl border border-white/10 bg-[#0A0A0C] p-6 md:grid-cols-3">
              <div>
                <p className="text-xs font-semibold text-red-400">01. Enceinte & Régie</p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                  Ouvrez la <strong className="text-zinc-200">Régie DJ</strong> sur l’ordinateur relié à votre enceinte Bluetooth.
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-red-400">02. Test mobile</p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                  Scannez le <strong className="text-zinc-200">QR Code</strong> depuis votre téléphone ou cliquez <strong className="text-zinc-200">Tester Client</strong> pour envoyer une demande.
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-red-400">03. Affichage salle</p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                  Lancez l’<strong className="text-zinc-200">Écran TV</strong> sur un deuxième écran pour suivre la file et le QR Code en direct.
                </p>
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="mx-auto mt-12 flex max-w-6xl flex-wrap items-center justify-between gap-4 border-t border-white/10 px-6 py-6 text-xs text-zinc-500">
        <BrandMark size="sm" />
        <p>Application conçue et développée par RL-Services Inc · © 2026</p>
      </footer>

      {qrTarget && (
        <QRCodeModal
          barId={qrTarget.slug}
          barName={qrTarget.name}
          onClose={() => setQrTarget(null)}
        />
      )}
    </div>
  );
};
