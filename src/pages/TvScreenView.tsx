import {
  ArrowLeft,
  Disc3,
  Flame,
  Heart,
  Link2,
  Maximize2,
  Megaphone,
  MessageSquareQuote,
  Minimize2,
  Monitor,
  Music2,
  RefreshCw,
  ShieldAlert,
  SkipForward,
  Tag,
  Ticket,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {QRCodeSVG} from 'qrcode.react';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import loungeBackdrop from '../assets/images/lounge_backdrop_1796374919440.jpg';
import {BrandMark} from '../components/BrandMark';
import {LiveBarBadge} from '../components/LiveBarBadge';
import {LiveVisualizer} from '../components/LiveVisualizer';
import {TrackArtwork} from '../components/TrackArtwork';
import {TvDedicationTranscript} from '../components/tv/TvDedicationTranscript';
import {TvQuizOverlay} from '../components/tv/TvQuizOverlay';
import {TvSpotlightOverlay} from '../components/tv/TvSpotlightOverlay';
import {UnexpectedStateScreen} from '../components/UnexpectedStateScreen';
import {VenueLoadingScreen} from '../components/VenueLoadingScreen';
import {YouTubePlayer} from '../components/YouTubePlayer';
import {useAuthSession} from '../hooks/useAuthSession';
import {useBarPublicSync} from '../hooks/useBarSync';
import {useOnlineStatus} from '../hooks/useOnlineStatus';
import {useWakeLock} from '../hooks/useWakeLock';
import {
  ensureAudioNormalizerActive,
  playSpotlightChime,
  tryAttachAudioNormalizer,
} from '../services/audioNormalizer';
import {getDemoAudioObjectUrl} from '../services/demoAudioSynth';
import {getLocalAudioRecord} from '../services/localAudioStore';
import {
  clearPairedTvBarSlug,
  computeElapsedSec,
  createTvPairingSession,
  deleteTvPairingSession,
  fetchBarBySlug,
  formatDuration,
  getPublicClientUrl,
  listOwnerBars,
  sanitizeBarSlug,
  setPairedTvBarSlug,
  subscribeTvPairing,
} from '../services/mizikiEngine';
import {checkIsSuperAdmin, fetchStaffAccount} from '../services/superAdminService';
import {getTvTheme} from '../services/tvThemes';
import {
  computeEveningLeaderboard,
  getTvShowDedications,
  REACTION_META,
  setTvShowDedications,
} from '../services/venueExtensionsService';
import {BarDocument} from '../types/miziki';

type TvReturnMode = 'regie' | 'workspace' | 'superadmin';

interface TvScreenViewProps {
  barId: string;
  returnMode?: TvReturnMode | null;
  initialPairMode?: boolean;
  onSwitchBar?: (nextBarId: string) => void;
  onResetPairing?: () => void;
  onExit: (targetMode?: TvReturnMode | 'hub') => void;
}

function getCreatedAtMs(ts: unknown): number {
  if (
    ts &&
    typeof ts === 'object' &&
    'toMillis' in ts &&
    typeof (ts as {toMillis: () => number}).toMillis === 'function'
  ) {
    return (ts as {toMillis: () => number}).toMillis();
  }
  return 0;
}

function isSmartTvBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /web0s|webos|tizen|smart-?tv|hbbtv|bravia|aft[a-z0-9]+|android tv|viera|netcast|philipstv|hisense/i.test(
    navigator.userAgent
  );
}

function extractBarSlugInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.includes('://') || trimmed.startsWith('/')) {
      const url = new URL(
        trimmed.startsWith('/') ? `https://local.invalid${trimmed}` : trimmed
      );
      const qBar = url.searchParams.get('bar');
      if (qBar) return sanitizeBarSlug(qBar);
      const segments = url.pathname.split('/').filter(Boolean);
      if (segments[0]?.toLowerCase() === 'tv' && segments[1] && segments[1].toLowerCase() !== 'pair') {
        return sanitizeBarSlug(decodeURIComponent(segments[1]));
      }
      if (segments.length > 0) {
        return sanitizeBarSlug(decodeURIComponent(segments[segments.length - 1]));
      }
    }
  } catch {
    // Fall back to direct slug sanitization
  }
  return sanitizeBarSlug(trimmed);
}

const MemoQrCard = React.memo<{value: string; size: number}>(({value, size}) => (
  <QRCodeSVG
    value={value}
    size={size}
    className="h-full w-full"
    bgColor="#FFFFFF"
    fgColor="#000000"
    level="M"
  />
));

