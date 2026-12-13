import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  db,
  getFirebaseAuthHeaders,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  AmbientTrackDocument,
  BarConfiguration,
  BarDocument,
  BarStatisticsDocument,
  CurrentTrackState,
  LocalTrackMetaDocument,
  PlatformConfig,
  QueueItemDocument,
  TopTrackStat,
  TrackRequestDocument,
  TvPairingDocument,
} from '../types/miziki';

export const DEFAULT_PLATFORM_CONFIG: PlatformConfig = {
  maintenanceMode: false,
  maintenanceMessage: '',
  youtubeGloballyEnabled: true,
  defaultMaxTrackDurationSec: 180,
  defaultCooldownSec: 180,
  defaultMaxQueueLength: 15,
  facebookUrl: '',
  tiktokUrl: '',
  youtubeUrl: '',
  updatedByUid: 'system',
};

export function normalizeExternalUrl(raw: string | undefined): string {
  const trimmed = (raw || '').trim().slice(0, 240);
  if (!trimmed) return '';
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return '';
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : /^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(trimmed)
    ? `https://${trimmed}`
    : '';
  if (!candidate) return '';
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.toString().slice(0, 240);
  } catch {
    return '';
  }
}

export function sanitizeThumbnailUrl(raw: string | undefined): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.toString().slice(0, 512);
  } catch {
    return '';
  }
}

const PUBLIC_APP_ORIGIN_STORAGE_KEY = 'rl_miziki_public_origin';

function sanitizeOriginUrl(raw: string | undefined): string {
  const normalized = normalizeExternalUrl(raw);
  if (!normalized) return '';
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.origin;
  } catch {
    return '';
  }
}

export function isPrivateDevOrigin(origin?: string): boolean {
  const target =
    origin || (typeof window !== 'undefined' ? window.location.origin : '');
  if (!target) return false;
  try {
    const {hostname} = new URL(target);
    return (
      hostname.startsWith('ais-dev-') ||
      hostname === 'localhost' ||
      hostname === '127.0.0.1'
    );
  } catch {
    return false;
  }
}

export function getPublicAppOriginOverride(): string {
  if (typeof window === 'undefined') return '';
  try {
    return sanitizeOriginUrl(
      window.localStorage.getItem(PUBLIC_APP_ORIGIN_STORAGE_KEY) || ''
    );
  } catch {
    return '';
  }
}

