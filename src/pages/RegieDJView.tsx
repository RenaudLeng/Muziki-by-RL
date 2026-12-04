import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BarChart3,
  Check,
  CheckCheck,
  Disc3,
  ExternalLink,
  FolderUp,
  HardDrive,
  ListMusic,
  LogOut,
  MonitorPlay,
  Pause,
  Play,
  QrCode,
  Radio,
  Search,
  Settings,
  SkipForward,
  Square,
  Trash2,
  Users,
  Volume2,
  X,
  Youtube,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {BrandMark} from '../components/BrandMark';
import {PWAInstallButton} from '../components/PWAInstallButton';
import {QRCodeModal} from '../components/QRCodeModal';
import {YouTubePlayer} from '../components/YouTubePlayer';
import {useAuthSession} from '../hooks/useAuthSession';
import {useBarRegieSync} from '../hooks/useBarSync';
import {
  deleteLocalAudioRecord,
  extractAudioDuration,
  getLocalAudioRecord,
  listStoredAudioIdsForBar,
  parseTrackFilename,
  saveLocalAudioRecord,
} from '../services/localAudioStore';
import {
  acceptAllPendingRequests,
  acceptRequestToQueue,
  advancePlayback,
  clearEntireQueue,
  clearSingleHistory,
  computeElapsedSec,
  createOrOpenBar,
  formatDuration,
  listOwnerBars,
  rejectRequest,
  removeLocalTrackMeta,
  removeQueueItem,
  sanitizeBarSlug,
  swapQueueOrder,
  syncLocalTrackMeta,
  toggleTrackPlayPause,
  updateBarConfiguration,
  updateConnectedClientsCount,
} from '../services/mizikiEngine';
import {
  BarConfiguration,
  BarDocument,
  LocalTrackMetaDocument,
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

const GENRES = [
  'Afrobeats',
  'Ndombolo',
  'Coupé-Décalé',
  'Amapiano',
  'Bikutsi',
  'Zouk',
  'Hip-Hop',
  'R&B',
  'Lounge',
  'Autre',
];

export const RegieDJView: React.FC<RegieDJViewProps> = ({
  barId,
  onSelectBar,
  onOpenTV,
  onOpenClient,
  onExit,
}) => {
  const {user, authReady, authError, firebaseOnline, signInGoogle, signOutUser} =
    useAuthSession(false);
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
  } = useBarRegieSync(barId, user?.uid || null);

  const [section, setSection] = useState<RegieSection>('console');
  const [ownerBars, setOwnerBars] = useState<BarDocument[]>([]);
  const [newBarName, setNewBarName] = useState('Le Mbolo Lounge');
  const [newBarSlug, setNewBarSlug] = useState(barId || 'le-mbolo-lounge');
  const [creatingBar, setCreatingBar] = useState(false);
  const [barError, setBarError] = useState<string | null>(null);

  const [showQR, setShowQR] = useState(false);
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
    if (!user) return;
    void listOwnerBars(user.uid).then(setOwnerBars);
  }, [user, bar]);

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
    if (!bar || !user || bar.ownerUid !== user.uid) return;
    if (bar.publicState.connectedClientsCount !== activePresenceCount) {
      void updateConnectedClientsCount({barId, count: activePresenceCount});
    }
  }, [bar, user, barId, activePresenceCount]);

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
          ownerUid: user.uid,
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

    audio.volume = Math.max(0, Math.min(1, (bar?.configuration.volume ?? 80) / 100));

    if (loadedLocalIdRef.current !== trackKey && currentTrack.localTrackId) {
      loadedLocalIdRef.current = trackKey;
      setAudioError(null);
      void getLocalAudioRecord(currentTrack.localTrackId).then((rec) => {
        if (!rec) {
          setAudioError(
            `Fichier audio introuvable dans l’IndexedDB de cet ordinateur (« ${currentTrack.title} »).`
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

  const handleUnlockAudio = () => {
    const audio = audioRef.current;
    if (!audio) return;
    void audio.play().then(() => setNeedsAudioUnlock(false));
  };

  const handleCreateOrOpenBar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setCreatingBar(true);
    setBarError(null);
    try {
      const created = await createOrOpenBar({
        slug: newBarSlug,
        name: newBarName,
        ownerUid: user.uid,
        ownerEmail: user.email || '',
      });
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
          ownerUid: user.uid,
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
    if (!editingTrack || !user) return;
    await syncLocalTrackMeta({
      barId,
      ownerUid: user.uid,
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

  const handleAcceptRequest = async (req: TrackRequestDocument, startImmediately = false) => {
    if (!bar || !user) return;
    const maxOrder = queue.reduce((m, q) => Math.max(m, q.order), 0);
    const shouldAutoStart =
      !bar.configuration.globalPaused &&
      ((!currentTrack && queue.length === 0) ||
        (startImmediately && (!currentTrack || currentTrack.source === 'ambient')));

    const createdItem = await acceptRequestToQueue({
      barId,
      ownerUid: user.uid,
      request: req,
      nextOrder: shouldAutoStart ? 0 : maxOrder + 1,
      newQueueCount: queue.length + 1,
    });

    if (shouldAutoStart) {
      await advancePlayback({
        barId,
        ownerUid: user.uid,
        bar,
        queueItems: [createdItem, ...queue],
        ambientTracks,
        stats,
        stopOnly: false,
      });
    }
  };

  const handleAcceptAllPending = async () => {
    if (!bar || !user || pendingRequests.length === 0) return;
    await acceptAllPendingRequests({
      barId,
      ownerUid: user.uid,
      pending: pendingRequests,
      currentQueue: queue,
      maxQueueLength: bar.configuration.maxQueueLength,
    });
  };

  const handleMarkMissingLocalUnavailable = async () => {
    if (!user || !currentTrack?.localTrackId) return;
    const meta = localLibrary.find((t) => t.id === currentTrack.localTrackId);
    if (meta) {
      await syncLocalTrackMeta({
        barId,
        ownerUid: user.uid,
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
      <div className="flex min-h-screen items-center justify-center bg-[#000000] p-6 text-zinc-100">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0A0A0C] p-8 shadow-2xl">
          <BrandMark size="md" />
          <div className="mt-4">
            <h1 className="font-display text-xl font-bold text-white">Régie DJ & Modération</h1>
            <p className="text-xs text-zinc-400">Accès gestionnaire sécurisé</p>
          </div>
          <p className="mt-5 text-sm leading-relaxed text-zinc-300">
            Connectez-vous avec votre compte Google pour ouvrir la régie de votre établissement, importer votre bibliothèque locale et contrôler la diffusion Bluetooth.
          </p>
          {authError && (
            <div className="mt-4 rounded-xl border border-red-500/30 bg-red-950/30 p-3 text-xs text-red-200">
              {authError}
            </div>
          )}
          <div className="mt-6 flex flex-col gap-3">
            <button
              type="button"
              onClick={() => void signInGoogle()}
              className="w-full rounded-xl bg-red-600 py-3 text-sm font-semibold text-white hover:bg-red-500 cursor-pointer"
            >
              Se connecter avec Google
            </button>
            <button
              type="button"
              onClick={onExit}
              className="w-full rounded-xl border border-white/10 py-2.5 text-xs font-medium text-zinc-300 hover:bg-white/5 cursor-pointer"
            >
              Retour à l’accueil
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Bar Setup / Creation if bar doesn't exist yet or belongs to someone else
  if (!loading && user && (!bar || bar.ownerUid !== user.uid)) {
    return (
      <div className="min-h-screen bg-[#000000] p-6 text-zinc-100">
        <div className="mx-auto max-w-2xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <BrandMark size="sm" />
              <span className="font-display text-lg font-bold text-white">
                Configuration de l’établissement
              </span>
            </div>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Déconnexion</span>
            </button>
          </div>

          {ownerBars.length > 0 && (
            <div className="mt-6 rounded-2xl border border-white/10 bg-[#0A0A0C] p-6">
              <h2 className="font-display text-base font-semibold text-white">
                Vos établissements existants
              </h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {ownerBars.map((b) => (
                  <button
                    key={b.slug}
                    type="button"
                    onClick={() => onSelectBar(b.slug)}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-[#000000] px-4 py-3 text-left hover:border-red-500/40 cursor-pointer"
                  >
                    <div>
                      <p className="text-sm font-semibold text-white">{b.name}</p>
                      <p className="font-mono text-xs text-zinc-400">{b.slug}</p>
                    </div>
                    <span className="text-xs font-semibold text-red-400">Ouvrir</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <form
            onSubmit={(e) => void handleCreateOrOpenBar(e)}
            className="mt-6 rounded-2xl border border-white/10 bg-[#0A0A0C] p-6"
          >
            <h2 className="font-display text-lg font-semibold text-white">
              Créer un nouvel espace bar / lounge
            </h2>
            {bar && bar.ownerUid !== user.uid && (
              <p className="mt-2 text-xs text-red-300">
                L’identifiant « {barId} » est déjà géré par un autre compte. Choisissez un nouvel identifiant pour votre établissement.
              </p>
            )}
            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-300">
                  Nom du bar ou restaurant
                </label>
                <input
                  type="text"
                  required
                  value={newBarName}
                  onChange={(e) => {
                    setNewBarName(e.target.value);
                    setNewBarSlug(sanitizeBarSlug(e.target.value));
                  }}
                  className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#000000] px-3.5 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-300">
                  Identifiant URL (slug unique)
                </label>
                <input
                  type="text"
                  required
                  value={newBarSlug}
                  onChange={(e) => setNewBarSlug(sanitizeBarSlug(e.target.value))}
                  className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#000000] px-3.5 py-2.5 font-mono text-sm text-white focus:border-red-500 focus:outline-none"
                />
              </div>
              {barError && <p className="text-xs text-red-400">{barError}</p>}
              <div className="flex gap-3">
                <button
                  type="submit"
                  disabled={creatingBar}
                  className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-60 cursor-pointer"
                >
                  {creatingBar ? 'Création...' : 'Créer et ouvrir la Régie'}
                </button>
                <button
                  type="button"
                  onClick={onExit}
                  className="rounded-xl border border-white/10 px-4 py-2.5 text-xs text-zinc-300 hover:bg-white/5 cursor-pointer"
                >
                  Accueil
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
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
              <span>Bibliothèque ({localLibrary.length})</span>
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
              <span>Règles & Paramètres</span>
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
          {ownerBars.length > 1 && (
            <div>
              <label htmlFor="regie-bar-switch" className="block text-[11px] text-zinc-400">
                Changer de lieu
              </label>
              <select
                id="regie-bar-switch"
                value={barId}
                onChange={(e) => onSelectBar(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/15 bg-[#0A0A0C] px-2.5 py-1.5 text-xs text-white focus:border-red-500 focus:outline-none"
              >
                {ownerBars.map((b) => (
                  <option key={b.slug} value={b.slug}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="flex items-center justify-between text-zinc-400">
            <span>Clients connectés</span>
            <span className="font-mono font-semibold text-white tabular-nums">
              {activePresenceCount}
            </span>
          </div>
          <div className="flex items-center justify-between text-zinc-400">
            <span>Firebase</span>
            <span className={firebaseOnline && syncConnected ? 'text-emerald-400' : 'text-red-400'}>
              {firebaseOnline && syncConnected ? 'Synchronisé' : 'Hors ligne'}
            </span>
          </div>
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
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 bg-black px-6 py-3.5">
          <div className="flex items-center gap-3">
            <div className="lg:hidden">
              <BrandMark size="sm" />
            </div>
            <span className="font-display text-base font-bold text-white lg:hidden">
              {bar?.name || barId}
            </span>
            <span className="hidden text-sm text-zinc-300 lg:inline">
              Régie Centrale · <strong className="text-white">{bar?.name}</strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => setShowQR(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-600/10 px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-600/20 cursor-pointer"
            >
              <QrCode className="h-3.5 w-3.5" />
              <span>QR Code</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenClient(barId)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-white/10 cursor-pointer"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Vue Client</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenTV(barId)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
            >
              <MonitorPlay className="h-3.5 w-3.5" />
              <span>Écran TV</span>
            </button>
          </div>
        </header>

        {/* Mobile Section Switcher */}
        <div className="flex gap-1 overflow-x-auto border-b border-white/10 bg-[#0A0A0C] px-4 py-2 lg:hidden">
          {(
            [
              ['console', 'Régie'],
              ['library', 'Bibliothèque'],
              ['settings', 'Paramètres'],
              ['analytics', 'Stats'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                section === id ? 'bg-red-600 text-white' : 'text-zinc-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <main className="mx-auto w-full max-w-7xl flex-1 p-6">
          {bar?.suspended && (
            <div className="mb-6 flex items-start gap-3 rounded-2xl border border-red-500/45 bg-red-950/30 p-4 text-xs text-red-100">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <div>
                <p className="font-semibold text-white">Établissement suspendu par RL-Services Inc</p>
                <p className="mt-0.5 text-red-200">
                  Les nouvelles demandes clients sont bloquées jusqu’à réactivation par l’administration de la plateforme.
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
                  <p className="font-semibold text-white">Mise en route rapide de votre salle</p>
                  <p className="mt-0.5 text-zinc-400">
                    1. Importez vos MP3 (ou laissez YouTube activé) · 2. Projetez l’Écran TV / QR Code · 3. Validez les demandes clients ci-dessous.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSection('library')}
                    className="rounded-lg border border-white/15 bg-black px-3 py-1.5 font-medium text-white hover:border-red-500/50 cursor-pointer"
                  >
                    Importer des MP3
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowQR(true)}
                    className="rounded-lg bg-red-600 px-3 py-1.5 font-semibold text-white hover:bg-red-500 cursor-pointer"
                  >
                    Partager QR Code
                  </button>
                </div>
              </div>
            )}

          {/* Master Player Deck (Always accessible on Console) */}
          {bar && (
            <section className="mb-6 rounded-2xl border border-white/10 bg-[#0A0A0C] p-6">
              <div className="grid items-center gap-6 lg:grid-cols-12">
                {/* Media Preview / YouTube Official Player */}
                <div className="lg:col-span-4">
                  {currentTrack?.source === 'youtube' && currentTrack.youtubeVideoId ? (
                    <YouTubePlayer
                      videoId={currentTrack.youtubeVideoId}
                      isPlaying={
                        currentTrack.status === 'playing' && !bar.configuration.globalPaused
                      }
                      volume={bar.configuration.volume}
                      startAtSec={elapsedSec}
                      onEnded={() => void handleAdvance(false)}
                      onErrorFallback={(msg) => setAudioError(msg)}
                      className="aspect-video w-full"
                    />
                  ) : (
                    <div className="flex items-center gap-4">
                      <img
                        src="/src/assets/images/vinyl_lounge_cover_1796374918858.jpg"
                        alt={currentTrack?.title || 'En attente'}
                        referrerPolicy="no-referrer"
                        className="h-24 w-24 shrink-0 rounded-2xl border border-red-500/20 object-cover"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-red-400">
                          {currentTrack
                            ? currentTrack.source === 'ambient'
                              ? 'Ambiance locale'
                              : 'Fichier local (IndexedDB)'
                            : 'Lecteur prêt'}
                        </p>
                        <h2 className="mt-1 truncate font-display text-xl font-bold text-white">
                          {currentTrack?.title || 'Aucun titre en lecture'}
                        </h2>
                        <p className="truncate text-sm text-zinc-300">
                          {currentTrack?.artist || 'Lancez la file ou la playlist d’ambiance'}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Track Info + Progress + Transport Controls */}
                <div className="space-y-4 lg:col-span-8">
                  {currentTrack?.source === 'youtube' && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="truncate font-display text-xl font-bold text-white">
                          {currentTrack.title}
                        </h2>
                        <p className="truncate text-sm text-zinc-300">
                          {currentTrack.artist} · YouTube Officiel
                        </p>
                      </div>
                      <span className="text-xs font-medium text-red-300">
                        Demandé par {currentTrack.clientName}
                      </span>
                    </div>
                  )}

                  {currentTrack && currentTrack.source !== 'youtube' && (
                    <div className="flex items-center justify-between text-xs text-zinc-400">
                      <span>
                        Client : <strong className="text-red-300">{currentTrack.clientName}</strong>
                      </span>
                      <span>
                        {currentTrack.status === 'paused' || bar.configuration.globalPaused
                          ? 'En pause'
                          : 'Lecture en cours'}
                      </span>
                    </div>
                  )}

                  {currentTrack?.dedication && (
                    <div className="rounded-xl border border-red-500/25 bg-black px-3.5 py-2 text-xs text-red-100">
                      Dédicace à l’écran : <span className="font-medium text-white">« {currentTrack.dedication} »</span>
                    </div>
                  )}

                  {/* Progress & Chronometer */}
                  <div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-red-600 transition-all duration-300"
                        style={{width: `${progressPct}%`}}
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between font-mono text-xs text-zinc-400 tabular-nums">
                      <span>Écoulé : {formatDuration(elapsedSec)}</span>
                      <span className="text-red-400 font-semibold">
                        Restant : {formatDuration(remainingSec)}
                      </span>
                      <span>Max : {formatDuration(maxDurationSec)}</span>
                    </div>
                  </div>

                  {audioError && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/30 bg-red-950/30 px-3.5 py-2.5 text-xs text-red-200">
                      <span>{audioError}</span>
                      <div className="flex items-center gap-2">
                        {currentTrack?.localTrackId && (
                          <button
                            type="button"
                            onClick={() => void handleMarkMissingLocalUnavailable()}
                            className="rounded-lg border border-red-400/40 px-2.5 py-1 font-medium text-red-200 hover:bg-red-500/20 cursor-pointer"
                          >
                            Masquer ce titre
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleAdvance(false)}
                          className="rounded-lg bg-red-500 px-3 py-1 font-semibold text-white cursor-pointer"
                        >
                          Passer au suivant
                        </button>
                      </div>
                    </div>
                  )}

                  {needsAudioUnlock && (
                    <button
                      type="button"
                      onClick={handleUnlockAudio}
                      className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
                    >
                      Activer la sortie audio du navigateur
                    </button>
                  )}

                  {/* Controls Row */}
                  <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {!currentTrack ? (
                        <button
                          type="button"
                          onClick={() => void handleAdvance(false)}
                          disabled={queue.length === 0 && ambientTracks.length === 0}
                          className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-50 cursor-pointer"
                        >
                          <Play className="h-4 w-4" />
                          <span>Lancer la lecture</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            void toggleTrackPlayPause({barId, currentTrack})
                          }
                          className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
                        >
                          {currentTrack.status === 'playing' ? (
                            <>
                              <Pause className="h-4 w-4" />
                              <span>Pause</span>
                            </>
                          ) : (
                            <>
                              <Play className="h-4 w-4" />
                              <span>Reprendre</span>
                            </>
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => void handleAdvance(false)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-medium text-white hover:bg-white/10 cursor-pointer"
                      >
                        <SkipForward className="h-4 w-4" />
                        <span>Suivant</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleAdvance(true)}
                        disabled={!currentTrack}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-medium text-zinc-300 hover:bg-white/10 disabled:opacity-40 cursor-pointer"
                      >
                        <Square className="h-3.5 w-3.5" />
                        <span>Arrêter</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          void updateBarConfiguration({
                            barId,
                            config: {
                              ...bar.configuration,
                              globalPaused: !bar.configuration.globalPaused,
                            },
                          })
                        }
                        className={`rounded-xl border px-3 py-2.5 text-xs font-medium cursor-pointer ${
                          bar.configuration.globalPaused
                            ? 'border-red-500/40 bg-red-500/20 text-red-200'
                            : 'border-white/15 bg-white/5 text-zinc-300 hover:bg-white/10'
                        }`}
                      >
                        {bar.configuration.globalPaused ? 'Pause générale ACTIVE' : 'Pause générale'}
                      </button>
                    </div>

                    {/* Volume & Quick Toggles */}
                    <div className="flex flex-wrap items-center gap-4">
                      <label className="flex items-center gap-2 text-xs text-zinc-300">
                        <Volume2 className="h-4 w-4 text-red-400" />
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={bar.configuration.volume}
                          onChange={(e) =>
                            void updateBarConfiguration({
                              barId,
                              config: {
                                ...bar.configuration,
                                volume: Number(e.target.value),
                              },
                            })
                          }
                          className="w-24 accent-red-600 cursor-pointer"
                        />
                        <span className="w-8 font-mono tabular-nums">{bar.configuration.volume}%</span>
                      </label>

                      <button
                        type="button"
                        onClick={() =>
                          void updateBarConfiguration({
                            barId,
                            config: {
                              ...bar.configuration,
                              ambientEnabled: !bar.configuration.ambientEnabled,
                            },
                          })
                        }
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                          bar.configuration.ambientEnabled
                            ? 'border-red-500/40 bg-red-600/15 text-red-300'
                            : 'border-white/10 text-zinc-400'
                        }`}
                      >
                        Ambiance auto : {bar.configuration.ambientEnabled ? 'ON' : 'OFF'}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          void updateBarConfiguration({
                            barId,
                            config: {
                              ...bar.configuration,
                              queueOpen: !bar.configuration.queueOpen,
                            },
                          })
                        }
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                          bar.configuration.queueOpen
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                            : 'border-red-500/30 bg-red-500/10 text-red-300'
                        }`}
                      >
                        File : {bar.configuration.queueOpen ? 'Ouverte' : 'Fermée'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* SECTION: Console & Queue Moderation */}
          {section === 'console' && bar && (
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Pending Requests Moderation */}
              <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5 lg:col-span-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-semibold text-white">
                    Demandes à valider ({pendingRequests.length})
                  </h3>
                  <div className="flex items-center gap-3">
                    {pendingRequests.length > 1 &&
                      queue.length < bar.configuration.maxQueueLength && (
                        <button
                          type="button"
                          onClick={() => void handleAcceptAllPending()}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          <span>Tout accepter</span>
                        </button>
                      )}
                    <span className="inline-flex items-center gap-1.5 text-xs text-zinc-400 font-mono tabular-nums">
                      <Users className="h-3.5 w-3.5 text-red-400" />
                      {activePresenceCount} clients
                    </span>
                  </div>
                </div>

                {pendingRequests.length === 0 ? (
                  <div className="mt-6 rounded-xl border border-dashed border-white/10 py-10 text-center text-sm text-zinc-400">
                    Aucune demande en attente de modération.
                  </div>
                ) : (
                  <div className="mt-4 divide-y divide-white/10">
                    {pendingRequests.map((req) => (
                      <div key={req.id} className="flex items-center justify-between gap-3 py-3.5">
                        <div className="flex min-w-0 items-center gap-3">
                          {req.source === 'youtube' ? (
                            <Youtube className="h-5 w-5 shrink-0 text-red-400" />
                          ) : (
                            <HardDrive className="h-5 w-5 shrink-0 text-zinc-300" />
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-white">{req.title}</p>
                            <p className="truncate text-xs text-zinc-400">
                              {req.artist} · Client :{' '}
                              <span className="text-red-300">{req.nickname}</span> ·{' '}
                              {req.source === 'youtube' ? 'YouTube' : 'Local'}
                            </p>
                            {req.dedication && (
                              <p className="mt-1 line-clamp-2 text-xs text-red-200/90">
                                Dédicace : « {req.dedication} »
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {(!currentTrack || currentTrack.source === 'ambient') &&
                            !bar.configuration.globalPaused && (
                              <button
                                type="button"
                                onClick={() => void handleAcceptRequest(req, true)}
                                className="inline-flex h-9 items-center gap-1 rounded-lg bg-red-600 px-2.5 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
                                title="Accepter et lire maintenant"
                              >
                                <Play className="h-3.5 w-3.5" />
                                <span className="hidden sm:inline">Lire</span>
                              </button>
                            )}
                          <button
                            type="button"
                            onClick={() => void handleAcceptRequest(req, false)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 cursor-pointer"
                            title="Accepter dans la file"
                          >
                            <Check className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void rejectRequest({
                                barId,
                                requestId: req.id,
                                clientUid: req.uid,
                              })
                            }
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-red-500/15 text-red-300 hover:bg-red-500/25 cursor-pointer"
                            title="Refuser"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Official Queue */}
              <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5 lg:col-span-6">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-semibold text-white">
                    File officielle ({queue.length} / {bar.configuration.maxQueueLength})
                  </h3>
                  {queue.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void clearEntireQueue({barId, items: queue})}
                      className="text-xs font-medium text-red-300 hover:text-red-200 cursor-pointer"
                    >
                      Vider la file
                    </button>
                  )}
                </div>

                {queue.length === 0 ? (
                  <div className="mt-6 rounded-xl border border-dashed border-white/10 py-10 text-center text-sm text-zinc-400">
                    <ListMusic className="mx-auto h-7 w-7 text-zinc-500" />
                    <p className="mt-2">
                      File vide —{' '}
                      {bar.configuration.ambientEnabled
                        ? 'la playlist d’ambiance prend le relais.'
                        : 'en attente de passages.'}
                    </p>
                  </div>
                ) : (
                  <div className="mt-4 divide-y divide-white/10">
                    {queue.map((item, idx) => (
                      <div key={item.id} className="flex items-center justify-between gap-3 py-3.5">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="w-6 font-mono text-sm font-bold text-red-400 tabular-nums">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-white">{item.title}</p>
                            <p className="truncate text-xs text-zinc-400">
                              {item.artist} · <span className="text-red-300">{item.clientName}</span>{' '}
                              · {item.source === 'youtube' ? 'YouTube' : 'Local'}
                            </p>
                            {item.dedication && (
                              <p className="mt-0.5 truncate text-xs text-red-200/85">
                                « {item.dedication} »
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() =>
                              void swapQueueOrder({
                                barId,
                                first: item,
                                second: queue[idx - 1],
                              })
                            }
                            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white disabled:opacity-30 cursor-pointer"
                            title="Monter"
                          >
                            <ArrowUp className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === queue.length - 1}
                            onClick={() =>
                              void swapQueueOrder({
                                barId,
                                first: item,
                                second: queue[idx + 1],
                              })
                            }
                            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white disabled:opacity-30 cursor-pointer"
                            title="Descendre"
                          >
                            <ArrowDown className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void removeQueueItem({
                                barId,
                                item,
                                remainingCount: queue.length - 1,
                              })
                            }
                            className="rounded-lg p-1.5 text-red-400 hover:bg-red-500/15 cursor-pointer"
                            title="Retirer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* SECTION: Local Library (IndexedDB) & Ambient */}
          {section === 'library' && bar && (
            <div className="space-y-6">
              <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-white">
                      Bibliothèque audio locale (IndexedDB)
                    </h3>
                    <p className="mt-1 text-xs text-zinc-400">
                      Vos fichiers MP3/WAV/M4A restent sur cet ordinateur sans jamais être envoyés sur Firebase.
                    </p>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-500">
                    <FolderUp className="h-4 w-4" />
                    <span>{importingFiles ? 'Importation...' : 'Importer des fichiers audio'}</span>
                    <input
                      type="file"
                      multiple
                      accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac"
                      onChange={(e) => void handleImportAudioFiles(e.target.files)}
                      className="hidden"
                    />
                  </label>
                </div>

                {localLibrary.length === 0 ? (
                  <div className="mt-6 rounded-xl border border-dashed border-white/10 py-12 text-center text-sm text-zinc-400">
                    <Disc3 className="mx-auto h-8 w-8 text-zinc-500" />
                    <p className="mt-2">
                      Importez vos morceaux locaux pour que les clients puissent les sélectionner et alimenter la playlist d’ambiance.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="relative flex-1 sm:max-w-xs">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                        <input
                          type="text"
                          value={librarySearch}
                          onChange={(e) => setLibrarySearch(e.target.value)}
                          placeholder="Rechercher titre ou artiste..."
                          className="w-full rounded-xl border border-white/15 bg-black py-2 pl-9 pr-3 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
                        />
                      </div>
                      <div className="flex gap-1.5 overflow-x-auto pb-1">
                        {['Tous', ...GENRES].map((g) => (
                          <button
                            key={g}
                            type="button"
                            onClick={() => setLibraryGenre(g)}
                            className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                              libraryGenre === g
                                ? 'bg-red-600 text-white font-semibold'
                                : 'border border-white/10 bg-black text-zinc-400 hover:text-white'
                            }`}
                          >
                            {g}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-white/10 text-xs text-zinc-400">
                          <tr>
                            <th className="py-2.5 pr-4 font-medium">Titre / Artiste</th>
                            <th className="py-2.5 px-3 font-medium">Genre</th>
                            <th className="py-2.5 px-3 font-medium">Durée</th>
                            <th className="py-2.5 px-3 font-medium">Stockage PC</th>
                            <th className="py-2.5 px-3 font-medium">Clients</th>
                            <th className="py-2.5 px-3 font-medium">Ambiance</th>
                            <th className="py-2.5 pl-3 text-right font-medium">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/10">
                          {localLibrary
                            .filter((t) => {
                              if (libraryGenre !== 'Tous' && t.genre !== libraryGenre) return false;
                              const q = librarySearch.trim().toLowerCase();
                              if (!q) return true;
                              return (
                                t.title.toLowerCase().includes(q) ||
                                t.artist.toLowerCase().includes(q)
                              );
                            })
                            .map((track) => {
                          const hasLocalBlob = storedAudioIds.has(track.id);
                          return (
                            <tr key={track.id} className="hover:bg-white/[0.02]">
                              <td className="py-3 pr-4">
                                <p className="font-semibold text-white">{track.title}</p>
                                <p className="text-xs text-zinc-400">{track.artist}</p>
                              </td>
                              <td className="py-3 px-3 text-xs text-zinc-300">{track.genre}</td>
                              <td className="py-3 px-3 font-mono text-xs text-zinc-300 tabular-nums">
                                {formatDuration(track.durationSec)}
                              </td>
                              <td className="py-3 px-3 text-xs">
                                <span
                                  className={
                                    hasLocalBlob ? 'text-emerald-400' : 'text-red-400'
                                  }
                                >
                                  {hasLocalBlob ? 'Prêt en local' : 'Absent sur ce PC'}
                                </span>
                              </td>
                              <td className="py-3 px-3 text-xs">
                                {track.available ? 'Visible' : 'Masqué'}
                              </td>
                              <td className="py-3 px-3 text-xs">
                                {track.inAmbient ? 'Oui' : 'Non'}
                              </td>
                              <td className="py-3 pl-3 text-right">
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setEditingTrack(track)}
                                    className="rounded-lg border border-white/10 px-2.5 py-1 text-xs text-zinc-200 hover:bg-white/10 cursor-pointer"
                                  >
                                    Modifier
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteLocalTrack(track)}
                                    className="rounded-lg p-1.5 text-red-400 hover:bg-red-500/15 cursor-pointer"
                                    title="Supprimer"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  </>
                )}
              </section>

              {/* Edit Modal */}
              {editingTrack && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
                  <form
                    onSubmit={(e) => void handleSaveEditedTrack(e)}
                    className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0A0A0C] p-6 shadow-2xl"
                  >
                    <h3 className="font-display text-lg font-semibold text-white">
                      Modifier les informations du morceau
                    </h3>
                    <div className="mt-4 space-y-3">
                      <div>
                        <label className="block text-xs text-zinc-400">Titre</label>
                        <input
                          type="text"
                          required
                          value={editingTrack.title}
                          onChange={(e) =>
                            setEditingTrack({...editingTrack, title: e.target.value})
                          }
                          className="mt-1 w-full rounded-xl border border-white/15 bg-[#000000] px-3 py-2 text-sm text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-zinc-400">Artiste</label>
                        <input
                          type="text"
                          required
                          value={editingTrack.artist}
                          onChange={(e) =>
                            setEditingTrack({...editingTrack, artist: e.target.value})
                          }
                          className="mt-1 w-full rounded-xl border border-white/15 bg-[#000000] px-3 py-2 text-sm text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-zinc-400">Genre musical</label>
                        <select
                          value={editingTrack.genre}
                          onChange={(e) =>
                            setEditingTrack({...editingTrack, genre: e.target.value})
                          }
                          className="mt-1 w-full rounded-xl border border-white/15 bg-[#000000] px-3 py-2 text-sm text-white"
                        >
                          {GENRES.map((g) => (
                            <option key={g} value={g}>
                              {g}
                            </option>
                          ))}
                        </select>
                      </div>
                      <label className="flex items-center gap-2.5 pt-1 text-sm text-zinc-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editingTrack.available}
                          onChange={(e) =>
                            setEditingTrack({...editingTrack, available: e.target.checked})
                          }
                          className="accent-red-600"
                        />
                        <span>Disponible dans le catalogue client</span>
                      </label>
                      <label className="flex items-center gap-2.5 text-sm text-zinc-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editingTrack.inAmbient}
                          onChange={(e) =>
                            setEditingTrack({...editingTrack, inAmbient: e.target.checked})
                          }
                          className="accent-red-600"
                        />
                        <span>Inclure dans la playlist d’ambiance automatique</span>
                      </label>
                    </div>

                    <div className="mt-6 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingTrack(null)}
                        className="rounded-xl border border-white/10 px-4 py-2 text-xs text-zinc-300 cursor-pointer"
                      >
                        Annuler
                      </button>
                      <button
                        type="submit"
                        className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
                      >
                        Enregistrer
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* SECTION: Settings */}
          {section === 'settings' && configDraft && (
            <form
              onSubmit={(e) => void handleSaveSettings(e)}
              className="max-w-2xl rounded-2xl border border-white/10 bg-[#0A0A0C] p-6"
            >
              <h3 className="font-display text-lg font-semibold text-white">
                Paramètres d’équité et de diffusion
              </h3>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs text-zinc-400">Nom de l’établissement</label>
                  <input
                    type="text"
                    required
                    value={barNameDraft}
                    onChange={(e) => setBarNameDraft(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#000000] px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400">
                    Durée maximale par passage (secondes)
                  </label>
                  <input
                    type="number"
                    min={30}
                    max={600}
                    value={configDraft.maxTrackDurationSec}
                    onChange={(e) =>
                      setConfigDraft({
                        ...configDraft,
                        maxTrackDurationSec: Number(e.target.value),
                      })
                    }
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#000000] px-3.5 py-2.5 font-mono text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400">
                    Délai de récupération client (secondes)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={3600}
                    value={configDraft.cooldownSec}
                    onChange={(e) =>
                      setConfigDraft({...configDraft, cooldownSec: Number(e.target.value)})
                    }
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#000000] px-3.5 py-2.5 font-mono text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400">
                    Nombre maximum de demandes en file
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={configDraft.maxQueueLength}
                    onChange={(e) =>
                      setConfigDraft({...configDraft, maxQueueLength: Number(e.target.value)})
                    }
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#000000] px-3.5 py-2.5 font-mono text-sm text-white"
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="flex items-center gap-2.5 text-sm text-zinc-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={configDraft.youtubeEnabled}
                      onChange={(e) =>
                        setConfigDraft({...configDraft, youtubeEnabled: e.target.checked})
                      }
                      className="accent-red-600"
                    />
                    <span>Autoriser les recherches YouTube</span>
                  </label>
                </div>
              </div>

              <div className="mt-6 flex items-center gap-3">
                <button
                  type="submit"
                  className="rounded-xl bg-red-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
                >
                  Enregistrer les réglages
                </button>
                {savedNotice && (
                  <span className="text-xs font-medium text-emerald-400">
                    Paramètres mis à jour en temps réel.
                  </span>
                )}
              </div>
            </form>
          )}

          {/* SECTION: Analytics & History */}
          {section === 'analytics' && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-4">
                <div className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
                  <p className="text-xs text-zinc-400">Total passages</p>
                  <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
                    {stats?.totalPlays ?? 0}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
                  <p className="text-xs text-zinc-400">Source locale</p>
                  <p className="mt-2 font-mono text-2xl font-bold text-red-400 tabular-nums">
                    {stats?.localPlays ?? 0}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
                  <p className="text-xs text-zinc-400">Source YouTube</p>
                  <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
                    {stats?.youtubePlays ?? 0}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
                  <p className="text-xs text-zinc-400">Ambiance bar</p>
                  <p className="mt-2 font-mono text-2xl font-bold text-zinc-300 tabular-nums">
                    {stats?.ambientPlays ?? 0}
                  </p>
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
                  <h3 className="font-display text-base font-semibold text-white">
                    Morceaux les plus demandés
                  </h3>
                  {!stats?.topTracks?.length ? (
                    <p className="mt-4 text-sm text-zinc-400">Aucune statistique enregistrée.</p>
                  ) : (
                    <div className="mt-3 divide-y divide-white/10">
                      {stats.topTracks.slice(0, 10).map((t, i) => (
                        <div key={t.key} className="flex items-center justify-between py-2.5 text-sm">
                          <div className="min-w-0">
                            <span className="mr-2 font-mono text-xs text-red-400 tabular-nums">
                              #{i + 1}
                            </span>
                            <span className="font-medium text-white">{t.title}</span>
                            <span className="text-xs text-zinc-400"> · {t.artist}</span>
                          </div>
                          <span className="font-mono text-xs font-semibold text-red-300 tabular-nums">
                            {t.count}x
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
                  <h3 className="font-display text-base font-semibold text-white">
                    Historique récent
                  </h3>
                  {history.length === 0 ? (
                    <p className="mt-4 text-sm text-zinc-400">Aucun passage terminé.</p>
                  ) : (
                    <div className="mt-3 divide-y divide-white/10">
                      {history.map((h) => (
                        <div key={h.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                          <div className="min-w-0">
                            <p className="truncate font-medium text-white">{h.title}</p>
                            <p className="truncate text-xs text-zinc-400">
                              {h.artist} · {h.clientName}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xs text-zinc-400">
                              {h.source === 'youtube'
                                ? 'YouTube'
                                : h.source === 'ambient'
                                ? 'Ambiance'
                                : 'Local'}
                            </span>
                            <button
                              type="button"
                              onClick={() => void clearSingleHistory({barId, historyId: h.id})}
                              className="rounded-lg p-1 text-zinc-500 hover:bg-red-500/15 hover:text-red-400 cursor-pointer"
                              title="Supprimer de l’historique"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}
        </main>
      </div>

      {showQR && bar && (
        <QRCodeModal barId={barId} barName={bar.name} onClose={() => setShowQR(false)} />
      )}
    </div>
  );
};
