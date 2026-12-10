import {Check, Copy, ExternalLink, Link2, MonitorPlay} from 'lucide-react';
import React, {useState} from 'react';
import {auth} from '../lib/firebase';
import {
  getPublicTvForcePairUrl,
  getPublicTvPairingUrl,
  pairTvWithCode,
} from '../services/mizikiEngine';

interface TvQuickPairCardProps {
  barId: string;
  barName: string;
  compact?: boolean;
  /** Note: uses div+button (never nested <form>) so it works cleanly inside RegieSettingsSection's main <form>. */
  onPairedSuccess?: (barName: string) => void;
}

export const TvQuickPairCard: React.FC<TvQuickPairCardProps> = ({
  barId,
  barName,
  compact = false,
  onPairedSuccess,
}) => {
  const [tvCodeDraft, setTvCodeDraft] = useState('');
  const [pairingBusy, setPairingBusy] = useState(false);
  const [pairingError, setPairingError] = useState<string | null>(null);
  const [pairingSuccess, setPairingSuccess] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<'tv' | 'pair' | null>(null);

  const shortTvUrl = getPublicTvPairingUrl();
  const forcePairUrl = getPublicTvForcePairUrl();
  const cleanDigits = tvCodeDraft.replace(/\D/g, '').slice(0, 6);

  const handleCopy = async (target: 'tv' | 'pair', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedUrl(target);
      window.setTimeout(() => setCopiedUrl(null), 1800);
    } catch {
      // Clipboard blocked fallback ignored
    }
  };

  const handlePairTv = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      setPairingError('Session Gérant ou DJ requise pour connecter une TV.');
      return;
    }
    if (cleanDigits.length !== 6) {
      setPairingError('Entrez les 6 chiffres affichés sur votre écran TV.');
      return;
    }
    setPairingBusy(true);
    setPairingError(null);
    setPairingSuccess(null);
    try {
      const res = await pairTvWithCode({
        code: cleanDigits,
        barId,
        barName,
        operatorUid: uid,
      });
      setPairingSuccess(`Écran TV connecté en direct à « ${res.barName} » !`);
      setTvCodeDraft('');
      onPairedSuccess?.(res.barName);
    } catch (err) {
      setPairingError(
        err instanceof Error ? err.message : 'Impossible de connecter cet écran TV.'
      );
    } finally {
      setPairingBusy(false);
    }
  };

  return (
    <div
      className={`rounded-2xl border-2 border-amber-400/50 bg-gradient-to-br from-amber-950/35 via-black to-black shadow-[0_0_24px_rgba(251,191,36,0.08)] ${
        compact ? 'p-4' : 'p-4 sm:p-5'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
          <Link2 className="h-4 w-4 shrink-0" />
          <span>Connexion TV par code (Mode Netflix / YouTube)</span>
        </div>
        <span className="rounded-md bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-200">
          Recommandé
        </span>
      </div>

      <ol className="mt-2.5 space-y-1 text-xs leading-relaxed text-zinc-300">
        <li>
          <strong className="text-white">1.</strong> Sur le navigateur de votre Smart TV, ouvrez l’adresse courte ci-dessous (un code à 6 chiffres s’affiche à l’écran) :
        </li>
      </ol>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/25 bg-black/85 px-3 py-2 text-[11px]">
        <span className="select-all break-all font-mono font-semibold text-amber-200">
          {shortTvUrl}
        </span>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleCopy('tv', shortTvUrl)}
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:text-white cursor-pointer"
          >
            {copiedUrl === 'tv' ? (
              <Check className="h-3 w-3 text-emerald-400" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
            <span>{copiedUrl === 'tv' ? 'Copié' : 'Copier'}</span>
          </button>
          <a
            href={forcePairUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Ouvrir l’écran code TV dans un nouvel onglet pour tester"
            className="inline-flex items-center gap-1 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/20"
          >
            <ExternalLink className="h-3 w-3" />
            <span>Tester</span>
          </a>
        </div>
      </div>

      <p className="mt-1.5 text-[11px] text-zinc-400">
        Si la télé était déjà liée à une autre salle, ouvrez{' '}
        <button
          type="button"
          onClick={() => void handleCopy('pair', forcePairUrl)}
          className="font-mono text-amber-300 underline underline-offset-2 hover:text-amber-200 cursor-pointer"
        >
          {copiedUrl === 'pair' ? 'Lien /tv/pair copié ✓' : '/tv/pair'}
        </button>{' '}
        pour afficher un nouveau code.
      </p>

      <p className="mt-3 text-xs text-zinc-300">
        <strong className="text-white">2.</strong> Entrez ici le{' '}
        <strong className="text-amber-200">code à 6 chiffres</strong> affiché sur la télé pour la relier à{' '}
        <strong className="text-white">{barName || barId}</strong> :
      </p>

      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          inputMode="numeric"
          maxLength={9}
          value={tvCodeDraft}
          onChange={(e) => {
            setTvCodeDraft(e.target.value);
            if (pairingError) setPairingError(null);
            if (pairingSuccess) setPairingSuccess(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void handlePairTv();
            }
          }}
          placeholder="Ex : 401 905"
          aria-label="Code à 6 chiffres affiché sur la TV"
          className="min-h-[44px] flex-1 rounded-xl border border-amber-400/45 bg-black px-3.5 text-center font-mono text-base font-bold tracking-[0.22em] text-amber-200 placeholder:tracking-normal placeholder:text-zinc-600 focus:border-amber-300 focus:outline-none"
        />
        <button
          type="button"
          onClick={() => void handlePairTv()}
          disabled={pairingBusy || cleanDigits.length < 6}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-bold text-black transition-colors hover:bg-amber-300 disabled:opacity-50 whitespace-nowrap cursor-pointer"
        >
          <MonitorPlay className="h-4 w-4 shrink-0" />
          <span>{pairingBusy ? 'Connexion...' : 'Connecter cette TV'}</span>
        </button>
      </div>

      {pairingError && (
        <p className="mt-2.5 rounded-lg border border-red-500/40 bg-red-950/35 px-3 py-2 text-[11px] leading-relaxed text-red-200">
          {pairingError}
        </p>
      )}
      {pairingSuccess && (
        <p className="mt-2.5 flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-950/35 px-3 py-2 text-[11px] font-semibold text-emerald-200">
          <Check className="h-3.5 w-3.5 shrink-0" />
          <span>{pairingSuccess}</span>
        </p>
      )}
    </div>
  );
};
