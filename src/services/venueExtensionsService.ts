import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from '../lib/firebase';
import {
  AmbientScheduleSlot,
  BarBrandingExtension,
  BarConfiguration,
  BarDuelExtension,
  BarMenuCategory,
  BarMenuExtension,
  BarMenuItem,
  BarPromoItem,
  BarPromosExtension,
  BarQuizExtension,
  BarQuizOption,
  BarScheduleExtension,
  BarSocialExtension,
  BarSpotlightExtension,
  BarStatisticsDocument,
  BarTvBackupExtension,
  CurrentTrackState,
  DuelTrackOption,
  EveningSummaryReport,
  HistoryEntryDocument,
  LiveReactionKind,
  PriorityPassDocument,
  QueueItemDocument,
  QuizMode,
  SpotlightKind,
  TvBackupPlaylistItem,
  TvThemeId,
} from '../types/miziki';

export const REACTION_META: Record<
  LiveReactionKind,
  {emoji: string; label: string}
> = {
  fire: {emoji: '🔥', label: 'Feu'},
  clap: {emoji: '👏', label: 'Bravo'},
  dance: {emoji: '💃', label: 'Danse'},
  love: {emoji: '❤️', label: 'Coup de cœur'},
};

export const DEFAULT_AMBIENT_SLOTS: AmbientScheduleSlot[] = [
  {
    id: 'slot_afternoon',
    label: 'Apéro & Détente',
    startHour: 12,
    endHour: 19,
    genres: ['Lounge', 'Rumba', 'Zouk', 'Afropop'],
  },
  {
    id: 'slot_evening',
    label: 'Montée en rythme',
    startHour: 19,
    endHour: 23,
    genres: ['Afrobeats', 'Afropop', 'Amapiano', 'Coupé-Décalé'],
  },
  {
    id: 'slot_night',
    label: 'Pleine ambiance nuit',
    startHour: 23,
    endHour: 6,
    genres: ['Ndombolo', 'Coupé-Décalé', 'Amapiano', 'Ntcham'],
  },
];

const SCHEDULE_STORAGE_PREFIX = 'rl_miziki_schedule_';
const TV_DEDICATIONS_PREFIX = 'rl_miziki_tv_dedications_';
const DJ_BEEP_PREFIX = 'rl_miziki_dj_beep_';

export interface EveningProfilePreset {
  id: 'afterwork' | 'weekend' | 'closing';
  label: string;
  subtitle: string;
  patch: Pick<
    BarConfiguration,
    'maxTrackDurationSec' | 'cooldownSec' | 'volume' | 'ambientEnabled' | 'queueOpen' | 'crossfadeEnabled'
  >;
}

export const EVENING_PROFILES: EveningProfilePreset[] = [
  {
    id: 'afterwork',
    label: 'Afterwork calme',
    subtitle: '4 min · pause 2 min · vol. 65%',
    patch: {
      maxTrackDurationSec: 240,
      cooldownSec: 120,
      volume: 65,
      ambientEnabled: true,
      queueOpen: true,
      crossfadeEnabled: true,
    },
  },
  {
    id: 'weekend',
    label: 'Ambiance forte / Week-end',
    subtitle: '3 min · pause 4 min · vol. 90%',
    patch: {
      maxTrackDurationSec: 180,
      cooldownSec: 240,
      volume: 90,
      ambientEnabled: true,
      queueOpen: true,
      crossfadeEnabled: true,
    },
  },
  {
    id: 'closing',
    label: 'Fin de soirée',
    subtitle: '3 min · file fermée · vol. 55%',
    patch: {
      maxTrackDurationSec: 180,
      cooldownSec: 300,
      volume: 55,
      ambientEnabled: true,
      queueOpen: false,
      crossfadeEnabled: true,
    },
  },
];

export function getDjBeepEnabled(barId: string): boolean {
  try {
    return localStorage.getItem(`${DJ_BEEP_PREFIX}${barId}`) === '1';
  } catch {
    return false;
  }
}

export function setDjBeepEnabled(barId: string, enabled: boolean): void {
  try {
    localStorage.setItem(`${DJ_BEEP_PREFIX}${barId}`, enabled ? '1' : '0');
  } catch {
    // Ignore storage quota restrictions
  }
}

export function playDjNewRequestBeep(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.07, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    playTone(660, 0, 0.14);
    playTone(880, 0.16, 0.2);

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 600);
  } catch {
    // Ignore autoplay/AudioContext restrictions
  }
}

export function getTvShowDedications(barId: string): boolean {
  try {
    const raw = localStorage.getItem(`${TV_DEDICATIONS_PREFIX}${barId}`);
    return raw !== '0';
  } catch {
    return true;
  }
}

export function setTvShowDedications(barId: string, visible: boolean): void {
  try {
    localStorage.setItem(`${TV_DEDICATIONS_PREFIX}${barId}`, visible ? '1' : '0');
  } catch {
    // Ignore storage quota restrictions
  }
}

export function loadLocalAmbientSchedule(barId: string): BarScheduleExtension | null {
  try {
    const raw = localStorage.getItem(`${SCHEDULE_STORAGE_PREFIX}${barId}`);
    if (!raw) return null;
    return JSON.parse(raw) as BarScheduleExtension;
  } catch {
    return null;
  }
}

export function saveLocalAmbientSchedule(
  barId: string,
  schedule: BarScheduleExtension
): void {
  try {
    localStorage.setItem(`${SCHEDULE_STORAGE_PREFIX}${barId}`, JSON.stringify(schedule));
  } catch {
    // Ignore storage quota restrictions
  }
}

export function getActiveScheduleSlot(
  schedule: BarScheduleExtension | null | undefined,
  date: Date = new Date()
): AmbientScheduleSlot | null {
  if (!schedule?.enabled || !schedule.slots.length) return null;
  const hour = date.getHours();
  for (const slot of schedule.slots) {
    const start = Math.max(0, Math.min(23, Math.floor(slot.startHour)));
    const end = Math.max(0, Math.min(23, Math.floor(slot.endHour)));
    if (start === end) return slot;
    if (start < end) {
      if (hour >= start && hour < end) return slot;
    } else {
      if (hour >= start || hour < end) return slot;
    }
  }
  return null;
}

