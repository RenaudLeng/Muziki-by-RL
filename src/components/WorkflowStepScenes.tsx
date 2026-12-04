import {motion, useReducedMotion} from 'motion/react';
import React from 'react';

export const StepQrScanScene: React.FC = () => {
  const reduce = useReducedMotion();

  return (
    <div
      className="relative h-48 w-full overflow-hidden border-b border-white/10 bg-[#050507]"
      role="img"
      aria-label="Illustration animée d'un client scannant un QR Code sur une table de bar"
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(239, 68, 68, 0.16) 0%, rgba(10, 10, 12, 0.4) 55%, #050507 100%)',
        }}
      />
      <svg
        viewBox="0 0 420 190"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative z-10 h-full w-full select-none"
      >
        {/* Lounge table surface */}
        <path d="M24 162 H396" stroke="#27272A" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="36" y="162" width="348" height="16" rx="4" fill="#0B0B0E" />

        {/* Tabletop QR Standee */}
        <g>
          <rect x="242" y="148" width="66" height="14" rx="4" fill="#18181B" stroke="#3F3F46" strokeWidth="1.5" />
          <rect x="248" y="64" width="54" height="84" rx="8" fill="#FFFFFF" stroke="#EF4444" strokeWidth="2" />
          <rect x="254" y="70" width="42" height="12" rx="3" fill="#09090B" />
          <rect x="262" y="74" width="26" height="4" rx="2" fill="#EF4444" />

          {/* QR Code Grid inside Standee */}
          <rect x="257" y="88" width="12" height="12" rx="2" stroke="#09090B" strokeWidth="2.5" />
          <rect x="261" y="92" width="4" height="4" fill="#09090B" />
          <rect x="281" y="88" width="12" height="12" rx="2" stroke="#09090B" strokeWidth="2.5" />
          <rect x="285" y="92" width="4" height="4" fill="#09090B" />
          <rect x="257" y="112" width="12" height="12" rx="2" stroke="#09090B" strokeWidth="2.5" />
          <rect x="261" y="116" width="4" height="4" fill="#09090B" />
          <rect x="273" y="92" width="4" height="4" fill="#09090B" />
          <rect x="273" y="104" width="6" height="6" fill="#EF4444" />
          <rect x="283" y="106" width="4" height="8" fill="#09090B" />
          <rect x="274" y="118" width="12" height="5" fill="#09090B" />
          <rect x="289" y="118" width="4" height="6" fill="#09090B" />

          {/* Sweeping red laser scanner line */}
          <motion.rect
            x="253"
            y="86"
            width="44"
            height="3"
            rx="1.5"
            fill="#EF4444"
            animate={reduce ? undefined : {y: [0, 38, 0], opacity: [0.65, 1, 0.65]}}
            transition={{duration: 2.1, repeat: Infinity, ease: 'easeInOut'}}
          />
        </g>

        {/* Hand + Smartphone Scanning */}
        <motion.g
          style={{transformOrigin: '148px 110px'}}
          animate={reduce ? undefined : {y: [0, -4, 0], rotate: [-1.5, 1, -1.5]}}
          transition={{duration: 2.6, repeat: Infinity, ease: 'easeInOut'}}
        >
          {/* Wrist & Hand */}
          <path
            d="M78 162 L98 118 C102 108, 114 104, 124 108 L138 114 L124 162 Z"
            fill="#9C6033"
          />
          {/* Smartphone body */}
          <rect x="114" y="42" width="68" height="112" rx="13" fill="#18181B" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="2" />
          <rect x="120" y="50" width="56" height="96" rx="8" fill="#09090B" />
          {/* Phone notch */}
          <rect x="140" y="53" width="16" height="3.5" rx="1.75" fill="#27272A" />
          {/* Phone screen UI */}
          <rect x="126" y="64" width="44" height="24" rx="5" fill="#18181B" stroke="#EF4444" strokeOpacity="0.65" strokeWidth="1.2" />
          <circle cx="136" cy="76" r="5" fill="#EF4444" />
          <rect x="145" y="72" width="19" height="3" rx="1.5" fill="#FFFFFF" />
          <rect x="145" y="78" width="13" height="2.5" rx="1.25" fill="#A1A1AA" />

          {/* Animated song choice bars on phone */}
          <rect x="126" y="96" width="44" height="12" rx="4" fill="#141418" />
          <rect x="131" y="100.5" width="24" height="3" rx="1.5" fill="#E4E4E7" />
          <rect x="126" y="114" width="44" height="12" rx="4" fill="#141418" />
          <rect x="131" y="118.5" width="18" height="3" rx="1.5" fill="#A1A1AA" />
          <rect x="126" y="131" width="44" height="9" rx="4.5" fill="#EF4444" />
        </motion.g>

        {/* Scan beam connecting phone to QR standee */}
        <motion.path
          d="M184 78 L244 82 L244 128 L184 114 Z"
          fill="#EF4444"
          animate={reduce ? {opacity: 0.12} : {opacity: [0.06, 0.18, 0.06]}}
          transition={{duration: 2.1, repeat: Infinity, ease: 'easeInOut'}}
        />

        {/* Floating Music Note popping above phone */}
        <motion.g
          animate={reduce ? undefined : {y: [4, -12, -20], opacity: [0, 1, 0]}}
          transition={{duration: 2.4, repeat: Infinity, ease: 'easeOut'}}
        >
          <path d="M196 52 V32 L210 28 V48" stroke="#EF4444" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="192" cy="53" r="4.5" fill="#EF4444" />
          <circle cx="206" cy="49" r="4.5" fill="#EF4444" />
        </motion.g>
      </svg>
    </div>
  );
};

