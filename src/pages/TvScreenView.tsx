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
  Music2,
  RefreshCw,
  Sparkles,
  Tag,
  Ticket,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {QRCodeSVG} from 'qrcode.react';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import loungeBackdrop from '../assets/images/lounge_backdrop_1796374919440.jpg';
import {BrandMark} from '../components/BrandMark';
import {LiveVisualizer} from '../components/LiveVisualizer';
import {TrackArtwork} from '../components/TrackArtwork';
import {UnexpectedStateScreen} from '../components/UnexpectedStateScreen';
import {VenueLoadingScreen} from '../components/VenueLoadingScreen';
import {YouTubePlayer} from '../components/YouTubePlayer';
import {useAuthSession} from '../hooks/useAuthSession';
import {useBarPublicSync} from '../hooks/useBarSync';
import {useOnlineStatus} from '../hooks/useOnlineStatus';
import {useWakeLock} from '../hooks/useWakeLock';
import {getLocalAudioRecord} from '../services/localAudioStore';
import {
  clearPairedTvBarSlug,
  computeElapsedSec,
  createTvPairingSession,
  deleteTvPairingSession,
  formatDuration,
  getPublicClientUrl,
  setPairedTvBarSlug,
  subscribeTvPairing,
} from '../services/mizikiEngine';
import {
  getTvShowDedications,
  REACTION_META,
  setTvShowDedications,
} from '../services/venueExtensionsService';

type TvReturnMode = 'regie' | 'workspace' | 'superadmin';

interface TvScreenViewProps {
  barId: string;
  returnMode?: TvReturnMode | null;
  initialPairMode?: boolean;
  onSwitchBar?: (nextBarId: string) => void;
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

export const TvScreenView: React.FC<TvScreenViewProps> = ({
  barId,
  returnMode = null,
  initialPairMode = false,
  onSwitchBar,
  onExit,
}) => {
  const isOnline = useOnlineStatus();
  const {user, authReady, anonymousBlocked, signInGoogle} = useAuthSession(true);
  const [pairingMode, setPairingMode] = useState(Boolean(initialPairMode));
  const [pairingCode, setPairingCode] = useState<string>('');
  const [pairingBusy, setPairingBusy] = useState(false);
  const [pairingError, setPairingError] = useState<string | null>(null);
  const [pairingNonce, setPairingNonce] = useState(0);

  useEffect(() => {
    setPairingMode(Boolean(initialPairMode));
  }, [initialPairMode]);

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
    promos,
    duel,
    reactions,
    syncConnected,
  } = useBarPublicSync(pairingMode ? '' : barId, user?.uid || null, authReady, {mode: 'tv'});
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [tvMuted, setTvMuted] = useState(false);
  const [sameBrowserRegieActive, setSameBrowserRegieActive] = useState(false);
  const userTouchedMuteRef = useRef(false);
  const tvAudioRef = useRef<HTMLAudioElement | null>(null);
  const tvLoadedTrackKeyRef = useRef<string | null>(null);
  const tvObjectUrlRef = useRef<string | null>(null);
  const safeStartAtSecRef = useRef(0);
  const [needsLocalAudioUnlock, setNeedsLocalAudioUnlock] = useState(false);
  const [localAudioSourceStatus, setLocalAudioSourceStatus] = useState<
    'none' | 'loading' | 'ready' | 'unavailable'
  >('none');
  const [showDedications, setShowDedications] = useState(() => getTvShowDedications(barId));
  const [isFullscreen, setIsFullscreen] = useState(() => Boolean(document.fullscreenElement));
  const [showControls, setShowControls] = useState(true);
  const hideTimerRef = useRef<number | null>(null);
  const prefersReducedMotion = useReducedMotion();

  const onSwitchBarRef = useRef(onSwitchBar);
  useEffect(() => {
    onSwitchBarRef.current = onSwitchBar;
  }, [onSwitchBar]);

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
            setPairingMode(false);
            onSwitchBarRef.current?.(paired.barId);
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
    const id = setInterval(() => setNowMs(Date.now()), 500);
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
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const bumpControls = useCallback(() => {
    setShowControls(true);
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = window.setTimeout(() => {
      setShowControls(false);
    }, 4000);
  }, []);

