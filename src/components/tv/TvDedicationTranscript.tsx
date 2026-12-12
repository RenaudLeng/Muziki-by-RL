import {MessageSquareQuote, Sparkles} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {LiveVisualizer} from '../LiveVisualizer';

export interface TvDedicationTranscriptProps {
  dedication: string;
  clientName: string;
  tableLabel?: string;
  isPlaying: boolean;
  variant?: 'stage' | 'youtube' | 'hero' | 'sandbox';
  lite?: boolean;
  className?: string;
}

const FONT_SIZE_BY_VARIANT: Record<NonNullable<TvDedicationTranscriptProps['variant']>, string> = {
  stage: 'text-[clamp(1.65rem,2.85vw,3.35rem)] leading-[1.16]',
  youtube: 'text-[clamp(1.3rem,2.05vw,2.45rem)] leading-[1.2]',
  hero: 'text-[clamp(2.1rem,4vw,4.35rem)] leading-[1.15]',
  sandbox: 'text-[clamp(1.3rem,2.2vw,2rem)] leading-[1.22]',
};

const MAX_HEIGHT_BY_VARIANT: Record<NonNullable<TvDedicationTranscriptProps['variant']>, string> = {
  stage: 'max-h-[clamp(8.5rem,25dvh,15.5rem)]',
  youtube: 'max-h-[clamp(7rem,20dvh,12.5rem)]',
  hero: 'max-h-[clamp(11rem,38dvh,24rem)]',
  sandbox: 'max-h-[11rem]',
};