export const StepCatalogSearchScene: React.FC = () => {
  const reduce = useReducedMotion();

  return (
    <div
      className="relative h-48 w-full overflow-hidden border-b border-white/10 bg-[#050507]"
      role="img"
      aria-label="Illustration animée de la bibliothèque DJ locale et de la recherche YouTube"
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 55% 45%, rgba(239, 68, 68, 0.15) 0%, rgba(10, 10, 12, 0.45) 55%, #050507 100%)',
        }}
      />
      <svg
        viewBox="0 0 420 190"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative z-10 h-full w-full select-none"
      >
        {/* Left: Local DJ Vinyl + MP3 Crate */}
        <g>
          <rect x="34" y="42" width="132" height="114" rx="14" fill="#0B0B0E" stroke="#27272A" strokeWidth="1.8" />
          <text x="48" y="64" fill="#A1A1AA" fontSize="10" fontWeight="600" fontFamily="sans-serif">
            CATALOGUE DJ
          </text>
          {/* Spinning Vinyl */}
          <motion.g
            style={{transformOrigin: '100px 108px'}}
            animate={reduce ? undefined : {rotate: 360}}
            transition={{duration: 4.5, repeat: Infinity, ease: 'linear'}}
          >
            <circle cx="100" cy="108" r="34" fill="#141418" stroke="#3F3F46" strokeWidth="2" />
            <circle cx="100" cy="108" r="24" stroke="#27272A" strokeDasharray="6 5" strokeWidth="1.5" />
            <circle cx="100" cy="108" r="12" fill="#EF4444" />
            <circle cx="100" cy="108" r="3.5" fill="#FFFFFF" />
          </motion.g>
        </g>

        {/* Center Connector Waves */}
        <motion.path
          d="M174 98 H206"
          stroke="#EF4444"
          strokeWidth="2.5"
          strokeDasharray="4 4"
          animate={reduce ? undefined : {opacity: [0.35, 1, 0.35]}}
          transition={{duration: 1.5, repeat: Infinity}}
        />
        <circle cx="190" cy="98" r="9" fill="#09090B" stroke="#EF4444" strokeWidth="1.8" />
        <path d="M187 98 H193 M190 95 V101" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />

        {/* Right: YouTube Search Results Card */}
        <g>
          <rect x="214" y="34" width="172" height="126" rx="14" fill="#0B0B0E" stroke="#27272A" strokeWidth="1.8" />
          {/* Search bar */}
          <rect x="226" y="46" width="148" height="22" rx="6" fill="#050507" stroke="#3F3F46" strokeWidth="1.2" />
          <circle cx="238" cy="57" r="4" stroke="#EF4444" strokeWidth="1.6" />
          <line x1="241" y1="60" x2="244" y2="63" stroke="#EF4444" strokeWidth="1.6" strokeLinecap="round" />
          <rect x="250" y="55" width="76" height="4" rx="2" fill="#E4E4E7" />

          {/* Result Row 1 (highlighted & gently gliding) */}
          <motion.g
            animate={reduce ? undefined : {x: [0, 3, 0]}}
            transition={{duration: 2.2, repeat: Infinity, ease: 'easeInOut'}}
          >
            <rect x="226" y="76" width="148" height="34" rx="8" fill="#18181B" stroke="#EF4444" strokeOpacity="0.65" strokeWidth="1.4" />
            <rect x="232" y="82" width="32" height="22" rx="4" fill="#EF4444" />
            <path d="M245 89 L253 93 L245 97 Z" fill="#FFFFFF" />
            <rect x="272" y="86" width="66" height="4.5" rx="2" fill="#FFFFFF" />
            <rect x="272" y="95" width="44" height="3.5" rx="1.75" fill="#A1A1AA" />
            <circle cx="359" cy="93" r="8" fill="#EF4444" />
            <path d="M356 93 L358.5 95.5 L363 90.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </motion.g>

          {/* Result Row 2 */}
          <rect x="226" y="118" width="148" height="30" rx="8" fill="#121216" />
          <rect x="232" y="123" width="32" height="20" rx="4" fill="#27272A" />
          <path d="M245 129 L252 133 L245 137 Z" fill="#A1A1AA" />
          <rect x="272" y="127" width="58" height="4" rx="2" fill="#D4D4D8" />
          <rect x="272" y="135" width="36" height="3" rx="1.5" fill="#71717A" />
        </g>
      </svg>
    </div>
  );
};

