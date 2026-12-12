import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Power,
  RefreshCw,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import React, {useState} from 'react';
import {isSyntheticAuthEmail} from '../../lib/firebase';
import {DEFAULT_VENUE_SLUG} from '../../services/mizikiEngine';
import {BarDocument, StaffAccountRecord, StaffRole} from '../../types/miziki';

interface SuperAdminStaffTabProps {
  staffAccounts: StaffAccountRecord[];
  bars: BarDocument[];
  busyUid: string | null;
  creating: boolean;
  onCreateAccount: (params: {
    username: string;
    password: string;
    displayName: string;
    role: StaffRole;
    assignedBarSlug: string;
  }) => Promise<boolean>;
  onToggleActive: (account: StaffAccountRecord) => Promise<void>;
  onDeleteAccount: (account: StaffAccountRecord) => Promise<void>;
  onSendResetEmail?: (account: StaffAccountRecord) => Promise<void>;
  onReplaceAccount?: (params: {
    previousAccount: StaffAccountRecord;
    newUsername: string;
    newPassword: string;
    deactivatePrevious: boolean;
  }) => Promise<boolean>;
}

export const SuperAdminStaffTab: React.FC<SuperAdminStaffTabProps> = ({
  staffAccounts,
  bars,
  busyUid,
  creating,
  onCreateAccount,
  onToggleActive,
  onDeleteAccount,
  onSendResetEmail,
  onReplaceAccount,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<StaffRole>('manager');
  const [assignedBarSlug, setAssignedBarSlug] = useState(DEFAULT_VENUE_SLUG);
  const [copiedUid, setCopiedUid] = useState<string | null>(null);
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);

  const [recoveryUid, setRecoveryUid] = useState<string | null>(null);
  const [replaceUsername, setReplaceUsername] = useState('');
  const [replacePassword, setReplacePassword] = useState('');
  const [showReplacePassword, setShowReplacePassword] = useState(false);
  const [deactivateOld, setDeactivateOld] = useState(true);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onCreateAccount({
      username,
      password,
      displayName,
      role,
      assignedBarSlug,
    });
    if (ok) {
      setUsername('');
      setPassword('');
      setDisplayName('');
      setRole('manager');
    }
  };

  const handleCopyUsername = async (account: StaffAccountRecord) => {
    try {
      await navigator.clipboard.writeText(account.username);
      setCopiedUid(account.uid);
      setTimeout(() => setCopiedUid(null), 1800);
    } catch {
      /* ignore clipboard error */
    }
  };

  const openRecoveryPanel = (acc: StaffAccountRecord) => {
    if (recoveryUid === acc.uid) {
      setRecoveryUid(null);
      return;
    }
    const baseName = acc.username.includes('@')
      ? acc.username.split('@')[0]
      : acc.username.replace(/-\d+$/, '');
    const suffixMatch = acc.username.match(/-(\d+)$/);
    const nextNum = suffixMatch ? Number(suffixMatch[1]) + 1 : 2;
    setRecoveryUid(acc.uid);
    setReplaceUsername(`${baseName}-${nextNum}`);
    setReplacePassword('');
    setShowReplacePassword(false);
    setDeactivateOld(true);
  };

  const handleReplaceSubmit = async (e: React.FormEvent, acc: StaffAccountRecord) => {
    e.preventDefault();
    if (!onReplaceAccount) return;
    const ok = await onReplaceAccount({
      previousAccount: acc,
      newUsername: replaceUsername,
      newPassword: replacePassword,
      deactivatePrevious: deactivateOld,
    });
    if (ok) {
      setRecoveryUid(null);
      setReplaceUsername('');
      setReplacePassword('');
    }
  };

  const venueOptions = bars.length > 0
    ? bars
    : [{slug: DEFAULT_VENUE_SLUG, name: 'Établissement principal'} as BarDocument];

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-12">
      {/* Create Staff Form */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-6 lg:col-span-5"
      >
        <div className="flex items-center gap-2.5">
          <UserPlus className="h-5 w-5 text-red-500" />
          <h2 className="font-display text-lg font-bold text-white">
            Créer un accès Gérant / DJ
          </h2>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
          Créez un identifiant court ou utilisez une vraie adresse e-mail. Aucun compte Google n’est requis pour le gérant ou le DJ.
        </p>

        <div className="mt-5 space-y-4">
          <div>
            <label htmlFor="staff-role" className="block text-xs font-medium text-zinc-300">
              Rôle
            </label>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRole('manager')}
                className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${
                  role === 'manager'
                    ? 'border-red-500 bg-red-600/20 text-white'
                    : 'border-white/10 bg-black text-zinc-400 hover:text-white'
                }`}
              >
                Gérant
              </button>
              <button
                type="button"
                onClick={() => setRole('dj')}
                className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${
                  role === 'dj'
                    ? 'border-red-500 bg-red-600/20 text-white'
                    : 'border-white/10 bg-black text-zinc-400 hover:text-white'
                }`}
              >
                DJ / Régie
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="staff-username" className="block text-xs font-medium text-zinc-300">
              Identifiant court ou adresse e-mail
            </label>
            <input
              id="staff-username"
              type="text"
              required
              minLength={2}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Ex : gerant-mbolo ou patron@bar.com"
              className="mt-1.5 min-h-[46px] w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
            />
            <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-400">
              Avec une adresse e-mail réelle, l’utilisateur peut réinitialiser son mot de passe seul par mail.
            </p>
          </div>

          <div>
            <label htmlFor="staff-password" className="block text-xs font-medium text-zinc-300">
              Mot de passe (min. 6 caractères)
            </label>
            <div className="relative mt-1.5">
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                id="staff-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mot de passe provisoire"
                className="min-h-[46px] w-full rounded-xl border border-white/15 bg-black py-2.5 pl-10 pr-11 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400 hover:text-white cursor-pointer"
                aria-label={showPassword ? 'Masquer' : 'Afficher'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="staff-display-name" className="block text-xs font-medium text-zinc-300">
              Nom affiché (optionnel)
            </label>
            <input
              id="staff-display-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Ex : Marc (Gérant)"
              className="mt-1.5 min-h-[46px] w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="staff-venue" className="block text-xs font-medium text-zinc-300">
              Établissement assigné
            </label>
            <select
              id="staff-venue"
              value={assignedBarSlug}
              onChange={(e) => setAssignedBarSlug(e.target.value)}
              className="mt-1.5 min-h-[46px] w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
            >
              {venueOptions.map((b) => (
                <option key={b.slug} value={b.slug}>
                  {b.name} ({b.slug})
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={creating}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-60 cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
            <span>{creating ? 'Création en cours...' : 'Créer ce compte'}</span>
          </button>
        </div>
      </form>

      {/* Staff List */}
      <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-6 lg:col-span-7">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Users className="h-5 w-5 text-red-500" />
            <h2 className="font-display text-lg font-bold text-white">
              Comptes créés ({staffAccounts.length})
            </h2>
          </div>
        </div>

        {staffAccounts.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-white/10 px-4 py-10 text-center text-sm text-zinc-400">
            Aucun compte gérant ou DJ créé pour le moment. Utilisez le formulaire à gauche pour en créer un.
          </div>
        ) : (
          <div className="mt-5 divide-y divide-white/10">
            {staffAccounts.map((acc) => {
              const isBusy = busyUid === acc.uid;
              const isSynthetic = isSyntheticAuthEmail(acc.authEmail);
              const isRecovering = recoveryUid === acc.uid;
              return (
                <div key={acc.uid} className="py-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-semibold text-white">{acc.displayName}</p>
                        <span className="rounded-md border border-white/10 bg-black px-2 py-0.5 text-[11px] font-semibold text-zinc-300">
                          {acc.role === 'dj' ? 'DJ' : 'Gérant'}
                        </span>
                        <span
                          className={`text-[11px] font-semibold ${
                            acc.active ? 'text-emerald-400' : 'text-red-400'
                          }`}
                        >
                          {acc.active ? '· Actif' : '· Désactivé'}
                        </span>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                        <span>
                          Identifiant :{' '}
                          <code className="font-mono text-zinc-200">{acc.username}</code>
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopyUsername(acc)}
                          className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-white/10 px-2 py-0.5 text-[11px] text-zinc-300 hover:text-white cursor-pointer"
                        >
                          {copiedUid === acc.uid ? (
                            <Check className="h-3 w-3 text-emerald-400" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          <span>{copiedUid === acc.uid ? 'Copié' : 'Copier'}</span>
                        </button>
                        <span className="text-zinc-500">· Salle : {acc.assignedBarSlug}</span>
                        <span className="text-zinc-500">
                          · {isSynthetic ? 'Identifiant sans e-mail' : 'E-mail réel'}
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {(onReplaceAccount || onSendResetEmail) && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => openRecoveryPanel(acc)}
                          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium disabled:opacity-50 cursor-pointer ${
                            isRecovering
                              ? 'border-red-500 bg-red-600/20 text-white'
                              : 'border-white/15 bg-black text-zinc-200 hover:border-red-500/40 hover:text-white'
                          }`}
                        >
                          <KeyRound className="h-3.5 w-3.5 text-red-400" />
                          <span>Accès oublié</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void onToggleActive(acc)}
                        className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium disabled:opacity-50 cursor-pointer ${
                          acc.active
                            ? 'border-amber-500/35 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
                            : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
                        }`}
                      >
                        <Power className="h-3.5 w-3.5" />
                        <span>{acc.active ? 'Désactiver' : 'Réactiver'}</span>
                      </button>

                      {confirmDeleteUid === acc.uid ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setConfirmDeleteUid(null);
                              void onDeleteAccount(acc);
                            }}
                            className="min-h-[40px] rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
                          >
                            Confirmer
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteUid(null)}
                            className="min-h-[40px] rounded-xl border border-white/10 px-2.5 py-1.5 text-xs text-zinc-300 cursor-pointer"
                          >
                            Annuler
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteUid(acc.uid)}
                          className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-red-500/30 px-3 py-1.5 text-xs font-medium text-red-300 hover:bg-red-500/15 disabled:opacity-50 cursor-pointer"
                          title="Révoquer l’accès"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Retirer</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {isRecovering && (
                    <div className="mt-3 rounded-xl border border-white/15 bg-black p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-white">
                          Dépannage · Mot de passe ou identifiant oublié pour « {acc.username} »
                        </p>
                        {!isSynthetic && onSendResetEmail && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void onSendResetEmail(acc)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-600/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-600/25 disabled:opacity-50 cursor-pointer"
                          >
                            <Mail className="h-3.5 w-3.5" />
                            <span>Envoyer lien e-mail ({acc.authEmail})</span>
                          </button>
                        )}
                      </div>

                      <p className="text-[11px] leading-relaxed text-zinc-400">
                        {isSynthetic
                          ? `Cet identifiant court n’ayant pas de boîte mail, créez un nouvel accès ci-dessous pour la salle « ${acc.assignedBarSlug} ». Toutes les musiques, QR codes et réglages de l’établissement sont conservés.`
                          : `Si le gérant n’a plus accès à son e-mail, vous pouvez aussi lui générer un nouvel accès ci-dessous pour « ${acc.assignedBarSlug} ».`}
                      </p>

                      {onReplaceAccount && (
                        <form
                          onSubmit={(e) => void handleReplaceSubmit(e, acc)}
                          className="grid gap-3 sm:grid-cols-2"
                        >
                          <div>
                            <label className="block text-[11px] font-medium text-zinc-300">
                              Nouvel identifiant ou e-mail
                            </label>
                            <input
                              type="text"
                              required
                              minLength={2}
                              value={replaceUsername}
                              onChange={(e) => setReplaceUsername(e.target.value)}
                              className="mt-1 min-h-[42px] w-full rounded-xl border border-white/15 bg-[#0A0A0C] px-3 py-2 text-xs text-white focus:border-red-500 focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-medium text-zinc-300">
                              Nouveau mot de passe (min. 6)
                            </label>
                            <div className="relative mt-1">
                              <input
                                type={showReplacePassword ? 'text' : 'password'}
                                required
                                minLength={6}
                                value={replacePassword}
                                onChange={(e) => setReplacePassword(e.target.value)}
                                placeholder="Nouveau mot de passe"
                                className="min-h-[42px] w-full rounded-xl border border-white/15 bg-[#0A0A0C] py-2 pl-3 pr-10 text-xs text-white focus:border-red-500 focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => setShowReplacePassword((v) => !v)}
                                className="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400 hover:text-white cursor-pointer"
                                aria-label="Afficher ou masquer"
                              >
                                {showReplacePassword ? (
                                  <EyeOff className="h-3.5 w-3.5" />
                                ) : (
                                  <Eye className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </div>
                          </div>

                          {acc.active && (
                            <label className="flex items-center gap-2 text-xs text-zinc-300 sm:col-span-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={deactivateOld}
                                onChange={(e) => setDeactivateOld(e.target.checked)}
                                className="h-4 w-4 rounded border-white/20 bg-black accent-red-600"
                              />
                              <span>Désactiver automatiquement l’ancien accès ({acc.username})</span>
                            </label>
                          )}

                          <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
                            <button
                              type="submit"
                              disabled={isBusy}
                              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-60 cursor-pointer"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              <span>{isBusy ? 'Création...' : 'Remplacer l’accès'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setRecoveryUid(null)}
                              className="min-h-[40px] rounded-xl border border-white/10 px-3.5 py-2 text-xs text-zinc-300 hover:bg-white/5 cursor-pointer"
                            >
                              Fermer
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
