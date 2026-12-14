import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  HardDrive,
  ImagePlus,
  KeyRound,
  Megaphone,
  MonitorPlay,
  QrCode,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldBan,
  Sliders,
  Trash2,
  Upload,
  Volume2,
  Wifi,
  Youtube,
} from 'lucide-react';
import React, {useEffect, useRef, useState} from 'react';
import {
  getLocalWindowTvUrl,
  getPublicAppOrigin,
  getPublicClientUrl,
  getPublicTvUrl,
  isPrivateDevOrigin,
} from '../../services/mizikiEngine';
import {
  hasBrowserYouTubeKey,
  testYouTubeIntegration,
  YouTubeDiagnosticResult,
} from '../../services/youtubeSearch';
import {compressBarLogoFile, sanitizeBarLogoUrl} from '../../services/venueExtensionsService';
import {BarConfiguration} from '../../types/miziki';
import {TvQuickPairCard} from '../TvQuickPairCard';
import {RegieDiagnosticPanel} from './RegieDiagnosticPanel';

interface RegieSettingsSectionProps {
  barId: string;
  barNameDraft: string;
  barLogoUrl?: string;
  configDraft: BarConfiguration;
  savedNotice: boolean;
  saveError?: string | null;
  storedAudioCount: number;
  localLibraryCount: number;
  firebaseOnline: boolean;
  syncConnected: boolean;
  isPasswordUser?: boolean;
  isPasswordUnverified?: boolean;
  userEmail?: string | null;
  diagnosticAutoRunToken?: number;
  onSignInGoogle?: () => Promise<void>;
  onBarNameChange: (name: string) => void;
  onSaveBarLogo?: (logoUrl: string) => Promise<{syncedRemote: boolean}>;
  onConfigChange: (config: BarConfiguration) => void;
  onSaveSettings: (e: React.FormEvent) => Promise<void>;
  onResetDefaults: () => void;
  onOpenQR: () => void;
  onOpenTV: () => void;
  onOpenChangePassword?: () => void;
}

interface HealthSummary {
  youtubeConfigured?: boolean;
  quotaUsedToday?: number;
  quotaLimit?: number;
}

interface SwitchRowProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  dangerWhenActive?: boolean;
}