export async function sendLiveReaction(params: {
  barId: string;
  uid: string;
  clientName: string;
  kind: LiveReactionKind;
}): Promise<void> {
  const reactionId = `rx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const ref = doc(db, 'bars', params.barId, 'reactions', reactionId);
  const cleanName = params.clientName.trim().slice(0, 40) || 'Invité';
  try {
    await setDoc(ref, {
      barId: params.barId,
      uid: params.uid,
      clientName: cleanName,
      kind: params.kind,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `bars/${params.barId}/reactions/${reactionId}`
    );
  }
}

export async function saveBarPromos(params: {
  barId: string;
  ownerUid: string;
  enabled: boolean;
  headline: string;
  items: BarPromoItem[];
}): Promise<void> {
  const ref = doc(db, 'bars', params.barId, 'extensions', 'promos');
  const cleanItems = params.items
    .filter((item) => item.title.trim() && item.price.trim())
    .slice(0, 8)
    .map((item, idx) => ({
      id: (item.id || `promo_${idx + 1}`).slice(0, 32),
      title: item.title.trim().slice(0, 48),
      price: item.price.trim().slice(0, 24),
      note: (item.note || '').trim().slice(0, 64),
    }));

  const payload: BarPromosExtension = {
    barId: params.barId,
    ownerUid: params.ownerUid,
    extType: 'promos',
    enabled: Boolean(params.enabled),
    headline: params.headline.trim().slice(0, 80) || 'Carte & Promos du soir',
    items: cleanItems,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `bars/${params.barId}/extensions/promos`
    );
  }
}

export async function launchBarDuel(params: {
  barId: string;
  ownerUid: string;
  question: string;
  optionA: DuelTrackOption;
  optionB: DuelTrackOption;
  durationSec: number;
}): Promise<string> {
  const roundId = `duel_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const ref = doc(db, 'bars', params.barId, 'extensions', 'duel');
  const duration = Math.max(30, Math.min(600, Math.round(params.durationSec || 90)));

  const sanitizeOption = (opt: DuelTrackOption): DuelTrackOption => {
    const clean: DuelTrackOption = {
      title: opt.title.trim().slice(0, 160) || 'Titre',
      artist: opt.artist.trim().slice(0, 120) || 'Artiste',
      source: opt.source,
      durationSec: Math.max(30, Math.min(7200, Math.round(opt.durationSec || 180))),
    };
    if (opt.localTrackId) clean.localTrackId = opt.localTrackId.slice(0, 128);
    if (opt.youtubeVideoId) clean.youtubeVideoId = opt.youtubeVideoId.slice(0, 32);
    return clean;
  };

  const payload: BarDuelExtension = {
    barId: params.barId,
    ownerUid: params.ownerUid,
    extType: 'duel',
    roundId,
    active: true,
    question: params.question.trim().slice(0, 80) || 'Quel son passe juste après ?',
    optionA: sanitizeOption(params.optionA),
    optionB: sanitizeOption(params.optionB),
    votesA: 0,
    votesB: 0,
    endsAtMs: Date.now() + duration * 1000,
    winner: null,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, payload);
    return roundId;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `bars/${params.barId}/extensions/duel`
    );
  }
}