  useEffect(() => {
    bumpControls();
    return () => {
      if (hideTimerRef.current) {
        window.clearTimeout(hideTimerRef.current);
      }
    };
  }, [bumpControls]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be restricted by embed sandbox
    }
  };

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

  const announcement = bar?.configuration.tvAnnouncement?.trim() || '';
  const hasYouTubeVideo = Boolean(currentTrack?.source === 'youtube' && currentTrack?.youtubeVideoId);
  const isLocalAudioStage = Boolean(currentTrack && !hasYouTubeVideo);
  const isTvPlaying = Boolean(
    currentTrack && currentTrack.status === 'playing' && !bar?.configuration.globalPaused
  );
  const hasVisiblePromos = Boolean(promos?.enabled && promos.items.length > 0);
  const hasActiveMessage = Boolean(
    (showDedications && currentTrack?.dedication) || announcement
  );

  const localStageSlides = useMemo(() => {
    if (!isLocalAudioStage) return [] as Array<'artwork' | 'promos' | 'message'>;
    const slides: Array<'artwork' | 'promos' | 'message'> = ['artwork'];
    if (hasVisiblePromos) slides.push('promos');
    if (hasActiveMessage) slides.push('message');
    return slides;
  }, [isLocalAudioStage, hasVisiblePromos, hasActiveMessage]);

  const [localSlideIdx, setLocalSlideIdx] = useState(0);

  useEffect(() => {
    setLocalSlideIdx(0);
  }, [currentTrack?.id, localStageSlides.length]);

  useEffect(() => {
    if (!isLocalAudioStage || localStageSlides.length <= 1) return;
    const timer = window.setInterval(() => {
      setLocalSlideIdx((prev) => (prev + 1) % localStageSlides.length);
    }, 8000);
    return () => window.clearInterval(timer);
  }, [isLocalAudioStage, localStageSlides.length]);

  const activeLocalSlide = localStageSlides[localSlideIdx % Math.max(1, localStageSlides.length)] || 'artwork';

  // Local / Ambient audio loading & playback on TV when TV sound is active
  useEffect(() => {
    const audio = tvAudioRef.current;
    const clearAudio = () => {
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

    if (!currentTrack || !isLocalAudioStage || !currentTrack.localTrackId || pairingMode) {
      clearAudio();
      setLocalAudioSourceStatus('none');
      setNeedsLocalAudioUnlock(false);
      return;
    }

    const trackKey = `${barId}:${currentTrack.id}:${currentTrack.localTrackId}`;
    if (tvLoadedTrackKeyRef.current === trackKey) return;

    tvLoadedTrackKeyRef.current = trackKey;
    setLocalAudioSourceStatus('loading');
    setNeedsLocalAudioUnlock(false);

    let cancelled = false;
    void getLocalAudioRecord(currentTrack.localTrackId).then((rec) => {
      if (cancelled || tvLoadedTrackKeyRef.current !== trackKey || !audio) return;
      if (tvObjectUrlRef.current) {
        URL.revokeObjectURL(tvObjectUrlRef.current);
        tvObjectUrlRef.current = null;
      }

      if (rec) {
        const objUrl = URL.createObjectURL(rec.blob);
        tvObjectUrlRef.current = objUrl;
        audio.src = objUrl;
      } else {
        audio.src = `/api/local-audio/${encodeURIComponent(barId)}/${encodeURIComponent(
          currentTrack.localTrackId!
        )}`;
      }
      audio.load();
    });

    return () => {
      cancelled = true;
    };
  }, [barId, currentTrack, isLocalAudioStage, pairingMode]);

  useEffect(() => {
    const audio = tvAudioRef.current;
    if (!audio || !isLocalAudioStage || localAudioSourceStatus !== 'ready') return;

    audio.volume = Math.max(0, Math.min(1, (bar?.configuration.volume ?? 80) / 100));
    audio.muted = tvMuted;

    if (isTvPlaying && !tvMuted) {
      if (audio.paused) {
        void audio.play().then(
          () => setNeedsLocalAudioUnlock(false),
          () => setNeedsLocalAudioUnlock(true)
        );
      }
    } else if (!audio.paused) {
      audio.pause();
      if (tvMuted) setNeedsLocalAudioUnlock(false);
    }
  }, [isLocalAudioStage, localAudioSourceStatus, isTvPlaying, tvMuted, bar?.configuration.volume]);

  useEffect(() => {
    return () => {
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
      if (!next && isLocalAudioStage && tvAudioRef.current && localAudioSourceStatus === 'ready') {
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
  }, [isLocalAudioStage, localAudioSourceStatus]);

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
    return (
      <div className="relative flex min-h-screen flex-col justify-between bg-[#000000] p-6 text-zinc-100 sm:p-10">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div className="flex items-center gap-4">
            <BrandMark size="lg" />
            <div className="hidden h-8 w-px bg-white/15 sm:block" aria-hidden="true" />
            <div>
              <p className="font-display text-xl font-bold text-white sm:text-2xl">
                Écran TV · Association par code
              </p>
              <p className="text-xs text-zinc-400">
                Mode Netflix / YouTube · En attente de la Régie DJ
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {isOperator && bar && !bar.suspended && (
              <button
                type="button"
                onClick={() => setPairingMode(false)}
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

        <main className="mx-auto my-8 w-full max-w-xl rounded-3xl border border-white/10 bg-[#0A0A0C] p-6 text-center sm:p-10">
          <div className="inline-flex items-center gap-2 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
            <Link2 className="h-3.5 w-3.5" />
            <span>Code TV temporaire</span>
          </div>

          <h1 className="mt-4 font-display text-2xl font-extrabold text-white sm:text-3xl">
            Associer cet écran TV à votre salle
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-zinc-400">
            Sur votre ordinateur ou téléphone, ouvrez <strong className="text-zinc-200">Régie DJ → Technique & Réglages</strong> (ou <strong className="text-zinc-200">Écran TV</strong>) puis saisissez ces 6 chiffres :
          </p>

          <div className="mt-6 rounded-2xl border-2 border-amber-400/60 bg-black px-6 py-7 shadow-[0_0_32px_rgba(251,191,36,0.12)]">
            <p className="font-mono text-5xl font-black tracking-[0.22em] text-amber-300 sm:text-6xl tabular-nums">
              {pairingBusy ? '··· ···' : formattedCode}
            </p>
            <p className="mt-3 text-xs text-zinc-400">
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

          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={() => setPairingNonce((n) => n + 1)}
              disabled={pairingBusy}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-2 text-xs font-semibold text-white hover:bg-white/10 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5 text-amber-300" />
              <span>Nouveau code</span>
            </button>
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
      className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-[#000000] p-6 text-zinc-100 lg:p-10"
    >
      {/* Hidden audio element for synced local/ambient playback on TV */}
      <audio
        ref={tvAudioRef}
        playsInline
        onLoadedMetadata={(e) => {
          const audio = e.currentTarget;
          const targetStart = safeStartAtSecRef.current;
          if (targetStart > 2 && Number.isFinite(audio.duration) && targetStart < audio.duration - 2) {
            audio.currentTime = targetStart;
          }
        }}
        onCanPlay={() => {
          setLocalAudioSourceStatus('ready');
        }}
        onError={(e) => {
          if (e.currentTarget.getAttribute('src') && tvLoadedTrackKeyRef.current) {
            setLocalAudioSourceStatus('unavailable');
          }
        }}
      />
      {/* Subtle lounge backdrop */}
      <div className="pointer-events-none absolute inset-0 opacity-20">
        <img
          src={loungeBackdrop}
          alt=""
          referrerPolicy="no-referrer"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#000000] via-[#000000]/85 to-[#000000]" />
      </div>

      {/* Live Floating Reactions & Crowd Hype Overlay */}
      {(liveReactions.length > 0 || isRoomOnFire) && (
        <div
          aria-live="off"
          className="pointer-events-none fixed bottom-24 right-8 z-30 flex flex-col-reverse items-end gap-2"
        >
          <AnimatePresence>
            {isRoomOnFire && (
              <motion.div
                key="hype-meter"
                initial={prefersReducedMotion ? {opacity: 0} : {opacity: 0, scale: 0.9}}
                animate={prefersReducedMotion ? {opacity: 1} : {opacity: 1, scale: 1}}
                exit={prefersReducedMotion ? {opacity: 0} : {opacity: 0, scale: 0.9}}
                transition={{duration: 0.3}}
                className="flex items-center gap-2 rounded-2xl border border-red-500/70 bg-red-950/90 px-4 py-2 text-xs font-bold uppercase tracking-wider text-white shadow-2xl backdrop-blur-md"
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
                  initial={prefersReducedMotion ? {opacity: 0} : {opacity: 0, y: 24, scale: 0.9}}
                  animate={prefersReducedMotion ? {opacity: 1} : {opacity: 1, y: 0, scale: 1}}
                  exit={prefersReducedMotion ? {opacity: 0} : {opacity: 0, y: -16, scale: 0.92}}
                  transition={{duration: 0.35}}
                  className="flex items-center gap-2 rounded-2xl border border-red-500/35 bg-black/85 px-4 py-2 shadow-xl backdrop-blur-md"
                >
                  <span className="text-xl" aria-hidden="true">
                    {meta.emoji}
                  </span>
                  <span className="text-xs font-semibold text-white">{rx.clientName}</span>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {/* Top TV Header */}
      <header className="relative z-10 flex items-center justify-between gap-6 border-b border-white/10 pb-5">
        <div className="flex items-center gap-4">
          <BrandMark size="lg" />
          <div className="hidden h-10 w-px bg-white/15 sm:block" aria-hidden="true" />
          <div>
            <p className="font-display text-2xl font-bold tracking-tight text-white lg:text-3xl">
              {bar.name}
            </p>
            <p className="text-sm text-red-400">
              {syncConnected ? 'File synchronisée en direct' : 'Connexion...'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <div className="hidden items-center gap-2 font-mono text-sm text-zinc-300 tabular-nums sm:flex">
            <Users className="h-4 w-4 text-red-400" />
            <span>{bar.publicState.connectedClientsCount} connectés</span>
          </div>

          {/* Always-visible TV Audio control pill so the user never loses the unmute control */}
          {currentTrack && (
            <button
              type="button"
              onClick={handleToggleTvMute}
              className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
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
                  ? 'Cliquer pour activer le son TV'
                  : tvMuted
                  ? sameBrowserRegieActive
                    ? 'Son Régie · Activer sur TV'
                    : 'Son TV coupé · Activer'
                  : isLocalAudioStage && localAudioSourceStatus === 'unavailable'
                  ? 'Son via Régie DJ'
                  : 'Son TV actif'}
              </span>
            </button>
          )}

          <div
            className={`flex flex-wrap items-center gap-3 transition-opacity duration-300 ${
              showControls ? 'opacity-100' : 'pointer-events-none opacity-0'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                const next = !showDedications;
                setShowDedications(next);
                setTvShowDedications(barId, next);
              }}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-white/15 bg-[#0A0A0C] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/10 whitespace-nowrap cursor-pointer"
            >
              <MessageSquareQuote className="h-4 w-4 text-red-400" />
              <span>{showDedications ? 'Dédicaces : ON' : 'Dédicaces : OFF'}</span>
            </button>
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-white/15 bg-[#0A0A0C] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/10 whitespace-nowrap cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4 text-red-400" />
              ) : (
                <Maximize2 className="h-4 w-4 text-red-400" />
              )}
              <span>{isFullscreen ? 'Réduire' : 'Plein écran'}</span>
            </button>
            <button
              type="button"
              onClick={() => setPairingMode(true)}
              title="Afficher le code à 6 chiffres pour lier cette TV à une salle"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-amber-400/35 bg-amber-950/25 px-3.5 py-2 text-xs font-medium text-amber-200 hover:border-amber-400/60 hover:text-white whitespace-nowrap cursor-pointer"
            >
              <Link2 className="h-4 w-4 text-amber-300" />
              <span>Code TV / Changer de salle</span>
            </button>
            <button
              type="button"
              onClick={handleExit}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:border-red-500/40 hover:bg-white/10 hover:text-white whitespace-nowrap cursor-pointer"
            >
              {resolvedExitMode !== 'hub' && <ArrowLeft className="h-3.5 w-3.5 text-red-400" />}
              <span>{exitButtonLabel}</span>
            </button>
          </div>
        </div>
      </header>

      {announcement && (
        <div className="relative z-10 mt-4 flex items-center gap-3 rounded-2xl border border-red-500/40 bg-red-950/35 px-5 py-3.5 text-base font-medium text-white shadow-lg">
          <Megaphone className="h-5 w-5 shrink-0 text-red-400" />
          <p className="leading-snug">{announcement}</p>
        </div>
      )}

      {anonymousBlocked && !user && (
        <div className="relative z-10 mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-red-500/30 bg-[#0A0A0C]/90 px-5 py-3 text-sm text-red-200">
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

      {/* Main TV Grid */}
      <main className="relative z-10 my-5 grid flex-1 items-stretch gap-6 lg:grid-cols-12">
        {/* Now Playing Stage */}
        <section className="flex flex-col justify-between rounded-3xl border border-white/10 bg-[#0A0A0C]/90 p-7 shadow-2xl lg:col-span-8">
          {currentTrack ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-4 text-sm text-zinc-300">
                <div className="flex items-center gap-3">
                  <LiveVisualizer isPlaying={isTvPlaying} barCount={5} variant="badge" />
                  <span className="font-semibold text-red-400">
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
                <div className="text-base font-medium text-white">
                  Choisi par <span className="text-red-400">{currentTrack.clientName}</span>
                  {currentTrack.tableLabel ? (
                    <span className="text-zinc-300"> · {currentTrack.tableLabel}</span>
                  ) : null}
                </div>
              </div>

              {isLocalAudioStage && needsLocalAudioUnlock && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/45 bg-amber-950/35 px-4 py-3 text-xs text-amber-100">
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

              <div className="my-4 flex flex-1 flex-col justify-center">
                {hasYouTubeVideo && currentTrack.youtubeVideoId ? (
                  <div className="flex flex-1 flex-col items-center justify-center gap-8 lg:flex-row">
                    <YouTubePlayer
                      videoId={currentTrack.youtubeVideoId}
                      isPlaying={isTvPlaying}
                      volume={bar.configuration.volume}
                      muted={tvMuted}
                      startAtSec={safeStartAtSec}
                      onRequestUnmute={handleUnlockTvAudio}
                      className="aspect-video w-full max-w-xl shadow-2xl"
                    />

                    <div className="min-w-0 flex-1 text-center lg:text-left">
                      <h1 className="font-display text-3xl font-bold leading-tight text-white lg:text-5xl">
                        {currentTrack.title}
                      </h1>
                      <p className="mt-3 text-xl text-zinc-300 lg:text-2xl">{currentTrack.artist}</p>

                      <div className="mt-4 flex items-center justify-center gap-3 lg:justify-start">
                        <LiveVisualizer isPlaying={isTvPlaying} barCount={12} variant="stage" />
                      </div>

                      {showDedications && currentTrack.dedication && (
                        <div className="mt-5 flex items-start justify-center gap-3.5 rounded-2xl border border-red-500/50 bg-gradient-to-r from-red-950/60 to-black/90 px-5 py-4 text-left shadow-lg lg:justify-start">
                          <MessageSquareQuote className="mt-0.5 h-6 w-6 shrink-0 text-red-400" />
                          <div className="min-w-0">
                            <p className="text-xs font-bold uppercase tracking-wider text-red-300">
                              Dédicace en salle · {currentTrack.clientName}
                              {currentTrack.tableLabel ? ` (${currentTrack.tableLabel})` : ''}
                            </p>
                            <p className="mt-1 text-lg font-semibold leading-snug text-white lg:text-xl">
                              « {currentTrack.dedication} »
                            </p>
                          </div>
                        </div>
                      )}

                      <div className="mt-7">
                        <div className="flex items-baseline justify-between font-mono tabular-nums">
                          <span className="text-4xl font-bold text-red-400 lg:text-5xl">
                            {formatDuration(remainingSec)}
                          </span>
                          <span className="text-sm text-zinc-400">
                            {formatDuration(elapsedSec)} / {formatDuration(maxDurationSec)}
                          </span>
                        </div>
                        <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full bg-red-600 transition-all duration-500"
                            style={{width: `${progressPct}%`}}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-1 flex-col justify-between gap-6">
                    <AnimatePresence mode="wait">
                      {activeLocalSlide === 'artwork' && (
                        <motion.div
                          key="stage-artwork"
                          initial={prefersReducedMotion ? {opacity: 0} : {opacity: 0, y: 12}}
                          animate={prefersReducedMotion ? {opacity: 1} : {opacity: 1, y: 0}}
                          exit={prefersReducedMotion ? {opacity: 0} : {opacity: 0, y: -12}}
                          transition={{duration: 0.4}}
                          className="flex flex-1 flex-col items-center justify-center gap-8 lg:flex-row"
                        >
                          <div className="relative shrink-0">
                            <div
                              aria-hidden="true"
                              className={`pointer-events-none absolute -inset-6 rounded-3xl bg-red-600/30 blur-2xl transition-opacity duration-500 ${
                                isTvPlaying ? 'opacity-90' : 'opacity-35'
                              }`}
                            />
                            <TrackArtwork
                              title={currentTrack.title}
                              artist={currentTrack.artist}
                              size="xl"
                              isPlaying={isTvPlaying}
                              className="relative shadow-2xl"
                            />
                            <div
                              aria-hidden="true"
                              className="absolute bottom-3 right-3 flex items-end rounded-xl border border-red-500/45 bg-black/85 px-2.5 py-2 backdrop-blur-sm"
                            >
                              <LiveVisualizer isPlaying={isTvPlaying} barCount={6} variant="badge" />
                            </div>
                          </div>

                          <div className="min-w-0 flex-1 text-center lg:text-left">
                            <h1 className="font-display text-3xl font-bold leading-tight text-white lg:text-5xl">
                              {currentTrack.title}
                            </h1>
                            <p className="mt-3 text-xl text-zinc-300 lg:text-2xl">
                              {currentTrack.artist}
                            </p>

                            <div className="mt-5 flex items-center justify-center gap-3 lg:justify-start">
                              <LiveVisualizer isPlaying={isTvPlaying} barCount={14} variant="stage" />
                            </div>

                            {showDedications && currentTrack.dedication && (
                              <div className="mt-5 flex items-start justify-center gap-3.5 rounded-2xl border border-red-500/50 bg-gradient-to-r from-red-950/60 to-black/90 px-5 py-4 text-left shadow-lg lg:justify-start">
                                <MessageSquareQuote className="mt-0.5 h-6 w-6 shrink-0 text-red-400" />
                                <div className="min-w-0">
                                  <p className="text-xs font-bold uppercase tracking-wider text-red-300">
                                    Dédicace en salle · {currentTrack.clientName}
                                    {currentTrack.tableLabel ? ` (${currentTrack.tableLabel})` : ''}
                                  </p>
                                  <p className="mt-1 text-lg font-semibold leading-snug text-white lg:text-xl">
                                    « {currentTrack.dedication} »
                                  </p>
                                </div>
                              </div>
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
                                <h2 className="font-display text-2xl font-bold text-white lg:text-4xl">
                                  {promos.headline}
                                </h2>
                              </div>
                            </div>
                          </div>

                          <div className="mt-6 grid gap-3.5 sm:grid-cols-2">
                            {promos.items.slice(0, 6).map((promo) => (
                              <div
                                key={promo.id}
                                className="flex items-center justify-between gap-4 rounded-2xl border border-white/15 bg-black/85 px-5 py-4 shadow-lg"
                              >
                                <div className="min-w-0">
                                  <p className="truncate font-display text-lg font-bold text-white lg:text-xl">
                                    {promo.title}
                                  </p>
                                  {promo.note && (
                                    <p className="mt-0.5 truncate text-xs text-zinc-400">
                                      {promo.note}
                                    </p>
                                  )}
                                </div>
                                <span className="shrink-0 font-mono text-lg font-bold text-amber-300 tabular-nums lg:text-xl">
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
                          {showDedications && currentTrack.dedication && (
                            <div className="w-full rounded-3xl border border-red-500/45 bg-gradient-to-br from-red-950/65 via-black to-black px-7 py-7 shadow-2xl">
                              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-red-300">
                                <Sparkles className="h-4 w-4 text-amber-300" />
                                <span>
                                  Dédicace en direct · {currentTrack.clientName}
                                  {currentTrack.tableLabel ? ` · ${currentTrack.tableLabel}` : ''}
                                </span>
                              </div>
                              <p className="mt-4 font-display text-2xl font-extrabold leading-snug text-white lg:text-4xl">
                                « {currentTrack.dedication} »
                              </p>
                            </div>
                          )}

                          {announcement && (
                            <div className="w-full rounded-2xl border border-amber-500/40 bg-amber-950/25 px-6 py-5 shadow-xl">
                              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-300">
                                <Megaphone className="h-4 w-4" />
                                <span>Message de la salle · {bar.name}</span>
                              </div>
                              <p className="mt-2 font-display text-xl font-bold text-white lg:text-3xl">
                                {announcement}
                              </p>
                            </div>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Persistent Now-Playing & Countdown Strip + Stage Switcher */}
                    <div className="rounded-2xl border border-white/10 bg-black/75 px-5 py-4">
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
                              <p className="truncate font-display text-base font-bold text-white lg:text-lg">
                                {currentTrack.title}
                              </p>
                              <p className="truncate text-xs text-zinc-400">
                                {currentTrack.artist} · {currentTrack.clientName}
                                {currentTrack.tableLabel ? ` (${currentTrack.tableLabel})` : ''}
                              </p>
                            </div>
                          </div>
                          <LiveVisualizer isPlaying={isTvPlaying} barCount={8} variant="badge" />
                        </div>
                      )}

                      <div className="flex items-baseline justify-between font-mono tabular-nums">
                        <div className="flex items-center gap-3">
                          <span className="text-3xl font-bold text-red-400 lg:text-4xl">
                            {formatDuration(remainingSec)}
                          </span>
                          {activeLocalSlide === 'artwork' && (
                            <LiveVisualizer isPlaying={isTvPlaying} barCount={6} variant="badge" />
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
                                    : 'Dédicace';
                                const isActive = idx === localSlideIdx % localStageSlides.length;
                                return (
                                  <button
                                    key={slideKey}
                                    type="button"
                                    onClick={() => setLocalSlideIdx(idx)}
                                    title={slideLabel}
                                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                                      isActive ? 'w-7 bg-red-500' : 'w-2.5 bg-white/20 hover:bg-white/40'
                                    }`}
                                  />
                                );
                              })}
                            </div>
                          )}
                          <span className="text-xs text-zinc-400 sm:text-sm">
                            {formatDuration(elapsedSec)} / {formatDuration(maxDurationSec)}
                          </span>
                        </div>
                      </div>
                      <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-red-600 transition-all duration-500"
                          style={{width: `${progressPct}%`}}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Active Musical Duel Live Scoreboard */}
              {duel?.active && (
                <div className="mt-2 rounded-2xl border border-red-500/35 bg-black/85 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-sm font-bold text-white">
                      <Flame className="h-4 w-4 text-red-400" />
                      <span>DUEL EN SALLE : {duel.question}</span>
                    </div>
                    <span className="font-mono text-xs text-zinc-400 tabular-nums">
                      {totalDuelVotes} vote{totalDuelVotes > 1 ? 's' : ''} · Votez sur votre téléphone
                    </span>
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-white/10 bg-[#0A0A0C] px-3.5 py-2.5">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="truncate text-white">A · {duel.optionA.title}</span>
                        <span className="ml-2 font-mono text-red-400 tabular-nums">{pctA}%</span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div className="h-full bg-red-600 transition-all" style={{width: `${pctA}%`}} />
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-[#0A0A0C] px-3.5 py-2.5">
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
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
              <div className="relative flex items-center justify-center">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-6 rounded-full bg-red-600/20 blur-2xl"
                />
                <div className="relative flex h-24 w-24 items-center justify-center rounded-full border border-red-500/35 bg-black/80 shadow-[0_0_32px_rgba(239,68,68,0.2)]">
                  <Disc3
                    className="h-14 w-14 text-red-400 animate-spin"
                    style={{animationDuration: '10s'}}
                  />
                </div>
              </div>
              <div className="mt-6 flex justify-center">
                <LiveVisualizer isPlaying={false} barCount={10} variant="idle" />
              </div>
              <h1 className="mt-5 font-display text-3xl font-bold text-white lg:text-4xl">
                Prêt pour votre sélection musicale
              </h1>
              <p className="mt-3 max-w-md text-lg text-zinc-300">
                Scannez le QR Code à droite avec votre téléphone pour ajouter votre morceau à la file d’attente, ou lancez la lecture depuis la Régie DJ.
              </p>
            </div>
          )}
        </section>

        {/* Right Panel: Up Next 3 + Permanent QR */}
        <aside className="flex flex-col justify-between gap-6 lg:col-span-4">
          <div className="flex-1 rounded-3xl border border-white/10 bg-[#0A0A0C]/90 p-6">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-white">
                3 prochains passages
              </h2>
              {nextThree.length > 0 && currentTrack?.status === 'playing' && (
                <span className="font-mono text-xs font-semibold text-red-400 tabular-nums">
                  À suivre dans {formatDuration(remainingSec)}
                </span>
              )}
            </div>
            {nextThree.length === 0 ? (
              <div className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 py-10 text-center text-sm text-zinc-400">
                <Music2 className="h-7 w-7 text-zinc-500" />
                <p className="mt-2">Aucun passage en attente. À vous de jouer.</p>
              </div>
            ) : (
              <div className="mt-4 divide-y divide-white/10">
                {nextThree.map((item, idx) => (
                  <div key={item.id} className="flex items-center gap-4 py-4">
                    <span className="font-mono text-2xl font-bold text-red-400 tabular-nums">
                      0{idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate font-display text-base font-semibold text-white">
                          {item.title}
                        </p>
                        {item.isPriority && (
                          <span title="Priorité VIP" className="inline-flex shrink-0">
                            <Ticket className="h-4 w-4 text-amber-400" />
                          </span>
                        )}
                      </div>
                      <p className="truncate text-sm text-zinc-400">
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
          <div className="flex items-center gap-5 rounded-3xl border border-red-600/35 bg-black p-6">
            <div className="shrink-0 rounded-2xl bg-white p-3">
              <QRCodeSVG
                value={clientUrl}
                size={132}
                bgColor="#FFFFFF"
                fgColor="#000000"
                level="M"
              />
            </div>
            <div>
              <BrandMark size="sm" className="mb-2" />
              <h3 className="font-display text-xl font-bold text-white">
                Scannez · Choisissez · Dédicacez
              </h3>
              <p className="mt-1.5 text-sm leading-snug text-zinc-300">
                1 morceau à la fois · {Math.round(bar.configuration.maxTrackDurationSec / 60)} min max par passage
              </p>
              <p className="mt-2 text-[11px] text-zinc-500">
                Propulsé par RL-Services Inc
              </p>
            </div>
          </div>
        </aside>
      </main>

      {/* Discreet Venue Promos Strip on TV */}
      {promos?.enabled && promos.items.length > 0 && (
        <footer className="relative z-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0A0A0C]/90 px-5 py-3 text-xs">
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