export function setPublicAppOriginOverride(rawUrl: string): string {
  if (typeof window === 'undefined') return '';
  const clean = sanitizeOriginUrl(rawUrl);
  try {
    if (clean) {
      window.localStorage.setItem(PUBLIC_APP_ORIGIN_STORAGE_KEY, clean);
    } else {
      window.localStorage.removeItem(PUBLIC_APP_ORIGIN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
  return clean;
}

export function getPublicAppOrigin(): string {
  if (typeof window === 'undefined') {
    return (
      sanitizeOriginUrl(import.meta.env.VITE_PUBLIC_APP_URL as string | undefined) ||
      'https://rl-miziki.app'
    );
  }

  const currentOrigin = window.location.origin;

  // On any real deployed/LAN machine (Vercel, custom domain, ais-pre-*, LAN IP),
  // always derive addresses directly from the current machine to avoid stale domain errors.
  if (!isPrivateDevOrigin(currentOrigin)) {
    return currentOrigin;
  }

  // Only on private dev origins (ais-dev-*, localhost, 127.0.0.1):
  const override = getPublicAppOriginOverride();
  if (override) return override;

  const envUrl = sanitizeOriginUrl(
    import.meta.env.VITE_PUBLIC_APP_URL as string | undefined
  );
  if (envUrl) return envUrl;

  try {
    const parsed = new URL(currentOrigin);
    // AI Studio's `ais-dev-*` preview URLs are locked to the developer session and return HTTP 403 on phones.
    // The public Shared App URL uses `ais-pre-*` on the same host suffix.
    if (parsed.hostname.startsWith('ais-dev-')) {
      parsed.hostname = `ais-pre-${parsed.hostname.slice('ais-dev-'.length)}`;
      return parsed.origin;
    }
  } catch {
    // Ignore malformed origin
  }

  return currentOrigin;
}

export function getPublicClientUrl(barId: string, tableLabel?: string): string {
  const origin = getPublicAppOrigin();
  const base =
    barId === DEFAULT_VENUE_SLUG
      ? `${origin}/?mode=client`
      : `${origin}/?mode=client&bar=${encodeURIComponent(barId)}`;
  const cleanTable = (tableLabel || '').trim().slice(0, 24);
  return cleanTable ? `${base}&table=${encodeURIComponent(cleanTable)}` : base;
}

export function getPublicTvUrl(barId: string): string {
  const origin = getPublicAppOrigin();
  const slug = barId || DEFAULT_VENUE_SLUG;
  return `${origin}/tv/${encodeURIComponent(slug)}`;
}

export function getPublicTvPairingUrl(): string {
  return `${getPublicAppOrigin()}/tv`;
}

export function getPublicTvForcePairUrl(): string {
  return `${getPublicAppOrigin()}/tv/pair`;
}

export function getLocalWindowTvUrl(
  barId: string,
  from?: 'regie' | 'workspace' | 'superadmin'
): string {
  const origin =
    typeof window !== 'undefined' ? window.location.origin : getPublicAppOrigin();
  const sp = new URLSearchParams();
  sp.set('mode', 'tv');
  sp.set('bar', barId || DEFAULT_VENUE_SLUG);
  if (from) {
    sp.set('from', from);
  }
  return `${origin}/?${sp.toString()}`;
}

export const DEFAULT_BAR_CONFIG: BarConfiguration = {
  maxTrackDurationSec: 180,
  cooldownSec: 180,
  maxQueueLength: 15,
  youtubeEnabled: true,
  queueOpen: true,
  globalPaused: false,
  ambientEnabled: true,
  volume: 80,
  autoAcceptRequests: false,
  crossfadeEnabled: true,
  blockedKeywordsText: '',
  tvAnnouncement: '',
  tvShowDedications: true,
  whatsappOrderPhone: '',
  loyaltyVipEnabled: true,
  loyaltyVipThreshold: 5,
};

export function findBlockedKeywordMatch(
  blockedKeywordsText: string | undefined,
  ...fields: Array<string | undefined>
): string | null {
  if (!blockedKeywordsText || !blockedKeywordsText.trim()) return null;
  const normalize = (s: string) =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  const haystack = normalize(fields.filter(Boolean).join(' '));
  if (!haystack) return null;

  const keywords = blockedKeywordsText
    .split(/[,;\n]+/)
    .map((k) => normalize(k.trim()))
    .filter((k) => k.length >= 2)
    .slice(0, 30);

  for (const kw of keywords) {
    if (haystack.includes(kw)) {
      return kw;
    }
  }
  return null;
}

function normalizeTrackToken(value: string | undefined): string {
  return (value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function findDuplicateTrackMatch(
  candidate: {
    source: 'local' | 'youtube';
    localTrackId?: string;
    youtubeVideoId?: string;
    title: string;
    artist: string;
  },
  currentTrack: CurrentTrackState | null | undefined,
  queue: QueueItemDocument[]
): 'playing' | 'queued' | null {
  const candidateTitle = normalizeTrackToken(candidate.title);
  const candidateArtist = normalizeTrackToken(candidate.artist);

  const matchesItem = (item: {
    source?: string;
    localTrackId?: string;
    youtubeVideoId?: string;
    title: string;
    artist: string;
  }) => {
    if (
      candidate.source === 'youtube' &&
      candidate.youtubeVideoId &&
      item.youtubeVideoId &&
      candidate.youtubeVideoId === item.youtubeVideoId
    ) {
      return true;
    }
    if (
      candidate.source === 'local' &&
      candidate.localTrackId &&
      item.localTrackId &&
      candidate.localTrackId === item.localTrackId
    ) {
      return true;
    }
    if (candidateTitle && normalizeTrackToken(item.title) === candidateTitle) {
      if (!candidateArtist || !item.artist) return true;
      return normalizeTrackToken(item.artist) === candidateArtist;
    }
    return false;
  };

  if (currentTrack && currentTrack.status !== 'stopped' && matchesItem(currentTrack)) {
    return 'playing';
  }

  if (queue.some((q) => matchesItem(q))) {
    return 'queued';
  }

  return null;
}

export const DEFAULT_VENUE_SLUG = 'etablissement-principal';
export const DEFAULT_VENUE_NAME = 'Mon Établissement';

export function sanitizeBarSlug(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function computeElapsedSec(track: CurrentTrackState | null | undefined, nowMs: number): number {
  if (!track) return 0;
  if (track.status === 'playing') {
    return Math.max(0, (track.elapsedBeforePauseMs + (nowMs - track.startedAtMs)) / 1000);
  }
  return Math.max(0, track.elapsedBeforePauseMs / 1000);
}

let platformConfigCache: {value: PlatformConfig; expiresAt: number} | null = null;
const PLATFORM_CONFIG_TTL_MS = 5 * 60 * 1000;

export function invalidatePlatformConfigCache(): void {
  platformConfigCache = null;
}

export async function fetchPlatformConfig(forceRefresh = false): Promise<PlatformConfig> {
  if (!forceRefresh && platformConfigCache && platformConfigCache.expiresAt > Date.now()) {
    return platformConfigCache.value;
  }
  try {
    const snap = await getDoc(doc(db, 'platformConfig', 'global'));
    const value = snap.exists() ? (snap.data() as PlatformConfig) : DEFAULT_PLATFORM_CONFIG;
    platformConfigCache = {
      value,
      expiresAt: Date.now() + PLATFORM_CONFIG_TTL_MS,
    };
    return value;
  } catch {
    return platformConfigCache?.value || DEFAULT_PLATFORM_CONFIG;
  }
}

export async function createOrOpenBar(params: {
  slug: string;
  name: string;
  ownerUid: string;
  ownerEmail: string;
  autoUniqueSlug?: boolean;
}): Promise<BarDocument> {
  const baseSlug = sanitizeBarSlug(params.slug);
  if (baseSlug.length < 2) {
    throw new Error('Identifiant du bar invalide (minimum 2 caractères alphanumériques).');
  }

  let barId = baseSlug;
  try {
    if (params.autoUniqueSlug) {
      let resolved = false;
      for (let attempt = 0; attempt < 5; attempt++) {
        const candidate =
          attempt === 0
            ? baseSlug
            : attempt < 4
            ? `${baseSlug.slice(0, 58)}-${attempt + 1}`
            : `${baseSlug.slice(0, 55)}-${Math.random().toString(36).slice(2, 6)}`;
        const snap = await getDoc(doc(db, 'bars', candidate));
        if (!snap.exists()) {
          barId = candidate;
          resolved = true;
          break;
        }
      }
      if (!resolved) {
        barId = `${baseSlug.slice(0, 53)}-${Date.now().toString(36).slice(-5)}`;
      }
    }

    const barPath = `bars/${barId}`;
    const barRef = doc(db, 'bars', barId);
    const privateRef = doc(db, 'bars', barId, 'private', 'owner');
    const statsRef = doc(db, 'bars', barId, 'statistics', 'summary');

    if (!params.autoUniqueSlug) {
      const existing = await getDoc(barRef);
      if (existing.exists()) {
        const data = existing.data() as BarDocument;
        if (data.ownerUid !== params.ownerUid) {
          throw new Error('Cet identifiant d’établissement appartient déjà à un autre gestionnaire.');
        }
        return data;
      }
    }

    const platformCfg = await fetchPlatformConfig();
    const initialConfig: BarConfiguration = {
      ...DEFAULT_BAR_CONFIG,
      maxTrackDurationSec: platformCfg.defaultMaxTrackDurationSec,
      cooldownSec: platformCfg.defaultCooldownSec,
      maxQueueLength: platformCfg.defaultMaxQueueLength,
      youtubeEnabled: platformCfg.youtubeGloballyEnabled,
    };

    const batch = writeBatch(db);
    const barPayload: BarDocument = {
      slug: barId,
      name: params.name.trim().slice(0, 80) || barId,
      ownerUid: params.ownerUid,
      configuration: initialConfig,
      publicState: {
        connectedClientsCount: 0,
        queueCount: 0,
      },
      currentTrack: null,
      suspended: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    batch.set(barRef, barPayload);
    batch.set(privateRef, {
      barId,
      ownerUid: params.ownerUid,
      ownerEmail: (params.ownerEmail || 'gerant@rl-miziki.app').slice(0, 160),
      updatedAt: serverTimestamp(),
    });
    batch.set(statsRef, {
      barId,
      ownerUid: params.ownerUid,
      totalPlays: 0,
      localPlays: 0,
      youtubePlays: 0,
      ambientPlays: 0,
      topTracks: [],
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return barPayload;
  } catch (error) {
    if (error instanceof Error && error.message.includes('appartient déjà')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `bars/${barId}`);
  }
}

export async function listOwnerBars(ownerUid: string): Promise<BarDocument[]> {
  try {
    const q = query(collection(db, 'bars'), where('ownerUid', '==', ownerUid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as BarDocument);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'bars');
  }
}

export async function fetchBarBySlug(slug: string): Promise<BarDocument | null> {
  const barId = sanitizeBarSlug(slug);
  if (barId.length < 2) return null;
  try {
    const snap = await getDoc(doc(db, 'bars', barId));
    return snap.exists() ? (snap.data() as BarDocument) : null;
  } catch {
    return null;
  }
}

const primaryPublicBarCache = new Map<string, {bar: BarDocument | null; expiresAt: number}>();
const PRIMARY_BAR_CACHE_TTL_MS = 60 * 1000;

export async function resolvePrimaryPublicBar(preferredSlug?: string): Promise<BarDocument | null> {
  const cacheKey = sanitizeBarSlug(preferredSlug || '') || '__default__';
  const cached = primaryPublicBarCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.bar;
  }
  const candidates = Array.from(
    new Set(
      [preferredSlug, DEFAULT_VENUE_SLUG, 'le-mbolo-lounge']
        .map((s) => sanitizeBarSlug(s || ''))
        .filter((s) => s.length >= 2)
    )
  );
  for (const slug of candidates) {
    const found = await fetchBarBySlug(slug);
    if (found) {
      primaryPublicBarCache.set(cacheKey, {bar: found, expiresAt: Date.now() + PRIMARY_BAR_CACHE_TTL_MS});
      return found;
    }
  }
  primaryPublicBarCache.set(cacheKey, {bar: null, expiresAt: Date.now() + PRIMARY_BAR_CACHE_TTL_MS});
  return null;
}


function isTrackRequestDocId(id: string | undefined): boolean {
  return Boolean(
    id &&
      !id.startsWith('duel_') &&
      !id.startsWith('trk_') &&
      !id.startsWith('amb_')
  );
}

async function recordCompletedTrackBookkeeping(params: {
  barId: string;
  ownerUid: string;
  bar: BarDocument;
  prevTrack: CurrentTrackState;
  stats: BarStatisticsDocument | null;
}): Promise<void> {
  const {barId, ownerUid, bar, prevTrack, stats} = params;
  const statsRef = doc(db, 'bars', barId, 'statistics', 'summary');
  const safePrevTitle = (prevTrack.title || '').trim().slice(0, 160) || 'Sans titre';
  const safePrevArtist = (prevTrack.artist || '').trim().slice(0, 120) || 'Artiste inconnu';
  const safePrevClient = (prevTrack.clientName || '').trim().slice(0, 40) || 'Invité';

  try {
    const batch = writeBatch(db);

    const histId = `h_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    batch.set(doc(db, 'bars', barId, 'history', histId), {
      barId,
      ownerUid,
      title: safePrevTitle,
      artist: safePrevArtist,
      source: prevTrack.source,
      clientName: safePrevClient,
      playedAt: serverTimestamp(),
    });

    let statsDocExists = Boolean(stats);
    let prevStats: BarStatisticsDocument = stats || {
      barId,
      ownerUid,
      totalPlays: 0,
      localPlays: 0,
      youtubePlays: 0,
      ambientPlays: 0,
      topTracks: [],
    };
    let canWriteStats = true;
    if (!stats) {
      try {
        const statsSnap = await getDoc(statsRef);
        if (statsSnap.exists()) {
          statsDocExists = true;
          prevStats = statsSnap.data() as BarStatisticsDocument;
        }
      } catch {
        canWriteStats = false;
      }
    }

    if (canWriteStats) {
      const trackKey = `${safePrevArtist}::${safePrevTitle}`.toLowerCase().slice(0, 120);
      const nextTop: TopTrackStat[] = (prevStats.topTracks || []).map((t) => ({
        key: String(t.key || '').slice(0, 120),
        title: String(t.title || '').slice(0, 100) || 'Sans titre',
        artist: String(t.artist || '').slice(0, 80) || 'Artiste inconnu',
        count: Math.max(0, Math.round(Number(t.count) || 0)),
      }));
      const foundIdx = nextTop.findIndex((t) => t.key === trackKey);
      if (foundIdx >= 0) {
        nextTop[foundIdx] = {...nextTop[foundIdx], count: nextTop[foundIdx].count + 1};
      } else {
        nextTop.push({
          key: trackKey,
          title: safePrevTitle.slice(0, 100),
          artist: safePrevArtist.slice(0, 80),
          count: 1,
        });
      }
      nextTop.sort((a, b) => b.count - a.count);

      const nextCounts = {
        totalPlays: Math.max(0, Math.round(Number(prevStats.totalPlays) || 0)) + 1,
        localPlays:
          Math.max(0, Math.round(Number(prevStats.localPlays) || 0)) +
          (prevTrack.source === 'local' ? 1 : 0),
        youtubePlays:
          Math.max(0, Math.round(Number(prevStats.youtubePlays) || 0)) +
          (prevTrack.source === 'youtube' ? 1 : 0),
        ambientPlays:
          Math.max(0, Math.round(Number(prevStats.ambientPlays) || 0)) +
          (prevTrack.source === 'ambient' ? 1 : 0),
        topTracks: nextTop.slice(0, 20),
        updatedAt: serverTimestamp(),
      };

      if (statsDocExists) {
        batch.update(statsRef, nextCounts);
      } else {
        batch.set(statsRef, {
          barId,
          ownerUid,
          ...nextCounts,
        });
      }
    }

    if (prevTrack.source !== 'ambient' && prevTrack.clientUid) {
      if (isTrackRequestDocId(prevTrack.id)) {
        try {
          const reqRef = doc(db, 'bars', barId, 'requests', prevTrack.id);
          const reqSnap = await getDoc(reqRef);
          if (reqSnap.exists() && reqSnap.data()?.status === 'playing') {
            batch.update(reqRef, {
              status: 'completed',
              updatedAt: serverTimestamp(),
            });
          }
        } catch {
          // Non-blocking if legacy/deleted request cannot be read
        }
      }
      try {
        const userRef = doc(db, 'bars', barId, 'barUsers', prevTrack.clientUid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          const existingUser = userSnap.data() as {playedTracksCount?: number};
          const prevPlayed = Math.max(0, Math.round(Number(existingUser.playedTracksCount) || 0));
          const safeCooldownSec = Math.max(
            0,
            Math.min(3600, Math.round(Number(bar.configuration.cooldownSec) || 0))
          );
          const userPatch: Record<string, unknown> = {
            activeRequestId: null,
            cooldownUntilMs: Date.now() + safeCooldownSec * 1000,
            updatedAt: serverTimestamp(),
          };
          if (prevPlayed < 10000) {
            userPatch.playedTracksCount = prevPlayed + 1;
          }
          batch.update(userRef, userPatch);
        }
      } catch {
        // Non-blocking if guest barUser profile was removed
      }
    }

    await batch.commit();
  } catch (err) {
    console.warn('Non-blocking post-playback bookkeeping failed:', err);
  }
}

async function markRequestAsPlayingNonBlocking(barId: string, requestId: string): Promise<void> {
  if (!isTrackRequestDocId(requestId)) return;
  try {
    const reqRef = doc(db, 'bars', barId, 'requests', requestId);
    const reqSnap = await getDoc(reqRef);
    if (reqSnap.exists() && reqSnap.data()?.status === 'queued') {
      await updateDoc(reqRef, {
        status: 'playing',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    console.warn('Non-blocking request status->playing update failed:', err);
  }
}

export async function advancePlayback(params: {
  barId: string;
  ownerUid: string;
  bar: BarDocument;
  queueItems: QueueItemDocument[];
  ambientTracks: AmbientTrackDocument[];
  stats: BarStatisticsDocument | null;
  stopOnly?: boolean;
}): Promise<void> {
  const barRef = doc(db, 'bars', params.barId);
  const prevTrack = params.bar.currentTrack || null;

  let nextCurrent: CurrentTrackState | null = null;
  let nextQueueCount = params.queueItems.length;
  let consumedQueueItemId: string | null = null;
  let startedRequestId: string | null = null;

  if (!params.stopOnly && !params.bar.configuration.globalPaused) {
    if (params.queueItems.length > 0) {
      const nextItem = params.queueItems[0];
      consumedQueueItemId = nextItem.id;
      nextQueueCount = Math.max(0, params.queueItems.length - 1);
      if (isTrackRequestDocId(nextItem.requestId)) {
        startedRequestId = nextItem.requestId;
      }

      const configMaxDuration = Math.max(
        30,
        Math.min(600, Math.round(Number(params.bar.configuration.maxTrackDurationSec) || 180))
      );
      const rawDuration = Number(nextItem.durationSec) || 0;
      const effectiveDuration = Math.max(
        0,
        Math.min(7200, Math.round(rawDuration >= 10 ? rawDuration : configMaxDuration))
      );
      const effectiveMaxDuration = Math.max(
        10,
        Math.min(7200, Math.min(effectiveDuration || configMaxDuration, configMaxDuration))
      );

      nextCurrent = {
        id: (nextItem.requestId || `trk_${Date.now()}`).slice(0, 128),
        title: (nextItem.title || '').trim().slice(0, 160) || 'Sans titre',
        artist: (nextItem.artist || '').trim().slice(0, 120) || 'Artiste inconnu',
        source: nextItem.source,
        clientName: (nextItem.clientName || '').trim().slice(0, 40) || 'Invité',
        startedAtMs: Date.now(),
        durationSec: effectiveDuration,
        maxDurationSec: effectiveMaxDuration,
        status: 'playing',
        elapsedBeforePauseMs: 0,
      };
      const cleanClientUid = (nextItem.clientUid || '').trim().slice(0, 128);
      if (cleanClientUid) nextCurrent.clientUid = cleanClientUid;
      const cleanYt = (nextItem.youtubeVideoId || '').trim().slice(0, 32);
      if (cleanYt) nextCurrent.youtubeVideoId = cleanYt;
      const cleanLocal = (nextItem.localTrackId || '').trim().slice(0, 128);
      if (cleanLocal) nextCurrent.localTrackId = cleanLocal;
      const cleanThumb = sanitizeThumbnailUrl(nextItem.thumbnailUrl);
      if (cleanThumb) nextCurrent.thumbnailUrl = cleanThumb;
      const cleanTable = (nextItem.tableLabel || '').trim().slice(0, 24);
      if (cleanTable) nextCurrent.tableLabel = cleanTable;
      const cleanDedication = (nextItem.dedication || '').trim().slice(0, 140);
      if (cleanDedication) nextCurrent.dedication = cleanDedication;
    } else if (params.bar.configuration.ambientEnabled && params.ambientTracks.length > 0) {
      const currentAmbientIdx = prevTrack?.source === 'ambient'
        ? params.ambientTracks.findIndex((t) => t.localTrackId === prevTrack.localTrackId)
        : -1;
      const nextAmbient = params.ambientTracks[(currentAmbientIdx + 1) % params.ambientTracks.length];
      const ambientDur = Math.max(
        10,
        Math.min(7200, Math.round(Number(nextAmbient.durationSec) || 240))
      );
      nextCurrent = {
        id: `amb_${Date.now()}`,
        title: (nextAmbient.title || '').trim().slice(0, 160) || 'Ambiance',
        artist: (nextAmbient.artist || '').trim().slice(0, 120) || 'RL-Miziki',
        source: 'ambient',
        localTrackId: (nextAmbient.localTrackId || '').trim().slice(0, 128),
        clientName: 'Ambiance Bar',
        startedAtMs: Date.now(),
        durationSec: ambientDur,
        maxDurationSec: ambientDur,
        status: 'playing',
        elapsedBeforePauseMs: 0,
      };
    }
  }

  const safeConnectedClientsCount = Math.max(
    0,
    Math.min(10000, Math.round(Number(params.bar.publicState?.connectedClientsCount) || 0))
  );
  const safeQueueCount = Math.max(0, Math.min(50, Math.round(nextQueueCount)));

  try {
    await updateDoc(barRef, {
      currentTrack: nextCurrent,
      publicState: {
        connectedClientsCount: safeConnectedClientsCount,
        queueCount: safeQueueCount,
      },
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bars/${params.barId}#barUpdate`);
  }

  if (consumedQueueItemId) {
    try {
      await deleteDoc(doc(db, 'bars', params.barId, 'queue', consumedQueueItemId));
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `bars/${params.barId}/queue/${consumedQueueItemId}#queueDelete`
      );
    }
  }

  if (startedRequestId) {
    void markRequestAsPlayingNonBlocking(params.barId, startedRequestId);
  }

  if (prevTrack) {
    void recordCompletedTrackBookkeeping({
      barId: params.barId,
      ownerUid: params.ownerUid,
      bar: params.bar,
      prevTrack,
      stats: params.stats,
    });
  }
}

function sanitizeCurrentTrackPatch(track: CurrentTrackState): CurrentTrackState {
  const safeDuration = Math.max(0, Math.min(7200, Math.round(Number(track.durationSec) || 0)));
  const safeMaxDuration = Math.max(
    10,
    Math.min(7200, Math.round(Number(track.maxDurationSec) || 180))
  );
  const clean: CurrentTrackState = {
    id: (track.id || `trk_${Date.now()}`).slice(0, 128),
    title: (track.title || '').trim().slice(0, 160) || 'Sans titre',
    artist: (track.artist || '').trim().slice(0, 120) || 'Artiste inconnu',
    source: track.source,
    clientName: (track.clientName || '').trim().slice(0, 40) || 'Invité',
    startedAtMs: Math.max(0, Number(track.startedAtMs) || Date.now()),
    durationSec: safeDuration,
    maxDurationSec: safeMaxDuration,
    status: track.status,
    elapsedBeforePauseMs: Math.max(0, Number(track.elapsedBeforePauseMs) || 0),
  };
  if (track.youtubeVideoId) clean.youtubeVideoId = track.youtubeVideoId.trim().slice(0, 32);
  if (track.localTrackId) clean.localTrackId = track.localTrackId.trim().slice(0, 128);
  const cleanThumb = sanitizeThumbnailUrl(track.thumbnailUrl);
  if (cleanThumb) {
    clean.thumbnailUrl = cleanThumb;
  }
  if (track.clientUid) clean.clientUid = track.clientUid.trim().slice(0, 128);
  if (track.tableLabel) clean.tableLabel = track.tableLabel.trim().slice(0, 24);
  if (track.dedication) clean.dedication = track.dedication.trim().slice(0, 140);
  return clean;
}

export async function toggleTrackPlayPause(params: {
  barId: string;
  currentTrack: CurrentTrackState;
}): Promise<void> {
  const barRef = doc(db, 'bars', params.barId);
  const now = Date.now();
  const nextTrack: CurrentTrackState = sanitizeCurrentTrackPatch(
    params.currentTrack.status === 'playing'
      ? {
          ...params.currentTrack,
          status: 'paused',
          elapsedBeforePauseMs:
            Math.max(0, params.currentTrack.elapsedBeforePauseMs) +
            Math.max(0, now - params.currentTrack.startedAtMs),
          startedAtMs: now,
        }
      : {
          ...params.currentTrack,
          status: 'playing',
          startedAtMs: now,
        }
  );

  try {
    await updateDoc(barRef, {
      currentTrack: nextTrack,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bars/${params.barId}`);
  }
}

export async function extendCurrentTrackDuration(params: {
  barId: string;
  currentTrack: CurrentTrackState;
  extraSec?: number;
}): Promise<void> {
  const barRef = doc(db, 'bars', params.barId);
  const delta = Math.max(15, Math.min(300, Math.round(params.extraSec ?? 60)));
  const baseMax = Math.max(10, Math.round(Number(params.currentTrack.maxDurationSec) || 180));
  const nextMaxDurationSec = Math.min(7200, baseMax + delta);
  const nextTrack = sanitizeCurrentTrackPatch({
    ...params.currentTrack,
    maxDurationSec: nextMaxDurationSec,
  });
  try {
    await updateDoc(barRef, {
      currentTrack: nextTrack,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bars/${params.barId}`);
  }
}

export function sanitizeBarConfiguration(config: BarConfiguration): BarConfiguration {
  const clampInt = (val: number, min: number, max: number, fallback: number): number => {
    if (!Number.isFinite(val)) return fallback;
    return Math.min(max, Math.max(min, Math.round(val)));
  };

  return {
    maxTrackDurationSec: clampInt(
      config.maxTrackDurationSec,
      30,
      600,
      DEFAULT_BAR_CONFIG.maxTrackDurationSec
    ),
    cooldownSec: clampInt(config.cooldownSec, 0, 3600, DEFAULT_BAR_CONFIG.cooldownSec),
    maxQueueLength: clampInt(config.maxQueueLength, 1, 50, DEFAULT_BAR_CONFIG.maxQueueLength),
    youtubeEnabled: Boolean(config.youtubeEnabled),
    queueOpen: Boolean(config.queueOpen),
    globalPaused: Boolean(config.globalPaused),
    ambientEnabled: Boolean(config.ambientEnabled),
    volume: clampInt(config.volume, 0, 100, DEFAULT_BAR_CONFIG.volume),
    autoAcceptRequests: Boolean(config.autoAcceptRequests),
    crossfadeEnabled: config.crossfadeEnabled !== false,
    blockedKeywordsText: (config.blockedKeywordsText || '').trim().slice(0, 500),
    tvAnnouncement: (config.tvAnnouncement || '').trim().slice(0, 140),
    tvShowDedications: config.tvShowDedications !== false,
    whatsappOrderPhone: (config.whatsappOrderPhone || '')
      .replace(/[^0-9+\s()-]/g, '')
      .trim()
      .slice(0, 24),
    loyaltyVipEnabled: config.loyaltyVipEnabled !== false,
    loyaltyVipThreshold: clampInt(config.loyaltyVipThreshold ?? 5, 2, 30, 5),
  };
}

export async function updateBarConfiguration(params: {
  barId: string;
  config: BarConfiguration;
  name?: string;
}): Promise<void> {
  const barRef = doc(db, 'bars', params.barId);
  try {
    const payload: Record<string, unknown> = {
      configuration: sanitizeBarConfiguration(params.config),
      updatedAt: serverTimestamp(),
    };
    if (params.name && params.name.trim().length >= 2) {
      payload.name = params.name.trim().slice(0, 80);
    }
    await updateDoc(barRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bars/${params.barId}`);
  }
}

export async function syncLocalTrackMeta(params: {
  barId: string;
  ownerUid: string;
  track: Omit<LocalTrackMetaDocument, 'barId' | 'ownerUid' | 'createdAt' | 'updatedAt'>;
  ambientOrder: number;
  isNew?: boolean;
}): Promise<void> {
  const trackRef = doc(db, 'bars', params.barId, 'localLibrary', params.track.id);
  const ambientRef = doc(db, 'bars', params.barId, 'ambientPlaylist', params.track.id);
  try {
    const batch = writeBatch(db);
    if (params.isNew) {
      batch.set(trackRef, {
        barId: params.barId,
        ownerUid: params.ownerUid,
        title: params.track.title.slice(0, 160),
        artist: params.track.artist.slice(0, 120),
        genre: params.track.genre.slice(0, 50),
        durationSec: Math.max(1, Math.min(7200, Math.round(params.track.durationSec))),
        available: params.track.available,
        inAmbient: params.track.inAmbient,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(trackRef, {
        title: params.track.title.slice(0, 160),
        artist: params.track.artist.slice(0, 120),
        genre: params.track.genre.slice(0, 50),
        durationSec: Math.max(1, Math.min(7200, Math.round(params.track.durationSec))),
        available: params.track.available,
        inAmbient: params.track.inAmbient,
        updatedAt: serverTimestamp(),
      });
    }

    if (params.track.inAmbient) {
      batch.set(ambientRef, {
        barId: params.barId,
        ownerUid: params.ownerUid,
        localTrackId: params.track.id,
        title: params.track.title.slice(0, 160),
        artist: params.track.artist.slice(0, 120),
        durationSec: Math.max(1, Math.min(7200, Math.round(params.track.durationSec))),
        order: params.ambientOrder,
      });
    } else {
      batch.delete(ambientRef);
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `bars/${params.barId}/localLibrary/${params.track.id}`);
  }
}

export async function removeLocalTrackMeta(params: {barId: string; trackId: string}): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'bars', params.barId, 'localLibrary', params.trackId));
    batch.delete(doc(db, 'bars', params.barId, 'ambientPlaylist', params.trackId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `bars/${params.barId}/localLibrary/${params.trackId}`);
  }
}


export async function updateConnectedClientsCount(params: {
  barId: string;
  count: number;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'bars', params.barId), {
      'publicState.connectedClientsCount': Math.max(0, Math.min(10000, params.count)),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal counter update
  }
}

export async function clearSingleHistory(params: {barId: string; historyId: string}): Promise<void> {
  try {
    await deleteDoc(doc(db, 'bars', params.barId, 'history', params.historyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `bars/${params.barId}/history/${params.historyId}`);
  }
}

export async function closeEveningSession(params: {
  barId: string;
  ownerUid: string;
  pendingRequests: TrackRequestDocument[];
  queueItems: QueueItemDocument[];
}): Promise<void> {
  const barRef = doc(db, 'bars', params.barId);
  try {
    const batch = writeBatch(db);
    const affectedUserUids = new Set<string>();
    const updatedReqIds = new Set<string>();

    for (const item of params.queueItems) {
      batch.delete(doc(db, 'bars', params.barId, 'queue', item.id));
      if (item.clientUid) {
        affectedUserUids.add(item.clientUid);
      }
      if (!isTrackRequestDocId(item.requestId) || updatedReqIds.has(item.requestId)) continue;
      try {
        const reqRef = doc(db, 'bars', params.barId, 'requests', item.requestId);
        const reqSnap = await getDoc(reqRef);
        const reqStatus = reqSnap.exists() ? reqSnap.data()?.status : null;
        if (reqStatus === 'pending' || reqStatus === 'queued') {
          updatedReqIds.add(item.requestId);
          batch.update(reqRef, {status: 'rejected', updatedAt: serverTimestamp()});
        } else if (reqStatus === 'playing') {
          updatedReqIds.add(item.requestId);
          batch.update(reqRef, {status: 'completed', updatedAt: serverTimestamp()});
        }
      } catch {
        // Non-blocking if request doc no longer exists
      }
    }

    for (const req of params.pendingRequests) {
      affectedUserUids.add(req.uid);
      if (!isTrackRequestDocId(req.id) || updatedReqIds.has(req.id)) continue;
      try {
        const reqRef = doc(db, 'bars', params.barId, 'requests', req.id);
        const reqSnap = await getDoc(reqRef);
        const reqStatus = reqSnap.exists() ? reqSnap.data()?.status : null;
        if (reqStatus === 'pending' || reqStatus === 'queued') {
          updatedReqIds.add(req.id);
          batch.update(reqRef, {status: 'rejected', updatedAt: serverTimestamp()});
        }
      } catch {
        // Non-blocking if request doc no longer exists
      }
    }

    const barSnap = await getDoc(barRef);
    const barData = barSnap.exists() ? (barSnap.data() as BarDocument) : null;
    if (barData?.currentTrack && barData.currentTrack.source !== 'ambient') {
      if (barData.currentTrack.clientUid) {
        affectedUserUids.add(barData.currentTrack.clientUid);
      }
      if (
        isTrackRequestDocId(barData.currentTrack.id) &&
        !updatedReqIds.has(barData.currentTrack.id)
      ) {
        try {
          const playingReqRef = doc(db, 'bars', params.barId, 'requests', barData.currentTrack.id);
          const playingReqSnap = await getDoc(playingReqRef);
          if (playingReqSnap.exists() && playingReqSnap.data()?.status === 'playing') {
            updatedReqIds.add(barData.currentTrack.id);
            batch.update(playingReqRef, {status: 'completed', updatedAt: serverTimestamp()});
          }
        } catch {
          // Non-blocking if request doc no longer exists
        }
      }
    }

    for (const clientUid of affectedUserUids) {
      try {
        const userRef = doc(db, 'bars', params.barId, 'barUsers', clientUid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          batch.update(userRef, {activeRequestId: null, updatedAt: serverTimestamp()});
        }
      } catch {
        // Non-blocking if guest barUser doc was absent
      }
    }

    const presenceSnap = await getDocs(
      query(
        collection(db, 'bars', params.barId, 'presence'),
        where('barId', '==', params.barId),
        where('ownerUid', '==', params.ownerUid)
      )
    );

    const reactionsSnap = await getDocs(
      query(collection(db, 'bars', params.barId, 'reactions'), where('barId', '==', params.barId))
    );

    batch.update(barRef, {
      currentTrack: null,
      'publicState.queueCount': 0,
      'publicState.connectedClientsCount': 0,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();

    // Clean up presence and ephemeral reactions in safe batches to avoid 500-op Firestore batch limit
    const cleanupRefs = [
      ...presenceSnap.docs.map((d) => d.ref),
      ...reactionsSnap.docs.map((d) => d.ref),
    ];
    for (let i = 0; i < cleanupRefs.length; i += 200) {
      const cleanupBatch = writeBatch(db);
      cleanupRefs.slice(i, i + 200).forEach((ref) => cleanupBatch.delete(ref));
      await cleanupBatch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `bars/${params.barId}`);
  }
}
export async function batchUpdateLocalTracks(params: {
  barId: string;
  ownerUid: string;
  tracks: LocalTrackMetaDocument[];
  existingAmbient: AmbientTrackDocument[];
  patch: {inAmbient?: boolean; available?: boolean};
}): Promise<void> {
  if (params.tracks.length === 0) return;
  let nextAmbientOrder =
    params.existingAmbient.reduce((max, item) => Math.max(max, item.order), -1) + 1;

  const ambientByTrackId = new Map(
    params.existingAmbient.map((item) => [item.localTrackId, item])
  );

  const toUpdate = params.tracks.filter((track) => {
    const nextAvailable =
      params.patch.available !== undefined ? params.patch.available : track.available;
    const nextInAmbient =
      params.patch.inAmbient !== undefined ? params.patch.inAmbient : track.inAmbient;
    const hasAmbientDoc = ambientByTrackId.has(track.id);
    const libraryChanged = nextAvailable !== track.available || nextInAmbient !== track.inAmbient;
    const ambientChanged =
      params.patch.inAmbient !== undefined && params.patch.inAmbient !== hasAmbientDoc;
    return libraryChanged || ambientChanged;
  });

  if (toUpdate.length === 0) return;

  try {
    const chunkSize = 180;
    for (let i = 0; i < toUpdate.length; i += chunkSize) {
      const slice = toUpdate.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      for (const track of slice) {
        const trackRef = doc(db, 'bars', params.barId, 'localLibrary', track.id);
        const nextAvailable =
          params.patch.available !== undefined ? params.patch.available : track.available;
        const nextInAmbient =
          params.patch.inAmbient !== undefined ? params.patch.inAmbient : track.inAmbient;

        batch.update(trackRef, {
          title: track.title.slice(0, 160),
          artist: track.artist.slice(0, 120),
          genre: track.genre.slice(0, 50),
          durationSec: Math.max(1, Math.min(7200, Math.round(track.durationSec))),
          available: nextAvailable,
          inAmbient: nextInAmbient,
          updatedAt: serverTimestamp(),
        });

        if (params.patch.inAmbient !== undefined) {
          const ambientRef = doc(db, 'bars', params.barId, 'ambientPlaylist', track.id);
          const existingEntry = ambientByTrackId.get(track.id);
          if (params.patch.inAmbient && !existingEntry) {
            batch.set(ambientRef, {
              barId: params.barId,
              ownerUid: params.ownerUid,
              localTrackId: track.id,
              title: track.title.slice(0, 160),
              artist: track.artist.slice(0, 120),
              durationSec: Math.max(1, Math.min(7200, Math.round(track.durationSec))),
              order: nextAmbientOrder++,
            });
          } else if (!params.patch.inAmbient && existingEntry) {
            batch.delete(ambientRef);
          }
        }
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `bars/${params.barId}/localLibrary`);
  }
}

const TV_PAIRED_BAR_STORAGE_KEY = 'rl_miziki_tv_paired_bar';

export function getPairedTvBarSlug(): string {
  if (typeof window === 'undefined') return '';
  try {
    const raw = window.localStorage.getItem(TV_PAIRED_BAR_STORAGE_KEY) || '';
    return sanitizeBarSlug(raw);
  } catch {
    return '';
  }
}

export function setPairedTvBarSlug(barId: string): void {
  if (typeof window === 'undefined') return;
  const clean = sanitizeBarSlug(barId);
  if (!clean) return;
  try {
    window.localStorage.setItem(TV_PAIRED_BAR_STORAGE_KEY, clean);
  } catch {
    // Ignore storage quota errors
  }
}

export function clearPairedTvBarSlug(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(TV_PAIRED_BAR_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function generateSixDigitTvCode(): string {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const buf = new Uint32Array(1);
    window.crypto.getRandomValues(buf);
    return String(100000 + (buf[0] % 900000));
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

const tvPairingTransportByCode = new Map<string, 'firestore' | 'server'>();
const tvPairingServerSecrets = new Map<string, string>();

async function createServerTvPairingSession(): Promise<TvPairingDocument> {
  const resp = await fetch('/api/tv-pairing/create', {method: 'POST'});
  if (!resp.ok) {
    throw new Error('Impossible de générer un code TV pour le moment.');
  }
  const data = (await resp.json()) as {
    code: string;
    tvSecret?: string;
    status: 'waiting' | 'paired';
    expiresAtMs: number;
  };
  tvPairingTransportByCode.set(data.code, 'server');
  if (data.tvSecret) {
    tvPairingServerSecrets.set(data.code, data.tvSecret);
  }
  return {
    code: data.code,
    tvUid: 'tv-browser',
    status: data.status,
    expiresAtMs: data.expiresAtMs,
  };
}

export async function createTvPairingSession(tvUid: string | null): Promise<TvPairingDocument> {
  if (!tvUid) {
    return createServerTvPairingSession();
  }

  const expiresAtMs = Date.now() + 15 * 60_000;
  for (let attempt = 0; attempt < 6; attempt++) {
    const code = generateSixDigitTvCode();
    const ref = doc(db, 'tvPairings', code);
    try {
      const existing = await getDoc(ref);
      if (existing.exists()) {
        continue;
      }
      await setDoc(ref, {
        code,
        tvUid,
        status: 'waiting',
        expiresAtMs,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      tvPairingTransportByCode.set(code, 'firestore');
      return {
        code,
        tvUid,
        status: 'waiting',
        expiresAtMs,
      };
    } catch (error) {
      if (attempt === 5) {
        console.warn('Firestore createTvPairingSession failed, trying server fallback:', error);
        try {
          return await createServerTvPairingSession();
        } catch {
          const msg = error instanceof Error ? error.message.toLowerCase() : '';
          if (msg.includes('permission') || msg.includes('insufficient')) {
            throw new Error(
              'Accès refusé pour créer un code TV temporaire. Vérifiez que l’authentification anonyme est activée et que les règles Firestore sont déployées.'
            );
          }
          throw new Error(
            'Impossible de générer un code TV pour le moment. Vérifiez la connexion internet puis cliquez sur « Nouveau code ».'
          );
        }
      }
    }
  }
  return createServerTvPairingSession();
}

export function subscribeTvPairing(
  code: string,
  onPaired: (pairing: TvPairingDocument) => void,
  onError?: (err: unknown) => void
): () => void {
  const cleanCode = code.replace(/\D/g, '').slice(0, 6);
  if (cleanCode.length !== 6) return () => {};

  if (tvPairingTransportByCode.get(cleanCode) === 'server') {
    let stopped = false;
    let consecutiveFailures = 0;
    const poll = async () => {
      if (stopped) return;
      try {
        const resp = await fetch(`/api/tv-pairing/status?code=${encodeURIComponent(cleanCode)}`);
        if (!resp.ok) {
          if (resp.status === 404 && !stopped) {
            onError?.(new Error('Code expiré'));
          }
          return;
        }
        consecutiveFailures = 0;
        const data = (await resp.json()) as TvPairingDocument;
        if (!stopped && data.status === 'paired' && data.barId) {
          onPaired(data);
        }
      } catch (err) {
        consecutiveFailures += 1;
        if (consecutiveFailures >= 4 && !stopped) {
          onError?.(err);
        }
      }
    };
    const timer = window.setInterval(() => void poll(), 1500);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }

  const ref = doc(db, 'tvPairings', cleanCode);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as TvPairingDocument;
      if (data.status === 'paired' && data.barId) {
        onPaired(data);
      }
    },
    (err) => {
      onError?.(err);
    }
  );
}

export async function deleteTvPairingSession(code: string): Promise<void> {
  const cleanCode = code.replace(/\D/g, '').slice(0, 6);
  if (cleanCode.length !== 6) return;
  const transport = tvPairingTransportByCode.get(cleanCode);
  const tvSecret = tvPairingServerSecrets.get(cleanCode);
  tvPairingTransportByCode.delete(cleanCode);
  tvPairingServerSecrets.delete(cleanCode);

  if (transport === 'server') {
    try {
      const headers = await getFirebaseAuthHeaders(tvSecret ? {'X-Tv-Secret': tvSecret} : {});
      await fetch(`/api/tv-pairing/${encodeURIComponent(cleanCode)}`, {
        method: 'DELETE',
        headers,
      });
    } catch {
      // Best-effort cleanup
    }
    return;
  }

  try {
    await deleteDoc(doc(db, 'tvPairings', cleanCode));
  } catch {
    // Best-effort cleanup
  }
}

function formatPairingErrorMessage(error: unknown, fallback: string): string {
  const code = (error as {code?: string})?.code || '';
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
  if (code === 'permission-denied' || msg.includes('permission') || msg.includes('insufficient')) {
    return 'Autorisation refusée pour associer cette télé. Vérifiez que votre compte Gérant/DJ possède bien cette salle (et que votre e-mail ou compte staff est actif).';
  }
  if (code === 'unavailable' || msg.includes('offline')) {
    return 'Connexion internet interrompue. Vérifiez le réseau et réessayez.';
  }
  return fallback;
}

async function pairTvViaServerFallback(params: {
  code: string;
  barId: string;
  barName: string;
}): Promise<{barId: string; barName: string} | null> {
  try {
    const resp = await fetch('/api/tv-pairing/pair', {
      method: 'POST',
      headers: await getFirebaseAuthHeaders({'Content-Type': 'application/json'}),
      body: JSON.stringify(params),
    });
    const payload = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      barId?: string;
      barName?: string;
      message?: string;
      error?: string;
    };
    if (resp.ok && payload.ok) {
      return {
        barId: payload.barId || params.barId,
        barName: payload.barName || params.barName,
      };
    }
    if (resp.status === 401 || resp.status === 403 || resp.status === 409 || resp.status === 410) {
      throw new Error(payload.message || 'Code TV invalide ou expiré.');
    }
    return null;
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('expiré') ||
        err.message.includes('utilisé') ||
        err.message.includes('Session') ||
        err.message.includes('Autorisation'))
    ) {
      throw err;
    }
    return null;
  }
}

export async function pairTvWithCode(params: {
  code: string;
  barId: string;
  barName: string;
  operatorUid: string;
}): Promise<{barId: string; barName: string}> {
  const cleanCode = params.code.replace(/\D/g, '');
  if (cleanCode.length !== 6) {
    throw new Error('Entrez les 6 chiffres affichés sur l’écran TV.');
  }
  const trimmedName = (params.barName || '').trim().slice(0, 80);
  const cleanBarName = trimmedName.length >= 2 ? trimmedName : params.barId;

  const ref = doc(db, 'tvPairings', cleanCode);
  let snap = null;
  let firestoreReadError: unknown = null;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    firestoreReadError = error;
  }

  if (!snap || !snap.exists()) {
    const serverPaired = await pairTvViaServerFallback({
      code: cleanCode,
      barId: params.barId,
      barName: cleanBarName,
    });
    if (serverPaired) {
      return serverPaired;
    }
    if (firestoreReadError) {
      console.error('pairTvWithCode getDoc failed:', firestoreReadError);
      throw new Error(
        formatPairingErrorMessage(
          firestoreReadError,
          'Impossible de vérifier le code TV. Réessayez dans un instant.'
        )
      );
    }
    throw new Error(
      'Code TV introuvable. Vérifiez les 6 chiffres affichés sur la télé (ou cliquez sur « Nouveau code » sur la TV).'
    );
  }

  const data = snap.data() as TvPairingDocument;
  if (data.status === 'paired') {
    throw new Error('Ce code a déjà été utilisé. Demandez un nouveau code sur la TV.');
  }
  if (typeof data.expiresAtMs === 'number' && data.expiresAtMs < Date.now()) {
    throw new Error('Ce code a expiré. Cliquez sur « Nouveau code » sur la TV.');
  }
  try {
    await updateDoc(ref, {
      status: 'paired',
      barId: params.barId,
      barName: cleanBarName,
      pairedByUid: params.operatorUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.error('pairTvWithCode updateDoc failed:', error);
    throw new Error(
      formatPairingErrorMessage(
        error,
        'Impossible de relier cet écran TV pour le moment.'
      )
    );
  }
  return {barId: params.barId, barName: cleanBarName};
}

