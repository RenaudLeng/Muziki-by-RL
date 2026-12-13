import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Award,
  Bell,
  ChevronDown,
  ChevronUp,
  Disc3,
  Flame,
  ListMusic,
  MessageCircle,
  Music2,
  QrCode,
  ShoppingBag,
  Sparkles,
  Tag,
  Ticket,
  UserCheck,
  Users,
  WifiOff,
  X,
  Youtube,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {BrandMark} from '../components/BrandMark';
import {LiveBarBadge} from '../components/LiveBarBadge';
import {ClientBarMenuModal} from '../components/client/ClientBarMenuModal';
import {ClientLocalCatalogTab} from '../components/client/ClientLocalCatalogTab';
import {ClientQueueTab} from '../components/client/ClientQueueTab';
import {ClientQuizCard} from '../components/client/ClientQuizCard';
import {
  ClientRequestConfirmModal,
  PendingSelectionTrack,
} from '../components/client/ClientRequestConfirmModal';
import {ClientSocialLoyaltyCard} from '../components/client/ClientSocialLoyaltyCard';
import {ClientStatusSidebar} from '../components/client/ClientStatusSidebar';
import {ClientYouTubeTab} from '../components/client/ClientYouTubeTab';
import {LoyaltyVipModal} from '../components/client/LoyaltyVipModal';
import {PWAInstallButton} from '../components/PWAInstallButton';
import {ShareAppModal} from '../components/SocialAndShare';
import {TrackArtwork} from '../components/TrackArtwork';
import {UnexpectedStateScreen} from '../components/UnexpectedStateScreen';
import {VenueLoadingScreen} from '../components/VenueLoadingScreen';
import {useAuthSession} from '../hooks/useAuthSession';
import {useBarPublicSync} from '../hooks/useBarSync';
import {useOnlineStatus} from '../hooks/useOnlineStatus';
import {
  cancelClientRequest,
  computeClientLoyalty,
  recordClientVisitCheckIn,
  submitClientRequest,
  toggleQueueVote,
  updateClientNickname,
  upsertPresence,
} from '../services/clientRequestService';
import {
  computeElapsedSec,
  fetchPlatformConfig,
  findBlockedKeywordMatch,
  findDuplicateTrackMatch,
  formatDuration,
  getPublicClientUrl,
} from '../services/mizikiEngine';
import {
  computeEveningLeaderboard,
  REACTION_META,
  sendLiveReaction,
  voteInBarDuel,
  voteInBarQuiz,
} from '../services/venueExtensionsService';
import {searchYouTubeTracks, YouTubeSearchError} from '../services/youtubeSearch';
import {
  LiveReactionKind,
  LocalTrackMetaDocument,
  PlatformConfig,
  QueueItemDocument,
  YouTubeSearchResult,
} from '../types/miziki';

type ClientReturnMode = 'regie' | 'workspace' | 'superadmin';

interface ClientMobileViewProps {
  barId: string;
  returnMode?: ClientReturnMode | null;
  onExit: (targetMode?: ClientReturnMode | 'hub') => void;
}

type ClientTab = 'local' | 'youtube' | 'queue' | 'status';

