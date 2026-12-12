import {
  Activity,
  AlertTriangle,
  Building2,
  CheckCircle2,
  KeyRound,
  Lock,
  LogOut,
  RefreshCw,
  Shield,
  ShieldAlert,
  Sliders,
  UserPlus,
  Users,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import gabonSuperadminLoungeScene from '../assets/images/gabon_superadmin_lounge_scene_1796891366167.jpg';
import {BrandMark} from '../components/BrandMark';
import {ChangePasswordModal} from '../components/ChangePasswordModal';
import {IdentifierLoginForm} from '../components/IdentifierLoginForm';
import {SuperAdminAdminsTab} from '../components/superadmin/SuperAdminAdminsTab';
import {BarFilter, SuperAdminBarsTab} from '../components/superadmin/SuperAdminBarsTab';
import {SuperAdminPlatformTab} from '../components/superadmin/SuperAdminPlatformTab';
import {SuperAdminStaffTab} from '../components/superadmin/SuperAdminStaffTab';
import {useAuthSession} from '../hooks/useAuthSession';
import {
  formatAccountLabel,
  identifierToAuthEmail,
  sendPasswordResetForIdentifier,
} from '../lib/firebase';
import {DEFAULT_PLATFORM_CONFIG, fetchPlatformConfig} from '../services/mizikiEngine';
import {
  addSuperAdminRecord,
  bootstrapFirstSuperAdmin,
  checkIsSuperAdmin,
  createStaffAccount,
  deleteBarBySuperAdmin,
  deleteStaffAccountRecord,
  isSuperAdminBootstrapped,
  listAdminLogs,
  listAllBarsForSuperAdmin,
  listStaffAccounts,
  listSuperAdmins,
  PRIMARY_SUPERADMIN_EMAIL,
  removeSuperAdminRecord,
  replaceStaffAccountAccess,
  savePlatformConfigBySuperAdmin,
  setBarSuspendedBySuperAdmin,
  toggleBarQueueBySuperAdmin,
  toggleStaffAccountActive,
} from '../services/superAdminService';
import {
  AdminAuditLog,
  AppMode,
  PlatformConfig,
  StaffAccountRecord,
  StaffRole,
  SuperAdminBarOverview,
  SuperAdminRecord,
} from '../types/miziki';

interface SuperAdminViewProps {
  onNavigate: (mode: AppMode, barId: string) => void;
  onExit: () => void;
}

type AdminTab = 'bars' | 'staff' | 'platform' | 'admins';

export const SuperAdminView: React.FC<SuperAdminViewProps> = ({onNavigate, onExit}) => {
  const {
    user,
    authReady,
    authBusy,
    authError,
    isPasswordUser,
    signInWithCredentials,
    registerWithCredentials,
    changeOwnPassword,
    signInGoogle,
    signOutUser,
    clearAuthError,
  } = useAuthSession(false);

  const [showChangePassword, setShowChangePassword] = useState(false);

  const [checkingRole, setCheckingRole] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [bootstrapped, setBootstrapped] = useState<boolean | null>(null);
  const [setupMode, setSetupMode] = useState(false);
  const [setupLabel, setSetupLabel] = useState('SuperAdmin Principal');
  const [setupBusy, setSetupBusy] = useState(false);
  const [setupError, setSetupError] = useState<string | null>(null);

  const [tab, setTab] = useState<AdminTab>('bars');
  const [bars, setBars] = useState<SuperAdminBarOverview[]>([]);
  const [staffAccounts, setStaffAccounts] = useState<StaffAccountRecord[]>([]);
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig>(DEFAULT_PLATFORM_CONFIG);
  const [superAdmins, setSuperAdmins] = useState<SuperAdminRecord[]>([]);
  const [logs, setLogs] = useState<AdminAuditLog[]>([]);
  const [ytQuota, setYtQuota] = useState<{used: number; limit: number; configured: boolean} | null>(
    null
  );

  const [loadingData, setLoadingData] = useState(false);
  const [feedback, setFeedback] = useState<{type: 'ok' | 'err'; text: string} | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [barFilter, setBarFilter] = useState<BarFilter>('all');
  const [confirmDeleteSlug, setConfirmDeleteSlug] = useState<string | null>(null);
  const [busyBarId, setBusyBarId] = useState<string | null>(null);

  const [creatingStaff, setCreatingStaff] = useState(false);
  const [busyStaffUid, setBusyStaffUid] = useState<string | null>(null);

  const [savingConfig, setSavingConfig] = useState(false);

  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminLabel, setNewAdminLabel] = useState('');
  const [addingAdmin, setAddingAdmin] = useState(false);

  useEffect(() => {
    void isSuperAdminBootstrapped().then(setBootstrapped);
  }, []);

  useEffect(() => {
    let active = true;
    if (!authReady) return;
    if (!user || user.isAnonymous) {
      setIsAuthorized(false);
      setCheckingRole(false);
      return;
    }
    setCheckingRole(true);
    void checkIsSuperAdmin(user)
      .then((ok) => {
        if (active) setIsAuthorized(ok);
      })
      .finally(() => {
        if (active) setCheckingRole(false);
      });
    return () => {
      active = false;
    };
  }, [authReady, user]);

  const loadAll = useCallback(async () => {
    if (!isAuthorized) return;
    setLoadingData(true);
    try {
      const [barsList, staffList, cfg, adminsList, logsList] = await Promise.all([
        listAllBarsForSuperAdmin(),
        listStaffAccounts(),
        fetchPlatformConfig(),
        listSuperAdmins(),
        listAdminLogs(),
      ]);
      setBars(barsList);
      setStaffAccounts(staffList);
      setPlatformConfig(cfg);
      setSuperAdmins(adminsList);
      setLogs(logsList);

      try {
        const resp = await fetch('/api/health');
        if (resp.ok) {
          const h = (await resp.json()) as {
            quotaUsedToday?: number;
            quotaLimit?: number;
            youtubeConfigured?: boolean;
          };
          setYtQuota({
            used: h.quotaUsedToday || 0,
            limit: h.quotaLimit || 10000,
            configured: Boolean(h.youtubeConfigured),
          });
        }
      } catch {
        // Static mode without Express backend
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erreur de chargement SuperAdmin.',
      });
    } finally {
      setLoadingData(false);
    }
  }, [isAuthorized]);

  useEffect(() => {
    if (isAuthorized) {
      void loadAll();
    }
  }, [isAuthorized, loadAll]);

  const metrics = useMemo(() => {
    const totalBars = bars.length;
    const suspendedBars = bars.filter((b) => b.bar.suspended).length;
    const activeBars = totalBars - suspendedBars;
    const totalClients = bars.reduce((acc, b) => acc + (b.bar.publicState.connectedClientsCount || 0), 0);
    const totalQueued = bars.reduce((acc, b) => acc + (b.bar.publicState.queueCount || 0), 0);
    const totalPlays = bars.reduce((acc, b) => acc + b.totalPlays, 0);
    return {totalBars, activeBars, suspendedBars, totalClients, totalQueued, totalPlays};
  }, [bars]);

  const filteredBars = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return bars.filter(({bar, ownerEmail}) => {
      if (barFilter === 'active' && bar.suspended) return false;
      if (barFilter === 'suspended' && !bar.suspended) return false;
      if (!term) return true;
      return (
        bar.name.toLowerCase().includes(term) ||
        bar.slug.toLowerCase().includes(term) ||
        ownerEmail.toLowerCase().includes(term) ||
        bar.ownerUid.toLowerCase().includes(term)
      );
    });
  }, [bars, searchTerm, barFilter]);

  const handleToggleSuspend = async (item: SuperAdminBarOverview) => {
    if (!user) return;
    const nextSuspended = !item.bar.suspended;
    setBusyBarId(item.bar.slug);
    setFeedback(null);
    try {
      await setBarSuspendedBySuperAdmin({
        barId: item.bar.slug,
        suspended: nextSuspended,
        actorUid: user.uid,
        actorEmail: user.email || PRIMARY_SUPERADMIN_EMAIL,
      });
      setFeedback({
        type: 'ok',
        text: nextSuspended
          ? `Établissement « ${item.bar.name} » suspendu.`
          : `Établissement « ${item.bar.name} » réactivé.`,
      });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Action impossible.',
      });
    } finally {
      setBusyBarId(null);
    }
  };

  const handleToggleQueue = async (item: SuperAdminBarOverview) => {
    if (!user) return;
    setBusyBarId(item.bar.slug);
    setFeedback(null);
    try {
      await toggleBarQueueBySuperAdmin({
        bar: item.bar,
        actorUid: user.uid,
        actorEmail: user.email || PRIMARY_SUPERADMIN_EMAIL,
      });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Action impossible.',
      });
    } finally {
      setBusyBarId(null);
    }
  };

  const handleDeleteBar = async (slug: string) => {
    if (!user) return;
    setBusyBarId(slug);
    setFeedback(null);
    try {
      await deleteBarBySuperAdmin({
        barId: slug,
        actorUid: user.uid,
        actorEmail: user.email || PRIMARY_SUPERADMIN_EMAIL,
      });
      setConfirmDeleteSlug(null);
      setFeedback({type: 'ok', text: `Établissement « ${slug} » supprimé définitivement.`});
      await loadAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Suppression impossible.',
      });
    } finally {
      setBusyBarId(null);
    }
  };

  const handleSavePlatformConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingConfig(true);
    setFeedback(null);
    try {
      await savePlatformConfigBySuperAdmin({
        config: {
          maintenanceMode: platformConfig.maintenanceMode,
          maintenanceMessage: platformConfig.maintenanceMessage,
          youtubeGloballyEnabled: platformConfig.youtubeGloballyEnabled,
          defaultMaxTrackDurationSec: platformConfig.defaultMaxTrackDurationSec,
          defaultCooldownSec: platformConfig.defaultCooldownSec,
          defaultMaxQueueLength: platformConfig.defaultMaxQueueLength,
          facebookUrl: platformConfig.facebookUrl || '',
          tiktokUrl: platformConfig.tiktokUrl || '',
          youtubeUrl: platformConfig.youtubeUrl || '',
        },
        actorUid: user.uid,
        actorEmail: user.email || PRIMARY_SUPERADMIN_EMAIL,
      });
      setFeedback({type: 'ok', text: 'Configuration plateforme enregistrée.'});
      await loadAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Enregistrement impossible.',
      });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleAddSuperAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setAddingAdmin(true);
    setFeedback(null);
    try {
      await addSuperAdminRecord({
        uid: newAdminUid,
        email: newAdminEmail,
        label: newAdminLabel,
        actorUid: user.uid,
        actorEmail: user.email || PRIMARY_SUPERADMIN_EMAIL,
      });
      setNewAdminUid('');
      setNewAdminEmail('');
      setNewAdminLabel('');
      setFeedback({type: 'ok', text: 'SuperAdmin délégué ajouté avec succès.'});
      await loadAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Ajout impossible.',
      });
    } finally {
      setAddingAdmin(false);
    }
  };

  const handleRemoveSuperAdmin = async (uid: string) => {
    if (!user) return;
    try {
      await removeSuperAdminRecord({
        uid,
        actorUid: user.uid,
        actorEmail: user.email || PRIMARY_SUPERADMIN_EMAIL,
      });
      setFeedback({type: 'ok', text: 'Accès SuperAdmin révoqué.'});
      await loadAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Révocation impossible.',
      });
    }
  };

  const handleCreateStaff = async (params: {
    username: string;
    password: string;
    displayName: string;
    role: StaffRole;
    assignedBarSlug: string;
  }): Promise<boolean> => {
    if (!user) return false;
    setCreatingStaff(true);
    setFeedback(null);
    try {
      const created = await createStaffAccount({
        ...params,
        actorUid: user.uid,
        actorEmail: user.email || PRIMARY_SUPERADMIN_EMAIL,
      });
      setFeedback({
        type: 'ok',
        text: `Compte ${created.role === 'dj' ? 'DJ' : 'Gérant'} « ${created.username} » créé avec succès.`,
      });
      await loadAll();
      return true;
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Création impossible.',
      });
      return false;
    } finally {
      setCreatingStaff(false);
    }
  };

  const handleToggleStaff = async (account: StaffAccountRecord) => {
    if (!user) return;
    setBusyStaffUid(account.uid);
    setFeedback(null);
    try {
      await toggleStaffAccountActive({
        account,
        actorUid: user.uid,
        actorEmail: user.email || PRIMARY_SUPERADMIN_EMAIL,
      });
      setFeedback({
        type: 'ok',
        text: `Compte « ${account.username} » ${account.active ? 'désactivé' : 'réactivé'}.`,
      });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Action impossible.',
      });
    } finally {
      setBusyStaffUid(null);
    }
  };

  const handleDeleteStaff = async (account: StaffAccountRecord) => {
    if (!user) return;
    setBusyStaffUid(account.uid);
    setFeedback(null);
    try {
      await deleteStaffAccountRecord({
        account,
        actorUid: user.uid,
        actorEmail: user.email || PRIMARY_SUPERADMIN_EMAIL,
      });
      setFeedback({
        type: 'ok',
        text: `Accès retiré pour « ${account.username} ».`,
      });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Suppression impossible.',
      });
    } finally {
      setBusyStaffUid(null);
    }
  };

  const handleSendStaffResetEmail = async (account: StaffAccountRecord) => {
    setBusyStaffUid(account.uid);
    setFeedback(null);
    try {
      const res = await sendPasswordResetForIdentifier(account.authEmail);
      setFeedback({
        type: res.ok ? 'ok' : 'err',
        text: res.message,
      });
    } finally {
      setBusyStaffUid(null);
    }
  };

  const handleReplaceStaffAccount = async (params: {
    previousAccount: StaffAccountRecord;
    newUsername: string;
    newPassword: string;
    deactivatePrevious: boolean;
  }): Promise<boolean> => {
    if (!user) return false;
    setBusyStaffUid(params.previousAccount.uid);
    setFeedback(null);
    try {
      const created = await replaceStaffAccountAccess({
        previousAccount: params.previousAccount,
        newUsername: params.newUsername,
        newPassword: params.newPassword,
        deactivatePrevious: params.deactivatePrevious,
        actorUid: user.uid,
        actorEmail: user.email || PRIMARY_SUPERADMIN_EMAIL,
      });
      setFeedback({
        type: 'ok',
        text: `Nouvel accès « ${created.username} » créé pour ${created.assignedBarSlug}${
          params.deactivatePrevious ? ` (ancien accès « ${params.previousAccount.username} » désactivé)` : ''
        }.`,
      });
      await loadAll();
      return true;
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Remplacement impossible.',
      });
      return false;
    } finally {
      setBusyStaffUid(null);
    }
  };

  const handleFirstSuperAdminSetup = async (identifier: string, password: string) => {
    setSetupError(null);
    setSetupBusy(true);
    try {
      const createdUser = await registerWithCredentials(identifier, password);
      if (!createdUser) return;
      await bootstrapFirstSuperAdmin({
        uid: createdUser.uid,
        email: createdUser.email || identifierToAuthEmail(identifier),
        label: setupLabel,
      });
      setBootstrapped(true);
      setIsAuthorized(true);
    } catch (err) {
      setSetupError(err instanceof Error ? err.message : 'Initialisation impossible.');
    } finally {
      setSetupBusy(false);
    }
  };

  // Gate: Auth loading or not signed in
  if (!authReady || checkingRole) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-black text-sm text-zinc-300">
        Vérification des droits SuperAdmin...
      </div>
    );
  }

  if (!user || user.isAnonymous) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#000000] p-4 sm:p-8 text-zinc-100">
        <div className="grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-3xl border border-white/10 bg-[#0A0A0C] shadow-2xl lg:grid-cols-12">
          {/* Left Side: Realistic RL-Miziki Lounge Scene */}
          <div className="relative min-h-[220px] overflow-hidden bg-[#07070A] sm:min-h-[280px] lg:col-span-6 lg:min-h-[600px]">
            <div
              className="absolute inset-0 bg-[radial-gradient(circle_at_35%_30%,rgba(239,68,68,0.18),transparent_60%)]"
              aria-hidden="true"
            />
            <img
              src={gabonSuperadminLoungeScene}
              alt="Scène réelle d’un bar-lounge au Gabon équipé RL-Miziki avec DJ, enceinte, écran TV et clients connectés"
              referrerPolicy="no-referrer"
              loading="eager"
              decoding="async"
              onError={(e) => {
                const img = e.currentTarget;
                if (!img.dataset.fallbackStep) {
                  img.dataset.fallbackStep = '1';
                  img.src = '/src/assets/images/gabon_superadmin_lounge_scene_1796891366167.jpg';
                } else if (img.dataset.fallbackStep === '1') {
                  img.dataset.fallbackStep = '2';
                  img.src = '/assets/aistudio/d819840f-266d-4df4-8874-5f8fd68e4910_8e2fba80.webp';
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
                RL-Services Inc · Exploitation en direct
              </p>
              <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-zinc-200 text-balance">
                Régie audio, écran TV synchronisé et commandes clients réunies dans chaque établissement.
              </p>
            </div>
          </div>

          {/* Right Side: SuperAdmin Identification Modal */}
          <div className="flex flex-col justify-center p-6 sm:p-8 lg:col-span-6 lg:p-10">
            <div className="flex items-center justify-between">
              <BrandMark size="md" />
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-red-500/35 bg-red-600/15 text-red-400">
                <Lock className="h-5 w-5" />
              </span>
            </div>
            <h1 className="mt-5 font-display text-2xl font-bold text-white text-balance">
              Console SuperAdmin
            </h1>
            <p className="mt-1 text-xs font-semibold text-red-400">RL-Services Inc · Accès restreint</p>
            <p className="mt-3 text-sm leading-relaxed text-zinc-300">
              {setupMode
                ? 'Première installation : définissez l’identifiant et le mot de passe du compte SuperAdmin principal.'
                : 'Connectez-vous avec votre identifiant SuperAdmin pour gérer les comptes Gérants/DJ et la plateforme.'}
            </p>

            {setupMode ? (
              <div className="mt-5 space-y-4">
                <div>
                  <label htmlFor="superadmin-label" className="block text-xs font-medium text-zinc-300">
                    Nom affiché
                  </label>
                  <input
                    id="superadmin-label"
                    type="text"
                    value={setupLabel}
                    onChange={(e) => setSetupLabel(e.target.value)}
                    className="mt-1.5 min-h-[46px] w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
                  />
                </div>
                <IdentifierLoginForm
                  submitLabel="Créer le SuperAdmin"
                  identifierPlaceholder="Ex : superadmin ou votre email"
                  passwordPlaceholder="Choisissez un mot de passe (min. 6)"
                  busy={authBusy || setupBusy}
                  error={setupError || authError}
                  allowRecovery={false}
                  onSubmit={handleFirstSuperAdminSetup}
                  onOptionalGoogle={signInGoogle}
                  googleLabel="Ou activer directement avec Google"
                />
              </div>
            ) : (
              <div className="mt-5">
                <IdentifierLoginForm
                  submitLabel="Déverrouiller la console"
                  identifierPlaceholder="Identifiant ou e-mail SuperAdmin"
                  busy={authBusy}
                  error={authError}
                  onSubmit={async (identifier, password) => {
                    await signInWithCredentials(identifier, password);
                  }}
                  onOptionalGoogle={signInGoogle}
                  googleLabel="Ou déverrouiller avec Google"
                />
              </div>
            )}

            {bootstrapped === false && (
              <button
                type="button"
                onClick={() => {
                  clearAuthError();
                  setSetupError(null);
                  setSetupMode((v) => !v);
                }}
                className="mt-4 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-red-500/35 bg-red-600/10 px-4 py-2 text-xs font-semibold text-red-200 hover:bg-red-600/20 cursor-pointer"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>
                  {setupMode
                    ? 'J’ai déjà un compte SuperAdmin'
                    : 'Première installation : Créer le compte SuperAdmin'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onExit}
              className="mt-3 min-h-[42px] w-full rounded-xl border border-white/15 py-2.5 text-xs font-medium text-zinc-300 hover:bg-white/5 cursor-pointer"
            >
              Retour à l’accueil
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-black p-6 text-zinc-100">
        <div
          className={`w-full max-w-md rounded-2xl border bg-[#0A0A0C] p-8 text-center ${
            bootstrapped === false ? 'border-red-500/40' : 'border-red-600/40'
          }`}
        >
          {bootstrapped === false ? (
            <>
              <Shield className="mx-auto h-11 w-11 text-red-500" />
              <h1 className="mt-4 font-display text-xl font-bold text-white">
                Activer le SuperAdmin principal
              </h1>
              <p className="mt-2 text-sm text-zinc-300">
                Vous êtes connecté avec{' '}
                <span className="font-mono text-red-300">
                  {formatAccountLabel(user.email) || user.uid}
                </span>
                . Activez ce compte pour gérer vos réseaux sociaux et vos salles.
              </p>
              <div className="mt-4 text-left">
                <label
                  htmlFor="superadmin-google-label"
                  className="block text-xs font-medium text-zinc-400"
                >
                  Nom affiché
                </label>
                <input
                  id="superadmin-google-label"
                  type="text"
                  value={setupLabel}
                  onChange={(e) => setSetupLabel(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-black px-3.5 py-2 text-sm text-white focus:border-red-500 focus:outline-none"
                />
              </div>
              <button
                type="button"
                disabled={setupBusy}
                onClick={() => {
                  setSetupBusy(true);
                  setSetupError(null);
                  void bootstrapFirstSuperAdmin({
                    uid: user.uid,
                    email: user.email || `${user.uid}@rl-miziki.app`,
                    label: setupLabel,
                  })
                    .then(() => {
                      setBootstrapped(true);
                      setIsAuthorized(true);
                    })
                    .catch((err) => {
                      setSetupError(
                        err instanceof Error ? err.message : 'Erreur d’initialisation.'
                      );
                    })
                    .finally(() => setSetupBusy(false));
                }}
                className="mt-5 min-h-[46px] w-full rounded-xl bg-red-600 py-2.5 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-60 cursor-pointer"
              >
                {setupBusy ? 'Activation...' : 'Activer ce compte comme premier SuperAdmin'}
              </button>
            </>
          ) : (
            <>
              <ShieldAlert className="mx-auto h-11 w-11 text-red-500" />
              <h1 className="mt-4 font-display text-xl font-bold text-white">Accès refusé</h1>
              <p className="mt-2 text-sm text-zinc-300">
                Le compte{' '}
                <span className="font-mono text-red-300">
                  {formatAccountLabel(user.email) || user.uid}
                </span>{' '}
                ne dispose pas des privilèges SuperAdmin RL-Services Inc.
              </p>
            </>
          )}

          {setupError && <p className="mt-3 text-xs text-red-300">{setupError}</p>}

          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="w-full rounded-xl bg-white/10 py-2.5 text-xs font-semibold text-white hover:bg-white/15 cursor-pointer"
            >
              Changer d’identifiant
            </button>
            <button
              type="button"
              onClick={onExit}
              className="w-full rounded-xl border border-white/15 py-2.5 text-xs text-zinc-300 hover:bg-white/5 cursor-pointer"
            >
              Retour à l’accueil
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-zinc-100">
      <header className="border-b border-white/10 bg-black">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <button type="button" onClick={onExit} className="cursor-pointer">
              <BrandMark size="md" />
            </button>
            <span className="h-6 w-px bg-white/15" aria-hidden="true" />
            <div>
              <div className="flex items-center gap-1.5">
                <Shield className="h-4 w-4 text-red-500" />
                <span className="font-display text-sm font-bold text-white">
                  SuperAdmin RL-Services Inc
                </span>
              </div>
              <p className="font-mono text-[11px] text-zinc-400">
                {formatAccountLabel(user.email)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isPasswordUser && (
              <button
                type="button"
                onClick={() => setShowChangePassword(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0A0A0C] px-3 py-2 text-xs font-medium text-zinc-200 hover:border-red-500/40 whitespace-nowrap cursor-pointer"
              >
                <KeyRound className="h-3.5 w-3.5 text-red-400" />
                <span>Mot de passe</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void loadAll()}
              disabled={loadingData}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0A0A0C] px-3 py-2 text-xs font-medium text-zinc-200 hover:border-red-500/40 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              <span>Actualiser</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('workspace', '')}
              className="rounded-lg border border-white/15 bg-[#0A0A0C] px-3 py-2 text-xs font-medium text-zinc-200 hover:border-red-500/40 whitespace-nowrap cursor-pointer"
            >
              Espace Gérant
            </button>
            <button
              type="button"
              onClick={onExit}
              className="rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-white/5 whitespace-nowrap cursor-pointer"
            >
              Accueil SaaS
            </button>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-500 whitespace-nowrap cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Déconnexion</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        {/* Global KPIs */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Établissements SaaS</span>
              <Building2 className="h-4 w-4 text-red-500" />
            </div>
            <p className="mt-2 font-mono text-3xl font-bold text-white tabular-nums">
              {metrics.totalBars}
            </p>
            <p className="mt-1 text-xs text-zinc-400">
              {metrics.activeBars} actifs · {metrics.suspendedBars} suspendus
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Clients en salle</span>
              <Users className="h-4 w-4 text-red-500" />
            </div>
            <p className="mt-2 font-mono text-3xl font-bold text-white tabular-nums">
              {metrics.totalClients}
            </p>
            <p className="mt-1 text-xs text-zinc-400">
              {metrics.totalQueued} titres en file d’attente
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Passages cumulés</span>
              <Activity className="h-4 w-4 text-red-500" />
            </div>
            <p className="mt-2 font-mono text-3xl font-bold text-white tabular-nums">
              {metrics.totalPlays}
            </p>
            <p className="mt-1 text-xs text-zinc-400">Toutes régies confondues</p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Quota YouTube / jour</span>
              <Sliders className="h-4 w-4 text-red-500" />
            </div>
            <p className="mt-2 font-mono text-3xl font-bold text-white tabular-nums">
              {ytQuota ? `${ytQuota.used}` : '—'}
            </p>
            <p className="mt-1 text-xs text-zinc-400">
              {ytQuota
                ? `sur ${ytQuota.limit} unités (${ytQuota.configured ? 'Clé active' : 'Clé manquante'})`
                : 'Mode statique / serveur local'}
            </p>
          </div>
        </section>

        {/* Navigation Tabs */}
        <div className="mt-8 flex flex-wrap items-center gap-2 border-b border-white/10 pb-4">
          <button
            type="button"
            onClick={() => setTab('bars')}
            className={`rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer ${
              tab === 'bars'
                ? 'bg-red-600 text-white'
                : 'border border-white/10 bg-[#0A0A0C] text-zinc-300 hover:text-white'
            }`}
          >
            Établissements ({bars.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('staff')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer ${
              tab === 'staff'
                ? 'bg-red-600 text-white'
                : 'border border-white/10 bg-[#0A0A0C] text-zinc-300 hover:text-white'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Comptes Gérants & DJ ({staffAccounts.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('platform')}
            className={`rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer ${
              tab === 'platform'
                ? 'bg-red-600 text-white'
                : 'border border-white/10 bg-[#0A0A0C] text-zinc-300 hover:text-white'
            }`}
          >
            Plateforme & Défauts
          </button>
          <button
            type="button"
            onClick={() => setTab('admins')}
            className={`rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer ${
              tab === 'admins'
                ? 'bg-red-600 text-white'
                : 'border border-white/10 bg-[#0A0A0C] text-zinc-300 hover:text-white'
            }`}
          >
            SuperAdmins & Journal ({logs.length})
          </button>
        </div>

        {feedback && (
          <div
            className={`mt-5 flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-medium ${
              feedback.type === 'ok'
                ? 'border-emerald-500/35 bg-emerald-950/30 text-emerald-200'
                : 'border-red-500/35 bg-red-950/30 text-red-200'
            }`}
          >
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* TAB 1: Establishments */}
        {tab === 'bars' && (
          <SuperAdminBarsTab
            bars={filteredBars}
            searchTerm={searchTerm}
            barFilter={barFilter}
            busyBarId={busyBarId}
            confirmDeleteSlug={confirmDeleteSlug}
            onSearchTermChange={setSearchTerm}
            onBarFilterChange={setBarFilter}
            onSetConfirmDeleteSlug={setConfirmDeleteSlug}
            onNavigate={onNavigate}
            onToggleQueue={handleToggleQueue}
            onToggleSuspend={handleToggleSuspend}
            onDeleteBar={handleDeleteBar}
          />
        )}

        {/* TAB 2: Staff Accounts (Gérants & DJ) */}
        {tab === 'staff' && (
          <SuperAdminStaffTab
            staffAccounts={staffAccounts}
            bars={bars.map((b) => b.bar)}
            busyUid={busyStaffUid}
            creating={creatingStaff}
            onCreateAccount={handleCreateStaff}
            onToggleActive={handleToggleStaff}
            onDeleteAccount={handleDeleteStaff}
            onSendResetEmail={handleSendStaffResetEmail}
            onReplaceAccount={handleReplaceStaffAccount}
          />
        )}

        {/* TAB 3: Platform Config */}
        {tab === 'platform' && (
          <SuperAdminPlatformTab
            platformConfig={platformConfig}
            savingConfig={savingConfig}
            onChange={setPlatformConfig}
            onSubmit={handleSavePlatformConfig}
          />
        )}

        {/* TAB 3: SuperAdmins & Audit Logs */}
        {tab === 'admins' && (
          <SuperAdminAdminsTab
            currentUserUid={user.uid}
            currentUserEmail={formatAccountLabel(user.email) || user.uid}
            superAdmins={superAdmins}
            logs={logs}
            newAdminUid={newAdminUid}
            newAdminEmail={newAdminEmail}
            newAdminLabel={newAdminLabel}
            addingAdmin={addingAdmin}
            onNewAdminUidChange={setNewAdminUid}
            onNewAdminEmailChange={setNewAdminEmail}
            onNewAdminLabelChange={setNewAdminLabel}
            onAddSuperAdmin={handleAddSuperAdmin}
            onRemoveSuperAdmin={handleRemoveSuperAdmin}
          />
        )}
      </main>

      <footer className="mx-auto mt-12 flex max-w-7xl flex-wrap items-center justify-between gap-4 border-t border-white/10 px-6 py-6 text-xs text-zinc-500">
        <span>RL-Miziki · Console SuperAdmin</span>
        <span>Application conçue par RL-Services Inc</span>
      </footer>

      {showChangePassword && user && (
        <ChangePasswordModal
          accountLabel={formatAccountLabel(user.email)}
          onChangePassword={changeOwnPassword}
          onClose={() => setShowChangePassword(false)}
        />
      )}
    </div>
  );
};