export const StepRegieModerationScene: React.FC = () => {
  const reduce = useReducedMotion();

  return (
    <div
      className="relative h-48 w-full overflow-hidden border-b border-white/10 bg-[#050507]"
      role="img"
      aria-label="Illustration animée de la régie validant un titre vers l'enceinte Bluetooth"
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 60% 45%, rgba(239, 68, 68, 0.16) 0%, rgba(10, 10, 12, 0.45) 55%, #050507 100%)',
        }}
      />
      <svg
        viewBox="0 0 320 190"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative z-10 h-full w-full select-none"
      >
        {/* Left: Moderation Queue & Faders */}
        <rect x="22" y="34" width="152" height="122" rx="14" fill="#0B0B0E" stroke="#27272A" strokeWidth="1.8" />
        {/* Incoming request card */}
        <rect x="34" y="48" width="128" height="34" rx="8" fill="#141418" stroke="#3F3F46" strokeWidth="1.2" />
        <rect x="42" y="57" width="62" height="4.5" rx="2" fill="#FFFFFF" />
        <rect x="42" y="66" width="40" height="3.5" rx="1.75" fill="#A1A1AA" />
        {/* Accept & Reject buttons */}
        <motion.circle
          cx="126"
          cy="65"
          r="9"
          fill="#10B981"
          animate={reduce ? undefined : {scale: [1, 1.12, 1]}}
          transition={{duration: 1.8, repeat: Infinity}}
        />
        <path d="M122.5 65 L125 67.5 L129.5 62.5" stroke="#050507" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="148" cy="65" r="9" fill="#27272A" />
        <path d="M145 62 L151 68 M151 62 L145 68" stroke="#A1A1AA" strokeWidth="1.6" strokeLinecap="round" />

        {/* 3 Animated Console Sliders */}
        {[
          {x: 52, dur: 1.7, offset: [0, -14, 4, 0]},
          {x: 96, dur: 1.4, offset: [-8, 8, -12, -8]},
          {x: 140, dur: 1.9, offset: [4, -10, 6, 4]},
        ].map((fader) => (
          <g key={fader.x}>
            <line x1={fader.x} y1="98" x2={fader.x} y2="142" stroke="#27272A" strokeWidth="3" strokeLinecap="round" />
            <motion.rect
              x={fader.x - 9}
              y="116"
              width="18"
              height="9"
              rx="3"
              fill="#EF4444"
              animate={reduce ? undefined : {y: fader.offset}}
              transition={{duration: fader.dur, repeat: Infinity, ease: 'easeInOut'}}
            />
          </g>
        ))}

        {/* Animated Bluetooth / Audio Signal Arcs */}
        <motion.path
          d="M186 84 C196 92, 196 106, 186 114"
          stroke="#EF4444"
          strokeWidth="2.8"
          strokeLinecap="round"
          animate={reduce ? undefined : {opacity: [0.3, 1, 0.3], x: [0, 3, 0]}}
          transition={{duration: 1.1, repeat: Infinity}}
        />
        <motion.path
          d="M196 74 C210 88, 210 110, 196 124"
          stroke="#FFFFFF"
          strokeOpacity="0.7"
          strokeWidth="2.4"
          strokeLinecap="round"
          animate={reduce ? undefined : {opacity: [0.2, 0.85, 0.2], x: [0, 5, 0]}}
          transition={{duration: 1.1, delay: 0.2, repeat: Infinity}}
        />

        {/* Right: Lounge Speaker */}
        <g>
          <rect x="220" y="34" width="76" height="122" rx="14" fill="#141418" stroke="#3F3F46" strokeWidth="2" />
          <circle cx="258" cy="68" r="15" fill="#09090B" stroke="#52525B" strokeWidth="1.8" />
          <motion.circle
            cx="258"
            cy="68"
            r="7"
            fill="#EF4444"
            style={{transformOrigin: '258px 68px'}}
            animate={reduce ? undefined : {scale: [1, 1.18, 1]}}
            transition={{duration: 0.72, repeat: Infinity, repeatType: 'reverse'}}
          />
          <circle cx="258" cy="118" r="24" fill="#09090B" stroke="#52525B" strokeWidth="2" />
          <motion.circle
            cx="258"
            cy="118"
            r="13"
            fill="#27272A"
            stroke="#EF4444"
            strokeWidth="2.2"
            style={{transformOrigin: '258px 118px'}}
            animate={reduce ? undefined : {scale: [1, 1.15, 1]}}
            transition={{duration: 0.72, repeat: Infinity, repeatType: 'reverse'}}
          />
        </g>
      </svg>
    </div>
  );
};

