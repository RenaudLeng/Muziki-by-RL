import {
  AlertTriangle,
  Disc3,
  Flame,
  Heart,
  Maximize2,
  Megaphone,
  MessageSquareQuote,
  Minimize2,
  Music2,
  Tag,
  Ticket,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {QRCodeSVG} from 'qrcode.react';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {BrandMark} from '../components/BrandMark';
import {SessionClosedScene} from '../components/SessionClosedScene';
import {TrackArtwork} from '../components/TrackArtwork';
import {VenueLoadingScreen} from '../components/VenueLoadingScreen';
import {YouTubePlayer} from '../components/YouTubePlayer';
import {useAuthSession} from '../hooks/useAuthSession';
import {useBarPublicSync} from '../hooks/useBarSync';
import {useWakeLock} from '../hooks/useWakeLock';
import {computeElapsedSec, DEFAULT_VENUE_SLUG, formatDuration} from '../services/mizikiEngine';
import {
  getTvShowDedications,
  REACTION_META,
  setTvShowDedications,
} from '../services/venueExtensionsService';

interface TvScreenViewProps {
  barId: string;
  onExit: () => void;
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

export const TvScreenView: React.FC<TvScreenViewProps> = ({barId, onExit}) => {
  const {user, authReady, anonymousBlocked, authError, signInGoogle} = useAuthSession(true);
  const {
    bar,
    barLoading,
    barNotFound,
    queue,
    promos,
    duel,
    reactions,
    syncConnected,
  } = useBarPublicSync(barId, user?.uid || null, authReady);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [tvMuted, setTvMuted] = useState(true);
  const [showDedications, setShowDedications] = useState(() => getTvShowDedications(barId));
  const [isFullscreen, setIsFullscreen] = useState(() => Boolean(document.fullscreenElement));
  const [showControls, setShowControls] = useState(true);
  const hideTimerRef = useRef<number | null>(null);
  const prefersReducedMotion = useReducedMotion();

  useWakeLock(Boolean(bar && !bar.suspended));

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(id);
  }, []);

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
  const elapsedSec = computeElapsedSec(currentTrack, nowMs);
  const maxDurationSec = currentTrack?.maxDurationSec || bar?.configuration.maxTrackDurationSec || 180;
  const remainingSec = Math.max(0, maxDurationSec - elapsedSec);
  const progressPct = maxDurationSec > 0 ? Math.min(100, (elapsedSec / maxDurationSec) * 100) : 0;

  const clientUrl =
    barId === DEFAULT_VENUE_SLUG
      ? `${window.location.origin}/?mode=client`
      : `${window.location.origin}/?mode=client&bar=${encodeURIComponent(barId)}`;
  const nextThree = queue.slice(0, 3);

  const totalDuelVotes = (duel?.votesA || 0) + (duel?.votesB || 0);
  const pctA =
    totalDuelVotes > 0 ? Math.round(((duel?.votesA || 0) / totalDuelVotes) * 100) : 50;
  const pctB = totalDuelVotes > 0 ? 100 - pctA : 50;

  if (barLoading) {
    return <VenueLoadingScreen label="Chargement de l’écran TV..." />;
  }

  if (authReady && !user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#000000] p-8 text-center">
        <BrandMark size="lg" />
        <div className="mt-6 w-full max-w-md rounded-2xl border border-red-500/35 bg-[#0A0A0C] p-6 text-left">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
            <div>
              <h1 className="font-display text-lg font-bold text-white text-balance">
                Connexion requise pour l’écran TV
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-300">
                {anonymousBlocked
                  ? 'Activez l’authentification anonyme dans Firebase Console pour afficher la salle automatiquement, ou connectez un compte.'
                  : 'Connectez un compte pour afficher la file d’attente de la salle en direct.'}
              </p>
            </div>
          </div>
          {authError && (
            <p className="mt-3 rounded-xl border border-red-500/30 bg-red-950/30 px-3 py-2 text-xs text-red-200">
              {authError}
            </p>
          )}
          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={() => void signInGoogle()}
              className="min-h-[44px] flex-1 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-500 cursor-pointer"
            >
              Connecter un compte
            </button>
            <button
              type="button"
              onClick={onExit}
              className="min-h-[44px] rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-zinc-200 hover:bg-white/10 cursor-pointer"
            >
              Retour à l’accueil
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (barNotFound || !bar) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#000000] p-8 text-center">
        <BrandMark size="lg" />
        <SessionClosedScene variant="tv" />
        <h1 className="mt-5 font-display text-2xl font-bold text-white text-balance">
          Écran TV en attente d’activation
        </h1>
        <p className="mt-2 max-w-md text-sm text-zinc-400">
          Ouvrez d’abord votre établissement depuis l’Espace Gérant ou la Régie DJ pour afficher la salle en direct.
        </p>
        <button
          type="button"
          onClick={onExit}
          className="mt-6 min-h-[44px] rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-500 cursor-pointer"
        >
          Retour à l’accueil
        </button>
      </div>
    );
  }

  if (bar.suspended) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#000000] p-8 text-center">
        <BrandMark size="lg" />
        <AlertTriangle className="mt-6 h-12 w-12 text-red-400" />
        <h1 className="mt-4 font-display text-3xl font-bold text-white">
          Diffusion suspendue · {bar.name}
        </h1>
        <p className="mt-2 max-w-md text-sm text-zinc-400">
          Cet établissement a été temporairement suspendu par RL-Services Inc.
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

  const announcement = bar.configuration.tvAnnouncement?.trim() || '';

  return (
    <div
      onMouseMove={bumpControls}
      onTouchStart={bumpControls}
      onClick={bumpControls}
      className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-[#000000] p-6 text-zinc-100 lg:p-10"
    >
      {/* Subtle lounge backdrop */}
      <div className="pointer-events-none absolute inset-0 opacity-20">
        <img
          src="/src/assets/images/lounge_backdrop_1796374919440.jpg"
          alt=""
          referrerPolicy="no-referrer"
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

        <div className="flex items-center gap-4">
          <div className="hidden items-center gap-2 font-mono text-sm text-zinc-300 tabular-nums sm:flex">
            <Users className="h-4 w-4 text-red-400" />
            <span>{bar.publicState.connectedClientsCount} connectés</span>
          </div>
          <div
            className={`flex items-center gap-3 transition-opacity duration-300 ${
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
            {currentTrack?.source === 'youtube' && (
              <button
                type="button"
                onClick={() => setTvMuted((m) => !m)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-white/15 bg-[#0A0A0C] px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-white/10 whitespace-nowrap cursor-pointer"
              >
                {tvMuted ? (
                  <VolumeX className="h-4 w-4 text-red-400" />
                ) : (
                  <Volume2 className="h-4 w-4 text-red-400" />
                )}
                <span>{tvMuted ? 'Son TV coupé (enceinte Régie)' : 'Son TV actif'}</span>
              </button>
            )}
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
              onClick={onExit}
              className="min-h-[42px] rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-white/10 whitespace-nowrap cursor-pointer"
            >
              Quitter TV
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
                  <span className="font-semibold text-red-400">
                    {currentTrack.status === 'paused' ? 'EN PAUSE' : 'DIFFUSION EN COURS'}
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

              <div className="my-5 flex flex-1 flex-col items-center justify-center gap-8 lg:flex-row">
                {currentTrack.source === 'youtube' && currentTrack.youtubeVideoId ? (
                  <YouTubePlayer
                    videoId={currentTrack.youtubeVideoId}
                    isPlaying={currentTrack.status === 'playing' && !bar.configuration.globalPaused}
                    volume={bar.configuration.volume}
                    muted={tvMuted}
                    startAtSec={elapsedSec}
                    className="aspect-video w-full max-w-xl shadow-2xl"
                  />
                ) : (
                  <div className="relative shrink-0">
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute -inset-4 rounded-3xl bg-red-600/20 blur-2xl ${
                        currentTrack.status === 'playing' && !prefersReducedMotion
                          ? 'animate-pulse'
                          : 'opacity-40'
                      }`}
                    />
                    <TrackArtwork
                      title={currentTrack.title}
                      artist={currentTrack.artist}
                      size="xl"
                      isPlaying={currentTrack.status === 'playing' && !prefersReducedMotion}
                      className="relative shadow-2xl"
                    />
                    {currentTrack.status === 'playing' && !prefersReducedMotion && (
                      <div
                        aria-hidden="true"
                        className="absolute bottom-3 right-3 flex h-7 items-end gap-1 rounded-xl border border-red-500/40 bg-black/80 px-2.5 py-1.5 backdrop-blur-sm"
                      >
                        {[0.55, 0.95, 0.7, 0.85].map((peak, barIdx) => (
                          <motion.span
                            key={barIdx}
                            className="w-1 rounded-full bg-red-500"
                            animate={{height: ['25%', `${Math.round(peak * 100)}%`, '35%']}}
                            transition={{
                              duration: 0.7 + barIdx * 0.14,
                              repeat: Infinity,
                              repeatType: 'reverse',
                              ease: 'easeInOut',
                            }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="min-w-0 flex-1 text-center lg:text-left">
                  <h1 className="font-display text-3xl font-bold leading-tight text-white lg:text-5xl">
                    {currentTrack.title}
                  </h1>
                  <p className="mt-3 text-xl text-zinc-300 lg:text-2xl">{currentTrack.artist}</p>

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
              <Disc3 className="h-16 w-16 text-red-400/80" />
              <h1 className="mt-5 font-display text-3xl font-bold text-white lg:text-4xl">
                Prêt pour votre sélection musicale
              </h1>
              <p className="mt-3 max-w-md text-lg text-zinc-300">
                Scannez le QR Code à droite avec votre téléphone pour ajouter votre morceau à la file d’attente.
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
