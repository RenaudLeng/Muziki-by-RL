import React, {useEffect, useRef} from 'react';

interface LiveVisualizerProps {
  isPlaying: boolean;
  barCount?: number;
  variant?: 'stage' | 'badge' | 'idle';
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
];

/**
 * Audio equalizer bars driven via requestAnimationFrame on DOM refs so they
 * run smoothly at 60fps without React re-renders and remain active on Smart TVs.
 */
export const LiveVisualizer: React.FC<LiveVisualizerProps> = ({
  isPlaying,
  barCount = 12,
  variant = 'stage',
  className = '',
}) => {
  const barRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const count = Math.max(3, Math.min(BAR_PRESETS.length, barCount));

  useEffect(() => {
    let rafId = 0;

    const renderFrame = (timeMs: number) => {
      const t = timeMs / 1000;
      for (let i = 0; i < count; i++) {
        const el = barRefs.current[i];
        if (!el) continue;
        const cfg = BAR_PRESETS[i % BAR_PRESETS.length];
        if (!isPlaying && variant !== 'idle') {
          el.style.transform = 'scaleY(0.18)';
          el.style.opacity = '0.45';
          continue;
        }
        const waveA = Math.sin(t * (variant === 'idle' ? cfg.speed * 0.35 : cfg.speed) + cfg.phase);
        const waveB = Math.cos(
          t * (variant === 'idle' ? cfg.speed * 0.22 : cfg.speed * 0.65) + cfg.phase * 1.7
        );
        const norm = (waveA * 0.6 + waveB * 0.4 + 1) / 2;
        const level =
          variant === 'idle'
            ? 0.22 + norm * 0.42
            : cfg.min + norm * (cfg.max - cfg.min);
        el.style.transform = `scaleY(${level.toFixed(3)})`;
        el.style.opacity = variant === 'idle' ? (0.45 + norm * 0.45).toFixed(2) : '1';
      }
      if (isPlaying || variant === 'idle') {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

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
      : 'h-12 gap-1.5 sm:h-14';

  const barWidth =
    variant === 'badge' ? 'w-1' : variant === 'idle' ? 'w-1.5' : 'w-1.5 sm:w-2';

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
          className={`${barWidth} h-full origin-bottom rounded-full ${
            i % 3 === 0
              ? 'bg-gradient-to-t from-red-600 via-red-500 to-amber-300'
              : 'bg-gradient-to-t from-red-700 via-red-500 to-rose-300'
          }`}
          style={{transform: 'scaleY(0.25)', willChange: 'transform'}}
        />
      ))}
    </div>
  );
};
