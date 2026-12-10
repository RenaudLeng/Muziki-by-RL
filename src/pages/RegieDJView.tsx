import {
  AlertTriangle,
  BarChart3,
  ExternalLink,
  HardDrive,
  KeyRound,
  LogOut,
  MonitorPlay,
  QrCode,
  Radio,
  Settings,
  ShieldAlert,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {BrandMark} from '../components/BrandMark';
import {ChangePasswordModal} from '../components/ChangePasswordModal';
import {PWAInstallButton} from '../components/PWAInstallButton';
import {QRCodeModal} from '../components/QRCodeModal';
import {RegieAnalyticsSection} from '../components/regie/RegieAnalyticsSection';
import {RegieAuthGate, RegieBarSetupScreen} from '../components/regie/RegieBarSetupScreen';
import {RegieConsoleSection} from '../components/regie/RegieConsoleSection';
import {RegieLibrarySection} from '../components/regie/RegieLibrarySection';
import {RegiePlayerDeck} from '../components/regie/RegiePlayerDeck';
import {RegieSettingsSection} from '../components/regie/RegieSettingsSection';
import {useAuthSession} from '../hooks/useAuthSession';
import {useBarRegieSync} from '../hooks/useBarSync';
import {formatAccountLabel} from '../lib/firebase';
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
  updateBarConfiguration,
  updateConnectedClientsCount,
} from '../services/mizikiEngine';
import {
  acceptAllPendingRequests,
  acceptRequestToQueue,
  rejectRequest,
  sortQueueByLikes,
} from '../services/regieQueueService';
import {fetchStaffAccount} from '../services/superAdminService';
import {
  BarConfiguration,
  BarDocument,
  LocalTrackMetaDocument,
  StaffAccountRecord,
  TrackRequestDocument,
} from '../types/miziki';

interface RegieDJViewProps {
  barId: string;
  onSelectBar: (barId: string) => void;
  onOpenTV: (barId: string) => void;
  onOpenClient: (barId: string) => void;
  onExit: () => void;
}

type RegieSection = 'console' | 'library' | 'settings' | 'analytics';

