import {
  AlertTriangle,
  Disc3,
  Heart,
  Maximize2,
  Megaphone,
  MessageSquareQuote,
  Minimize2,
  Music2,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {QRCodeSVG} from 'qrcode.react';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {BrandMark} from '../components/BrandMark';
import {SessionClosedScene} from '../components/SessionClosedScene';
import {YouTubePlayer} from '../components/YouTubePlayer';
import {useAuthSession} from '../hooks/useAuthSession';
import {useBarPublicSync} from '../hooks/useBarSync';
import {computeElapsedSec, DEFAULT_VENUE_SLUG, formatDuration} from '../services/mizikiEngine';

interface TvScreenViewProps {
  barId: string;
  onExit: () => void;
}

export const TvScreenView: React.FC<TvScreenViewProps> = ({barId, onExit}) => {
  const {user, authReady, anonymousBlocked, authError, signInGoogle} = useAuthSession(true);
  const {bar, barLoading, barNotFound, queue, syncConnected} = useBarPublicSync(
    barId,
    user?.uid || null,
    authReady
  );
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [tvMuted, setTvMuted] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(() => Boolean(document.fullscreenElement));
  const [showControls, setShowControls] = useState(true);
  const hideTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(id);
  }, []);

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

  if (barLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#000000] text-zinc-300">
        Chargement de l’écran TV...
      </div>
    );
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

      {/* Top TV Header */}
      <header className="relative z-10 flex items-center justify-between gap-6 border-b border-white/10 pb-5">
        <div className="flex items-center gap-4">
          <BrandMark size="lg" />
          <div className="h-10 w-px bg-white/15 hidden sm:block" aria-hidden="true" />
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
          <div className="hidden items-center gap-2 text-sm text-zinc-300 sm:flex font-mono tabular-nums">
            <Users className="h-4 w-4 text-red-400" />
            <span>{bar.publicState.connectedClientsCount} connectés</span>
          </div>
          <div
            className={`flex items-center gap-3 transition-opacity duration-300 ${
              showControls ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          >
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
      <main className="relative z-10 my-6 grid flex-1 items-stretch gap-8 lg:grid-cols-12">
        {/* Now Playing Stage */}
        <section className="flex flex-col justify-between rounded-3xl border border-white/10 bg-[#0A0A0C]/90 p-8 shadow-2xl lg:col-span-8">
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

              <div className="my-6 flex flex-1 flex-col items-center justify-center gap-8 lg:flex-row">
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
                  <div className="relative h-64 w-64 shrink-0 overflow-hidden rounded-2xl border border-red-500/25 shadow-2xl lg:h-72 lg:w-72">
                    <img
                      src="/src/assets/images/vinyl_lounge_cover_1796374918858.jpg"
                      alt={currentTrack.title}
                      referrerPolicy="no-referrer"
                      className={`h-full w-full object-cover ${
                        currentTrack.status === 'playing' ? 'scale-[1.02] transition-transform duration-700' : ''
                      }`}
                    />
                  </div>
                )}

                <div className="min-w-0 flex-1 text-center lg:text-left">
                  <h1 className="font-display text-3xl font-bold leading-tight text-white lg:text-5xl">
                    {currentTrack.title}
                  </h1>
                  <p className="mt-3 text-xl text-zinc-300 lg:text-2xl">{currentTrack.artist}</p>

                  {currentTrack.dedication && (
                    <div className="mt-5 flex items-start justify-center gap-3 rounded-2xl border border-red-500/35 bg-black/80 px-5 py-3.5 text-left lg:justify-start">
                      <MessageSquareQuote className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold tracking-wide text-red-400">
                          Dédicace de {currentTrack.clientName}
                        </p>
                        <p className="mt-0.5 text-base font-medium leading-snug text-white lg:text-lg">
                          « {currentTrack.dedication} »
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="mt-8">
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
            <h2 className="font-display text-lg font-semibold text-white">
              3 prochains passages
            </h2>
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
                      <p className="truncate font-display text-base font-semibold text-white">
                        {item.title}
                      </p>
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
                Scannez ou ouvrez le site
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
    </div>
  );
};
