import {
  AlertTriangle,
  BarChart3,
  ExternalLink,
  HardDrive,
  LogOut,
  MonitorPlay,
  QrCode,
  Radio,
  Settings,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {BrandMark} from '../components/BrandMark';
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
  computeElapsedSec,
  createOrOpenBar,
  listOwnerBars,
  removeLocalTrackMeta,
  syncLocalTrackMeta,
  updateBarConfiguration,
  updateConnectedClientsCount,
} from '../services/mizikiEngine';
import {acceptAllPendingRequests, acceptRequestToQueue} from '../services/regieQueueService';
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
      <RegieAuthGate
        authError={authError}
        onSignInGoogle={signInGoogle}
        onExit={onExit}
      />
    );
  }

  // Bar Setup / Creation if bar doesn't exist yet or belongs to someone else
  if (!loading && user && (!bar || bar.ownerUid !== user.uid)) {
    return (
      <RegieBarSetupScreen
        barId={barId}
        bar={bar}
        ownerUid={user.uid}
        ownerBars={ownerBars}
        newBarName={newBarName}
        newBarSlug={newBarSlug}
        creatingBar={creatingBar}
        barError={barError}
        onSelectBar={onSelectBar}
        onNewBarNameChange={setNewBarName}
        onNewBarSlugChange={setNewBarSlug}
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
              onAcceptRequest={handleAcceptRequest}
              onAcceptAllPending={handleAcceptAllPending}
            />
          )}

          {/* SECTION: Local Library (IndexedDB) & Ambient */}
          {section === 'library' && bar && (
            <RegieLibrarySection
              localLibrary={localLibrary}
              storedAudioIds={storedAudioIds}
              importingFiles={importingFiles}
              librarySearch={librarySearch}
              libraryGenre={libraryGenre}
              editingTrack={editingTrack}
              onLibrarySearchChange={setLibrarySearch}
              onLibraryGenreChange={setLibraryGenre}
              onImportAudioFiles={handleImportAudioFiles}
              onSelectEditTrack={setEditingTrack}
              onSaveEditedTrack={handleSaveEditedTrack}
              onDeleteLocalTrack={handleDeleteLocalTrack}
            />
          )}

          {/* SECTION: Settings */}
          {section === 'settings' && configDraft && (
            <RegieSettingsSection
              barNameDraft={barNameDraft}
              configDraft={configDraft}
              savedNotice={savedNotice}
              onBarNameChange={setBarNameDraft}
              onConfigChange={setConfigDraft}
              onSaveSettings={handleSaveSettings}
            />
          )}

          {/* SECTION: Analytics & History */}
          {section === 'analytics' && (
            <RegieAnalyticsSection barId={barId} stats={stats} history={history} />
          )}
        </main>
      </div>

      {showQR && bar && (
        <QRCodeModal barId={barId} barName={bar.name} onClose={() => setShowQR(false)} />
      )}
    </div>
  );
};