export const ClientMobileView: React.FC<ClientMobileViewProps> = ({
  barId,
  returnMode = null,
  onExit,
}) => {
  const resolvedExitMode: ClientReturnMode | 'hub' = returnMode || 'hub';
  const exitLabel =
    resolvedExitMode === 'regie'
      ? 'Retour à la Régie'
      : resolvedExitMode === 'workspace'
      ? 'Retour à l’Espace Gérant'
      : resolvedExitMode === 'superadmin'
      ? 'Retour SuperAdmin'
      : 'Retour à l’accueil';
  const compactReturnBadge =
    resolvedExitMode === 'regie'
      ? 'Régie'
      : resolvedExitMode === 'workspace'
      ? 'Espace'
      : resolvedExitMode === 'superadmin'
      ? 'Admin'
      : null;
  const handleExit = () => onExit(resolvedExitMode);

  const isOnline = useOnlineStatus();
  const {
    user,
    authReady,
    authBusy,
    anonymousBlocked,
    authError,
    firebaseOnline,
    linkOrSignInGoogle,
    signInGoogle,
  } = useAuthSession(true);
  const isGoogleLinked = Boolean(user && !user.isAnonymous);
  const linkedEmail = user?.email || null;
  const [activeTab, setActiveTab] = useState<ClientTab>('local');
  const {
    bar,
    barLoading,
    barNotFound,
    queue,
    localLibrary,
    barUser,
    myRequests,
    myVotedQueueIds,
    recentHistory,
    promos,
    duel,
    spotlight,
    myDuelVote,
    menu,
    quiz,
    myQuizVote,
    setMyQuizVote,
    setRelayQuiz,
    social,
    syncConnected,
  } = useBarPublicSync(barId, user?.uid || null, authReady, {
    mode: 'client',
    loadHistory: activeTab === 'queue',
  });

  const [cachedCatalog, setCachedCatalog] = useState<LocalTrackMetaDocument[]>(() => {
    try {
      const raw = localStorage.getItem(`rl_miziki_catalog_cache_${barId}`);
      return raw ? (JSON.parse(raw) as LocalTrackMetaDocument[]) : [];
    } catch {
      return [];
    }
  });

  const [nickname, setNickname] = useState(() => {
    const saved = localStorage.getItem(`rl_miziki_nick_${barId}`) || '';
    return saved.trim() === 'Invité' ? '' : saved;
  });
  const nicknameRef = useRef(nickname);
  nicknameRef.current = nickname;
  const userTouchedNickRef = useRef(false);
  const hydratedNickKeyRef = useRef<string | null>(null);
  const prevBarIdRef = useRef(barId);
  const handleNicknameChange = (nextNickname: string) => {
    userTouchedNickRef.current = true;
    setNickname(nextNickname);
  };
  const [tableLabel, setTableLabel] = useState(() => {
    try {
      const fromUrl = new URLSearchParams(window.location.search).get('table')?.trim().slice(0, 24);
      if (fromUrl) {
        localStorage.setItem(`rl_miziki_table_${barId}`, fromUrl);
        return fromUrl;
      }
    } catch {
      // Ignore invalid URL query parsing
    }
    return localStorage.getItem(`rl_miziki_table_${barId}`) || '';
  });
  const [dedication, setDedication] = useState('');
  const [priorityCode, setPriorityCode] = useState('');
  const [reactionCooldown, setReactionCooldown] = useState(false);
  const [duelVoting, setDuelVoting] = useState(false);
  const [quizVoting, setQuizVoting] = useState(false);
  const [dismissedQuizRoundId, setDismissedQuizRoundId] = useState<string | null>(null);
  const [justSubmittedSocialPrompt, setJustSubmittedSocialPrompt] = useState(false);
  const [promosExpanded, setPromosExpanded] = useState(false);
  const [showBarMenu, setShowBarMenu] = useState(false);
  const [showLoyaltyModal, setShowLoyaltyModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [includeTableInInvite, setIncludeTableInInvite] = useState(true);
  const [useLoyaltyPriority, setUseLoyaltyPriority] = useState(true);
  const hasCheckedInRef = useRef<string | null>(null);
  const lastPresenceSentAtRef = useRef(0);
  const [nickSavedToast, setNickSavedToast] = useState(false);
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
  const [pendingSelection, setPendingSelection] = useState<
    | {type: 'local'; track: LocalTrackMetaDocument; preview: PendingSelectionTrack}
    | {type: 'youtube'; item: YouTubeSearchResult; preview: PendingSelectionTrack}
    | null
  >(null);
  const [votingId, setVotingId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{type: 'ok' | 'err'; text: string} | null>(
    null
  );
  const [turnAlert, setTurnAlert] = useState<{
    title: string;
    subtitle: string;
    urgent: boolean;
  } | null>(null);
  const hasInitTurnRef = useRef(false);
  const prevTurnRef = useRef<{
    requestId: string | null;
    status: string | null;
    queueIndex: number;
  }>({requestId: null, status: null, queueIndex: -1});
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    void fetchPlatformConfig()
      .then(setPlatformConfig)
      .catch(() => {
        /* ignore optional maintenance fetch error */
      });
  }, [authReady, user]);

  useEffect(() => {
    if (prevBarIdRef.current === barId) return;
    prevBarIdRef.current = barId;
    userTouchedNickRef.current = false;
    hydratedNickKeyRef.current = null;
    const saved = localStorage.getItem(`rl_miziki_nick_${barId}`) || '';
    setNickname(saved.trim() === 'Invité' ? '' : saved);
  }, [barId]);

  useEffect(() => {
    if (!user?.uid || !barUser?.nickname) return;
    const key = `${barId}:${user.uid}`;
    if (hydratedNickKeyRef.current === key) return;
    hydratedNickKeyRef.current = key;
    if (userTouchedNickRef.current || nicknameRef.current.trim()) return;
    const remoteNick = barUser.nickname.trim();
    if (remoteNick && remoteNick !== 'Invité') {
      setNickname(remoteNick);
    }
  }, [barId, user?.uid, barUser?.nickname]);

  useEffect(() => {
    if (!bar || !user || bar.suspended) return;
    const key = `${barId}:${user.uid}`;
    if (hasCheckedInRef.current === key) return;
    hasCheckedInRef.current = key;
    void recordClientVisitCheckIn({
      barId,
      ownerUid: bar.ownerUid,
      uid: user.uid,
      nickname: nicknameRef.current || barUser?.nickname || 'Invité',
    });
  }, [bar?.ownerUid, bar?.suspended, barId, user?.uid, barUser?.nickname]);

  const loyalty = useMemo(() => {
    if (!bar) return null;
    return computeClientLoyalty({bar, barUser, myRequests});
  }, [bar, barUser, myRequests]);

  useEffect(() => {
    if (localLibrary.length > 0) {
      setCachedCatalog(localLibrary);
      try {
        localStorage.setItem(
          `rl_miziki_catalog_cache_${barId}`,
          JSON.stringify(localLibrary)
        );
      } catch {
        // Ignore quota limits
      }
    }
  }, [localLibrary, barId]);

  const effectiveCatalog = localLibrary.length > 0 ? localLibrary : cachedCatalog;
  const usingCachedCatalog =
    localLibrary.length === 0 && cachedCatalog.length > 0 && (!firebaseOnline || !syncConnected);

  useEffect(() => {
    if (barLoading || !bar || userPickedTab) return;
    const availableCount = effectiveCatalog.filter((t) => t.available).length;
    if (availableCount === 0 && bar.configuration.youtubeEnabled) {
      setActiveTab('youtube');
    }
  }, [barLoading, bar, effectiveCatalog, userPickedTab]);

  useEffect(() => {
    if (!bar || !user) return;
    let active = true;
    const sendHeartbeat = async (force = false) => {
      if (!active || document.hidden) return;
      const now = Date.now();
      if (!force && now - lastPresenceSentAtRef.current < 240_000) return;
      lastPresenceSentAtRef.current = now;
      await upsertPresence({
        barId,
        ownerUid: bar.ownerUid,
        uid: user.uid,
        nickname: nicknameRef.current.trim() || 'Invité',
      });
    };
    void sendHeartbeat(true);
    const timer = setInterval(() => void sendHeartbeat(false), 300_000);
    const onVisibility = () => {
      if (!document.hidden) {
        void sendHeartbeat(false);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [bar?.ownerUid, barId, user?.uid]);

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

  const activeSpotlight = useMemo(() => {
    if (!spotlight || !spotlight.active || spotlight.endsAtMs <= nowMs) return null;
    return spotlight;
  }, [spotlight, nowMs]);

  const eveningLeaderboard = useMemo(
    () => computeEveningLeaderboard({queue, history: recentHistory, currentTrack}),
    [queue, recentHistory, currentTrack]
  );

  useEffect(() => {
    if (barLoading) return;
    const nextSnapshot = {
      requestId: activeRequest?.id || null,
      status: activeRequest?.status || null,
      queueIndex,
    };

    if (!hasInitTurnRef.current) {
      hasInitTurnRef.current = true;
      prevTurnRef.current = nextSnapshot;
      return;
    }

    const prev = prevTurnRef.current;
    prevTurnRef.current = nextSnapshot;

    if (!activeRequest) {
      if (prev.requestId) {
        setTurnAlert(null);
      }
      return;
    }

    const sameRequest = prev.requestId === activeRequest.id;
    const vibrate = (pattern: number[]) => {
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(pattern);
        }
      } catch {
        // Ignore vibrate restrictions
      }
    };

    if (activeRequest.status === 'playing' && (!sameRequest || prev.status !== 'playing')) {
      vibrate([220, 90, 220]);
      setTurnAlert({
        title: 'C’est votre tour !',
        subtitle: `Votre titre « ${activeRequest.title} » passe en ce moment.`,
        urgent: true,
      });
      return;
    }

    if (activeRequest.status === 'queued') {
      if (!sameRequest || prev.status !== 'queued') {
        vibrate(queueIndex === 0 ? [180, 70, 180] : [120, 60, 120]);
        setTurnAlert(
          queueIndex === 0
            ? {
                title: 'C’est bientôt votre tour !',
                subtitle: `« ${activeRequest.title} » est validé et passe juste après.`,
                urgent: true,
              }
            : {
                title: 'Titre validé par le DJ !',
                subtitle: `« ${activeRequest.title} » est ajouté en file${
                  queueIndex > 0 ? ` (position #${queueIndex + 1})` : ''
                }.`,
                urgent: false,
              }
        );
      } else if (queueIndex === 0 && prev.queueIndex !== 0) {
        vibrate([180, 80, 180]);
        setTurnAlert({
          title: 'Préparez-vous : c’est juste après !',
          subtitle: `Votre titre « ${activeRequest.title} » est le prochain sur la liste.`,
          urgent: true,
        });
      }
    }
  }, [barLoading, activeRequest?.id, activeRequest?.status, activeRequest?.title, queueIndex]);

  const getLocalDuplicateStatus = useCallback(
    (track: LocalTrackMetaDocument) =>
      findDuplicateTrackMatch(
        {
          source: 'local',
          localTrackId: track.id,
          title: track.title,
          artist: track.artist,
        },
        currentTrack,
        queue
      ),
    [currentTrack, queue]
  );

  const getYouTubeDuplicateStatus = useCallback(
    (item: YouTubeSearchResult) =>
      findDuplicateTrackMatch(
        {
          source: 'youtube',
          youtubeVideoId: item.videoId,
          title: item.title,
          artist: item.channelTitle,
        },
        currentTrack,
        queue
      ),
    [currentTrack, queue]
  );

  const genres = useMemo(() => {
    const set = new Set<string>(['Tous']);
    effectiveCatalog.forEach((t) => {
      if (t.available) set.add(t.genre);
    });
    return Array.from(set);
  }, [effectiveCatalog]);

  const filteredLocalTracks = useMemo(() => {
    const term = localFilter.trim().toLowerCase();
    return effectiveCatalog.filter((t) => {
      if (!t.available) return false;
      if (genreFilter !== 'Tous' && t.genre !== genreFilter) return false;
      if (!term) return true;
      return (
        t.title.toLowerCase().includes(term) ||
        t.artist.toLowerCase().includes(term) ||
        t.genre.toLowerCase().includes(term)
      );
    });
  }, [effectiveCatalog, localFilter, genreFilter]);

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
    const cleanTable = tableLabel.trim().slice(0, 24);
    localStorage.setItem(`rl_miziki_table_${barId}`, cleanTable);
    setTableLabel(cleanTable);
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
      setActionFeedback({type: 'err', text: 'Indiquez d’abord votre prénom ci-dessus.'});
      return;
    }
    const duplicate = getLocalDuplicateStatus(track);
    if (duplicate) {
      setActionFeedback({
        type: 'err',
        text:
          duplicate === 'playing'
            ? 'Ce titre est déjà en cours de lecture.'
            : 'Ce titre est déjà dans la file d’attente.',
      });
      return;
    }
    const blockedMatch = findBlockedKeywordMatch(
      bar.configuration.blockedKeywordsText,
      track.title,
      track.artist,
      dedication
    );
    if (blockedMatch) {
      setActionFeedback({
        type: 'err',
        text: 'Ce titre ou cette dédicace contient un mot bloqué par l’établissement.',
      });
      return;
    }
    const cleanTable = tableLabel.trim().slice(0, 24);
    setSubmittingId(track.id);
    setActionFeedback(null);
    localStorage.setItem(`rl_miziki_nick_${barId}`, nickname.trim());
    localStorage.setItem(`rl_miziki_table_${barId}`, cleanTable);
    try {
      await submitClientRequest({
        barId,
        ownerUid: bar.ownerUid,
        uid: user.uid,
        nickname: nickname.trim(),
        tableLabel: cleanTable,
        title: track.title,
        artist: track.artist,
        source: 'local',
        localTrackId: track.id,
        dedication: dedication.trim(),
        durationSec: track.durationSec,
        priorityCode: priorityCode.trim(),
        useLoyaltyPriority: Boolean(loyalty?.enabled && loyalty.unlocked && useLoyaltyPriority),
        verifiedPlayedCount: loyalty?.playedTracks || 0,
      });
      setDedication('');
      setPriorityCode('');
      setJustSubmittedSocialPrompt(true);
      setActionFeedback({type: 'ok', text: `Titre envoyé : « ${track.title} ».`});
    } catch (err) {
      setActionFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Envoi impossible.',
      });
    } finally {
      setSubmittingId(null);
    }
  };

  const handleRequestYouTube = async (item: YouTubeSearchResult) => {
    if (!user || !bar) return;
    if (!nickname.trim()) {
      setActionFeedback({type: 'err', text: 'Indiquez d’abord votre prénom ci-dessus.'});
      return;
    }
    if (!item.embeddable) {
      setActionFeedback({
        type: 'err',
        text: 'Cette vidéo bloque la lecture intégrée. Choisissez un autre résultat.',
      });
      return;
    }
    const duplicate = getYouTubeDuplicateStatus(item);
    if (duplicate) {
      setActionFeedback({
        type: 'err',
        text:
          duplicate === 'playing'
            ? 'Ce titre est déjà en cours de lecture.'
            : 'Ce titre est déjà dans la file d’attente.',
      });
      return;
    }
    const blockedMatch = findBlockedKeywordMatch(
      bar.configuration.blockedKeywordsText,
      item.title,
      item.channelTitle,
      dedication
    );
    if (blockedMatch) {
      setActionFeedback({
        type: 'err',
        text: 'Ce titre ou cette dédicace contient un mot bloqué par l’établissement.',
      });
      return;
    }
    const cleanTable = tableLabel.trim().slice(0, 24);
    setSubmittingId(item.videoId);
    setActionFeedback(null);
    localStorage.setItem(`rl_miziki_nick_${barId}`, nickname.trim());
    localStorage.setItem(`rl_miziki_table_${barId}`, cleanTable);
    try {
      await submitClientRequest({
        barId,
        ownerUid: bar.ownerUid,
        uid: user.uid,
        nickname: nickname.trim(),
        tableLabel: cleanTable,
        title: item.title,
        artist: item.channelTitle,
        source: 'youtube',
        youtubeVideoId: item.videoId,
        thumbnailUrl: item.thumbnailUrl,
        dedication: dedication.trim(),
        durationSec: item.durationSec || bar.configuration.maxTrackDurationSec,
        priorityCode: priorityCode.trim(),
        useLoyaltyPriority: Boolean(loyalty?.enabled && loyalty.unlocked && useLoyaltyPriority),
        verifiedPlayedCount: loyalty?.playedTracks || 0,
      });
      setDedication('');
      setPriorityCode('');
      setJustSubmittedSocialPrompt(true);
      setActionFeedback({type: 'ok', text: `Demande envoyée : « ${item.title} ».`});
    } catch (err) {
      setActionFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Envoi impossible.',
      });
    } finally {
      setSubmittingId(null);
    }
  };

  const handleOpenConfirmLocal = async (track: LocalTrackMetaDocument) => {
    const duplicate = getLocalDuplicateStatus(track);
    if (duplicate) {
      setActionFeedback({
        type: 'err',
        text:
          duplicate === 'playing'
            ? 'Ce titre est déjà en cours de lecture.'
            : 'Ce titre est déjà dans la file d’attente.',
      });
      return;
    }
    setPendingSelection({
      type: 'local',
      track,
      preview: {
        id: track.id,
        title: track.title,
        artist: track.artist,
        source: 'local',
        genre: track.genre,
        durationSec: track.durationSec,
      },
    });
  };

  const handleOpenConfirmYouTube = async (item: YouTubeSearchResult) => {
    if (!item.embeddable) {
      setActionFeedback({
        type: 'err',
        text: 'Cette vidéo bloque la lecture intégrée. Choisissez un autre résultat.',
      });
      return;
    }
    const duplicate = getYouTubeDuplicateStatus(item);
    if (duplicate) {
      setActionFeedback({
        type: 'err',
        text:
          duplicate === 'playing'
            ? 'Ce titre est déjà en cours de lecture.'
            : 'Ce titre est déjà dans la file d’attente.',
      });
      return;
    }
    setPendingSelection({
      type: 'youtube',
      item,
      preview: {
        id: item.videoId,
        title: item.title,
        artist: item.channelTitle,
        source: 'youtube',
        thumbnailUrl: item.thumbnailUrl,
        durationSec: item.durationSec || bar?.configuration.maxTrackDurationSec || 180,
      },
    });
  };

  const handleConfirmPendingSelection = async () => {
    if (!pendingSelection) return;
    const target = pendingSelection;
    setPendingSelection(null);
    if (target.type === 'local') {
      await handleRequestLocal(target.track);
    } else {
      await handleRequestYouTube(target.item);
    }
  };

  const handleLinkGoogleLoyalty = async () => {
    const res = await linkOrSignInGoogle();
    setActionFeedback({
      type: res.ok ? 'ok' : 'err',
      text: res.message,
    });
    return res;
  };

  const handleSendReaction = async (kind: LiveReactionKind) => {
    if (!user || reactionCooldown) return;
    setReactionCooldown(true);
    try {
      await sendLiveReaction({
        barId,
        uid: user.uid,
        clientName: nickname.trim() || 'Invité',
        kind,
      });
      setActionFeedback({
        type: 'ok',
        text: `${REACTION_META[kind].emoji} Réaction envoyée sur l’écran TV !`,
      });
    } catch {
      // Ignore non-fatal reaction errors
    } finally {
      setTimeout(() => setReactionCooldown(false), 3000);
    }
  };

  const handleVoteDuel = async (choice: 'A' | 'B') => {
    if (!user || !duel || !duel.active || myDuelVote || duelVoting) return;
    setDuelVoting(true);
    try {
      await voteInBarDuel({
        barId,
        duel,
        uid: user.uid,
        choice,
      });
    } catch (err) {
      setActionFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Impossible d’enregistrer votre vote.',
      });
    } finally {
      setDuelVoting(false);
    }
  };

  const handleVoteQuiz = async (optionIndex: number) => {
    if (!user || !quiz || !quiz.active || myQuizVote !== null || quizVoting) return;
    setQuizVoting(true);
    try {
      const updated = await voteInBarQuiz({
        barId,
        quiz,
        uid: user.uid,
        optionIndex,
        clientName: nickname.trim() || 'Invité',
        tableLabel: tableLabel.trim(),
      });
      setMyQuizVote(optionIndex);
      setRelayQuiz(updated);
    } catch (err) {
      setActionFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Impossible d’enregistrer votre vote.',
      });
    } finally {
      setQuizVoting(false);
    }
  };

  const handleUpdateTableLabel = (next: string) => {
    const clean = next.slice(0, 24);
    setTableLabel(clean);
    try {
      localStorage.setItem(`rl_miziki_table_${barId}`, clean.trim());
    } catch {
      // Ignore storage error
    }
  };

  const handleToggleVote = async (item: QueueItemDocument) => {
    if (!user || votingId) return;
    setVotingId(item.id);
    try {
      await toggleQueueVote({
        barId,
        queueItemId: item.id,
        uid: user.uid,
        currentLikesCount: item.likesCount || 0,
        hasVoted: myVotedQueueIds.has(item.id),
      });
    } catch (err) {
      setActionFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Vote impossible pour le moment.',
      });
    } finally {
      setVotingId(null);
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
        setYtError('Aucun résultat trouvé pour cette recherche.');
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
      setActionFeedback({type: 'ok', text: 'Demande annulée.'});
    } catch (err) {
      setActionFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Annulation impossible.',
      });
    }
  };

  if (!isOnline && !bar) {
    return (
      <UnexpectedStateScreen
        variant="offline"
        eyebrow="Réseau indisponible"
        title="Connexion internet coupée"
        description="Impossible de joindre la file d’attente pour le moment. Vérifiez le Wi-Fi du lieu ou vos données mobiles."
        primaryAction={{
          label: 'Réessayer',
          onClick: () => window.location.reload(),
          icon: 'retry',
        }}
        secondaryAction={{
          label: exitLabel,
          onClick: handleExit,
          icon: 'home',
        }}
      />
    );
  }

  if (barLoading) {
    return <VenueLoadingScreen label="Connexion à la salle..." />;
  }

  if (authReady && !user) {
    return (
      <UnexpectedStateScreen
        variant="auth_required"
        eyebrow="Accès salle"
        title="Connexion requise pour accéder à la salle"
        description={
          anonymousBlocked
            ? 'L’accès invité anonyme n’est pas encore activé dans Firebase Console. Connectez-vous avec Google pour rejoindre la file d’attente.'
            : 'Connectez-vous pour rejoindre la file d’attente musicale de cet établissement.'
        }
        detailBox={authError}
        primaryAction={{
          label: 'Continuer avec Google',
          onClick: () => void signInGoogle(),
          icon: 'login',
        }}
        secondaryAction={{
          label: exitLabel,
          onClick: handleExit,
          icon: 'home',
        }}
      />
    );
  }

  if (barNotFound || !bar) {
    return (
      <UnexpectedStateScreen
        variant="session_closed"
        sceneVariant="client"
        title="Session musicale non ouverte"
        description="L’établissement n’a pas encore activé sa file d’attente. Demandez au gérant d’ouvrir la Régie DJ."
        primaryAction={{
          label: 'Actualiser la salle',
          onClick: () => window.location.reload(),
          icon: 'retry',
        }}
        secondaryAction={{
          label: exitLabel,
          onClick: handleExit,
          icon: 'home',
        }}
      />
    );
  }

  if (bar.suspended) {
    return (
      <UnexpectedStateScreen
        variant="suspended"
        eyebrow="Diffusion interrompue"
        title="Salle temporairement suspendue"
        description={`L’espace musical de ${bar.name} est temporairement suspendu par RL-Services Inc.`}
        primaryAction={{
          label: exitLabel,
          onClick: handleExit,
          icon: 'home',
        }}
      />
    );
  }

  const desktopRightTab = activeTab === 'status' ? 'local' : activeTab;

  return (
    <div className="min-h-screen overflow-x-clip bg-[#000000] pb-[calc(5.25rem+env(safe-area-inset-bottom))] text-zinc-100 lg:pb-10">
      {/* Compact Mobile-First Header (non-sticky on mobile) */}
      <header className="border-b border-white/10 bg-black">
        <div className="mx-auto flex min-h-[56px] max-w-6xl items-center justify-between gap-2 px-3 py-2 sm:gap-3 sm:px-6 sm:py-2.5">
          <button
            type="button"
            onClick={handleExit}
            title={exitLabel}
            aria-label={exitLabel}
            className="-ml-1 flex min-h-[44px] min-w-0 items-center gap-2 rounded-xl px-1 text-left transition-transform active:scale-[0.98] sm:gap-2.5 cursor-pointer"
          >
            {compactReturnBadge ? (
              <span className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2.5 text-xs font-semibold text-white hover:border-red-500/50">
                <ArrowLeft className="h-3.5 w-3.5 text-red-400" />
                <span>{compactReturnBadge}</span>
              </span>
            ) : (
              <BrandMark size="sm" className="!h-11 !w-11 sm:!h-13 sm:!w-13" />
            )}
            <span className="h-5 w-px shrink-0 bg-white/15" aria-hidden="true" />
            <LiveBarBadge
              barName={bar.name}
              isLive={firebaseOnline && syncConnected}
              offlineLabel="Reconnexion..."
              size="sm"
            />
          </button>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            {loyalty?.enabled && (
              <button
                type="button"
                onClick={() => setShowLoyaltyModal(true)}
                aria-label={
                  loyalty.unlocked
                    ? 'Statut Habitué VIP débloqué'
                    : `Fidélité ${loyalty.score} sur ${loyalty.threshold}`
                }
                className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-all active:scale-[0.97] cursor-pointer whitespace-nowrap tabular-nums sm:px-3 ${
                  loyalty.unlocked
                    ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                    : 'border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                }`}
              >
                <Award
                  className={`h-4 w-4 shrink-0 ${
                    loyalty.unlocked ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                />
                <span className="sm:hidden">
                  {loyalty.unlocked ? 'VIP' : `${loyalty.score}/${loyalty.threshold}`}
                </span>
                <span className="hidden sm:inline">
                  {loyalty.unlocked
                    ? 'Habitué VIP'
                    : `Fidélité ${loyalty.score}/${loyalty.threshold}`}
                </span>
              </button>
            )}
            <span className="hidden sm:inline-flex">
              <PWAInstallButton compact />
            </span>
            <button
              type="button"
              onClick={() => setShowShareModal(true)}
              aria-label="Inviter un voisin (QR Code)"
              title="Inviter un voisin (QR Code)"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-2.5 text-xs font-semibold text-white transition-all hover:border-red-500/50 hover:bg-white/10 active:scale-[0.97] cursor-pointer sm:px-3.5"
            >
              <QrCode className="h-4 w-4 shrink-0 text-red-400" />
              <span className="sm:hidden">QR</span>
              <span className="hidden sm:inline">Inviter · QR</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-3.5 py-3.5 sm:px-6 sm:py-6">
        {platformConfig?.maintenanceMode && (
          <div className="mb-4 flex items-start gap-3 rounded-2xl border border-amber-500/35 bg-amber-950/25 p-4 text-xs text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div>
              <p className="font-semibold text-amber-100">Information service</p>
              <p className="mt-0.5">{platformConfig.maintenanceMessage}</p>
            </div>
          </div>
        )}

        {authReady && anonymousBlocked && !user && (
          <div className="mb-4 rounded-2xl border border-red-500/35 bg-[#0A0A0C] p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
                <div className="text-sm text-zinc-200">
                  <p className="font-semibold text-white">Connexion rapide requise</p>
                  <p className="mt-0.5 text-xs text-zinc-300">
                    L’accès anonyme n’est pas encore activé côté Firebase. Connectez-vous avec Google pour envoyer votre chanson.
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

        {activeSpotlight && (
          <section
            aria-live="polite"
            className="mb-4 flex flex-col gap-3 rounded-2xl border border-amber-400/50 bg-gradient-to-r from-amber-950/60 via-red-950/50 to-amber-950/40 p-4 shadow-lg sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex min-w-0 items-start gap-3">
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
                <Sparkles className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    Coup de projecteur en direct
                  </span>
                  {activeSpotlight.tableLabel && (
                    <span className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-white">
                      {activeSpotlight.tableLabel}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 font-display text-base font-bold text-white">
                  {activeSpotlight.headline}
                </p>
                {activeSpotlight.message && (
                  <p className="mt-0.5 text-xs text-zinc-200">{activeSpotlight.message}</p>
                )}
              </div>
            </div>
            <button
              type="button"
              disabled={reactionCooldown}
              onClick={() => void handleSendReaction('clap')}
              className="inline-flex min-h-[46px] w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 text-xs font-bold text-black transition-all hover:bg-amber-400 active:scale-[0.98] disabled:opacity-60 whitespace-nowrap cursor-pointer sm:w-auto"
            >
              <span>👏</span>
              <span>Applaudir sur TV</span>
            </button>
          </section>
        )}

        {turnAlert && (
          <div
            role="status"
            aria-live="polite"
            className={`mb-4 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 shadow-lg ${
              turnAlert.urgent
                ? 'border-red-500/50 bg-red-950/50 text-white'
                : 'border-emerald-500/40 bg-emerald-950/35 text-emerald-50'
            }`}
          >
            <div className="flex min-w-0 items-start gap-3">
              <div
                className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                  turnAlert.urgent ? 'bg-red-600 text-white' : 'bg-emerald-500/20 text-emerald-300'
                }`}
              >
                <Bell className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-white">{turnAlert.title}</p>
                <p className="mt-0.5 text-xs text-zinc-200">{turnAlert.subtitle}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTurnAlert(null)}
              aria-label="Fermer l’alerte"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-zinc-300 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Mobile-Only Compact Now Playing Strip (keeps music picker above the fold) */}
        <section className="mb-4 rounded-2xl border border-white/10 bg-[#0A0A0C] p-3.5 lg:hidden">
          <div className="flex items-center gap-3">
            {currentTrack ? (
              <>
                <TrackArtwork
                  title={currentTrack.title}
                  artist={currentTrack.artist}
                  thumbnailUrl={currentTrack.thumbnailUrl}
                  size="sm"
                  isPlaying={currentTrack.status === 'playing'}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold text-red-400">
                    {currentTrack.status === 'paused' ? 'En pause' : 'En ce moment'} ·{' '}
                    <span className="text-zinc-300">
                      {currentTrack.clientName}
                      {currentTrack.tableLabel ? ` · ${currentTrack.tableLabel}` : ''}
                    </span>
                  </p>
                  <p className="truncate font-display text-sm font-bold text-white">
                    {currentTrack.title}
                  </p>
                  <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-red-600 transition-all duration-500"
                      style={{width: `${progressPct}%`}}
                    />
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-1 items-center gap-2.5 text-xs text-zinc-400">
                <Disc3 className="h-6 w-6 shrink-0 text-red-500/70" />
                <span>Aucun titre en lecture — lancez la soirée !</span>
              </div>
            )}
            <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs text-zinc-400 tabular-nums">
              <Users className="h-3.5 w-3.5 text-red-400" />
              {bar.publicState.connectedClientsCount}
            </span>
          </div>

          {currentTrack && (
            <div className="mt-3 border-t border-white/10 pt-2.5">
              <div className="mb-2 flex items-center justify-between text-[11px] text-zinc-400">
                <span>Réagir en direct sur l’écran TV</span>
                {reactionCooldown && <span className="font-medium text-emerald-300">Envoyé</span>}
              </div>
              <div className="grid grid-cols-4 gap-2">
                {(Object.keys(REACTION_META) as LiveReactionKind[]).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    disabled={reactionCooldown}
                    onClick={() => void handleSendReaction(kind)}
                    aria-label={REACTION_META[kind].label}
                    title={REACTION_META[kind].label}
                    className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-white/10 bg-black text-base transition-all hover:border-red-500/40 active:scale-[0.95] disabled:opacity-50 cursor-pointer"
                  >
                    <span>{REACTION_META[kind].emoji}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Active Musical Duel Voting Card */}
        {duel?.active && (
          <section className="mb-4 rounded-2xl border border-red-500/35 bg-[#0A0A0C] p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <Flame className="h-4 w-4 shrink-0 text-red-400" />
                <span>Duel en direct : {duel.question}</span>
              </div>
              <span className="shrink-0 font-mono text-[11px] text-zinc-400 tabular-nums">
                {duel.votesA + duel.votesB} vote{duel.votesA + duel.votesB > 1 ? 's' : ''}
              </span>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {(['A', 'B'] as const).map((side) => {
                const opt = side === 'A' ? duel.optionA : duel.optionB;
                const votes = side === 'A' ? duel.votesA : duel.votesB;
                const total = duel.votesA + duel.votesB;
                const pct = total > 0 ? Math.round((votes / total) * 100) : 50;
                const chosen = myDuelVote === side;
                return (
                  <button
                    key={side}
                    type="button"
                    disabled={Boolean(myDuelVote) || duelVoting}
                    onClick={() => void handleVoteDuel(side)}
                    className={`min-h-[56px] w-full rounded-xl border p-3 text-left transition-all active:scale-[0.98] cursor-pointer ${
                      chosen
                        ? 'border-red-500 bg-red-950/35'
                        : 'border-white/10 bg-black hover:border-red-500/40'
                    } disabled:cursor-default disabled:active:scale-100`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-semibold text-white">
                        {side} · {opt.title}
                      </span>
                      <span className="font-mono font-bold text-red-400 tabular-nums">
                        {pct}%
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-zinc-400">{opt.artist}</p>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full bg-red-600 transition-all" style={{width: `${pct}%`}} />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Live Quiz / Blind Test / Audience Poll */}
        {quiz &&
          (quiz.active || quiz.revealed) &&
          dismissedQuizRoundId !== quiz.roundId && (
            <ClientQuizCard
              quiz={quiz}
              myVote={myQuizVote}
              voting={quizVoting}
              nowMs={nowMs}
              onVote={handleVoteQuiz}
              onDismissFinished={() => setDismissedQuizRoundId(quiz.roundId)}
            />
          )}

        {/* Post-Request Google Reviews & Social Loyalty Card */}
        {justSubmittedSocialPrompt && social?.enabled && (
          <ClientSocialLoyaltyCard
            barName={bar.name}
            social={social}
            onDismiss={() => setJustSubmittedSocialPrompt(false)}
          />
        )}

        {/* Mini-carte du bar, Promos & Commande à table */}
        {(() => {
          const digits = (bar.configuration.whatsappOrderPhone || '').replace(/\D/g, '');
          const normalizedPhone =
            digits.length >= 7
              ? digits.startsWith('0') && digits.length <= 10
                ? `241${digits.slice(1)}`
                : digits
              : null;
          const whatsappUrl = normalizedPhone
            ? `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(
                `Bonjour ${bar.name} ! ${nickname.trim() || 'Un client'}${
                  tableLabel.trim() ? ` (${tableLabel.trim()})` : ''
                } souhaite commander ou appeler un serveur.`
              )}`
            : null;
          const hasPromos = Boolean(promos?.enabled && promos.items.length > 0);
          const availableMenuCount =
            menu?.enabled && Array.isArray(menu.items)
              ? menu.items.filter((item) => item.available !== false).length
              : 0;
          const hasMenu = availableMenuCount > 0;

          if (!hasMenu && !hasPromos && !whatsappUrl) return null;

          return (
            <div className="mb-4 space-y-2.5">
              {hasMenu ? (
                <button
                  type="button"
                  onClick={() => setShowBarMenu(true)}
                  className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-2xl border border-emerald-500/40 bg-[#0A0A0C] px-4 py-3 text-left transition-colors hover:border-emerald-400/70 hover:bg-emerald-950/20 cursor-pointer"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
                      <ShoppingBag className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-bold text-white">
                        {menu?.headline || 'Mini-carte du bar'} & Commander
                        {tableLabel.trim() ? ` · ${tableLabel.trim()}` : ''}
                      </span>
                      <span className="block truncate text-[11px] text-emerald-300/90">
                        {menu?.happyHourLabel
                          ? menu.happyHourLabel
                          : `${availableMenuCount} boissons, chichas & formules`}
                      </span>
                    </span>
                  </span>
                  <span className="shrink-0 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-black">
                    Carte →
                  </span>
                </button>
              ) : !hasPromos && whatsappUrl ? (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-2xl border border-emerald-500/35 bg-[#0A0A0C] px-4 py-2.5 text-xs font-semibold text-emerald-200 hover:border-emerald-400/60 hover:bg-emerald-950/20"
                >
                  <span className="flex items-center gap-2">
                    <MessageCircle className="h-4 w-4 shrink-0 text-emerald-400" />
                    <span>
                      Appeler un serveur / Commander
                      {tableLabel.trim() ? ` · ${tableLabel.trim()}` : ''}
                    </span>
                  </span>
                  <span className="shrink-0 text-[11px] text-emerald-300">WhatsApp →</span>
                </a>
              ) : null}

              {hasPromos && (
                <section className="rounded-2xl border border-white/10 bg-[#0A0A0C]">
                  <button
                    type="button"
                    onClick={() => setPromosExpanded((v) => !v)}
                    className="flex min-h-[44px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-2 text-xs font-semibold text-white">
                      <Tag className="h-3.5 w-3.5 text-red-400" />
                      <span>{promos!.headline}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400">
                      <span>{promos!.items.length} offres</span>
                      {promosExpanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </span>
                  </button>
                  {promosExpanded && (
                    <div className="divide-y divide-white/10 border-t border-white/10 px-4 py-1">
                      {promos!.items.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-3 py-2 text-xs"
                        >
                          <span className="text-zinc-200">{p.title}</span>
                          <span className="shrink-0 font-mono font-bold text-red-400">{p.price}</span>
                        </div>
                      ))}
                      {!hasMenu && whatsappUrl && (
                        <div className="py-2.5">
                          <a
                            href={whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-600/15 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-600/25"
                          >
                            <MessageCircle className="h-4 w-4 shrink-0 text-emerald-400" />
                            <span>
                              Commander / Appeler le serveur
                              {tableLabel.trim() ? ` (${tableLabel.trim()})` : ''}
                            </span>
                          </a>
                        </div>
                      )}
                    </div>
                  )}
                </section>
              )}
            </div>
          );
        })()}

        {/* Mobile-Only Quick Nickname & VIP Prompt if empty */}
        {activeTab !== 'status' && nickname.trim() === '' && (
          <form
            onSubmit={(e) => void handleSaveNickname(e)}
            className="mb-4 flex items-center gap-2 rounded-2xl border border-red-500/35 bg-[#0A0A0C] p-3 lg:hidden"
          >
            <input
              type="text"
              maxLength={40}
              value={nickname}
              onChange={(e) => handleNicknameChange(e.target.value)}
              placeholder="Votre prénom pour choisir un titre..."
              className="min-h-[44px] w-full rounded-xl border border-white/15 bg-black px-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
            />
            <button
              type="submit"
              className="min-h-[44px] min-w-[72px] shrink-0 rounded-xl bg-red-600 px-4 text-xs font-semibold text-white transition-transform active:scale-[0.97] cursor-pointer"
            >
              OK
            </button>
          </form>
        )}

        {/* Mobile-Only Compact Active Request Banner */}
        {activeTab !== 'status' && activeRequest && (
          <button
            type="button"
            onClick={() => {
              setUserPickedTab(true);
              setActiveTab('status');
            }}
            className="mb-4 flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border border-red-500/35 bg-red-950/25 px-4 py-3 text-left text-xs transition-transform active:scale-[0.99] lg:hidden cursor-pointer"
          >
            <span className="truncate text-zinc-100">
              <strong className="text-red-400">
                {activeRequest.status === 'playing'
                  ? 'En lecture :'
                  : activeRequest.status === 'queued'
                  ? `#${queueIndex >= 0 ? queueIndex + 1 : '-'} en file :`
                  : 'En attente :'}
              </strong>{' '}
              {activeRequest.title}
            </span>
            <span className="shrink-0 font-semibold text-red-300">Suivre →</span>
          </button>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Desktop Left Column / Mobile "Mon tour" Tab */}
          <div className={activeTab === 'status' ? 'block lg:col-span-5' : 'hidden lg:block lg:col-span-5'}>
            <ClientStatusSidebar
              bar={bar}
              nickname={nickname}
              tableLabel={tableLabel}
              dedication={dedication}
              priorityCode={priorityCode}
              nickSavedToast={nickSavedToast}
              activeRequest={activeRequest}
              queueLength={queue.length}
              queueIndex={queueIndex}
              estimatedWaitMin={estimatedWaitMin}
              cooldownRemainingSec={cooldownRemainingSec}
              elapsedSec={elapsedSec}
              maxDur={maxDur}
              progressPct={progressPct}
              hideNowPlayingOnMobile={true}
              reactionCooldown={reactionCooldown}
              loyalty={loyalty || undefined}
              useLoyaltyPriority={useLoyaltyPriority}
              isGoogleLinked={isGoogleLinked}
              linkedEmail={linkedEmail}
              googleBusy={authBusy}
              onLinkGoogle={handleLinkGoogleLoyalty}
              onNicknameChange={handleNicknameChange}
              onTableLabelChange={setTableLabel}
              onDedicationChange={setDedication}
              onPriorityCodeChange={setPriorityCode}
              onToggleUseLoyaltyPriority={setUseLoyaltyPriority}
              onOpenLoyaltyModal={() => setShowLoyaltyModal(true)}
              onSendReaction={handleSendReaction}
              onSaveNickname={handleSaveNickname}
              onCancelPending={handleCancelPending}
              onOpenInviteQr={() => setShowShareModal(true)}
            />
          </div>

          {/* Right Column: Music Sources & Queue */}
          <div className={activeTab === 'status' ? 'hidden lg:block lg:col-span-7' : 'lg:col-span-7'}>
            {/* Desktop Segmented Switch */}
            <div className="hidden items-center gap-1 rounded-xl border border-white/10 bg-[#0A0A0C] p-1 lg:inline-flex">
              <button
                type="button"
                onClick={() => {
                  setUserPickedTab(true);
                  setActiveTab('local');
                }}
                className={`min-h-[40px] rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  desktopRightTab === 'local'
                    ? 'bg-red-600 text-white'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                Musiques du DJ ({effectiveCatalog.filter((t) => t.available).length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setUserPickedTab(true);
                  setActiveTab('youtube');
                }}
                className={`min-h-[40px] rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  desktopRightTab === 'youtube'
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
                  desktopRightTab === 'queue'
                    ? 'bg-red-600 text-white'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                À suivre ({queue.length})
              </button>
            </div>

            {usingCachedCatalog && (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-950/25 px-3.5 py-2 text-xs text-amber-200">
                <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span>Réseau faible : catalogue DJ chargé depuis le cache hors ligne.</span>
              </div>
            )}

            {priorityCode.trim().length >= 4 && (
              <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-amber-950/25 px-3.5 py-2 text-xs text-amber-200">
                <span className="flex items-center gap-2">
                  <Ticket className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span>
                    Code VIP <strong className="font-mono">{priorityCode}</strong> prêt pour votre prochain choix
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setPriorityCode('')}
                  className="text-[11px] underline hover:text-white cursor-pointer"
                >
                  Effacer
                </button>
              </div>
            )}

            {priorityCode.trim().length < 4 && useLoyaltyPriority && loyalty?.unlocked && (
              <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-950/30 px-3.5 py-2 text-xs text-emerald-100">
                <span className="flex items-center gap-2">
                  <Award className="h-4 w-4 shrink-0 text-emerald-400" />
                  <span>
                    <strong className="text-white">Priorité Habitué</strong> activée gratuitement pour votre prochain choix
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setUseLoyaltyPriority(false)}
                  className="shrink-0 text-[11px] underline hover:text-white cursor-pointer"
                >
                  Désactiver
                </button>
              </div>
            )}

            {desktopRightTab !== 'queue' && nickname.trim() === '' && canSubmitNewRequest && (
              <button
                type="button"
                onClick={() => document.getElementById('client-nickname')?.focus()}
                className="mt-4 hidden w-full items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-950/20 px-4 py-3 text-left text-xs text-red-200 hover:bg-red-950/35 lg:flex cursor-pointer"
              >
                <span>
                  Entrez votre prénom à gauche pour activer le bouton{' '}
                  <strong className="text-white">Choisir</strong>.
                </span>
                <span className="shrink-0 font-semibold text-red-400">Renseigner →</span>
              </button>
            )}

            {desktopRightTab !== 'queue' && !canSubmitNewRequest && (
              <div className="mb-4 rounded-xl border border-white/10 bg-[#0A0A0C] px-4 py-3 text-xs text-zinc-300 lg:mt-4 lg:mb-0">
                {!user
                  ? 'Connexion invité requise pour envoyer une demande.'
                  : activeRequest
                  ? 'Vous avez déjà un titre en cours. Attendez son passage.'
                  : cooldownRemainingSec > 0
                  ? `Pause entre deux choix : encore ${formatDuration(cooldownRemainingSec)}.`
                  : !bar.configuration.queueOpen
                  ? 'Les demandes sont momentanément en pause.'
                  : `La file est pleine (${bar.configuration.maxQueueLength} titres).`}
              </div>
            )}

            {actionFeedback && (
              <div
                className={`mb-4 rounded-xl border px-4 py-3 text-xs font-medium lg:mt-4 lg:mb-0 ${
                  actionFeedback.type === 'ok'
                    ? 'border-emerald-500/30 bg-emerald-950/30 text-emerald-200'
                    : 'border-red-500/30 bg-red-950/30 text-red-200'
                }`}
              >
                {actionFeedback.text}
              </div>
            )}

            {desktopRightTab === 'local' && (
              <ClientLocalCatalogTab
                totalLocalCount={effectiveCatalog.length}
                filteredTracks={filteredLocalTracks}
                genres={genres}
                localFilter={localFilter}
                genreFilter={genreFilter}
                youtubeEnabled={bar.configuration.youtubeEnabled}
                canSubmitNewRequest={canSubmitNewRequest}
                submittingId={submittingId}
                getDuplicateStatus={getLocalDuplicateStatus}
                onLocalFilterChange={setLocalFilter}
                onGenreFilterChange={setGenreFilter}
                onSwitchToYouTube={() => {
                  setUserPickedTab(true);
                  setActiveTab('youtube');
                }}
                onRequestLocal={handleOpenConfirmLocal}
              />
            )}

            {desktopRightTab === 'youtube' && (
              <ClientYouTubeTab
                youtubeEnabled={bar.configuration.youtubeEnabled}
                ytQuery={ytQuery}
                ytResults={ytResults}
                ytLoading={ytLoading}
                ytError={ytError}
                ytCachedHint={ytCachedHint}
                canSubmitNewRequest={canSubmitNewRequest}
                submittingId={submittingId}
                getDuplicateStatus={getYouTubeDuplicateStatus}
                onYtQueryChange={setYtQuery}
                onSearch={handleYouTubeSearch}
                onRequestYouTube={handleOpenConfirmYouTube}
              />
            )}

            {desktopRightTab === 'queue' && (
              <ClientQueueTab
                queue={queue}
                myVotedQueueIds={myVotedQueueIds}
                recentHistory={recentHistory}
                leaderboard={eveningLeaderboard}
                votingId={votingId}
                onToggleVote={handleToggleVote}
              />
            )}
          </div>
        </div>
        <p className="mt-8 text-center text-[11px] text-zinc-600">
          RL-Miziki · Propulsé par RL-Services Inc
        </p>
      </main>

      {/* Mobile Bottom Thumb-Zone Navigation */}
      <nav
        aria-label="Navigation client"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-white/15 bg-[#0A0A0C]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid h-[60px] max-w-lg grid-cols-4 gap-1 px-2 py-1">
          <button
            type="button"
            aria-current={activeTab === 'local' ? 'page' : undefined}
            onClick={() => {
              setUserPickedTab(true);
              setActiveTab('local');
            }}
            className={`relative flex h-full w-full flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold tracking-tight transition-all active:scale-[0.96] cursor-pointer ${
              activeTab === 'local'
                ? 'bg-red-600/12 text-red-400'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {activeTab === 'local' && (
              <span
                className="absolute top-0 h-0.5 w-8 rounded-full bg-red-500"
                aria-hidden="true"
              />
            )}
            <Music2 className="h-5 w-5" />
            <span>Musiques</span>
          </button>

          <button
            type="button"
            aria-current={activeTab === 'youtube' ? 'page' : undefined}
            onClick={() => {
              setUserPickedTab(true);
              setActiveTab('youtube');
            }}
            className={`relative flex h-full w-full flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold tracking-tight transition-all active:scale-[0.96] cursor-pointer ${
              activeTab === 'youtube'
                ? 'bg-red-600/12 text-red-400'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {activeTab === 'youtube' && (
              <span
                className="absolute top-0 h-0.5 w-8 rounded-full bg-red-500"
                aria-hidden="true"
              />
            )}
            <Youtube className="h-5 w-5" />
            <span>YouTube</span>
          </button>

          <button
            type="button"
            aria-current={activeTab === 'queue' ? 'page' : undefined}
            onClick={() => {
              setUserPickedTab(true);
              setActiveTab('queue');
            }}
            className={`relative flex h-full w-full flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold tracking-tight transition-all active:scale-[0.96] cursor-pointer ${
              activeTab === 'queue'
                ? 'bg-red-600/12 text-red-400'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {activeTab === 'queue' && (
              <span
                className="absolute top-0 h-0.5 w-8 rounded-full bg-red-500"
                aria-hidden="true"
              />
            )}
            <ListMusic className="h-5 w-5" />
            <span>
              File <span className="font-mono tabular-nums">({queue.length})</span>
            </span>
          </button>

          <button
            type="button"
            aria-current={activeTab === 'status' ? 'page' : undefined}
            onClick={() => {
              setUserPickedTab(true);
              setActiveTab('status');
            }}
            className={`relative flex h-full w-full flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold tracking-tight transition-all active:scale-[0.96] cursor-pointer ${
              activeTab === 'status'
                ? 'bg-red-600/12 text-red-400'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {activeTab === 'status' && (
              <span
                className="absolute top-0 h-0.5 w-8 rounded-full bg-red-500"
                aria-hidden="true"
              />
            )}
            <span className="relative inline-flex">
              <UserCheck className="h-5 w-5" />
              {activeRequest && (
                <span
                  className="absolute -right-1.5 -top-0.5 h-2 w-2 rounded-full bg-emerald-400"
                  aria-hidden="true"
                />
              )}
            </span>
            <span>Mon tour</span>
          </button>
        </div>
      </nav>

      {pendingSelection && (
        <ClientRequestConfirmModal
          track={pendingSelection.preview}
          nickname={nickname}
          tableLabel={tableLabel}
          dedication={dedication}
          priorityCode={priorityCode}
          submitting={Boolean(submittingId)}
          loyalty={loyalty || undefined}
          useLoyaltyPriority={useLoyaltyPriority}
          onNicknameChange={handleNicknameChange}
          onTableLabelChange={setTableLabel}
          onDedicationChange={setDedication}
          onPriorityCodeChange={setPriorityCode}
          onToggleUseLoyaltyPriority={setUseLoyaltyPriority}
          onOpenLoyaltyModal={() => setShowLoyaltyModal(true)}
          onConfirm={handleConfirmPendingSelection}
          onClose={() => setPendingSelection(null)}
        />
      )}

      {showBarMenu && menu && (
        <ClientBarMenuModal
          barName={bar.name}
          menu={menu}
          nickname={nickname}
          tableLabel={tableLabel}
          whatsappPhoneRaw={bar.configuration.whatsappOrderPhone}
          onTableLabelChange={handleUpdateTableLabel}
          onClose={() => setShowBarMenu(false)}
        />
      )}

      {showLoyaltyModal && loyalty && loyalty.enabled && (
        <LoyaltyVipModal
          barName={bar.name}
          loyalty={loyalty}
          social={social}
          useLoyaltyPriority={useLoyaltyPriority}
          isGoogleLinked={isGoogleLinked}
          linkedEmail={linkedEmail}
          googleBusy={authBusy}
          onLinkGoogle={handleLinkGoogleLoyalty}
          onToggleUseLoyaltyPriority={setUseLoyaltyPriority}
          onClose={() => setShowLoyaltyModal(false)}
        />
      )}

      {showShareModal && (
        <ShareAppModal
          url={getPublicClientUrl(bar.slug, includeTableInInvite ? tableLabel : '')}
          title={`Inviter un voisin · ${bar.name}`}
          description="Montrez ce QR Code à votre voisin ou envoyez-lui le lien direct."
          shareText={`Rejoignez ${bar.name} sur RL-Miziki pour choisir vos morceaux en direct depuis votre téléphone !`}
          qrVenueName={bar.name}
          tableOption={{
            label: tableLabel,
            enabled: includeTableInInvite,
            onToggle: setIncludeTableInInvite,
          }}
          onClose={() => setShowShareModal(false)}
        />
      )}
    </div>
  );
};