const SwitchRow: React.FC<SwitchRowProps> = ({
  label,
  description,
  checked,
  onChange,
  dangerWhenActive = false,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="flex min-h-[56px] w-full cursor-pointer items-center justify-between gap-4 rounded-xl border border-white/10 bg-black/70 px-4 py-3 text-left transition-colors hover:border-white/20"
  >
    <div className="min-w-0">
      <p className="text-sm font-medium text-white">{label}</p>
      <p className="mt-0.5 text-xs text-zinc-400">{description}</p>
    </div>
    <span
      aria-hidden="true"
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors ${
        checked
          ? dangerWhenActive
            ? 'border-red-500 bg-red-600'
            : 'border-emerald-500/60 bg-emerald-600'
          : 'border-white/15 bg-zinc-800'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full bg-white transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </span>
  </button>
);

export const RegieSettingsSection: React.FC<RegieSettingsSectionProps> = ({
  barId,
  barNameDraft,
  barLogoUrl = '',
  configDraft,
  savedNotice,
  saveError = null,
  storedAudioCount,
  localLibraryCount,
  firebaseOnline,
  syncConnected,
  isPasswordUser = false,
  isPasswordUnverified = false,
  userEmail = null,
  diagnosticAutoRunToken = 0,
  onSignInGoogle,
  onBarNameChange,
  onSaveBarLogo,
  onConfigChange,
  onSaveSettings,
  onResetDefaults,
  onOpenQR,
  onOpenTV,
  onOpenChangePassword,
}) => {
  const [copiedTarget, setCopiedTarget] = useState<'client' | 'tv' | null>(null);
  const [health, setHealth] = useState<HealthSummary | null>(null);
  const [ytTestBusy, setYtTestBusy] = useState(false);
  const [ytTestResult, setYtTestResult] = useState<YouTubeDiagnosticResult | null>(null);
  const [logoUrlDraft, setLogoUrlDraft] = useState(barLogoUrl);
  const [logoBusy, setLogoBusy] = useState(false);
  const [logoFeedback, setLogoFeedback] = useState<{
    kind: 'ok' | 'warn' | 'err';
    text: string;
  } | null>(null);
  const [logoPreviewFailed, setLogoPreviewFailed] = useState(false);
  const logoFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setLogoUrlDraft(barLogoUrl);
    setLogoPreviewFailed(false);
  }, [barLogoUrl]);

  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: HealthSummary | null) => {
        if (active && data) {
          setHealth(data);
        }
      })
      .catch(() => {
        // Silent fallback when running without backend route
      });
    return () => {
      active = false;
    };
  }, []);

  const clientUrl = getPublicClientUrl(barId);
  const tvUrl = getPublicTvUrl(barId);
  const localHdmiTvUrl = getLocalWindowTvUrl(barId, 'regie');
  const isPrivatePreview = isPrivateDevOrigin();
  const browserYtKeyPresent = hasBrowserYouTubeKey();
  const anyYtConfigured = Boolean(health?.youtubeConfigured || browserYtKeyPresent);

  const handleCopy = async (target: 'client' | 'tv', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget(target);
      window.setTimeout(() => setCopiedTarget(null), 1800);
    } catch {
      // Clipboard blocked fallback ignored
    }
  };

  const handleRunYouTubeTest = async () => {
    setYtTestBusy(true);
    setYtTestResult(null);
    try {
      const result = await testYouTubeIntegration();
      setYtTestResult(result);
      if (result.ok && result.source === 'server') {
        setHealth((prev) => ({...(prev || {}), youtubeConfigured: true}));
      }
    } finally {
      setYtTestBusy(false);
    }
  };

  const applyBarLogo = async (nextUrl: string) => {
    if (!onSaveBarLogo) return;
    setLogoBusy(true);
    setLogoFeedback(null);
    try {
      const clean = sanitizeBarLogoUrl(nextUrl);
      if (nextUrl.trim() && !clean) {
        setLogoFeedback({
          kind: 'err',
          text: 'Format ou lien invalide. Utilisez un fichier PNG/JPG/WebP ou une URL https://.',
        });
        return;
      }
      const res = await onSaveBarLogo(clean);
      setLogoPreviewFailed(false);
      if (!clean) {
        setLogoFeedback({
          kind: 'ok',
          text: 'Logo retiré de l’écran TV.',
        });
      } else if (res.syncedRemote) {
        setLogoFeedback({
          kind: 'ok',
          text: 'Logo enregistré et affiché en coin sur l’Écran TV.',
        });
      } else {
        setLogoFeedback({
          kind: 'warn',
          text: 'Logo enregistré localement/serveur. Déployez les règles Firestore pour la synchro multi-appareils.',
        });
      }
    } catch (err) {
      setLogoFeedback({
        kind: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'Impossible d’enregistrer le logo pour le moment.',
      });
    } finally {
      setLogoBusy(false);
    }
  };

  const handleLogoFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLogoBusy(true);
    setLogoFeedback(null);
    try {
      const dataUrl = await compressBarLogoFile(file);
      setLogoUrlDraft(dataUrl);
      await applyBarLogo(dataUrl);
    } catch (err) {
      setLogoFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Impossible de lire ce fichier image.',
      });
      setLogoBusy(false);
    }
  };

  return (
    <form onSubmit={(e) => void onSaveSettings(e)} className="space-y-6">
      {/* Top Priority Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#0A0A0C] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <h3 className="font-display text-xl font-bold text-white">
            Réglages prioritaires & Technique
          </h3>
          <p className="mt-1 text-xs text-zinc-400">
            1. Connectez votre Écran TV (code 6 chiffres ou HDMI) · 2. Vérifiez YouTube et le son · 3. Ajustez la file.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onResetDefaults}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-white/10 hover:text-white cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Par défaut</span>
          </button>
          <button
            type="submit"
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-2 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Enregistrer</span>
          </button>
        </div>
      </div>

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/30 px-4 py-3 text-xs font-semibold text-emerald-200">
          <Check className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>Réglages enregistrés et appliqués en direct sur votre salle et l’Écran TV.</span>
        </div>
      )}

      {saveError && (
        <div className="flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-950/30 px-4 py-3 text-xs font-semibold text-red-200">
          <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
          <span>{saveError}</span>
        </div>
      )}

      {/* PRIORITÉ 1 : ÉCRAN TV (CODE NETFLIX/YOUTUBE + HDMI + LIEN DIRECT) & ACCÈS CLIENTS */}
      <section className="rounded-2xl border border-amber-400/35 bg-[#0A0A0C] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3.5">
          <div className="flex items-center gap-2">
            <span className="rounded-lg bg-amber-400/20 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
              Priorité 1
            </span>
            <h4 className="font-display text-base font-bold text-white">
              Écran TV, QR Code & Identité de la salle
            </h4>
          </div>
          <button
            type="button"
            onClick={onOpenTV}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white hover:border-amber-400/50 cursor-pointer"
          >
            <MonitorPlay className="h-3.5 w-3.5 text-amber-300" />
            <span>Toutes les options TV / HDMI</span>
          </button>
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-12">
          {/* Colonne TV (7 cols) : Code 6 chiffres en direct + adresse directe + HDMI */}
          <div className="space-y-4 lg:col-span-7">
            <TvQuickPairCard
              barId={barId}
              barName={barNameDraft || barId}
            />

            <div className="rounded-xl border border-white/10 bg-black/75 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-zinc-300">
                <span className="inline-flex items-center gap-1.5 text-amber-300">
                  <MonitorPlay className="h-3.5 w-3.5" />
                  <span>Ou par adresse directe / câble HDMI</span>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopy('tv', tvUrl)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:text-white cursor-pointer"
                  >
                    {copiedTarget === 'tv' ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" />
                        <span className="text-emerald-300">Copié</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Copier lien TV</span>
                      </>
                    )}
                  </button>
                  <a
                    href={localHdmiTvUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-500"
                  >
                    <ExternalLink className="h-3 w-3" />
                    <span>2e fenêtre (HDMI)</span>
                  </a>
                </div>
              </div>
              <p className="mt-2 select-all break-all rounded-lg border border-white/10 bg-black px-2.5 py-1.5 font-mono text-[11px] text-amber-200">
                {tvUrl}
              </p>
            </div>
          </div>

          {/* Colonne Salle & Clients (5 cols) */}
          <div className="space-y-4 lg:col-span-5">
            <div>
              <label className="block text-xs font-medium text-zinc-300">
                Nom de la salle (affiché aux clients et sur la TV)
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={barNameDraft}
                onChange={(e) => onBarNameChange(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
              />
            </div>

            {/* Logo du bar affiché en coin sur la TV */}
            {onSaveBarLogo && (
              <div className="rounded-xl border border-white/10 bg-black/75 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-zinc-200">
                    Logo du bar (affiché en coin sur la TV)
                  </span>
                  {barLogoUrl && (
                    <button
                      type="button"
                      disabled={logoBusy}
                      onClick={() => {
                        setLogoUrlDraft('');
                        void applyBarLogo('');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-500/35 bg-red-950/25 px-2 py-1 text-[11px] font-medium text-red-300 hover:bg-red-900/40 disabled:opacity-50 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Retirer</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/15 bg-[#0A0A0C]">
                    {barLogoUrl && !logoPreviewFailed ? (
                      <img
                        src={barLogoUrl}
                        alt={`Logo ${barNameDraft || barId}`}
                        referrerPolicy="no-referrer"
                        onError={() => setLogoPreviewFailed(true)}
                        className="h-full w-full object-contain p-1"
                      />
                    ) : (
                      <ImagePlus className="h-5 w-5 text-zinc-500" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-2">
                    <input
                      ref={logoFileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      onChange={(e) => void handleLogoFileSelected(e)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={logoBusy}
                      onClick={() => logoFileInputRef.current?.click()}
                      className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/20 disabled:opacity-50 cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>{logoBusy ? 'Traitement...' : 'Importer un logo (PNG, JPG, WebP)'}</span>
                    </button>
                  </div>
                </div>

                <div className="flex gap-2">
                  <input
                    type="url"
                    value={logoUrlDraft.startsWith('data:') ? '' : logoUrlDraft}
                    onChange={(e) => setLogoUrlDraft(e.target.value)}
                    placeholder="Ou collez l’URL https:// de votre logo"
                    aria-label="URL du logo du bar"
                    className="min-h-[38px] min-w-0 flex-1 rounded-xl border border-white/15 bg-black px-3 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:border-sky-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={logoBusy || !logoUrlDraft.trim() || logoUrlDraft.startsWith('data:')}
                    onClick={() => void applyBarLogo(logoUrlDraft)}
                    className="min-h-[38px] shrink-0 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-semibold text-white hover:bg-white/10 disabled:opacity-45 cursor-pointer"
                  >
                    Appliquer
                  </button>
                </div>

                {logoFeedback && (
                  <p
                    className={`rounded-lg px-2.5 py-1.5 text-[11px] leading-snug ${
                      logoFeedback.kind === 'ok'
                        ? 'bg-emerald-950/40 text-emerald-200'
                        : logoFeedback.kind === 'warn'
                        ? 'bg-amber-950/40 text-amber-200'
                        : 'bg-red-950/40 text-red-200'
                    }`}
                  >
                    {logoFeedback.text}
                  </p>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-zinc-400">
                Identifiant technique de la salle
              </label>
              <div className="mt-1.5 flex min-h-[40px] items-center justify-between rounded-xl border border-white/10 bg-black/60 px-3.5 py-2 font-mono text-xs text-zinc-300">
                <span className="truncate">{barId}</span>
                <span className="shrink-0 text-[11px] text-zinc-500">Automatique</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onOpenQR}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-red-500/40 bg-red-600/15 px-3 py-2 text-xs font-semibold text-red-200 hover:bg-red-600/25 cursor-pointer"
              >
                <QrCode className="h-4 w-4" />
                <span>QR Code Clients</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopy('client', clientUrl)}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-black px-3 py-2 text-xs font-medium text-zinc-200 hover:border-red-500/40 hover:text-white cursor-pointer"
              >
                {copiedTarget === 'client' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="text-emerald-300">Lien copié</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-red-400" />
                    <span>Lien Client</span>
                  </>
                )}
              </button>
            </div>

            <div>
              <label
                htmlFor="whatsapp-order-phone"
                className="block text-xs font-medium text-zinc-300"
              >
                WhatsApp serveur / commandes (optionnel)
              </label>
              <input
                id="whatsapp-order-phone"
                type="tel"
                maxLength={24}
                value={configDraft.whatsappOrderPhone || ''}
                onChange={(e) =>
                  onConfigChange({...configDraft, whatsappOrderPhone: e.target.value})
                }
                placeholder="Ex : +241 06 12 34 56"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-zinc-500">
                Bouton d’appel serveur ou commande directe sur le téléphone des clients.
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* PRIORITÉ 2 : SON, YOUTUBE & DIAGNOSTIC API EN DIRECT */}
        <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="rounded-lg bg-red-600/20 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-red-300">
                Priorité 2
              </span>
              <h4 className="font-display text-base font-semibold text-white">
                Son, YouTube & État du système
              </h4>
            </div>
            <Volume2 className="h-4 w-4 text-red-400" />
          </div>

          <div className="mt-4 space-y-3.5">
            {/* Diagnostic & Test YouTube API */}
            <div className="rounded-xl border border-white/15 bg-black/85 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Youtube className="h-4 w-4 text-red-500" />
                  <span>API Recherche YouTube</span>
                </div>
                <span
                  className={`rounded-lg px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                    ytTestResult
                      ? ytTestResult.ok
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-red-500/20 text-red-300'
                      : anyYtConfigured
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-amber-500/20 text-amber-200'
                  }`}
                >
                  {ytTestResult
                    ? ytTestResult.ok
                      ? 'Opérationnelle ✓'
                      : 'Erreur API'
                    : health?.youtubeConfigured
                    ? `Active (${health.quotaUsedToday ?? 0}/${health.quotaLimit ?? 10000})`
                    : browserYtKeyPresent
                    ? 'Active (clé navigateur)'
                    : 'Non détectée ici'}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] leading-relaxed text-zinc-400">
                  {isPrivatePreview && !anyYtConfigured
                    ? `Vous testez depuis l’aperçu AI Studio (${getPublicAppOrigin()}). La variable YOUTUBE_API_KEY de Vercel s’applique uniquement sur votre site déployé Vercel.`
                    : 'Vérifiez en 1 clic si la recherche de clips YouTube répond bien sur ce serveur.'}
                </p>
                <button
                  type="button"
                  onClick={() => void handleRunYouTubeTest()}
                  disabled={ytTestBusy}
                  className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-red-500/40 bg-red-600/15 px-3 py-1.5 text-xs font-semibold text-red-200 hover:bg-red-600/25 disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${ytTestBusy ? 'animate-spin' : ''}`} />
                  <span>{ytTestBusy ? 'Test en cours...' : 'Tester l’API YouTube'}</span>
                </button>
              </div>

              {ytTestResult && (
                <div
                  className={`rounded-lg border px-3 py-2 text-[11px] leading-relaxed ${
                    ytTestResult.ok
                      ? 'border-emerald-500/35 bg-emerald-950/30 text-emerald-200'
                      : 'border-amber-500/40 bg-amber-950/30 text-amber-100'
                  }`}
                >
                  <p className="font-semibold">{ytTestResult.message}</p>
                  {!ytTestResult.ok && ytTestResult.errorCode === 'YOUTUBE_API_KEY_MISSING' && (
                    <p className="mt-1 text-zinc-300">
                      Sur Vercel : ajoutez <span className="font-mono text-white">YOUTUBE_API_KEY</span> dans Settings → Environment Variables (Production + Preview), laissez <strong className="text-white">Aucune restriction d’application</strong> sur la clé Google Cloud, puis faites un <strong className="text-white">Redeploy</strong>.
                    </p>
                  )}
                </div>
              )}

              {!ytTestResult && !anyYtConfigured && !isPrivatePreview && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-950/20 px-3 py-2 text-[11px] text-amber-100">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span>
                    Si vous venez d’ajouter <span className="font-mono">YOUTUBE_API_KEY</span> sur Vercel, pensez à relancer un déploiement (Redeploy) pour qu’elle soit prise en compte.
                  </span>
                </div>
              )}
            </div>

            <SwitchRow
              label="Autoriser YouTube aux clients"
              description="Permet aux clients de chercher et demander des clips YouTube en salle."
              checked={configDraft.youtubeEnabled}
              onChange={(next) => onConfigChange({...configDraft, youtubeEnabled: next})}
            />

            <div className="rounded-xl border border-white/10 bg-black/70 px-4 py-3.5">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-white">Volume de la salle</span>
                <span className="font-mono font-semibold text-red-400 tabular-nums">
                  {configDraft.volume}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={configDraft.volume}
                onChange={(e) =>
                  onConfigChange({...configDraft, volume: Number(e.target.value)})
                }
                className="mt-3 w-full accent-red-600 cursor-pointer"
              />
            </div>

            <SwitchRow
              label="Musique d’ambiance automatique"
              description="Joue vos titres d’ambiance dès que la file d’attente est vide."
              checked={configDraft.ambientEnabled}
              onChange={(next) => onConfigChange({...configDraft, ambientEnabled: next})}
            />

            <SwitchRow
              label="Fondu enchaîné (musiques locales)"
              description="Enchaîne en douceur le début et la fin des morceaux audio importés."
              checked={configDraft.crossfadeEnabled !== false}
              onChange={(next) => onConfigChange({...configDraft, crossfadeEnabled: next})}
            />

            <SwitchRow
              label="Pause générale de la salle"
              description="Met en pause la musique et fige le chrono partout."
              checked={configDraft.globalPaused}
              onChange={(next) => onConfigChange({...configDraft, globalPaused: next})}
              dangerWhenActive
            />

            <div className="rounded-xl border border-white/10 bg-black/70 px-4 py-3.5">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="tv-announcement-input"
                  className="inline-flex items-center gap-1.5 font-medium text-white"
                >
                  <Megaphone className="h-3.5 w-3.5 text-red-400" />
                  <span>Annonce en direct sur l’Écran TV</span>
                </label>
                <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                  {(configDraft.tvAnnouncement || '').length}/140
                </span>
              </div>
              <div className="mt-2 flex gap-2">
                <input
                  id="tv-announcement-input"
                  type="text"
                  maxLength={140}
                  value={configDraft.tvAnnouncement || ''}
                  onChange={(e) =>
                    onConfigChange({...configDraft, tvAnnouncement: e.target.value})
                  }
                  placeholder="Ex : Happy Hour jusqu'à 22h ! -20% sur les cocktails"
                  className="min-h-[44px] w-full rounded-xl border border-white/15 bg-black px-3.5 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
                />
                {Boolean(configDraft.tvAnnouncement) && (
                  <button
                    type="button"
                    onClick={() => onConfigChange({...configDraft, tvAnnouncement: ''})}
                    className="min-h-[44px] shrink-0 rounded-xl border border-white/15 px-3 text-xs text-zinc-300 hover:bg-white/10 whitespace-nowrap cursor-pointer"
                  >
                    Effacer
                  </button>
                )}
              </div>
            </div>

            {/* État matériel & sécurité */}
            <div className="grid gap-2.5 pt-1 sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/70 px-3.5 py-2.5 text-xs">
                <span className="flex items-center gap-2 text-zinc-300">
                  <Wifi className="h-3.5 w-3.5 text-red-400" />
                  <span>Sync temps réel</span>
                </span>
                <span
                  className={`font-semibold ${
                    firebaseOnline && syncConnected ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {firebaseOnline && syncConnected ? 'Connectée' : 'Hors ligne'}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/70 px-3.5 py-2.5 text-xs">
                <span className="flex items-center gap-2 text-zinc-300">
                  <HardDrive className="h-3.5 w-3.5 text-red-400" />
                  <span>Titres locaux prêts</span>
                </span>
                <span className="font-mono font-semibold text-white tabular-nums">
                  {storedAudioCount} / {localLibraryCount}
                </span>
              </div>
            </div>

            {isPasswordUser && onOpenChangePassword && (
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/70 px-4 py-3 text-sm">
                <span className="flex items-center gap-2.5 text-zinc-300">
                  <KeyRound className="h-4 w-4 text-red-400" />
                  <span>Sécurité du compte</span>
                </span>
                <button
                  type="button"
                  onClick={onOpenChangePassword}
                  className="min-h-[40px] rounded-lg border border-white/15 bg-white/5 px-3.5 text-xs font-semibold text-white hover:bg-white/10 whitespace-nowrap cursor-pointer"
                >
                  Changer mon mot de passe
                </button>
              </div>
            )}
          </div>
        </section>

        {/* PRIORITÉ 3 : RÈGLES DE FILE, MODÉRATION & FIDÉLITÉ */}
        <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="rounded-lg bg-white/10 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-zinc-300">
                Priorité 3
              </span>
              <h4 className="font-display text-base font-semibold text-white">
                File d’attente, Modération & Fidélité
              </h4>
            </div>
            <Sliders className="h-4 w-4 text-red-400" />
          </div>

          <div className="mt-4 space-y-4">
            <SwitchRow
              label="File ouverte aux clients"
              description="Quand c’est activé, tout le monde peut proposer une musique."
              checked={configDraft.queueOpen}
              onChange={(next) => onConfigChange({...configDraft, queueOpen: next})}
            />

            <SwitchRow
              label="Validation automatique des demandes"
              description="Ajoute directement les titres autorisés en file dès que la Régie est ouverte."
              checked={Boolean(configDraft.autoAcceptRequests)}
              onChange={(next) => onConfigChange({...configDraft, autoAcceptRequests: next})}
            />

            <div>
              <div className="flex items-center justify-between text-xs">
                <label className="font-medium text-zinc-300">
                  Temps max par musique (30 à 600 sec)
                </label>
                <span className="font-mono text-red-400 tabular-nums">
                  {configDraft.maxTrackDurationSec} s
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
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
                  className="min-h-[44px] w-28 rounded-xl border border-white/15 bg-black px-3 py-2 font-mono text-sm text-white"
                />
                {[60, 120, 180, 300].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() =>
                      onConfigChange({...configDraft, maxTrackDurationSec: sec})
                    }
                    className={`min-h-[38px] rounded-lg px-2.5 text-xs font-medium cursor-pointer ${
                      configDraft.maxTrackDurationSec === sec
                        ? 'bg-red-600 text-white'
                        : 'border border-white/10 bg-black text-zinc-300 hover:border-white/25'
                    }`}
                  >
                    {sec / 60} min
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <label className="font-medium text-zinc-300">
                  Pause entre deux choix par client (0 à 3600 sec)
                </label>
                <span className="font-mono text-red-400 tabular-nums">
                  {configDraft.cooldownSec} s
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={3600}
                  value={configDraft.cooldownSec}
                  onChange={(e) =>
                    onConfigChange({...configDraft, cooldownSec: Number(e.target.value)})
                  }
                  className="min-h-[44px] w-28 rounded-xl border border-white/15 bg-black px-3 py-2 font-mono text-sm text-white"
                />
                {[
                  {val: 0, label: 'Aucune'},
                  {val: 60, label: '1 min'},
                  {val: 180, label: '3 min'},
                  {val: 300, label: '5 min'},
                ].map((preset) => (
                  <button
                    key={preset.val}
                    type="button"
                    onClick={() =>
                      onConfigChange({...configDraft, cooldownSec: preset.val})
                    }
                    className={`min-h-[38px] rounded-lg px-2.5 text-xs font-medium cursor-pointer ${
                      configDraft.cooldownSec === preset.val
                        ? 'bg-red-600 text-white'
                        : 'border border-white/10 bg-black text-zinc-300 hover:border-white/25'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <label className="font-medium text-zinc-300">
                  Nombre max de titres en attente (1 à 50)
                </label>
                <span className="font-mono text-red-400 tabular-nums">
                  {configDraft.maxQueueLength}
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={configDraft.maxQueueLength}
                  onChange={(e) =>
                    onConfigChange({...configDraft, maxQueueLength: Number(e.target.value)})
                  }
                  className="min-h-[44px] w-28 rounded-xl border border-white/15 bg-black px-3 py-2 font-mono text-sm text-white"
                />
                {[10, 15, 25, 50].map((len) => (
                  <button
                    key={len}
                    type="button"
                    onClick={() =>
                      onConfigChange({...configDraft, maxQueueLength: len})
                    }
                    className={`min-h-[38px] rounded-lg px-2.5 text-xs font-medium cursor-pointer ${
                      configDraft.maxQueueLength === len
                        ? 'bg-red-600 text-white'
                        : 'border border-white/10 bg-black text-zinc-300 hover:border-white/25'
                    }`}
                  >
                    {len}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="blocked-keywords-input"
                  className="inline-flex items-center gap-1.5 font-medium text-zinc-300"
                >
                  <ShieldBan className="h-3.5 w-3.5 text-red-400" />
                  <span>Mots ou artistes bloqués (séparés par des virgules)</span>
                </label>
                <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                  {(configDraft.blockedKeywordsText || '').length}/500
                </span>
              </div>
              <textarea
                id="blocked-keywords-input"
                rows={2}
                maxLength={500}
                value={configDraft.blockedKeywordsText || ''}
                onChange={(e) =>
                  onConfigChange({...configDraft, blockedKeywordsText: e.target.value})
                }
                placeholder="Ex : insulte, remix lent, artiste X..."
                className="mt-1.5 w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
              />
            </div>

            <div className="rounded-xl border border-emerald-500/25 bg-black/70 p-3.5 space-y-3">
              <SwitchRow
                label="Pass Habitué gratuit par fidélité"
                description="Débloque gratuitement la priorité en file dès qu’un client atteint le seuil de participations."
                checked={configDraft.loyaltyVipEnabled !== false}
                onChange={(next) =>
                  onConfigChange({...configDraft, loyaltyVipEnabled: next})
                }
              />

              {configDraft.loyaltyVipEnabled !== false && (
                <div className="px-1 pt-1">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="loyalty-threshold-input"
                      className="font-medium text-zinc-300"
                    >
                      Seuil pour débloquer le Pass Habitué (2 à 30)
                    </label>
                    <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                      {configDraft.loyaltyVipThreshold ?? 5} participations
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <input
                      id="loyalty-threshold-input"
                      type="number"
                      min={2}
                      max={30}
                      value={configDraft.loyaltyVipThreshold ?? 5}
                      onChange={(e) =>
                        onConfigChange({
                          ...configDraft,
                          loyaltyVipThreshold: Number(e.target.value),
                        })
                      }
                      className="min-h-[42px] w-24 rounded-xl border border-white/15 bg-black px-3 font-mono text-sm text-white tabular-nums focus:border-emerald-400 focus:outline-none"
                    />
                    {[3, 5, 8, 10].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() =>
                          onConfigChange({...configDraft, loyaltyVipThreshold: val})
                        }
                        className={`min-h-[38px] rounded-lg px-2.5 text-xs font-medium cursor-pointer tabular-nums ${
                          (configDraft.loyaltyVipThreshold ?? 5) === val
                            ? 'bg-emerald-600 text-white'
                            : 'border border-white/10 bg-black text-zinc-300 hover:border-white/25'
                        }`}
                      >
                        {val} fois
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-3 border-t border-white/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="submit"
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-6 py-3 text-sm font-semibold text-white hover:bg-red-500 sm:w-auto cursor-pointer whitespace-nowrap"
              >
                <Save className="h-4 w-4" />
                <span>Enregistrer les réglages</span>
              </button>
              {savedNotice && (
                <span className="text-center text-xs font-medium text-emerald-400 sm:text-left">
                  Réglages enregistrés ✓
                </span>
              )}
            </div>
          </div>
        </section>
      </div>

      <RegieDiagnosticPanel
        barId={barId}
        syncConnected={syncConnected}
        userEmail={userEmail}
        isPasswordUnverified={isPasswordUnverified}
        autoRunToken={diagnosticAutoRunToken}
        onSignInGoogle={onSignInGoogle}
      />
    </form>
  );
};
