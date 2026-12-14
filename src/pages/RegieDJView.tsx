import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  ExternalLink,
  HardDrive,
  KeyRound,
  LogOut,
  MonitorPlay,
  QrCode,
  Radio,
  Settings,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {BrandMark} from '../components/BrandMark';
import {ChangePasswordModal} from '../components/ChangePasswordModal';
import {LiveBarBadge} from '../components/LiveBarBadge';
import {PWAInstallButton} from '../components/PWAInstallButton';
import {QRCodeModal} from '../components/QRCodeModal';
import {TvLaunchModal} from '../components/TvLaunchModal';
import {EveningSummaryModal} from '../components/regie/EveningSummaryModal';
import {RegieAnalyticsSection} from '../components/regie/RegieAnalyticsSection';
import {RegieAuthGate, RegieBarSetupScreen} from '../components/regie/RegieBarSetupScreen';
import {RegieConsoleSection} from '../components/regie/RegieConsoleSection';
import {RegieDynamicToolsSection} from '../components/regie/RegieDynamicToolsSection';
import {RegieLibrarySection} from '../components/regie/RegieLibrarySection';
import {RegiePlayerDeck} from '../components/regie/RegiePlayerDeck';
import {RegieRemoteModal} from '../components/regie/RegieRemoteModal';
import {RegieSettingsSection} from '../components/regie/RegieSettingsSection';
import {UnexpectedStateScreen} from '../components/UnexpectedStateScreen';
import {VenueLoadingScreen} from '../components/VenueLoadingScreen';
import {useAuthSession} from '../hooks/useAuthSession';
import {useBarRegieSync} from '../hooks/useBarSync';
import {useWakeLock} from '../hooks/useWakeLock';
import {
  FIRESTORE_DATABASE_ID,
  formatAccountLabel,
  getFirebaseAuthHeaders,
} from '../lib/firebase';
import {
  ensureAudioNormalizerActive,
  tryAttachAudioNormalizer,
} from '../services/audioNormalizer';
import {getDemoAudioObjectUrl} from '../services/demoAudioSynth';
import {
  deleteLocalAudioRecord,
  extractAudioDuration,
  getLocalAudioRecord,
  listStoredAudioIdsForBar,
  parseTrackFilename,
  saveLocalAudioRecord,
} from '../services/localAudioStore';
import {
  advancePlayback,
  batchUpdateLocalTracks,
  closeEveningSession,
  computeElapsedSec,
  createOrOpenBar,
  DEFAULT_BAR_CONFIG,
  DEFAULT_VENUE_NAME,
  DEFAULT_VENUE_SLUG,
  fetchBarBySlug,
  findBlockedKeywordMatch,
  listOwnerBars,
  removeLocalTrackMeta,
  sanitizeBarSlug,
  syncLocalTrackMeta,
  toggleTrackPlayPause,
  updateBarConfiguration,
  updateConnectedClientsCount,
} from '../services/mizikiEngine';
import {
  acceptAllPendingRequests,
  acceptRequestToQueue,
  rejectRequest,
  sortQueueByLikes,
} from '../services/regieQueueService';
import {checkIsSuperAdmin, fetchStaffAccount} from '../services/superAdminService';
import {
  buildEveningSummaryReport,
  EveningProfilePreset,
  getActiveScheduleSlot,
  getDjBeepEnabled,
  getTvShowDedications,
  playDjNewRequestBeep,
  saveBarLogo,
  saveBarTvTheme,
  sendDjHeartbeat,
  setDjBeepEnabled,
  setTvShowDedications,
} from '../services/venueExtensionsService';
import {
  BarConfiguration,
  BarDocument,
  EveningSummaryReport,
  LocalTrackMetaDocument,
  StaffAccountRecord,
  TrackRequestDocument,
  TvThemeId,
} from '../types/miziki';

interface RegieDJViewProps {
  barId: string;
  onSelectBar: (barId: string) => void;
  onOpenTV: (barId: string) => void;
  onOpenClient: (barId: string) => void;
  onExit: () => void;
  onGoHome?: () => void;
}

type RegieSection = 'console' | 'library' | 'dynamic' | 'settings' | 'analytics';

