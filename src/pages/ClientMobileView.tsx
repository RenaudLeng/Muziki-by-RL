import {AlertCircle, AlertTriangle, ListMusic, Music2, Youtube} from 'lucide-react';
import React, {useEffect, useMemo, useState} from 'react';
import {BrandMark} from '../components/BrandMark';
import {ClientLocalCatalogTab} from '../components/client/ClientLocalCatalogTab';
import {ClientQueueTab} from '../components/client/ClientQueueTab';
import {ClientStatusSidebar} from '../components/client/ClientStatusSidebar';
import {ClientYouTubeTab} from '../components/client/ClientYouTubeTab';
import {PWAInstallButton} from '../components/PWAInstallButton';
import {useAuthSession} from '../hooks/useAuthSession';
import {useBarPublicSync} from '../hooks/useBarSync';
import {
  cancelClientRequest,
  submitClientRequest,
  updateClientNickname,
  upsertPresence,
} from '../services/clientRequestService';
import {computeElapsedSec, fetchPlatformConfig, formatDuration} from '../services/mizikiEngine';
import {searchYouTubeTracks, YouTubeSearchError} from '../services/youtubeSearch';
import {LocalTrackMetaDocument, PlatformConfig, YouTubeSearchResult} from '../types/miziki';

interface ClientMobileViewProps {
  barId: string;
  onExit: () => void;
}

type ClientTab = 'local' | 'youtube' | 'queue';

