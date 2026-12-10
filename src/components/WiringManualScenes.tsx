import {motion, useReducedMotion} from 'motion/react';
import React from 'react';

interface WiringOverviewSceneProps {
  activeStep?: number;
}

export const WiringOverviewScene: React.FC<WiringOverviewSceneProps> = ({activeStep}) => {
  const reduce = useReducedMotion();
  const focusClients = activeStep === undefined || activeStep === 0;
  const focusRegie = activeStep === undefined || activeStep === 1;
  const focusOutputs = activeStep === undefined || activeStep === 2;

  return (
    <div
      className="relative w-full overflow-hidden rounded-2xl border border-white/10 bg-[#050507]"
      role="img"
      aria-label="Schéma animé : les téléphones clients envoient leurs choix à la Régie DJ, qui envoie le son vers l'enceinte Bluetooth et l'image vers la TV"
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(239, 68, 68, 0.16) 0%, rgba(10, 10, 12, 0.45) 55%, #050507 100%)',
        }}
      />
      <svg
        viewBox="0 0 720 264"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative z-10 h-auto w-full select-none"
      >
        {/* Zone 1: Client Phones */}
        <motion.g
          animate={{opacity: focusClients ? 1 : 0.42}}
          transition={{duration: 0.35}}
        >
          <rect
            x="20"
            y="34"
            width="164"
            height="196"
            rx="16"
            fill="#0B0B0E"
            stroke={activeStep === 0 ? '#EF4444' : '#27272A'}
            strokeWidth={activeStep === 0 ? '2.2' : '1.6'}
          />
          <text x="102" y="58" textAnchor="middle" fill="#E4E4E7" fontSize="11" fontWeight="700" fontFamily="sans-serif">
            1. CLIENTS EN SALLE
          </text>

          {/* Left Phone bobbing gently */}
          <motion.g
            animate={reduce ? undefined : {y: [0, -3.5, 0]}}
            transition={{duration: 2.4, repeat: Infinity, ease: 'easeInOut'}}
          >
            <rect x="42" y="78" width="50" height="86" rx="9" fill="#18181B" stroke="#52525B" strokeWidth="1.6" />
            <rect x="48" y="87" width="38" height="62" rx="4" fill="#09090B" />
            <rect x="53" y="96" width="28" height="6" rx="2" fill="#EF4444" />
            <rect x="53" y="108" width="24" height="4" rx="2" fill="#E4E4E7" />
            <rect x="53" y="117" width="20" height="4" rx="2" fill="#71717A" />
            <rect x="53" y="130" width="28" height="10" rx="3" fill="#EF4444" />
          </motion.g>

          {/* Right Phone bobbing offset */}
          <motion.g
            animate={reduce ? undefined : {y: [0, 3.5, 0]}}
            transition={{duration: 2.6, repeat: Infinity, ease: 'easeInOut', delay: 0.4}}
          >
            <rect x="110" y="88" width="50" height="86" rx="9" fill="#18181B" stroke="#52525B" strokeWidth="1.6" />
            <rect x="116" y="97" width="38" height="62" rx="4" fill="#09090B" />
            <rect x="121" y="106" width="28" height="6" rx="2" fill="#EF4444" />
            <rect x="121" y="118" width="22" height="4" rx="2" fill="#E4E4E7" />
            <rect x="121" y="127" width="18" height="4" rx="2" fill="#71717A" />
            <rect x="121" y="140" width="28" height="10" rx="3" fill="#10B981" />
          </motion.g>

          {/* Floating music note rising from phones */}
          <motion.g
            animate={reduce ? undefined : {y: [2, -10, -16], opacity: [0, 1, 0]}}
            transition={{duration: 2.1, repeat: Infinity, ease: 'easeOut'}}
          >
            <path d="M98 74 V60 L108 57 V71" stroke="#EF4444" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="95" cy="75" r="3" fill="#EF4444" />
            <circle cx="105" cy="72" r="3" fill="#EF4444" />
          </motion.g>

          <text x="102" y="198" textAnchor="middle" fill="#A1A1AA" fontSize="9.5" fontFamily="sans-serif">
            Télécommandes Wi-Fi / 4G
          </text>
          <text x="102" y="213" textAnchor="middle" fill="#71717A" fontSize="9" fontFamily="sans-serif">
            (Aucun son sur ces téléphones)
          </text>
        </motion.g>

        {/* Animated Signal Flow: Clients -> Regie */}
        <path d="M190 132 H250" stroke="#EF4444" strokeOpacity="0.35" strokeWidth="2.5" strokeDasharray="5 5" />
        <motion.path
          d="M190 132 H250"
          stroke="#EF4444"
          strokeWidth="2.5"
          strokeDasharray="6 10"
          animate={reduce ? undefined : {strokeDashoffset: [32, 0]}}
          transition={{duration: 1.2, repeat: Infinity, ease: 'linear'}}
        />
        <motion.circle
          cy="132"
          r="4"
          fill="#EF4444"
          animate={reduce ? {cx: 220} : {cx: [192, 248], opacity: [0, 1, 1, 0]}}
          transition={{duration: 1.4, repeat: Infinity, ease: 'easeInOut'}}
        />
        <path d="M242 126 L250 132 L242 138" stroke="#EF4444" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <text x="220" y="117" textAnchor="middle" fill="#FCA5A5" fontSize="9" fontWeight="700" fontFamily="sans-serif">
          Choix
        </text>

        {/* Zone 2: Regie DJ (Audio + Control Hub) */}
        <motion.g
          animate={{opacity: focusRegie ? 1 : 0.45}}
          transition={{duration: 0.35}}
        >
          <rect
            x="256"
            y="24"
            width="204"
            height="216"
            rx="18"
            fill="#101014"
            stroke="#EF4444"
            strokeWidth={activeStep === 1 ? '2.8' : '2.2'}
          />
          <text x="358" y="48" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="800" fontFamily="sans-serif">
            2. POSTE RÉGIE DJ
          </text>
          <text x="358" y="64" textAnchor="middle" fill="#FCA5A5" fontSize="9.5" fontWeight="600" fontFamily="sans-serif">
            PC portable ou tablette du bar
          </text>

          {/* Laptop body */}
          <rect x="292" y="76" width="132" height="84" rx="8" fill="#18181B" stroke="#3F3F46" strokeWidth="1.8" />
          <rect x="300" y="84" width="116" height="68" rx="4" fill="#050507" />

          {/* Spinning Vinyl Record inside Regie */}
          <motion.g
            style={{transformOrigin: '332px 118px'}}
            animate={reduce ? undefined : {rotate: 360}}
            transition={{duration: 3.6, repeat: Infinity, ease: 'linear'}}
          >
            <circle cx="332" cy="118" r="22" fill="#141418" stroke="#3F3F46" strokeWidth="1.5" />
            <circle cx="332" cy="118" r="15" stroke="#27272A" strokeDasharray="5 4" strokeWidth="1.3" />
            <circle cx="332" cy="118" r="7.5" fill="#EF4444" />
            <circle cx="332" cy="118" r="2.2" fill="#FFFFFF" />
            <circle cx="332" cy="100" r="1.5" fill="#FCA5A5" />
          </motion.g>

          {/* Animated Live Equalizer Bars inside Regie */}
          {[
            {x: 366, h: 14, dur: 0.48},
            {x: 376, h: 26, dur: 0.4},
            {x: 386, h: 19, dur: 0.56},
            {x: 396, h: 28, dur: 0.44},
          ].map((b, idx) => (
            <motion.rect
              key={b.x}
              x={b.x}
              y={132 - b.h}
              width="5.5"
              height={b.h}
              rx="2.75"
              fill={idx % 2 === 0 ? '#EF4444' : '#10B981'}
              style={{transformOrigin: `${b.x + 2.75}px 132px`}}
              animate={reduce ? undefined : {scaleY: [0.35, 1.08, 0.5, 1]}}
              transition={{duration: b.dur, repeat: Infinity, repeatType: 'mirror'}}
            />
          ))}
          <rect x="366" y="92" width="36" height="4" rx="2" fill="#FFFFFF" />
          <rect x="366" y="140" width="36" height="3.5" rx="1.75" fill="#52525B" />

          {/* Laptop base */}
          <path d="M280 162 H436 L426 172 H290 Z" fill="#27272A" />

          <text x="358" y="196" textAnchor="middle" fill="#FFFFFF" fontSize="10.2" fontWeight="700" fontFamily="sans-serif">
            C’est ICI que sort TOUT le son
          </text>
          <text x="358" y="213" textAnchor="middle" fill="#A1A1AA" fontSize="9" fontFamily="sans-serif">
            Vos MP3 locaux + Audio YouTube
          </text>
        </motion.g>

        {/* Top Animated Audio Path: Regie -> Bluetooth Speaker */}
        <path d="M466 84 C495 84, 502 68, 532 68" stroke="#10B981" strokeOpacity="0.35" strokeWidth="2.8" strokeLinecap="round" />
        <motion.path
          d="M466 84 C495 84, 502 68, 532 68"
          stroke="#10B981"
          strokeWidth="2.8"
          strokeDasharray="6 10"
          strokeLinecap="round"
          animate={reduce ? undefined : {strokeDashoffset: [32, 0]}}
          transition={{duration: 0.95, repeat: Infinity, ease: 'linear'}}
        />
        <path d="M525 62 L534 68 L525 74" stroke="#10B981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <text x="498" y="54" textAnchor="middle" fill="#6EE7B7" fontSize="9.5" fontWeight="800" fontFamily="sans-serif">
          SON
        </text>

        {/* Bottom Animated Video Path: Regie -> TV Screen */}
        <path d="M466 174 C495 174, 502 188, 532 188" stroke="#E4E4E7" strokeOpacity="0.35" strokeWidth="2.4" strokeLinecap="round" />
        <motion.path
          d="M466 174 C495 174, 502 188, 532 188"
          stroke="#E4E4E7"
          strokeWidth="2.4"
          strokeDasharray="6 10"
          strokeLinecap="round"
          animate={reduce ? undefined : {strokeDashoffset: [32, 0]}}
          transition={{duration: 1.4, repeat: Infinity, ease: 'linear'}}
        />
        <path d="M525 182 L534 188 L525 194" stroke="#E4E4E7" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <text x="498" y="164" textAnchor="middle" fill="#E4E4E7" fontSize="9.5" fontWeight="700" fontFamily="sans-serif">
          IMAGE
        </text>

        {/* Zone 3A & 3B: Outputs */}
        <motion.g
          animate={{opacity: focusOutputs ? 1 : 0.42}}
          transition={{duration: 0.35}}
        >
          {/* Zone 3A: Bluetooth Speaker */}
          <rect
            x="540"
            y="20"
            width="160"
            height="96"
            rx="14"
            fill="#0B0B0E"
            stroke="#10B981"
            strokeOpacity={activeStep === 2 ? '0.95' : '0.65'}
            strokeWidth={activeStep === 2 ? '2.2' : '1.8'}
          />
          <rect x="556" y="34" width="38" height="68" rx="8" fill="#18181B" stroke="#3F3F46" strokeWidth="1.5" />
          <circle cx="575" cy="52" r="8" fill="#09090B" stroke="#52525B" strokeWidth="1.4" />
          <motion.circle
            cx="575"
            cy="52"
            r="3.8"
            fill="#10B981"
            style={{transformOrigin: '575px 52px'}}
            animate={reduce ? undefined : {scale: [1, 1.32, 1]}}
            transition={{duration: 0.58, repeat: Infinity, repeatType: 'reverse'}}
          />
          <circle cx="575" cy="79" r="13" fill="#09090B" stroke="#52525B" strokeWidth="1.4" />
          <motion.circle
            cx="575"
            cy="79"
            r="6.5"
            fill="#27272A"
            stroke="#10B981"
            strokeWidth="1.8"
            style={{transformOrigin: '575px 79px'}}
            animate={reduce ? undefined : {scale: [1, 1.22, 1]}}
            transition={{duration: 0.58, repeat: Infinity, repeatType: 'reverse'}}
          />
          {/* Sound rings radiating out of speaker */}
          <motion.path
            d="M598 46 C603 52, 603 62, 598 68"
            stroke="#10B981"
            strokeWidth="1.8"
            strokeLinecap="round"
            animate={reduce ? undefined : {opacity: [0.2, 1, 0.2], x: [0, 2, 0]}}
            transition={{duration: 0.9, repeat: Infinity}}
          />
          <text x="610" y="52" fill="#FFFFFF" fontSize="10.5" fontWeight="700" fontFamily="sans-serif">
            3. ENCEINTE
          </text>
          <text x="610" y="68" fill="#6EE7B7" fontSize="9.5" fontWeight="600" fontFamily="sans-serif">
            Bluetooth / Câble
          </text>
          <text x="610" y="84" fill="#A1A1AA" fontSize="8.8" fontFamily="sans-serif">
            Reliée à la Régie
          </text>

          {/* Zone 3B: TV Screen */}
          <rect
            x="540"
            y="134"
            width="160"
            height="106"
            rx="14"
            fill="#0B0B0E"
            stroke={activeStep === 2 ? '#EF4444' : '#3F3F46'}
            strokeWidth={activeStep === 2 ? '2.2' : '1.8'}
          />
          <rect x="554" y="148" width="66" height="44" rx="6" fill="#050507" stroke="#EF4444" strokeOpacity="0.7" strokeWidth="1.5" />
          {/* Animated TV clip play progress */}
          <rect x="560" y="154" width="32" height="22" rx="3" fill="#18181B" />
          <motion.polygon
            points="573,160 573,170 582,165"
            fill="#EF4444"
            animate={reduce ? undefined : {opacity: [0.55, 1, 0.55]}}
            transition={{duration: 1.4, repeat: Infinity}}
          />
          <rect x="560" y="180" width="32" height="3.5" rx="1.75" fill="#27272A" />
          <motion.rect
            x="560"
            y="180"
            width="24"
            height="3.5"
            rx="1.75"
            fill="#EF4444"
            style={{transformOrigin: '560px 181px'}}
            animate={reduce ? undefined : {scaleX: [0.2, 1, 0.2]}}
            transition={{duration: 3.4, repeat: Infinity, ease: 'easeInOut'}}
          />
          <rect x="596" y="155" width="18" height="18" rx="2" fill="#FFFFFF" />
          <rect x="577" y="194" width="20" height="4" fill="#27272A" />
          <text x="630" y="164" fill="#FFFFFF" fontSize="10.5" fontWeight="700" fontFamily="sans-serif">
            4. ÉCRAN TV
          </text>
          <text x="630" y="180" fill="#E4E4E7" fontSize="9" fontFamily="sans-serif">
            Clips, QR & File
          </text>
          <text x="630" y="196" fill="#FCA5A5" fontSize="9" fontWeight="700" fontFamily="sans-serif">
            Son TV coupé
          </text>
          <text x="620" y="224" textAnchor="middle" fill="#71717A" fontSize="8.8" fontFamily="sans-serif">
            HDMI (top) ou Wi-Fi Smart TV
          </text>
        </motion.g>
      </svg>
    </div>
  );
};

