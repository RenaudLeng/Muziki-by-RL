import React, {useEffect, useRef} from 'react';
import {getAudioFrequencyLevels} from '../services/audioNormalizer';
import {TvThemeId} from '../types/miziki';

interface LiveVisualizerProps {
  isPlaying: boolean;
  barCount?: number;
  variant?: 'stage' | 'tv' | 'badge' | 'idle';
  themeId?: TvThemeId;
  className?: string;
}

const BAR_PRESETS = [
  {speed: 4.3, phase: 0.2, min: 0.22, max: 0.96},
  {speed: 5.7, phase: 1.1, min: 0.28, max: 0.88},
  {speed: 3.9, phase: 2.3, min: 0.18, max: 1.0},
  {speed: 6.1, phase: 0.7, min: 0.25, max: 0.82},
  {speed: 4.8, phase: 1.9, min: 0.22, max: 0.94},
  {speed: 5.3, phase: 2.9, min: 0.26, max: 0.9},
  {speed: 4.1, phase: 0.4, min: 0.2, max: 0.98},
  {speed: 6.4, phase: 1.6, min: 0.24, max: 0.85},
  {speed: 4.6, phase: 2.6, min: 0.22, max: 0.92},
  {speed: 5.9, phase: 0.9, min: 0.25, max: 0.88},
  {speed: 4.2, phase: 1.5, min: 0.2, max: 0.96},
  {speed: 5.1, phase: 2.1, min: 0.28, max: 0.9},
  {speed: 6.0, phase: 0.5, min: 0.22, max: 0.84},
  {speed: 4.5, phase: 1.8, min: 0.24, max: 0.95},
  {speed: 5.5, phase: 0.3, min: 0.2, max: 0.93},
  {speed: 4.0, phase: 2.4, min: 0.26, max: 0.99},
  {speed: 6.2, phase: 1.2, min: 0.22, max: 0.87},
  {speed: 4.9, phase: 2.7, min: 0.24, max: 0.95},
  {speed: 5.6, phase: 0.8, min: 0.2, max: 0.91},
  {speed: 4.4, phase: 2.0, min: 0.28, max: 0.97},
  {speed: 6.3, phase: 1.4, min: 0.22, max: 0.86},
  {speed: 4.7, phase: 2.5, min: 0.25, max: 0.94},
  {speed: 5.2, phase: 0.6, min: 0.2, max: 0.9},
  {speed: 5.8, phase: 1.7, min: 0.24, max: 0.92},
];

function getBarGradientClass(index: number, themeId: TvThemeId): string {
  if (themeId === 'gold') {
    if (index % 4 === 0) return 'bg-gradient-to-t from-amber-600 via-amber-400 to-yellow-200';
    if (index % 2 === 0) return 'bg-gradient-to-t from-amber-700 via-amber-500 to-amber-200';
    return 'bg-gradient-to-t from-yellow-700 via-amber-400 to-white';
  }
  if (themeId === 'afro') {
    if (index % 4 === 0) return 'bg-gradient-to-t from-orange-600 via-amber-500 to-yellow-200';
    if (index % 2 === 0) return 'bg-gradient-to-t from-emerald-700 via-emerald-500 to-lime-200';
    return 'bg-gradient-to-t from-orange-700 via-orange-500 to-amber-200';
  }
  if (themeId === 'emerald') {
    if (index % 4 === 0) return 'bg-gradient-to-t from-emerald-700 via-emerald-400 to-amber-200';
    if (index % 2 === 0) return 'bg-gradient-to-t from-emerald-800 via-emerald-500 to-teal-200';
    return 'bg-gradient-to-t from-teal-700 via-emerald-400 to-yellow-200';
  }
  if (index % 4 === 0) return 'bg-gradient-to-t from-red-600 via-red-500 to-amber-300';
  if (index % 2 === 0) return 'bg-gradient-to-t from-red-700 via-red-500 to-rose-300';
  return 'bg-gradient-to-t from-rose-700 via-red-500 to-amber-200';
}

/**
 * Audio equalizer bars driven via requestAnimationFrame on DOM refs.
 * Uses real-time Web Audio FFT spectrum data whenever local audio is flowing,
 * with smooth fallback waves for muted/YouTube/standby modes.
 */
