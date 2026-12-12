import React, {useId} from 'react';

interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  lite?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandMarkProps['size']>, string> = {
  sm: 'h-11 w-11 rounded-lg',
  md: 'h-12 w-12 sm:h-14 sm:w-14 rounded-xl',
  lg: 'h-24 w-24 sm:h-28 sm:w-28 rounded-2xl',
  xl: 'h-36 w-36 sm:h-40 sm:w-40 rounded-3xl',
};

export const BrandMark: React.FC<BrandMarkProps> = React.memo(
  ({size = 'md', lite = false, className = ''}) => {
    const uid = useId().replace(/:/g, '');
    const discShadeId = `rlm-discShade-${uid}`;
    const discSheenId = `rlm-discSheen-${uid}`;
    const metalRId = `rlm-metalR-${uid}`;
    const redLId = `rlm-redL-${uid}`;
    const swooshRedId = `rlm-swooshRed-${uid}`;
    const goldMizikiId = `rlm-goldMiziki-${uid}`;
    const neonRedId = `rlm-neonRed-${uid}`;
    const softShadowId = `rlm-softShadow-${uid}`;
    const discClipId = `rlm-discClip-${uid}`;

    const neonFilterAttr = lite ? undefined : `url(#${neonRedId})`;
    const shadowFilterAttr = lite ? undefined : `url(#${softShadowId})`;

    return (
      <svg
        viewBox="76 80 360 360"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="RL-Miziki"
        className={`${SIZE_CLASSES[size]} shrink-0 overflow-hidden bg-black select-none ${className}`}
      >
        <defs>
          <radialGradient id={discShadeId} cx="44%" cy="38%" r="58%">
            <stop offset="0%" stopColor="#2b2b30" />
            <stop offset="60%" stopColor="#111114" />
            <stop offset="100%" stopColor="#040405" />
          </radialGradient>

          <linearGradient id={discSheenId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.22" />
            <stop offset="45%" stopColor="#ffffff" stopOpacity="0.04" />
            <stop offset="52%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>

          <linearGradient id={metalRId} x1="0.1" y1="0" x2="0.85" y2="1">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="46%" stopColor="#e4e4e7" />
            <stop offset="72%" stopColor="#a1a1aa" />
            <stop offset="100%" stopColor="#f4f4f5" />
          </linearGradient>

          <linearGradient id={redLId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ff5a67" />
            <stop offset="42%" stopColor="#ef1e32" />
            <stop offset="100%" stopColor="#8f0d1b" />
          </linearGradient>

          <linearGradient id={swooshRedId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ff4d5a" />
            <stop offset="55%" stopColor="#dc1428" />
            <stop offset="100%" stopColor="#7f0b17" />
          </linearGradient>

          <linearGradient id={goldMizikiId} x1="0" y1="0" x2="0.2" y2="1">
            <stop offset="0%" stopColor="#fff3b0" />
            <stop offset="38%" stopColor="#f4c95d" />
            <stop offset="72%" stopColor="#c9932b" />
            <stop offset="100%" stopColor="#f7dc88" />
          </linearGradient>

          {!lite && (
            <>
              <filter id={neonRedId} x="-25%" y="-25%" width="150%" height="150%">
                <feGaussianBlur stdDeviation="4.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>

              <filter id={softShadowId} x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="5" stdDeviation="5" floodColor="#000000" floodOpacity="0.7" />
              </filter>
            </>
          )}

          <clipPath id={discClipId}>
            <circle cx="256" cy="236" r="126" />
          </clipPath>
        </defs>

        <rect x="76" y="80" width="360" height="360" fill="#000000" />

        {/* Disque vinyle + reflet */}
        <g clipPath={`url(#${discClipId})`}>
          <circle cx="256" cy="236" r="126" fill={`url(#${discShadeId})`} />
          <polygon points="120,100 282,100 246,372 120,372" fill={`url(#${discSheenId})`} />
          <g
            className={lite ? undefined : 'rlm-grooves'}
            fill="none"
            stroke="#52525b"
            strokeWidth="1.6"
            opacity="0.55"
          >
            <circle cx="256" cy="236" r="112" strokeDasharray="145 40 90 35" />
            <circle cx="256" cy="236" r="97" strokeDasharray="120 45 75 40" />
            <circle cx="256" cy="236" r="82" strokeDasharray="95 35 65 45" />
            <circle cx="256" cy="236" r="67" strokeDasharray="70 30" />
          </g>
        </g>

        {/* Arche néon jukebox */}
        <g className={lite ? undefined : 'rlm-arch-glow'} filter={neonFilterAttr}>
          <path
            d="M 124 274 A 136 136 0 1 1 386 278"
            fill="none"
            stroke="#ff2238"
            strokeWidth="5.5"
            strokeLinecap="round"
          />
          <path
            d="M 134 268 A 126 126 0 0 1 378 268"
            fill="none"
            stroke="#ff7582"
            strokeWidth="1.6"
            opacity="0.7"
          />
        </g>

        {/* Swoosh gauche */}
        <path
          d="M 184 202 C 118 228 96 286 134 322 C 154 340 190 340 226 324 C 186 330 156 322 146 302 C 134 276 150 232 184 202 Z"
          fill={`url(#${swooshRedId})`}
          filter={neonFilterAttr}
        />

        {/* Swoosh droit */}
        <path
          d="M 294 186 C 362 178 408 214 398 266 C 392 296 374 316 352 328 C 372 308 382 284 384 258 C 386 218 354 192 294 186 Z"
          fill={`url(#${swooshRedId})`}
          filter={neonFilterAttr}
        />

        {/* Égaliseur dans la boucle droite */}
        <g fill={`url(#${redLId})`} filter={shadowFilterAttr}>
          <circle cx="315" cy="252" r="3.4" />
          <rect
            className={lite ? undefined : 'rlm-eq-bar rlm-eq-1'}
            x="325"
            y="232"
            width="6.5"
            height="42"
            rx="3.25"
          />
          <rect
            className={lite ? undefined : 'rlm-eq-bar rlm-eq-2'}
            x="338"
            y="220"
            width="6.5"
            height="62"
            rx="3.25"
          />
          <rect
            className={lite ? undefined : 'rlm-eq-bar rlm-eq-3'}
            x="351"
            y="210"
            width="6.5"
            height="78"
            rx="3.25"
          />
          <rect
            className={lite ? undefined : 'rlm-eq-bar rlm-eq-4'}
            x="364"
            y="226"
            width="6.5"
            height="50"
            rx="3.25"
          />
          <rect
            className={lite ? undefined : 'rlm-eq-bar rlm-eq-5'}
            x="376"
            y="242"
            width="5.5"
            height="24"
            rx="2.75"
          />
        </g>

        {/* R métallique */}
        <g filter={shadowFilterAttr}>
          <path
            d="M 152 260 C 152 248 162 240 176 240 L 172 324 L 142 324 Z"
            fill={`url(#${metalRId})`}
          />
          <path
            d="M 134 192 L 222 192 C 258 192 274 211 269 239 C 265 262 248 275 224 279 L 258 324 L 218 324 L 182 276 L 185 256 L 208 256 C 225 256 235 248 237 236 C 239 224 230 217 212 217 L 160 217 Z"
            fill={`url(#${metalRId})`}
          />
        </g>

        {/* Bouton Play */}
        <polygon
          className={lite ? undefined : 'rlm-play-btn'}
          points="192,223 224,238 192,253"
          fill="#ff1f36"
          filter={neonFilterAttr}
        />

        {/* L rouge */}
        <path
          d="M 278 192 L 315 192 L 298 292 L 378 292 L 366 324 L 256 324 Z"
          fill={`url(#${redLId})`}
          filter={shadowFilterAttr}
        />

        {/* Miziki en cursive dorée */}
        <text
          x="256"
          y="416"
          textAnchor="middle"
          fill={`url(#${goldMizikiId})`}
          fontFamily="'Yellowtail', cursive"
          fontSize="78"
          letterSpacing="1"
        >
          Miziki
        </text>
      </svg>
    );
  }
);