export const WiringOptionHdmiScene: React.FC = () => {
  const reduce = useReducedMotion();

  return (
    <div
      className="relative w-full overflow-hidden rounded-xl border border-white/10 bg-[#050507]"
      role="img"
      aria-label="Dessin animé du montage A recommandé : un PC portable relié en HDMI à la TV et en Bluetooth ou câble Jack à l'enceinte"
    >
      <svg viewBox="0 0 640 220" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-auto w-full select-none">
        {/* Left: Speaker */}
        <rect x="24" y="42" width="136" height="136" rx="14" fill="#0B0B0E" stroke="#10B981" strokeOpacity="0.7" strokeWidth="1.8" />
        <rect x="64" y="58" width="56" height="78" rx="9" fill="#18181B" stroke="#3F3F46" strokeWidth="1.6" />
        <motion.circle
          cx="92"
          cy="80"
          r="10"
          fill="#09090B"
          stroke="#10B981"
          strokeWidth="1.8"
          style={{transformOrigin: '92px 80px'}}
          animate={reduce ? undefined : {scale: [1, 1.15, 1]}}
          transition={{duration: 0.65, repeat: Infinity, repeatType: 'reverse'}}
        />
        <circle cx="92" cy="112" r="15" fill="#09090B" stroke="#52525B" strokeWidth="1.6" />
        <motion.circle
          cx="92"
          cy="112"
          r="6.5"
          fill="#10B981"
          style={{transformOrigin: '92px 112px'}}
          animate={reduce ? undefined : {scale: [1, 1.32, 1]}}
          transition={{duration: 0.65, repeat: Infinity, repeatType: 'reverse'}}
        />
        <text x="92" y="156" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="700" fontFamily="sans-serif">
          Enceinte / Sono
        </text>
        <text x="92" y="170" textAnchor="middle" fill="#6EE7B7" fontSize="9" fontFamily="sans-serif">
          Bluetooth ou Câble Jack
        </text>

        {/* Animated Link PC -> Speaker */}
        <path d="M230 110 H162" stroke="#10B981" strokeOpacity="0.3" strokeWidth="3" strokeDasharray="5 4" />
        <motion.path
          d="M230 110 H162"
          stroke="#10B981"
          strokeWidth="3"
          strokeDasharray="6 10"
          animate={reduce ? undefined : {strokeDashoffset: [32, 0]}}
          transition={{duration: 0.9, repeat: Infinity, ease: 'linear'}}
        />
        <circle cx="196" cy="94" r="10" fill="#0B0B0E" stroke="#10B981" strokeWidth="1.5" />
        <path d="M193 89 L199 94 L193 99 M196 87 V101 L200 97 L192 91" stroke="#6EE7B7" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        <text x="196" y="128" textAnchor="middle" fill="#6EE7B7" fontSize="9" fontWeight="700" fontFamily="sans-serif">
          AUDIO
        </text>

        {/* Center: PC Portable Regie */}
        <rect x="234" y="34" width="172" height="152" rx="16" fill="#101014" stroke="#EF4444" strokeWidth="2" />
        <rect x="260" y="54" width="120" height="74" rx="7" fill="#18181B" stroke="#3F3F46" strokeWidth="1.5" />
        <rect x="267" y="61" width="106" height="60" rx="4" fill="#050507" />
        <rect x="275" y="70" width="46" height="42" rx="4" fill="#18181B" stroke="#EF4444" strokeOpacity="0.7" strokeWidth="1.2" />
        {/* Spinning mini-disc inside Screen 1 */}
        <motion.g
          style={{transformOrigin: '298px 82px'}}
          animate={reduce ? undefined : {rotate: 360}}
          transition={{duration: 3.5, repeat: Infinity, ease: 'linear'}}
        >
          <circle cx="298" cy="82" r="7" fill="#09090B" stroke="#EF4444" strokeWidth="1.4" />
          <circle cx="298" cy="77" r="1.3" fill="#FFFFFF" />
        </motion.g>
        <text x="298" y="101" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="700" fontFamily="sans-serif">
          Régie DJ
        </text>

        <rect x="327" y="70" width="38" height="42" rx="4" fill="#121216" stroke="#3F3F46" strokeWidth="1" />
        <text x="346" y="88" textAnchor="middle" fill="#E4E4E7" fontSize="8" fontWeight="700" fontFamily="sans-serif">
          Écran 2
        </text>
        <text x="346" y="100" textAnchor="middle" fill="#A1A1AA" fontSize="7" fontFamily="sans-serif">
          Mode TV
        </text>
        <path d="M250 130 H390 L382 138 H258 Z" fill="#27272A" />
        <text x="320" y="158" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="700" fontFamily="sans-serif">
          1 seul PC au bar
        </text>
        <text x="320" y="172" textAnchor="middle" fill="#A1A1AA" fontSize="9" fontFamily="sans-serif">
          Mode « Étendre l’écran »
        </text>

        {/* Animated Link PC -> TV (HDMI) */}
        <path d="M408 110 H476" stroke="#EF4444" strokeWidth="4" strokeLinecap="round" strokeOpacity="0.4" />
        <motion.circle
          cy="110"
          r="4.2"
          fill="#FFFFFF"
          animate={reduce ? {cx: 442} : {cx: [410, 474], opacity: [0.3, 1, 0.3]}}
          transition={{duration: 1.1, repeat: Infinity, ease: 'easeInOut'}}
        />
        <rect x="424" y="84" width="36" height="16" rx="4" fill="#EF4444" />
        <text x="442" y="95" textAnchor="middle" fill="#FFFFFF" fontSize="8.5" fontWeight="800" fontFamily="sans-serif">
          HDMI
        </text>
        <text x="442" y="128" textAnchor="middle" fill="#FCA5A5" fontSize="9" fontWeight="700" fontFamily="sans-serif">
          VIDÉO
        </text>

        {/* Right: TV */}
        <rect x="480" y="42" width="136" height="136" rx="14" fill="#0B0B0E" stroke="#3F3F46" strokeWidth="1.8" />
        <rect x="498" y="58" width="100" height="62" rx="6" fill="#050507" stroke="#EF4444" strokeWidth="1.6" />
        <rect x="506" y="66" width="52" height="36" rx="3" fill="#18181B" />
        <motion.polygon
          points="527,77 527,91 539,84"
          fill="#EF4444"
          animate={reduce ? undefined : {scale: [1, 1.15, 1]}}
          style={{transformOrigin: '532px 84px'}}
          transition={{duration: 1.2, repeat: Infinity}}
        />
        <rect x="564" y="66" width="26" height="26" rx="3" fill="#FFFFFF" />
        <rect x="538" y="122" width="20" height="6" fill="#27272A" />
        <rect x="524" y="128" width="48" height="4" rx="2" fill="#3F3F46" />
        <text x="548" y="156" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="700" fontFamily="sans-serif">
          TV de la salle
        </text>
        <text x="548" y="170" textAnchor="middle" fill="#10B981" fontSize="9" fontWeight="600" fontFamily="sans-serif">
          0 décalage son / image
        </text>
      </svg>
    </div>
  );
};