export const LiveVisualizer: React.FC<LiveVisualizerProps> = React.memo(
  ({
    isPlaying,
    barCount = 12,
    variant = 'stage',
    themeId = 'crimson',
    className = '',
  }) => {
    const barRefs = useRef<Array<HTMLSpanElement | null>>([]);
    const smoothedRef = useRef<number[]>([]);
    const lastFrameMsRef = useRef(0);
    const count = Math.max(3, Math.min(BAR_PRESETS.length, barCount));

    useEffect(() => {
      let rafId = 0;
      const minIntervalMs = variant === 'tv' ? 45 : 65;

      const renderFrame = (timeMs: number) => {
        if (typeof document !== 'undefined' && document.hidden) {
          if (isPlaying || variant === 'idle') {
            rafId = window.requestAnimationFrame(renderFrame);
          }
          return;
        }

        if (lastFrameMsRef.current > 0 && timeMs - lastFrameMsRef.current < minIntervalMs) {
          if (isPlaying || variant === 'idle') {
            rafId = window.requestAnimationFrame(renderFrame);
          }
          return;
        }
        lastFrameMsRef.current = timeMs;

        const t = timeMs / 1000;
        const liveSpectrum =
          isPlaying && variant !== 'idle' ? getAudioFrequencyLevels(count) : null;

        for (let i = 0; i < count; i++) {
          const el = barRefs.current[i];
          if (!el) continue;
          const cfg = BAR_PRESETS[i % BAR_PRESETS.length];
          if (!isPlaying && variant !== 'idle') {
            el.style.transform = 'scaleY(0.18)';
            el.style.opacity = '0.45';
            smoothedRef.current[i] = 0.18;
            continue;
          }

          let targetLevel: number;
          if (liveSpectrum) {
            targetLevel = liveSpectrum[i];
          } else {
            const waveA = Math.sin(
              t * (variant === 'idle' ? cfg.speed * 0.35 : cfg.speed) + cfg.phase
            );
            const waveB = Math.cos(
              t * (variant === 'idle' ? cfg.speed * 0.22 : cfg.speed * 0.65) + cfg.phase * 1.7
            );
            const norm = (waveA * 0.6 + waveB * 0.4 + 1) / 2;
            targetLevel =
              variant === 'idle'
                ? 0.22 + norm * 0.42
                : cfg.min + norm * (cfg.max - cfg.min);
          }

          const prev = smoothedRef.current[i] ?? targetLevel;
          const smooth = liveSpectrum ? prev * 0.4 + targetLevel * 0.6 : targetLevel;
          smoothedRef.current[i] = smooth;

          el.style.transform = `scaleY(${smooth.toFixed(3)})`;
          el.style.opacity = variant === 'idle' ? (0.45 + smooth * 0.45).toFixed(2) : '1';
        }
        if (isPlaying || variant === 'idle') {
          rafId = window.requestAnimationFrame(renderFrame);
        }
      };

      lastFrameMsRef.current = 0;
      rafId = window.requestAnimationFrame(renderFrame);
      return () => {
        if (rafId) window.cancelAnimationFrame(rafId);
      };
    }, [isPlaying, count, variant]);

    const containerDimensions =
      variant === 'badge'
        ? 'h-5 gap-1'
        : variant === 'idle'
        ? 'h-8 gap-1.5'
        : variant === 'tv'
        ? 'h-14 gap-2 md:h-16 xl:h-20'
        : 'h-12 gap-1.5 sm:h-14';

    const barWidth =
      variant === 'badge'
        ? 'w-1'
        : variant === 'idle'
        ? 'w-1.5'
        : variant === 'tv'
        ? 'w-2 md:w-2.5'
        : 'w-1.5 sm:w-2';

    return (
      <div
        aria-hidden="true"
        className={`flex items-end ${containerDimensions} ${className}`}
      >
        {Array.from({length: count}, (_, i) => (
          <span
            key={i}
            ref={(el) => {
              barRefs.current[i] = el;
            }}
            className={`${barWidth} h-full origin-bottom rounded-full ${getBarGradientClass(
              i,
              themeId
            )}`}
            style={{transform: 'scaleY(0.25)'}}
          />
        ))}
      </div>
    );
  }
);
