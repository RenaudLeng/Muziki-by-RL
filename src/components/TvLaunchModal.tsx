import {
  AlertTriangle,
  Cable,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Link2,
  MonitorPlay,
  QrCode,
  Wifi,
  X,
} from 'lucide-react';
import {QRCodeSVG} from 'qrcode.react';
import React, {useEffect, useState} from 'react';
import {auth} from '../lib/firebase';
import {
  getLocalWindowTvUrl,
  getPublicAppOrigin,
  getPublicAppOriginOverride,
  getPublicTvPairingUrl,
  getPublicTvUrl,
  isPrivateDevOrigin,
  pairTvWithCode,
  setPublicAppOriginOverride,
} from '../services/mizikiEngine';
import {BrandMark} from './BrandMark';
import {ShareDropdown} from './SocialAndShare';

interface TvLaunchModalProps {
  barId: string;
  barName: string;
  from?: 'regie' | 'workspace' | 'superadmin';
  onOpenCurrentScreen: () => void;
  onClose: () => void;
}

export const TvLaunchModal: React.FC<TvLaunchModalProps> = ({
  barId,
  barName,
  from = 'regie',
  onOpenCurrentScreen,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);
  const [copiedPairUrl, setCopiedPairUrl] = useState(false);
  const [customOriginDraft, setCustomOriginDraft] = useState(() => getPublicAppOriginOverride());
  const [showOriginEditor, setShowOriginEditor] = useState(false);
  const [originVersion, setOriginVersion] = useState(0);

  const [tvCodeDraft, setTvCodeDraft] = useState('');
  const [pairingBusy, setPairingBusy] = useState(false);
  const [pairingError, setPairingError] = useState<string | null>(null);
  const [pairingSuccess, setPairingSuccess] = useState<string | null>(null);

  void originVersion;
  const activePublicOrigin = getPublicAppOrigin();
  const isPrivatePreview = isPrivateDevOrigin();
  const publicTvUrl = getPublicTvUrl(barId);
  const publicPairingUrl = getPublicTvPairingUrl();
  const localWindowTvUrl = getLocalWindowTvUrl(barId, from);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(publicTvUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleCopyPairingUrl = async () => {
    try {
      await navigator.clipboard.writeText(publicPairingUrl);
      setCopiedPairUrl(true);
      window.setTimeout(() => setCopiedPairUrl(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleSaveOrigin = () => {
    const saved = setPublicAppOriginOverride(customOriginDraft);
    setCustomOriginDraft(saved);
    setOriginVersion((v) => v + 1);
    setShowOriginEditor(false);
  };

  const handleResetOrigin = () => {
    setPublicAppOriginOverride('');
    setCustomOriginDraft('');
    setOriginVersion((v) => v + 1);
    setShowOriginEditor(false);
  };

  const handlePairTv = async (e: React.FormEvent) => {
    e.preventDefault();
    const uid = auth.currentUser?.uid;
    if (!uid) {
      setPairingError('Session opérateur requise pour associer une TV.');
      return;
    }
    setPairingBusy(true);
    setPairingError(null);
    setPairingSuccess(null);
    try {
      const res = await pairTvWithCode({
        code: tvCodeDraft,
        barId,
        barName,
        operatorUid: uid,
      });
      setPairingSuccess(`Écran TV connecté à « ${res.barName} » !`);
      setTvCodeDraft('');
    } catch (err) {
      setPairingError(err instanceof Error ? err.message : 'Échec de connexion à la TV.');
    } finally {
      setPairingBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tv-launch-modal-title"
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/10 bg-[#0A0A0C] p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <BrandMark size="sm" />
            <div className="min-w-0">
              <h3
                id="tv-launch-modal-title"
                className="font-display text-base font-bold text-white"
              >
                Envoyer vers l’Écran TV
              </h3>
              <p className="truncate text-xs text-zinc-400">{barName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Option 1: Instant 6-digit Smart TV Pairing (Best UX — zero long URL typing!) */}
        <section className="mt-4 rounded-2xl border-2 border-amber-400/50 bg-gradient-to-br from-amber-950/35 via-black to-black p-4 shadow-[0_0_24px_rgba(251,191,36,0.1)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
              <Link2 className="h-4 w-4 shrink-0" />
              <span>1. Par Code TV (Smart TV · Le plus simple)</span>
            </div>
            <span className="rounded-md bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-200">
              Recommandé
            </span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
            Sur la télé du bar, ouvrez simplement l’adresse courte ci-dessous (ou <span className="font-mono text-amber-200">/tv/pair</span> pour changer une télé déjà liée), puis saisissez ici le <strong className="text-white">code à 6 chiffres</strong> affiché à l’écran :
          </p>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/25 bg-black/80 px-3 py-2 text-[11px]">
            <span className="font-mono text-amber-200 break-all">{publicPairingUrl}</span>
            <button
              type="button"
              onClick={() => void handleCopyPairingUrl()}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:text-white cursor-pointer"
            >
              {copiedPairUrl ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
              <span>{copiedPairUrl ? 'Copié' : 'Copier'}</span>
            </button>
          </div>

          <form onSubmit={(e) => void handlePairTv(e)} className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              inputMode="numeric"
              maxLength={9}
              value={tvCodeDraft}
              onChange={(e) => setTvCodeDraft(e.target.value)}
              placeholder="Ex : 482 915"
              aria-label="Code à 6 chiffres affiché sur la TV"
              className="min-h-[44px] flex-1 rounded-xl border border-amber-400/40 bg-black px-3.5 text-center font-mono text-base font-bold tracking-[0.2em] text-amber-200 placeholder:text-zinc-600 placeholder:tracking-normal focus:border-amber-300 focus:outline-none"
            />
            <button
              type="submit"
              disabled={pairingBusy || tvCodeDraft.replace(/\D/g, '').length < 6}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-bold text-black transition-colors hover:bg-amber-300 disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              <MonitorPlay className="h-4 w-4 shrink-0" />
              <span>{pairingBusy ? 'Connexion...' : 'Envoyer sur cette TV'}</span>
            </button>
          </form>

          {pairingError && (
            <p className="mt-2 rounded-lg border border-red-500/35 bg-red-950/30 px-3 py-2 text-[11px] text-red-200">
              {pairingError}
            </p>
          )}
          {pairingSuccess && (
            <p className="mt-2 flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-950/30 px-3 py-2 text-[11px] font-semibold text-emerald-200">
              <Check className="h-3.5 w-3.5 shrink-0" />
              <span>{pairingSuccess}</span>
            </p>
          )}
        </section>

        {/* Option 2: Cable HDMI / 2nd Screen on this PC */}
        <section className="mt-4 rounded-2xl border border-red-500/35 bg-black/80 p-4">
          <div className="flex items-center gap-2 text-xs font-bold text-red-400">
            <Cable className="h-4 w-4 shrink-0" />
            <span>2. Par câble HDMI (2e écran sur cet ordinateur)</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
            Ouvre l’Écran TV dans une 2e fenêtre sans couper le son de votre Régie DJ. Glissez cette fenêtre sur la télé et cliquez sur{' '}
            <strong className="text-white">Plein écran</strong>.
          </p>

          <div className="mt-3.5 flex flex-col gap-2 sm:flex-row">
            <a
              href={localWindowTvUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onClose}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-red-500 whitespace-nowrap"
            >
              <ExternalLink className="h-4 w-4 shrink-0" />
              <span>Ouvrir la TV dans une 2e fenêtre</span>
            </a>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCurrentScreen();
              }}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-medium text-zinc-200 hover:border-red-500/40 hover:text-white whitespace-nowrap cursor-pointer"
            >
              <MonitorPlay className="h-4 w-4 shrink-0 text-red-400" />
              <span>Aperçu ici</span>
            </button>
          </div>
        </section>

        {/* Option 3: Smart TV / Wi-Fi by complete highlighted URL or QR code */}
        <section className="mt-4 rounded-2xl border border-white/10 bg-black/80 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-white">
              <Wifi className="h-4 w-4 shrink-0 text-red-400" />
              <span>3. Par adresse complète ou QR Code</span>
            </div>
            <button
              type="button"
              onClick={() => setShowOriginEditor((v) => !v)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-400 hover:text-amber-300 cursor-pointer"
            >
              <Globe className="h-3 w-3" />
              <span>{showOriginEditor ? 'Fermer' : 'Domaine'}</span>
            </button>
          </div>

          {isPrivatePreview && (
            <div className="mt-2.5 rounded-xl border border-amber-500/35 bg-amber-950/25 p-3 text-[11px] text-amber-100">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                <div className="min-w-0 space-y-1.5">
                  <p className="leading-relaxed text-amber-100/90">
                    Vous êtes actuellement dans l’aperçu AI Studio (<span className="font-mono">{activePublicOrigin}</span>). Sur votre site déployé Vercel, l’adresse Vercel s’affiche automatiquement ici.
                  </p>
                  {!showOriginEditor && (
                    <button
                      type="button"
                      onClick={() => setShowOriginEditor(true)}
                      className="inline-flex items-center gap-1 font-semibold text-amber-300 underline underline-offset-2 hover:text-amber-200 cursor-pointer"
                    >
                      <Globe className="h-3 w-3" />
                      <span>Indiquer mon adresse Vercel ici</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {showOriginEditor && (
            <div className="mt-2.5 space-y-2 rounded-xl border border-amber-500/30 bg-amber-950/20 p-3">
              <p className="text-[11px] font-medium text-amber-200">
                Collez votre adresse déployée (ex : https://votre-app.vercel.app)
              </p>
              <input
                type="url"
                value={customOriginDraft}
                onChange={(e) => setCustomOriginDraft(e.target.value)}
                placeholder="https://votre-app.vercel.app"
                className="min-h-[36px] w-full rounded-lg border border-white/15 bg-black px-2.5 text-xs text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveOrigin}
                  className="rounded-lg bg-amber-400 px-3 py-1.5 text-[11px] font-semibold text-black hover:bg-amber-300 cursor-pointer"
                >
                  Appliquer
                </button>
                <button
                  type="button"
                  onClick={handleResetOrigin}
                  className="rounded-lg border border-white/15 px-3 py-1.5 text-[11px] text-zinc-200 hover:bg-white/10 cursor-pointer"
                >
                  Automatique
                </button>
              </div>
            </div>
          )}

          {/* Highlighted, un-truncated, immediately identifiable full TV address */}
          <div className="mt-3 rounded-xl border border-amber-400/45 bg-black/90 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                <MonitorPlay className="h-3.5 w-3.5" />
                <span>Adresse directe Écran TV</span>
              </span>
              <span className="font-mono text-[10px] text-zinc-400">Salle : {barId}</span>
            </div>

            <p className="mt-2 select-all break-all rounded-lg border border-amber-400/25 bg-[#0A0A0C] px-3 py-2 font-mono text-xs font-bold leading-relaxed text-amber-200 sm:text-sm">
              {publicTvUrl}
            </p>

            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className={`inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                  copied
                    ? 'bg-emerald-500 text-black'
                    : 'bg-white/10 text-white hover:bg-white/15'
                }`}
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Adresse TV copiée !</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    <span>Copier l’adresse</span>
                  </>
                )}
              </button>

              <a
                href={publicTvUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-amber-400/50 hover:text-white whitespace-nowrap"
              >
                <ExternalLink className="h-3.5 w-3.5 text-amber-300" />
                <span>Tester</span>
              </a>
            </div>
          </div>

          <div className="mt-3.5 flex flex-col items-center gap-4 sm:flex-row sm:items-center">
            <div className="shrink-0 rounded-xl bg-white p-2.5 shadow-md">
              <QRCodeSVG
                value={publicTvUrl}
                size={96}
                bgColor="#FFFFFF"
                fgColor="#000000"
                level="M"
              />
            </div>

            <div className="w-full min-w-0 flex-1 space-y-2.5">
              <div className="flex items-start gap-2 text-[11px] leading-relaxed text-zinc-300">
                <QrCode className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
                <span>
                  Scannez ce QR Code ou envoyez l’adresse vers la TV. Laissez le son TV coupé : la musique sort de la Régie DJ.
                </span>
              </div>

              <ShareDropdown
                direction="up"
                align="left"
                fullWidth
                url={publicTvUrl}
                title={`Écran TV · ${barName}`}
                text={`Adresse directe Écran TV pour ${barName} :`}
                buttonLabel="Envoyer l’adresse TV (WhatsApp, etc.)"
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
