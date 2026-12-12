import {Disc3} from 'lucide-react';
import React from 'react';

interface TrackArtworkProps {
  title?: string;
  artist?: string;
  genre?: string;
  thumbnailUrl?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'tv';
  isPlaying?: boolean;
  className?: string;
}

const GENRE_PALETTES: Array<{match: RegExp; bg: string; ring: string; accent: string}> = [
  {
    match: /ndombolo|rumba|congo/i,
    bg: 'from-red-950 via-zinc-950 to-black',
    ring: 'border-red-500/35',
    accent: 'text-red-400',
  },
  {
    match: /afro|amapiano|ntcham/i,
    bg: 'from-rose-950 via-neutral-950 to-black',
    ring: 'border-rose-500/35',
    accent: 'text-rose-400',
  },
  {
    match: /coup[eé]|d[eé]cal[eé]|bikutsi/i,
    bg: 'from-orange-950 via-zinc-950 to-black',
    ring: 'border-orange-500/30',
    accent: 'text-orange-300',
  },
  {
    match: /zouk|lounge|r&b|love/i,
    bg: 'from-zinc-900 via-red-950/50 to-black',
    ring: 'border-red-400/30',
    accent: 'text-red-300',
  },
  {
    match: /hip|rap|trap/i,
    bg: 'from-neutral-900 via-zinc-950 to-black',
    ring: 'border-white/20',
    accent: 'text-zinc-200',
  },
];

const FALLBACK_PALETTES = [
  {bg: 'from-red-950/90 via-zinc-950 to-black', ring: 'border-red-500/30', accent: 'text-red-400'},
  {bg: 'from-zinc-900 via-neutral-950 to-black', ring: 'border-white/15', accent: 'text-red-400'},
  {bg: 'from-rose-950/80 via-zinc-950 to-black', ring: 'border-rose-500/25', accent: 'text-rose-300'},
];

function getPalette(genre?: string, seedStr = '') {
  if (genre) {
    const found = GENRE_PALETTES.find((p) => p.match.test(genre));
    if (found) return found;
  }
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) | 0;
  }
  return FALLBACK_PALETTES[Math.abs(hash) % FALLBACK_PALETTES.length];
}

