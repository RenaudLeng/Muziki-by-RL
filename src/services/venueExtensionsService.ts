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
  BarConfiguration,
  BarDuelExtension,
  BarPromoItem,
  BarPromosExtension,
  BarScheduleExtension,
  BarStatisticsDocument,
  DuelTrackOption,
  EveningSummaryReport,
  HistoryEntryDocument,
  LiveReactionKind,
  MobileMoneyOperator,
  PriorityPassDocument,
  VipPassRequestDocument,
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

export async function submitVipPassRequest(params: {
  barId: string;
  ownerUid: string;
  uid: string;
  clientName: string;
  tableLabel?: string;
  operator: MobileMoneyOperator;
  paymentRef: string;
}): Promise<string> {
  const cleanName = params.clientName.trim().slice(0, 40) || 'Invité';
  const cleanTable = (params.tableLabel || '').trim().slice(0, 24);
  const cleanRef = params.paymentRef.trim().toUpperCase().slice(0, 40);
  if (cleanRef.length < 3) {
    throw new Error('Indiquez la référence de transaction (minimum 3 caractères).');
  }

  const vipReqId = `vip_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const ref = doc(db, 'bars', params.barId, 'vipRequests', vipReqId);
  const payload: Record<string, unknown> = {
    barId: params.barId,
    ownerUid: params.ownerUid,
    uid: params.uid,
    clientName: cleanName,
    operator: params.operator,
    paymentRef: cleanRef,
    status: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (cleanTable) {
    payload.tableLabel = cleanTable;
  }

  try {
    await setDoc(ref, payload);
    return vipReqId;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `bars/${params.barId}/vipRequests/${vipReqId}`
    );
  }
}

export async function approveVipPassRequest(params: {
  barId: string;
  ownerUid: string;
  vipRequest: VipPassRequestDocument;
}): Promise<string> {
  const code = generatePriorityCode();
  const operatorLabel = params.vipRequest.operator === 'airtel' ? 'Airtel' : 'Moov';
  const passLabel = `${operatorLabel} · ${params.vipRequest.clientName}`.slice(0, 40);

  const passRef = doc(db, 'bars', params.barId, 'priorityPasses', code);
  const vipReqRef = doc(db, 'bars', params.barId, 'vipRequests', params.vipRequest.id);

  try {
    const batch = writeBatch(db);
    batch.set(passRef, {
      barId: params.barId,
      ownerUid: params.ownerUid,
      code,
      label: passLabel,
      used: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(vipReqRef, {
      status: 'approved',
      approvedCode: code,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return code;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `bars/${params.barId}/vipRequests/${params.vipRequest.id}`
    );
  }
}

export async function rejectVipPassRequest(params: {
  barId: string;
  vipRequestId: string;
}): Promise<void> {
  const vipReqRef = doc(db, 'bars', params.barId, 'vipRequests', params.vipRequestId);
  try {
    await updateDoc(vipReqRef, {
      status: 'rejected',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `bars/${params.barId}/vipRequests/${params.vipRequestId}`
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
