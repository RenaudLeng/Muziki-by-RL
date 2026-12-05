import {
  Activity,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Lock,
  LogOut,
  RefreshCw,
  Shield,
  ShieldAlert,
  Sliders,
  Users,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {BrandMark} from '../components/BrandMark';
import {SuperAdminAdminsTab} from '../components/superadmin/SuperAdminAdminsTab';
import {BarFilter, SuperAdminBarsTab} from '../components/superadmin/SuperAdminBarsTab';
import {SuperAdminPlatformTab} from '../components/superadmin/SuperAdminPlatformTab';
import {useAuthSession} from '../hooks/useAuthSession';
import {DEFAULT_PLATFORM_CONFIG, fetchPlatformConfig} from '../services/mizikiEngine';
import {
  addSuperAdminRecord,
  checkIsSuperAdmin,
  deleteBarBySuperAdmin,
  listAdminLogs,
  listAllBarsForSuperAdmin,
  listSuperAdmins,
  PRIMARY_SUPERADMIN_EMAIL,
  removeSuperAdminRecord,
  savePlatformConfigBySuperAdmin,
  setBarSuspendedBySuperAdmin,
  toggleBarQueueBySuperAdmin,
} from '../services/superAdminService';
import {
  AdminAuditLog,
  AppMode,
  PlatformConfig,
  SuperAdminBarOverview,
  SuperAdminRecord,
} from '../types/miziki';

interface SuperAdminViewProps {
  onNavigate: (mode: AppMode, barId: string) => void;
  onExit: () => void;
}

type AdminTab = 'bars' | 'platform' | 'admins';

export const SuperAdminView: React.FC<SuperAdminViewProps> = ({onNavigate, onExit}) => {
  const {user, authReady, authError, signInGoogle, signOutUser} = useAuthSession(false);

  const [checkingRole, setCheckingRole] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(false);

  const [tab, setTab] = useState<AdminTab>('bars');
  const [bars, setBars] = useState<SuperAdminBarOverview[]>([]);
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

  const [savingConfig, setSavingConfig] = useState(false);

  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminLabel, setNewAdminLabel] = useState('');
  const [addingAdmin, setAddingAdmin] = useState(false);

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
      const [barsList, cfg, adminsList, logsList] = await Promise.all([
        listAllBarsForSuperAdmin(),
        fetchPlatformConfig(),
        listSuperAdmins(),
        listAdminLogs(),
      ]);
      setBars(barsList);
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
      <div className="flex min-h-screen flex-col items-center justify-center bg-black p-6 text-zinc-100">
        <div className="w-full max-w-md rounded-2xl border border-red-600/35 bg-[#0A0A0C] p-8 shadow-2xl">
          <div className="flex items-center justify-between">
            <BrandMark size="md" />
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-red-500/35 bg-red-600/15 text-red-400">
              <Lock className="h-5 w-5" />
            </span>
          </div>
          <h1 className="mt-5 font-display text-2xl font-bold text-white">
            Console SuperAdmin
          </h1>
          <p className="mt-1 text-xs font-semibold text-red-400">RL-Services Inc · Accès restreint</p>
          <p className="mt-4 text-sm leading-relaxed text-zinc-300">
            Authentifiez-vous avec le compte administrateur autorisé pour superviser l’ensemble des établissements, les quotas et les paramètres globaux de RL-Miziki.
          </p>

          {authError && (
            <div className="mt-4 rounded-xl border border-red-500/35 bg-red-950/30 p-3 text-xs text-red-200">
              {authError}
            </div>
          )}

          <div className="mt-6 flex flex-col gap-3">
            <button
              type="button"
              onClick={() => void signInGoogle()}
              className="w-full rounded-xl bg-red-600 py-3 text-sm font-semibold text-white hover:bg-red-500 cursor-pointer"
            >
              Déverrouiller avec Google
            </button>
            <button
              type="button"
              onClick={onExit}
              className="w-full rounded-xl border border-white/15 py-2.5 text-xs font-medium text-zinc-300 hover:bg-white/5 cursor-pointer"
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
        <div className="w-full max-w-md rounded-2xl border border-red-600/40 bg-[#0A0A0C] p-8 text-center">
          <ShieldAlert className="mx-auto h-11 w-11 text-red-500" />
          <h1 className="mt-4 font-display text-xl font-bold text-white">Accès refusé</h1>
          <p className="mt-2 text-sm text-zinc-300">
            Le compte <span className="font-mono text-red-300">{user.email}</span> ne dispose pas des privilèges SuperAdmin RL-Services Inc.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => void signInGoogle()}
              className="w-full rounded-xl bg-red-600 py-2.5 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
            >
              Changer de compte Google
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
              <p className="font-mono text-[11px] text-zinc-400">{user.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadAll()}
              disabled={loadingData}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0A0A0C] px-3 py-2 text-xs font-medium text-zinc-200 hover:border-red-500/40 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              <span>Actualiser</span>
            </button>
            <button
              type="button"
              onClick={onExit}
              className="rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-white/5 cursor-pointer"
            >
              Accueil SaaS
            </button>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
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

        {/* TAB 2: Platform Config */}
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
    </div>
  );
};
