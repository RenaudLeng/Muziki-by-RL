import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import React, {useEffect, useState} from 'react';
import gabonFriendsMusicNight from '../assets/images/gabon_friends_music_night_1796901427786.jpg';
import gabonNeighborhoodBarScene from '../assets/images/gabon_neighborhood_bar_scene_1796891011466.jpg';
import gabonSuperAdminLoungeScene from '../assets/images/gabon_superadmin_lounge_scene_1796891366167.jpg';

interface ShowcaseSlide {
  src: string;
  alt: string;
  kicker: string;
  caption: string;
  initialScale: number;
  targetScale: number;
  initialX: string;
  targetX: string;
}

const SLIDES: ShowcaseSlide[] = [
  {
    src: '/assets/aistudio/t_l_chargement__13__d579b4d5.jfif',
    alt: 'Poste radio rétro lumineux avec égaliseur et casque audio dans une ambiance rouge chaleureuse',
    kicker: 'Ambiance musicale · En boucle',
    caption: 'Le son du bar partagé en direct',
    initialScale: 1.04,
    targetScale: 1.14,
    initialX: '0%',
    targetX: '-1.5%',
  },
  {
    src: '/assets/aistudio/d819840f-266d-4df4-8874-5f8fd68e4910_8e2fba80.webp',
    alt: 'Comptoir d’un bar animé au Gabon avec micro, gobelets rouges, guirlandes et clients en soirée',
    kicker: 'Soirée en direct · Le Code Bar',
    caption: 'Micro, convivialité et ambiance jusqu’au bout de la nuit',
    initialScale: 1.08,
    targetScale: 1.01,
    initialX: '-1%',
    targetX: '1.5%',
  },
  {
    src: gabonFriendsMusicNight,
    alt: 'Amis dans un bar de quartier au Gabon choisissant leur morceau sur téléphone devant la TV et l’enceinte',
    kicker: 'Ambiance au Gabon · Libreville',
    caption: 'Chacun choisit son titre depuis sa table',
    initialScale: 1.02,
    targetScale: 1.11,
    initialX: '0%',
    targetX: '-2%',
  },
  {
    src: gabonSuperAdminLoungeScene,
    alt: 'Établissement équipé RL-Miziki au Gabon avec Régie DJ, écran TV et clients en salle',
    kicker: 'En salle · Régie & Écran TV',
    caption: 'La file d’attente et les dédicaces en direct',
    initialScale: 1.09,
    targetScale: 1.01,
    initialX: '-1.5%',
    targetX: '1.5%',
  },
  {
    src: gabonNeighborhoodBarScene,
    alt: 'Bar-buvette conviviale de quartier au Gabon avec ordinateur portable, enceinte et clients',
    kicker: 'Maquis & buvettes de quartier',
    caption: 'Simple à brancher, fluide pour toute la soirée',
    initialScale: 1.01,
    targetScale: 1.1,
    initialX: '1.5%',
    targetX: '-1.5%',
  },
];

const SLIDE_DURATION_MS = 5600;

export const HeroGabonShowcase: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [videoReady, setVideoReady] = useState(false);

  const configuredVideoUrl = (() => {
    const raw = (import.meta.env.VITE_HERO_VIDEO_URL as string | undefined)?.trim() || '';
    if (!raw) return '';
    if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
    try {
      const parsed = new URL(raw);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : '';
    } catch {
      return '';
    }
  })();

  useEffect(() => {
    if (videoReady || prefersReducedMotion) return;
    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % SLIDES.length);
    }, SLIDE_DURATION_MS);
    return () => window.clearInterval(id);
  }, [videoReady, prefersReducedMotion]);

  const currentSlide = SLIDES[activeIndex];

  return (
    <div className="relative flex h-full min-h-[340px] w-full flex-col justify-end overflow-hidden rounded-2xl border border-red-600/30 bg-[#050507]">
      {/* Cinematic Ken-Burns Looping Realistic Gabonese Bar Montage */}
      {!videoReady && (
        <div className="absolute inset-0 overflow-hidden">
          <AnimatePresence initial={false} mode="sync">
            <motion.img
              key={currentSlide.src}
              src={currentSlide.src}
              alt={currentSlide.alt}
              referrerPolicy="no-referrer"
              decoding="async"
              initial={
                prefersReducedMotion
                  ? {opacity: 0}
                  : {
                      opacity: 0,
                      scale: currentSlide.initialScale,
                      x: currentSlide.initialX,
                    }
              }
              animate={
                prefersReducedMotion
                  ? {opacity: 1}
                  : {
                      opacity: 1,
                      scale: currentSlide.targetScale,
                      x: currentSlide.targetX,
                    }
              }
              exit={{opacity: 0}}
              transition={
                prefersReducedMotion
                  ? {duration: 0.3}
                  : {
                      opacity: {duration: 1.15, ease: 'easeInOut'},
                      scale: {duration: SLIDE_DURATION_MS / 1000 + 1.2, ease: 'linear'},
                      x: {duration: SLIDE_DURATION_MS / 1000 + 1.2, ease: 'linear'},
                    }
              }
              className="absolute inset-0 h-full w-full object-cover object-center will-change-transform select-none"
            />
          </AnimatePresence>
        </div>
      )}

      {/* Optional Native MP4 Loop when VITE_HERO_VIDEO_URL is configured */}
      {configuredVideoUrl && !prefersReducedMotion && (
        <video
          src={configuredVideoUrl}
          poster={gabonFriendsMusicNight}
          autoPlay
          loop
          muted
          playsInline
          preload="metadata"
          onCanPlay={() => setVideoReady(true)}
          onError={() => setVideoReady(false)}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
            videoReady ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        />
      )}

      {/* Measured contrast scrim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-black/15"
      />

      {/* Bottom ambient caption + equalizer + scene switcher */}
      <div className="relative z-10 flex items-end justify-between gap-4 p-5 sm:p-6">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {!prefersReducedMotion && (
              <span aria-hidden="true" className="inline-flex h-3.5 items-end gap-0.5">
                {[0.55, 0.95, 0.65, 0.85].map((peak, i) => (
                  <motion.span
                    key={i}
                    className="w-0.5 rounded-full bg-red-500"
                    animate={{height: ['30%', `${Math.round(peak * 100)}%`, '35%']}}
                    transition={{
                      duration: 0.65 + i * 0.14,
                      repeat: Infinity,
                      repeatType: 'reverse',
                      ease: 'easeInOut',
                    }}
                  />
                ))}
              </span>
            )}
            <p className="text-xs font-semibold text-red-400">
              {videoReady ? 'Ambiance au Gabon · En boucle' : currentSlide.kicker}
            </p>
          </div>
          <p className="mt-1 font-display text-base font-bold leading-snug text-white sm:text-lg text-balance">
            {videoReady
              ? 'Chacun choisit son titre depuis sa table'
              : currentSlide.caption}
          </p>
        </div>

        {!videoReady && (
          <div className="flex shrink-0 items-center gap-1.5" aria-label="Scènes d’ambiance">
            {SLIDES.map((slide, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={slide.src}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Afficher la scène ${idx + 1}`}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    isActive ? 'w-6 bg-red-500' : 'w-2 bg-white/35 hover:bg-white/65'
                  }`}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
