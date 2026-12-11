import React, {useId} from 'react';

interface NeonBarGlassIconProps {
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

export const NeonBarGlassIcon: React.FC<NeonBarGlassIconProps> = ({
  size = 'md',
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const clipId = `rlm-glass-clip-${uid}`;
  const liquidGradId = `rlm-liquid-grad-${uid}`;
  const foamGradId = `rlm-foam-grad-${uid}`;
  const neonGlowId = `rlm-neon-glow-${uid}`;

  const dimClass =
    size === 'xs'
      ? 'h-9 w-9 rounded-xl'
      : size === 'sm'
      ? 'h-11 w-11 rounded-xl'
      : 'h-14 w-14 rounded-2xl';
  const svgClass =
    size === 'xs' ? 'h-6 w-6' : size === 'sm' ? 'h-7 w-7' : 'h-9 w-9';

  return (
    <div
      aria-hidden="true"
      className={`rlm-neon-morph-tile relative inline-flex shrink-0 items-center justify-center overflow-hidden border border-sky-400/35 bg-[#0A0C12] ${dimClass} ${className}`}
    >
      {/* Subtle neon ambient core behind glass */}
      <span className="pointer-events-none absolute inset-1 rounded-xl bg-radial from-sky-400/20 via-transparent to-transparent" />

      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`relative z-10 ${svgClass}`}
      >
        <defs>
          <clipPath id={clipId}>
            <rect x="16" y="18" width="24" height="34" rx="4" />
          </clipPath>

          <linearGradient id={liquidGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fbbf24" />
            <stop offset="55%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#b45309" />
          </linearGradient>

          <linearGradient id={foamGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f8fafc" />
            <stop offset="100%" stopColor="#bae6fd" />
          </linearGradient>

          <filter id={neonGlowId} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="1.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Animated Beer + Bubbles + Foam clipped inside the glass */}
        <g clipPath={`url(#${clipId})`}>
          <g className="rlm-beer-fill">
            {/* Golden amber beer body */}
            <rect x="14" y="24" width="28" height="34" fill={`url(#${liquidGradId})`} />

            {/* Neon shimmer highlight on liquid surface */}
            <rect x="14" y="24" width="28" height="2.5" fill="#fde68a" opacity="0.85" />

            {/* Effervescent bubbles */}
            <circle cx="22" cy="46" r="1.4" fill="#fef3c7" className="rlm-beer-bubble-1" />
            <circle cx="29" cy="48" r="1.1" fill="#e0f2fe" className="rlm-beer-bubble-2" />
            <circle cx="34" cy="44" r="1.5" fill="#fef3c7" className="rlm-beer-bubble-3" />

            {/* Frothy foam crown ("mousse") */}
            <g className="rlm-beer-foam">
              <circle cx="20" cy="22.5" r="4.8" fill={`url(#${foamGradId})`} />
              <circle cx="27.5" cy="21" r="5.6" fill={`url(#${foamGradId})`} />
              <circle cx="35" cy="22.8" r="4.6" fill={`url(#${foamGradId})`} />
              <rect x="15" y="21.5" width="26" height="4.5" rx="2" fill={`url(#${foamGradId})`} />
              {/* Dripping foam drop */}
              <rect x="33.5" y="24" width="3" height="6.5" rx="1.5" fill="#e0f2fe" />
            </g>
          </g>
        </g>

        {/* Neon-morphism glass body + handle outline */}
        <g filter={`url(#${neonGlowId})`}>
          {/* Mug handle */}
          <path
            d="M41 25H46.5C48.9853 25 51 27.0147 51 29.5V39.5C51 41.9853 48.9853 44 46.5 44H41"
            stroke="#38bdf8"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          {/* Mug frame */}
          <rect
            x="15.5"
            y="17.5"
            width="25"
            height="35"
            rx="4.5"
            stroke="#38bdf8"
            strokeWidth="2.4"
          />
          {/* Subtle vertical glass reflection */}
          <path
            d="M20 22V47"
            stroke="#e0f2fe"
            strokeOpacity="0.45"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </g>

        {/* Neon sparkle accent above foam */}
        <circle cx="42" cy="14" r="1.4" fill="#38bdf8" className="rlm-neon-spark" />
        <circle cx="13" cy="15" r="1" fill="#ef4444" className="rlm-neon-spark" />
      </svg>
    </div>
  );
};
