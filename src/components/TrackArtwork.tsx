import {Disc3} from 'lucide-react';
import React from 'react';

interface TrackArtworkProps {
  title?: string;
  artist?: string;
  genre?: string;
  thumbnailUrl?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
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

  if (thumbnailUrl) {
    return (
      <img
        src={thumbnailUrl}
        alt={title || 'Pochette'}
        referrerPolicy="no-referrer"
        className={`shrink-0 border border-white/10 object-cover ${sizeClass} ${className}`}
      />
    );
  }

  const palette = getPalette(genre, `${title}:${artist}`);
  const monogram = getMonogram(title, artist);
  const isLarge = size === 'lg' || size === 'xl';

  return (
    <div
      aria-hidden="true"
      className={`relative flex shrink-0 select-none flex-col items-center justify-center overflow-hidden border bg-gradient-to-br ${palette.bg} ${palette.ring} ${sizeClass} ${className}`}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_25%_20%,rgba(239,68,68,0.18),transparent_65%)]" />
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
      ) : (
        <div className="relative flex flex-col items-center justify-center px-3 text-center">
          <Disc3
            className={`${isLarge ? 'h-10 w-10' : 'h-7 w-7'} ${palette.accent} ${
              isPlaying ? 'animate-spin' : ''
            }`}
            style={isPlaying ? {animationDuration: '8s'} : undefined}
          />
          <span
            className={`mt-2 font-display font-extrabold tracking-wider text-white ${
              size === 'xl' ? 'text-3xl lg:text-4xl' : 'text-lg'
            }`}
          >
            {monogram}
          </span>
          {genre && size === 'xl' && (
            <span className="mt-1.5 text-xs font-semibold uppercase tracking-widest text-red-400">
              {genre}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