export const StepTvSyncScene: React.FC = () => {
  const reduce = useReducedMotion();

  return (
    <div
      className="relative h-48 w-full overflow-hidden border-b border-white/10 bg-[#050507]"
      role="img"
      aria-label="Illustration animée de l'écran TV synchronisé en salle avec file d'attente et QR Code"
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(239, 68, 68, 0.17) 0%, rgba(10, 10, 12, 0.45) 55%, #050507 100%)',
        }}
      />
      <svg
        viewBox="0 0 560 190"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative z-10 h-full w-full select-none"
      >
        {/* Wide Wall-Mounted Lounge TV */}
        <rect x="82" y="20" width="396" height="128" rx="14" fill="#09090B" stroke="#EF4444" strokeOpacity="0.6" strokeWidth="2.5" />
        <rect x="92" y="30" width="376" height="108" rx="8" fill="#050507" />
        {/* TV Mount Stand */}
        <rect x="262" y="148" width="36" height="10" fill="#18181B" />
        <rect x="234" y="158" width="92" height="6" rx="3" fill="#27272A" />

        {/* TV Left: Now Playing Stage & Animated Equalizer */}
        <rect x="104" y="40" width="218" height="88" rx="8" fill="#0F0F13" stroke="#27272A" strokeWidth="1.2" />
        {/* Equalizer Cover Art */}
        <rect x="114" y="50" width="54" height="54" rx="8" fill="#18181B" stroke="#EF4444" strokeOpacity="0.45" strokeWidth="1.2" />
        {[
          {x: 123, h: 18, dur: 0.52},
          {x: 133, h: 32, dur: 0.44},
          {x: 143, h: 24, dur: 0.6},
          {x: 153, h: 36, dur: 0.48},
        ].map((bar, i) => (
          <motion.rect
            key={bar.x}
            x={bar.x}
            y={94 - bar.h}
            width="6"
            height={bar.h}
            rx="3"
            fill={i % 2 === 0 ? '#EF4444' : '#FFFFFF'}
            style={{transformOrigin: `${bar.x + 3}px 94px`}}
            animate={reduce ? undefined : {scaleY: [0.4, 1.05, 0.55, 1]}}
            transition={{duration: bar.dur, repeat: Infinity, repeatType: 'mirror'}}
          />
        ))}

        {/* Track Title + Client Name + Progress */}
        <text x="178" y="61" fill="#EF4444" fontSize="8.5" fontWeight="700" fontFamily="sans-serif">
          EN COURS · CHOISI PAR NADIA
        </text>
        <rect x="178" y="70" width="124" height="7" rx="3.5" fill="#FFFFFF" />
        <rect x="178" y="83" width="84" height="5" rx="2.5" fill="#A1A1AA" />
        <rect x="178" y="99" width="130" height="5" rx="2.5" fill="#27272A" />
        <motion.rect
          x="178"
          y="99"
          width="94"
          height="5"
          rx="2.5"
          fill="#EF4444"
          style={{transformOrigin: '178px 101px'}}
          animate={reduce ? undefined : {scaleX: [0.25, 1, 0.25]}}
          transition={{duration: 4.5, repeat: Infinity, ease: 'easeInOut'}}
        />
        <rect x="114" y="114" width="194" height="6" rx="3" fill="#18181B" />

        {/* TV Right: Next 3 Up + Permanent QR Code */}
        <rect x="330" y="40" width="128" height="48" rx="8" fill="#0F0F13" stroke="#27272A" strokeWidth="1.2" />
        <text x="338" y="53" fill="#A1A1AA" fontSize="8" fontWeight="600" fontFamily="sans-serif">
          PROCHAINS PASSAGES
        </text>
        {[61, 70, 79].map((y, idx) => (
          <g key={y}>
            <circle cx="342" cy={y + 2} r="2.5" fill={idx === 0 ? '#EF4444' : '#71717A'} />
            <rect x="350" y={y} width={92 - idx * 14} height="4" rx="2" fill={idx === 0 ? '#FFFFFF' : '#71717A'} />
          </g>
        ))}

        {/* TV Permanent QR Box */}
        <rect x="330" y="94" width="128" height="34" rx="8" fill="#0F0F13" stroke="#EF4444" strokeOpacity="0.45" strokeWidth="1.2" />
        <rect x="336" y="99" width="24" height="24" rx="3" fill="#FFFFFF" />
        <rect x="339" y="102" width="7" height="7" fill="#09090B" />
        <rect x="350" y="102" width="7" height="7" fill="#09090B" />
        <rect x="339" y="113" width="7" height="7" fill="#09090B" />
        <rect x="350" y="113" width="6" height="6" fill="#EF4444" />
        <rect x="368" y="104" width="66" height="4.5" rx="2" fill="#FFFFFF" />
        <rect x="368" y="114" width="46" height="3.5" rx="1.75" fill="#A1A1AA" />

        {/* Lounge Guests Silhouette Groove */}
        {[
          {cx: 50, delay: 0},
          {cx: 510, delay: 0.25},
        ].map((guest) => (
          <motion.g
            key={guest.cx}
            animate={reduce ? undefined : {y: [0, -5, 0]}}
            transition={{duration: 0.85, delay: guest.delay, repeat: Infinity, ease: 'easeInOut'}}
          >
            <circle cx={guest.cx} cy="144" r="11" fill="#18181B" stroke="#EF4444" strokeOpacity="0.5" strokeWidth="1.5" />
            <path
              d={`M${guest.cx - 17} 184 C${guest.cx - 15} 158, ${guest.cx + 15} 158, ${guest.cx + 17} 184 Z`}
              fill="#18181B"
            />
          </motion.g>
        ))}
      </svg>
    </div>
  );
};