export async function voteInBarDuel(params: {
  barId: string;
  duel: BarDuelExtension;
  uid: string;
  choice: 'A' | 'B';
}): Promise<void> {
  const voteId = `${params.duel.roundId}_${params.uid}`;
  const voteRef = doc(db, 'bars', params.barId, 'duelVotes', voteId);
  const duelRef = doc(db, 'bars', params.barId, 'extensions', 'duel');

  try {
    const batch = writeBatch(db);
    batch.set(voteRef, {
      barId: params.barId,
      roundId: params.duel.roundId,
      uid: params.uid,
      choice: params.choice,
      createdAt: serverTimestamp(),
    });
    batch.update(duelRef, {
      votesA: params.duel.votesA + (params.choice === 'A' ? 1 : 0),
      votesB: params.duel.votesB + (params.choice === 'B' ? 1 : 0),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `bars/${params.barId}/duelVotes/${voteId}`
    );
  }
}

export async function finishBarDuel(params: {
  barId: string;
  ownerUid: string;
  duel: BarDuelExtension;
  queueWinner: boolean;
  currentQueueLength: number;
}): Promise<'A' | 'B'> {
  const winner: 'A' | 'B' = params.duel.votesB > params.duel.votesA ? 'B' : 'A';
  const duelRef = doc(db, 'bars', params.barId, 'extensions', 'duel');
  const winningOption = winner === 'A' ? params.duel.optionA : params.duel.optionB;

  try {
    const batch = writeBatch(db);
    batch.update(duelRef, {
      active: false,
      winner,
      updatedAt: serverTimestamp(),
    });

    if (params.queueWinner) {
      const queueId = `q_duel_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const queueRef = doc(db, 'bars', params.barId, 'queue', queueId);
      const queuePayload: Record<string, unknown> = {
        barId: params.barId,
        ownerUid: params.ownerUid,
        requestId: params.duel.roundId,
        clientUid: params.ownerUid,
        clientName: 'Duel de la salle',
        title: winningOption.title.slice(0, 160),
        artist: winningOption.artist.slice(0, 120),
        source: winningOption.source,
        durationSec: winningOption.durationSec,
        order: 0,
        likesCount: Math.max(params.duel.votesA, params.duel.votesB),
        isPriority: true,
        createdAt: serverTimestamp(),
      };
      if (winningOption.localTrackId) {
        queuePayload.localTrackId = winningOption.localTrackId;
      }
      if (winningOption.youtubeVideoId) {
        queuePayload.youtubeVideoId = winningOption.youtubeVideoId;
      }
      batch.set(queueRef, queuePayload);
      batch.update(doc(db, 'bars', params.barId), {
        'publicState.queueCount': Math.min(50, params.currentQueueLength + 1),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return winner;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `bars/${params.barId}/extensions/duel`
    );
  }
}

export async function clearBarDuel(barId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'bars', barId, 'extensions', 'duel'));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `bars/${barId}/extensions/duel`
    );
  }
}

export async function saveAmbientSchedule(params: {
  barId: string;
  ownerUid: string;
  enabled: boolean;
  slots: AmbientScheduleSlot[];
}): Promise<void> {
  const cleanSlots = params.slots.slice(0, 6).map((slot, idx) => ({
    id: (slot.id || `slot_${idx + 1}`).slice(0, 32),
    label: slot.label.trim().slice(0, 48) || `Créneau ${idx + 1}`,
    startHour: Math.max(0, Math.min(23, Math.round(slot.startHour))),
    endHour: Math.max(0, Math.min(23, Math.round(slot.endHour))),
    genres: slot.genres
      .map((g) => g.trim().slice(0, 32))
      .filter(Boolean)
      .slice(0, 6),
  }));

  const payload: BarScheduleExtension = {
    barId: params.barId,
    ownerUid: params.ownerUid,
    extType: 'schedule',
    enabled: Boolean(params.enabled),
    slots: cleanSlots,
    updatedAt: serverTimestamp(),
  };

  saveLocalAmbientSchedule(params.barId, payload);

  try {
    await setDoc(doc(db, 'bars', params.barId, 'extensions', 'schedule'), payload);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `bars/${params.barId}/extensions/schedule`
    );
  }
}

const VIP_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generatePriorityCode(): string {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += VIP_CODE_ALPHABET[Math.floor(Math.random() * VIP_CODE_ALPHABET.length)];
  }
  return code;
}

export async function createPriorityPass(params: {
  barId: string;
  ownerUid: string;
  label: string;
}): Promise<PriorityPassDocument> {
  const code = generatePriorityCode();
  const cleanLabel = params.label.trim().slice(0, 40) || 'Pass Comptoir VIP';
  const ref = doc(db, 'bars', params.barId, 'priorityPasses', code);

  const docData: Omit<PriorityPassDocument, 'id'> = {
    barId: params.barId,
    ownerUid: params.ownerUid,
    code,
    label: cleanLabel,
    used: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, docData);
    return {id: code, ...docData};
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `bars/${params.barId}/priorityPasses/${code}`
    );
  }
}

export async function deletePriorityPass(params: {
  barId: string;
  code: string;
}): Promise<void> {
  try {
    await deleteDoc(doc(db, 'bars', params.barId, 'priorityPasses', params.code));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `bars/${params.barId}/priorityPasses/${params.code}`
    );
  }
}

export function buildEveningSummaryReport(params: {
  history: HistoryEntryDocument[];
  stats: BarStatisticsDocument | null;
  activePresenceCount: number;
}): EveningSummaryReport {
  const totalPlays = params.stats?.totalPlays ?? params.history.length;
  const ambientPlays =
    params.stats?.ambientPlays ??
    params.history.filter((h) => h.source === 'ambient').length;
  const clientPlays =
    params.stats !== null
      ? Math.max(0, (params.stats.localPlays || 0) + (params.stats.youtubePlays || 0))
      : params.history.filter((h) => h.source !== 'ambient').length;

  const hourBuckets = new Map<number, number>();
  for (const entry of params.history) {
    const ts = entry.playedAt as {toMillis?: () => number} | undefined;
    if (ts && typeof ts.toMillis === 'function') {
      const hour = new Date(ts.toMillis()).getHours();
      hourBuckets.set(hour, (hourBuckets.get(hour) || 0) + 1);
    }
  }

  let peakHourLabel = 'Soirée en direct';
  let maxBucket = 0;
  hourBuckets.forEach((count, hour) => {
    if (count > maxBucket) {
      maxBucket = count;
      const nextHour = (hour + 1) % 24;
      peakHourLabel = `${String(hour).padStart(2, '0')}h – ${String(nextHour).padStart(2, '0')}h`;
    }
  });

  return {
    closedAtMs: Date.now(),
    totalPlays,
    clientPlays,
    ambientPlays,
    activeClients: params.activePresenceCount,
    topTracks: (params.stats?.topTracks || []).slice(0, 5),
    peakHourLabel,
  };
}

export const SPOTLIGHT_META: Record<
  SpotlightKind,
  {label: string; defaultHeadline: string; defaultMessage: string}
> = {
  birthday: {
    label: 'Anniversaire VIP',
    defaultHeadline: 'Joyeux Anniversaire !',
    defaultMessage: 'Toute la salle lève son verre pour fêter ce moment avec vous !',
  },
  vip: {
    label: 'Coup de projecteur VIP',
    defaultHeadline: 'Honneur à la table VIP',
    defaultMessage: 'Merci de mettre le feu à la soirée sur RL-Miziki !',
  },
  happy_hour: {
    label: 'Flash Happy Hour',
    defaultHeadline: 'Happy Hour en cours !',
    defaultMessage: 'Profitez des offres spéciales au comptoir pendant 15 minutes.',
  },
  shoutout: {
    label: 'Message de la Régie',
    defaultHeadline: 'Annonce spéciale en salle',
    defaultMessage: 'Restez connectés et envoyez vos prochains sons depuis votre table.',
  },
};

const TV_THEME_PREFIX = 'rl_miziki_tv_theme_';
const SPOTLIGHT_STORAGE_PREFIX = 'rl_miziki_spotlight_';
const BAR_LOGO_STORAGE_PREFIX = 'rl_miziki_bar_logo_';

export function sanitizeBarLogoUrl(raw: string | undefined | null): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (trimmed.length > 65536) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed.slice(0, 512);
  if (/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  return '';
}

export function loadLocalBarLogo(barId: string): string {
  if (!barId) return '';
  try {
    return sanitizeBarLogoUrl(localStorage.getItem(`${BAR_LOGO_STORAGE_PREFIX}${barId}`));
  } catch {
    return '';
  }
}

export async function compressBarLogoFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Veuillez sélectionner un fichier image (PNG, JPG, WebP ou SVG).');
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('L’image est trop lourde (maximum 8 Mo).');
  }

  if (file.type === 'image/svg+xml' && file.size <= 32_000) {
    const svgDataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Impossible de lire ce fichier SVG.'));
      reader.readAsDataURL(file);
    });
    const cleanSvg = sanitizeBarLogoUrl(svgDataUrl);
    if (cleanSvg) return cleanSvg;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Format d’image non reconnu par le navigateur.'));
      el.src = objectUrl;
    });

    const maxSide = 220;
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || maxSide) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || maxSide) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Impossible de traiter l’image sur ce navigateur.');
    }
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const candidates = [
      canvas.toDataURL('image/webp', 0.86),
      canvas.toDataURL('image/webp', 0.68),
      canvas.toDataURL('image/png'),
      canvas.toDataURL('image/jpeg', 0.78),
    ];
    for (const candidate of candidates) {
      const clean = sanitizeBarLogoUrl(candidate);
      if (clean && clean.length <= 60_000) {
        return clean;
      }
    }
    throw new Error('Logo trop complexe. Choisissez une image plus simple ou utilisez un lien URL.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function saveBarLogo(params: {
  barId: string;
  ownerUid: string;
  logoUrl: string;
}): Promise<{logoUrl: string; syncedRemote: boolean}> {
  const cleanLogo = sanitizeBarLogoUrl(params.logoUrl);

  try {
    if (cleanLogo) {
      localStorage.setItem(`${BAR_LOGO_STORAGE_PREFIX}${params.barId}`, cleanLogo);
    } else {
      localStorage.removeItem(`${BAR_LOGO_STORAGE_PREFIX}${params.barId}`);
    }
  } catch {
    // Ignore storage error
  }

  broadcastVenueLive(params.barId, {type: 'barLogo', barLogoUrl: cleanLogo});

  try {
    await fetch(`/api/venue-live/${encodeURIComponent(params.barId)}`, {
      method: 'PUT',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({barLogoUrl: cleanLogo}),
    });
  } catch {
    // Non-blocking server relay fallback
  }

  let syncedRemote = false;
  try {
    const ref = doc(db, 'bars', params.barId, 'extensions', 'branding');
    if (cleanLogo) {
      const payload: BarBrandingExtension = {
        barId: params.barId,
        ownerUid: params.ownerUid,
        extType: 'branding',
        logoUrl: cleanLogo,
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, payload);
    } else {
      await deleteDoc(ref);
    }
    syncedRemote = true;
  } catch {
    // Non-blocking fallback when Firestore rules haven't been redeployed yet
  }

  return {logoUrl: cleanLogo, syncedRemote};
}

export function getLiveChannelName(barId: string): string {
  return `rl_miziki_live_${barId}`;
}

function broadcastVenueLive(barId: string, payload: Record<string, unknown>): void {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
  try {
    const ch = new BroadcastChannel(getLiveChannelName(barId));
    ch.postMessage(payload);
    ch.close();
  } catch {
    // Ignore BroadcastChannel restriction
  }
}

export function loadLocalTvTheme(barId: string): TvThemeId {
  try {
    const raw = localStorage.getItem(`${TV_THEME_PREFIX}${barId}`);
    if (raw === 'crimson' || raw === 'gold' || raw === 'afro' || raw === 'emerald') {
      return raw;
    }
  } catch {
    // Ignore storage error
  }
  return 'crimson';
}

export function loadLocalSpotlight(barId: string): BarSpotlightExtension | null {
  try {
    const raw = localStorage.getItem(`${SPOTLIGHT_STORAGE_PREFIX}${barId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BarSpotlightExtension;
    if (!parsed.active || parsed.endsAtMs <= Date.now()) {
      localStorage.removeItem(`${SPOTLIGHT_STORAGE_PREFIX}${barId}`);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function saveBarTvTheme(barId: string, tvTheme: TvThemeId): Promise<void> {
  try {
    localStorage.setItem(`${TV_THEME_PREFIX}${barId}`, tvTheme);
  } catch {
    // Ignore storage error
  }
  broadcastVenueLive(barId, {type: 'tvTheme', tvTheme});
  try {
    await fetch(`/api/venue-live/${encodeURIComponent(barId)}`, {
      method: 'PUT',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({tvTheme}),
    });
  } catch {
    // Non-blocking server relay fallback
  }
}

export async function triggerBarSpotlight(params: {
  barId: string;
  ownerUid: string;
  kind: SpotlightKind;
  headline: string;
  message: string;
  tableLabel?: string;
  durationSec?: number;
}): Promise<BarSpotlightExtension> {
  const duration = Math.max(8, Math.min(45, Math.round(params.durationSec ?? 14)));
  const spotlightId = `sp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const cleanTable = (params.tableLabel || '').trim().slice(0, 24);

  const payload: BarSpotlightExtension = {
    barId: params.barId,
    ownerUid: params.ownerUid,
    extType: 'spotlight',
    spotlightId,
    active: true,
    kind: params.kind,
    headline: params.headline.trim().slice(0, 80) || SPOTLIGHT_META[params.kind].defaultHeadline,
    message: params.message.trim().slice(0, 160),
    ...(cleanTable ? {tableLabel: cleanTable} : {}),
    endsAtMs: Date.now() + duration * 1000,
    updatedAt: serverTimestamp(),
  };

  try {
    localStorage.setItem(`${SPOTLIGHT_STORAGE_PREFIX}${params.barId}`, JSON.stringify(payload));
  } catch {
    // Ignore storage error
  }
  broadcastVenueLive(params.barId, {type: 'spotlight', spotlight: payload});

  // Always update Express live relay so paired Smart TVs and clients get instant sync
  try {
    await fetch(`/api/venue-live/${encodeURIComponent(params.barId)}`, {
      method: 'PUT',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({spotlight: payload}),
    });
  } catch {
    // Non-blocking fallback
  }

  // Also persist to Firestore extensions/spotlight when rules allow (non-blocking)
  try {
    await setDoc(doc(db, 'bars', params.barId, 'extensions', 'spotlight'), payload);
  } catch {
    // Non-blocking if remote Firestore rules haven't been redeployed yet
  }

  return payload;
}

export async function clearBarSpotlight(barId: string): Promise<void> {
  try {
    localStorage.removeItem(`${SPOTLIGHT_STORAGE_PREFIX}${barId}`);
  } catch {
    // Ignore
  }
  broadcastVenueLive(barId, {type: 'spotlight', spotlight: null});
  try {
    await fetch(`/api/venue-live/${encodeURIComponent(barId)}`, {
      method: 'PUT',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({spotlight: null}),
    });
  } catch {
    // Non-blocking
  }
  try {
    await deleteDoc(doc(db, 'bars', barId, 'extensions', 'spotlight'));
  } catch {
    // Non-blocking
  }
}

export async function fetchVenueLiveState(barId: string): Promise<{
  tvTheme?: TvThemeId;
  barLogoUrl?: string;
  spotlight?: BarSpotlightExtension | null;
  menu?: BarMenuExtension | null;
  quiz?: BarQuizExtension | null;
  social?: BarSocialExtension | null;
  tvBackup?: BarTvBackupExtension | null;
  djHeartbeatMs?: number;
} | null> {
  try {
    const resp = await fetch(`/api/venue-live/${encodeURIComponent(barId)}`);
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      tvTheme?: TvThemeId;
      barLogoUrl?: string;
      spotlight?: BarSpotlightExtension | null;
      menu?: BarMenuExtension | null;
      quiz?: BarQuizExtension | null;
      social?: BarSocialExtension | null;
      tvBackup?: BarTvBackupExtension | null;
      djHeartbeatMs?: number;
    };
    return data;
  } catch {
    return null;
  }
}

export const MENU_CATEGORIES: BarMenuCategory[] = [
  'Boissons',
  'Cocktails',
  'Chichas',
  'Tapas & Grill',
  'Happy Hour',
];

export const DEFAULT_MENU_ITEMS: BarMenuItem[] = [
  {
    id: 'menu_1',
    category: 'Boissons',
    title: 'Bière fraîche locale (33cl)',
    priceLabel: '1 500 FCFA',
    priceNum: 1500,
    note: 'Servie glacée',
    available: true,
  },
  {
    id: 'menu_2',
    category: 'Cocktails',
    title: 'Mojito Passion Maison',
    priceLabel: '4 500 FCFA',
    priceNum: 4500,
    note: 'Rhum, menthe fraîche, fruit de la passion',
    available: true,
  },
  {
    id: 'menu_3',
    category: 'Chichas',
    title: 'Chicha Pomme / Menthe',
    priceLabel: '6 000 FCFA',
    priceNum: 6000,
    note: 'Charbon naturel inclus',
    available: true,
  },
  {
    id: 'menu_4',
    category: 'Tapas & Grill',
    title: 'Assiette Brochettes & Alloco',
    priceLabel: '5 000 FCFA',
    priceNum: 5000,
    note: 'Sauce piment maison',
    available: true,
  },
  {
    id: 'menu_5',
    category: 'Happy Hour',
    title: 'Seau de 5 bières + Cacahuètes',
    priceLabel: '6 500 FCFA',
    priceNum: 6500,
    note: 'Idéal à partager en table',
    available: true,
  },
];

const MENU_STORAGE_PREFIX = 'rl_miziki_menu_';
const QUIZ_STORAGE_PREFIX = 'rl_miziki_quiz_';
const MY_QUIZ_VOTE_PREFIX = 'rl_miziki_my_quiz_vote_';
const SOCIAL_STORAGE_PREFIX = 'rl_miziki_social_';
const TV_BACKUP_STORAGE_PREFIX = 'rl_miziki_tv_backup_';

export function normalizeVenueExternalUrl(raw: string | undefined | null): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return '';
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.toString().slice(0, 320);
  } catch {
    return '';
  }
}

export function extractYouTubeVideoId(raw: string | undefined | null): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    if (parsed.hostname.includes('youtu.be')) {
      const id = parsed.pathname.replace(/^\/+/, '').split('/')[0];
      if (/^[a-zA-Z0-9_-]{11}$/.test(id)) return id;
    }
    const vParam = parsed.searchParams.get('v');
    if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;
    const parts = parsed.pathname.split('/').filter(Boolean);
    const embedIdx = parts.findIndex((p) => p === 'embed' || p === 'shorts' || p === 'live');
    if (embedIdx >= 0 && parts[embedIdx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(parts[embedIdx + 1])) {
      return parts[embedIdx + 1];
    }
  } catch {
    // Fallback regex
  }
  const match = trimmed.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : '';
}

export function loadLocalBarMenu(barId: string): BarMenuExtension | null {
  if (!barId) return null;
  try {
    const raw = localStorage.getItem(`${MENU_STORAGE_PREFIX}${barId}`);
    return raw ? (JSON.parse(raw) as BarMenuExtension) : null;
  } catch {
    return null;
  }
}

export async function saveBarMenu(params: {
  barId: string;
  ownerUid: string;
  enabled: boolean;
  headline: string;
  currency: string;
  happyHourLabel?: string;
  items: BarMenuItem[];
}): Promise<{menu: BarMenuExtension; syncedRemote: boolean}> {
  const cleanCurrency = (params.currency || 'FCFA').trim().slice(0, 12) || 'FCFA';
  const cleanItems: BarMenuItem[] = params.items
    .filter((item) => item.title.trim())
    .slice(0, 30)
    .map((item, idx) => {
      const numericPrice = Math.max(0, Math.round(Number(item.priceNum) || 0));
      const formattedPrice =
        numericPrice > 0
          ? `${numericPrice.toLocaleString('fr-FR')} ${cleanCurrency}`
          : (item.priceLabel || 'Offert').trim().slice(0, 32);
      const category = MENU_CATEGORIES.includes(item.category) ? item.category : 'Boissons';
      const cleanNote = (item.note || '').trim().slice(0, 80);
      return {
        id: (item.id || `item_${idx + 1}`).slice(0, 32),
        category,
        title: item.title.trim().slice(0, 56),
        priceNum: numericPrice,
        priceLabel: (item.priceLabel || formattedPrice).trim().slice(0, 32),
        ...(cleanNote ? {note: cleanNote} : {}),
        available: item.available !== false,
      };
    });

  const cleanHappyHour = (params.happyHourLabel || '').trim().slice(0, 64);
  const relayPayload: BarMenuExtension = {
    barId: params.barId,
    ownerUid: params.ownerUid,
    extType: 'menu',
    enabled: Boolean(params.enabled),
    headline: params.headline.trim().slice(0, 80) || 'Mini-carte du bar',
    currency: cleanCurrency,
    ...(cleanHappyHour ? {happyHourLabel: cleanHappyHour} : {}),
    items: cleanItems,
  };

  try {
    localStorage.setItem(`${MENU_STORAGE_PREFIX}${params.barId}`, JSON.stringify(relayPayload));
  } catch {
    // Ignore storage quota errors
  }

  broadcastVenueLive(params.barId, {type: 'menu', menu: relayPayload});

  try {
    await fetch(`/api/venue-live/${encodeURIComponent(params.barId)}`, {
      method: 'PUT',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({menu: relayPayload}),
    });
  } catch {
    // Non-blocking relay fallback
  }

  let syncedRemote = false;
  try {
    await setDoc(doc(db, 'bars', params.barId, 'extensions', 'menu'), {
      ...relayPayload,
      updatedAt: serverTimestamp(),
    });
    syncedRemote = true;
  } catch {
    // Non-blocking until Firestore rules are redeployed
  }

  return {menu: relayPayload, syncedRemote};
}

export function loadLocalBarQuiz(barId: string): BarQuizExtension | null {
  if (!barId) return null;
  try {
    const raw = localStorage.getItem(`${QUIZ_STORAGE_PREFIX}${barId}`);
    return raw ? (JSON.parse(raw) as BarQuizExtension) : null;
  } catch {
    return null;
  }
}

export function getLocalMyQuizVote(barId: string, roundId: string): number | null {
  if (!barId || !roundId) return null;
  try {
    const raw = localStorage.getItem(`${MY_QUIZ_VOTE_PREFIX}${barId}_${roundId}`);
    if (raw === null) return null;
    const parsed = Number(raw);
    return Number.isInteger(parsed) && parsed >= 0 && parsed <= 3 ? parsed : null;
  } catch {
    return null;
  }
}

export function setLocalMyQuizVote(barId: string, roundId: string, optionIndex: number): void {
  if (!barId || !roundId) return;
  try {
    localStorage.setItem(`${MY_QUIZ_VOTE_PREFIX}${barId}_${roundId}`, String(optionIndex));
  } catch {
    // Ignore storage error
  }
}

export async function launchBarQuiz(params: {
  barId: string;
  ownerUid: string;
  mode: QuizMode;
  question: string;
  options: string[];
  correctIndex?: number | null;
  rewardLabel?: string;
  durationSec?: number;
}): Promise<{quiz: BarQuizExtension; syncedRemote: boolean}> {
  const roundId = `quiz_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const duration = Math.max(30, Math.min(300, Math.round(params.durationSec || 75)));
  const cleanOptions: BarQuizOption[] = params.options
    .map((label) => label.trim().slice(0, 48))
    .filter(Boolean)
    .slice(0, 4)
    .map((label, idx) => ({
      id: `opt_${idx}`,
      label,
      votes: 0,
    }));

  if (cleanOptions.length < 2) {
    throw new Error('Ajoutez au moins 2 choix de réponse pour lancer le jeu.');
  }

  const validCorrectIndex =
    params.mode === 'quiz' &&
    typeof params.correctIndex === 'number' &&
    params.correctIndex >= 0 &&
    params.correctIndex < cleanOptions.length
      ? params.correctIndex
      : null;

  const cleanReward = (params.rewardLabel || '').trim().slice(0, 64);

  const relayPayload: BarQuizExtension = {
    barId: params.barId,
    ownerUid: params.ownerUid,
    extType: 'quiz',
    roundId,
    active: true,
    mode: params.mode,
    question:
      params.question.trim().slice(0, 120) ||
      (params.mode === 'quiz' ? 'Blind Test express !' : 'Sondage de la salle'),
    options: cleanOptions,
    correctIndex: validCorrectIndex,
    revealed: false,
    ...(cleanReward ? {rewardLabel: cleanReward} : {}),
    endsAtMs: Date.now() + duration * 1000,
  };

  try {
    localStorage.setItem(`${QUIZ_STORAGE_PREFIX}${params.barId}`, JSON.stringify(relayPayload));
  } catch {
    // Ignore storage error
  }
  broadcastVenueLive(params.barId, {type: 'quiz', quiz: relayPayload});

  try {
    await fetch(`/api/venue-live/${encodeURIComponent(params.barId)}`, {
      method: 'PUT',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({quiz: relayPayload}),
    });
  } catch {
    // Non-blocking relay fallback
  }

  let syncedRemote = false;
  try {
    await setDoc(doc(db, 'bars', params.barId, 'extensions', 'quiz'), {
      ...relayPayload,
      updatedAt: serverTimestamp(),
    });
    syncedRemote = true;
  } catch {
    // Non-blocking until Firestore rules are redeployed
  }

  return {quiz: relayPayload, syncedRemote};
}

export async function voteInBarQuiz(params: {
  barId: string;
  quiz: BarQuizExtension;
  uid: string;
  optionIndex: number;
  clientName?: string;
  tableLabel?: string;
}): Promise<BarQuizExtension> {
  if (params.optionIndex < 0 || params.optionIndex >= params.quiz.options.length) {
    throw new Error('Option de vote invalide.');
  }

  setLocalMyQuizVote(params.barId, params.quiz.roundId, params.optionIndex);

  let nextQuiz: BarQuizExtension = {
    ...params.quiz,
    options: params.quiz.options.map((opt, idx) =>
      idx === params.optionIndex ? {...opt, votes: (opt.votes || 0) + 1} : opt
    ),
  };

  try {
    const resp = await fetch(`/api/venue-live/${encodeURIComponent(params.barId)}/quiz-vote`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        roundId: params.quiz.roundId,
        uid: params.uid,
        optionIndex: params.optionIndex,
        clientName: (params.clientName || '').trim().slice(0, 40),
        tableLabel: (params.tableLabel || '').trim().slice(0, 24),
      }),
    });
    if (resp.ok) {
      const data = (await resp.json()) as {quiz?: BarQuizExtension};
      if (data.quiz) {
        nextQuiz = data.quiz;
      }
    }
  } catch {
    // Non-blocking relay fallback
  }

  try {
    localStorage.setItem(`${QUIZ_STORAGE_PREFIX}${params.barId}`, JSON.stringify(nextQuiz));
  } catch {
    // Ignore storage error
  }
  broadcastVenueLive(params.barId, {type: 'quiz', quiz: nextQuiz});

  try {
    const voteId = `${params.quiz.roundId}_${params.uid}`;
    const voteRef = doc(db, 'bars', params.barId, 'quizVotes', voteId);
    const quizRef = doc(db, 'bars', params.barId, 'extensions', 'quiz');
    const batch = writeBatch(db);
    const cleanName = (params.clientName || '').trim().slice(0, 40);
    const cleanTable = (params.tableLabel || '').trim().slice(0, 24);
    batch.set(voteRef, {
      barId: params.barId,
      roundId: params.quiz.roundId,
      uid: params.uid,
      optionIndex: params.optionIndex,
      ...(cleanName ? {clientName: cleanName} : {}),
      ...(cleanTable ? {tableLabel: cleanTable} : {}),
      createdAt: serverTimestamp(),
    });
    batch.update(quizRef, {
      options: params.quiz.options.map((opt, idx) =>
        idx === params.optionIndex ? {...opt, votes: (opt.votes || 0) + 1} : opt
      ),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch {
    // Non-blocking fallback when rules haven't been redeployed yet
  }

  return nextQuiz;
}

export async function revealBarQuiz(params: {
  barId: string;
  quiz: BarQuizExtension;
  winnerTable?: string;
  closeVoting?: boolean;
}): Promise<BarQuizExtension> {
  const cleanWinnerTable = (params.winnerTable || '').trim().slice(0, 40);
  const nextQuiz: BarQuizExtension = {
    ...params.quiz,
    active: params.closeVoting ? false : params.quiz.active,
    revealed: true,
    ...(cleanWinnerTable ? {winnerTable: cleanWinnerTable} : {}),
  };

  try {
    localStorage.setItem(`${QUIZ_STORAGE_PREFIX}${params.barId}`, JSON.stringify(nextQuiz));
  } catch {
    // Ignore
  }
  broadcastVenueLive(params.barId, {type: 'quiz', quiz: nextQuiz});

  try {
    await fetch(`/api/venue-live/${encodeURIComponent(params.barId)}`, {
      method: 'PUT',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({quiz: nextQuiz}),
    });
  } catch {
    // Non-blocking
  }

  try {
    await setDoc(doc(db, 'bars', params.barId, 'extensions', 'quiz'), {
      ...nextQuiz,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking
  }

  return nextQuiz;
}

export async function clearBarQuiz(barId: string): Promise<void> {
  try {
    localStorage.removeItem(`${QUIZ_STORAGE_PREFIX}${barId}`);
  } catch {
    // Ignore
  }
  broadcastVenueLive(barId, {type: 'quiz', quiz: null});
  try {
    await fetch(`/api/venue-live/${encodeURIComponent(barId)}`, {
      method: 'PUT',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({quiz: null}),
    });
  } catch {
    // Non-blocking
  }
  try {
    await deleteDoc(doc(db, 'bars', barId, 'extensions', 'quiz'));
  } catch {
    // Non-blocking
  }
}

export function loadLocalBarSocial(barId: string): BarSocialExtension | null {
  if (!barId) return null;
  try {
    const raw = localStorage.getItem(`${SOCIAL_STORAGE_PREFIX}${barId}`);
    return raw ? (JSON.parse(raw) as BarSocialExtension) : null;
  } catch {
    return null;
  }
}

export async function saveBarSocial(params: {
  barId: string;
  ownerUid: string;
  enabled: boolean;
  headline: string;
  googleReviewUrl?: string;
  instagramUrl?: string;
  tiktokUrl?: string;
  facebookUrl?: string;
}): Promise<{social: BarSocialExtension; syncedRemote: boolean}> {
  const googleReviewUrl = normalizeVenueExternalUrl(params.googleReviewUrl);
  const instagramUrl = normalizeVenueExternalUrl(params.instagramUrl);
  const tiktokUrl = normalizeVenueExternalUrl(params.tiktokUrl);
  const facebookUrl = normalizeVenueExternalUrl(params.facebookUrl);

  const relayPayload: BarSocialExtension = {
    barId: params.barId,
    ownerUid: params.ownerUid,
    extType: 'social',
    enabled: Boolean(params.enabled),
    headline: params.headline.trim().slice(0, 80) || 'Vous passez une bonne soirée ?',
    ...(googleReviewUrl ? {googleReviewUrl} : {}),
    ...(instagramUrl ? {instagramUrl} : {}),
    ...(tiktokUrl ? {tiktokUrl} : {}),
    ...(facebookUrl ? {facebookUrl} : {}),
  };

  try {
    localStorage.setItem(`${SOCIAL_STORAGE_PREFIX}${params.barId}`, JSON.stringify(relayPayload));
  } catch {
    // Ignore storage error
  }
  broadcastVenueLive(params.barId, {type: 'social', social: relayPayload});

  try {
    await fetch(`/api/venue-live/${encodeURIComponent(params.barId)}`, {
      method: 'PUT',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({social: relayPayload}),
    });
  } catch {
    // Non-blocking
  }

  let syncedRemote = false;
  try {
    await setDoc(doc(db, 'bars', params.barId, 'extensions', 'social'), {
      ...relayPayload,
      updatedAt: serverTimestamp(),
    });
    syncedRemote = true;
  } catch {
    // Non-blocking until Firestore rules are redeployed
  }

  return {social: relayPayload, syncedRemote};
}

export function loadLocalBarTvBackup(barId: string): BarTvBackupExtension | null {
  if (!barId) return null;
  try {
    const raw = localStorage.getItem(`${TV_BACKUP_STORAGE_PREFIX}${barId}`);
    return raw ? (JSON.parse(raw) as BarTvBackupExtension) : null;
  } catch {
    return null;
  }
}

export async function saveBarTvBackup(params: {
  barId: string;
  ownerUid: string;
  enabled: boolean;
  inactivitySec: number;
  message: string;
  playlist: TvBackupPlaylistItem[];
}): Promise<{tvBackup: BarTvBackupExtension; syncedRemote: boolean}> {
  const cleanPlaylist: TvBackupPlaylistItem[] = params.playlist
    .map((item, idx) => {
      const videoId = extractYouTubeVideoId(item.youtubeVideoId);
      if (!videoId) return null;
      return {
        id: (item.id || `bk_${idx + 1}`).slice(0, 32),
        title: item.title.trim().slice(0, 120) || 'Sélection secours',
        artist: item.artist.trim().slice(0, 80) || 'Ambiance continue',
        youtubeVideoId: videoId,
        ...(item.durationSec && item.durationSec > 0
          ? {durationSec: Math.min(7200, Math.round(item.durationSec))}
          : {}),
      };
    })
    .filter((item): item is TvBackupPlaylistItem => Boolean(item))
    .slice(0, 12);

  const relayPayload: BarTvBackupExtension = {
    barId: params.barId,
    ownerUid: params.ownerUid,
    extType: 'tv_backup',
    enabled: Boolean(params.enabled),
    inactivitySec: Math.max(20, Math.min(300, Math.round(params.inactivitySec || 45))),
    message:
      params.message.trim().slice(0, 160) ||
      'Mode Secours TV actif · La sélection continue automatiquement',
    playlist: cleanPlaylist,
  };

  try {
    localStorage.setItem(`${TV_BACKUP_STORAGE_PREFIX}${params.barId}`, JSON.stringify(relayPayload));
  } catch {
    // Ignore storage error
  }
  broadcastVenueLive(params.barId, {type: 'tvBackup', tvBackup: relayPayload});

  try {
    await fetch(`/api/venue-live/${encodeURIComponent(params.barId)}`, {
      method: 'PUT',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({tvBackup: relayPayload}),
    });
  } catch {
    // Non-blocking
  }

  let syncedRemote = false;
  try {
    await setDoc(doc(db, 'bars', params.barId, 'extensions', 'tv_backup'), {
      ...relayPayload,
      updatedAt: serverTimestamp(),
    });
    syncedRemote = true;
  } catch {
    // Non-blocking until Firestore rules are redeployed
  }

  return {tvBackup: relayPayload, syncedRemote};
}

export async function sendDjHeartbeat(barId: string): Promise<void> {
  if (!barId) return;
  const now = Date.now();
  broadcastVenueLive(barId, {type: 'djHeartbeat', djHeartbeatMs: now});
  try {
    await fetch(`/api/venue-live/${encodeURIComponent(barId)}`, {
      method: 'PUT',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({djHeartbeatMs: now}),
    });
  } catch {
    // Non-blocking heartbeat relay
  }
}

export interface EveningLeaderboardEntry {
  name: string;
  tableLabel?: string;
  points: number;
  likes: number;
  tracksCount: number;
}

export function computeEveningLeaderboard(params: {
  queue: QueueItemDocument[];
  history?: HistoryEntryDocument[];
  currentTrack?: CurrentTrackState | null;
}): EveningLeaderboardEntry[] {
  const map = new Map<string, EveningLeaderboardEntry>();
  const skipNames = new Set(['ambiance bar', 'ambiance', 'dj', 'duel de la salle', 'régie dj']);

  const addContribution = (
    rawName: string | undefined,
    tableLabel: string | undefined,
    points: number,
    likes: number,
    tracksIncrement: number
  ) => {
    const cleanName = (rawName || '').trim();
    if (!cleanName || skipNames.has(cleanName.toLowerCase())) return;
    const key = cleanName.toLowerCase();
    const existing = map.get(key);
    if (existing) {
      existing.points += points;
      existing.likes += likes;
      existing.tracksCount += tracksIncrement;
      if (!existing.tableLabel && tableLabel) {
        existing.tableLabel = tableLabel;
      }
    } else {
      map.set(key, {
        name: cleanName,
        ...(tableLabel ? {tableLabel} : {}),
        points,
        likes,
        tracksCount: tracksIncrement,
      });
    }
  };

  if (params.currentTrack && params.currentTrack.source !== 'ambient') {
    addContribution(params.currentTrack.clientName, params.currentTrack.tableLabel, 12, 0, 1);
  }

  for (const item of params.queue) {
    const likes = Math.max(0, item.likesCount || 0);
    addContribution(item.clientName, item.tableLabel, 6 + likes * 4, likes, 1);
  }

  for (const entry of params.history || []) {
    if (entry.source === 'ambient') continue;
    addContribution(entry.clientName, undefined, 10, 0, 1);
  }

  return Array.from(map.values())
    .sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.likes !== a.likes) return b.likes - a.likes;
      return b.tracksCount - a.tracksCount;
    })
    .slice(0, 5);
}
