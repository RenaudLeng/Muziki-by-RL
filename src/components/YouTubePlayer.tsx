import {AlertCircle, ExternalLink, Volume2} from 'lucide-react';
import React, {useEffect, useRef, useState} from 'react';

interface YTPlayerInstance {
  loadVideoById: (videoId: string, startSeconds?: number) => void;
  cueVideoById?: (videoId: string, startSeconds?: number) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  setVolume: (vol: number) => void;
  mute: () => void;
  unMute: () => void;
  isMuted?: () => boolean;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  getPlayerState: () => number;
  destroy: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement | string,
        options: {
          videoId?: string;
          playerVars?: Record<string, number | string>;
          events?: {
            onReady?: (e: {target: YTPlayerInstance}) => void;
            onStateChange?: (e: {data: number; target: YTPlayerInstance}) => void;
            onError?: (e: {data: number}) => void;
          };
        }
      ) => YTPlayerInstance;
      PlayerState: {
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
        BUFFERING: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<void> | null = null;

function ensureYouTubeIframeAPI(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.YT?.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve) => {
    const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (prevCallback) prevCallback();
      resolve();
    };
    if (!existing) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      document.head.appendChild(tag);
    }
  });
  return ytApiPromise;
}

interface YouTubePlayerProps {
  videoId: string;
  isPlaying: boolean;
  volume: number;
  muted?: boolean;
  startAtSec?: number;
  onEnded?: () => void;
  onErrorFallback?: (reason: string) => void;
  onRequestUnmute?: () => void;
  className?: string;
}