export const RegieDJView: React.FC<RegieDJViewProps> = ({
  barId,
  onSelectBar,
  onOpenTV,
  onOpenClient,
  onExit,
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
    syncConnected,
  } = useBarRegieSync(
    barId,
    user && !user.isAnonymous ? user.uid : null,
    staffAccount?.active ? staffAccount.assignedBarSlug : null
  );

  const [section, setSection] = useState<RegieSection>('console');
  const [ownerBars, setOwnerBars] = useState<BarDocument[]>([]);
  const [ownerBarsLoaded, setOwnerBarsLoaded] = useState(false);
  const [newBarName, setNewBarName] = useState(DEFAULT_VENUE_NAME);
  const [creatingBar, setCreatingBar] = useState(false);
  const [barError, setBarError] = useState<string | null>(null);

  const [showQR, setShowQR] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [closingEvening, setClosingEvening] = useState(false);
  const [batchUpdatingLibrary, setBatchUpdatingLibrary] = useState(false);
  const [storedAudioIds, setStoredAudioIds] = useState<Set<string>>(new Set());
  const [importingFiles, setImportingFiles] = useState(false);
  const [editingTrack, setEditingTrack] = useState<LocalTrackMetaDocument | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [needsAudioUnlock, setNeedsAudioUnlock] = useState(false);
  const [librarySearch, setLibrarySearch] = useState('');
  const [libraryGenre, setLibraryGenre] = useState('Tous');

  const [nowMs, setNowMs] = useState(() => Date.now());
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeObjectUrlRef = useRef<string | null>(null);
  const loadedLocalIdRef = useRef<string | null>(null);
  const advancingRef = useRef(false);
  const autoProcessingIdsRef = useRef<Set<string>>(new Set());

  // Settings local draft
  const [configDraft, setConfigDraft] = useState<BarConfiguration | null>(null);
  const [barNameDraft, setBarNameDraft] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (bar) {
      setConfigDraft(bar.configuration);
      setBarNameDraft(bar.name);
    }
  }, [bar]);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!user || user.isAnonymous) {
      setStaffAccount(null);
      setStaffLoaded(true);
      setOwnerBars([]);
      setOwnerBarsLoaded(false);
      return;
    }
    let active = true;
    setStaffLoaded(false);
    void (async () => {
      const account = await fetchStaffAccount(user.uid);
      if (!active) return;
      setStaffAccount(account);
      setStaffLoaded(true);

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
  }, [user, bar?.slug]);

  const hasBarAccess = Boolean(
    bar &&
      user &&
      (bar.ownerUid === user.uid ||
        (staffAccount?.active && staffAccount.assignedBarSlug === bar.slug))
  );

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

  // Sync connected client count to publicState
  useEffect(() => {
    if (!bar || !user || !hasBarAccess) return;
    if (bar.publicState.connectedClientsCount !== activePresenceCount) {
      void updateConnectedClientsCount({barId, count: activePresenceCount});
    }
  }, [bar, user, hasBarAccess, barId, activePresenceCount]);

  const currentTrack = bar?.currentTrack || null;
  const elapsedSec = computeElapsedSec(currentTrack, nowMs);
  const maxDurationSec = currentTrack?.maxDurationSec || bar?.configuration.maxTrackDurationSec || 180;
  const remainingSec = Math.max(0, maxDurationSec - elapsedSec);
  const progressPct = maxDurationSec > 0 ? Math.min(100, (elapsedSec / maxDurationSec) * 100) : 0;

  const handleAdvance = useCallback(
    async (stopOnly = false) => {
      if (!bar || !user || advancingRef.current) return;
      advancingRef.current = true;
      try {
        await advancePlayback({
          barId,
          ownerUid: bar.ownerUid,
          bar,
          queueItems: queue,
          ambientTracks,
          stats,
          stopOnly,
        });
      } finally {
        setTimeout(() => {
          advancingRef.current = false;
        }, 600);
      }
    },
    [bar, user, barId, queue, ambientTracks, stats]
  );

  // Automatic max-duration timer enforcement
  useEffect(() => {
    if (!bar || !user || !currentTrack) return;
    if (currentTrack.status !== 'playing' || bar.configuration.globalPaused) return;
    if (elapsedSec >= maxDurationSec && !advancingRef.current) {
      void handleAdvance(false);
    }
  }, [bar, user, currentTrack, elapsedSec, maxDurationSec, handleAdvance]);

  // Local HTMLAudioElement playback sync from IndexedDB
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const cleanupAudio = () => {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      if (activeObjectUrlRef.current) {
        URL.revokeObjectURL(activeObjectUrlRef.current);
        activeObjectUrlRef.current = null;
      }
      loadedLocalIdRef.current = null;
    };

    if (!currentTrack || currentTrack.source === 'youtube') {
      cleanupAudio();
      return;
    }

    const trackKey = `${currentTrack.id}:${currentTrack.localTrackId || ''}`;
    const shouldPlay =
      currentTrack.status === 'playing' && !(bar?.configuration.globalPaused ?? false);

    const targetVol = Math.max(0, Math.min(1, (bar?.configuration.volume ?? 80) / 100));
    audio.volume = targetVol;

    if (loadedLocalIdRef.current !== trackKey && currentTrack.localTrackId) {
      loadedLocalIdRef.current = trackKey;
      setAudioError(null);
      void getLocalAudioRecord(currentTrack.localTrackId).then((rec) => {
        if (!rec) {
          setAudioError(
            `Fichier audio introuvable sur cet appareil (« ${currentTrack.title} »).`
          );
          return;
        }
        if (activeObjectUrlRef.current) {
          URL.revokeObjectURL(activeObjectUrlRef.current);
        }
        const url = URL.createObjectURL(rec.blob);
        activeObjectUrlRef.current = url;
        audio.src = url;
        const targetStart = computeElapsedSec(currentTrack, Date.now());
        audio.onloadedmetadata = () => {
          if (targetStart > 2 && targetStart < audio.duration) {
            audio.currentTime = targetStart;
          }
          if (shouldPlay) {
            void audio.play().catch(() => setNeedsAudioUnlock(true));
          }
        };
      });
    } else {
      if (shouldPlay && audio.paused && audio.src) {
        void audio.play().catch(() => setNeedsAudioUnlock(true));
      } else if (!shouldPlay && !audio.paused) {
        audio.pause();
      }
    }
  }, [currentTrack, bar?.configuration.globalPaused, bar?.configuration.volume]);

  // Smooth fade-in / fade-out crossfade on local audio playback
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack || currentTrack.source === 'youtube') return;
    const baseVolume = Math.max(0, Math.min(1, (bar?.configuration.volume ?? 80) / 100));
    const shouldPlay =
      currentTrack.status === 'playing' && !(bar?.configuration.globalPaused ?? false);
    if (!shouldPlay || bar?.configuration.crossfadeEnabled === false) {
      audio.volume = baseVolume;
      return;
    }

    const fadeInFactor = elapsedSec < 1.5 ? Math.max(0.15, elapsedSec / 1.5) : 1;
    const naturalEnd =
      audio.duration && Number.isFinite(audio.duration) ? audio.duration : maxDurationSec;
    const effectiveEnd = Math.min(maxDurationSec, naturalEnd);
    const timeToEnd = effectiveEnd - elapsedSec;
    const fadeOutFactor =
      timeToEnd >= 0 && timeToEnd < 2 ? Math.max(0.05, timeToEnd / 2) : 1;

    audio.volume = Math.max(0, Math.min(1, baseVolume * Math.min(fadeInFactor, fadeOutFactor)));
  }, [
    currentTrack,
    elapsedSec,
    maxDurationSec,
    bar?.configuration.volume,
    bar?.configuration.globalPaused,
    bar?.configuration.crossfadeEnabled,
  ]);

  const handleUnlockAudio = () => {
    const audio = audioRef.current;
    if (!audio) return;
    void audio.play().then(() => setNeedsAudioUnlock(false));
  };

  const handleCreateOrOpenBar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const cleanName = newBarName.trim() || DEFAULT_VENUE_NAME;
    setCreatingBar(true);
    setBarError(null);
    const targetSlug = staffAccount?.assignedBarSlug || DEFAULT_VENUE_SLUG;
    try {
      let created: BarDocument;
      try {
        created = await createOrOpenBar({
          slug: targetSlug,
          name: cleanName,
          ownerUid: user.uid,
          ownerEmail: user.email || staffAccount?.authEmail || '',
        });
      } catch (firstErr) {
        if (firstErr instanceof Error && firstErr.message.includes('appartient déjà')) {
          const fallbackSlug =
            sanitizeBarSlug(cleanName) || `etablissement-${user.uid.slice(0, 6).toLowerCase()}`;
          created = await createOrOpenBar({
            slug: fallbackSlug,
            name: cleanName,
            ownerUid: user.uid,
            ownerEmail: user.email || '',
          });
        } else {
          throw firstErr;
        }
      }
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
    try {
      let nextOrder = ambientTracks.length;
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('audio/') && !/\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(file.name)) {
          continue;
        }
        const id = `loc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const durationSec = await extractAudioDuration(file);
        const parsed = parseTrackFilename(file.name);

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
      }
      await refreshIndexedDbKeys();
    } catch (err) {
      setAudioError(err instanceof Error ? err.message : 'Erreur lors de l’importation.');
    } finally {
      setImportingFiles(false);
    }
  };

  const handleDeleteLocalTrack = async (track: LocalTrackMetaDocument) => {
    await deleteLocalAudioRecord(track.id);
    await removeLocalTrackMeta({barId, trackId: track.id});
    await refreshIndexedDbKeys();
  };

  const handleSaveEditedTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTrack || !user || !bar) return;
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
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!configDraft) return;
    await updateBarConfiguration({
      barId,
      config: configDraft,
      name: barNameDraft,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const pendingRequests = useMemo(
    () => requests.filter((r) => r.status === 'pending'),
    [requests]
  );

  const handleAcceptRequest = useCallback(
    async (req: TrackRequestDocument, startImmediately = false) => {
      if (!bar || !user) return;
      const maxOrder = queue.reduce((m, q) => Math.max(m, q.order), 0);
      const shouldAutoStart =
        !bar.configuration.globalPaused &&
        ((!currentTrack && queue.length === 0) ||
          (startImmediately && (!currentTrack || currentTrack.source === 'ambient')));

      const createdItem = await acceptRequestToQueue({
        barId,
        ownerUid: bar.ownerUid,
        request: req,
        nextOrder: shouldAutoStart ? 0 : maxOrder + 1,
        newQueueCount: queue.length + 1,
      });

      if (shouldAutoStart) {
        await advancePlayback({
          barId,
          ownerUid: bar.ownerUid,
          bar,
          queueItems: [createdItem, ...queue],
          ambientTracks,
          stats,
          stopOnly: false,
        });
      }
    },
    [bar, user, barId, queue, currentTrack, ambientTracks, stats]
  );

  // Automatic validation of incoming requests when enabled in Régie settings
  useEffect(() => {
    if (!bar || !user || !hasBarAccess || bar.suspended || !bar.configuration.autoAcceptRequests) {
      return;
    }
    if (pendingRequests.length === 0) return;

    let projectedQueueCount = queue.length;
    for (const req of pendingRequests) {
      if (autoProcessingIdsRef.current.has(req.id)) continue;

      const blockedHit = findBlockedKeywordMatch(
        bar.configuration.blockedKeywordsText,
        req.title,
        req.artist,
        req.dedication
      );
      if (blockedHit) {
        autoProcessingIdsRef.current.add(req.id);
        void rejectRequest({
          barId,
          requestId: req.id,
          clientUid: req.uid,
        });
        continue;
      }

      if (projectedQueueCount >= bar.configuration.maxQueueLength) {
        continue;
      }
      autoProcessingIdsRef.current.add(req.id);
      projectedQueueCount += 1;
      void handleAcceptRequest(req, false);
    }
  }, [bar, user, hasBarAccess, barId, pendingRequests, queue.length, handleAcceptRequest]);

  const handleAcceptAllPending = async () => {
    if (!bar || !user || pendingRequests.length === 0) return;
    await acceptAllPendingRequests({
      barId,
      ownerUid: bar.ownerUid,
      pending: pendingRequests,
      currentQueue: queue,
      maxQueueLength: bar.configuration.maxQueueLength,
    });
  };

  const handleCloseEvening = async () => {
    if (!bar || !user) return;
    setClosingEvening(true);
    try {
      await closeEveningSession({
        barId,
        ownerUid: bar.ownerUid,
        pendingRequests,
        queueItems: queue,
      });
    } finally {
      setClosingEvening(false);
    }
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
  };

  const handleSortQueueByLikes = async () => {
    if (!bar || queue.length < 2) return;
    await sortQueueByLikes({barId, queue});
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
    } finally {
      setBatchUpdatingLibrary(false);
    }
  };

  const handleMarkMissingLocalUnavailable = async () => {
    if (!user || !bar || !currentTrack?.localTrackId) return;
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
  };

  // Sign-in gate for Régie DJ
  if (authReady && (!user || user.isAnonymous)) {
    return (
      <RegieAuthGate
        authError={authError}
        authBusy={authBusy}
        onSignInCredentials={signInWithCredentials}
        onSignInGoogle={signInGoogle}
        onExit={onExit}
      />
    );
  }

  // Disabled staff account notice
  if (staffLoaded && staffAccount && !staffAccount.active) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#000000] p-6 text-zinc-100">
        <div className="w-full max-w-md rounded-2xl border border-red-500/35 bg-[#0A0A0C] p-6 sm:p-8">
          <div className="flex items-center gap-3 text-red-400">
            <ShieldAlert className="h-6 w-6 shrink-0" />
            <h1 className="font-display text-lg font-bold text-white">Compte désactivé</h1>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-zinc-300">
            L’accès Régie pour <strong className="text-white">{staffAccount.username}</strong> a été suspendu par le SuperAdmin.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="min-h-[44px] w-full rounded-xl bg-red-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
            >
              Se déconnecter
            </button>
            <button
              type="button"
              onClick={onExit}
              className="min-h-[44px] w-full rounded-xl border border-white/10 px-4 py-2.5 text-xs text-zinc-300 hover:bg-white/5 cursor-pointer"
            >
              Retour à l’accueil
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Bar Setup / Creation if no venue exists yet
  if (!loading && ownerBarsLoaded && staffLoaded && user && !hasBarAccess) {
    return (
      <RegieBarSetupScreen
        newBarName={newBarName}
        creatingBar={creatingBar}
        barError={barError}
        onNewBarNameChange={setNewBarName}
        onCreateOrOpenBar={handleCreateOrOpenBar}
        onSignOut={signOutUser}
        onExit={onExit}
      />
    );
  }

  return (
    <div className="flex min-h-screen bg-[#000000] text-zinc-100">
      {/* Hidden local audio player bound to IndexedDB Blobs */}
      <audio
        ref={audioRef}
        onEnded={() => void handleAdvance(false)}
        onError={() => {
          setAudioError('Erreur de lecture du fichier audio local. Passage au morceau suivant recommandé.');
        }}
      />

      {/* Desktop Sidebar (240px) */}
      <aside className="hidden w-60 shrink-0 flex-col justify-between border-r border-white/10 bg-black p-5 lg:flex">
        <div>
          <button
            type="button"
            onClick={onExit}
            className="block w-full text-left cursor-pointer"
          >
            <BrandMark size="md" />
            <p className="mt-2 truncate font-display text-xs font-semibold text-red-400">
              {bar?.name || barId}
            </p>
          </button>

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
          <div className="flex items-center gap-3">
            <button type="button" onClick={onExit} className="lg:hidden cursor-pointer">
              <BrandMark size="sm" />
            </button>
            <span className="truncate font-display text-sm font-bold text-white sm:text-base lg:hidden">
              {bar?.name || barId}
            </span>
            <span className="hidden text-sm text-zinc-300 lg:inline">
              Régie Centrale · <strong className="text-white">{bar?.name}</strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <PWAInstallButton compact />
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
              onClick={() => onOpenTV(barId)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer whitespace-nowrap"
            >
              <MonitorPlay className="h-3.5 w-3.5" />
              <span>Écran TV</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 pb-24 sm:p-6 lg:pb-6">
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
              audioError={audioError}
              needsAudioUnlock={needsAudioUnlock}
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
              onAcceptRequest={handleAcceptRequest}
              onAcceptAllPending={handleAcceptAllPending}
              onCloseEvening={handleCloseEvening}
              onQuickUpdateAnnouncement={handleQuickUpdateAnnouncement}
              onSortByLikes={handleSortQueueByLikes}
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
              onLibrarySearchChange={setLibrarySearch}
              onLibraryGenreChange={setLibraryGenre}
              onImportAudioFiles={handleImportAudioFiles}
              onSelectEditTrack={setEditingTrack}
              onSaveEditedTrack={handleSaveEditedTrack}
              onDeleteLocalTrack={handleDeleteLocalTrack}
              onBatchUpdateTracks={handleBatchUpdateTracks}
            />
          )}

          {/* SECTION: Technical & Settings */}
          {section === 'settings' && configDraft && (
            <RegieSettingsSection
              barId={barId}
              barNameDraft={barNameDraft}
              configDraft={configDraft}
              savedNotice={savedNotice}
              storedAudioCount={storedAudioIds.size}
              localLibraryCount={localLibrary.length}
              firebaseOnline={firebaseOnline}
              syncConnected={syncConnected}
              isPasswordUser={isPasswordUser}
              onBarNameChange={setBarNameDraft}
              onConfigChange={setConfigDraft}
              onSaveSettings={handleSaveSettings}
              onResetDefaults={() => setConfigDraft({...DEFAULT_BAR_CONFIG})}
              onOpenQR={() => setShowQR(true)}
              onOpenTV={() => onOpenTV(barId)}
              onOpenChangePassword={() => setShowChangePassword(true)}
            />
          )}

          {/* SECTION: Analytics & History */}
          {section === 'analytics' && (
            <RegieAnalyticsSection barId={barId} stats={stats} history={history} />
          )}
        </main>
      </div>

      {/* Fixed Bottom Navigation on Mobile/Tablet */}
      <nav
        aria-label="Navigation Régie"
        className="fixed inset-x-0 bottom-0 z-40 grid h-16 grid-cols-4 border-t border-white/10 bg-[#0A0A0C]/95 backdrop-blur-md lg:hidden"
      >
        {(
          [
            {id: 'console', label: 'Régie', Icon: Radio},
            {id: 'library', label: 'Musiques', Icon: HardDrive},
            {id: 'analytics', label: 'Stats', Icon: BarChart3},
            {id: 'settings', label: 'Technique', Icon: Settings},
          ] as const
        ).map(({id, label, Icon}) => {
          const active = section === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium cursor-pointer ${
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
        <QRCodeModal barId={barId} barName={bar.name} onClose={() => setShowQR(false)} />
      )}

      {showChangePassword && user && (
        <ChangePasswordModal
          accountLabel={formatAccountLabel(user.email, staffAccount?.displayName || staffAccount?.username)}
          onChangePassword={changeOwnPassword}
          onClose={() => setShowChangePassword(false)}
        />
      )}
    </div>
  );
};