export const TvDedicationTranscript: React.FC<TvDedicationTranscriptProps> = React.memo(
  ({
    dedication,
    clientName,
    tableLabel,
    isPlaying,
    variant = 'stage',
    lite = false,
    className = '',
  }) => {
    const prefersReducedMotion = useReducedMotion();
    const lowOverhead = Boolean(prefersReducedMotion || lite);
    const words = useMemo(
      () => dedication.trim().split(/\s+/).filter(Boolean),
      [dedication]
    );

    const [activeWordIdx, setActiveWordIdx] = useState(0);
    const scrollContainerRef = useRef<HTMLDivElement | null>(null);
    const wordRefs = useRef<Array<HTMLSpanElement | null>>([]);

    useEffect(() => {
      setActiveWordIdx(0);
    }, [dedication, clientName]);

    useEffect(() => {
      if (prefersReducedMotion || words.length === 0 || !isPlaying) return;

      const currentWord = words[Math.min(activeWordIdx, words.length - 1)] || '';
      const isEndHold = activeWordIdx >= words.length;
      const stepMs = isEndHold
        ? 2300
        : Math.min(540, Math.max(lite ? 340 : 250, 210 + currentWord.length * 32));

      const timer = window.setTimeout(() => {
        setActiveWordIdx((prev) => (prev >= words.length ? 0 : prev + 1));
      }, stepMs);

      return () => window.clearTimeout(timer);
    }, [activeWordIdx, words, isPlaying, prefersReducedMotion, lite]);

    useEffect(() => {
      if (prefersReducedMotion || !isPlaying) return;
      const container = scrollContainerRef.current;
      if (!container || container.scrollHeight <= container.clientHeight + 4) return;
      const targetWord =
        wordRefs.current[Math.min(activeWordIdx, Math.max(0, words.length - 1))];
      if (!targetWord) return;

      const wordTop = targetWord.offsetTop;
      const wordBottom = wordTop + targetWord.offsetHeight;
      const viewTop = container.scrollTop;
      const viewBottom = viewTop + container.clientHeight;

      if (wordTop < viewTop + 6 || wordBottom > viewBottom - 6) {
        container.scrollTo({
          top: Math.max(0, wordTop - container.clientHeight * 0.35),
          behavior: lite ? 'auto' : 'smooth',
        });
      }
    }, [activeWordIdx, words.length, isPlaying, prefersReducedMotion, lite]);

    if (words.length === 0) return null;

    const isHero = variant === 'hero';
    const showStaticFull = Boolean(prefersReducedMotion || !isPlaying);

    const cardBody = (
      <>
        {/* Ambient spotlight aura without GPU blur filter */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-0 h-28 bg-[radial-gradient(ellipse_at_top,rgba(239,68,68,0.24),rgba(245,158,11,0.08)_48%,transparent_75%)] transition-opacity duration-500 ${
            isPlaying ? 'opacity-100' : 'opacity-40'
          }`}
        />
        {isPlaying && !lowOverhead && (
          <div
            aria-hidden="true"
            className="rlm-transcript-shimmer pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-amber-200/12 to-transparent"
          />
        )}

        {/* Header */}
        <div
          className={`relative z-10 flex flex-wrap items-center gap-2.5 ${
            isHero ? 'justify-center' : 'justify-between'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-300">
              {isHero ? (
                <Sparkles className="h-4 w-4" />
              ) : (
                <MessageSquareQuote className="h-4 w-4" />
              )}
            </span>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-300 md:text-sm">
              Dédicace en direct · <span className="text-white">{clientName}</span>
              {tableLabel ? <span className="text-red-300"> · {tableLabel}</span> : ''}
            </p>
          </div>
          {!isHero && !lite && (
            <div className="hidden sm:flex items-center gap-2">
              <LiveVisualizer isPlaying={isPlaying} barCount={5} variant="badge" />
            </div>
          )}
        </div>

        {/* Live Animated Transcription Body */}
        <div
          ref={scrollContainerRef}
          className={`relative z-10 mt-3 overflow-y-auto pr-1 ${MAX_HEIGHT_BY_VARIANT[variant]}`}
          style={{scrollbarWidth: 'none'}}
        >
          <p
            className={`font-display font-extrabold tracking-tight ${FONT_SIZE_BY_VARIANT[variant]}`}
          >
            <span aria-hidden="true" className="mr-1.5 text-amber-300/80">
              «
            </span>
            {words.map((word, idx) => {
              const isPassed = showStaticFull || idx < activeWordIdx;
              const isActive = !showStaticFull && idx === activeWordIdx;

              return (
                <span
                  key={`${idx}_${word}`}
                  ref={(el) => {
                    wordRefs.current[idx] = el;
                  }}
                  className={`relative mr-[0.26em] inline-block ${
                    lowOverhead ? 'transition-colors duration-200' : 'transition-all duration-300'
                  } ${
                    isActive
                      ? lowOverhead
                        ? 'text-amber-200'
                        : 'scale-[1.06] -translate-y-0.5 text-amber-200 drop-shadow-[0_0_22px_rgba(251,191,36,0.75)]'
                      : isPassed
                      ? 'text-white opacity-100'
                      : 'text-zinc-400/50'
                  }`}
                >
                  <span>{word}</span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-0.5 h-[3px] rounded-full bg-gradient-to-r from-red-500 via-amber-300 to-red-500"
                    />
                  )}
                </span>
              );
            })}
            {!showStaticFull && activeWordIdx < words.length && (
              <span
                aria-hidden="true"
                className="ml-0.5 inline-block h-[0.82em] w-[3px] translate-y-[0.08em] rounded-full bg-amber-300"
              />
            )}
            <span aria-hidden="true" className="ml-1 text-amber-300/80">
              »
            </span>
          </p>
        </div>
      </>
    );

    const cardClasses = `relative overflow-hidden rounded-3xl border border-red-500/45 bg-gradient-to-br from-red-950/75 via-[#0d0709] to-black shadow-xl ${
      isHero ? 'px-7 py-7 md:px-10 md:py-8 text-center' : 'px-5 py-4 md:px-6 md:py-5'
    } ${className}`;

    if (lowOverhead) {
      return <div className={cardClasses}>{cardBody}</div>;
    }

    return (
      <AnimatePresence mode="wait">
        <motion.div
          key={`${dedication}::${clientName}`}
          initial={{opacity: 0, y: 12, scale: 0.98}}
          animate={{opacity: 1, y: 0, scale: 1}}
          exit={{opacity: 0, y: -10, scale: 0.98}}
          transition={{duration: 0.4}}
          className={cardClasses}
        >
          {cardBody}
        </motion.div>
      </AnimatePresence>
    );
  }
);
