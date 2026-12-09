import {ArrowRight, Eye, EyeOff, KeyRound, User} from 'lucide-react';
import React, {useState} from 'react';

interface IdentifierLoginFormProps {
  submitLabel?: string;
  identifierPlaceholder?: string;
  passwordPlaceholder?: string;
  busy?: boolean;
  error?: string | null;
  helperText?: string;
  onSubmit: (identifier: string, password: string) => Promise<void>;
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
  onSubmit,
  onOptionalGoogle,
  googleLabel = 'Ou continuer avec Google',
}) => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit(identifier, password);
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      <div>
        <label className="block text-xs font-medium text-zinc-300">Identifiant</label>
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
        <label className="block text-xs font-medium text-zinc-300">Mot de passe</label>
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
