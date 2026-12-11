import {TvThemeId} from '../types/miziki';

export interface TvThemeConfig {
  id: TvThemeId;
  label: string;
  subtitle: string;
  swatchClass: string;
  auroraPrimary: string;
  auroraSecondary: string;
  haloGlow: string;
  haloRingPrimary: string;
  haloRingSecondary: string;
  vinylAccentBorder: string;
  accentText: string;
  progressBar: string;
  cardAccentBorder: string;
  badgeSurface: string;
}

export const TV_THEMES: Record<TvThemeId, TvThemeConfig> = {
  crimson: {
    id: 'crimson',
    label: 'Club Rouge',
    subtitle: 'Signature RL-Miziki · Rouge & Ambre',
    swatchClass: 'from-red-600 to-amber-500',
    auroraPrimary: 'bg-[radial-gradient(circle,rgba(220,38,38,0.32),transparent_68%)]',
    auroraSecondary: 'bg-[radial-gradient(circle,rgba(245,158,11,0.2),transparent_70%)]',
    haloGlow:
      'bg-[radial-gradient(circle,rgba(220,38,38,0.44),rgba(245,158,11,0.18),transparent_70%)]',
    haloRingPrimary: 'border-red-500/45',
    haloRingSecondary: 'border-amber-400/25',
    vinylAccentBorder: 'border-red-500/30',
    accentText: 'text-red-400',
    progressBar: 'bg-red-600',
    cardAccentBorder: 'border-red-600/35',
    badgeSurface: 'border-red-500/45 bg-red-600/20 text-red-200',
  },
  gold: {
    id: 'gold',
    label: 'Lounge Doré',
    subtitle: 'Champagne & Or · Ambiance feutrée',
    swatchClass: 'from-amber-500 to-yellow-300',
    auroraPrimary: 'bg-[radial-gradient(circle,rgba(245,158,11,0.32),transparent_68%)]',
    auroraSecondary: 'bg-[radial-gradient(circle,rgba(253,224,71,0.18),transparent_70%)]',
    haloGlow:
      'bg-[radial-gradient(circle,rgba(245,158,11,0.42),rgba(253,224,71,0.18),transparent_70%)]',
    haloRingPrimary: 'border-amber-400/50',
    haloRingSecondary: 'border-yellow-300/25',
    vinylAccentBorder: 'border-amber-400/35',
    accentText: 'text-amber-300',
    progressBar: 'bg-amber-500',
    cardAccentBorder: 'border-amber-500/40',
    badgeSurface: 'border-amber-400/45 bg-amber-500/20 text-amber-100',
  },
  afro: {
    id: 'afro',
    label: 'Afro-Chic',
    subtitle: 'Coucher de soleil · Terracotta & Émeraude',
    swatchClass: 'from-orange-500 to-emerald-400',
    auroraPrimary: 'bg-[radial-gradient(circle,rgba(249,115,22,0.32),transparent_68%)]',
    auroraSecondary: 'bg-[radial-gradient(circle,rgba(16,185,129,0.22),transparent_70%)]',
    haloGlow:
      'bg-[radial-gradient(circle,rgba(249,115,22,0.44),rgba(16,185,129,0.2),transparent_70%)]',
    haloRingPrimary: 'border-orange-400/45',
    haloRingSecondary: 'border-emerald-400/25',
    vinylAccentBorder: 'border-orange-400/35',
    accentText: 'text-orange-300',
    progressBar: 'bg-orange-500',
    cardAccentBorder: 'border-orange-500/40',
    badgeSurface: 'border-orange-400/45 bg-orange-500/20 text-orange-100',
  },
  emerald: {
    id: 'emerald',
    label: 'Nuit Émeraude',
    subtitle: 'Émeraude profonde & Reflets dorés',
    swatchClass: 'from-emerald-500 to-amber-300',
    auroraPrimary: 'bg-[radial-gradient(circle,rgba(16,185,129,0.3),transparent_68%)]',
    auroraSecondary: 'bg-[radial-gradient(circle,rgba(251,191,36,0.18),transparent_70%)]',
    haloGlow:
      'bg-[radial-gradient(circle,rgba(16,185,129,0.4),rgba(251,191,36,0.18),transparent_70%)]',
    haloRingPrimary: 'border-emerald-400/45',
    haloRingSecondary: 'border-amber-300/25',
    vinylAccentBorder: 'border-emerald-400/35',
    accentText: 'text-emerald-300',
    progressBar: 'bg-emerald-500',
    cardAccentBorder: 'border-emerald-500/35',
    badgeSurface: 'border-emerald-400/45 bg-emerald-500/20 text-emerald-100',
  },
};

export const TV_THEME_LIST: TvThemeConfig[] = [
  TV_THEMES.crimson,
  TV_THEMES.gold,
  TV_THEMES.afro,
  TV_THEMES.emerald,
];

export function getTvTheme(themeId?: string | null): TvThemeConfig {
  if (themeId && themeId in TV_THEMES) {
    return TV_THEMES[themeId as TvThemeId];
  }
  return TV_THEMES.crimson;
}
