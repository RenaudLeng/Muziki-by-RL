import {Eye, EyeOff, KeyRound, X} from 'lucide-react';
import React, {useState} from 'react';

interface ChangePasswordModalProps {
  accountLabel: string;
  onChangePassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<{ok: boolean; message: string}>;
  onClose: () => void;
}

export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({
  accountLabel,
  onChangePassword,
  onClose,
}) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNext, setShowNext] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{type: 'ok' | 'err'; text: string} | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (newPassword.length < 6) {
      setFeedback({type: 'err', text: 'Le nouveau mot de passe doit contenir au moins 6 caractères.'});
      return;
    }
    if (newPassword !== confirmPassword) {
      setFeedback({type: 'err', text: 'Les deux nouveaux mots de passe ne correspondent pas.'});
      return;
    }
    setBusy(true);
    try {
      const res = await onChangePassword(currentPassword, newPassword);
      setFeedback({type: res.ok ? 'ok' : 'err', text: res.message});
      if (res.ok) {
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0A0A0C] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-5 w-5 text-red-500" />
            <div>
              <h2 className="font-display text-lg font-bold text-white">Changer mon mot de passe</h2>
              <p className="text-xs text-zinc-400">Compte : {accountLabel}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 text-zinc-400 hover:text-white cursor-pointer"
            aria-label="Fermer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
          <div>
            <label htmlFor="pw-current" className="block text-xs font-medium text-zinc-300">
              Mot de passe actuel
            </label>
            <div className="relative mt-1.5">
              <input
                id="pw-current"
                type={showCurrent ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-black py-2 pl-3.5 pr-11 text-sm text-white focus:border-red-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((v) => !v)}
                className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400 hover:text-white cursor-pointer"
                aria-label="Afficher ou masquer"
              >
                {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="pw-new" className="block text-xs font-medium text-zinc-300">
              Nouveau mot de passe (min. 6 caractères)
            </label>
            <div className="relative mt-1.5">
              <input
                id="pw-new"
                type={showNext ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-black py-2 pl-3.5 pr-11 text-sm text-white focus:border-red-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowNext((v) => !v)}
                className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400 hover:text-white cursor-pointer"
                aria-label="Afficher ou masquer"
              >
                {showNext ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="pw-confirm" className="block text-xs font-medium text-zinc-300">
              Confirmer le nouveau mot de passe
            </label>
            <input
              id="pw-confirm"
              type={showNext ? 'text' : 'password'}
              required
              minLength={6}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-black px-3.5 py-2 text-sm text-white focus:border-red-500 focus:outline-none"
            />
          </div>

          {feedback && (
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                feedback.type === 'ok'
                  ? 'border-emerald-500/35 bg-emerald-950/30 text-emerald-200'
                  : 'border-red-500/35 bg-red-950/30 text-red-200'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-white/10 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-white/5 cursor-pointer"
            >
              Fermer
            </button>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[44px] rounded-xl bg-red-600 px-5 py-2 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-60 cursor-pointer"
            >
              {busy ? 'Enregistrement...' : 'Enregistrer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
