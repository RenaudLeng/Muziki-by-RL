import {
  AlertCircle,
  AlertTriangle,
  Clock,
  Disc3,
  ListMusic,
  MessageSquareQuote,
  Music2,
  Search,
  Send,
  Timer,
  User,
  Users,
  Youtube,
} from 'lucide-react';
import React, {useEffect, useMemo, useState} from 'react';
import {BrandMark} from '../components/BrandMark';
import {PWAInstallButton} from '../components/PWAInstallButton';
import {useAuthSession} from '../hooks/useAuthSession';
import {useBarPublicSync} from '../hooks/useBarSync';
import {
  cancelClientRequest,
  computeElapsedSec,
  fetchPlatformConfig,
  formatDuration,
  submitClientRequest,
  updateClientNickname,
  upsertPresence,
} from '../services/mizikiEngine';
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
          <div className="space-y-5 lg:col-span-5">
            {/* Now Playing */}
            <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span className="font-semibold text-red-400">
                  {currentTrack?.status === 'paused' ? 'En pause' : 'À l’antenne'}
                </span>
                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                  <Users className="h-3.5 w-3.5 text-red-400" />
                  {bar.publicState.connectedClientsCount}
                </span>
              </div>

              {currentTrack ? (
                <div className="mt-4">
                  <div className="flex items-center gap-4">
                    <img
                      src={
                        currentTrack.thumbnailUrl ||
                        '/src/assets/images/vinyl_lounge_cover_1796374918858.jpg'
                      }
                      alt={currentTrack.title}
                      referrerPolicy="no-referrer"
                      className="h-16 w-16 shrink-0 rounded-xl border border-white/10 object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate font-display text-lg font-bold text-white">
                        {currentTrack.title}
                      </h2>
                      <p className="truncate text-sm text-zinc-300">{currentTrack.artist}</p>
                      <p className="mt-1 truncate text-xs text-zinc-400">
                        Main actuelle : <span className="text-red-300">{currentTrack.clientName}</span>
                        <span aria-hidden="true"> · </span>
                        {currentTrack.source === 'youtube'
                          ? 'YouTube'
                          : currentTrack.source === 'ambient'
                          ? 'Ambiance'
                          : 'Bibliothèque DJ'}
                      </p>
                    </div>
                  </div>
                  {currentTrack.dedication && (
                    <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-500/25 bg-black px-3 py-2.5 text-xs text-zinc-200">
                      <MessageSquareQuote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
                      <p className="leading-snug">« {currentTrack.dedication} »</p>
                    </div>
                  )}
                  <div className="mt-4">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-red-600 transition-all duration-500"
                        style={{width: `${progressPct}%`}}
                      />
                    </div>
                    <div className="mt-1.5 flex justify-between font-mono text-[11px] text-zinc-400 tabular-nums">
                      <span>{formatDuration(elapsedSec)}</span>
                      <span>{formatDuration(maxDur)}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-4 flex items-center gap-3 py-2 text-sm text-zinc-400">
                  <Disc3 className="h-8 w-8 shrink-0 text-red-500/60" />
                  <span>Aucun morceau en cours. Proposez le prochain titre.</span>
                </div>
              )}
            </section>

            {/* Nickname Form */}
            <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
              <form onSubmit={(e) => void handleSaveNickname(e)}>
                <label
                  htmlFor="client-nickname"
                  className="flex items-center gap-2 text-xs font-medium text-zinc-300"
                >
                  <User className="h-3.5 w-3.5 text-red-400" />
                  <span>Votre prénom ou pseudonyme (affiché à l’écran)</span>
                </label>
                <div className="mt-2.5 flex gap-2">
                  <input
                    id="client-nickname"
                    type="text"
                    maxLength={40}
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="Ex : Marc, Nadia, Table 4..."
                    className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#000000] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] rounded-xl border border-white/15 bg-white/5 px-4 text-xs font-semibold text-white hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {nickSavedToast ? 'Enregistré' : 'Valider'}
                  </button>
                </div>
              </form>

              <div className="mt-4 border-t border-white/10 pt-4">
                <div className="flex items-center justify-between text-xs font-medium text-zinc-300">
                  <label htmlFor="client-dedication" className="flex items-center gap-2">
                    <MessageSquareQuote className="h-3.5 w-3.5 text-red-400" />
                    <span>Message dédicace à l’écran (optionnel)</span>
                  </label>
                  <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                    {dedication.length}/140
                  </span>
                </div>
                <input
                  id="client-dedication"
                  type="text"
                  maxLength={140}
                  value={dedication}
                  onChange={(e) => setDedication(e.target.value)}
                  placeholder="Ex : Joyeux anniversaire Nadia ! Table 4..."
                  className="mt-2 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#000000] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
                />
              </div>
            </section>

            {/* Client Request Tracking & Fairness Rules */}
            <section className="rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-white">Mon suivi</h2>
                <span className="font-mono text-xs text-zinc-400 tabular-nums">
                  {queue.length} / {bar.configuration.maxQueueLength} en file
                </span>
              </div>

              {activeRequest ? (
                <div className="mt-4 rounded-xl border border-red-500/30 bg-[#000000] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-red-400">
                        {activeRequest.status === 'pending' && 'En attente d’acceptation par le DJ'}
                        {activeRequest.status === 'queued' && 'Accepté · Dans la file officielle'}
                        {activeRequest.status === 'playing' && 'Votre morceau passe en ce moment'}
                      </p>
                      <p className="mt-1 truncate font-display text-base font-bold text-white">
                        {activeRequest.title}
                      </p>
                      <p className="truncate text-xs text-zinc-400">{activeRequest.artist}</p>
                      {activeRequest.dedication && (
                        <p className="mt-1.5 text-xs italic text-red-200/90">
                          Dédicace : « {activeRequest.dedication} »
                        </p>
                      )}
                    </div>
                    {activeRequest.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => void handleCancelPending()}
                        className="min-h-[40px] rounded-lg border border-white/15 px-3 text-xs text-zinc-300 hover:bg-white/10 cursor-pointer"
                      >
                        Annuler
                      </button>
                    )}
                  </div>

                  {activeRequest.status === 'queued' && (
                    <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/10 pt-3 text-center font-mono tabular-nums">
                      <div>
                        <p className="text-lg font-bold text-red-400">
                          #{queueIndex >= 0 ? queueIndex + 1 : '-'}
                        </p>
                        <p className="text-[11px] text-zinc-400">Position</p>
                      </div>
                      <div>
                        <p className="text-lg font-bold text-white">
                          {queueIndex >= 0 ? queueIndex : '-'}
                        </p>
                        <p className="text-[11px] text-zinc-400">Devant vous</p>
                      </div>
                      <div>
                        <p className="text-lg font-bold text-white">~{estimatedWaitMin}m</p>
                        <p className="text-[11px] text-zinc-400">Attente</p>
                      </div>
                    </div>
                  )}
                </div>
              ) : cooldownRemainingSec > 0 ? (
                <div className="mt-4 flex items-center gap-3 rounded-xl border border-red-500/25 bg-[#000000] p-4">
                  <Timer className="h-5 w-5 shrink-0 text-red-400" />
                  <div>
                    <p className="text-sm font-medium text-white">
                      Temps de récupération :{' '}
                      <span className="font-mono text-red-400 tabular-nums">
                        {formatDuration(cooldownRemainingSec)}
                      </span>
                    </p>
                    <p className="text-xs text-zinc-400">
                      Laissez passer d’autres clients avant votre prochaine demande.
                    </p>
                  </div>
                </div>
              ) : !bar.configuration.queueOpen ? (
                <div className="mt-4 rounded-xl border border-white/10 bg-[#000000] p-4 text-sm text-red-300">
                  La file d’attente est temporairement fermée par le DJ.
                </div>
              ) : queue.length >= bar.configuration.maxQueueLength ? (
                <div className="mt-4 rounded-xl border border-white/10 bg-[#000000] p-4 text-sm text-red-300">
                  La file est actuellement complète ({bar.configuration.maxQueueLength} morceaux). Patientez quelques minutes.
                </div>
              ) : (
                <p className="mt-3 text-sm text-zinc-300">
                  Vous pouvez proposer 1 morceau depuis le catalogue DJ ou YouTube.
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-white/10 pt-3 text-xs text-zinc-400">
                <span>1 passage actif max</span>
                <span aria-hidden="true">·</span>
                <span>Durée max {Math.round(bar.configuration.maxTrackDurationSec / 60)} min</span>
                <span aria-hidden="true">·</span>
                <span>Récupération {Math.round(bar.configuration.cooldownSec / 60)} min</span>
              </div>
            </section>
          </div>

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
              <section className="mt-4 rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <h2 className="font-display text-lg font-semibold text-white">
                    Bibliothèque locale du DJ
                  </h2>
                  <div className="relative flex-1 sm:max-w-xs">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                    <input
                      type="text"
                      value={localFilter}
                      onChange={(e) => setLocalFilter(e.target.value)}
                      placeholder="Filtrer titre, artiste..."
                      className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#000000] pl-9 pr-3 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
                    />
                  </div>
                </div>

                {genres.length > 1 && (
                  <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                    {genres.map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGenreFilter(g)}
                        className={`min-h-[36px] rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          genreFilter === g
                            ? 'bg-red-600/20 text-red-300 border border-red-500/40'
                            : 'border border-white/10 bg-[#000000] text-zinc-400 hover:text-white'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                )}

                {filteredLocalTracks.length === 0 ? (
                  <div className="mt-6 rounded-xl border border-dashed border-white/10 px-4 py-10 text-center text-sm text-zinc-400">
                    <Music2 className="mx-auto h-7 w-7 text-zinc-500" />
                    <p className="mt-2">
                      {localLibrary.length === 0
                        ? 'Le DJ n’a pas encore importé de morceaux locaux.'
                        : 'Aucun morceau ne correspond à votre filtre.'}
                    </p>
                    {bar.configuration.youtubeEnabled && (
                      <button
                        type="button"
                        onClick={() => {
                          setUserPickedTab(true);
                          setActiveTab('youtube');
                        }}
                        className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
                      >
                        <Youtube className="h-4 w-4" />
                        <span>Rechercher sur YouTube</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="mt-4 divide-y divide-white/10">
                    {filteredLocalTracks.map((track) => (
                      <div
                        key={track.id}
                        className="flex items-center justify-between gap-3 py-3.5"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <img
                            src="/src/assets/images/vinyl_lounge_cover_1796374918858.jpg"
                            alt={track.title}
                            referrerPolicy="no-referrer"
                            className="h-11 w-11 shrink-0 rounded-lg border border-white/10 object-cover"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-white">
                              {track.title}
                            </p>
                            <p className="truncate text-xs text-zinc-400">
                              {track.artist} · {track.genre} ·{' '}
                              <span className="font-mono tabular-nums">
                                {formatDuration(track.durationSec)}
                              </span>
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!canSubmitNewRequest || submittingId === track.id}
                          onClick={() => void handleRequestLocal(track)}
                          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-red-500 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-zinc-500 shrink-0 cursor-pointer"
                        >
                          <Send className="h-3.5 w-3.5" />
                          <span>{submittingId === track.id ? '...' : 'Choisir'}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Tab 2: YouTube Search */}
            {activeTab === 'youtube' && (
              <section className="mt-4 rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-semibold text-white">
                    Recherche YouTube
                  </h2>
                  {ytCachedHint && (
                    <span className="text-[11px] text-zinc-400">Résultats en cache</span>
                  )}
                </div>

                {!bar.configuration.youtubeEnabled ? (
                  <div className="mt-4 rounded-xl border border-white/10 bg-[#000000] p-5 text-sm text-zinc-300">
                    Les demandes YouTube sont actuellement désactivées par la régie. Parcourez la bibliothèque locale du DJ.
                  </div>
                ) : (
                  <>
                    <form onSubmit={(e) => void handleYouTubeSearch(e)} className="mt-3 flex gap-2">
                      <input
                        type="text"
                        value={ytQuery}
                        onChange={(e) => setYtQuery(e.target.value)}
                        placeholder="Titre, artiste, clip gabonais, afrobeats..."
                        className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#000000] px-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={ytLoading}
                        className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Search className="h-4 w-4" />
                        <span>{ytLoading ? 'Recherche...' : 'Chercher'}</span>
                      </button>
                    </form>

                    {ytError && (
                      <div className="mt-4 rounded-xl border border-red-500/30 bg-[#000000] p-3.5 text-xs text-red-200">
                        {ytError}
                      </div>
                    )}

                    {ytResults.length > 0 ? (
                      <div className="mt-4 divide-y divide-white/10">
                        {ytResults.map((item) => (
                          <div
                            key={item.videoId}
                            className="flex items-center justify-between gap-3 py-3.5"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              {item.thumbnailUrl ? (
                                <img
                                  src={item.thumbnailUrl}
                                  alt={item.title}
                                  referrerPolicy="no-referrer"
                                  className="h-12 w-20 shrink-0 rounded-lg border border-white/10 object-cover"
                                />
                              ) : (
                                <div className="flex h-12 w-20 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#000000]">
                                  <Youtube className="h-5 w-5 text-red-400" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="line-clamp-2 text-sm font-semibold text-white">
                                  {item.title}
                                </p>
                                <p className="mt-0.5 truncate text-xs text-zinc-400">
                                  {item.channelTitle}
                                  {item.durationSec > 0 && (
                                    <>
                                      {' · '}
                                      <span className="font-mono tabular-nums">
                                        {formatDuration(item.durationSec)}
                                      </span>
                                    </>
                                  )}
                                  {!item.embeddable && (
                                    <span className="text-red-400">
                                      {' · '}Lecture intégrée bloquée par l’auteur
                                    </span>
                                  )}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={
                                !canSubmitNewRequest ||
                                !item.embeddable ||
                                submittingId === item.videoId
                              }
                              onClick={() => void handleRequestYouTube(item)}
                              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-red-500 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-zinc-500 shrink-0 cursor-pointer"
                            >
                              <Send className="h-3.5 w-3.5" />
                              <span>
                                {!item.embeddable
                                  ? 'Bloqué'
                                  : submittingId === item.videoId
                                  ? '...'
                                  : 'Choisir'}
                              </span>
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      !ytError && (
                        <div className="mt-6 rounded-xl border border-dashed border-white/10 py-10 text-center text-sm text-zinc-400">
                          <Youtube className="mx-auto h-7 w-7 text-zinc-500" />
                          <p className="mt-2">
                            Recherchez un morceau ou clip officiel sur YouTube.
                          </p>
                        </div>
                      )
                    )}
                  </>
                )}
              </section>
            )}

            {/* Tab 3: Live Queue */}
            {activeTab === 'queue' && (
              <section className="mt-4 rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
                <h2 className="font-display text-lg font-semibold text-white">
                  File d’attente officielle
                </h2>
                {queue.length === 0 ? (
                  <div className="mt-6 rounded-xl border border-dashed border-white/10 py-10 text-center text-sm text-zinc-400">
                    <Clock className="mx-auto h-7 w-7 text-zinc-500" />
                    <p className="mt-2">Aucun passage en attente pour le moment.</p>
                  </div>
                ) : (
                  <div className="mt-4 divide-y divide-white/10">
                    {queue.map((item, idx) => (
                      <div key={item.id} className="flex items-center gap-3 py-3.5">
                        <span className="w-7 text-center font-mono text-sm font-bold text-red-400 tabular-nums">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-white">{item.title}</p>
                          <p className="truncate text-xs text-zinc-400">
                            {item.artist} · Demandé par{' '}
                            <span className="text-red-300">{item.clientName}</span>
                          </p>
                        </div>
                        <span className="text-[11px] text-zinc-500">
                          {item.source === 'youtube' ? 'YouTube' : 'Local'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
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
