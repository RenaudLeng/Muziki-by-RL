import {AlertCircle, ExternalLink, Volume2} from 'lucide-react';
import React, {useEffect, useRef, useState} from 'react';

interface YTPlayerInstance {
  loadVideoById: (videoId: string, startSeconds?: number) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  setVolume: (vol: number) => void;
  mute: () => void;
  unMute: () => void;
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
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const loadedVideoRef = useRef<string>('');
  const [ready, setReady] = useState(false);
  const [embedError, setEmbedError] = useState<string | null>(null);
  const [needsUserUnmute, setNeedsUserUnmute] = useState(false);

  const onEndedRef = useRef(onEnded);
  const onErrorRef = useRef(onErrorFallback);
  onEndedRef.current = onEnded;
  onErrorRef.current = onErrorFallback;

  useEffect(() => {
    let mounted = true;
    setEmbedError(null);
    setNeedsUserUnmute(false);

    void ensureYouTubeIframeAPI().then(() => {
      if (!mounted || !containerRef.current || !window.YT?.Player) return;
      if (playerRef.current) return;

      const targetDiv = document.createElement('div');
      targetDiv.className = 'w-full h-full';
      containerRef.current.innerHTML = '';
      containerRef.current.appendChild(targetDiv);

      playerRef.current = new window.YT.Player(targetDiv, {
        videoId,
        playerVars: {
          autoplay: isPlaying ? 1 : 0,
          controls: 1,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
          origin: window.location.origin,
          start: Math.max(0, Math.floor(startAtSec)),
        },
        events: {
          onReady: (event) => {
            if (!mounted) return;
            loadedVideoRef.current = videoId;
            setReady(true);
            if (muted) {
              event.target.mute();
            } else {
              event.target.unMute();
              event.target.setVolume(volume);
            }
            if (isPlaying) {
              event.target.playVideo();
            }
          },
          onStateChange: (event) => {
            if (!mounted) return;
            if (event.data === 0) {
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
      setEmbedError(null);
      player.loadVideoById(videoId, Math.max(0, Math.floor(startAtSec)));
    }
  }, [videoId, ready, startAtSec]);

  useEffect(() => {
    const player = playerRef.current;
    if (!ready || !player) return;
    if (isPlaying) {
      player.playVideo();
      const timer = setTimeout(() => {
        try {
          // If browser blocked unmuted autoplay, state stays -1 or 2
          const state = player.getPlayerState();
          if (state !== 1 && state !== 3 && !muted) {
            setNeedsUserUnmute(true);
          } else {
            setNeedsUserUnmute(false);
          }
        } catch {
          // Ignore iframe cross-origin read timing
        }
      }, 1200);
      return () => clearTimeout(timer);
    } else {
      player.pauseVideo();
    }
  }, [isPlaying, ready, muted, videoId]);

  useEffect(() => {
    const player = playerRef.current;
    if (!ready || !player) return;
    if (muted) {
      player.mute();
    } else {
      player.unMute();
      player.setVolume(volume);
    }
  }, [volume, muted, ready]);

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
    if (muted) playerRef.current.mute();
    else playerRef.current.unMute();
    playerRef.current.playVideo();
    setNeedsUserUnmute(false);
  };

  return (
    <div className={`relative overflow-hidden rounded-xl border border-white/10 bg-black ${className}`}>
      <div ref={containerRef} className="h-full w-full" />

      {needsUserUnmute && !embedError && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <button
            type="button"
            onClick={handleManualPlay}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg hover:bg-red-500 cursor-pointer"
          >
            <Volume2 className="h-4 w-4" />
            <span>Activer la lecture vidéo YouTube</span>
          </button>
        </div>
      )}

      {embedError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#0A0A0C]/95 p-6 text-center">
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
