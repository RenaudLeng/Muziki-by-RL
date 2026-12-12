import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  HelpCircle,
  KeyRound,
  Mail,
  User,
} from 'lucide-react';
import React, {useState} from 'react';
import {
  PasswordResetResult,
  sendPasswordResetForIdentifier,
} from '../lib/firebase';

interface IdentifierLoginFormProps {
  submitLabel?: string;
  identifierPlaceholder?: string;
  passwordPlaceholder?: string;
  busy?: boolean;
  error?: string | null;
  helperText?: string;
  allowRecovery?: boolean;
  onSubmit: (identifier: string, password: string) => Promise<void>;
  onResetPassword?: (identifierOrEmail: string) => Promise<PasswordResetResult>;
  onOptionalGoogle?: () => Promise<void>;
  googleLabel?: string;
}

export const IdentifierLoginForm: React.FC<IdentifierLoginFormProps> = ({
  submitLabel = 'Se connecter',
  identifierPlaceholder = 'Ex : gerant-mbolo ou email',
  passwordPlaceholder = 'Votre mot de passe',
  busy = false,
  error = null,
  helperText,
  allowRecovery = true,
  onSubmit,
  onResetPassword,
  onOptionalGoogle,
  googleLabel = 'Ou continuer avec Google',
}) => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [recoveryMode, setRecoveryMode] = useState(false);
  const [recoveryInput, setRecoveryInput] = useState('');
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [recoveryResult, setRecoveryResult] = useState<PasswordResetResult | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit(identifier, password);
  };

  const openRecovery = () => {
    setRecoveryInput(identifier.trim());
    setRecoveryResult(null);
    setRecoveryMode(true);
  };

  const handleRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryBusy(true);
    setRecoveryResult(null);
    try {
      const handler = onResetPassword || sendPasswordResetForIdentifier;
      const res = await handler(recoveryInput);
      setRecoveryResult(res);
    } finally {
      setRecoveryBusy(false);
    }
  };

  if (recoveryMode && allowRecovery) {
    return (
      <div className="space-y-4 rounded-2xl border border-white/10 bg-black/50 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-4 w-4 shrink-0 text-red-400" />
            <h3 className="font-display text-sm font-bold text-white">
              Identifiant ou mot de passe oublié ?
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              setRecoveryMode(false);
              setRecoveryResult(null);
            }}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1 text-xs font-medium text-zinc-300 hover:bg-white/5 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Connexion</span>
          </button>
        </div>

        <form onSubmit={(e) => void handleRecoverySubmit(e)} className="space-y-3">
          <div>
            <label htmlFor="recovery-email-input" className="block text-xs font-medium text-zinc-300">
              Adresse e-mail du compte (ou identifiant)
            </label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                id="recovery-email-input"
                type="text"
                required
                autoComplete="email"
                value={recoveryInput}
                onChange={(e) => setRecoveryInput(e.target.value)}
                placeholder="Ex : patron@monbar.com ou gerant-mbolo"
                className="min-h-[46px] w-full rounded-xl border border-white/15 bg-black py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
              />
            </div>
          </div>

          {recoveryResult && (
            <div
              className={`rounded-xl border p-3 text-xs leading-relaxed ${
                recoveryResult.ok
                  ? 'border-emerald-500/35 bg-emerald-950/30 text-emerald-200'
                  : recoveryResult.kind === 'synthetic'
                    ? 'border-amber-500/35 bg-amber-950/25 text-amber-100'
                    : 'border-red-500/35 bg-red-950/30 text-red-200'
              }`}
            >
              <div className="flex items-start gap-2">
                {recoveryResult.ok && (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                )}
                <span>{recoveryResult.message}</span>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={recoveryBusy}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-60 cursor-pointer"
          >
            <Mail className="h-4 w-4" />
            <span>{recoveryBusy ? 'Envoi en cours...' : 'Envoyer le lien de réinitialisation'}</span>
          </button>
        </form>

        <div className="space-y-2 border-t border-white/10 pt-3 text-xs leading-relaxed text-zinc-400">
          <p className="font-semibold text-zinc-200">
            Comment retrouver votre accès selon votre compte :
          </p>
          <ul className="space-y-1.5">
            <li>
              <span className="font-semibold text-zinc-200">1. Identifiant court (ex : gerant-mbolo) :</span>{' '}
              aucun e-mail n’y est lié. Le SuperAdmin peut lire votre identifiant et vous créer un nouveau mot de passe en 1 clic sans perdre vos musiques ni vos réglages.
            </li>
            <li>
              <span className="font-semibold text-zinc-200">2. Compte avec adresse e-mail :</span>{' '}
              saisissez votre adresse ci-dessus pour recevoir un lien officiel par e-mail.
            </li>
            <li>
              <span className="font-semibold text-zinc-200">3. Compte Google :</span>{' '}
              utilisez directement le bouton Google ci-dessous, aucun mot de passe spécifique n’est requis.
            </li>
          </ul>
        </div>

        {onOptionalGoogle && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void onOptionalGoogle()}
            className="min-h-[44px] w-full rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-medium text-zinc-200 hover:bg-white/10 hover:text-white disabled:opacity-60 cursor-pointer"
          >
            {googleLabel}
          </button>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      <div>
        <label className="block text-xs font-medium text-zinc-300">Identifiant ou e-mail</label>
        <div className="relative mt-1.5">
          <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            required
            autoComplete="username"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder={identifierPlaceholder}
            className="min-h-[48px] w-full rounded-xl border border-white/15 bg-black py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
          />
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between gap-2">
          <label className="block text-xs font-medium text-zinc-300">Mot de passe</label>
          {allowRecovery && (
            <button
              type="button"
              onClick={openRecovery}
              className="text-xs font-medium text-red-400 hover:text-red-300 underline underline-offset-4 cursor-pointer"
            >
              Identifiant ou mot de passe oublié ?
            </button>
          )}
        </div>
        <div className="relative mt-1.5">
          <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type={showPassword ? 'text' : 'password'}
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={passwordPlaceholder}
            className="min-h-[48px] w-full rounded-xl border border-white/15 bg-black py-2.5 pl-10 pr-11 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className="absolute right-2 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400 hover:text-white cursor-pointer"
            aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {helperText && <p className="text-xs leading-relaxed text-zinc-400">{helperText}</p>}

      {error && (
        <div className="rounded-xl border border-red-500/35 bg-red-950/30 p-3 text-xs leading-relaxed text-red-200">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={busy}
        className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-60 cursor-pointer"
      >
        <span>{busy ? 'Connexion...' : submitLabel}</span>
        <ArrowRight className="h-4 w-4" />
      </button>

      {onOptionalGoogle && (
        <button
          type="button"
          disabled={busy}
          onClick={() => void onOptionalGoogle()}
          className="min-h-[44px] w-full rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-medium text-zinc-300 hover:bg-white/10 hover:text-white disabled:opacity-60 cursor-pointer"
        >
          {googleLabel}
        </button>
      )}
    </form>
  );
};
