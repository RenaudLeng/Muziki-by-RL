import React from 'react';
import {NeonBarGlassIcon} from './NeonBarGlassIcon';

interface LiveBarBadgeProps {
  barName: string;
  isLive: boolean;
  offlineLabel?: string;
  liveDetail?: string;
  size?: 'sm' | 'md' | 'tv';
  showGlassIcon?: boolean;
  showFiberLine?: boolean;
  className?: string;
}

export const LiveBarBadge: React.FC<LiveBarBadgeProps> = ({
  barName,
  isLive,
  offlineLabel = 'Reconnexion...',
  liveDetail,
  size = 'sm',
  showGlassIcon = true,
  showFiberLine = true,
  className = '',
}) => {
  const glassSize = size === 'tv' ? 'md' : size === 'md' ? 'sm' : 'xs';
  const nameClass =
    size === 'tv'
      ? 'font-script text-[clamp(1.65rem,2.7vw,2.85rem)] leading-none tracking-wide text-sky-400 drop-shadow-[0_0_14px_rgba(56,189,248,0.5)]'
      : size === 'md'
      ? 'font-script text-2xl leading-none tracking-wide text-sky-400 drop-shadow-[0_0_12px_rgba(56,189,248,0.45)] sm:text-3xl'
      : 'font-script text-xl leading-none tracking-wide text-sky-400 drop-shadow-[0_0_10px_rgba(56,189,248,0.45)] sm:text-2xl';

  const statusTextClass = size === 'tv' ? 'text-xs md:text-sm' : 'text-[11px] sm:text-xs';

  return (
    <div className={`flex min-w-0 items-center gap-2.5 sm:gap-3 ${className}`}>
      {showGlassIcon && <NeonBarGlassIcon size={glassSize} />}
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <span className={`truncate font-normal ${nameClass}`}>{barName}</span>

          {isLive ? (
            <span
              className={`inline-flex shrink-0 items-center gap-1.5 font-semibold text-emerald-400 ${statusTextClass}`}
            >
              <span
                className="relative inline-flex h-2.5 w-2.5 items-center justify-center"
                aria-hidden="true"
              >
                <span className="rlm-live-wave-1 absolute inset-0 rounded-full border border-emerald-400/80 bg-emerald-400/20" />
                <span className="rlm-live-wave-2 absolute inset-0 rounded-full border border-emerald-300/70" />
                <span className="rlm-live-dot relative h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
              </span>
              <span className="rlm-live-text tracking-wide drop-shadow-[0_0_8px_rgba(52,211,153,0.45)]">
                En direct
              </span>
              {liveDetail && (
                <span className="hidden font-normal text-zinc-400 sm:inline">
                  · {liveDetail}
                </span>
              )}
            </span>
          ) : (
            <span
              className={`inline-flex shrink-0 items-center gap-1.5 font-medium text-amber-300 ${statusTextClass}`}
            >
              <span className="h-2 w-2 rounded-full bg-amber-400" aria-hidden="true" />
              <span>{offlineLabel}</span>
            </span>
          )}
        </div>

        {showFiberLine && (
          <div
            className={`rlm-neon-fiber-line mt-1 ${size === 'tv' ? 'max-w-[300px]' : 'max-w-[210px]'}`}
            aria-hidden="true"
          />
        )}
      </div>
    </div>
  );
};