export const RegieDJView: React.FC<RegieDJViewProps> = ({
  barId,
  onSelectBar,
  onOpenTV,
  onOpenClient,
  onExit,
  onGoHome,
}) => {
  const {
    user,
    authReady,
    authBusy,
    authError,
    firebaseOnline,
    isPasswordUser,
    signInWithCredentials,
    changeOwnPassword,
    signInGoogle,
    signOutUser,
  } = useAuthSession(false);

  const [staffAccount, setStaffAccount] = useState<StaffAccountRecord | null>(null);
  const [staffLoaded, setStaffLoaded] = useState(false);
  const [isSuperAdminUser, setIsSuperAdminUser] = useState(false);

  const {
    bar,
    loading,
    requests,
    queue,
    localLibrary,
    ambientTracks,
    history,
    stats,
    activePresenceCount,
    promos,
    duel,
    schedule,
    spotlight,
    tvTheme,
    setTvTheme,
    barLogoUrl,
    setBarLogoUrl,
    priorityPasses,
    menu,
    setRelayMenu,
    quiz,
    setRelayQuiz,
    social,
    setRelaySocial,
    tvBackup,
    setRelayTvBackup,
    syncConnected,
  } = useBarRegieSync(
    barId,
    user && !user.isAnonymous ? user.uid : null,
    staffAccount?.active ? staffAccount.assignedBarSlug : null,
    isSuperAdminUser
  );

  const [section, setSection] = useState<RegieSection>('console');
  const [ownerBars, setOwnerBars] = useState<BarDocument[]>([]);
  const [ownerBarsLoaded, setOwnerBarsLoaded] = useState(false);
  const [newBarName, setNewBarName] = useState(DEFAULT_VENUE_NAME);
  const [creatingBar, setCreatingBar] = useState(false);
  const [barError, setBarError] = useState<string | null>(null);

  const [showQR, setShowQR] = useState(false);
  const [showTvModal, setShowTvModal] = useState(false);
  const [showRemote, setShowRemote] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [eveningSummaryReport, setEveningSummaryReport] = useState<EveningSummaryReport | null>(null);
  const [closingEvening, setClosingEvening] = useState(false);
  const [batchUpdatingLibrary, setBatchUpdatingLibrary] = useState(false);
  const [storedAudioIds, setStoredAudioIds] = useState<Set<string>>(new Set());
  const [importingFiles, setImportingFiles] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [editingTrack, setEditingTrack] = useState<LocalTrackMetaDocument | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [diagnosticAutoRunToken, setDiagnosticAutoRunToken] = useState(0);
  const [needsAudioUnlock, setNeedsAudioUnlock] = useState(false);
  const [librarySearch, setLibrarySearch] = useState('');
  const [libraryGenre, setLibraryGenre] = useState('Tous');

  const [tabLockHolder, setTabLockHolder] = useState<string | null>(null);
  const tabIdRef = useRef<string>(`tab_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const broadcastRef = useRef<BroadcastChannel | null>(null);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const audioRefA = useRef<HTMLAudioElement | null>(null);
  const audioRefB = useRef<HTMLAudioElement | null>(null);
  const activeDeckRef = useRef<'A' | 'B'>('A');
  const deckInfoRef = useRef<{
    A: {trackKey: string | null; localId: string | null; objectUrl: string | null};
    B: {trackKey: string | null; localId: string | null; objectUrl: string | null};
  }>({
    A: {trackKey: null, localId: null, objectUrl: null},
    B: {trackKey: null, localId: null, objectUrl: null},
  });
  const fadingOutDeckRef = useRef<{deck: 'A' | 'B'; untilMs: number} | null>(null);
  const advancingRef = useRef(false);
  const autoProcessingIdsRef = useRef<Set<string>>(new Set());
  const autoAcceptBusyRef = useRef(false);
  const relayedLocalIdsRef = useRef<Map<string, number>>(new Map());
  const shouldPlayRef = useRef(false);
  const targetVolRef = useRef(0.8);
  const currentTrackRef = useRef(bar?.currentTrack || null);

  // Settings local draft
  const [configDraft, setConfigDraft] = useState<BarConfiguration | null>(null);
  const [barNameDraft, setBarNameDraft] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [djBeepEnabled, setDjBeepEnabledState] = useState(() => getDjBeepEnabled(barId));
  const hasInitBeepSnapshotRef = useRef(false);
  const seenPendingIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (bar) {
      setConfigDraft(bar.configuration);
      setBarNameDraft(bar.name);
    }
  }, [bar]);

  useEffect(() => {
    setDjBeepEnabledState(getDjBeepEnabled(barId));
    hasInitBeepSnapshotRef.current = false;
    seenPendingIdsRef.current = new Set();
  }, [barId]);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!user || user.isAnonymous) {
      setStaffAccount(null);
      setIsSuperAdminUser(false);
      setStaffLoaded(true);
      setOwnerBars([]);
      setOwnerBarsLoaded(false);
      return;
    }
    let active = true;
    setStaffLoaded(false);
    void (async () => {
      const [account, superAdminOk] = await Promise.all([
        fetchStaffAccount(user.uid),
        checkIsSuperAdmin(user),
      ]);
      if (!active) return;
      setStaffAccount(account);
      setIsSuperAdminUser(superAdminOk);
      setStaffLoaded(true);

      if (!superAdminOk && !account?.active && !user.emailVerified) {
        setOwnerBars([]);
        setOwnerBarsLoaded(true);
        return;
      }

      const list: BarDocument[] = [];
      if (account?.active && account.assignedBarSlug) {
        const assigned = await fetchBarBySlug(account.assignedBarSlug);
        if (assigned) list.push(assigned);
      }
      const owned = await listOwnerBars(user.uid);
      owned.forEach((b) => {
        if (!list.some((x) => x.slug === b.slug)) {
          list.push(b);
        }
      });
      if (superAdminOk && list.length === 0) {
        const fallbackMain = await fetchBarBySlug(barId || DEFAULT_VENUE_SLUG);
        if (fallbackMain) list.push(fallbackMain);
      }
      if (active) {
        setOwnerBars(list);
        setOwnerBarsLoaded(true);
      }
    })().catch(() => {
      if (active) {
        setStaffLoaded(true);
        setOwnerBarsLoaded(true);
      }
    });
    return () => {
      active = false;
    };
  }, [user?.uid, barId]);

  const hasOperatorRole = Boolean(
    user &&
      !user.isAnonymous &&
      (isSuperAdminUser || Boolean(staffAccount?.active) || Boolean(user.emailVerified))
  );
  const hasBarAccess = Boolean(
    bar &&
      user &&
      hasOperatorRole &&
      (bar.ownerUid === user.uid ||
        (staffAccount?.active && staffAccount.assignedBarSlug === bar.slug) ||
        isSuperAdminUser)
  );
  const hasTabConflict = Boolean(tabLockHolder && tabLockHolder !== tabIdRef.current);

  const claimActiveRegieTab = useCallback(() => {
    setTabLockHolder(null);
    if (broadcastRef.current) {
      try {
        broadcastRef.current.postMessage({type: 'CLAIM', tabId: tabIdRef.current});
      } catch {
        // Ignore closed channel
      }
    }
  }, []);

  useEffect(() => {
    if (!hasBarAccess || typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(`rl_miziki_regie_lock_${barId}`);
    broadcastRef.current = channel;
    setTabLockHolder(null);

    const onMessage = (event: MessageEvent<{type?: string; tabId?: string}>) => {
      const data = event.data;
      if (!data?.tabId || data.tabId === tabIdRef.current) return;
      if (data.type === 'CLAIM') {
        setTabLockHolder(data.tabId);
        audioRefA.current?.pause();
        audioRefB.current?.pause();
      }
    };

    channel.addEventListener('message', onMessage);
    channel.postMessage({type: 'CLAIM', tabId: tabIdRef.current});

    return () => {
      channel.removeEventListener('message', onMessage);
      channel.close();
      broadcastRef.current = null;
    };
  }, [barId, hasBarAccess]);

  // Announce active Régie DJ presence to TV windows open in the same browser
  useEffect(() => {
    if (!hasBarAccess || hasTabConflict || typeof BroadcastChannel === 'undefined') return;
    const presenceChannel = new BroadcastChannel(`rl_miziki_regie_presence_${barId}`);
    const onPresenceMsg = (event: MessageEvent<{type?: string}>) => {
      if (event.data?.type === 'PING') {
        presenceChannel.postMessage({type: 'PONG', barId});
      }
    };
    presenceChannel.addEventListener('message', onPresenceMsg);
    presenceChannel.postMessage({type: 'ACTIVE', barId});

    return () => {
      try {
        presenceChannel.postMessage({type: 'INACTIVE', barId});
      } catch {
        // Ignore closed channel
      }
      presenceChannel.removeEventListener('message', onPresenceMsg);
      presenceChannel.close();
    };
  }, [barId, hasBarAccess, hasTabConflict]);

  // Send lightweight DJ heartbeat to live relay + BroadcastChannel (zero Firestore writes)
  useEffect(() => {
    if (!barId || !hasBarAccess || hasTabConflict) return;
    void sendDjHeartbeat(barId);
    const id = window.setInterval(() => {
      void sendDjHeartbeat(barId);
    }, 15_000);
    return () => window.clearInterval(id);
  }, [barId, hasBarAccess, hasTabConflict]);

  useEffect(() => {
    if (!loading && ownerBarsLoaded && user && !hasBarAccess && ownerBars.length > 0) {
      const target =
        (staffAccount?.assignedBarSlug &&
          ownerBars.find((b) => b.slug === staffAccount.assignedBarSlug)) ||
        ownerBars.find((b) => b.slug === DEFAULT_VENUE_SLUG) ||
        ownerBars[0];
      if (target && target.slug !== barId) {
        onSelectBar(target.slug);
      }
    }
  }, [loading, ownerBarsLoaded, user, hasBarAccess, ownerBars, staffAccount, barId, onSelectBar]);

  const refreshIndexedDbKeys = useCallback(async () => {
    if (!barId) return;
    const keys = await listStoredAudioIdsForBar(barId);
    setStoredAudioIds(keys);
  }, [barId]);

  useEffect(() => {
    void refreshIndexedDbKeys();
  }, [refreshIndexedDbKeys, localLibrary.length]);

  // Sync connected client count to publicState (debounced to reduce Firestore writes & fan-out reads)
  const currentConnectedCount = bar?.publicState.connectedClientsCount;
  useEffect(() => {
    if (currentConnectedCount === undefined || !user || !hasBarAccess) return;
    if (currentConnectedCount === activePresenceCount) return;
    const timer = window.setTimeout(() => {
      void updateConnectedClientsCount({barId, count: activePresenceCount});
    }, 15_000);
    return () => window.clearTimeout(timer);
  }, [currentConnectedCount, user?.uid, hasBarAccess, barId, activePresenceCount]);

  const effectiveAmbientTracks = useMemo(() => {
    if (!schedule?.enabled || ambientTracks.length === 0) return ambientTracks;
    const activeSlot = getActiveScheduleSlot(schedule, new Date(nowMs));
    if (!activeSlot || activeSlot.genres.length === 0) return ambientTracks;
    const genreSet = new Set(activeSlot.genres.map((g) => g.toLowerCase()));
    const genreById = new Map(localLibrary.map((t) => [t.id, t.genre.toLowerCase()]));
    const filtered = ambientTracks.filter((amb) => {
      const genre = genreById.get(amb.localTrackId);
      return genre ? genreSet.has(genre) : false;
    });
    return filtered.length > 0 ? filtered : ambientTracks;
  }, [schedule, ambientTracks, localLibrary, nowMs]);

  const currentTrack = bar?.currentTrack || null;
  useWakeLock(Boolean(bar && hasBarAccess && currentTrack?.status === 'playing' && !hasTabConflict));
  const showTvDedications = bar?.configuration.tvShowDedications ?? getTvShowDedications(barId);
  const elapsedSec = computeElapsedSec(currentTrack, nowMs);
  const maxDurationSec = currentTrack?.maxDurationSec || bar?.configuration.maxTrackDurationSec || 180;
  const remainingSec = Math.max(0, maxDurationSec - elapsedSec);
  const progressPct = maxDurationSec > 0 ? Math.min(100, (elapsedSec / maxDurationSec) * 100) : 0;

  const upcomingLocalCandidate = useMemo(() => {
    if (queue.length > 0) {
      const nextQ = queue[0];
      return nextQ.source === 'local' && nextQ.localTrackId
        ? {trackKey: `local:${nextQ.localTrackId}`, localTrackId: nextQ.localTrackId}
        : null;
    }
    if (bar?.configuration.ambientEnabled && effectiveAmbientTracks.length > 0) {
      const idx =
        currentTrack?.source === 'ambient'
          ? effectiveAmbientTracks.findIndex((t) => t.localTrackId === currentTrack.localTrackId)
          : -1;
      const nextAmb = effectiveAmbientTracks[(idx + 1) % effectiveAmbientTracks.length];
      if (nextAmb?.localTrackId) {
        return {trackKey: `local:${nextAmb.localTrackId}`, localTrackId: nextAmb.localTrackId};
      }
    }
    return null;
  }, [queue, bar?.configuration.ambientEnabled, effectiveAmbientTracks, currentTrack]);

  const nextUpTrack = useMemo(() => {
    if (queue.length > 0) {
      const nextQ = queue[0];
      return {
        title: nextQ.title,
        artist: nextQ.artist,
        clientName: nextQ.clientName,
        isAmbient: false,
      };
    }
    if (bar?.configuration.ambientEnabled && effectiveAmbientTracks.length > 0) {
      const idx =
        currentTrack?.source === 'ambient'
          ? effectiveAmbientTracks.findIndex((t) => t.localTrackId === currentTrack.localTrackId)
          : -1;
      const nextAmb = effectiveAmbientTracks[(idx + 1) % effectiveAmbientTracks.length];
      if (nextAmb) {
        return {
          title: nextAmb.title,
          artist: nextAmb.artist,
          clientName: 'Ambiance Bar',
          isAmbient: true,
        };
      }
    }
    return null;
  }, [queue, bar?.configuration.ambientEnabled, effectiveAmbientTracks, currentTrack]);

  const formatRegieActionError = useCallback(
    (err: unknown, fallback: string): string => {
      let code = (err as {code?: string})?.code || '';
      const rawMsg = err instanceof Error ? err.message : String(err);
      let parsedPath: string | null = null;
      let parsedOp: string | null = null;
      let innerError = rawMsg;
      if (rawMsg.startsWith('{')) {
        try {
          const parsed = JSON.parse(rawMsg) as {
            error?: string;
            errorCode?: string;
            path?: string | null;
            operationType?: string;
          };
          if (!code && parsed.errorCode) code = parsed.errorCode;
          if (parsed.path) parsedPath = parsed.path;
          if (parsed.operationType) parsedOp = parsed.operationType;
          if (parsed.error) innerError = parsed.error;
        } catch {
          // Ignore non-JSON error message
        }
      }
      const msg = innerError.toLowerCase();
      if (
        code === 'permission-denied' ||
        msg.includes('permission') ||
        msg.includes('insufficient')
      ) {
        const providerIds = user?.providerData?.map((p) => p.providerId).filter(Boolean).join(',') || 'none';
        const isOwnerMatch = bar?.ownerUid && user?.uid ? bar.ownerUid === user.uid : false;
        const dbShort = FIRESTORE_DATABASE_ID ? FIRESTORE_DATABASE_ID.slice(-8) : 'default';
        const diagParts = [
          `${parsedOp ? `${parsedOp}:` : ''}${parsedPath || `bars/${barId}`}`,
          user?.email ? `compte:${user.email}` : `uid:${user?.uid?.slice(0, 6) || '?'}`,
          `${providerIds}/${user?.emailVerified ? 'vérifié' : 'non-vérifié'}`,
          `owner:${isOwnerMatch ? 'oui' : 'non'}`,
          `db:${dbShort}`,
        ];
        if (code) diagParts.push(`code:${code}`);
        const detail = ` (${diagParts.join(' · ')})`;
        return isPasswordUser && !user?.emailVerified
          ? `Autorisation refusée pour ce compte par mot de passe${detail} : vérifiez que les règles Firestore à jour sont publiées sur cette base ou cliquez sur « Continuer avec Google ».`
          : `Autorisation refusée pour piloter la lecture de cette salle${detail}. Vérifiez que votre compte Gérant/DJ est actif pour cet établissement et que les règles Firestore sont publiées sur cette base.`;
      }
      if (code === 'unavailable' || msg.includes('offline')) {
        return 'Connexion internet interrompue. Vérifiez le réseau et réessayez.';
      }
      return fallback;
    },
    [bar?.ownerUid, barId, isPasswordUser, user?.email, user?.emailVerified, user?.providerData, user?.uid]
  );

  const reportRegieActionError = useCallback(
    (err: unknown, fallback: string) => {
      setAudioError(formatRegieActionError(err, fallback));
    },
    [formatRegieActionError]
  );

  const handleAdvance = useCallback(
    async (stopOnly = false) => {
      if (!bar || !user || advancingRef.current || hasTabConflict) return;
      advancingRef.current = true;
      try {
        await advancePlayback({
          barId,
          ownerUid: bar.ownerUid,
          bar,
          queueItems: queue,
          ambientTracks: effectiveAmbientTracks,
          stats,
          stopOnly,
        });
        setAudioError(null);
      } catch (err) {
        reportRegieActionError(
          err,
          'Impossible de mettre à jour la lecture pour le moment. Réessayez dans un instant.'
        );
      } finally {
        setTimeout(() => {
          advancingRef.current = false;
        }, 600);
      }
    },
    [bar, user, barId, queue, effectiveAmbientTracks, stats, hasTabConflict, reportRegieActionError]
  );

  // Self-healing relay of active and upcoming local/ambient MP3 files to Express
  // so paired Smart TVs and secondary operator devices can play audio reliably.
  useEffect(() => {
    if (!hasBarAccess || hasTabConflict || !barId) return;
    const candidateIds = Array.from(
      new Set(
        [currentTrack?.localTrackId, upcomingLocalCandidate?.localTrackId].filter(
          (id): id is string => typeof id === 'string' && id.length > 0 && !id.startsWith('demo-')
        )
      )
    );
    if (candidateIds.length === 0) return;

    let cancelled = false;
    const now = Date.now();
    for (const localId of candidateIds) {
      const relayKey = `${barId}:${localId}`;
      const lastVerifiedAt = relayedLocalIdsRef.current.get(relayKey) || 0;
      if (now - lastVerifiedAt < 3 * 60 * 1000) continue;

      void (async () => {
        try {
          const url = `/api/local-audio/${encodeURIComponent(barId)}/${encodeURIComponent(localId)}`;
          const headResp = await fetch(url, {method: 'HEAD'});
          if (cancelled) return;
          if (headResp.ok) {
            relayedLocalIdsRef.current.set(relayKey, Date.now());
            return;
          }
          const rec = await getLocalAudioRecord(localId);
          if (cancelled || !rec || rec.blob.size > 24 * 1024 * 1024) return;
          const putResp = await fetch(url, {
            method: 'PUT',
            headers: await getFirebaseAuthHeaders({'Content-Type': rec.mimeType || 'audio/mpeg'}),
            body: rec.blob,
          });
          if (!cancelled && putResp.ok) {
            relayedLocalIdsRef.current.set(relayKey, Date.now());
          }
        } catch {
          relayedLocalIdsRef.current.delete(relayKey);
        }
      })();
    }

    return () => {
      cancelled = true;
    };
  }, [barId, hasBarAccess, hasTabConflict, currentTrack?.localTrackId, upcomingLocalCandidate?.localTrackId]);

  // Automatic max-duration timer enforcement
  useEffect(() => {
    if (!bar || !user || !currentTrack || hasTabConflict) return;
    if (currentTrack.status !== 'playing' || bar.configuration.globalPaused) return;
    if (elapsedSec >= maxDurationSec && !advancingRef.current) {
      void handleAdvance(false);
    }
  }, [bar, user, currentTrack, elapsedSec, maxDurationSec, handleAdvance, hasTabConflict]);

  const getDeckEl = (deck: 'A' | 'B') => (deck === 'A' ? audioRefA.current : audioRefB.current);

  const clearDeckAudio = useCallback((deck: 'A' | 'B') => {
    const el = deck === 'A' ? audioRefA.current : audioRefB.current;
    if (el) {
      el.pause();
      el.removeAttribute('src');
      el.load();
    }
    const info = deckInfoRef.current[deck];
    if (info.objectUrl) {
      URL.revokeObjectURL(info.objectUrl);
    }
    deckInfoRef.current[deck] = {trackKey: null, localId: null, objectUrl: null};
  }, []);

  const resolveLocalAudioSource = useCallback(
    async (
      localTrackId: string
    ): Promise<{url: string; isObjectUrl: boolean; isDemo: boolean} | null> => {
      const rec = await getLocalAudioRecord(localTrackId);
      if (rec) {
        return {url: URL.createObjectURL(rec.blob), isObjectUrl: true, isDemo: false};
      }
      const demoUrl = getDemoAudioObjectUrl(localTrackId);
      if (demoUrl) {
        return {url: demoUrl, isObjectUrl: false, isDemo: true};
      }
      if (barId && !localTrackId.startsWith('demo-')) {
        const relayUrl = `/api/local-audio/${encodeURIComponent(barId)}/${encodeURIComponent(
          localTrackId
        )}`;
        try {
          const headResp = await fetch(relayUrl, {method: 'HEAD'});
          if (headResp.ok) {
            return {url: relayUrl, isObjectUrl: false, isDemo: false};
          }
        } catch {
          // Ignore network probe error and fall back to unavailable
        }
      }
      return null;
    },
    [barId]
  );

  // Keep latest playback refs synced for async metadata callbacks
  currentTrackRef.current = currentTrack;
  shouldPlayRef.current = Boolean(
    currentTrack &&
      currentTrack.source !== 'youtube' &&
      !hasTabConflict &&
      currentTrack.status === 'playing' &&
      !(bar?.configuration.globalPaused ?? false)
  );
  targetVolRef.current = Math.max(0, Math.min(1, (bar?.configuration.volume ?? 80) / 100));

  // Dual-deck local HTMLAudioElement playback sync from IndexedDB / Demo / Relay
  useEffect(() => {
    const activeDeck = activeDeckRef.current;
    const standbyDeck: 'A' | 'B' = activeDeck === 'A' ? 'B' : 'A';
    const activeAudio = getDeckEl(activeDeck);
    const standbyAudio = getDeckEl(standbyDeck);
    if (!activeAudio || !standbyAudio) return;

    if (!currentTrack || currentTrack.source === 'youtube') {
      fadingOutDeckRef.current = null;
      clearDeckAudio('A');
      clearDeckAudio('B');
      setNeedsAudioUnlock(false);
      return;
    }

    const trackKey = `${currentTrack.id}:${currentTrack.localTrackId || ''}`;
    const localKey = currentTrack.localTrackId ? `local:${currentTrack.localTrackId}` : '';
    const shouldPlay = shouldPlayRef.current;
    const targetVol = targetVolRef.current;

    // Check if standby deck already preloaded/crossfaded this exact local track!
    const activeInfo = deckInfoRef.current[activeDeck];
    const standbyInfo = deckInfoRef.current[standbyDeck];

    if (
      activeInfo.trackKey !== trackKey &&
      standbyInfo.localId &&
      standbyInfo.localId === localKey &&
      standbyAudio.src
    ) {
      // Seamless dual-deck handover!
      deckInfoRef.current[standbyDeck].trackKey = trackKey;
      activeDeckRef.current = standbyDeck;
      setAudioError(null);
      if (activeAudio.src && !activeAudio.paused && bar?.configuration.crossfadeEnabled !== false) {
        fadingOutDeckRef.current = {deck: activeDeck, untilMs: Date.now() + 1400};
      } else {
        clearDeckAudio(activeDeck);
      }
      if (shouldPlay && standbyAudio.paused) {
        void tryAttachAudioNormalizer([audioRefA.current, audioRefB.current]).then(() =>
          ensureAudioNormalizerActive()
        );
        void standbyAudio.play().then(
          () => setNeedsAudioUnlock(false),
          () => setNeedsAudioUnlock(true)
        );
      } else if (!shouldPlay && !standbyAudio.paused) {
        standbyAudio.pause();
      }
      return;
    }

    if (activeInfo.trackKey !== trackKey && currentTrack.localTrackId) {
      deckInfoRef.current[activeDeck].trackKey = trackKey;
      deckInfoRef.current[activeDeck].localId = localKey;
      setAudioError(null);
      let cancelled = false;

      void resolveLocalAudioSource(currentTrack.localTrackId).then((resolved) => {
        if (cancelled || deckInfoRef.current[activeDeck].trackKey !== trackKey) {
          if (resolved?.isObjectUrl) {
            URL.revokeObjectURL(resolved.url);
          }
          return;
        }
        if (!resolved) {
          setAudioError(
            `Fichier audio introuvable sur cet appareil (« ${currentTrack.title} »).`
          );
          return;
        }
        if (deckInfoRef.current[activeDeck].objectUrl) {
          URL.revokeObjectURL(deckInfoRef.current[activeDeck].objectUrl!);
        }
        deckInfoRef.current[activeDeck].objectUrl = resolved.isObjectUrl ? resolved.url : null;
        activeAudio.loop = resolved.isDemo;
        activeAudio.volume = targetVolRef.current;

        const handleReady = () => {
          if (deckInfoRef.current[activeDeck].trackKey !== trackKey) return;
          const latestTrack = currentTrackRef.current;
          const targetStart = computeElapsedSec(latestTrack, Date.now());
          if (
            !resolved.isDemo &&
            targetStart > 2 &&
            Number.isFinite(activeAudio.duration) &&
            targetStart < activeAudio.duration - 2
          ) {
            activeAudio.currentTime = targetStart;
          }
          if (shouldPlayRef.current) {
            void tryAttachAudioNormalizer([audioRefA.current, audioRefB.current]).then(() =>
              ensureAudioNormalizerActive()
            );
            void activeAudio.play().then(
              () => {
                setNeedsAudioUnlock(false);
                setAudioError(null);
              },
              () => setNeedsAudioUnlock(true)
            );
          }
        };

        activeAudio.onloadedmetadata = handleReady;
        activeAudio.src = resolved.url;
        activeAudio.load();
        if (activeAudio.readyState >= 1) {
          handleReady();
        }
      });

      return () => {
        cancelled = true;
      };
    } else if (activeAudio.src) {
      if (shouldPlay && activeAudio.paused) {
        const expectedSec = computeElapsedSec(currentTrack, Date.now());
        if (
          !activeAudio.loop &&
          Number.isFinite(activeAudio.duration) &&
          expectedSec < activeAudio.duration - 2 &&
          Math.abs(activeAudio.currentTime - expectedSec) > 3.5
        ) {
          activeAudio.currentTime = expectedSec;
        }
        void tryAttachAudioNormalizer([audioRefA.current, audioRefB.current]).then(() =>
          ensureAudioNormalizerActive()
        );
        void activeAudio.play().then(
          () => {
            setNeedsAudioUnlock(false);
            setAudioError(null);
          },
          () => setNeedsAudioUnlock(true)
        );
      } else if (!shouldPlay && !activeAudio.paused) {
        activeAudio.pause();
      }
    }
  }, [
    currentTrack,
    hasTabConflict,
    bar?.configuration.globalPaused,
    bar?.configuration.volume,
    bar?.configuration.crossfadeEnabled,
    clearDeckAudio,
    resolveLocalAudioSource,
  ]);

  // Dual-deck true overlap crossfade & preload engine
  useEffect(() => {
    const activeDeck = activeDeckRef.current;
    const standbyDeck: 'A' | 'B' = activeDeck === 'A' ? 'B' : 'A';
    const activeAudio = getDeckEl(activeDeck);
    const standbyAudio = getDeckEl(standbyDeck);
    if (!activeAudio || !standbyAudio || !currentTrack || currentTrack.source === 'youtube') {
      return;
    }

    const baseVolume = Math.max(0, Math.min(1, (bar?.configuration.volume ?? 80) / 100));
    const shouldPlay =
      !hasTabConflict &&
      currentTrack.status === 'playing' &&
      !(bar?.configuration.globalPaused ?? false);
    const crossfadeOn = bar?.configuration.crossfadeEnabled !== false;

    // Finish fading out previous deck after handover
    if (fadingOutDeckRef.current) {
      const fadeInfo = fadingOutDeckRef.current;
      const fadingEl = getDeckEl(fadeInfo.deck);
      const remainingFadeMs = fadeInfo.untilMs - nowMs;
      if (!fadingEl || remainingFadeMs <= 0 || !shouldPlay) {
        fadingOutDeckRef.current = null;
        clearDeckAudio(fadeInfo.deck);
      } else {
        fadingEl.volume = Math.max(0, Math.min(1, baseVolume * (remainingFadeMs / 1400) * 0.55));
      }
    }

    if (!shouldPlay || !crossfadeOn) {
      activeAudio.volume = baseVolume;
      if (!shouldPlay && !standbyAudio.paused && !fadingOutDeckRef.current) {
        standbyAudio.pause();
      }
      return;
    }

    const naturalEnd =
      !activeAudio.loop && activeAudio.duration && Number.isFinite(activeAudio.duration)
        ? activeAudio.duration
        : maxDurationSec;
    const effectiveEnd = Math.min(maxDurationSec, naturalEnd);
    const timeToEnd = effectiveEnd - elapsedSec;

    // Preload next local track into standby deck in final 4.5s
    if (timeToEnd <= 4.5 && timeToEnd > 0 && upcomingLocalCandidate) {
      const standbyInfo = deckInfoRef.current[standbyDeck];
      if (standbyInfo.localId !== upcomingLocalCandidate.trackKey) {
        fadingOutDeckRef.current = null;
        deckInfoRef.current[standbyDeck].localId = upcomingLocalCandidate.trackKey;
        deckInfoRef.current[standbyDeck].trackKey = null;
        void resolveLocalAudioSource(upcomingLocalCandidate.localTrackId).then((resolved) => {
          if (
            !resolved ||
            deckInfoRef.current[standbyDeck].localId !== upcomingLocalCandidate.trackKey
          ) {
            if (resolved?.isObjectUrl) URL.revokeObjectURL(resolved.url);
            return;
          }
          if (deckInfoRef.current[standbyDeck].objectUrl) {
            URL.revokeObjectURL(deckInfoRef.current[standbyDeck].objectUrl!);
          }
          deckInfoRef.current[standbyDeck].objectUrl = resolved.isObjectUrl ? resolved.url : null;
          standbyAudio.loop = resolved.isDemo;
          standbyAudio.src = resolved.url;
          standbyAudio.volume = 0;
          standbyAudio.load();
        });
      }
    }

    const fadeInFactor = elapsedSec < 1.5 ? Math.max(0.18, elapsedSec / 1.5) : 1;
    let fadeOutFactor = 1;

    if (timeToEnd >= 0 && timeToEnd <= 2.8) {
      const mixRatio = Math.max(0, Math.min(1, timeToEnd / 2.8));
      fadeOutFactor = Math.max(0.08, mixRatio);

      // Overlap start standby deck during final 2.5s
      if (
        timeToEnd <= 2.5 &&
        upcomingLocalCandidate &&
        deckInfoRef.current[standbyDeck].localId === upcomingLocalCandidate.trackKey &&
        standbyAudio.src &&
        !fadingOutDeckRef.current
      ) {
        const incomingRatio = Math.max(0, Math.min(1, (2.5 - timeToEnd) / 2.5));
        standbyAudio.volume = Math.max(0, Math.min(1, baseVolume * incomingRatio * 0.75));
        if (standbyAudio.paused) {
          void tryAttachAudioNormalizer([audioRefA.current, audioRefB.current]).then(() =>
            ensureAudioNormalizerActive()
          );
          void standbyAudio.play().catch(() => {
            // Browser autoplay restriction handled on active deck unlock
          });
        }
      }
    }

    activeAudio.volume = Math.max(0, Math.min(1, baseVolume * Math.min(fadeInFactor, fadeOutFactor)));
  }, [
    currentTrack,
    elapsedSec,
    maxDurationSec,
    nowMs,
    upcomingLocalCandidate,
    bar?.configuration.volume,
    bar?.configuration.globalPaused,
    bar?.configuration.crossfadeEnabled,
    hasTabConflict,
    clearDeckAudio,
    resolveLocalAudioSource,
  ]);

  const handleUnlockAudio = () => {
    const activeAudio = getDeckEl(activeDeckRef.current);
    if (!activeAudio) return;
    void tryAttachAudioNormalizer([audioRefA.current, audioRefB.current])
      .then(() => ensureAudioNormalizerActive())
      .finally(() => {
        void activeAudio.play().then(
          () => setNeedsAudioUnlock(false),
          () => setNeedsAudioUnlock(true)
        );
      });
  };

  const handleCreateOrOpenBar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const cleanName = newBarName.trim() || DEFAULT_VENUE_NAME;
    setCreatingBar(true);
    setBarError(null);
    const assignedSlug = staffAccount?.assignedBarSlug || null;
    const dynamicSlug =
      assignedSlug ||
      sanitizeBarSlug(cleanName) ||
      `salle-${user.uid.slice(0, 6).toLowerCase()}`;
    try {
      const created = await createOrOpenBar({
        slug: dynamicSlug,
        name: cleanName,
        ownerUid: user.uid,
        ownerEmail: user.email || staffAccount?.authEmail || 'gerant@rl-miziki.app',
        autoUniqueSlug: !assignedSlug,
      });
      setOwnerBars((prev) =>
        prev.some((b) => b.slug === created.slug) ? prev : [created, ...prev]
      );
      onSelectBar(created.slug);
    } catch (err) {
      setBarError(err instanceof Error ? err.message : 'Impossible de créer l’établissement.');
    } finally {
      setCreatingBar(false);
    }
  };

  const handleImportAudioFiles = async (files: FileList | null) => {
    if (!files || !user || !bar) return;
    setImportingFiles(true);
    setAudioError(null);
    setImportNotice(null);

    const normalizeSingle = (text: string) =>
      text
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();

    const normalizeKey = (title: string, artist: string) =>
      `${normalizeSingle(title)}::${normalizeSingle(artist)}`;

    const presentKeys = new Set<string>();
    const absentByKey = new Map<string, LocalTrackMetaDocument>();
    const absentByTitle = new Map<string, LocalTrackMetaDocument>();

    localLibrary.forEach((track) => {
      const key = normalizeKey(track.title, track.artist);
      if (storedAudioIds.has(track.id)) {
        presentKeys.add(key);
      } else {
        absentByKey.set(key, track);
        const titleOnly = normalizeSingle(track.title);
        if (titleOnly && !absentByTitle.has(titleOnly)) {
          absentByTitle.set(titleOnly, track);
        }
      }
    });

    let importedCount = 0;
    let reattachedCount = 0;
    let skippedDuplicates = 0;

    try {
      let nextOrder = ambientTracks.length;
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('audio/') && !/\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(file.name)) {
          continue;
        }
        const parsed = parseTrackFilename(file.name);
        const key = normalizeKey(parsed.title, parsed.artist);
        const rawFilenameTitle = normalizeSingle(file.name.replace(/\.[^/.]+$/, ''));
        const matchedAbsent =
          absentByKey.get(key) ||
          absentByTitle.get(normalizeSingle(parsed.title)) ||
          absentByTitle.get(rawFilenameTitle);

        if (matchedAbsent) {
          absentByKey.delete(normalizeKey(matchedAbsent.title, matchedAbsent.artist));
          absentByTitle.delete(normalizeSingle(matchedAbsent.title));
          presentKeys.add(normalizeKey(matchedAbsent.title, matchedAbsent.artist));

          const durationSec = await extractAudioDuration(file);
          await saveLocalAudioRecord({
            id: matchedAbsent.id,
            barId,
            blob: file,
            mimeType: file.type || 'audio/mpeg',
            fileName: file.name,
            createdAtMs: Date.now(),
          });
          if (Math.abs((matchedAbsent.durationSec || 0) - durationSec) > 2) {
            await syncLocalTrackMeta({
              barId,
              ownerUid: bar.ownerUid,
              track: {
                id: matchedAbsent.id,
                title: matchedAbsent.title,
                artist: matchedAbsent.artist,
                genre: matchedAbsent.genre,
                durationSec,
                available: matchedAbsent.available,
                inAmbient: matchedAbsent.inAmbient,
              },
              ambientOrder: ambientTracks.length,
              isNew: false,
            });
          }
          reattachedCount += 1;
          continue;
        }

        if (presentKeys.has(key)) {
          skippedDuplicates += 1;
          continue;
        }
        presentKeys.add(key);

        const id = `loc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const durationSec = await extractAudioDuration(file);

        await saveLocalAudioRecord({
          id,
          barId,
          blob: file,
          mimeType: file.type || 'audio/mpeg',
          fileName: file.name,
          createdAtMs: Date.now(),
        });

        await syncLocalTrackMeta({
          barId,
          ownerUid: bar.ownerUid,
          track: {
            id,
            title: parsed.title,
            artist: parsed.artist,
            genre: 'Afrobeats',
            durationSec,
            available: true,
            inAmbient: false,
          },
          ambientOrder: nextOrder++,
          isNew: true,
        });
        importedCount += 1;
      }
      await refreshIndexedDbKeys();

      const parts: string[] = [];
      if (reattachedCount > 0) {
        parts.push(`${reattachedCount} fichier(s) audio relié(s)`);
      }
      if (importedCount > 0) {
        parts.push(`${importedCount} nouvelle(s) musique(s) ajoutée(s)`);
      }
      if (skippedDuplicates > 0) {
        parts.push(`${skippedDuplicates} doublon(s) déjà présent(s) ignoré(s)`);
      }
      if (parts.length > 0) {
        setImportNotice(`${parts.join(' · ')}.`);
      }
    } catch (err) {
      setAudioError(err instanceof Error ? err.message : 'Erreur lors de l’importation.');
    } finally {
      setImportingFiles(false);
    }
  };

  const handleReattachTrackFile = async (
    track: LocalTrackMetaDocument,
    file: File | null
  ) => {
    if (!file || !user || !bar) return;
    if (!file.type.startsWith('audio/') && !/\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(file.name)) {
      setAudioError('Veuillez sélectionner un fichier audio valide (MP3, WAV, M4A, OGG, FLAC).');
      return;
    }
    setImportingFiles(true);
    setAudioError(null);
    setImportNotice(null);
    try {
      const durationSec = await extractAudioDuration(file);
      await saveLocalAudioRecord({
        id: track.id,
        barId,
        blob: file,
        mimeType: file.type || 'audio/mpeg',
        fileName: file.name,
        createdAtMs: Date.now(),
      });
      if (Math.abs((track.durationSec || 0) - durationSec) > 2) {
        await syncLocalTrackMeta({
          barId,
          ownerUid: bar.ownerUid,
          track: {
            id: track.id,
            title: track.title,
            artist: track.artist,
            genre: track.genre,
            durationSec,
            available: track.available,
            inAmbient: track.inAmbient,
          },
          ambientOrder: ambientTracks.length,
          isNew: false,
        });
      }
      await refreshIndexedDbKeys();
      setImportNotice(`Fichier audio relié pour « ${track.title} ».`);
    } catch (err) {
      setAudioError(err instanceof Error ? err.message : 'Impossible de lier ce fichier audio.');
    } finally {
      setImportingFiles(false);
    }
  };

  const handleDeleteLocalTrack = async (track: LocalTrackMetaDocument) => {
    try {
      await deleteLocalAudioRecord(track.id);
      await removeLocalTrackMeta({barId, trackId: track.id});
      await refreshIndexedDbKeys();
      setAudioError(null);
    } catch (err) {
      reportRegieActionError(err, 'Impossible de supprimer ce morceau.');
    }
  };

  const handleSaveEditedTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTrack || !user || !bar) return;
    try {
      await syncLocalTrackMeta({
        barId,
        ownerUid: bar.ownerUid,
        track: {
          id: editingTrack.id,
          title: editingTrack.title,
          artist: editingTrack.artist,
          genre: editingTrack.genre,
          durationSec: editingTrack.durationSec,
          available: editingTrack.available,
          inAmbient: editingTrack.inAmbient,
        },
        ambientOrder: ambientTracks.length,
        isNew: false,
      });
      setEditingTrack(null);
      setAudioError(null);
    } catch (err) {
      reportRegieActionError(err, 'Impossible de modifier ce morceau.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!configDraft) return;
    setSettingsError(null);
    try {
      await updateBarConfiguration({
        barId,
        config: configDraft,
        name: barNameDraft,
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    } catch (err) {
      setSettingsError(
        formatRegieActionError(err, 'Impossible d’enregistrer les réglages pour le moment.')
      );
    }
  };

  const handleSaveBarLogo = useCallback(
    async (logoUrl: string) => {
      if (!bar) return {syncedRemote: false};
      const result = await saveBarLogo({
        barId,
        ownerUid: bar.ownerUid,
        logoUrl,
      });
      setBarLogoUrl(result.logoUrl);
      return {syncedRemote: result.syncedRemote};
    },
    [bar, barId, setBarLogoUrl]
  );

  const pendingRequests = useMemo(
    () => requests.filter((r) => r.status === 'pending'),
    [requests]
  );

  // Discreet audio beep on DJ device when a new track request arrives
  useEffect(() => {
    if (!bar || !hasBarAccess || loading) return;
    const currentPendingIds = new Set<string>(
      pendingRequests.map((r) => `req:${r.id}`)
    );

    if (!hasInitBeepSnapshotRef.current) {
      hasInitBeepSnapshotRef.current = true;
      seenPendingIdsRef.current = currentPendingIds;
      return;
    }

    let hasNewArrival = false;
    currentPendingIds.forEach((id) => {
      if (!seenPendingIdsRef.current.has(id)) {
        hasNewArrival = true;
      }
    });
    seenPendingIdsRef.current = currentPendingIds;

    if (hasNewArrival && djBeepEnabled && !hasTabConflict) {
      playDjNewRequestBeep();
    }
  }, [bar, hasBarAccess, loading, pendingRequests, djBeepEnabled, hasTabConflict]);

  // Keyboard shortcuts for DJ comfort: Space (Play/Pause or Start), N (Next track)
  useEffect(() => {
    if (
      !bar ||
      !hasBarAccess ||
      hasTabConflict ||
      showQR ||
      showTvModal ||
      showRemote ||
      showChangePassword ||
      eveningSummaryReport
    ) {
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          target.isContentEditable
        ) {
          return;
        }
      }

      if (e.code === 'Space') {
        e.preventDefault();
        if (currentTrack) {
          void toggleTrackPlayPause({barId, currentTrack}).catch((err) => {
            reportRegieActionError(err, 'Impossible de modifier la lecture.');
          });
        } else if (queue.length > 0 || ambientTracks.length > 0) {
          void handleAdvance(false);
        }
      } else if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        void handleAdvance(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    bar,
    barId,
    hasBarAccess,
    hasTabConflict,
    showQR,
    showTvModal,
    showRemote,
    showChangePassword,
    eveningSummaryReport,
    currentTrack,
    queue.length,
    ambientTracks.length,
    handleAdvance,
    reportRegieActionError,
  ]);

  const handleAcceptRequest = useCallback(
    async (req: TrackRequestDocument, startImmediately = false) => {
      if (!bar || !user) return;
      const maxOrder = queue.reduce((m, q) => Math.max(m, q.order), 0);
      const shouldAutoStart =
        !bar.configuration.globalPaused &&
        ((!currentTrack && queue.length === 0) ||
          (startImmediately && (!currentTrack || currentTrack.source === 'ambient')));

      try {
        const createdItem = await acceptRequestToQueue({
          barId,
          ownerUid: bar.ownerUid,
          request: req,
          nextOrder: shouldAutoStart ? 0 : maxOrder + 1,
          newQueueCount: queue.length + 1,
          currentQueue: queue,
        });

        if (shouldAutoStart) {
          await advancePlayback({
            barId,
            ownerUid: bar.ownerUid,
            bar,
            queueItems: [createdItem, ...queue],
            ambientTracks: effectiveAmbientTracks,
            stats,
            stopOnly: false,
          });
        }
        setAudioError(null);
      } catch (err) {
        reportRegieActionError(err, 'Impossible de valider cette demande.');
      }
    },
    [bar, user, barId, queue, currentTrack, effectiveAmbientTracks, stats, reportRegieActionError]
  );

  // Automatic sequential validation of incoming requests when enabled in Régie settings
  useEffect(() => {
    if (
      !bar ||
      !user ||
      !hasBarAccess ||
      bar.suspended ||
      !bar.configuration.autoAcceptRequests ||
      autoAcceptBusyRef.current
    ) {
      return;
    }
    if (pendingRequests.length === 0) return;

    const toProcess = pendingRequests.filter((r) => !autoProcessingIdsRef.current.has(r.id));
    if (toProcess.length === 0) return;

    autoAcceptBusyRef.current = true;
    let cancelled = false;

    void (async () => {
      try {
        let projectedQueueCount = queue.length;
        let maxOrder = queue.reduce((m, q) => Math.max(m, q.order), 0);
        let autoStartedFirst = Boolean(currentTrack);

        for (const req of toProcess) {
          if (cancelled) break;
          autoProcessingIdsRef.current.add(req.id);

          const blockedHit = findBlockedKeywordMatch(
            bar.configuration.blockedKeywordsText,
            req.title,
            req.artist,
            req.dedication
          );
          if (blockedHit) {
            await rejectRequest({
              barId,
              requestId: req.id,
              clientUid: req.uid,
            }).catch(() => {
              autoProcessingIdsRef.current.delete(req.id);
            });
            continue;
          }

          if (projectedQueueCount >= bar.configuration.maxQueueLength) {
            autoProcessingIdsRef.current.delete(req.id);
            continue;
          }

          const shouldStartThisTrack =
            !bar.configuration.globalPaused && !autoStartedFirst && projectedQueueCount === 0;
          maxOrder += 1;
          projectedQueueCount += 1;

          try {
            const createdItem = await acceptRequestToQueue({
              barId,
              ownerUid: bar.ownerUid,
              request: req,
              nextOrder: shouldStartThisTrack ? 0 : maxOrder,
              newQueueCount: projectedQueueCount,
              currentQueue: queue,
            });
            if (shouldStartThisTrack) {
              autoStartedFirst = true;
              await advancePlayback({
                barId,
                ownerUid: bar.ownerUid,
                bar,
                queueItems: [createdItem, ...queue],
                ambientTracks: effectiveAmbientTracks,
                stats,
                stopOnly: false,
              });
            }
          } catch {
            autoProcessingIdsRef.current.delete(req.id);
          }
        }
      } finally {
        autoAcceptBusyRef.current = false;
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [bar, user, hasBarAccess, barId, pendingRequests, queue, currentTrack, effectiveAmbientTracks, stats]);

  const handleAcceptAllPending = async () => {
    if (!bar || !user || pendingRequests.length === 0) return;
    try {
      await acceptAllPendingRequests({
        barId,
        ownerUid: bar.ownerUid,
        pending: pendingRequests,
        currentQueue: queue,
        maxQueueLength: bar.configuration.maxQueueLength,
      });
      setAudioError(null);
    } catch (err) {
      reportRegieActionError(err, 'Impossible d’accepter toutes les demandes.');
    }
  };

  const handleCloseEvening = async () => {
    if (!bar || !user) return;
    setClosingEvening(true);
    const report = buildEveningSummaryReport({
      history,
      stats,
      activePresenceCount,
    });
    try {
      await closeEveningSession({
        barId,
        ownerUid: bar.ownerUid,
        pendingRequests,
        queueItems: queue,
      });
      setEveningSummaryReport(report);
      setAudioError(null);
    } catch (err) {
      reportRegieActionError(err, 'Impossible de clôturer la soirée pour le moment.');
    } finally {
      setClosingEvening(false);
    }
  };

  const handleToggleTvDedications = () => {
    if (!bar) return;
    const next = !showTvDedications;
    setTvShowDedications(barId, next);
    void updateBarConfiguration({
      barId,
      config: {
        ...bar.configuration,
        tvShowDedications: next,
      },
    }).catch((err) => {
      reportRegieActionError(err, 'Impossible de modifier l’affichage des dédicaces.');
    });
  };

  const handleChangeTvTheme = async (nextTheme: TvThemeId) => {
    setTvTheme(nextTheme);
    await saveBarTvTheme(barId, nextTheme);
  };

  const handleQuickUpdateAnnouncement = async (msg: string) => {
    if (!bar) return;
    await updateBarConfiguration({
      barId,
      config: {
        ...bar.configuration,
        tvAnnouncement: msg,
      },
    });
    setAudioError(null);
  };

  const handleSortQueueByLikes = async () => {
    if (!bar || queue.length < 2) return;
    await sortQueueByLikes({barId, queue});
    setAudioError(null);
  };

  const handleToggleDjBeep = () => {
    const next = !djBeepEnabled;
    setDjBeepEnabledState(next);
    setDjBeepEnabled(barId, next);
    if (next) {
      playDjNewRequestBeep();
    }
  };

  const handleApplyEveningProfile = async (profile: EveningProfilePreset) => {
    if (!bar) return;
    const nextConfig: BarConfiguration = {
      ...bar.configuration,
      ...profile.patch,
    };
    setConfigDraft(nextConfig);
    await updateBarConfiguration({
      barId,
      config: nextConfig,
    });
    setAudioError(null);
  };

  const handleBatchUpdateTracks = async (
    tracks: LocalTrackMetaDocument[],
    patch: {inAmbient?: boolean; available?: boolean}
  ) => {
    if (!bar || tracks.length === 0) return;
    setBatchUpdatingLibrary(true);
    try {
      await batchUpdateLocalTracks({
        barId,
        ownerUid: bar.ownerUid,
        tracks,
        existingAmbient: ambientTracks,
        patch,
      });
      setAudioError(null);
    } catch (err) {
      reportRegieActionError(err, 'Impossible de mettre à jour la sélection de morceaux.');
    } finally {
      setBatchUpdatingLibrary(false);
    }
  };

  const handleMarkMissingLocalUnavailable = async () => {
    if (!user || !bar || !currentTrack?.localTrackId) return;
    try {
      const meta = localLibrary.find((t) => t.id === currentTrack.localTrackId);
      if (meta) {
        await syncLocalTrackMeta({
          barId,
          ownerUid: bar.ownerUid,
          track: {
            id: meta.id,
            title: meta.title,
            artist: meta.artist,
            genre: meta.genre,
            durationSec: meta.durationSec,
            available: false,
            inAmbient: false,
          },
          ambientOrder: ambientTracks.length,
          isNew: false,
        });
      }
      setAudioError(null);
      await handleAdvance(false);
    } catch (err) {
      reportRegieActionError(err, 'Impossible de masquer ce morceau.');
    }
  };

  // Sign-in gate for Régie DJ
  if (authReady && (!user || user.isAnonymous)) {
    return (
      <RegieAuthGate
        authError={authError}
        authBusy={authBusy}
        onSignInCredentials={signInWithCredentials}
        onSignInGoogle={signInGoogle}
        onExit={onGoHome || onExit}
      />
    );
  }

  // Disabled staff account notice
  if (staffLoaded && staffAccount && !staffAccount.active) {
    return (
      <UnexpectedStateScreen
        variant="account_disabled"
        eyebrow="Accès suspendu"
        title="Compte Régie désactivé"
        description={`L’accès Régie pour ${staffAccount.username} a été suspendu par le SuperAdmin. Contactez l’administrateur pour le réactiver.`}
        primaryAction={{
          label: 'Se déconnecter',
          onClick: () => void signOutUser(),
          icon: 'logout',
        }}
        secondaryAction={{
          label: 'Retour à l’accueil',
          onClick: onGoHome || onExit,
          icon: 'home',
        }}
      />
    );
  }

  // Password account not attached to any active staff record or SuperAdmin role
  if (staffLoaded && user && !user.isAnonymous && !hasOperatorRole) {
    return (
      <UnexpectedStateScreen
        variant="account_disabled"
        eyebrow="Accès Régie non attribué"
        title="Compte non rattaché à une salle"
        description={`L’identifiant ${formatAccountLabel(user.email)} ne dispose pas encore d’un accès Gérant/DJ actif. Créez ou réactivez ce compte depuis la Console SuperAdmin, ou connectez-vous avec Google.`}
        primaryAction={{
          label: 'Continuer avec Google',
          onClick: () => void signInGoogle(),
        }}
        secondaryAction={{
          label: 'Se déconnecter',
          onClick: () => void signOutUser(),
          icon: 'logout',
        }}
      />
    );
  }

  // Bar Setup / Creation if no venue exists yet
  if (!loading && ownerBarsLoaded && staffLoaded && user && !hasBarAccess) {
    return (
      <RegieBarSetupScreen
        newBarName={newBarName}
        assignedBarSlug={staffAccount?.assignedBarSlug}
        creatingBar={creatingBar}
        barError={barError}
        onNewBarNameChange={setNewBarName}
        onCreateOrOpenBar={handleCreateOrOpenBar}
        onSignOut={signOutUser}
        onExit={onGoHome || onExit}
      />
    );
  }

  if (loading && !bar) {
    return <VenueLoadingScreen label="Chargement de la Régie DJ..." />;
  }

  return (
    <div className="flex min-h-screen bg-[#000000] text-zinc-100">
      {/* Dual-deck hidden local audio players bound to IndexedDB Blobs for true crossfade */}
      <audio
        ref={audioRefA}
        onEnded={() => {
          if (activeDeckRef.current === 'A' && deckInfoRef.current.A.trackKey) {
            void handleAdvance(false);
          }
        }}
        onError={(e) => {
          if (
            activeDeckRef.current === 'A' &&
            e.currentTarget.getAttribute('src') &&
            deckInfoRef.current.A.trackKey
          ) {
            setAudioError(
              'Erreur de lecture du fichier audio local. Passage au morceau suivant recommandé.'
            );
          }
        }}
      />
      <audio
        ref={audioRefB}
        onEnded={() => {
          if (activeDeckRef.current === 'B' && deckInfoRef.current.B.trackKey) {
            void handleAdvance(false);
          }
        }}
        onError={(e) => {
          if (
            activeDeckRef.current === 'B' &&
            e.currentTarget.getAttribute('src') &&
            deckInfoRef.current.B.trackKey
          ) {
            setAudioError(
              'Erreur de lecture du fichier audio local. Passage au morceau suivant recommandé.'
            );
          }
        }}
      />

      {/* Desktop Sidebar (240px) */}
      <aside className="hidden w-60 shrink-0 flex-col justify-between border-r border-white/10 bg-black p-5 lg:flex">
        <div>
          <button
            type="button"
            onClick={onExit}
            title="Retour à l’Espace Gérant"
            className="block w-full text-left cursor-pointer group"
          >
            <BrandMark size="md" />
            <p className="mt-2 truncate font-script text-lg tracking-wide text-sky-400">
              {bar?.name || barId}
            </p>
            <span className="mt-1 inline-flex items-center gap-1 text-[11px] text-zinc-400 transition-colors group-hover:text-white">
              <ArrowLeft className="h-3 w-3 text-red-400" />
              <span>Espace Gérant</span>
            </span>
          </button>

          {ownerBars.length > 1 && (
            <div className="mt-4">
              <label htmlFor="regie-room-select" className="block text-[10px] font-medium text-zinc-500">
                Salle active
              </label>
              <select
                id="regie-room-select"
                value={bar?.slug || barId}
                onChange={(e) => onSelectBar(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#0A0A0C] px-2.5 py-1.5 text-xs font-medium text-white focus:border-red-500 focus:outline-none cursor-pointer"
              >
                {ownerBars.map((room) => (
                  <option key={room.slug} value={room.slug}>
                    {room.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <nav className="mt-8 space-y-1.5">
            <button
              type="button"
              onClick={() => setSection('console')}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                section === 'console'
                  ? 'bg-red-600 text-white'
                  : 'text-zinc-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Radio className="h-4 w-4" />
              <span>Régie & File ({pendingRequests.length + queue.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSection('library')}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                section === 'library'
                  ? 'bg-red-600 text-white'
                  : 'text-zinc-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              <HardDrive className="h-4 w-4" />
              <span>Musiques ({localLibrary.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSection('dynamic')}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                section === 'dynamic'
                  ? 'bg-red-600 text-white'
                  : 'text-zinc-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Sparkles className="h-4 w-4" />
              <span>Animation & VIP</span>
            </button>
            <button
              type="button"
              onClick={() => setSection('settings')}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                section === 'settings'
                  ? 'bg-red-600 text-white'
                  : 'text-zinc-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Settings className="h-4 w-4" />
              <span>Technique & Réglages</span>
            </button>
            <button
              type="button"
              onClick={() => setSection('analytics')}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                section === 'analytics'
                  ? 'bg-red-600 text-white'
                  : 'text-zinc-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              <BarChart3 className="h-4 w-4" />
              <span>Historique & Stats</span>
            </button>
          </nav>
        </div>

        <div className="space-y-3 border-t border-white/10 pt-4 text-xs">
          <div className="flex items-center justify-between text-zinc-400">
            <span>Clients en salle</span>
            <span className="font-mono font-semibold text-white tabular-nums">
              {activePresenceCount}
            </span>
          </div>
          <div className="flex items-center justify-between text-zinc-400">
            <span>Synchronisation</span>
            <span className={firebaseOnline && syncConnected ? 'text-emerald-400' : 'text-red-400'}>
              {firebaseOnline && syncConnected ? 'Connectée' : 'Hors ligne'}
            </span>
          </div>
          {isPasswordUser && (
            <button
              type="button"
              onClick={() => setShowChangePassword(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 py-2 text-zinc-300 hover:bg-white/5 cursor-pointer"
            >
              <KeyRound className="h-3.5 w-3.5 text-red-400" />
              <span>Mot de passe</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 py-2 text-zinc-300 hover:bg-white/5 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Déconnexion</span>
          </button>
          <p className="text-center text-[10px] text-zinc-500">RL-Services Inc</p>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-black px-4 py-3 sm:px-6 sm:py-3.5">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onExit}
              aria-label="Retour à l’Espace Gérant"
              title="Retour à l’Espace Gérant"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2 py-1 text-zinc-300 hover:border-red-500/40 hover:text-white lg:hidden cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-red-400" />
              <BrandMark size="sm" />
            </button>
            {ownerBars.length > 1 && (
              <select
                aria-label="Salle active"
                value={bar?.slug || barId}
                onChange={(e) => onSelectBar(e.target.value)}
                className="max-w-[160px] rounded-xl border border-white/10 bg-[#0A0A0C] px-2.5 py-1 text-xs font-semibold text-white focus:border-red-500 focus:outline-none lg:hidden cursor-pointer"
              >
                {ownerBars.map((room) => (
                  <option key={room.slug} value={room.slug}>
                    {room.name}
                  </option>
                ))}
              </select>
            )}
            <div className={ownerBars.length > 1 ? 'hidden lg:block' : 'block'}>
              <LiveBarBadge
                barName={bar?.name || barId}
                isLive={firebaseOnline && syncConnected}
                offlineLabel="Hors ligne"
                liveDetail="Régie Centrale"
                size="sm"
              />
            </div>
            <span className="font-mono text-xs text-zinc-300 tabular-nums lg:hidden">
              {activePresenceCount} en salle
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => setShowRemote(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 cursor-pointer whitespace-nowrap"
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Télécommande</span>
              <span className="sm:hidden">Zap</span>
            </button>
            <button
              type="button"
              onClick={() => setShowQR(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-600/10 px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-600/20 cursor-pointer whitespace-nowrap"
            >
              <QrCode className="h-3.5 w-3.5" />
              <span>QR Code</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenClient(barId)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-white/10 cursor-pointer whitespace-nowrap"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Vue Client</span>
              <span className="sm:hidden">Client</span>
            </button>
            <button
              type="button"
              onClick={() => setShowTvModal(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer whitespace-nowrap"
            >
              <MonitorPlay className="h-3.5 w-3.5" />
              <span>Écran TV</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 pb-24 sm:p-6 lg:pb-6">
          {hasTabConflict && (
            <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-amber-500/45 bg-amber-950/35 p-4 text-xs text-amber-100 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <div>
                  <p className="font-semibold text-white">
                    Un autre onglet Régie contrôle déjà cet établissement
                  </p>
                  <p className="mt-0.5 text-amber-200/90">
                    La lecture audio a été mise en pause sur cette fenêtre pour éviter les doublons de son.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={claimActiveRegieTab}
                className="min-h-[40px] shrink-0 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 whitespace-nowrap cursor-pointer"
              >
                Prendre la main sur cet onglet
              </button>
            </div>
          )}

          {bar?.suspended && (
            <div className="mb-6 flex items-start gap-3 rounded-2xl border border-red-500/45 bg-red-950/30 p-4 text-xs text-red-100">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <div>
                <p className="font-semibold text-white">Établissement suspendu par RL-Services Inc</p>
                <p className="mt-0.5 text-red-200">
                  Les nouvelles demandes clients sont bloquées jusqu’à réactivation.
                </p>
              </div>
            </div>
          )}

          {bar &&
            !bar.suspended &&
            localLibrary.length === 0 &&
            queue.length === 0 &&
            pendingRequests.length === 0 &&
            !currentTrack && (
              <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-red-600/25 bg-[#0A0A0C] p-4 text-xs">
                <div>
                  <p className="font-semibold text-white">Pour démarrer vite</p>
                  <p className="mt-0.5 text-zinc-400">
                    1. Ajoutez vos musiques (ou laissez YouTube activé) · 2. Affichez l’Écran TV et le QR Code · 3. Validez les demandes ci-dessous.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSection('library')}
                    className="min-h-[40px] rounded-lg border border-white/15 bg-black px-3 py-1.5 font-medium text-white hover:border-red-500/50 cursor-pointer"
                  >
                    Ajouter des musiques
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowQR(true)}
                    className="min-h-[40px] rounded-lg bg-red-600 px-3 py-1.5 font-semibold text-white hover:bg-red-500 cursor-pointer"
                  >
                    Afficher le QR Code
                  </button>
                </div>
              </div>
            )}

          {/* Master Player Deck */}
          {bar && (
            <RegiePlayerDeck
              barId={barId}
              bar={bar}
              elapsedSec={elapsedSec}
              maxDurationSec={maxDurationSec}
              remainingSec={remainingSec}
              progressPct={progressPct}
              canStartPlayback={queue.length > 0 || ambientTracks.length > 0}
              nextUpTrack={nextUpTrack}
              audioError={audioError}
              needsAudioUnlock={needsAudioUnlock}
              isPasswordUnverified={Boolean(isPasswordUser && !user?.emailVerified)}
              onSignInGoogle={signInGoogle}
              onOpenDiagnostic={() => {
                setSection('settings');
                setDiagnosticAutoRunToken((n) => n + 1);
              }}
              onUnlockAudio={handleUnlockAudio}
              onSetAudioError={setAudioError}
              onAdvance={handleAdvance}
              onMarkMissingLocalUnavailable={handleMarkMissingLocalUnavailable}
            />
          )}

          {/* SECTION: Console & Queue Moderation */}
          {section === 'console' && bar && (
            <RegieConsoleSection
              barId={barId}
              bar={bar}
              pendingRequests={pendingRequests}
              queue={queue}
              activePresenceCount={activePresenceCount}
              storedAudioIds={storedAudioIds}
              closingEvening={closingEvening}
              showTvDedications={showTvDedications}
              djBeepEnabled={djBeepEnabled}
              onToggleDjBeep={handleToggleDjBeep}
              onApplyEveningProfile={handleApplyEveningProfile}
              onToggleTvDedications={handleToggleTvDedications}
              onAcceptRequest={handleAcceptRequest}
              onAcceptAllPending={handleAcceptAllPending}
              onCloseEvening={handleCloseEvening}
              onQuickUpdateAnnouncement={handleQuickUpdateAnnouncement}
              onSortByLikes={handleSortQueueByLikes}
              onActionError={reportRegieActionError}
            />
          )}

          {/* SECTION: Local Library & Ambient */}
          {section === 'library' && bar && (
            <RegieLibrarySection
              localLibrary={localLibrary}
              storedAudioIds={storedAudioIds}
              importingFiles={importingFiles}
              librarySearch={librarySearch}
              libraryGenre={libraryGenre}
              editingTrack={editingTrack}
              batchBusy={batchUpdatingLibrary}
              importNotice={importNotice}
              onClearImportNotice={() => setImportNotice(null)}
              onLibrarySearchChange={setLibrarySearch}
              onLibraryGenreChange={setLibraryGenre}
              onImportAudioFiles={handleImportAudioFiles}
              onReattachTrackFile={handleReattachTrackFile}
              onSelectEditTrack={setEditingTrack}
              onSaveEditedTrack={handleSaveEditedTrack}
              onDeleteLocalTrack={handleDeleteLocalTrack}
              onBatchUpdateTracks={handleBatchUpdateTracks}
            />
          )}

          {/* SECTION: Dynamic Animation, Promos, Duel, VIP & Schedule */}
          {section === 'dynamic' && bar && (
            <RegieDynamicToolsSection
              barId={barId}
              bar={bar}
              localLibrary={localLibrary}
              queue={queue}
              promos={promos}
              duel={duel}
              schedule={schedule}
              spotlight={spotlight}
              tvTheme={tvTheme}
              onChangeTvTheme={handleChangeTvTheme}
              priorityPasses={priorityPasses}
              menu={menu}
              onMenuUpdated={(nextMenu) => setRelayMenu(nextMenu)}
              quiz={quiz}
              onQuizUpdated={(nextQuiz) => setRelayQuiz(nextQuiz)}
              social={social}
              onSocialUpdated={(nextSocial) => setRelaySocial(nextSocial)}
              tvBackup={tvBackup}
              onTvBackupUpdated={(nextTvBackup) => setRelayTvBackup(nextTvBackup)}
            />
          )}

          {/* SECTION: Technical & Settings */}
          {section === 'settings' && configDraft && (
            <RegieSettingsSection
              barId={barId}
              barNameDraft={barNameDraft}
              barLogoUrl={barLogoUrl}
              configDraft={configDraft}
              savedNotice={savedNotice}
              saveError={settingsError}
              storedAudioCount={storedAudioIds.size}
              localLibraryCount={localLibrary.length}
              firebaseOnline={firebaseOnline}
              syncConnected={syncConnected}
              isPasswordUser={isPasswordUser}
              isPasswordUnverified={Boolean(isPasswordUser && !user?.emailVerified)}
              userEmail={user?.email || null}
              diagnosticAutoRunToken={diagnosticAutoRunToken}
              onSignInGoogle={signInGoogle}
              onBarNameChange={setBarNameDraft}
              onSaveBarLogo={handleSaveBarLogo}
              onConfigChange={setConfigDraft}
              onSaveSettings={handleSaveSettings}
              onResetDefaults={() => setConfigDraft({...DEFAULT_BAR_CONFIG})}
              onOpenQR={() => setShowQR(true)}
              onOpenTV={() => setShowTvModal(true)}
              onOpenChangePassword={() => setShowChangePassword(true)}
            />
          )}

          {/* SECTION: Analytics & History */}
          {section === 'analytics' && (
            <RegieAnalyticsSection
              barId={barId}
              stats={stats}
              history={history}
              onOpenSummary={() =>
                setEveningSummaryReport(
                  buildEveningSummaryReport({history, stats, activePresenceCount})
                )
              }
            />
          )}
        </main>
      </div>

      {/* Fixed Bottom Navigation on Mobile/Tablet */}
      <nav
        aria-label="Navigation Régie"
        className="fixed inset-x-0 bottom-0 z-40 grid h-16 grid-cols-5 border-t border-white/10 bg-[#0A0A0C]/95 backdrop-blur-md lg:hidden"
      >
        {(
          [
            {id: 'console', label: 'Régie', Icon: Radio},
            {id: 'library', label: 'Musiques', Icon: HardDrive},
            {id: 'dynamic', label: 'Animation', Icon: Sparkles},
            {id: 'analytics', label: 'Stats', Icon: BarChart3},
            {id: 'settings', label: 'Réglages', Icon: Settings},
          ] as const
        ).map(({id, label, Icon}) => {
          const active = section === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`flex flex-col items-center justify-center gap-1 text-[10px] font-medium cursor-pointer ${
                active ? 'text-red-400' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {showQR && bar && (
        <QRCodeModal
          barId={barId}
          barName={bar.name}
          barLogoUrl={barLogoUrl}
          onClose={() => setShowQR(false)}
        />
      )}

      {showTvModal && bar && (
        <TvLaunchModal
          barId={barId}
          barName={bar.name}
          from="regie"
          onOpenCurrentScreen={() => onOpenTV(barId)}
          onClose={() => setShowTvModal(false)}
        />
      )}

      {showChangePassword && user && (
        <ChangePasswordModal
          accountLabel={formatAccountLabel(user.email, staffAccount?.displayName || staffAccount?.username)}
          onChangePassword={changeOwnPassword}
          onClose={() => setShowChangePassword(false)}
        />
      )}

      {eveningSummaryReport && bar && (
        <EveningSummaryModal
          barName={bar.name}
          report={eveningSummaryReport}
          onClose={() => setEveningSummaryReport(null)}
        />
      )}

      {showRemote && bar && (
        <RegieRemoteModal
          barId={barId}
          bar={bar}
          pendingRequests={pendingRequests}
          queueCount={queue.length}
          canStartPlayback={queue.length > 0 || ambientTracks.length > 0}
          spotlight={spotlight}
          onAdvance={handleAdvance}
          onAcceptRequest={handleAcceptRequest}
          onActionError={reportRegieActionError}
          onClose={() => setShowRemote(false)}
        />
      )}
    </div>
  );
};
