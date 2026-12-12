import {Cake, Crown, Flame, Megaphone} from 'lucide-react';
import {motion, useReducedMotion} from 'motion/react';
import React from 'react';
import {BarSpotlightExtension, SpotlightKind} from '../../types/miziki';

interface TvSpotlightOverlayProps {
  spotlight: BarSpotlightExtension;
  remainingSec: number;
  totalSec?: number;
  venueName: string;
}

const CONFETTI_PIECES = [
  {left: '6%', delay: '0s', color: 'bg-amber-300', size: 'h-3 w-1.5'},
  {left: '14%', delay: '0.7s', color: 'bg-red-400', size: 'h-2.5 w-2.5 rounded-full'},
  {left: '23%', delay: '1.3s', color: 'bg-yellow-200', size: 'h-3.5 w-1.5'},
  {left: '31%', delay: '0.4s', color: 'bg-emerald-300', size: 'h-2.5 w-2'},
  {left: '41%', delay: '1.9s', color: 'bg-amber-400', size: 'h-3 w-1.5'},
  {left: '50%', delay: '0.2s', color: 'bg-white', size: 'h-2 w-2 rounded-full'},
  {left: '59%', delay: '1.5s', color: 'bg-red-400', size: 'h-3.5 w-1.5'},
  {left: '68%', delay: '0.9s', color: 'bg-amber-200', size: 'h-2.5 w-2.5 rounded-full'},
  {left: '76%', delay: '2.1s', color: 'bg-orange-400', size: 'h-3 w-1.5'},
  {left: '84%', delay: '0.5s', color: 'bg-yellow-300', size: 'h-2.5 w-2'},
  {left: '92%', delay: '1.1s', color: 'bg-red-300', size: 'h-3 w-1.5'},
];

const KIND_STYLES: Record<
  SpotlightKind,
  {
    tag: string;
    borderClass: string;
    glowClass: string;
    accentText: string;
    progressClass: string;
    Icon: typeof Cake;
  }
> = {
  birthday: {
    tag: 'Célébration · Anniversaire',
    borderClass: 'border-amber-400/70',
    glowClass:
      'bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.34),rgba(220,38,38,0.16),rgba(0,0,0,0.92)_75%)]',
    accentText: 'text-amber-300',
    progressClass: 'bg-gradient-to-r from-amber-400 to-red-500',
    Icon: Cake,
  },
  vip: {
    tag: 'Honneur Table VIP',
    borderClass: 'border-amber-300/65',
    glowClass:
      'bg-[radial-gradient(circle_at_center,rgba(245,158,11,0.32),rgba(24,24,27,0.94)_75%)]',
    accentText: 'text-amber-200',
    progressClass: 'bg-gradient-to-r from-yellow-300 to-amber-500',
    Icon: Crown,
  },
  happy_hour: {
    tag: 'Offre Spéciale Comptoir',
    borderClass: 'border-orange-400/70',
    glowClass:
      'bg-[radial-gradient(circle_at_center,rgba(249,115,22,0.34),rgba(220,38,38,0.16),rgba(0,0,0,0.92)_75%)]',
    accentText: 'text-orange-300',
    progressClass: 'bg-gradient-to-r from-orange-400 to-red-500',
    Icon: Flame,
  },
  shoutout: {
    tag: 'Message en Direct',
    borderClass: 'border-red-500/65',
    glowClass:
      'bg-[radial-gradient(circle_at_center,rgba(220,38,38,0.32),rgba(10,10,12,0.94)_75%)]',
    accentText: 'text-red-300',
    progressClass: 'bg-gradient-to-r from-red-500 to-amber-400',
    Icon: Megaphone,
  },
};

export const TvSpotlightOverlay: React.FC<TvSpotlightOverlayProps> = ({
  spotlight,
  remainingSec,
  totalSec = 14,
  venueName,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const meta = KIND_STYLES[spotlight.kind] || KIND_STYLES.shoutout;
  const Icon = meta.Icon;
  const pct = Math.max(4, Math.min(100, (remainingSec / Math.max(1, totalSec)) * 100));

  return (
    <motion.div
      key={spotlight.spotlightId}
      initial={prefersReducedMotion ? {opacity: 0} : {opacity: 0, scale: 0.96}}
      animate={prefersReducedMotion ? {opacity: 1} : {opacity: 1, scale: 1}}
      exit={prefersReducedMotion ? {opacity: 0} : {opacity: 0, scale: 0.98}}
      transition={{duration: 0.35}}
      role="status"
      aria-live="polite"
      className={`absolute top-0 right-0 bottom-0 left-0 z-30 flex flex-col items-center justify-center overflow-hidden rounded-3xl border-2 ${meta.borderClass} ${meta.glowClass} p-6 text-center backdrop-blur-md xl:p-12`}
    >
      {/* Animated GPU confetti for celebratory spotlights */}
      {!prefersReducedMotion && (spotlight.kind === 'birthday' || spotlight.kind === 'vip') && (
        <div aria-hidden="true" className="pointer-events-none absolute top-0 right-0 bottom-0 left-0 overflow-hidden">
          {CONFETTI_PIECES.map((piece, idx) => (
            <span
              key={idx}
              className={`rlm-spotlight-confetti absolute -top-4 ${piece.color} ${piece.size}`}
              style={{left: piece.left, animationDelay: piece.delay}}
            />
          ))}
        </div>
      )}

      <div className="relative z-10 flex max-w-4xl flex-col items-center">
        <div
          className={`inline-flex items-center gap-2.5 rounded-2xl border ${meta.borderClass} bg-black/75 px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] ${meta.accentText} md:text-sm`}
        >
          <Icon className="h-4 w-4 md:h-5 md:w-5" />
          <span>{meta.tag}</span>
          {spotlight.tableLabel && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-white">{spotlight.tableLabel}</span>
            </>
          )}
        </div>

        <h2 className="mt-5 font-display text-3xl font-extrabold leading-tight tracking-tight text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.85)] md:text-5xl lg:text-6xl xl:text-7xl">
          {spotlight.headline}
        </h2>

        {spotlight.message && (
          <p className="mt-4 max-w-3xl font-display text-xl font-semibold leading-snug text-zinc-100 md:text-3xl xl:text-4xl">
            {spotlight.message}
          </p>
        )}

        <div className="mt-7 w-full max-w-md space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-300">
            <span>{venueName}</span>
            <span className="font-mono tabular-nums">{Math.max(1, remainingSec)}s</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className={`h-full rounded-full transition-all duration-500 ${meta.progressClass}`}
              style={{width: `${pct}%`}}
            />
          </div>
        </div>
      </div>
    </motion.div>
  );
};
