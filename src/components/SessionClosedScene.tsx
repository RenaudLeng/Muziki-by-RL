import {motion, useReducedMotion} from 'motion/react';
import React from 'react';

interface SessionClosedSceneProps {
  variant?: 'client' | 'tv';
}

export const SessionClosedScene: React.FC<SessionClosedSceneProps> = ({variant = 'client'}) => {
  const reduce = useReducedMotion();

  const ariaLabel =
    variant === 'tv'
      ? 'Illustration animée : platine DJ en veille en attente d’ouverture de la Régie DJ pour l’écran TV'
      : 'Illustration animée : platine DJ en veille en attente d’ouverture de la Régie DJ par le gérant';

  return (
    <div
      className="relative mt-6 w-full max-w-[300px] overflow-hidden rounded-2xl border border-white/10 bg-[#050507] px-3 py-2"
      role="img"
      aria-label={ariaLabel}
    >
      {/* Ambient breathing glow */}
      <motion.div
        className="pointer-events-none absolute inset-0"
        animate={
          reduce
            ? undefined
            : {
                opacity: [0.55, 0.95, 0.55],
                scale: [0.98, 1.03, 0.98],
              }
        }
        transition={{duration: 4.2, repeat: Infinity, ease: 'easeInOut'}}
        style={{
          background:
            'radial-gradient(circle at 50% 52%, rgba(239, 68, 68, 0.16) 0%, rgba(245, 158, 11, 0.06) 44%, transparent 74%)',
        }}
      />

      <svg
        viewBox="0 0 320 176"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative z-10 h-auto w-full select-none"
      >
        {/* Soft sound waves expanding in standby */}
        <motion.circle
          cx="128"
          cy="94"
          r="50"
          stroke="#EF4444"
          strokeWidth="1.2"
          strokeOpacity="0.3"
          animate={
            reduce
              ? undefined
              : {
                  scale: [0.96, 1.18, 1.24],
                  opacity: [0.35, 0.12, 0],
                }
          }
          transition={{duration: 3.4, repeat: Infinity, ease: 'easeOut'}}
          style={{transformOrigin: '128px 94px'}}
        />
        <motion.circle
          cx="128"
          cy="94"
          r="50"
          stroke="#F59E0B"
          strokeWidth="1"
          strokeOpacity="0.22"
          animate={
            reduce
              ? undefined
              : {
                  scale: [0.96, 1.16, 1.22],
                  opacity: [0.28, 0.08, 0],
                }
          }
          transition={{duration: 3.4, repeat: Infinity, ease: 'easeOut', delay: 1.7}}
          style={{transformOrigin: '128px 94px'}}
        />

        {/* Turntable / Régie DJ Deck Chassis (gentle floating breath) */}
        <motion.g
          animate={reduce ? undefined : {y: [0, -2.5, 0]}}
          transition={{duration: 4.4, repeat: Infinity, ease: 'easeInOut'}}
        >
          {/* Base chassis */}
          <rect
            x="44"
            y="38"
            width="184"
            height="112"
            rx="16"
            fill="#0C0C10"
            stroke="#27272A"
            strokeWidth="1.8"
          />
          <rect
            x="50"
            y="44"
            width="172"
            height="100"
            rx="12"
            fill="#08080B"
            stroke="#18181B"
            strokeWidth="1.2"
          />

          {/* Platter / Vinyl Disc idling very slowly */}
          <motion.g
            animate={reduce ? undefined : {rotate: 360}}
            transition={{duration: 18, repeat: Infinity, ease: 'linear'}}
            style={{transformOrigin: '128px 94px'}}
          >
            <circle cx="128" cy="94" r="40" fill="#111116" stroke="#3F3F46" strokeWidth="1.6" />
            <circle cx="128" cy="94" r="32" stroke="#27272A" strokeWidth="1.1" strokeDasharray="16 6" />
            <circle cx="128" cy="94" r="24" stroke="#27272A" strokeWidth="1" strokeDasharray="10 8" />
            <circle cx="128" cy="94" r="14" fill="#EF4444" fillOpacity="0.22" stroke="#EF4444" strokeWidth="1.4" />
            <circle cx="128" cy="94" r="4.2" fill="#E4E4E7" />
            {/* Light glint on vinyl */}
            <path d="M101 70 A34 34 0 0 1 134 60" stroke="#FFFFFF" strokeOpacity="0.24" strokeWidth="1.5" strokeLinecap="round" />
          </motion.g>

          {/* Standby LED pulsing on chassis */}
          <motion.circle
            cx="65"
            cy="58"
            r="3.8"
            fill="#F59E0B"
            animate={reduce ? undefined : {opacity: [0.35, 1, 0.35], scale: [0.92, 1.12, 0.92]}}
            transition={{duration: 2.2, repeat: Infinity, ease: 'easeInOut'}}
            style={{transformOrigin: '65px 58px'}}
          />
          <text x="74" y="61" fill="#A1A1AA" fontSize="8" fontWeight="700" fontFamily="sans-serif">
            VEILLE
          </text>

          {/* Resting Tonearm gently swaying in standby */}
          <circle cx="194" cy="64" r="8" fill="#18181B" stroke="#52525B" strokeWidth="1.4" />
          <motion.g
            animate={reduce ? undefined : {rotate: [-3, 2.5, -3]}}
            transition={{duration: 4.8, repeat: Infinity, ease: 'easeInOut'}}
            style={{transformOrigin: '194px 64px'}}
          >
            <path
              d="M194 64 L184 108 L175 118"
              stroke="#D4D4D8"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <rect
              x="169"
              y="115"
              width="10"
              height="6"
              rx="2"
              transform="rotate(-38 169 115)"
              fill="#EF4444"
            />
          </motion.g>

          {/* Bottom gentle equalizer bars waiting to rise */}
          {[0, 1, 2, 3, 4].map((idx) => (
            <motion.rect
              key={idx}
              x={62 + idx * 8}
              y={128}
              width="4"
              height="8"
              rx="2"
              fill={idx < 2 ? '#EF4444' : '#52525B'}
              animate={
                reduce
                  ? undefined
                  : {
                      scaleY: [0.45, 1.05, 0.45],
                      opacity: [0.4, 0.85, 0.4],
                    }
              }
              transition={{
                duration: 2.1,
                repeat: Infinity,
                ease: 'easeInOut',
                delay: idx * 0.22,
              }}
              style={{transformOrigin: `${64 + idx * 8}px 136px`}}
            />
          ))}
        </motion.g>

        {/* Right Side: "Régie DJ" Power Switch Card waiting for activation */}
        <motion.g
          animate={reduce ? undefined : {y: [0, 2.5, 0]}}
          transition={{duration: 4.4, repeat: Infinity, ease: 'easeInOut', delay: 0.4}}
        >
          <rect
            x="238"
            y="60"
            width="62"
            height="68"
            rx="12"
            fill="#111116"
            stroke="#27272A"
            strokeWidth="1.5"
          />
          <text x="269" y="79" textAnchor="middle" fill="#D4D4D8" fontSize="8.5" fontWeight="700" fontFamily="sans-serif">
            RÉGIE DJ
          </text>

          {/* Toggle track */}
          <rect
            x="251"
            y="89"
            width="36"
            height="18"
            rx="9"
            fill="#18181B"
            stroke="#3F3F46"
            strokeWidth="1.4"
          />
          {/* Sliding toggle knob hinting gently to turn ON */}
          <motion.circle
            cx="260"
            cy="98"
            r="6.2"
            fill="#EF4444"
            animate={reduce ? undefined : {cx: [260, 267, 260]}}
            transition={{duration: 2.8, repeat: Infinity, ease: 'easeInOut'}}
          />
          <text x="269" y="120" textAnchor="middle" fill="#A1A1AA" fontSize="7.5" fontWeight="600" fontFamily="sans-serif">
            Hors ligne
          </text>
        </motion.g>

        {/* Floating musical notes drifting gently upward in wait */}
        <motion.g
          animate={
            reduce
              ? undefined
              : {
                  y: [4, -10, 4],
                  opacity: [0.35, 0.9, 0.35],
                }
          }
          transition={{duration: 3.6, repeat: Infinity, ease: 'easeInOut'}}
        >
          <path
            d="M254 44 V28 L266 25 V41"
            stroke="#EF4444"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="251" cy="45" r="3" fill="#EF4444" />
          <circle cx="263" cy="42" r="3" fill="#EF4444" />
        </motion.g>

        <motion.g
          animate={
            reduce
              ? undefined
              : {
                  y: [2, -8, 2],
                  opacity: [0.25, 0.75, 0.25],
                }
          }
          transition={{duration: 4.1, repeat: Infinity, ease: 'easeInOut', delay: 1.1}}
        >
          <path
            d="M286 48 V36"
            stroke="#F59E0B"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path d="M286 36 L293 38" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
          <circle cx="283.5" cy="49" r="2.6" fill="#F59E0B" />
        </motion.g>
      </svg>
    </div>
  );
};