export const YouTubePlayer: React.FC<YouTubePlayerProps> = ({
  videoId,
  isPlaying,
  volume,
  muted = false,
  startAtSec = 0,
  onEnded,
  onErrorFallback,
  onRequestUnmute,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const loadedVideoRef = useRef<string>('');
  const justLoadedAtRef = useRef<number>(0);
  const hasReachedPlayingRef = useRef<boolean>(false);
  const mutedFallbackRef = useRef<boolean>(false);
  const [ready, setReady] = useState(false);
  const [embedError, setEmbedError] = useState<string | null>(null);
  const [needsUserUnmute, setNeedsUserUnmute] = useState(false);
  const [mutedFallbackPlaying, setMutedFallbackPlaying] = useState(false);

  const onEndedRef = useRef(onEnded);
  const onErrorRef = useRef(onErrorFallback);
  const onRequestUnmuteRef = useRef(onRequestUnmute);
  const isPlayingRef = useRef(isPlaying);
  const mutedRef = useRef(muted);
  const volumeRef = useRef(volume);
  const startAtSecRef = useRef(startAtSec);

  onEndedRef.current = onEnded;
  onErrorRef.current = onErrorFallback;
  onRequestUnmuteRef.current = onRequestUnmute;
  isPlayingRef.current = isPlaying;
  mutedRef.current = muted;
  volumeRef.current = volume;
  startAtSecRef.current = startAtSec;
  mutedFallbackRef.current = mutedFallbackPlaying;

  useEffect(() => {
    let mounted = true;
    setEmbedError(null);
    setNeedsUserUnmute(false);
    mutedFallbackRef.current = false;
    setMutedFallbackPlaying(false);

    void ensureYouTubeIframeAPI().then(() => {
      if (!mounted || !containerRef.current || !window.YT?.Player) return;
      if (playerRef.current) return;

      const targetDiv = document.createElement('div');
      targetDiv.className = 'w-full h-full';
      containerRef.current.innerHTML = '';
      containerRef.current.appendChild(targetDiv);

      const initialStart = Math.max(0, Math.floor(startAtSecRef.current));
      loadedVideoRef.current = videoId;
      justLoadedAtRef.current = Date.now();
      hasReachedPlayingRef.current = false;

      playerRef.current = new window.YT.Player(targetDiv, {
        videoId,
        playerVars: {
          autoplay: isPlayingRef.current ? 1 : 0,
          controls: 1,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
          origin: window.location.origin,
          start: initialStart,
        },
        events: {
          onReady: (event) => {
            if (!mounted) return;
            loadedVideoRef.current = videoId;
            justLoadedAtRef.current = Date.now();
            setReady(true);
            if (mutedRef.current) {
              event.target.mute();
            } else {
              event.target.unMute();
              event.target.setVolume(volumeRef.current);
            }
            if (isPlayingRef.current) {
              event.target.playVideo();
            } else {
              event.target.pauseVideo();
            }
          },
          onStateChange: (event) => {
            if (!mounted) return;
            if (event.data === 1) {
              hasReachedPlayingRef.current = true;
              if (!mutedFallbackRef.current) {
                setNeedsUserUnmute(false);
              }
            } else if (event.data === 0) {
              const elapsedSinceLoad = Date.now() - justLoadedAtRef.current;
              if (!isPlayingRef.current) return;
              if (!hasReachedPlayingRef.current && elapsedSinceLoad < 1800) {
                return;
              }
              onEndedRef.current?.();
            }
          },
          onError: (event) => {
            if (!mounted) return;
            let msg = 'Vidéo YouTube indisponible.';
            if (event.data === 101 || event.data === 150) {
              msg = 'Le propriétaire de cette vidéo interdit la lecture intégrée.';
            } else if (event.data === 100) {
              msg = 'Cette vidéo a été supprimée ou rendue privée.';
            }
            setEmbedError(msg);
            onErrorRef.current?.(msg);
          },
        },
      });
    });

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const player = playerRef.current;
    if (!ready || !player) return;

    if (loadedVideoRef.current !== videoId) {
      loadedVideoRef.current = videoId;
      justLoadedAtRef.current = Date.now();
      hasReachedPlayingRef.current = false;
      setEmbedError(null);
      setNeedsUserUnmute(false);
      setMutedFallbackPlaying(false);

      const safeStart = Math.max(0, Math.floor(startAtSecRef.current));
      if (isPlayingRef.current) {
        player.loadVideoById(videoId, safeStart);
      } else if (player.cueVideoById) {
        player.cueVideoById(videoId, safeStart);
      } else {
        player.loadVideoById(videoId, safeStart);
        player.pauseVideo();
      }
    }
  }, [videoId, ready]);

  useEffect(() => {
    const player = playerRef.current;
    if (!ready || !player) return;

    if (isPlaying) {
      const elapsedSinceLoad = Date.now() - justLoadedAtRef.current;
      if (elapsedSinceLoad >= 250) {
        player.playVideo();
      }

      const timer = setTimeout(() => {
        try {
          const state = player.getPlayerState();
          // Browser blocked unmuted autoplay (state -1 unstarted or 2 paused):
          // Fall back to muted autoplay so the video plays visually, and show unmute CTA.
          if (state !== 1 && state !== 3) {
            if (!muted) {
              player.mute();
              player.playVideo();
              setMutedFallbackPlaying(true);
            }
            setNeedsUserUnmute(true);
          } else {
            setNeedsUserUnmute(false);
          }
        } catch {
          // Ignore iframe cross-origin read timing
        }
      }, 1400);
      return () => clearTimeout(timer);
    } else {
      player.pauseVideo();
      setNeedsUserUnmute(false);
    }
  }, [isPlaying, ready, muted, videoId]);

  useEffect(() => {
    const player = playerRef.current;
    if (!ready || !player) return;
    if (muted) {
      player.mute();
      setMutedFallbackPlaying(false);
      setNeedsUserUnmute(false);
    } else if (!mutedFallbackPlaying) {
      player.unMute();
      player.setVolume(volume);
    }
  }, [volume, muted, ready, mutedFallbackPlaying]);

  useEffect(() => {
    return () => {
      try {
        playerRef.current?.destroy();
      } catch {
        // Ignore cleanup errors
      }
      playerRef.current = null;
    };
  }, []);

  const handleManualPlay = () => {
    if (!playerRef.current) return;
    setMutedFallbackPlaying(false);
    setNeedsUserUnmute(false);
    playerRef.current.unMute();
    playerRef.current.setVolume(volume);
    playerRef.current.playVideo();
    if (muted) {
      onRequestUnmuteRef.current?.();
    }
  };

  return (
    <div className={`relative overflow-hidden rounded-xl border border-white/10 bg-black ${className}`}>
      <div className="relative h-0 w-full" style={{paddingBottom: '56.25%'}}>
        <div
          ref={containerRef}
          className="absolute top-0 right-0 bottom-0 left-0 h-full w-full"
        />
      </div>

      {needsUserUnmute && !embedError && (
        <div
          className={`absolute left-0 right-0 z-20 flex justify-center p-4 ${
            mutedFallbackPlaying
              ? 'bottom-3 bg-gradient-to-t from-black/80 via-black/35 to-transparent'
              : 'top-0 bottom-0 items-center bg-black/70 backdrop-blur-sm'
          }`}
        >
          <button
            type="button"
            onClick={handleManualPlay}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xl hover:bg-red-500 cursor-pointer"
          >
            <Volume2 className="h-4 w-4" />
            <span>
              {mutedFallbackPlaying
                ? 'Activer le son YouTube sur la TV'
                : 'Activer la lecture vidéo YouTube'}
            </span>
          </button>
        </div>
      )}

      {embedError && (
        <div className="absolute top-0 right-0 bottom-0 left-0 flex flex-col items-center justify-center gap-3 bg-[#0A0A0C]/95 p-6 text-center">
          <AlertCircle className="h-8 w-8 text-red-500" />
          <p className="text-sm font-medium text-white">{embedError}</p>
          <a
            href={`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-red-300 hover:bg-white/10"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Ouvrir sur YouTube</span>
          </a>
        </div>
      )}
    </div>
  );
};
