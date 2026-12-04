import {motion, useReducedMotion} from 'motion/react';
import React from 'react';

export const HeroMusicCartoonScene: React.FC = () => {
  const shouldReduceMotion = useReducedMotion();

  const beatTransition = {
    duration: 0.72,
    repeat: Infinity,
    repeatType: 'reverse' as const,
    ease: [0.4, 0, 0.2, 1] as const,
  };

  return (
    <div
      className="relative flex h-full min-h-[340px] w-full items-center justify-center overflow-hidden rounded-2xl border border-red-600/30 bg-[#050507]"
      role="img"
      aria-label="Scène animée d’un DJ diffusant de la musique dans un lounge"
    >
      {/* Subtle spotlight gradient */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 38%, rgba(239, 0, 0, 0.22) 0%, rgba(20, 20, 24, 0.45) 48%, #000000 100%)',
        }}
      />

      <svg
        viewBox="0 0 520 380"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative z-10 h-full w-full max-h-[380px] select-none"
      >
        <defs>
          <linearGradient id="boothGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#18181B" />
            <stop offset="100%" stopColor="#09090B" />
          </linearGradient>
          <linearGradient id="redGlow" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FF2E2E" />
            <stop offset="100%" stopColor="#B91C1C" />
          </linearGradient>
          <linearGradient id="skinGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#C68652" />
            <stop offset="100%" stopColor="#9C6033" />
          </linearGradient>
        </defs>

        {/* Background Lounge Wall & Shelves */}
        <rect x="24" y="24" width="472" height="240" rx="18" fill="#0B0B0E" stroke="#27272A" strokeWidth="2" />

        {/* Wall TV Screen displaying equalizer */}
        <rect x="175" y="40" width="170" height="82" rx="10" fill="#000000" stroke="#EF4444" strokeOpacity="0.6" strokeWidth="2.5" />
        {[
          {x: 196, h: 24, dur: 0.55},
          {x: 214, h: 42, dur: 0.42},
          {x: 232, h: 32, dur: 0.65},
          {x: 250, h: 52, dur: 0.48},
          {x: 268, h: 38, dur: 0.58},
          {x: 286, h: 46, dur: 0.45},
          {x: 304, h: 28, dur: 0.62},
          {x: 322, h: 36, dur: 0.5},
        ].map((bar, idx) => (
          <motion.rect
            key={bar.x}
            x={bar.x}
            y={106 - bar.h}
            width="10"
            height={bar.h}
            rx="5"
            fill={idx % 2 === 0 ? '#EF4444' : '#FFFFFF'}
            style={{transformOrigin: `${bar.x + 5}px 106px`}}
            animate={
              shouldReduceMotion
                ? undefined
                : {scaleY: [0.45, 1.08, 0.6, 1]}
            }
            transition={{
              duration: bar.dur,
              repeat: Infinity,
              repeatType: 'mirror',
              ease: 'easeInOut',
            }}
          />
        ))}

        {/* Left Speaker Tower */}
        <g>
          <rect x="40" y="102" width="76" height="154" rx="14" fill="#141418" stroke="#3F3F46" strokeWidth="2.5" />
          <circle cx="78" cy="142" r="20" fill="#09090B" stroke="#52525B" strokeWidth="2" />
          <motion.circle
            cx="78"
            cy="142"
            r="10"
            fill="#EF4444"
            style={{transformOrigin: '78px 142px'}}
            animate={shouldReduceMotion ? undefined : {scale: [1, 1.16, 1]}}
            transition={beatTransition}
          />
          <circle cx="78" cy="204" r="28" fill="#09090B" stroke="#52525B" strokeWidth="2.5" />
          <motion.circle
            cx="78"
            cy="204"
            r="15"
            fill="#27272A"
            stroke="#EF4444"
            strokeWidth="2.5"
            style={{transformOrigin: '78px 204px'}}
            animate={shouldReduceMotion ? undefined : {scale: [1, 1.14, 1]}}
            transition={beatTransition}
          />
          {/* Left Sound Waves */}
          <motion.path
            d="M124 128 C134 138, 134 154, 124 164"
            stroke="#EF4444"
            strokeWidth="3"
            strokeLinecap="round"
            animate={shouldReduceMotion ? undefined : {opacity: [0.25, 0.95, 0.25], x: [0, 5, 0]}}
            transition={{duration: 0.9, repeat: Infinity}}
          />
          <motion.path
            d="M132 118 C146 134, 146 158, 132 174"
            stroke="#FFFFFF"
            strokeOpacity="0.65"
            strokeWidth="2.5"
            strokeLinecap="round"
            animate={shouldReduceMotion ? undefined : {opacity: [0.15, 0.7, 0.15], x: [0, 7, 0]}}
            transition={{duration: 0.9, delay: 0.15, repeat: Infinity}}
          />
        </g>

        {/* Right Speaker Tower */}
        <g>
          <rect x="404" y="102" width="76" height="154" rx="14" fill="#141418" stroke="#3F3F46" strokeWidth="2.5" />
          <circle cx="442" cy="142" r="20" fill="#09090B" stroke="#52525B" strokeWidth="2" />
          <motion.circle
            cx="442"
            cy="142"
            r="10"
            fill="#EF4444"
            style={{transformOrigin: '442px 142px'}}
            animate={shouldReduceMotion ? undefined : {scale: [1, 1.16, 1]}}
            transition={beatTransition}
          />
          <circle cx="442" cy="204" r="28" fill="#09090B" stroke="#52525B" strokeWidth="2.5" />
          <motion.circle
            cx="442"
            cy="204"
            r="15"
            fill="#27272A"
            stroke="#EF4444"
            strokeWidth="2.5"
            style={{transformOrigin: '442px 204px'}}
            animate={shouldReduceMotion ? undefined : {scale: [1, 1.14, 1]}}
            transition={beatTransition}
          />
          {/* Right Sound Waves */}
          <motion.path
            d="M396 128 C386 138, 386 154, 396 164"
            stroke="#EF4444"
            strokeWidth="3"
            strokeLinecap="round"
            animate={shouldReduceMotion ? undefined : {opacity: [0.25, 0.95, 0.25], x: [0, -5, 0]}}
            transition={{duration: 0.9, repeat: Infinity}}
          />
          <motion.path
            d="M388 118 C374 134, 374 158, 388 174"
            stroke="#FFFFFF"
            strokeOpacity="0.65"
            strokeWidth="2.5"
            strokeLinecap="round"
            animate={shouldReduceMotion ? undefined : {opacity: [0.15, 0.7, 0.15], x: [0, -7, 0]}}
            transition={{duration: 0.9, delay: 0.15, repeat: Infinity}}
          />
        </g>

        {/* Cartoon DJ Character Behind Booth */}
        <motion.g
          style={{transformOrigin: '260px 230px'}}
          animate={shouldReduceMotion ? undefined : {y: [0, -5, 0], rotate: [-1.5, 1.5, -1.5]}}
          transition={{duration: 0.85, repeat: Infinity, ease: 'easeInOut'}}
        >
          {/* Jacket / Shoulders */}
          <path
            d="M196 254 C198 206, 224 192, 260 192 C296 192, 322 206, 324 254 Z"
            fill="#18181B"
            stroke="#FFFFFF"
            strokeWidth="2.5"
          />
          {/* Crimson Hoodie Collar / Zip Accent */}
          <path d="M244 196 L260 228 L276 196" fill="none" stroke="#EF4444" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />

          {/* Neck */}
          <rect x="249" y="176" width="22" height="22" rx="8" fill="url(#skinGrad)" />

          {/* Head */}
          <rect x="229" y="126" width="62" height="58" rx="26" fill="url(#skinGrad)" stroke="#09090B" strokeWidth="2.5" />

          {/* Stylized Hair / Fade */}
          <path
            d="M227 148 C227 121, 245 112, 260 112 C275 112, 293 121, 293 148 C286 135, 274 131, 260 131 C246 131, 234 135, 227 148 Z"
            fill="#09090B"
          />

          {/* Sunglasses */}
          <rect x="235" y="145" width="22" height="13" rx="5" fill="#09090B" stroke="#FFFFFF" strokeWidth="2" />
          <rect x="263" y="145" width="22" height="13" rx="5" fill="#09090B" stroke="#FFFFFF" strokeWidth="2" />
          <line x1="257" y1="150" x2="263" y2="150" stroke="#FFFFFF" strokeWidth="2" />
          <line x1="240" y1="149" x2="246" y2="154" stroke="#EF4444" strokeWidth="2" strokeLinecap="round" />
          <line x1="268" y1="149" x2="274" y2="154" stroke="#EF4444" strokeWidth="2" strokeLinecap="round" />

          {/* Smile */}
          <path d="M250 168 Q260 175 270 168" stroke="#09090B" strokeWidth="3" strokeLinecap="round" fill="none" />

          {/* Headphones */}
          <path d="M224 150 C222 108, 298 108, 296 150" stroke="#EF4444" strokeWidth="6" strokeLinecap="round" fill="none" />
          <rect x="216" y="140" width="14" height="28" rx="7" fill="#FFFFFF" stroke="#EF4444" strokeWidth="2.5" />
          <rect x="290" y="140" width="14" height="28" rx="7" fill="#FFFFFF" stroke="#EF4444" strokeWidth="2.5" />

          {/* Left & Right DJ Hands scratching */}
          <motion.circle
            cx="208"
            cy="248"
            r="11"
            fill="url(#skinGrad)"
            stroke="#09090B"
            strokeWidth="2.5"
            animate={shouldReduceMotion ? undefined : {x: [-4, 4, -4], y: [0, -3, 0]}}
            transition={{duration: 0.7, repeat: Infinity}}
          />
          <motion.circle
            cx="312"
            cy="248"
            r="11"
            fill="url(#skinGrad)"
            stroke="#09090B"
            strokeWidth="2.5"
            animate={shouldReduceMotion ? undefined : {x: [4, -4, 4], y: [0, -2, 0]}}
            transition={{duration: 0.65, repeat: Infinity}}
          />
        </motion.g>

        {/* DJ Booth & Turntable Console */}
        <rect x="130" y="246" width="260" height="84" rx="14" fill="url(#boothGrad)" stroke="#FFFFFF" strokeOpacity="0.2" strokeWidth="2" />
        <rect x="142" y="254" width="236" height="68" rx="10" fill="#050507" stroke="#27272A" strokeWidth="1.5" />

        {/* Left Spinning Vinyl Platter */}
        <g>
          <circle cx="192" cy="288" r="28" fill="#18181B" stroke="#3F3F46" strokeWidth="2" />
          <motion.g
            style={{transformOrigin: '192px 288px'}}
            animate={shouldReduceMotion ? undefined : {rotate: 360}}
            transition={{duration: 2.6, repeat: Infinity, ease: 'linear'}}
          >
            <circle cx="192" cy="288" r="22" fill="#09090B" stroke="#27272A" strokeWidth="1.5" />
            <circle cx="192" cy="288" r="15" stroke="#3F3F46" strokeDasharray="8 6" strokeWidth="1.2" />
            <circle cx="192" cy="288" r="8" fill="#EF4444" />
            <circle cx="192" cy="288" r="2.5" fill="#FFFFFF" />
          </motion.g>
          <path d="M218 264 L208 286" stroke="#D4D4D8" strokeWidth="2.5" strokeLinecap="round" />
        </g>

        {/* Center Mixer */}
        <g>
          <rect x="234" y="262" width="52" height="52" rx="6" fill="#111115" stroke="#27272A" strokeWidth="1.5" />
          <line x1="246" y1="272" x2="246" y2="304" stroke="#3F3F46" strokeWidth="2" strokeLinecap="round" />
          <line x1="260" y1="272" x2="260" y2="304" stroke="#3F3F46" strokeWidth="2" strokeLinecap="round" />
          <line x1="274" y1="272" x2="274" y2="304" stroke="#3F3F46" strokeWidth="2" strokeLinecap="round" />
          <motion.rect
            x="241"
            y="280"
            width="10"
            height="6"
            rx="2"
            fill="#EF4444"
            animate={shouldReduceMotion ? undefined : {y: [0, 8, -4, 0]}}
            transition={{duration: 1.6, repeat: Infinity}}
          />
          <rect x="255" y="286" width="10" height="6" rx="2" fill="#FFFFFF" />
          <motion.rect
            x="269"
            y="276"
            width="10"
            height="6"
            rx="2"
            fill="#EF4444"
            animate={shouldReduceMotion ? undefined : {y: [0, -5, 7, 0]}}
            transition={{duration: 1.4, repeat: Infinity}}
          />
        </g>

        {/* Right Spinning Vinyl Platter */}
        <g>
          <circle cx="328" cy="288" r="28" fill="#18181B" stroke="#3F3F46" strokeWidth="2" />
          <motion.g
            style={{transformOrigin: '328px 288px'}}
            animate={shouldReduceMotion ? undefined : {rotate: 360}}
            transition={{duration: 2.6, repeat: Infinity, ease: 'linear'}}
          >
            <circle cx="328" cy="288" r="22" fill="#09090B" stroke="#27272A" strokeWidth="1.5" />
            <circle cx="328" cy="288" r="15" stroke="#3F3F46" strokeDasharray="8 6" strokeWidth="1.2" />
            <circle cx="328" cy="288" r="8" fill="#EF4444" />
            <circle cx="328" cy="288" r="2.5" fill="#FFFFFF" />
          </motion.g>
          <path d="M354 264 L344 286" stroke="#D4D4D8" strokeWidth="2.5" strokeLinecap="round" />
        </g>

        {/* Dancing Audience Silhouettes in Foreground */}
        {[
          {cx: 74, cy: 336, delay: 0, fill: '#27272A'},
          {cx: 112, cy: 342, delay: 0.25, fill: '#18181B'},
          {cx: 408, cy: 342, delay: 0.15, fill: '#18181B'},
          {cx: 446, cy: 336, delay: 0.35, fill: '#27272A'},
        ].map((person, idx) => (
          <motion.g
            key={idx}
            animate={shouldReduceMotion ? undefined : {y: [0, -7, 0]}}
            transition={{duration: 0.72, delay: person.delay, repeat: Infinity, ease: 'easeInOut'}}
          >
            <circle cx={person.cx} cy={person.cy - 22} r="12" fill={person.fill} stroke="#EF4444" strokeOpacity="0.45" strokeWidth="1.5" />
            <path
              d={`M${person.cx - 18} ${person.cy + 24} C${person.cx - 16} ${person.cy - 4}, ${person.cx + 16} ${person.cy - 4}, ${person.cx + 18} ${person.cy + 24} Z`}
              fill={person.fill}
            />
          </motion.g>
        ))}

        {/* Floating Animated Musical Notes */}
        <motion.g
          animate={shouldReduceMotion ? undefined : {y: [8, -22, -40], opacity: [0, 1, 0]}}
          transition={{duration: 2.8, repeat: Infinity, ease: 'easeOut'}}
        >
          <path d="M148 94 V64 L166 58 V88" stroke="#EF4444" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="143" cy="95" r="6" fill="#EF4444" />
          <circle cx="161" cy="89" r="6" fill="#EF4444" />
        </motion.g>

        <motion.g
          animate={shouldReduceMotion ? undefined : {y: [10, -24, -42], opacity: [0, 1, 0]}}
          transition={{duration: 3.1, delay: 0.9, repeat: Infinity, ease: 'easeOut'}}
        >
          <path d="M366 96 V64 L382 69" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="360" cy="97" r="6" fill="#FFFFFF" />
        </motion.g>

        <motion.g
          animate={shouldReduceMotion ? undefined : {y: [6, -18, -34], opacity: [0, 0.95, 0]}}
          transition={{duration: 2.5, delay: 1.5, repeat: Infinity, ease: 'easeOut'}}
        >
          <path d="M286 108 V86 L298 83 V104" stroke="#EF4444" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="282" cy="109" r="5" fill="#EF4444" />
          <circle cx="294" cy="105" r="5" fill="#EF4444" />
        </motion.g>
      </svg>
    </div>
  );
};