export const WiringOptionWifiScene: React.FC = () => {
  const reduce = useReducedMotion();

  return (
    <div
      className="relative w-full overflow-hidden rounded-xl border border-white/10 bg-[#050507]"
      role="img"
      aria-label="Dessin animé du montage B sans câble HDMI : l'enceinte reste connectée à l'appareil Régie et la Smart TV ouvre la page Écran TV en Wi-Fi avec le son coupé"
    >
      <svg viewBox="0 0 640 220" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-auto w-full select-none">
        {/* Left: Speaker */}
        <rect x="24" y="42" width="136" height="136" rx="14" fill="#0B0B0E" stroke="#10B981" strokeOpacity="0.7" strokeWidth="1.8" />
        <rect x="64" y="58" width="56" height="78" rx="9" fill="#18181B" stroke="#3F3F46" strokeWidth="1.6" />
        <circle cx="92" cy="80" r="10" fill="#09090B" stroke="#10B981" strokeWidth="1.6" />
        <circle cx="92" cy="112" r="15" fill="#09090B" stroke="#52525B" strokeWidth="1.6" />
        <motion.circle
          cx="92"
          cy="112"
          r="6.5"
          fill="#10B981"
          style={{transformOrigin: '92px 112px'}}
          animate={reduce ? undefined : {scale: [1, 1.3, 1]}}
          transition={{duration: 0.65, repeat: Infinity, repeatType: 'reverse'}}
        />
        <text x="92" y="156" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="700" fontFamily="sans-serif">
          Enceinte Bluetooth
        </text>
        <text x="92" y="170" textAnchor="middle" fill="#6EE7B7" fontSize="9" fontFamily="sans-serif">
          Jamais reliée à la TV
        </text>

        {/* Animated Bluetooth link Regie -> Speaker */}
        <path d="M230 110 H162" stroke="#10B981" strokeOpacity="0.3" strokeWidth="3" strokeDasharray="5 4" />
        <motion.path
          d="M230 110 H162"
          stroke="#10B981"
          strokeWidth="3"
          strokeDasharray="6 10"
          animate={reduce ? undefined : {strokeDashoffset: [32, 0]}}
          transition={{duration: 0.9, repeat: Infinity, ease: 'linear'}}
        />
        <text x="196" y="96" textAnchor="middle" fill="#6EE7B7" fontSize="9" fontWeight="700" fontFamily="sans-serif">
          Bluetooth
        </text>
        <text x="196" y="128" textAnchor="middle" fill="#6EE7B7" fontSize="9" fontWeight="700" fontFamily="sans-serif">
          AUDIO
        </text>

        {/* Center: Regie Tablet/Phone/PC */}
        <rect x="234" y="34" width="172" height="152" rx="16" fill="#101014" stroke="#EF4444" strokeWidth="2" />
        <rect x="274" y="52" width="92" height="74" rx="10" fill="#18181B" stroke="#52525B" strokeWidth="1.6" />
        <rect x="282" y="60" width="76" height="58" rx="5" fill="#050507" />
        {/* Spinning disc inside Regie Tablet */}
        <motion.g
          style={{transformOrigin: '320px 83px'}}
          animate={reduce ? undefined : {rotate: 360}}
          transition={{duration: 3.5, repeat: Infinity, ease: 'linear'}}
        >
          <circle cx="320" cy="83" r="14" fill="#141418" stroke="#EF4444" strokeWidth="1.6" />
          <circle cx="320" cy="83" r="5" fill="#EF4444" />
          <circle cx="320" cy="73" r="1.6" fill="#FFFFFF" />
        </motion.g>
        <rect x="292" y="105" width="56" height="5" rx="2.5" fill="#E4E4E7" />
        <text x="320" y="148" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="700" fontFamily="sans-serif">
          Régie DJ (Comptoir)
        </text>
        <text x="320" y="164" textAnchor="middle" fill="#FBBF24" fontSize="8.8" fontWeight="600" fontFamily="sans-serif">
          Garder l’écran allumé
        </text>

        {/* Animated Wi-Fi cloud sync between Regie and Smart TV */}
        <path d="M408 110 H476" stroke="#A1A1AA" strokeOpacity="0.35" strokeWidth="2.5" strokeDasharray="4 4" />
        <motion.path
          d="M408 110 H476"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeDasharray="6 10"
          animate={reduce ? undefined : {strokeDashoffset: [32, 0]}}
          transition={{duration: 1.4, repeat: Infinity, ease: 'linear'}}
        />
        <motion.path
          d="M432 88 C437 83, 447 83, 452 88"
          stroke="#FFFFFF"
          strokeWidth="1.8"
          strokeLinecap="round"
          animate={reduce ? undefined : {opacity: [0.3, 1, 0.3]}}
          transition={{duration: 1.2, repeat: Infinity}}
        />
        <text x="442" y="101" textAnchor="middle" fill="#E4E4E7" fontSize="9" fontWeight="700" fontFamily="sans-serif">
          Wi-Fi
        </text>
        <text x="442" y="128" textAnchor="middle" fill="#A1A1AA" fontSize="8.5" fontFamily="sans-serif">
          En direct
        </text>

        {/* Right: Smart TV */}
        <rect x="480" y="42" width="136" height="136" rx="14" fill="#0B0B0E" stroke="#3F3F46" strokeWidth="1.8" />
        <rect x="498" y="58" width="100" height="62" rx="6" fill="#050507" stroke="#52525B" strokeWidth="1.6" />
        <rect x="506" y="66" width="52" height="36" rx="3" fill="#18181B" />
        <text x="532" y="83" textAnchor="middle" fill="#E4E4E7" fontSize="8" fontWeight="700" fontFamily="sans-serif">
          Écran TV
        </text>
        {/* Subtle mute badge inside TV */}
        <motion.text
          x="532"
          y="95"
          textAnchor="middle"
          fill="#FCA5A5"
          fontSize="7"
          fontWeight="700"
          fontFamily="sans-serif"
          animate={reduce ? undefined : {opacity: [0.55, 1, 0.55]}}
          transition={{duration: 1.6, repeat: Infinity}}
        >
          SON COUPÉ
        </motion.text>
        <rect x="564" y="66" width="26" height="26" rx="3" fill="#FFFFFF" />
        <rect x="538" y="122" width="20" height="6" fill="#27272A" />
        <rect x="524" y="128" width="48" height="4" rx="2" fill="#3F3F46" />
        <text x="548" y="156" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="700" fontFamily="sans-serif">
          Smart TV (Wi-Fi)
        </text>
        <text x="548" y="170" textAnchor="middle" fill="#FCA5A5" fontSize="9" fontWeight="600" fontFamily="sans-serif">
          Son TV coupé (Muet)
        </text>
      </svg>
    </div>
  );
};