function getMonogram(title = '', artist = ''): string {
  const source = artist.trim() && artist.toLowerCase() !== 'artiste inconnu' ? artist : title;
  const words = source
    .replace(/[^a-zA-Z0-9\u00C0-\u017F\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  if (words.length === 1 && words[0].length >= 2) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return 'MZ';
}

const SIZE_CLASSES: Record<NonNullable<TrackArtworkProps['size']>, string> = {
  sm: 'h-11 w-11 rounded-lg',
  md: 'h-16 w-16 rounded-xl',
  lg: 'h-24 w-24 rounded-2xl',
  xl: 'h-60 w-60 rounded-2xl lg:h-72 lg:w-72',
  tv: 'h-40 w-40 rounded-3xl md:h-48 md:w-48 lg:h-60 lg:w-60 xl:h-72 xl:w-72',
};

export const TrackArtwork: React.FC<TrackArtworkProps> = ({
  title = '',
  artist = '',
  genre,
  thumbnailUrl,
  size = 'sm',
  isPlaying = false,
  className = '',
}) => {
  const sizeClass = SIZE_CLASSES[size];

  const safeThumbnailUrl = (() => {
    const trimmed = (thumbnailUrl || '').trim();
    if (!trimmed) return '';
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : '';
    } catch {
      return '';
    }
  })();

  if (safeThumbnailUrl) {
    return (
      <img
        src={safeThumbnailUrl}
        alt={title || 'Pochette'}
        referrerPolicy="no-referrer"
        className={`shrink-0 border border-white/10 object-cover ${sizeClass} ${className}`}
      />
    );
  }

  const hasTrackMetadata = Boolean(title.trim() || artist.trim());
  const palette = getPalette(genre, `${title}:${artist}`);
  const monogram = hasTrackMetadata ? getMonogram(title, artist) : 'RL';
  const isLarge = size === 'lg' || size === 'xl' || size === 'tv';

  return (
    <div
      aria-hidden="true"
      className={`relative flex shrink-0 select-none flex-col items-center justify-center overflow-hidden border bg-gradient-to-br ${
        hasTrackMetadata
          ? `${palette.bg} ${palette.ring}`
          : 'from-zinc-900 via-neutral-950 to-black border-white/15'
      } ${sizeClass} ${className}`}
    >
      <div
        className={`pointer-events-none absolute inset-0 ${
          hasTrackMetadata
            ? 'bg-[radial-gradient(circle_at_25%_20%,rgba(239,68,68,0.24),transparent_65%)]'
            : 'bg-[radial-gradient(circle_at_30%_20%,rgba(239,68,68,0.2),rgba(255,255,255,0.03)_45%,transparent_75%)]'
        }`}
      />
      {isLarge && (
        <>
          <div
            className={`rlm-disc-spin pointer-events-none absolute inset-2 rounded-full border border-white/12 bg-[repeating-radial-gradient(circle_at_center,rgba(255,255,255,0.07)_0px,rgba(255,255,255,0.07)_1px,transparent_1px,transparent_6px)] ${
              isPlaying ? 'opacity-75' : 'rlm-disc-paused opacity-45'
            }`}
          />
          <div
            className={`pointer-events-none absolute inset-0 bg-[conic-gradient(from_45deg_at_50%_50%,transparent_0deg,rgba(255,255,255,0.1)_28deg,transparent_64deg,rgba(239,68,68,0.14)_210deg,transparent_255deg)] transition-opacity duration-500 ${
              isPlaying ? 'opacity-100' : 'opacity-45'
            }`}
          />
          <div className="pointer-events-none absolute h-[54%] w-[54%] rounded-full border border-red-500/35 bg-black/90 shadow-[0_0_24px_rgba(0,0,0,0.95)]" />
        </>
      )}
      {size === 'sm' ? (
        <span className={`relative font-display text-xs font-extrabold tracking-wider ${palette.accent}`}>
          {monogram}
        </span>
      ) : size === 'md' ? (
        <div className="relative flex flex-col items-center">
          <span className={`font-display text-base font-extrabold tracking-wider ${palette.accent}`}>
            {monogram}
          </span>
          {genre && (
            <span className="mt-0.5 max-w-[54px] truncate text-[9px] font-medium text-zinc-400">
              {genre}
            </span>
          )}
        </div>
      ) : !hasTrackMetadata ? (
        <div className="relative z-10 flex flex-col items-center justify-center">
          <div className="flex h-9 w-9 items-center justify-center rounded-full border border-red-500/45 bg-gradient-to-br from-red-600/30 to-black shadow-inner">
            <div className="h-2.5 w-2.5 rounded-full bg-zinc-200 ring-2 ring-black/80" />
          </div>
          {size !== 'lg' && (
            <span className="mt-2 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-zinc-400">
              Deck
            </span>
          )}
        </div>
      ) : (
        <div className="relative z-10 flex flex-col items-center justify-center px-3 text-center">
          <Disc3
            className={`${size === 'tv' ? 'h-12 w-12 md:h-14 md:w-14' : 'h-7 w-7'} ${palette.accent} ${
              isPlaying ? 'animate-spin' : ''
            }`}
            style={isPlaying ? {animationDuration: '6s'} : undefined}
          />
          <span
            className={`mt-1 font-display font-extrabold tracking-wider text-white ${
              size === 'tv'
                ? 'text-3xl md:text-4xl lg:text-5xl xl:text-6xl'
                : size === 'xl'
                ? 'text-3xl lg:text-4xl'
                : 'text-sm'
            }`}
          >
            {monogram}
          </span>
          {genre && (size === 'xl' || size === 'tv') && (
            <span className="mt-1.5 text-xs font-semibold uppercase tracking-widest text-red-400">
              {genre}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