export const TvScreenView: React.FC<TvScreenViewProps> = ({
  barId,
  returnMode = null,
  initialPairMode = false,
  onSwitchBar,
  onResetPairing,
  onExit,
}) => {
  const isOnline = useOnlineStatus();
  const {user, authReady, anonymousBlocked, signInGoogle} = useAuthSession(true);
  const [pairingMode, setPairingMode] = useState(Boolean(initialPairMode));
  const [pairingCode, setPairingCode] = useState<string>('');
  const [pairingBusy, setPairingBusy] = useState(false);
  const [pairingError, setPairingError] = useState<string | null>(null);
  const [pairingNonce, setPairingNonce] = useState(0);
  const [directBarInput, setDirectBarInput] = useState('');
  const [directBarBusy, setDirectBarBusy] = useState(false);
  const [directBarError, setDirectBarError] = useState<string | null>(null);
  const [ownerBars, setOwnerBars] = useState<BarDocument[]>([]);
  const previousBarIdRef = useRef<string | null>(initialPairMode ? null : barId || null);

  useEffect(() => {
    setPairingMode(Boolean(initialPairMode));
    if (initialPairMode) {
      clearPairedTvBarSlug();
    }
  }, [initialPairMode, barId]);

  const isOperator = Boolean(user && !user.isAnonymous);
  const resolvedExitMode: TvReturnMode | 'hub' =
    returnMode || (isOperator ? 'regie' : 'hub');

  const exitButtonLabel =
    resolvedExitMode === 'regie'
      ? 'Retour Régie'
      : resolvedExitMode === 'workspace'
      ? 'Retour Espace'
      : resolvedExitMode === 'superadmin'
      ? 'Retour SuperAdmin'
      : 'Quitter TV';

  const unexpectedExitLabel =
    resolvedExitMode === 'regie'
      ? 'Retour à la Régie'
      : resolvedExitMode === 'workspace'
      ? 'Retour à l’Espace Gérant'
      : resolvedExitMode === 'superadmin'
      ? 'Retour SuperAdmin'
      : 'Retour à l’accueil';

  const handleExit = () => onExit(resolvedExitMode);
  const {
    bar,
    barLoading,
    barNotFound,
    queue,
    recentHistory,
    promos,
    duel,
    quiz,
    tvBackup,
    djHeartbeatMs,
    reactions,
    tvTheme,
    barLogoUrl,
    spotlight,
    syncConnected,
  } = useBarPublicSync(pairingMode ? '' : barId, user?.uid || null, authReady, {
    mode: 'tv',
    loadHistory: true,
  });
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [tvMuted, setTvMuted] = useState(false);
  const [duckVolumeFactor, setDuckVolumeFactor] = useState(1);
  const [sameBrowserRegieActive, setSameBrowserRegieActive] = useState(false);
  const [logoImgFailed, setLogoImgFailed] = useState(false);
  const [manualBackupMode, setManualBackupMode] = useState(false);
  const [autoBackupMode, setAutoBackupMode] = useState(false);
  const [backupClipIdx, setBackupClipIdx] = useState(0);
  const tvMountAtRef = useRef(Date.now());
  const lastDjSignalAtRef = useRef(Date.now());
  const lastTrackSnapshotRef = useRef('');
  const userTouchedMuteRef = useRef(false);
  const tvAudioRef = useRef<HTMLAudioElement | null>(null);
  const lastSpotlightIdRef = useRef<string | null>(null);
  const tvLoadedTrackKeyRef = useRef<string | null>(null);
  const tvObjectUrlRef = useRef<string | null>(null);
  const tvRetryTimerRef = useRef<number | null>(null);
  const tvRetryAttemptRef = useRef(0);
  const safeStartAtSecRef = useRef(0);
  const [audioRetryNonce, setAudioRetryNonce] = useState(0);
  const [needsLocalAudioUnlock, setNeedsLocalAudioUnlock] = useState(false);
  const [localAudioSourceStatus, setLocalAudioSourceStatus] = useState<
    'none' | 'loading' | 'ready' | 'unavailable'
  >('none');
  const [showDedications, setShowDedications] = useState(() => getTvShowDedications(barId));
  const [cinemaMode, setCinemaMode] = useState(() => {
    try {
      return window.localStorage.getItem('rl_miziki_tv_cinema') === '1';
    } catch {
      return false;
    }
  });
  const [tvEcoMode, setTvEcoMode] = useState(() => {
    try {
      const saved = window.localStorage.getItem('rl_miziki_tv_eco');
      if (saved === '1') return true;
      if (saved === '0') return false;
    } catch {
      // Ignore storage restrictions
    }
    return isSmartTvBrowser();
  });
  const [isFullscreen, setIsFullscreen] = useState(() => {
    const doc = document as Document & {webkitFullscreenElement?: Element | null};
    return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
  });
  const [showControls, setShowControls] = useState(true);
  const hideTimerRef = useRef<number | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const liteVisualMode = Boolean(tvEcoMode || prefersReducedMotion);

  const onSwitchBarRef = useRef(onSwitchBar);
  useEffect(() => {
    onSwitchBarRef.current = onSwitchBar;
  }, [onSwitchBar]);

  useEffect(() => {
    setLogoImgFailed(false);
  }, [barLogoUrl, barId]);

  // Persist current valid bar so reloading /tv stays on this bar and clean up per-bar refs when switching
  useEffect(() => {
    if (!pairingMode && bar?.slug) {
      previousBarIdRef.current = bar.slug;
      setPairedTvBarSlug(bar.slug);
    }
  }, [pairingMode, bar?.slug]);

  useEffect(() => {
    lastSpotlightIdRef.current = null;
    tvLoadedTrackKeyRef.current = null;
    tvRetryAttemptRef.current = 0;
    tvMountAtRef.current = Date.now();
    lastDjSignalAtRef.current = Date.now();
    lastTrackSnapshotRef.current = '';
    setManualBackupMode(false);
    setAutoBackupMode(false);
    setBackupClipIdx(0);
    setAudioRetryNonce(0);
    setNeedsLocalAudioUnlock(false);
    setShowDedications(getTvShowDedications(barId));
    setDirectBarError(null);
  }, [barId]);

  const toggleTvEcoMode = useCallback(() => {
    setTvEcoMode((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('rl_miziki_tv_eco', next ? '1' : '0');
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  }, []);

  const switchToBarSlug = useCallback((nextSlug: string) => {
    const clean = sanitizeBarSlug(nextSlug);
    if (!clean) return;
    previousBarIdRef.current = clean;
    setPairedTvBarSlug(clean);
    setPairingMode(false);
    setDirectBarInput('');
    setDirectBarError(null);
    onSwitchBarRef.current?.(clean);
  }, []);

  const handleDirectBarSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const slug = extractBarSlugInput(directBarInput);
    if (!slug) {
      setDirectBarError('Saisissez le nom/identifiant de la salle ou collez son lien TV.');
      return;
    }
    setDirectBarBusy(true);
    setDirectBarError(null);
    try {
      const found = await fetchBarBySlug(slug);
      if (!found) {
        setDirectBarError(`Aucune salle trouvée pour « ${slug} ». Vérifiez l’identifiant ou utilisez le code à 6 chiffres.`);
        return;
      }
      if (found.suspended) {
        setDirectBarError(`La salle « ${found.name} » est actuellement suspendue.`);
        return;
      }
      switchToBarSlug(found.slug);
    } catch {
      setDirectBarError('Impossible de vérifier cette salle pour le moment.');
    } finally {
      setDirectBarBusy(false);
    }
  };

  useEffect(() => {
    if (!pairingMode || !isOperator || !user?.uid) {
      setOwnerBars([]);
      return;
    }
    let active = true;
    void (async () => {
      const [account, superAdminOk] = await Promise.all([
        fetchStaffAccount(user.uid),
        checkIsSuperAdmin(user),
      ]);
      if (!active) return;
      if (!superAdminOk && !account?.active && !user.emailVerified) {
        setOwnerBars([]);
        return;
      }
      const list: BarDocument[] = [];
      if (account?.active && account.assignedBarSlug) {
        const assigned = await fetchBarBySlug(account.assignedBarSlug);
        if (assigned && !assigned.suspended) list.push(assigned);
      }
      const owned = await listOwnerBars(user.uid);
      owned.forEach((b) => {
        if (!b.suspended && !list.some((x) => x.slug === b.slug)) {
          list.push(b);
        }
      });
      if (active) {
        setOwnerBars(list);
      }
    })().catch(() => {
      if (active) setOwnerBars([]);
    });
    return () => {
      active = false;
    };
  }, [pairingMode, isOperator, user]);

  const handleResetTv = useCallback(() => {
    if (bar?.slug) {
      previousBarIdRef.current = bar.slug;
    } else if (barId) {
      previousBarIdRef.current = barId;
    }
    clearPairedTvBarSlug();
    try {
      window.localStorage.removeItem('rl_miziki_tv_cinema');
    } catch {
      // Ignore storage restrictions
    }
    userTouchedMuteRef.current = false;
    setTvMuted(false);
    setCinemaMode(false);
    setNeedsLocalAudioUnlock(false);
    setDirectBarError(null);
    setPairingMode(true);
    setPairingNonce((n) => n + 1);
    onResetPairing?.();
  }, [bar?.slug, barId, onResetPairing]);

  useWakeLock(Boolean((bar && !bar.suspended) || pairingMode));

  useEffect(() => {
    if (!pairingMode || !authReady) return;
    let active = true;
    let createdCode = '';
    let unsub: (() => void) | null = null;
    setPairingBusy(true);
    setPairingError(null);

    void createTvPairingSession(user?.uid || null)
      .then((session) => {
        if (!active) {
          void deleteTvPairingSession(session.code);
          return;
        }
        createdCode = session.code;
        setPairingCode(session.code);
        setPairingBusy(false);
        unsub = subscribeTvPairing(
          session.code,
          (paired) => {
            if (!active || !paired.barId) return;
            setPairedTvBarSlug(paired.barId);
            previousBarIdRef.current = paired.barId;
            if (onSwitchBarRef.current) {
              onSwitchBarRef.current(paired.barId);
            } else {
              setPairingMode(false);
            }
          },
          () => {
            if (active) {
              setPairingError('Connexion perdue. Cliquez sur « Nouveau code ».');
            }
          }
        );
      })
      .catch((err) => {
        if (!active) return;
        setPairingBusy(false);
        setPairingError(
          err instanceof Error ? err.message : 'Impossible de créer le code TV.'
        );
      });

    return () => {
      active = false;
      unsub?.();
      if (createdCode) {
        void deleteTvPairingSession(createdCode);
      }
    };
  }, [pairingMode, authReady, user?.uid, pairingNonce]);

  useEffect(() => {
    const id = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // Measure clock skew vs backend server so Smart TVs with drifted clocks never instant-cutoff tracks
  useEffect(() => {
    let active = true;
    const reqStart = Date.now();
    void fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: {serverTimeMs?: number} | null) => {
        if (!active || typeof data?.serverTimeMs !== 'number') return;
        const rtt = Date.now() - reqStart;
        const serverNow = data.serverTimeMs + Math.round(rtt / 2);
        const offset = serverNow - Date.now();
        if (Math.abs(offset) > 8000) {
          setClockOffsetMs(offset);
        }
      })
      .catch(() => {
        // Offline or unreachable health endpoint ignored
      });
    return () => {
      active = false;
    };
  }, []);

  // Detect if Régie DJ is open in another tab of the same browser to avoid speaker echo
  useEffect(() => {
    if (!barId || pairingMode || typeof BroadcastChannel === 'undefined') {
      setSameBrowserRegieActive(false);
      return;
    }
    const channel = new BroadcastChannel(`rl_miziki_regie_presence_${barId}`);
    const onMessage = (event: MessageEvent<{type?: string}>) => {
      if (event.data?.type === 'PONG' || event.data?.type === 'ACTIVE') {
        setSameBrowserRegieActive(true);
        if (!userTouchedMuteRef.current) {
          setTvMuted(true);
        }
      } else if (event.data?.type === 'INACTIVE') {
        setSameBrowserRegieActive(false);
        if (!userTouchedMuteRef.current) {
          setTvMuted(false);
        }
      }
    };
    channel.addEventListener('message', onMessage);
    channel.postMessage({type: 'PING', barId});
    return () => {
      channel.removeEventListener('message', onMessage);
      channel.close();
    };
  }, [barId, pairingMode]);

  useEffect(() => {
    if (typeof bar?.configuration.tvShowDedications === 'boolean') {
      setShowDedications(bar.configuration.tvShowDedications);
      setTvShowDedications(barId, bar.configuration.tvShowDedications);
    }
  }, [bar?.configuration.tvShowDedications, barId]);

  useEffect(() => {
    const syncStorage = () => setShowDedications(getTvShowDedications(barId));
    window.addEventListener('storage', syncStorage);
    return () => window.removeEventListener('storage', syncStorage);
  }, [barId]);

  useEffect(() => {
    const onFsChange = () => {
      const doc = document as Document & {webkitFullscreenElement?: Element | null};
      setIsFullscreen(Boolean(doc.fullscreenElement || doc.webkitFullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, []);

  const bumpControls = useCallback(() => {
    setShowControls(true);
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = window.setTimeout(() => {
      setShowControls(false);
    }, 4500);
  }, []);

  useEffect(() => {
    bumpControls();
    return () => {
      if (hideTimerRef.current) {
        window.clearTimeout(hideTimerRef.current);
      }
    };
  }, [bumpControls]);

  const toggleFullscreen = useCallback(async () => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const rootEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    try {
      const active = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
      if (!active) {
        if (rootEl.requestFullscreen) {
          await rootEl.requestFullscreen();
        } else if (rootEl.webkitRequestFullscreen) {
          await rootEl.webkitRequestFullscreen();
        }
      } else {
        if (doc.exitFullscreen) {
          await doc.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
      }
    } catch {
      // Fullscreen may be restricted by embed sandbox or browser policy
    }
  }, []);

  const toggleCinemaMode = useCallback(() => {
    setCinemaMode((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('rl_miziki_tv_cinema', next ? '1' : '0');
      } catch {
        // Storage unavailable
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'f' || e.key === 'F') {
        bumpControls();
        void toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bumpControls, toggleFullscreen]);

  const liveReactions = useMemo(() => {
    return reactions
      .filter((r) => {
        const ms = getCreatedAtMs(r.createdAt);
        return ms === 0 || nowMs - ms <= 12_000;
      })
      .slice(0, 8);
  }, [reactions, nowMs]);

  const recentHypeCount = useMemo(() => {
    return reactions.filter((r) => {
      const ms = getCreatedAtMs(r.createdAt);
      return ms === 0 || nowMs - ms <= 20_000;
    }).length;
  }, [reactions, nowMs]);
  const isRoomOnFire = recentHypeCount >= 4;

  const currentTrack = bar?.currentTrack || null;
  const adjustedNowMs = nowMs + clockOffsetMs;
  const maxDurationSec = currentTrack?.maxDurationSec || bar?.configuration.maxTrackDurationSec || 180;
  const rawElapsedSec = computeElapsedSec(currentTrack, adjustedNowMs);
  const elapsedSec = Math.min(maxDurationSec, Math.max(0, rawElapsedSec));
  const remainingSec = Math.max(0, maxDurationSec - elapsedSec);
  const progressPct = maxDurationSec > 0 ? Math.min(100, (elapsedSec / maxDurationSec) * 100) : 0;
  const safeStartAtSec = elapsedSec >= Math.max(0, maxDurationSec - 6) ? 0 : Math.floor(elapsedSec);
  safeStartAtSecRef.current = safeStartAtSec;

  const clientUrl = getPublicClientUrl(barId);
  const nextThree = queue.slice(0, 3);

  const totalDuelVotes = (duel?.votesA || 0) + (duel?.votesB || 0);
  const pctA =
    totalDuelVotes > 0 ? Math.round(((duel?.votesA || 0) / totalDuelVotes) * 100) : 50;
  const pctB = totalDuelVotes > 0 ? 100 - pctA : 50;

  const theme = useMemo(() => getTvTheme(tvTheme), [tvTheme]);
  const leaderboard = useMemo(
    () =>
      computeEveningLeaderboard({
        queue,
        history: recentHistory,
        currentTrack,
      }),
    [queue, recentHistory, currentTrack]
  );

  const activeSpotlight = useMemo(() => {
    if (!spotlight || !spotlight.active || spotlight.endsAtMs <= nowMs) return null;
    return spotlight;
  }, [spotlight, nowMs]);

  const spotlightRemainingSec = activeSpotlight
    ? Math.max(0, Math.ceil((activeSpotlight.endsAtMs - nowMs) / 1000))
    : 0;

  useEffect(() => {
    if (!activeSpotlight) {
      setDuckVolumeFactor(1);
      return;
    }
    if (lastSpotlightIdRef.current === activeSpotlight.spotlightId) return;
    lastSpotlightIdRef.current = activeSpotlight.spotlightId;

    if (!tvMuted) {
      playSpotlightChime(activeSpotlight.kind);
    }
    setDuckVolumeFactor(0.32);
    const restoreTimer = window.setTimeout(() => {
      setDuckVolumeFactor(1);
    }, 3800);
    return () => window.clearTimeout(restoreTimer);
  }, [activeSpotlight, tvMuted]);

  const announcement = bar?.configuration.tvAnnouncement?.trim() || '';
  const hasYouTubeVideo = Boolean(currentTrack?.source === 'youtube' && currentTrack?.youtubeVideoId);
  const isLocalAudioStage = Boolean(currentTrack && !hasYouTubeVideo);
  const isTvPlaying = Boolean(
    currentTrack && currentTrack.status === 'playing' && !bar?.configuration.globalPaused
  );
  const backupModeActive = Boolean(
    !pairingMode && bar && !bar.suspended && (manualBackupMode || autoBackupMode)
  );
  const backupPlaylist = tvBackup?.playlist || [];
  const activeBackupClip =
    backupPlaylist.length > 0 ? backupPlaylist[backupClipIdx % backupPlaylist.length] : null;
  const visibleQuiz =
    quiz && (quiz.active || quiz.revealed || quiz.endsAtMs + 45_000 > nowMs)
      ? quiz
      : null;
  const hasVisiblePromos = Boolean(promos?.enabled && promos.items.length > 0);
  const hasActiveDedication = Boolean(showDedications && currentTrack?.dedication);
  const hasLeaderboardSlide = leaderboard.length >= 2;

  const localStageSlides = useMemo(() => {
    if (!isLocalAudioStage) return [] as Array<'artwork' | 'promos' | 'message' | 'leaderboard'>;
    const slides: Array<'artwork' | 'promos' | 'message' | 'leaderboard'> = ['artwork'];
    if (hasVisiblePromos) slides.push('promos');
    if (announcement) slides.push('message');
    if (hasLeaderboardSlide) slides.push('leaderboard');
    return slides;
  }, [isLocalAudioStage, hasVisiblePromos, announcement, hasLeaderboardSlide]);

  const [localSlideIdx, setLocalSlideIdx] = useState(0);

  useEffect(() => {
    setLocalSlideIdx(0);
  }, [currentTrack?.id, localStageSlides.length]);

  const activeLocalSlide =
    localStageSlides[localSlideIdx % Math.max(1, localStageSlides.length)] || 'artwork';

  useEffect(() => {
    if (!isLocalAudioStage || localStageSlides.length <= 1) return;
    const dwellMs = activeLocalSlide === 'artwork' ? 12_000 : 6_500;
    const timer = window.setTimeout(() => {
      setLocalSlideIdx((prev) => (prev + 1) % localStageSlides.length);
    }, dwellMs);
    return () => window.clearTimeout(timer);
  }, [isLocalAudioStage, localStageSlides.length, activeLocalSlide]);

  // Reset local slide index cleanly when barId changes
  useEffect(() => {
    setLocalSlideIdx(0);
  }, [barId]);

  // Track DJ activity signals and auto-engage/exit Mode « Secours TV »
  const trackActivitySnapshot = `${currentTrack?.id || ''}|${currentTrack?.startedAtMs || 0}|${currentTrack?.status || ''}|${currentTrack?.elapsedBeforePauseMs || 0}|${bar?.configuration.globalPaused ? '1' : '0'}`;

  useEffect(() => {
    if (!trackActivitySnapshot) return;
    if (lastTrackSnapshotRef.current !== trackActivitySnapshot) {
      lastTrackSnapshotRef.current = trackActivitySnapshot;
      lastDjSignalAtRef.current = Date.now();
      if (autoBackupMode && currentTrack) {
        setAutoBackupMode(false);
      }
    }
  }, [trackActivitySnapshot, autoBackupMode, currentTrack]);

  useEffect(() => {
    if (djHeartbeatMs <= 0) return;
    lastDjSignalAtRef.current = Math.max(lastDjSignalAtRef.current, djHeartbeatMs);
    if (
      autoBackupMode &&
      Date.now() - djHeartbeatMs < 25_000 &&
      (!currentTrack || rawElapsedSec <= maxDurationSec + 10)
    ) {
      setAutoBackupMode(false);
    }
  }, [djHeartbeatMs, autoBackupMode, currentTrack, rawElapsedSec, maxDurationSec]);

  useEffect(() => {
    const backupEnabled = Boolean(tvBackup?.enabled);
    if (
      !backupEnabled ||
      pairingMode ||
      !bar ||
      bar.suspended ||
      bar.configuration.globalPaused ||
      sameBrowserRegieActive
    ) {
      if (autoBackupMode) setAutoBackupMode(false);
      return;
    }

    const delayMs = Math.max(20, Math.min(300, tvBackup?.inactivitySec || 45)) * 1000;
    const sinceMountMs = nowMs - tvMountAtRef.current;
    if (sinceMountMs < delayMs) return;

    const lastBeatMs =
      djHeartbeatMs > 0
        ? Math.max(djHeartbeatMs, lastDjSignalAtRef.current)
        : lastDjSignalAtRef.current;
    const sinceSignalMs = nowMs - lastBeatMs;

    const trackEndedUnattended =
      Boolean(
        currentTrack &&
          currentTrack.status === 'playing' &&
          rawElapsedSec > maxDurationSec + Math.max(20, tvBackup?.inactivitySec || 45)
      ) && sinceSignalMs >= delayMs;

    const idleWithoutDj =
      Boolean(!currentTrack && djHeartbeatMs > 0 && nowMs - djHeartbeatMs >= delayMs);

    if (!autoBackupMode && (trackEndedUnattended || idleWithoutDj)) {
      setBackupClipIdx(0);
      setAutoBackupMode(true);
    }
  }, [
    tvBackup?.enabled,
    tvBackup?.inactivitySec,
    pairingMode,
    bar,
    sameBrowserRegieActive,
    nowMs,
    djHeartbeatMs,
    currentTrack,
    rawElapsedSec,
    maxDurationSec,
    autoBackupMode,
  ]);

  // Reset retry state when active track changes
  useEffect(() => {
    tvRetryAttemptRef.current = 0;
    tvLoadedTrackKeyRef.current = null;
    if (tvRetryTimerRef.current) {
      window.clearTimeout(tvRetryTimerRef.current);
      tvRetryTimerRef.current = null;
    }
  }, [barId, currentTrack?.id, currentTrack?.localTrackId]);

  // Local / Ambient audio loading & resilient relay playback on TV
  useEffect(() => {
    const audio = tvAudioRef.current;
    const clearAudio = () => {
      if (tvRetryTimerRef.current) {
        window.clearTimeout(tvRetryTimerRef.current);
        tvRetryTimerRef.current = null;
      }
      if (audio) {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
      }
      if (tvObjectUrlRef.current) {
        URL.revokeObjectURL(tvObjectUrlRef.current);
        tvObjectUrlRef.current = null;
      }
      tvLoadedTrackKeyRef.current = null;
    };

    if (
      backupModeActive ||
      !currentTrack ||
      !isLocalAudioStage ||
      !currentTrack.localTrackId ||
      pairingMode
    ) {
      clearAudio();
      setLocalAudioSourceStatus('none');
      setNeedsLocalAudioUnlock(false);
      return;
    }

    const trackKey = `${barId}:${currentTrack.id}:${currentTrack.localTrackId}`;
    if (tvLoadedTrackKeyRef.current === trackKey && audioRetryNonce === 0) return;

    tvLoadedTrackKeyRef.current = trackKey;
    setLocalAudioSourceStatus('loading');
    setNeedsLocalAudioUnlock(false);

    let cancelled = false;
    const scheduleRelayRetry = () => {
      if (cancelled || tvLoadedTrackKeyRef.current !== trackKey) return;
      if (tvRetryAttemptRef.current >= 12) {
        setLocalAudioSourceStatus('unavailable');
        return;
      }
      const delays = [800, 1500, 2500, 4000, 6000];
      const delay = delays[Math.min(tvRetryAttemptRef.current, delays.length - 1)];
      tvRetryAttemptRef.current += 1;
      setLocalAudioSourceStatus('unavailable');
      if (tvRetryTimerRef.current) window.clearTimeout(tvRetryTimerRef.current);
      tvRetryTimerRef.current = window.setTimeout(() => {
        if (!cancelled && tvLoadedTrackKeyRef.current === trackKey) {
          setAudioRetryNonce((n) => n + 1);
        }
      }, delay);
    };

    void (async () => {
      const localId = currentTrack.localTrackId!;
      const rec = await getLocalAudioRecord(localId);
      if (cancelled || tvLoadedTrackKeyRef.current !== trackKey || !audio) return;

      if (tvObjectUrlRef.current) {
        URL.revokeObjectURL(tvObjectUrlRef.current);
        tvObjectUrlRef.current = null;
      }

      if (rec) {
        const objUrl = URL.createObjectURL(rec.blob);
        tvObjectUrlRef.current = objUrl;
        audio.loop = false;
        audio.src = objUrl;
        audio.load();
        return;
      }

      const demoUrl = getDemoAudioObjectUrl(localId);
      if (demoUrl) {
        audio.loop = true;
        audio.src = demoUrl;
        audio.load();
        return;
      }

      const relayUrl = `/api/local-audio/${encodeURIComponent(barId)}/${encodeURIComponent(localId)}`;
      try {
        const headResp = await fetch(relayUrl, {method: 'HEAD'});
        if (cancelled || tvLoadedTrackKeyRef.current !== trackKey || !audio) return;
        if (!headResp.ok) {
          scheduleRelayRetry();
          return;
        }
        audio.loop = false;
        audio.src = relayUrl;
        audio.load();
      } catch {
        scheduleRelayRetry();
      }
    })();

    return () => {
      cancelled = true;
      if (tvRetryTimerRef.current) {
        window.clearTimeout(tvRetryTimerRef.current);
        tvRetryTimerRef.current = null;
      }
    };
  }, [barId, currentTrack, isLocalAudioStage, pairingMode, audioRetryNonce, backupModeActive]);

  useEffect(() => {
    const audio = tvAudioRef.current;
    if (!audio || backupModeActive || !isLocalAudioStage || localAudioSourceStatus !== 'ready') return;

    const baseVol = Math.max(0, Math.min(1, (bar?.configuration.volume ?? 80) / 100));
    audio.volume = Math.max(0, Math.min(1, baseVol * duckVolumeFactor));
    audio.muted = tvMuted;

    if (isTvPlaying && !tvMuted) {
      if (
        !audio.loop &&
        Number.isFinite(audio.duration) &&
        safeStartAtSecRef.current < audio.duration - 2 &&
        Math.abs(audio.currentTime - safeStartAtSecRef.current) > 4
      ) {
        audio.currentTime = safeStartAtSecRef.current;
      }
      if (audio.paused) {
        void (async () => {
          await tryAttachAudioNormalizer([audio]);
          await ensureAudioNormalizerActive();
          audio.play().then(
            () => setNeedsLocalAudioUnlock(false),
            () => setNeedsLocalAudioUnlock(true)
          );
        })();
      }
    } else if (!audio.paused) {
      audio.pause();
      if (tvMuted) setNeedsLocalAudioUnlock(false);
    }
  }, [
    backupModeActive,
    isLocalAudioStage,
    localAudioSourceStatus,
    isTvPlaying,
    tvMuted,
    bar?.configuration.volume,
    duckVolumeFactor,
  ]);

  // Built-in lounge audio fallback when Mode « Secours TV » has no custom YouTube playlist
  useEffect(() => {
    const audio = tvAudioRef.current;
    const useSynthBackupAudio = Boolean(backupModeActive && !activeBackupClip);
    if (!audio || !useSynthBackupAudio) return;

    const demoUrl = getDemoAudioObjectUrl('demo-lounge-acoustic');
    if (!demoUrl) return;

    if (audio.getAttribute('src') !== demoUrl) {
      audio.loop = true;
      audio.src = demoUrl;
      audio.load();
    }

    const baseVol = Math.max(0, Math.min(1, (bar?.configuration.volume ?? 80) / 100));
    audio.volume = Math.max(0, Math.min(1, baseVol * duckVolumeFactor * 0.85));
    audio.muted = tvMuted;

    if (!bar?.configuration.globalPaused && !tvMuted) {
      if (audio.paused) {
        audio.play().then(
          () => setNeedsLocalAudioUnlock(false),
          () => setNeedsLocalAudioUnlock(true)
        );
      }
    } else if (!audio.paused) {
      audio.pause();
      if (tvMuted) setNeedsLocalAudioUnlock(false);
    }

    return () => {
      audio.pause();
    };
  }, [
    backupModeActive,
    activeBackupClip,
    tvMuted,
    bar?.configuration.volume,
    bar?.configuration.globalPaused,
    duckVolumeFactor,
  ]);

  useEffect(() => {
    return () => {
      if (tvRetryTimerRef.current) {
        window.clearTimeout(tvRetryTimerRef.current);
        tvRetryTimerRef.current = null;
      }
      if (tvObjectUrlRef.current) {
        URL.revokeObjectURL(tvObjectUrlRef.current);
        tvObjectUrlRef.current = null;
      }
    };
  }, []);

  const handleToggleTvMute = useCallback(() => {
    userTouchedMuteRef.current = true;
    setTvMuted((prev) => {
      const next = !prev;
      const canResumeBackupAudio = Boolean(backupModeActive && !activeBackupClip);
      if (
        !next &&
        tvAudioRef.current &&
        ((isLocalAudioStage && localAudioSourceStatus === 'ready') || canResumeBackupAudio)
      ) {
        tvAudioRef.current.muted = false;
        void tvAudioRef.current.play().then(
          () => setNeedsLocalAudioUnlock(false),
          () => setNeedsLocalAudioUnlock(true)
        );
      } else if (next) {
        setNeedsLocalAudioUnlock(false);
      }
      return next;
    });
  }, [isLocalAudioStage, localAudioSourceStatus, backupModeActive, activeBackupClip]);

  const handleUnlockTvAudio = useCallback(() => {
    userTouchedMuteRef.current = true;
    setTvMuted(false);
    setNeedsLocalAudioUnlock(false);
    const audio = tvAudioRef.current;
    if (audio && audio.src) {
      audio.muted = false;
      void audio.play().catch(() => setNeedsLocalAudioUnlock(true));
    }
  }, []);

  if (!isOnline && !bar) {
    return (
      <UnexpectedStateScreen
        variant="offline"
        eyebrow="Écran TV · Hors ligne"
        title="Connexion internet coupée"
        description="L’écran TV ne parvient pas à joindre la salle. Vérifiez le Wi-Fi du téléviseur ou relancez l’affichage."
        primaryAction={{
          label: 'Réessayer',
          onClick: () => window.location.reload(),
          icon: 'retry',
        }}
        secondaryAction={{
          label: unexpectedExitLabel,
          onClick: handleExit,
          icon: 'home',
        }}
      />
    );
  }

  if (!pairingMode && barLoading) {
    return <VenueLoadingScreen label="Chargement de l’écran TV..." />;
  }

  if (pairingMode) {
    const formattedCode = pairingCode
      ? `${pairingCode.slice(0, 3)} ${pairingCode.slice(3)}`
      : '--- ---';
    const cancelTargetBarId = previousBarIdRef.current || bar?.slug || null;
    return (
      <div className="tv-viewport-shell relative flex flex-col justify-between overflow-x-hidden bg-[#000000] px-5 py-4 text-zinc-100 sm:px-7 sm:py-5 md:px-8 md:py-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex items-center gap-4">
            <BrandMark size="lg" lite />
            <div className="hidden h-8 w-px bg-white/15 sm:block" aria-hidden="true" />
            <div>
              <p className="font-display text-xl font-bold text-white md:text-2xl">
                Écran TV · Connexion ou changement de salle
              </p>
              <p className="text-xs text-zinc-400">
                Code 6 chiffres ou bascule directe vers n’importe quel bar
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-red-500/45 bg-red-600/20 px-4 py-2 text-xs font-semibold text-white hover:bg-red-600/35 cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4 text-red-400" />
              ) : (
                <Maximize2 className="h-4 w-4 text-red-400" />
              )}
              <span>{isFullscreen ? 'Réduire' : 'Plein écran TV'}</span>
            </button>
            {cancelTargetBarId && !initialPairMode && (
              <button
                type="button"
                onClick={() => switchToBarSlug(cancelTargetBarId)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white hover:border-red-500/40 cursor-pointer"
              >
                <span>Annuler</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleExit}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-white/10 cursor-pointer"
            >
              {resolvedExitMode !== 'hub' && <ArrowLeft className="h-3.5 w-3.5 text-red-400" />}
              <span>{exitButtonLabel}</span>
            </button>
          </div>
        </header>

        <main className="mx-auto my-6 w-full max-w-[min(94vw,54rem)] space-y-5">
          <div className="rounded-3xl border border-white/10 bg-[#0A0A0C] p-6 text-center md:p-8">
            <div className="inline-flex items-center gap-2 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
              <Link2 className="h-3.5 w-3.5" />
              <span>Code TV temporaire</span>
            </div>

            <h1 className="mt-4 font-display text-2xl font-extrabold text-white md:text-3xl xl:text-4xl">
              Associer cet écran TV à une salle
            </h1>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-zinc-400">
              Sur votre ordinateur ou téléphone, ouvrez <strong className="text-zinc-200">Régie DJ → Technique & Réglages</strong> (ou <strong className="text-zinc-200">Écran TV</strong>) puis saisissez ces 6 chiffres :
            </p>

            <div className="mt-5 rounded-2xl border-2 border-amber-400/60 bg-black px-6 py-7">
              <p className="font-mono text-4xl font-black leading-none tracking-[0.2em] text-amber-300 tabular-nums sm:text-5xl md:text-6xl xl:text-7xl">
                {pairingBusy ? '··· ···' : formattedCode}
              </p>
              <p className="mt-3 text-sm text-zinc-400">
                {pairingBusy
                  ? 'Génération du code...'
                  : 'En attente de validation depuis la Régie DJ ou l’Espace Gérant...'}
              </p>
            </div>

            {pairingError && (
              <p className="mt-4 rounded-xl border border-red-500/35 bg-red-950/30 px-3.5 py-2.5 text-xs text-red-200">
                {pairingError}
              </p>
            )}

            <div className="mt-5 flex justify-center">
              <button
                type="button"
                onClick={() => setPairingNonce((n) => n + 1)}
                disabled={pairingBusy}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-6 py-2.5 text-sm font-semibold text-white hover:bg-white/10 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className="h-4 w-4 text-amber-300" />
                <span>Nouveau code</span>
              </button>
            </div>
          </div>

          {/* Bascule directe vers un autre bar sans attendre le code */}
          <div className="rounded-3xl border border-white/10 bg-[#0A0A0C] p-5 md:p-6">
            <p className="text-xs font-bold uppercase tracking-wider text-sky-300">
              Ou basculer directement vers une salle
            </p>
            <p className="mt-1 text-xs text-zinc-400">
              Entrez l’identifiant du bar (ex : <span className="font-mono text-zinc-200">le-code-bar</span>) ou collez son lien TV.
            </p>

            <form onSubmit={(e) => void handleDirectBarSubmit(e)} className="mt-3 flex flex-col gap-2.5 sm:flex-row">
              <input
                type="text"
                value={directBarInput}
                onChange={(e) => {
                  setDirectBarInput(e.target.value);
                  if (directBarError) setDirectBarError(null);
                }}
                placeholder="Identifiant de la salle ou lien /tv/..."
                aria-label="Identifiant de la salle ou lien TV"
                className="min-h-[44px] flex-1 rounded-xl border border-white/15 bg-black px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-sky-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={directBarBusy || !directBarInput.trim()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 py-2 text-xs font-bold text-black hover:bg-sky-400 disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                <Monitor className="h-4 w-4" />
                <span>{directBarBusy ? 'Vérification...' : 'Ouvrir cette salle'}</span>
              </button>
            </form>

            {directBarError && (
              <p className="mt-2.5 rounded-xl border border-red-500/35 bg-red-950/30 px-3 py-2 text-xs text-red-200">
                {directBarError}
              </p>
            )}

            {ownerBars.length > 0 && (
              <div className="mt-4 border-t border-white/10 pt-3.5">
                <p className="text-[11px] font-medium text-zinc-400">
                  Vos salles connectées :
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {ownerBars.map((room) => (
                    <button
                      key={room.slug}
                      type="button"
                      onClick={() => switchToBarSlug(room.slug)}
                      className="inline-flex min-h-[38px] items-center gap-2 rounded-xl border border-white/15 bg-black px-3.5 py-1.5 text-xs font-semibold text-white hover:border-sky-400/60 hover:text-sky-200 cursor-pointer"
                    >
                      <span className="font-script text-base text-sky-400">{room.name}</span>
                      <span className="font-mono text-[10px] text-zinc-500">{room.slug}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </main>

        <footer className="text-center text-xs text-zinc-500">
          RL-Miziki · Propulsé par RL-Services Inc
        </footer>
      </div>
    );
  }

  if (barNotFound || !bar) {
    return (
      <UnexpectedStateScreen
        variant="session_closed"
        sceneVariant="tv"
        title="Écran TV en attente d’activation"
        description="Reliez cette télé avec un code à 6 chiffres depuis votre Régie DJ (comme YouTube / Netflix), ou vérifiez que l’établissement est ouvert."
        primaryAction={{
          label: 'Afficher le code TV (6 chiffres)',
          onClick: () => {
            clearPairedTvBarSlug();
            setPairingMode(true);
          },
          icon: 'tv',
        }}
        secondaryAction={{
          label: unexpectedExitLabel,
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
        eyebrow="Diffusion suspendue"
        title={`Diffusion suspendue · ${bar.name}`}
        description="Cet établissement a été temporairement suspendu par RL-Services Inc."
        primaryAction={{
          label: unexpectedExitLabel,
          onClick: handleExit,
          icon: 'home',
        }}
      />
    );
  }

  return (
    <div
      onMouseMove={bumpControls}
      onTouchStart={bumpControls}
      onClick={bumpControls}
      className="tv-viewport-shell relative flex flex-col justify-between overflow-x-hidden bg-[#000000] px-5 py-4 text-zinc-100 sm:px-6 sm:py-4 md:px-7 md:py-5 xl:px-9 xl:py-6"
    >
      {/* Hidden audio element for synced local/ambient playback on TV */}
      <audio
        ref={tvAudioRef}
        playsInline
        onLoadedMetadata={(e) => {
          const audio = e.currentTarget;
          const targetStart = safeStartAtSecRef.current;
          if (
            !audio.loop &&
            targetStart > 2 &&
            Number.isFinite(audio.duration) &&
            targetStart < audio.duration - 2
          ) {
            audio.currentTime = targetStart;
          }
        }}
        onCanPlay={() => {
          tvRetryAttemptRef.current = 0;
          setLocalAudioSourceStatus('ready');
        }}
        onError={(e) => {
          const src = e.currentTarget.getAttribute('src');
          if (src && tvLoadedTrackKeyRef.current) {
            setLocalAudioSourceStatus('unavailable');
            if (
              src.startsWith('/api/local-audio/') &&
              tvRetryAttemptRef.current < 8 &&
              !tvRetryTimerRef.current
            ) {
              const delay = Math.min(5000, 1000 + tvRetryAttemptRef.current * 800);
              tvRetryAttemptRef.current += 1;
              tvRetryTimerRef.current = window.setTimeout(() => {
                tvRetryTimerRef.current = null;
                setAudioRetryNonce((n) => n + 1);
              }, delay);
            }
          }
        }}
      />
      {/* Subtle lounge backdrop */}
      <div className="pointer-events-none absolute top-0 right-0 bottom-0 left-0 opacity-20">
        <img
          src={loungeBackdrop}
          alt=""
          referrerPolicy="no-referrer"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
          className="h-full w-full object-cover"
        />
        <div className="absolute top-0 right-0 bottom-0 left-0 bg-gradient-to-b from-[#000000] via-[#000000]/85 to-[#000000]" />
      </div>

      {/* Live Floating Reactions & Crowd Hype Overlay */}
      {(liveReactions.length > 0 || isRoomOnFire) && (
        <div
          aria-live="off"
          className="pointer-events-none fixed bottom-24 right-8 z-30 flex flex-col-reverse items-end gap-2"
        >
          {liteVisualMode ? (
            <>
              {isRoomOnFire && (
                <div className="flex items-center gap-2 rounded-2xl border border-red-500/70 bg-red-950/95 px-4 py-2 text-xs font-bold uppercase tracking-wider text-white shadow-xl">
                  <Flame className="h-4 w-4 text-red-400" />
                  <span>Salle en feu · {recentHypeCount} réactions</span>
                </div>
              )}
              {liveReactions.slice(0, 4).map((rx) => {
                const meta = REACTION_META[rx.kind] || REACTION_META.fire;
                return (
                  <div
                    key={rx.id}
                    className="flex items-center gap-2 rounded-2xl border border-red-500/35 bg-black/90 px-4 py-2 shadow-lg"
                  >
                    <span className="text-xl" aria-hidden="true">
                      {meta.emoji}
                    </span>
                    <span className="text-xs font-semibold text-white">{rx.clientName}</span>
                  </div>
                );
              })}
            </>
          ) : (
            <AnimatePresence>
              {isRoomOnFire && (
                <motion.div
                  key="hype-meter"
                  initial={{opacity: 0, scale: 0.9}}
                  animate={{opacity: 1, scale: 1}}
                  exit={{opacity: 0, scale: 0.9}}
                  transition={{duration: 0.3}}
                  className="flex items-center gap-2 rounded-2xl border border-red-500/70 bg-red-950/95 px-4 py-2 text-xs font-bold uppercase tracking-wider text-white shadow-xl"
                >
                  <Flame className="h-4 w-4 text-red-400" />
                  <span>Salle en feu · {recentHypeCount} réactions</span>
                </motion.div>
              )}
              {liveReactions.map((rx) => {
                const meta = REACTION_META[rx.kind] || REACTION_META.fire;
                return (
                  <motion.div
                    key={rx.id}
                    initial={{opacity: 0, y: 24, scale: 0.9}}
                    animate={{opacity: 1, y: 0, scale: 1}}
                    exit={{opacity: 0, y: -16, scale: 0.92}}
                    transition={{duration: 0.35}}
                    className="flex items-center gap-2 rounded-2xl border border-red-500/35 bg-black/90 px-4 py-2 shadow-lg"
                  >
                    <span className="text-xl" aria-hidden="true">
                      {meta.emoji}
                    </span>
                    <span className="text-xs font-semibold text-white">{rx.clientName}</span>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          )}
        </div>
      )}

      {/* Top TV Header — strictly single-row with zero layout shift when floating controls fade */}
      <header className="relative z-30 flex items-center justify-between gap-3 border-b border-white/10 pb-2.5 md:pb-3">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 md:gap-3.5">
          <BrandMark size="sm" lite />
          <div className="hidden h-8 w-px shrink-0 bg-white/15 sm:block" aria-hidden="true" />
          <LiveBarBadge
            barName={bar.name}
            isLive={syncConnected}
            offlineLabel="Connexion..."
            liveDetail="File synchronisée"
            size="tv"
            className="min-w-0 flex-1"
          />
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden items-center gap-1.5 font-mono text-xs text-zinc-300 tabular-nums lg:flex xl:text-sm">
            <Users className="h-4 w-4 text-red-400" />
            <span>{bar.publicState.connectedClientsCount} connectés</span>
          </div>

          {/* Always-visible TV Audio control pill so the user never loses the unmute control */}
          {(currentTrack || backupModeActive) && (
            <button
              type="button"
              onClick={handleToggleTvMute}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tvMuted || needsLocalAudioUnlock
                  ? 'border-amber-400/55 bg-amber-950/50 text-amber-100 hover:bg-amber-900/60'
                  : 'border-emerald-500/40 bg-emerald-950/35 text-emerald-200 hover:bg-emerald-900/45'
              }`}
            >
              {tvMuted ? (
                <VolumeX className="h-4 w-4 text-amber-300" />
              ) : (
                <Volume2 className="h-4 w-4 text-emerald-400" />
              )}
              <span>
                {needsLocalAudioUnlock
                  ? 'Activer le son TV'
                  : tvMuted
                  ? sameBrowserRegieActive
                    ? 'Son Régie · TV'
                    : 'Son coupé'
                  : isLocalAudioStage && localAudioSourceStatus === 'unavailable' && !backupModeActive
                  ? 'Son Régie DJ'
                  : 'Son TV actif'}
              </span>
            </button>
          )}

          {/* Keep Fullscreen button always accessible when not in fullscreen (for LG Magic Remote) */}
          {!isFullscreen && (
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-red-500/50 bg-red-600/20 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-600/35 whitespace-nowrap cursor-pointer"
            >
              <Maximize2 className="h-4 w-4 text-red-400" />
              <span>Plein écran</span>
            </button>
          )}

          {/* Persistent Bar Logo Corner Branding (always visible even when controls fade) */}
          {barLogoUrl && !logoImgFailed && (
            <div
              className="flex shrink-0 items-center gap-2 rounded-xl border border-sky-400/35 bg-[#0A0A0C]/95 px-2 py-1 shadow-lg"
              title={`Logo · ${bar.name}`}
            >
              <img
                src={barLogoUrl}
                alt={`Logo ${bar.name}`}
                referrerPolicy="no-referrer"
                onError={() => setLogoImgFailed(true)}
                className="h-9 w-9 rounded-lg bg-black/75 object-contain p-0.5 sm:h-10 sm:w-10"
              />
              <span className="hidden max-w-[130px] truncate font-script text-base tracking-wide text-sky-300 xl:inline">
                {bar.name}
              </span>
            </div>
          )}
        </div>

        {/* Floating TV Remote Controls Dock — positioned out of flow so header never wraps or shifts main */}
        <div
          className={`absolute right-0 top-full z-40 mt-2 flex flex-wrap items-center justify-end gap-2 rounded-2xl border border-white/15 bg-black/95 p-2 shadow-2xl transition-opacity duration-300 ${
            showControls ? 'opacity-100 pointer-events-auto' : 'pointer-events-none opacity-0'
          }`}
        >
          <button
            type="button"
            onClick={toggleCinemaMode}
            title="Basculer entre l’affichage TV complet et le mode Cinéma grand écran"
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
              cinemaMode
                ? 'border-red-500/55 bg-red-600/25 text-white'
                : 'border-white/15 bg-[#0A0A0C] text-zinc-200 hover:bg-white/10'
            }`}
          >
            <Monitor className="h-3.5 w-3.5 text-red-400" />
            <span>{cinemaMode ? 'Vue standard' : 'Cinéma'}</span>
          </button>
          <button
            type="button"
            onClick={toggleTvEcoMode}
            title="Réduit les animations lourdes pour éviter les ralentissements sur Smart TV"
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
              tvEcoMode
                ? 'border-emerald-500/50 bg-emerald-950/35 text-emerald-200'
                : 'border-white/15 bg-[#0A0A0C] text-zinc-200 hover:bg-white/10'
            }`}
          >
            <Zap className="h-3.5 w-3.5 text-emerald-400" />
            <span>{tvEcoMode ? 'Éco TV : ON' : 'Éco TV : OFF'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !showDedications;
              setShowDedications(next);
              setTvShowDedications(barId, next);
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#0A0A0C] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/10 whitespace-nowrap cursor-pointer"
          >
            <MessageSquareQuote className="h-3.5 w-3.5 text-red-400" />
            <span>{showDedications ? 'Dédicaces : ON' : 'Dédicaces : OFF'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (backupModeActive) {
                setManualBackupMode(false);
                setAutoBackupMode(false);
              } else {
                setBackupClipIdx(0);
                setManualBackupMode(true);
              }
            }}
            title="Basculer manuellement le Mode Secours TV en cas d’absence de la Régie"
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
              backupModeActive
                ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                : 'border-white/15 bg-[#0A0A0C] text-zinc-200 hover:bg-white/10'
            }`}
          >
            <ShieldAlert className="h-3.5 w-3.5 text-amber-300" />
            <span>{backupModeActive ? 'Secours : ACTIF' : 'Secours TV'}</span>
          </button>
          {isFullscreen && (
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#0A0A0C] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/10 whitespace-nowrap cursor-pointer"
            >
              <Minimize2 className="h-3.5 w-3.5 text-red-400" />
              <span>Réduire</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleResetTv}
            title="Dissocier cette TV, réinitialiser l’affichage ou passer à un autre bar"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-950/25 px-3 py-1.5 text-xs font-medium text-amber-200 hover:border-amber-400/60 hover:text-white whitespace-nowrap cursor-pointer"
          >
            <Link2 className="h-3.5 w-3.5 text-amber-300" />
            <span>Changer de salle</span>
          </button>
          <button
            type="button"
            onClick={handleExit}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-red-500/40 hover:bg-white/10 hover:text-white whitespace-nowrap cursor-pointer"
          >
            {resolvedExitMode !== 'hub' && <ArrowLeft className="h-3.5 w-3.5 text-red-400" />}
            <span>{exitButtonLabel}</span>
          </button>
        </div>
      </header>

      {announcement && (
        <div className="relative z-10 mt-2.5 flex items-center gap-3 rounded-2xl border border-red-500/40 bg-red-950/35 px-4 py-2 text-sm font-medium text-white shadow-lg md:text-base">
          <Megaphone className="h-5 w-5 shrink-0 text-red-400" />
          <p className="leading-snug">{announcement}</p>
        </div>
      )}

      {anonymousBlocked && !user && (
        <div className="relative z-10 mt-2.5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-red-500/30 bg-[#0A0A0C]/90 px-5 py-2.5 text-sm text-red-200">
          <span>
            Activez l’authentification anonyme dans Firebase Console pour afficher la file automatiquement sur TV, ou connectez un compte Google.
          </span>
          <button
            type="button"
            onClick={() => void signInGoogle()}
            className="rounded-lg bg-red-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
          >
            Connecter un compte
          </button>
        </div>
      )}

      {/* Main TV Grid — uses md: (768px) and min-w-0 so LG webOS 960x540 and 1280x720 TVs stay cleanly aligned */}
      <main className="relative z-10 my-2.5 grid flex-1 min-h-0 items-stretch gap-4 md:grid-cols-12 xl:my-3.5 xl:gap-6">
        {/* Now Playing Stage */}
        <section
          className={`relative flex min-h-0 min-w-0 flex-col justify-between overflow-hidden rounded-3xl border bg-[#0A0A0C]/90 p-4 shadow-2xl md:p-5 xl:p-7 ${theme.cardAccentBorder} ${
            cinemaMode ? 'md:col-span-12' : 'md:col-span-8'
          }`}
        >
          <AnimatePresence>
            {activeSpotlight && (
              <TvSpotlightOverlay
                spotlight={activeSpotlight}
                remainingSec={spotlightRemainingSec}
                venueName={bar.name}
              />
            )}
          </AnimatePresence>

          {!backupModeActive && isLocalAudioStage && currentTrack && !tvEcoMode && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
              <div
                className={`absolute -left-24 -top-24 h-80 w-80 rounded-full opacity-50 bg-[radial-gradient(circle,rgba(220,38,38,0.22),transparent_70%)]`}
              />
              <div
                className={`absolute -bottom-24 right-0 h-80 w-80 rounded-full opacity-45 bg-[radial-gradient(circle,rgba(251,191,36,0.16),transparent_70%)]`}
              />
            </div>
          )}
          {backupModeActive ? (
            <div className="relative z-10 flex flex-1 min-h-0 flex-col justify-between gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/45 bg-amber-950/35 px-4 py-2.5 text-xs md:text-sm">
                <div className="flex items-center gap-2 font-bold text-amber-200">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-amber-300" />
                  <span>
                    MODE SECOURS TV ·{' '}
                    {autoBackupMode
                      ? 'Reprise automatique (Régie DJ inactive)'
                      : 'Sélection secours active'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {backupPlaylist.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setBackupClipIdx((idx) => (idx + 1) % backupPlaylist.length)
                      }
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-amber-400/40 bg-black/60 px-3 py-1 text-xs font-semibold text-amber-100 hover:bg-black cursor-pointer"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                      <span>Titre suivant</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setManualBackupMode(false);
                      setAutoBackupMode(false);
                    }}
                    className="inline-flex min-h-[34px] items-center rounded-lg border border-white/15 bg-black/60 px-3 py-1 text-xs font-semibold text-zinc-200 hover:text-white cursor-pointer"
                  >
                    Quitter le secours
                  </button>
                </div>
              </div>

              {activeBackupClip ? (
                <div className="flex flex-1 min-h-0 flex-col items-center justify-center gap-5 md:flex-row xl:gap-8">
                  <YouTubePlayer
                    key={activeBackupClip.id}
                    videoId={activeBackupClip.youtubeVideoId}
                    isPlaying={!bar.configuration.globalPaused}
                    volume={bar.configuration.volume}
                    muted={tvMuted}
                    startAtSec={0}
                    onEnded={() =>
                      setBackupClipIdx((idx) => (idx + 1) % backupPlaylist.length)
                    }
                    onErrorFallback={() =>
                      setBackupClipIdx((idx) => (idx + 1) % backupPlaylist.length)
                    }
                    onRequestUnmute={handleUnlockTvAudio}
                    className={`w-full shrink-0 shadow-2xl ${
                      cinemaMode ? 'md:w-[64%] xl:w-[66%]' : 'md:w-[58%] xl:w-[60%]'
                    }`}
                  />

                  <div className="min-w-0 flex-1 text-center md:text-left">
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 py-1 font-mono text-xs font-bold text-amber-200">
                      Sélection Secours {(backupClipIdx % backupPlaylist.length) + 1}/
                      {backupPlaylist.length}
                    </span>
                    <h1 className="mt-3 text-2xl font-display font-bold leading-tight text-white md:text-3xl lg:text-4xl xl:text-5xl">
                      {activeBackupClip.title}
                    </h1>
                    <p className="mt-2 text-base text-zinc-300 md:text-xl lg:text-2xl">
                      {activeBackupClip.artist}
                    </p>
                    <div className="mt-4 flex items-center justify-center gap-3 md:justify-start">
                      <LiveVisualizer
                        isPlaying={!bar.configuration.globalPaused}
                        barCount={tvEcoMode ? 10 : 14}
                        variant="stage"
                        themeId={tvTheme}
                      />
                    </div>
                    <p className="mt-5 rounded-2xl border border-white/10 bg-black/70 px-4 py-3 text-xs text-zinc-300 md:text-sm">
                      {tvBackup?.message ||
                        'Mode Secours TV actif · La sélection continue automatiquement'}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center py-6 text-center">
                  <div className="relative flex h-28 w-28 items-center justify-center rounded-full border border-amber-400/45 bg-black/80 xl:h-36 xl:w-36">
                    <Disc3
                      className={`h-16 w-16 text-amber-300 xl:h-20 xl:w-20 ${
                        liteVisualMode ? '' : 'animate-spin'
                      }`}
                      style={liteVisualMode ? undefined : {animationDuration: '12s'}}
                    />
                  </div>
                  <div className="mt-5 flex justify-center">
                    <LiveVisualizer
                      isPlaying={!bar.configuration.globalPaused}
                      barCount={tvEcoMode ? 8 : 12}
                      variant="stage"
                      themeId={tvTheme}
                    />
                  </div>
                  <h1 className="mt-5 font-display text-2xl font-bold text-white md:text-3xl lg:text-4xl xl:text-5xl">
                    Ambiance de secours continue
                  </h1>
                  <p className="mt-2.5 max-w-2xl text-base text-zinc-300 md:text-lg xl:text-xl">
                    {tvBackup?.message ||
                      'Mode Secours TV actif · La sélection continue automatiquement en attendant la Régie DJ.'}
                  </p>
                  {needsLocalAudioUnlock && (
                    <button
                      type="button"
                      onClick={handleUnlockTvAudio}
                      className="mt-5 inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-black hover:bg-amber-300 cursor-pointer"
                    >
                      <Volume2 className="h-4 w-4" />
                      <span>Activer le son de secours sur la TV</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : currentTrack ? (
            <>
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-300 md:text-sm">
                <div className="flex items-center gap-3">
                  {!tvEcoMode && (
                    <LiveVisualizer
                      isPlaying={isTvPlaying}
                      barCount={5}
                      variant="badge"
                      themeId={tvTheme}
                    />
                  )}
                  <span className={`font-semibold ${theme.accentText}`}>
                    {!isTvPlaying ? 'EN PAUSE' : 'DIFFUSION EN COURS'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {currentTrack.source === 'youtube'
                      ? 'YouTube Officiel'
                      : currentTrack.source === 'ambient'
                      ? 'Ambiance Bar'
                      : 'Bibliothèque DJ'}
                  </span>
                </div>
                <div className="text-sm font-medium text-white md:text-base xl:text-lg">
                  Choisi par <span className="text-red-400">{currentTrack.clientName}</span>
                  {currentTrack.tableLabel ? (
                    <span className="text-zinc-300"> · {currentTrack.tableLabel}</span>
                  ) : null}
                </div>
              </div>

              {isLocalAudioStage && needsLocalAudioUnlock && (
                <div className="relative z-10 mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/45 bg-amber-950/35 px-4 py-3 text-xs text-amber-100">
                  <span>Le navigateur de la TV demande un clic pour lancer le son.</span>
                  <button
                    type="button"
                    onClick={handleUnlockTvAudio}
                    className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white shadow-lg hover:bg-red-500 cursor-pointer"
                  >
                    <Volume2 className="h-4 w-4" />
                    <span>Activer le son sur la TV</span>
                  </button>
                </div>
              )}

              <div className="relative z-10 my-3 flex flex-1 min-h-0 flex-col justify-center">
                {hasYouTubeVideo && currentTrack.youtubeVideoId ? (
                  <div className="flex flex-1 min-h-0 flex-col items-center justify-center gap-5 md:flex-row xl:gap-8">
                    <YouTubePlayer
                      videoId={currentTrack.youtubeVideoId}
                      isPlaying={isTvPlaying}
                      volume={bar.configuration.volume}
                      muted={tvMuted}
                      startAtSec={safeStartAtSec}
                      onRequestUnmute={handleUnlockTvAudio}
                      className={`w-full shrink-0 shadow-2xl ${
                        cinemaMode
                          ? 'md:w-[64%] xl:w-[66%]'
                          : 'md:w-[58%] xl:w-[60%]'
                      }`}
                    />

                    <div className="min-w-0 flex-1 text-center md:text-left">
                      <h1 className="font-display text-2xl font-bold leading-tight text-white md:text-3xl lg:text-4xl xl:text-5xl">
                        {currentTrack.title}
                      </h1>
                      <p className="mt-2 text-base text-zinc-300 md:text-xl lg:text-2xl">
                        {currentTrack.artist}
                      </p>

                      <div className="mt-4 flex items-center justify-center gap-3 md:justify-start">
                        <LiveVisualizer
                          isPlaying={isTvPlaying}
                          barCount={tvEcoMode ? 10 : 14}
                          variant="stage"
                          themeId={tvTheme}
                        />
                      </div>

                      {hasActiveDedication && currentTrack.dedication && (
                        <TvDedicationTranscript
                          dedication={currentTrack.dedication}
                          clientName={currentTrack.clientName}
                          tableLabel={currentTrack.tableLabel}
                          isPlaying={isTvPlaying}
                          variant="youtube"
                          lite={tvEcoMode}
                          className="mt-4 text-left"
                        />
                      )}

                      <div className="mt-4 xl:mt-6">
                        <div className="flex items-baseline justify-between font-mono tabular-nums">
                          <span className="text-3xl font-bold text-red-400 md:text-4xl lg:text-5xl xl:text-6xl">
                            {formatDuration(remainingSec)}
                          </span>
                          <span className="text-xs text-zinc-400 md:text-sm xl:text-base">
                            {formatDuration(elapsedSec)} / {formatDuration(maxDurationSec)}
                          </span>
                        </div>
                        <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full bg-red-600 transition-all duration-500"
                            style={{width: `${progressPct}%`}}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-1 min-h-0 flex-col justify-between gap-4">
                    <AnimatePresence mode="wait">
                      {activeLocalSlide === 'artwork' && (
                        <motion.div
                          key="stage-artwork"
                          initial={liteVisualMode ? false : {opacity: 0, y: 12}}
                          animate={liteVisualMode ? {opacity: 1} : {opacity: 1, y: 0}}
                          exit={liteVisualMode ? {opacity: 0} : {opacity: 0, y: -12}}
                          transition={{duration: liteVisualMode ? 0.15 : 0.4}}
                          className="flex flex-1 flex-col items-center justify-center gap-6 md:flex-row xl:gap-10"
                        >
                          <div className="relative shrink-0">
                            {/* Lightweight radial glow without GPU blur-2xl */}
                            {!tvEcoMode && (
                              <div
                                aria-hidden="true"
                                className={`pointer-events-none absolute -inset-6 rounded-full transition-opacity duration-500 bg-[radial-gradient(circle,rgba(239,68,68,0.28),transparent_70%)] ${
                                  isTvPlaying ? 'opacity-90' : 'opacity-30'
                                }`}
                              />
                            )}
                            {isTvPlaying && !liteVisualMode && (
                              <>
                                <div
                                  aria-hidden="true"
                                  className={`rlm-beat-halo pointer-events-none absolute -inset-4 rounded-[2rem] border ${theme.haloRingPrimary}`}
                                />
                                <div
                                  aria-hidden="true"
                                  className={`rlm-beat-halo-delayed pointer-events-none absolute -inset-8 rounded-[2.5rem] border ${theme.haloRingSecondary}`}
                                />
                              </>
                            )}
                            {/* Peeking vinyl disc behind sleeve */}
                            <div
                              aria-hidden="true"
                              className={`${
                                liteVisualMode ? '' : 'rlm-disc-spin '
                              }pointer-events-none absolute -right-5 top-1/2 hidden h-[76%] w-[76%] -translate-y-1/2 rounded-full border border-white/15 bg-[radial-gradient(circle,#27272a_0%,#09090b_52%,#18181b_72%,#000000_100%)] shadow-2xl sm:block ${
                                isTvPlaying ? '' : 'rlm-disc-paused'
                              }`}
                            >
                              <div className="absolute inset-3 rounded-full border border-white/10" />
                              <div className={`absolute inset-6 rounded-full border ${theme.vinylAccentBorder}`} />
                            </div>
                            <TrackArtwork
                              title={currentTrack.title}
                              artist={currentTrack.artist}
                              size="tv"
                              isPlaying={isTvPlaying}
                              className="relative shadow-[0_18px_50px_rgba(0,0,0,0.85)]"
                            />
                            {!tvEcoMode && (
                              <div
                                aria-hidden="true"
                                className={`absolute bottom-3 right-3 z-20 flex items-end rounded-xl border bg-black/90 px-2.5 py-2 ${theme.cardAccentBorder}`}
                              >
                                <LiveVisualizer
                                  isPlaying={isTvPlaying}
                                  barCount={6}
                                  variant="badge"
                                  themeId={tvTheme}
                                />
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 flex-1 text-center md:text-left">
                            <h1 className="font-display text-2xl font-bold leading-tight text-white md:text-3xl lg:text-4xl xl:text-5xl">
                              {currentTrack.title}
                            </h1>
                            <p className="mt-2 text-base text-zinc-300 md:text-xl lg:text-2xl">
                              {currentTrack.artist}
                            </p>

                            <div className="mt-4 flex items-center justify-center gap-3 md:justify-start">
                              <LiveVisualizer
                                isPlaying={isTvPlaying}
                                barCount={tvEcoMode ? 12 : 16}
                                variant="tv"
                                themeId={tvTheme}
                              />
                            </div>

                            {hasActiveDedication && currentTrack.dedication && (
                              <TvDedicationTranscript
                                dedication={currentTrack.dedication}
                                clientName={currentTrack.clientName}
                                tableLabel={currentTrack.tableLabel}
                                isPlaying={isTvPlaying}
                                variant="stage"
                                lite={tvEcoMode}
                                className="mt-4 text-left md:mt-5"
                              />
                            )}
                          </div>
                        </motion.div>
                      )}

                      {activeLocalSlide === 'promos' && promos && (
                        <motion.div
                          key="stage-promos"
                          initial={prefersReducedMotion ? {opacity: 0} : {opacity: 0, y: 12}}
                          animate={prefersReducedMotion ? {opacity: 1} : {opacity: 1, y: 0}}
                          exit={prefersReducedMotion ? {opacity: 0} : {opacity: 0, y: -12}}
                          transition={{duration: 0.4}}
                          className="flex flex-1 flex-col justify-center py-2"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-red-500/40 bg-red-600/20 text-red-400">
                                <Tag className="h-5 w-5" />
                              </div>
                              <div>
                                <p className="text-xs font-bold uppercase tracking-wider text-red-400">
                                  À la carte ce soir · {bar.name}
                                </p>
                                <h2 className="font-display text-2xl font-bold text-white md:text-3xl xl:text-4xl">
                                  {promos.headline}
                                </h2>
                              </div>
                            </div>
                          </div>

                          <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
                            {promos.items.slice(0, 6).map((promo) => (
                              <div
                                key={promo.id}
                                className="flex items-center justify-between gap-4 rounded-2xl border border-white/15 bg-black/85 px-5 py-4 shadow-lg"
                              >
                                <div className="min-w-0">
                                  <p className="truncate font-display text-lg font-bold text-white xl:text-xl">
                                    {promo.title}
                                  </p>
                                  {promo.note && (
                                    <p className="mt-0.5 truncate text-xs text-zinc-400">
                                      {promo.note}
                                    </p>
                                  )}
                                </div>
                                <span className="shrink-0 font-mono text-lg font-bold text-amber-300 tabular-nums xl:text-xl">
                                  {promo.price}
                                </span>
                              </div>
                            ))}
                          </div>
                        </motion.div>
                      )}

                      {activeLocalSlide === 'message' && (
                        <motion.div
                          key="stage-message"
                          initial={prefersReducedMotion ? {opacity: 0} : {opacity: 0, y: 12}}
                          animate={prefersReducedMotion ? {opacity: 1} : {opacity: 1, y: 0}}
                          exit={prefersReducedMotion ? {opacity: 0} : {opacity: 0, y: -12}}
                          transition={{duration: 0.4}}
                          className="flex flex-1 flex-col items-center justify-center gap-5 py-2 text-center"
                        >
                          {hasActiveDedication && currentTrack.dedication && (
                            <TvDedicationTranscript
                              dedication={currentTrack.dedication}
                              clientName={currentTrack.clientName}
                              tableLabel={currentTrack.tableLabel}
                              isPlaying={isTvPlaying}
                              variant="hero"
                              lite={tvEcoMode}
                              className="w-full"
                            />
                          )}

                          {announcement && (
                            <div className="w-full rounded-2xl border border-amber-500/40 bg-amber-950/25 px-6 py-5 shadow-xl">
                              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-300">
                                <Megaphone className="h-4 w-4" />
                                <span>Message de la salle · {bar.name}</span>
                              </div>
                              <p className="mt-2 font-display text-xl font-bold text-white md:text-3xl xl:text-4xl">
                                {announcement}
                              </p>
                            </div>
                          )}
                        </motion.div>
                      )}

                      {activeLocalSlide === 'leaderboard' && hasLeaderboardSlide && (
                        <motion.div
                          key="stage-leaderboard"
                          initial={prefersReducedMotion ? {opacity: 0} : {opacity: 0, y: 12}}
                          animate={prefersReducedMotion ? {opacity: 1} : {opacity: 1, y: 0}}
                          exit={prefersReducedMotion ? {opacity: 0} : {opacity: 0, y: -12}}
                          transition={{duration: 0.4}}
                          className="flex flex-1 flex-col justify-center py-2"
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className={`flex h-11 w-11 items-center justify-center rounded-2xl border ${theme.badgeSurface}`}
                            >
                              <Trophy className="h-5 w-5" />
                            </div>
                            <div>
                              <p className={`text-xs font-bold uppercase tracking-wider ${theme.accentText}`}>
                                Ambianceurs de la soirée · {bar.name}
                              </p>
                              <h2 className="font-display text-2xl font-bold text-white md:text-3xl xl:text-4xl">
                                Top Tables & Contributeurs
                              </h2>
                            </div>
                          </div>

                          <div className="mt-5 grid gap-3.5 sm:grid-cols-3">
                            {leaderboard.slice(0, 3).map((entry, rankIdx) => (
                              <div
                                key={`${entry.name}-${rankIdx}`}
                                className={`flex flex-col justify-between rounded-2xl border px-5 py-4 shadow-lg ${
                                  rankIdx === 0
                                    ? 'border-amber-400/55 bg-amber-950/25'
                                    : 'border-white/15 bg-black/85'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span
                                    className={`font-mono text-2xl font-black tabular-nums ${
                                      rankIdx === 0
                                        ? 'text-amber-300'
                                        : rankIdx === 1
                                        ? 'text-zinc-200'
                                        : 'text-orange-300'
                                    }`}
                                  >
                                    #0{rankIdx + 1}
                                  </span>
                                  <span className="font-mono text-sm font-bold text-white tabular-nums">
                                    {entry.points} pts
                                  </span>
                                </div>
                                <div className="mt-3 min-w-0">
                                  <p className="truncate font-display text-xl font-bold text-white xl:text-2xl">
                                    {entry.name}
                                  </p>
                                  <p className="mt-1 truncate text-xs text-zinc-400">
                                    {entry.tableLabel ? `${entry.tableLabel} · ` : ''}
                                    {entry.tracksCount} son{entry.tracksCount > 1 ? 's' : ''}
                                    {entry.likes > 0 ? ` · ${entry.likes} ♥` : ''}
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Persistent Now-Playing & Countdown Strip + Stage Switcher */}
                    <div className="rounded-2xl border border-white/10 bg-black/75 px-5 py-3.5 xl:py-4">
                      {activeLocalSlide !== 'artwork' && (
                        <div className="mb-3 flex items-center justify-between gap-3 border-b border-white/10 pb-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <TrackArtwork
                              title={currentTrack.title}
                              artist={currentTrack.artist}
                              size="sm"
                              isPlaying={isTvPlaying}
                            />
                            <div className="min-w-0">
                              <p className="truncate font-display text-base font-bold text-white xl:text-lg">
                                {currentTrack.title}
                              </p>
                              <p className="truncate text-xs text-zinc-400">
                                {currentTrack.artist} · {currentTrack.clientName}
                                {currentTrack.tableLabel ? ` (${currentTrack.tableLabel})` : ''}
                              </p>
                            </div>
                          </div>
                          {!tvEcoMode && (
                            <LiveVisualizer
                              isPlaying={isTvPlaying}
                              barCount={8}
                              variant="badge"
                              themeId={tvTheme}
                            />
                          )}
                        </div>
                      )}

                      <div className="flex items-baseline justify-between font-mono tabular-nums">
                        <div className="flex items-center gap-3">
                          <span className={`text-3xl font-bold md:text-4xl lg:text-5xl ${theme.accentText}`}>
                            {formatDuration(remainingSec)}
                          </span>
                          {activeLocalSlide === 'artwork' && !tvEcoMode && (
                            <LiveVisualizer
                              isPlaying={isTvPlaying}
                              barCount={6}
                              variant="badge"
                              themeId={tvTheme}
                            />
                          )}
                        </div>
                        <div className="flex items-center gap-4">
                          {localStageSlides.length > 1 && (
                            <div
                              className="flex items-center gap-1.5"
                              aria-label="Diapositives écran TV"
                            >
                              {localStageSlides.map((slideKey, idx) => {
                                const slideLabel =
                                  slideKey === 'artwork'
                                    ? 'Titre'
                                    : slideKey === 'promos'
                                    ? 'Promos'
                                    : slideKey === 'leaderboard'
                                    ? 'Top Tables'
                                    : 'Dédicace';
                                const isActive = idx === localSlideIdx % localStageSlides.length;
                                return (
                                  <button
                                    key={slideKey}
                                    type="button"
                                    onClick={() => setLocalSlideIdx(idx)}
                                    title={slideLabel}
                                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                                      isActive
                                        ? `w-7 ${theme.progressBar}`
                                        : 'w-2.5 bg-white/20 hover:bg-white/40'
                                    }`}
                                  />
                                );
                              })}
                            </div>
                          )}
                          <span className="text-xs text-zinc-400 md:text-sm xl:text-base">
                            {formatDuration(elapsedSec)} / {formatDuration(maxDurationSec)}
                          </span>
                        </div>
                      </div>
                      <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${theme.progressBar}`}
                          style={{width: `${progressPct}%`}}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Active Musical Duel Live Scoreboard */}
              {duel?.active && (
                <div className="mt-2 rounded-2xl border border-red-500/35 bg-black/85 p-3.5 xl:p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-white md:text-sm">
                      <Flame className="h-4 w-4 text-red-400" />
                      <span>DUEL EN SALLE : {duel.question}</span>
                    </div>
                    <span className="font-mono text-xs text-zinc-400 tabular-nums">
                      {totalDuelVotes} vote{totalDuelVotes > 1 ? 's' : ''} · Votez sur votre téléphone
                    </span>
                  </div>
                  <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-white/10 bg-[#0A0A0C] px-3.5 py-2">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="truncate text-white">A · {duel.optionA.title}</span>
                        <span className="ml-2 font-mono text-red-400 tabular-nums">{pctA}%</span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div className="h-full bg-red-600 transition-all" style={{width: `${pctA}%`}} />
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-[#0A0A0C] px-3.5 py-2">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="truncate text-white">B · {duel.optionB.title}</span>
                        <span className="ml-2 font-mono text-zinc-200 tabular-nums">{pctB}%</span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div className="h-full bg-white transition-all" style={{width: `${pctB}%`}} />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Compact Cinema Footer inside stage when sidebar is hidden */}
              {cinemaMode && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-black/80 px-4 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="shrink-0 font-mono text-xs font-bold uppercase tracking-wider text-red-400">
                      À suivre
                    </span>
                    {nextThree.length === 0 ? (
                      <span className="text-xs text-zinc-400">
                        File libre · Scannez le QR code pour proposer un titre
                      </span>
                    ) : (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs md:text-sm">
                        {nextThree.slice(0, 2).map((item, idx) => (
                          <span key={item.id} className="truncate text-zinc-200">
                            <strong className="font-mono text-red-400">0{idx + 1}</strong>{' '}
                            {item.title} · <span className="text-zinc-400">{item.clientName}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <div className="h-12 w-12 shrink-0 rounded-lg bg-white p-1">
                      <MemoQrCard value={clientUrl} size={120} />
                    </div>
                    <span className="text-xs font-semibold text-zinc-300">
                      Scannez pour choisir
                    </span>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
              <div className="relative flex items-center justify-center">
                {!tvEcoMode && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-6 rounded-full bg-[radial-gradient(circle,rgba(220,38,38,0.25),transparent_70%)]"
                  />
                )}
                <div className="relative flex h-28 w-28 items-center justify-center rounded-full border border-red-500/35 bg-black/80 shadow-[0_0_24px_rgba(239,68,68,0.18)] xl:h-36 xl:w-36">
                  <Disc3
                    className={`h-16 w-16 text-red-400 xl:h-20 xl:w-20 ${
                      liteVisualMode ? '' : 'animate-spin'
                    }`}
                    style={liteVisualMode ? undefined : {animationDuration: '10s'}}
                  />
                </div>
              </div>
              <div className="mt-6 flex justify-center">
                <LiveVisualizer
                  isPlaying={false}
                  barCount={tvEcoMode ? 6 : 10}
                  variant="idle"
                />
              </div>
              <h1 className="mt-5 font-display text-2xl font-bold text-white md:text-3xl lg:text-4xl xl:text-5xl">
                Prêt pour votre sélection musicale
              </h1>
              <p className="mt-3 max-w-xl text-base text-zinc-300 md:text-lg xl:text-xl">
                Scannez le QR Code {cinemaMode ? 'ci-dessous' : 'à droite'} avec votre téléphone pour ajouter votre morceau à la file d’attente, ou lancez la lecture depuis la Régie DJ.
              </p>
              {cinemaMode && (
                <div className="mt-6 flex items-center gap-4 rounded-2xl border border-red-600/35 bg-black p-4">
                  <div className="h-24 w-24 shrink-0 rounded-xl bg-white p-2">
                    <MemoQrCard value={clientUrl} size={180} />
                  </div>
                  <div className="text-left">
                    <p className="font-display text-lg font-bold text-white">
                      Scannez · Choisissez · Dédicacez
                    </p>
                    <p className="mt-1 text-xs text-zinc-400">
                      1 morceau à la fois · {Math.round(bar.configuration.maxTrackDurationSec / 60)} min max
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {visibleQuiz && (
            <TvQuizOverlay quiz={visibleQuiz} nowMs={nowMs} lite={liteVisualMode} />
          )}
        </section>

        {/* Right Panel: Up Next 3 + Permanent QR */}
        {!cinemaMode && (
          <aside className="flex min-h-0 min-w-0 flex-col justify-between gap-3.5 md:col-span-4 xl:gap-5">
            <div className="flex-1 min-h-0 rounded-3xl border border-white/10 bg-[#0A0A0C]/90 p-4 lg:p-5 xl:p-6">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-white lg:text-lg xl:text-2xl">
                  3 prochains passages
                </h2>
                {nextThree.length > 0 && currentTrack?.status === 'playing' && (
                  <span className="shrink-0 font-mono text-xs font-semibold text-red-400 tabular-nums xl:text-sm">
                    À suivre dans {formatDuration(remainingSec)}
                  </span>
                )}
              </div>
              {nextThree.length === 0 ? (
                <div className="mt-4 flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 py-6 text-center text-sm text-zinc-400 xl:py-10">
                  <Music2 className="h-7 w-7 text-zinc-500" />
                  <p className="mt-2">Aucun passage en attente. À vous de jouer.</p>
                </div>
              ) : (
                <div className="mt-2.5 divide-y divide-white/10">
                  {nextThree.map((item, idx) => (
                    <div key={item.id} className="flex items-center gap-3 py-2.5 lg:py-3 xl:gap-4 xl:py-3.5">
                      <span className="font-mono text-xl font-bold text-red-400 tabular-nums lg:text-2xl xl:text-3xl">
                        0{idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="truncate font-display text-sm font-semibold text-white lg:text-base xl:text-xl">
                            {item.title}
                          </p>
                          {item.isPriority && (
                            <span title="Priorité VIP" className="inline-flex shrink-0">
                              <Ticket className="h-4 w-4 text-amber-400" />
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs text-zinc-400 xl:text-sm">
                          {item.artist} · <span className="text-red-300">{item.clientName}</span>
                          {item.tableLabel ? ` · ${item.tableLabel}` : ''}
                          {(item.likesCount || 0) > 0 && (
                            <span className="ml-2 inline-flex items-center gap-1 font-mono text-xs text-red-300 tabular-nums">
                              · <Heart className="inline h-3.5 w-3.5 fill-red-400 text-red-400" />{' '}
                              {item.likesCount}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Permanent QR Code */}
            <div className="flex items-center gap-3.5 rounded-3xl border border-red-600/35 bg-black p-4 xl:gap-5 xl:p-5">
              <div className="h-24 w-24 shrink-0 rounded-2xl bg-white p-2 lg:h-28 lg:w-28 xl:h-36 xl:w-36 xl:p-2.5">
                <MemoQrCard value={clientUrl} size={220} />
              </div>
              <div className="min-w-0 flex-1">
                <BrandMark size="sm" lite className="mb-1.5" />
                <h3 className="font-display text-base font-bold leading-snug text-white lg:text-lg xl:text-2xl">
                  Scannez · Choisissez · Dédicacez
                </h3>
                <p className="mt-1 text-xs leading-snug text-zinc-300 xl:text-sm">
                  1 morceau à la fois · {Math.round(bar.configuration.maxTrackDurationSec / 60)} min max par passage
                </p>
                <p className="mt-1 text-[11px] text-zinc-500">
                  Propulsé par RL-Services Inc
                </p>
              </div>
            </div>
          </aside>
        )}
      </main>

      {/* Discreet Venue Promos Strip on TV */}
      {promos?.enabled && promos.items.length > 0 && (
        <footer className="relative z-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0A0A0C]/90 px-5 py-2.5 text-xs xl:py-3 xl:text-sm">
          <div className="flex items-center gap-2 font-semibold text-red-400">
            <Tag className="h-4 w-4 shrink-0" />
            <span>{promos.headline}</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-zinc-200">
            {promos.items.slice(0, 4).map((p) => (
              <span key={p.id}>
                {p.title} : <strong className="font-mono text-white">{p.price}</strong>
              </span>
            ))}
          </div>
        </footer>
      )}
    </div>
  );
};