export const ClientMobileView: React.FC<ClientMobileViewProps> = ({barId, onExit}) => {
  const {user, authReady, anonymousBlocked, authError, firebaseOnline, signInGoogle} =
    useAuthSession(true);
  const {
    bar,
    barLoading,
    barNotFound,
    queue,
    localLibrary,
    barUser,
    myRequests,
    syncConnected,
  } = useBarPublicSync(barId, user?.uid || null);

  const [nickname, setNickname] = useState(() => {
    return localStorage.getItem(`rl_miziki_nick_${barId}`) || '';
  });
  const [dedication, setDedication] = useState('');
  const [nickSavedToast, setNickSavedToast] = useState(false);
  const [activeTab, setActiveTab] = useState<ClientTab>('local');
  const [userPickedTab, setUserPickedTab] = useState(false);
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig | null>(null);
  const [localFilter, setLocalFilter] = useState('');
  const [genreFilter, setGenreFilter] = useState('Tous');

  const [ytQuery, setYtQuery] = useState('');
  const [ytResults, setYtResults] = useState<YouTubeSearchResult[]>([]);
  const [ytLoading, setYtLoading] = useState(false);
  const [ytError, setYtError] = useState<string | null>(null);
  const [ytCachedHint, setYtCachedHint] = useState(false);

  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{type: 'ok' | 'err'; text: string} | null>(
    null
  );
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    void fetchPlatformConfig()
      .then(setPlatformConfig)
      .catch(() => {
        /* ignore optional maintenance fetch error */
      });
  }, []);

  useEffect(() => {
    if (barUser?.nickname && !nickname) {
      setNickname(barUser.nickname);
    }
  }, [barUser?.nickname, nickname]);

  // Default to YouTube search when the DJ has no local tracks loaded yet
  useEffect(() => {
    if (barLoading || !bar || userPickedTab) return;
    const availableCount = localLibrary.filter((t) => t.available).length;
    if (availableCount === 0 && bar.configuration.youtubeEnabled) {
      setActiveTab('youtube');
    }
  }, [barLoading, bar, localLibrary, userPickedTab]);

  // Presence heartbeat
  useEffect(() => {
    if (!bar || !user) return;
    let active = true;
    const sendHeartbeat = async () => {
      if (!active) return;
      await upsertPresence({
        barId,
        ownerUid: bar.ownerUid,
        uid: user.uid,
        nickname: nickname.trim() || 'Invité',
      });
    };
    void sendHeartbeat();
    const timer = setInterval(() => void sendHeartbeat(), 45_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [bar?.ownerUid, barId, user?.uid, nickname]);

  const activeRequest = useMemo(() => {
    return (
      myRequests.find(
        (r) => r.status === 'pending' || r.status === 'queued' || r.status === 'playing'
      ) || null
    );
  }, [myRequests]);

  const queueIndex = useMemo(() => {
    if (!activeRequest) return -1;
    return queue.findIndex((q) => q.requestId === activeRequest.id);
  }, [queue, activeRequest]);

  const cooldownRemainingSec = useMemo(() => {
    if (!barUser?.cooldownUntilMs) return 0;
    return Math.max(0, Math.ceil((barUser.cooldownUntilMs - nowMs) / 1000));
  }, [barUser?.cooldownUntilMs, nowMs]);

  const currentTrack = bar?.currentTrack || null;
  const elapsedSec = computeElapsedSec(currentTrack, nowMs);
  const maxDur = currentTrack?.maxDurationSec || bar?.configuration.maxTrackDurationSec || 180;
  const progressPct = maxDur > 0 ? Math.min(100, (elapsedSec / maxDur) * 100) : 0;

  const genres = useMemo(() => {
    const set = new Set<string>(['Tous']);
    localLibrary.forEach((t) => {
      if (t.available) set.add(t.genre);
    });
    return Array.from(set);
  }, [localLibrary]);

  const filteredLocalTracks = useMemo(() => {
    const term = localFilter.trim().toLowerCase();
    return localLibrary.filter((t) => {
      if (!t.available) return false;
      if (genreFilter !== 'Tous' && t.genre !== genreFilter) return false;
      if (!term) return true;
      return (
        t.title.toLowerCase().includes(term) ||
        t.artist.toLowerCase().includes(term) ||
        t.genre.toLowerCase().includes(term)
      );
    });
  }, [localLibrary, localFilter, genreFilter]);

  const estimatedWaitMin = useMemo(() => {
    if (!bar) return 0;
    const perSlotSec = bar.configuration.maxTrackDurationSec;
    if (activeRequest?.status === 'playing') return 0;
    const aheadCount = queueIndex >= 0 ? queueIndex : queue.length;
    const currentRem = currentTrack ? Math.max(0, maxDur - elapsedSec) : 0;
    const totalSec = currentRem + aheadCount * perSlotSec;
    return Math.max(1, Math.ceil(totalSec / 60));
  }, [bar, activeRequest, queueIndex, queue.length, currentTrack, maxDur, elapsedSec]);

  const canSubmitNewRequest =
    Boolean(user) &&
    Boolean(bar) &&
    !bar?.suspended &&
    Boolean(bar?.configuration.queueOpen) &&
    queue.length < (bar?.configuration.maxQueueLength || 15) &&
    !activeRequest &&
    cooldownRemainingSec === 0;

  const handleSaveNickname = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = nickname.trim().slice(0, 40);
    if (!clean) return;
    localStorage.setItem(`rl_miziki_nick_${barId}`, clean);
    setNickname(clean);
    if (user && bar) {
      await updateClientNickname({
        barId,
        ownerUid: bar.ownerUid,
        uid: user.uid,
        nickname: clean,
      });
    }
    setNickSavedToast(true);
    setTimeout(() => setNickSavedToast(false), 2000);
  };

  const handleRequestLocal = async (track: LocalTrackMetaDocument) => {
    if (!user || !bar) return;
    if (!nickname.trim()) {
      setActionFeedback({type: 'err', text: 'Entrez votre prénom ou pseudonyme avant de choisir.'});
      return;
    }
    setSubmittingId(track.id);
    setActionFeedback(null);
    localStorage.setItem(`rl_miziki_nick_${barId}`, nickname.trim());
    try {
      await submitClientRequest({
        barId,
        ownerUid: bar.ownerUid,
        uid: user.uid,
        nickname: nickname.trim(),
        title: track.title,
        artist: track.artist,
        source: 'local',
        localTrackId: track.id,
        dedication: dedication.trim(),
        durationSec: track.durationSec,
      });
      setDedication('');
      setActionFeedback({type: 'ok', text: `Demande envoyée pour « ${track.title} ».`});
    } catch (err) {
      setActionFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Impossible d’envoyer votre demande.',
      });
    } finally {
      setSubmittingId(null);
    }
  };

  const handleRequestYouTube = async (item: YouTubeSearchResult) => {
    if (!user || !bar) return;
    if (!nickname.trim()) {
      setActionFeedback({type: 'err', text: 'Entrez votre prénom ou pseudonyme avant de choisir.'});
      return;
    }
    if (!item.embeddable) {
      setActionFeedback({
        type: 'err',
        text: 'Cette vidéo YouTube bloque la lecture intégrée. Choisissez un autre résultat.',
      });
      return;
    }
    setSubmittingId(item.videoId);
    setActionFeedback(null);
    localStorage.setItem(`rl_miziki_nick_${barId}`, nickname.trim());
    try {
      await submitClientRequest({
        barId,
        ownerUid: bar.ownerUid,
        uid: user.uid,
        nickname: nickname.trim(),
        title: item.title,
        artist: item.channelTitle,
        source: 'youtube',
        youtubeVideoId: item.videoId,
        thumbnailUrl: item.thumbnailUrl,
        dedication: dedication.trim(),
        durationSec: item.durationSec || bar.configuration.maxTrackDurationSec,
      });
      setDedication('');
      setActionFeedback({type: 'ok', text: `Demande YouTube envoyée pour « ${item.title} ».`});
    } catch (err) {
      setActionFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Impossible d’envoyer votre demande.',
      });
    } finally {
      setSubmittingId(null);
    }
  };

  const handleYouTubeSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ytQuery.trim()) return;
    setYtLoading(true);
    setYtError(null);
    try {
      const res = await searchYouTubeTracks(ytQuery);
      setYtResults(res.items);
      setYtCachedHint(res.cached);
      if (res.items.length === 0) {
        setYtError('Aucun résultat vidéo trouvé pour cette recherche.');
      }
    } catch (err) {
      setYtError(
        err instanceof YouTubeSearchError
          ? err.message
          : 'Erreur lors de la recherche YouTube.'
      );
    } finally {
      setYtLoading(false);
    }
  };

  const handleCancelPending = async () => {
    if (!user || !activeRequest || activeRequest.status !== 'pending') return;
    try {
      await cancelClientRequest({barId, uid: user.uid, requestId: activeRequest.id});
      setActionFeedback({type: 'ok', text: 'Votre demande en attente a été annulée.'});
    } catch (err) {
      setActionFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Annulation impossible.',
      });
    }
  };

  if (barLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#000000] text-zinc-300">
        Connexion à l’établissement...
      </div>
    );
  }

  if (barNotFound || !bar) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#000000] p-6 text-center">
        <BrandMark size="lg" />
        <h1 className="mt-4 font-display text-2xl font-bold text-white">
          Établissement introuvable
        </h1>
        <p className="mt-2 max-w-sm text-sm text-zinc-400">
          Aucun bar actif ne correspond à l’identifiant <span className="font-mono text-red-400">{barId}</span>. Demandez au gérant d’ouvrir la Régie DJ.
        </p>
        <button
          type="button"
          onClick={onExit}
          className="mt-6 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-500 cursor-pointer"
        >
          Retour à l’accueil
        </button>
      </div>
    );
  }

  if (bar.suspended) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#000000] p-6 text-center">
        <BrandMark size="lg" />
        <div className="mt-6 inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-red-500/30 bg-red-950/30 text-red-400">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h1 className="mt-4 font-display text-2xl font-bold text-white">
          Établissement temporairement suspendu
        </h1>
        <p className="mt-2 max-w-sm text-sm text-zinc-400">
          L’espace musical de <span className="font-semibold text-white">{bar.name}</span> est temporairement suspendu par RL-Services Inc.
        </p>
        <button
          type="button"
          onClick={onExit}
          className="mt-6 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-500 cursor-pointer"
        >
          Retour à l’accueil
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#000000] pb-20 text-zinc-100 md:pb-10">
      {/* Compact Header (non-sticky on mobile to keep sticky footprint <= 15%) */}
      <header className="border-b border-white/10 bg-black">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={onExit}
            className="flex items-center gap-3 text-left cursor-pointer"
          >
            <BrandMark size="sm" />
            <span className="h-5 w-px bg-white/15" aria-hidden="true" />
            <span className="truncate font-display text-sm font-semibold text-white">
              {bar.name}
            </span>
          </button>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden text-xs text-zinc-400 sm:inline">
              {firebaseOnline && syncConnected ? 'Temps réel actif' : 'Reconnexion...'}
            </span>
            <PWAInstallButton compact />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6">
        {platformConfig?.maintenanceMode && (
          <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-500/35 bg-amber-950/25 p-4 text-xs text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div>
              <p className="font-semibold text-amber-100">Information plateforme</p>
              <p className="mt-0.5">{platformConfig.maintenanceMessage}</p>
            </div>
          </div>
        )}

        {/* Auth Notice if Anonymous Auth is not yet enabled in Firebase Console */}
        {authReady && anonymousBlocked && !user && (
          <div className="mb-5 rounded-2xl border border-red-500/35 bg-[#0A0A0C] p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
                <div className="text-sm text-zinc-200">
                  <p className="font-semibold text-white">Connexion requise</p>
                  <p className="mt-0.5 text-xs text-zinc-300">
                    L’authentification anonyme n’est pas encore activée dans la console Firebase (Authentication → Sign-in method → Anonyme). Connectez-vous avec Google pour commander un titre dès maintenant.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void signInGoogle()}
                className="min-h-[44px] rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Continuer avec Google
              </button>
            </div>
          </div>
        )}

        {authError && (
          <div className="mb-4 rounded-xl border border-red-500/30 bg-red-950/30 px-4 py-3 text-xs text-red-200">
            {authError}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Column: Now Playing + Nickname + Status */}
          <ClientStatusSidebar
            bar={bar}
            nickname={nickname}
            dedication={dedication}
            nickSavedToast={nickSavedToast}
            activeRequest={activeRequest}
            queueLength={queue.length}
            queueIndex={queueIndex}
            estimatedWaitMin={estimatedWaitMin}
            cooldownRemainingSec={cooldownRemainingSec}
            elapsedSec={elapsedSec}
            maxDur={maxDur}
            progressPct={progressPct}
            onNicknameChange={setNickname}
            onDedicationChange={setDedication}
            onSaveNickname={handleSaveNickname}
            onCancelPending={handleCancelPending}
          />

          {/* Right Column: Sources & Queue */}
          <div className="lg:col-span-7">
            {/* Desktop Segmented Switch */}
            <div className="hidden items-center gap-1 rounded-xl border border-white/10 bg-[#0A0A0C] p-1 md:inline-flex">
              <button
                type="button"
                onClick={() => {
                  setUserPickedTab(true);
                  setActiveTab('local');
                }}
                className={`min-h-[40px] rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'local'
                    ? 'bg-red-600 text-white'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                Bibliothèque DJ ({localLibrary.filter((t) => t.available).length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setUserPickedTab(true);
                  setActiveTab('youtube');
                }}
                className={`min-h-[40px] rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'youtube'
                    ? 'bg-red-600 text-white'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                Recherche YouTube
              </button>
              <button
                type="button"
                onClick={() => {
                  setUserPickedTab(true);
                  setActiveTab('queue');
                }}
                className={`min-h-[40px] rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'queue'
                    ? 'bg-red-600 text-white'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                File d’attente ({queue.length})
              </button>
            </div>

            {activeTab !== 'queue' && nickname.trim() === '' && canSubmitNewRequest && (
              <button
                type="button"
                onClick={() => document.getElementById('client-nickname')?.focus()}
                className="mt-4 flex w-full items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-950/20 px-4 py-3 text-left text-xs text-red-200 hover:bg-red-950/35 cursor-pointer"
              >
                <span>
                  Entrez votre prénom ou pseudonyme pour activer le bouton <strong className="text-white">Choisir</strong>.
                </span>
                <span className="shrink-0 font-semibold text-red-400">Renseigner →</span>
              </button>
            )}

            {activeTab !== 'queue' && !canSubmitNewRequest && (
              <div className="mt-4 rounded-xl border border-white/10 bg-[#0A0A0C] px-4 py-3 text-xs text-zinc-300">
                {!user
                  ? 'Connexion invité requise pour envoyer une demande musicale.'
                  : activeRequest
                  ? 'Vous avez déjà une demande active. Suivez son passage dans « Mon suivi ».'
                  : cooldownRemainingSec > 0
                  ? `Récupération en cours (${formatDuration(cooldownRemainingSec)}) avant votre prochaine demande.`
                  : !bar.configuration.queueOpen
                  ? 'La file d’attente est temporairement fermée par le DJ.'
                  : `La file est complète (${bar.configuration.maxQueueLength} morceaux maximum).`}
              </div>
            )}

            {actionFeedback && (
              <div
                className={`mt-4 rounded-xl border px-4 py-3 text-xs font-medium ${
                  actionFeedback.type === 'ok'
                    ? 'border-emerald-500/30 bg-emerald-950/30 text-emerald-200'
                    : 'border-red-500/30 bg-red-950/30 text-red-200'
                }`}
              >
                {actionFeedback.text}
              </div>
            )}

            {/* Tab 1: Local DJ Catalog */}
            {activeTab === 'local' && (
              <ClientLocalCatalogTab
                totalLocalCount={localLibrary.length}
                filteredTracks={filteredLocalTracks}
                genres={genres}
                localFilter={localFilter}
                genreFilter={genreFilter}
                youtubeEnabled={bar.configuration.youtubeEnabled}
                canSubmitNewRequest={canSubmitNewRequest}
                submittingId={submittingId}
                onLocalFilterChange={setLocalFilter}
                onGenreFilterChange={setGenreFilter}
                onSwitchToYouTube={() => {
                  setUserPickedTab(true);
                  setActiveTab('youtube');
                }}
                onRequestLocal={handleRequestLocal}
              />
            )}

            {/* Tab 2: YouTube Search */}
            {activeTab === 'youtube' && (
              <ClientYouTubeTab
                youtubeEnabled={bar.configuration.youtubeEnabled}
                ytQuery={ytQuery}
                ytResults={ytResults}
                ytLoading={ytLoading}
                ytError={ytError}
                ytCachedHint={ytCachedHint}
                canSubmitNewRequest={canSubmitNewRequest}
                submittingId={submittingId}
                onYtQueryChange={setYtQuery}
                onSearch={handleYouTubeSearch}
                onRequestYouTube={handleRequestYouTube}
              />
            )}

            {/* Tab 3: Live Queue */}
            {activeTab === 'queue' && <ClientQueueTab queue={queue} />}
          </div>
        </div>
        <p className="mt-8 text-center text-[11px] text-zinc-600">
          RL-Miziki · Propulsé par RL-Services Inc
        </p>
      </main>

      {/* Mobile Bottom Thumb-Zone Navigation (56px height, < 8% viewport) */}
      <nav
        aria-label="Navigation client"
        className="fixed bottom-0 left-0 right-0 z-40 grid h-14 grid-cols-3 border-t border-white/10 bg-[#0A0A0C]/95 backdrop-blur-md md:hidden"
      >
        <button
          type="button"
          onClick={() => {
            setUserPickedTab(true);
            setActiveTab('local');
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
            activeTab === 'local' ? 'text-red-400' : 'text-zinc-400'
          }`}
        >
          <Music2 className="h-5 w-5" />
          <span>Catalogue</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setUserPickedTab(true);
            setActiveTab('youtube');
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
            activeTab === 'youtube' ? 'text-red-400' : 'text-zinc-400'
          }`}
        >
          <Youtube className="h-5 w-5" />
          <span>YouTube</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setUserPickedTab(true);
            setActiveTab('queue');
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
            activeTab === 'queue' ? 'text-red-400' : 'text-zinc-400'
          }`}
        >
          <ListMusic className="h-5 w-5" />
          <span>File ({queue.length})</span>
        </button>
      </nav>
    </div>
  );
};
