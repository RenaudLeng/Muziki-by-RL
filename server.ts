import 'dotenv/config';
import crypto from 'crypto';
import express, {Request} from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import {fileURLToPath} from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3000;

let firebaseProjectId = (process.env.FIREBASE_PROJECT_ID || '').trim();
let firestoreDatabaseId = (process.env.FIRESTORE_DATABASE_ID || '').trim() || '(default)';
try {
  const appletConfigPath = path.join(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(appletConfigPath)) {
    const rawCfg = JSON.parse(fs.readFileSync(appletConfigPath, 'utf-8')) as {
      projectId?: string;
      firestoreDatabaseId?: string;
    };
    if (!firebaseProjectId && rawCfg.projectId && !rawCfg.projectId.includes('PLACEHOLDER')) {
      firebaseProjectId = rawCfg.projectId.trim();
    }
    if (rawCfg.firestoreDatabaseId && !rawCfg.firestoreDatabaseId.includes('PLACEHOLDER')) {
      firestoreDatabaseId = rawCfg.firestoreDatabaseId.trim();
    }
  }
} catch {
  // Ignore missing or unreadable firebase-applet-config.json
}

const PRIMARY_SUPERADMIN_EMAILS = new Set([
  'renaudngoyi@gmail.com',
  'devehnissy2024@gmail.com',
  'ecolesure3@gmail.com',
]);

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  signInProvider: string;
  idToken: string;
}

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
let googleCertsCache: {certs: Record<string, string>; expiresAtMs: number} | null = null;
const barOperatorAuthCache = new Map<string, {allowed: boolean; expiresAtMs: number}>();

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (googleCertsCache && googleCertsCache.expiresAtMs > now) {
    return googleCertsCache.certs;
  }
  const resp = await fetch(GOOGLE_CERTS_URL);
  if (!resp.ok) {
    throw new Error('FAILED_TO_FETCH_FIREBASE_CERTS');
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
  const maxAgeSec = maxAgeMatch ? Math.max(60, Math.min(86400, Number(maxAgeMatch[1]))) : 3600;
  googleCertsCache = {
    certs,
    expiresAtMs: now + maxAgeSec * 1000,
  };
  return certs;
}

function decodeJwtSegment<T>(segment: string): T | null {
  try {
    const json = Buffer.from(segment, 'base64url').toString('utf-8');
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

async function verifyFirebaseIdToken(req: Request): Promise<VerifiedFirebaseUser | null> {
  if (!firebaseProjectId) return null;
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 8192) return null;

  const parts = idToken.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;

  const header = decodeJwtSegment<{alg?: string; kid?: string}>(headerB64);
  const payload = decodeJwtSegment<{
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
    email?: string;
    email_verified?: boolean;
    firebase?: {sign_in_provider?: string};
  }>(payloadB64);

  if (!header || !payload) return null;
  if (header.alg !== 'RS256' || !header.kid) return null;

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${firebaseProjectId}`;
  if (payload.aud !== firebaseProjectId || payload.iss !== expectedIssuer) return null;
  if (typeof payload.sub !== 'string' || !isSafeRelayId(payload.sub)) return null;
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) return null;

  try {
    const certs = await getGooglePublicCerts();
    const cert = certs[header.kid];
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const signatureValid = verifier.verify(cert, Buffer.from(sigB64, 'base64url'));
    if (!signatureValid) return null;

    return {
      uid: payload.sub,
      email: typeof payload.email === 'string' ? payload.email.toLowerCase() : '',
      emailVerified: payload.email_verified === true,
      signInProvider: payload.firebase?.sign_in_provider || '',
      idToken,
    };
  } catch {
    return null;
  }
}

interface FirestoreRestDoc {
  fields?: Record<
    string,
    {
      stringValue?: string;
      booleanValue?: boolean;
    }
  >;
}

async function fetchFirestoreDocWithUserToken(
  docPath: string,
  idToken: string
): Promise<FirestoreRestDoc | null> {
  if (!firebaseProjectId) return null;
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseProjectId
  )}/databases/${encodeURIComponent(firestoreDatabaseId)}/documents/${docPath}`;
  try {
    const resp = await fetch(url, {
      headers: {Authorization: `Bearer ${idToken}`},
    });
    if (!resp.ok) return null;
    return (await resp.json()) as FirestoreRestDoc;
  } catch {
    return null;
  }
}

async function verifyBarOperatorAccess(
  user: VerifiedFirebaseUser,
  barId: string
): Promise<boolean> {
  if (!user.uid || user.signInProvider === 'anonymous') return false;
  if (user.emailVerified && user.email && PRIMARY_SUPERADMIN_EMAILS.has(user.email)) {
    return true;
  }

  const cacheKey = `${user.uid}:${barId}`;
  const cached = barOperatorAuthCache.get(cacheKey);
  const now = Date.now();
  if (cached && cached.expiresAtMs > now) {
    return cached.allowed;
  }

  const cacheResult = (allowed: boolean) => {
    if (barOperatorAuthCache.size >= 4000) {
      const oldest = barOperatorAuthCache.keys().next().value;
      if (oldest) barOperatorAuthCache.delete(oldest);
    }
    barOperatorAuthCache.set(cacheKey, {
      allowed,
      expiresAtMs: now + (allowed ? 60_000 : 10_000),
    });
    return allowed;
  };

  const superAdminDoc = await fetchFirestoreDocWithUserToken(
    `superadmins/${encodeURIComponent(user.uid)}`,
    user.idToken
  );
  if (superAdminDoc) {
    return cacheResult(true);
  }

  const staffDoc = await fetchFirestoreDocWithUserToken(
    `staffAccounts/${encodeURIComponent(user.uid)}`,
    user.idToken
  );
  const isStaffActive = staffDoc?.fields?.active?.booleanValue === true;
  const assignedBarSlug = staffDoc?.fields?.assignedBarSlug?.stringValue || '';
  if (isStaffActive && assignedBarSlug === barId) {
    return cacheResult(true);
  }

  if (user.emailVerified || isStaffActive) {
    const barDoc = await fetchFirestoreDocWithUserToken(
      `bars/${encodeURIComponent(barId)}`,
      user.idToken
    );
    if (barDoc?.fields?.ownerUid?.stringValue === user.uid) {
      return cacheResult(true);
    }
  }

  return cacheResult(false);
}

async function verifyAnyOperatorUser(user: VerifiedFirebaseUser): Promise<boolean> {
  if (!user.uid || user.signInProvider === 'anonymous') return false;
  if (user.emailVerified) return true;
  const [superAdminDoc, staffDoc] = await Promise.all([
    fetchFirestoreDocWithUserToken(`superadmins/${encodeURIComponent(user.uid)}`, user.idToken),
    fetchFirestoreDocWithUserToken(`staffAccounts/${encodeURIComponent(user.uid)}`, user.idToken),
  ]);
  return Boolean(superAdminDoc || staffDoc?.fields?.active?.booleanValue === true);
}

interface YouTubeSearchItem {
  videoId: string;
  title: string;
  channelTitle: string;
  thumbnailUrl: string;
  durationSec: number;
  embeddable: boolean;
}

interface CacheEntry {
  items: YouTubeSearchItem[];
  expiresAt: number;
}

const searchCache = new Map<string, CacheEntry>();
const ipRateWindows = new Map<string, {count: number; resetAt: number}>();
let quotaDateKey = new Date().toISOString().slice(0, 10);
let quotaUsedToday = 0;
const DAILY_QUOTA_LIMIT = 10000;
const CACHE_TTL_MS = 15 * 60 * 1000;

function refreshQuotaDay() {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== quotaDateKey) {
    quotaDateKey = today;
    quotaUsedToday = 0;
  }
}

function parseIsoDuration(iso: string | undefined): number {
  if (!iso) return 0;
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  const hours = Number(match[1] || 0);
  const mins = Number(match[2] || 0);
  const secs = Number(match[3] || 0);
  return hours * 3600 + mins * 60 + secs;
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;|&#x27;/gi, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isInteger(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isInteger(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    });
}

interface TvPairingServerEntry {
  code: string;
  tvSecret: string;
  status: 'waiting' | 'paired';
  barId?: string;
  barName?: string;
  pairedByUid?: string;
  expiresAtMs: number;
}

const tvPairingStore = new Map<string, TvPairingServerEntry>();

function pruneExpiredTvPairings() {
  const now = Date.now();
  for (const [code, entry] of tvPairingStore.entries()) {
    if (entry.expiresAtMs <= now) {
      tvPairingStore.delete(code);
    }
  }
}

function generateServerTvCode(): string {
  for (let i = 0; i < 20; i++) {
    const code = String(crypto.randomInt(100000, 1000000));
    if (!tvPairingStore.has(code)) return code;
  }
  return String(crypto.randomInt(100000, 1000000));
}

interface LocalAudioRelayEntry {
  buffer: Buffer;
  mimeType: string;
  expiresAtMs: number;
}

const localAudioRelayStore = new Map<string, LocalAudioRelayEntry>();
let localAudioRelayBytes = 0;
const MAX_LOCAL_AUDIO_RELAY_BYTES = 120 * 1024 * 1024;
const LOCAL_AUDIO_TTL_MS = 2 * 60 * 60 * 1000;
const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/aac',
  'audio/ogg',
  'audio/wav',
  'audio/x-wav',
  'audio/webm',
  'audio/flac',
  'video/mp4',
]);

function pruneLocalAudioRelay() {
  const now = Date.now();
  for (const [key, entry] of localAudioRelayStore.entries()) {
    if (entry.expiresAtMs <= now) {
      localAudioRelayBytes = Math.max(0, localAudioRelayBytes - entry.buffer.length);
      localAudioRelayStore.delete(key);
    }
  }
}

function evictOldestLocalAudioIfNeeded(incomingBytes: number) {
  while (localAudioRelayBytes + incomingBytes > MAX_LOCAL_AUDIO_RELAY_BYTES && localAudioRelayStore.size > 0) {
    const oldestKey = localAudioRelayStore.keys().next().value;
    if (!oldestKey) break;
    const oldEntry = localAudioRelayStore.get(oldestKey);
    if (oldEntry) {
      localAudioRelayBytes = Math.max(0, localAudioRelayBytes - oldEntry.buffer.length);
    }
    localAudioRelayStore.delete(oldestKey);
  }
}

function isSafeRelayId(value: string): boolean {
  return /^[a-zA-Z0-9_-]{2,128}$/.test(value);
}

type ServerTvThemeId = 'crimson' | 'gold' | 'afro' | 'emerald';
type ServerSpotlightKind = 'birthday' | 'vip' | 'happy_hour' | 'shoutout';

interface VenueSpotlightPayload {
  spotlightId: string;
  active: boolean;
  kind: ServerSpotlightKind;
  headline: string;
  message: string;
  tableLabel?: string;
  endsAtMs: number;
}

interface VenueLiveStateEntry {
  tvTheme?: ServerTvThemeId;
  barLogoUrl?: string;
  spotlight?: VenueSpotlightPayload | null;
  menu?: Record<string, unknown> | null;
  quiz?: Record<string, unknown> | null;
  social?: Record<string, unknown> | null;
  tvBackup?: Record<string, unknown> | null;
  djHeartbeatMs?: number;
  quizVoters?: Map<string, {optionIndex: number; tableLabel?: string; clientName?: string}>;
  updatedAtMs: number;
}

function sanitizeServerHttpUrl(raw: unknown, maxLen = 320): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || /^(javascript|data|vbscript|file):/i.test(trimmed)) return '';
  try {
    const parsed = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.toString().slice(0, maxLen);
  } catch {
    return '';
  }
}

function sanitizeServerBarLogoUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.length > 65536) return null;
  if (/^https?:\/\//i.test(trimmed)) {
    const clean = sanitizeServerHttpUrl(trimmed, 512);
    return clean || null;
  }
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  return null;
}

const VALID_MENU_CATEGORIES = new Set([
  'Boissons',
  'Cocktails',
  'Chichas',
  'Tapas & Grill',
  'Happy Hour',
]);

function sanitizeServerMenuPayload(
  raw: unknown,
  barId: string,
  ownerUid: string
): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object') return null;
  const src = raw as Record<string, unknown>;
  const headline = typeof src.headline === 'string' ? src.headline.trim().slice(0, 80) : '';
  const currency = typeof src.currency === 'string' ? src.currency.trim().slice(0, 12) : '';
  const happyHourLabel =
    typeof src.happyHourLabel === 'string' ? src.happyHourLabel.trim().slice(0, 64) : '';
  const rawItems = Array.isArray(src.items) ? src.items : [];
  const items = rawItems
    .slice(0, 30)
    .map((entry, idx) => {
      if (!entry || typeof entry !== 'object') return null;
      const item = entry as Record<string, unknown>;
      const title = typeof item.title === 'string' ? item.title.trim().slice(0, 56) : '';
      if (!title) return null;
      const category =
        typeof item.category === 'string' && VALID_MENU_CATEGORIES.has(item.category)
          ? item.category
          : 'Boissons';
      const priceNum =
        typeof item.priceNum === 'number' && Number.isFinite(item.priceNum)
          ? Math.max(0, Math.min(100_000_000, Math.round(item.priceNum)))
          : 0;
      const priceLabel =
        typeof item.priceLabel === 'string' ? item.priceLabel.trim().slice(0, 32) : 'Offert';
      const note = typeof item.note === 'string' ? item.note.trim().slice(0, 80) : '';
      const id =
        typeof item.id === 'string' && isSafeRelayId(item.id)
          ? item.id.slice(0, 32)
          : `item_${idx + 1}`;
      return {
        id,
        category,
        title,
        priceNum,
        priceLabel: priceLabel || 'Offert',
        ...(note ? {note} : {}),
        available: item.available !== false,
      };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  return {
    barId,
    ownerUid,
    extType: 'menu',
    enabled: src.enabled !== false,
    headline: headline || 'Mini-carte du bar',
    currency: currency || 'FCFA',
    ...(happyHourLabel ? {happyHourLabel} : {}),
    items,
  };
}

function sanitizeServerQuizPayload(
  raw: unknown,
  barId: string,
  ownerUid: string
): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object') return null;
  const src = raw as Record<string, unknown>;
  const roundId =
    typeof src.roundId === 'string' && isSafeRelayId(src.roundId) ? src.roundId : '';
  const question = typeof src.question === 'string' ? src.question.trim().slice(0, 120) : '';
  const rawOptions = Array.isArray(src.options) ? src.options : [];
  const options = rawOptions
    .slice(0, 4)
    .map((entry, idx) => {
      if (!entry || typeof entry !== 'object') return null;
      const opt = entry as Record<string, unknown>;
      const label = typeof opt.label === 'string' ? opt.label.trim().slice(0, 48) : '';
      if (!label) return null;
      const id =
        typeof opt.id === 'string' && isSafeRelayId(opt.id) ? opt.id.slice(0, 32) : `opt_${idx}`;
      const votes =
        typeof opt.votes === 'number' && Number.isFinite(opt.votes)
          ? Math.max(0, Math.min(10_000, Math.round(opt.votes)))
          : 0;
      return {id, label, votes};
    })
    .filter((opt): opt is NonNullable<typeof opt> => Boolean(opt));

  if (!roundId || !question || options.length < 2) return null;
  const mode = src.mode === 'poll' ? 'poll' : 'quiz';
  const correctIndex =
    mode === 'quiz' &&
    typeof src.correctIndex === 'number' &&
    Number.isInteger(src.correctIndex) &&
    src.correctIndex >= 0 &&
    src.correctIndex < options.length
      ? src.correctIndex
      : null;
  const rewardLabel =
    typeof src.rewardLabel === 'string' ? src.rewardLabel.trim().slice(0, 64) : '';
  const winnerTable =
    typeof src.winnerTable === 'string' ? src.winnerTable.trim().slice(0, 40) : '';
  const endsAtMs =
    typeof src.endsAtMs === 'number' && Number.isFinite(src.endsAtMs) && src.endsAtMs >= 0
      ? src.endsAtMs
      : Date.now() + 75_000;

  return {
    barId,
    ownerUid,
    extType: 'quiz',
    roundId,
    active: src.active === true,
    mode,
    question,
    options,
    correctIndex,
    revealed: src.revealed === true,
    ...(rewardLabel ? {rewardLabel} : {}),
    ...(winnerTable ? {winnerTable} : {}),
    endsAtMs,
  };
}

function sanitizeServerSocialPayload(
  raw: unknown,
  barId: string,
  ownerUid: string
): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object') return null;
  const src = raw as Record<string, unknown>;
  const headline = typeof src.headline === 'string' ? src.headline.trim().slice(0, 80) : '';
  const googleReviewUrl = sanitizeServerHttpUrl(src.googleReviewUrl, 320);
  const instagramUrl = sanitizeServerHttpUrl(src.instagramUrl, 320);
  const tiktokUrl = sanitizeServerHttpUrl(src.tiktokUrl, 320);
  const facebookUrl = sanitizeServerHttpUrl(src.facebookUrl, 320);

  return {
    barId,
    ownerUid,
    extType: 'social',
    enabled: src.enabled !== false,
    headline: headline || 'Vous passez une bonne soirée ?',
    ...(googleReviewUrl ? {googleReviewUrl} : {}),
    ...(instagramUrl ? {instagramUrl} : {}),
    ...(tiktokUrl ? {tiktokUrl} : {}),
    ...(facebookUrl ? {facebookUrl} : {}),
  };
}

function sanitizeServerTvBackupPayload(
  raw: unknown,
  barId: string,
  ownerUid: string
): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object') return null;
  const src = raw as Record<string, unknown>;
  const inactivitySec =
    typeof src.inactivitySec === 'number' && Number.isFinite(src.inactivitySec)
      ? Math.max(20, Math.min(300, Math.round(src.inactivitySec)))
      : 45;
  const message = typeof src.message === 'string' ? src.message.trim().slice(0, 160) : '';
  const rawPlaylist = Array.isArray(src.playlist) ? src.playlist : [];
  const playlist = rawPlaylist
    .slice(0, 12)
    .map((entry, idx) => {
      if (!entry || typeof entry !== 'object') return null;
      const item = entry as Record<string, unknown>;
      const youtubeVideoId =
        typeof item.youtubeVideoId === 'string' ? item.youtubeVideoId.trim() : '';
      if (!/^[a-zA-Z0-9_-]{11}$/.test(youtubeVideoId)) return null;
      const id =
        typeof item.id === 'string' && isSafeRelayId(item.id)
          ? item.id.slice(0, 32)
          : `bk_${idx + 1}`;
      const title =
        typeof item.title === 'string' ? item.title.trim().slice(0, 120) : 'Sélection secours';
      const artist =
        typeof item.artist === 'string' ? item.artist.trim().slice(0, 80) : 'Ambiance continue';
      const durationSec =
        typeof item.durationSec === 'number' &&
        Number.isFinite(item.durationSec) &&
        item.durationSec > 0
          ? Math.min(7200, Math.round(item.durationSec))
          : undefined;
      return {
        id,
        title: title || 'Sélection secours',
        artist: artist || 'Ambiance continue',
        youtubeVideoId,
        ...(durationSec ? {durationSec} : {}),
      };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  return {
    barId,
    ownerUid,
    extType: 'tv_backup',
    enabled: src.enabled !== false,
    inactivitySec,
    message: message || 'Mode Secours TV actif · La sélection continue automatiquement',
    playlist,
  };
}

const venueLiveStateStore = new Map<string, VenueLiveStateEntry>();
const VALID_TV_THEMES = new Set<ServerTvThemeId>(['crimson', 'gold', 'afro', 'emerald']);
const VALID_SPOTLIGHT_KINDS = new Set<ServerSpotlightKind>([
  'birthday',
  'vip',
  'happy_hour',
  'shoutout',
]);

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.set('trust proxy', true);

  app.use('/api', (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });

  app.put(
    '/api/local-audio/:barId/:trackId',
    express.raw({type: '*/*', limit: '25mb'}),
    async (req, res) => {
      pruneLocalAudioRelay();
      const barId = (req.params.barId || '').trim().toLowerCase();
      const trackId = (req.params.trackId || '').trim();
      if (!/^[a-z0-9-]{2,64}$/.test(barId) || !isSafeRelayId(trackId)) {
        res.status(400).json({error: 'INVALID_ID'});
        return;
      }
      const user = await verifyFirebaseIdToken(req);
      if (!user) {
        res.status(401).json({error: 'AUTH_REQUIRED'});
        return;
      }
      if (!(await verifyBarOperatorAccess(user, barId))) {
        res.status(403).json({error: 'FORBIDDEN'});
        return;
      }
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({error: 'EMPTY_AUDIO'});
        return;
      }
      const key = `${barId}:${trackId}`;
      const existing = localAudioRelayStore.get(key);
      if (existing) {
        localAudioRelayBytes = Math.max(0, localAudioRelayBytes - existing.buffer.length);
        localAudioRelayStore.delete(key);
      }
      evictOldestLocalAudioIfNeeded(req.body.length);
      const rawType = typeof req.headers['content-type'] === 'string'
        ? req.headers['content-type'].split(';')[0].trim().toLowerCase()
        : '';
      const mimeType = ALLOWED_AUDIO_MIME_TYPES.has(rawType) ? rawType : 'audio/mpeg';
      localAudioRelayStore.set(key, {
        buffer: req.body,
        mimeType,
        expiresAtMs: Date.now() + LOCAL_AUDIO_TTL_MS,
      });
      localAudioRelayBytes += req.body.length;
      res.json({ok: true, size: req.body.length});
    }
  );

  app.head('/api/local-audio/:barId/:trackId', (req, res) => {
    pruneLocalAudioRelay();
    const barId = (req.params.barId || '').trim().toLowerCase();
    const trackId = (req.params.trackId || '').trim();
    if (!/^[a-z0-9-]{2,64}$/.test(barId) || !isSafeRelayId(trackId)) {
      res.status(400).end();
      return;
    }
    const key = `${barId}:${trackId}`;
    const entry = localAudioRelayStore.get(key);
    if (!entry) {
      res.status(404).end();
      return;
    }
    entry.expiresAtMs = Date.now() + LOCAL_AUDIO_TTL_MS;
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Type', entry.mimeType);
    res.setHeader('Content-Length', String(entry.buffer.length));
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).end();
  });

  app.get('/api/local-audio/:barId/:trackId', (req, res) => {
    pruneLocalAudioRelay();
    const barId = (req.params.barId || '').trim().toLowerCase();
    const trackId = (req.params.trackId || '').trim();
    if (!/^[a-z0-9-]{2,64}$/.test(barId) || !isSafeRelayId(trackId)) {
      res.status(400).end();
      return;
    }
    const key = `${barId}:${trackId}`;
    const entry = localAudioRelayStore.get(key);
    if (!entry) {
      res.status(404).json({error: 'AUDIO_NOT_FOUND'});
      return;
    }
    entry.expiresAtMs = Date.now() + LOCAL_AUDIO_TTL_MS;
    const total = entry.buffer.length;
    const range = req.headers.range;

    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Type', entry.mimeType);
    res.setHeader('Cache-Control', 'no-store');

    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!match) {
        res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
        return;
      }
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(total - 1, Number(match[2])) : total - 1;
      if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= total) {
        res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
        return;
      }
      const chunk = entry.buffer.subarray(start, end + 1);
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
      res.setHeader('Content-Length', String(chunk.length));
      res.end(chunk);
      return;
    }

    res.setHeader('Content-Length', String(total));
    res.end(entry.buffer);
  });

  app.use(express.json({limit: '1mb'}));

  app.post('/api/tv-pairing/create', (_req, res) => {
    pruneExpiredTvPairings();
    if (tvPairingStore.size >= 5000) {
      const oldest = tvPairingStore.keys().next().value;
      if (oldest) tvPairingStore.delete(oldest);
    }
    const code = generateServerTvCode();
    const tvSecret = crypto.randomBytes(16).toString('hex');
    const expiresAtMs = Date.now() + 15 * 60_000;
    const entry: TvPairingServerEntry = {
      code,
      tvSecret,
      status: 'waiting',
      expiresAtMs,
    };
    tvPairingStore.set(code, entry);
    res.json({
      code: entry.code,
      tvSecret: entry.tvSecret,
      status: entry.status,
      expiresAtMs: entry.expiresAtMs,
    });
  });

  app.get('/api/tv-pairing/status', (req, res) => {
    pruneExpiredTvPairings();
    const code = typeof req.query.code === 'string' ? req.query.code.replace(/\D/g, '') : '';
    if (code.length !== 6) {
      res.status(400).json({error: 'INVALID_CODE', message: 'Code à 6 chiffres requis.'});
      return;
    }
    const entry = tvPairingStore.get(code);
    if (!entry) {
      res.status(404).json({error: 'PAIR_NOT_FOUND', message: 'Code TV introuvable ou expiré.'});
      return;
    }
    res.json({
      code: entry.code,
      status: entry.status,
      ...(entry.barId ? {barId: entry.barId} : {}),
      ...(entry.barName ? {barName: entry.barName} : {}),
      expiresAtMs: entry.expiresAtMs,
    });
  });

  app.post('/api/tv-pairing/pair', async (req, res) => {
    pruneExpiredTvPairings();
    const body = (req.body || {}) as {
      code?: string;
      barId?: string;
      barName?: string;
    };
    const code = typeof body.code === 'string' ? body.code.replace(/\D/g, '') : '';
    const barId = typeof body.barId === 'string' ? body.barId.trim().toLowerCase() : '';
    const barName = typeof body.barName === 'string' ? body.barName.trim().slice(0, 80) : '';

    if (code.length !== 6) {
      res.status(400).json({error: 'INVALID_CODE', message: 'Entrez les 6 chiffres affichés sur l’écran TV.'});
      return;
    }
    if (!/^[a-z0-9-]{2,64}$/.test(barId)) {
      res.status(400).json({error: 'INVALID_BAR', message: 'Salle ou session opérateur invalide.'});
      return;
    }

    const user = await verifyFirebaseIdToken(req);
    if (!user) {
      res.status(401).json({error: 'AUTH_REQUIRED', message: 'Session Gérant ou DJ requise pour connecter une TV.'});
      return;
    }
    if (!(await verifyBarOperatorAccess(user, barId))) {
      res.status(403).json({
        error: 'FORBIDDEN',
        message: 'Autorisation refusée pour associer une TV à cet établissement.',
      });
      return;
    }

    const entry = tvPairingStore.get(code);
    if (!entry) {
      res.status(404).json({
        error: 'PAIR_NOT_FOUND',
        message: 'Code TV introuvable. Vérifiez les 6 chiffres affichés sur la télé (ou cliquez sur « Nouveau code » sur la TV).',
      });
      return;
    }
    if (entry.expiresAtMs <= Date.now()) {
      tvPairingStore.delete(code);
      res.status(410).json({error: 'PAIR_EXPIRED', message: 'Ce code a expiré. Cliquez sur « Nouveau code » sur la TV.'});
      return;
    }
    if (entry.status === 'paired') {
      res.status(409).json({error: 'PAIR_ALREADY_USED', message: 'Ce code a déjà été utilisé. Demandez un nouveau code sur la TV.'});
      return;
    }

    const cleanBarName = barName.length >= 2 ? barName : barId;
    entry.status = 'paired';
    entry.barId = barId;
    entry.barName = cleanBarName;
    entry.pairedByUid = user.uid;
    tvPairingStore.set(code, entry);

    res.json({ok: true, barId, barName: cleanBarName});
  });

  app.delete('/api/tv-pairing/:code', async (req, res) => {
    const code = (req.params.code || '').replace(/\D/g, '').slice(0, 6);
    if (code.length !== 6) {
      res.status(400).json({error: 'INVALID_CODE'});
      return;
    }
    const entry = tvPairingStore.get(code);
    if (!entry) {
      res.json({ok: true});
      return;
    }
    const providedSecret =
      typeof req.headers['x-tv-secret'] === 'string' ? req.headers['x-tv-secret'].trim() : '';
    const secretMatch =
      Boolean(providedSecret) &&
      providedSecret.length === entry.tvSecret.length &&
      crypto.timingSafeEqual(Buffer.from(providedSecret), Buffer.from(entry.tvSecret));

    if (!secretMatch) {
      const user = await verifyFirebaseIdToken(req);
      if (!user) {
        res.status(401).json({error: 'AUTH_REQUIRED'});
        return;
      }
      const allowed = entry.barId
        ? await verifyBarOperatorAccess(user, entry.barId)
        : await verifyAnyOperatorUser(user);
      if (!allowed) {
        res.status(403).json({error: 'FORBIDDEN'});
        return;
      }
    }

    tvPairingStore.delete(code);
    res.json({ok: true});
  });

  app.get('/api/venue-live/:barId', (req, res) => {
    const barId = (req.params.barId || '').trim().toLowerCase();
    if (!/^[a-z0-9-]{2,64}$/.test(barId)) {
      res.status(400).json({error: 'INVALID_BAR_ID'});
      return;
    }
    const existing = venueLiveStateStore.get(barId);
    if (!existing) {
      res.json({
        tvTheme: 'crimson',
        barLogoUrl: '',
        spotlight: null,
        menu: null,
        quiz: null,
        social: null,
        tvBackup: null,
        djHeartbeatMs: 0,
        updatedAtMs: Date.now(),
      });
      return;
    }
    const now = Date.now();
    if (existing.spotlight && (!existing.spotlight.active || existing.spotlight.endsAtMs <= now)) {
      existing.spotlight = null;
      existing.updatedAtMs = now;
    }
    res.json({
      tvTheme: existing.tvTheme || 'crimson',
      barLogoUrl: existing.barLogoUrl || '',
      spotlight: existing.spotlight || null,
      menu: existing.menu ?? null,
      quiz: existing.quiz ?? null,
      social: existing.social ?? null,
      tvBackup: existing.tvBackup ?? null,
      djHeartbeatMs: existing.djHeartbeatMs || 0,
      updatedAtMs: existing.updatedAtMs,
    });
  });

  app.put('/api/venue-live/:barId', async (req, res) => {
    const barId = (req.params.barId || '').trim().toLowerCase();
    if (!/^[a-z0-9-]{2,64}$/.test(barId)) {
      res.status(400).json({error: 'INVALID_BAR_ID'});
      return;
    }
    const user = await verifyFirebaseIdToken(req);
    if (!user) {
      res.status(401).json({error: 'AUTH_REQUIRED'});
      return;
    }
    if (!(await verifyBarOperatorAccess(user, barId))) {
      res.status(403).json({error: 'FORBIDDEN'});
      return;
    }

    const body = (req.body || {}) as {
      tvTheme?: unknown;
      barLogoUrl?: unknown;
      spotlight?: unknown;
      menu?: unknown;
      quiz?: unknown;
      social?: unknown;
      tvBackup?: unknown;
      djHeartbeatMs?: unknown;
    };
    const prev = venueLiveStateStore.get(barId) || {updatedAtMs: Date.now()};
    const next: VenueLiveStateEntry = {
      ...prev,
      updatedAtMs: Date.now(),
    };

    if (typeof body.tvTheme === 'string' && VALID_TV_THEMES.has(body.tvTheme as ServerTvThemeId)) {
      next.tvTheme = body.tvTheme as ServerTvThemeId;
    }

    if (body.barLogoUrl !== undefined) {
      const cleanLogo = sanitizeServerBarLogoUrl(body.barLogoUrl);
      if (cleanLogo !== null) {
        next.barLogoUrl = cleanLogo;
      }
    }

    if (body.spotlight === null) {
      next.spotlight = null;
    } else if (body.spotlight && typeof body.spotlight === 'object') {
      const sp = body.spotlight as Record<string, unknown>;
      const rawKind = typeof sp.kind === 'string' ? sp.kind : 'shoutout';
      const kind: ServerSpotlightKind = VALID_SPOTLIGHT_KINDS.has(rawKind as ServerSpotlightKind)
        ? (rawKind as ServerSpotlightKind)
        : 'shoutout';
      const headline = typeof sp.headline === 'string' ? sp.headline.trim().slice(0, 80) : '';
      const message = typeof sp.message === 'string' ? sp.message.trim().slice(0, 160) : '';
      const tableLabel =
        typeof sp.tableLabel === 'string' ? sp.tableLabel.trim().slice(0, 24) : '';
      const endsAtMs =
        typeof sp.endsAtMs === 'number' && Number.isFinite(sp.endsAtMs)
          ? sp.endsAtMs
          : Date.now() + 14_000;
      const spotlightId =
        typeof sp.spotlightId === 'string' && isSafeRelayId(sp.spotlightId)
          ? sp.spotlightId
          : `sp_${Date.now()}`;
      if (headline) {
        next.spotlight = {
          spotlightId,
          active: sp.active !== false,
          kind,
          headline,
          message,
          ...(tableLabel ? {tableLabel} : {}),
          endsAtMs,
        };
      }
    }

    if (body.menu === null) {
      next.menu = null;
    } else if (body.menu !== undefined) {
      const cleanMenu = sanitizeServerMenuPayload(body.menu, barId, user.uid);
      if (cleanMenu) {
        next.menu = cleanMenu;
      }
    }

    if (body.quiz === null) {
      next.quiz = null;
      next.quizVoters = new Map();
    } else if (body.quiz !== undefined) {
      const cleanQuiz = sanitizeServerQuizPayload(body.quiz, barId, user.uid);
      if (cleanQuiz) {
        const prevRoundId =
          prev.quiz && typeof prev.quiz.roundId === 'string' ? prev.quiz.roundId : '';
        const nextRoundId = typeof cleanQuiz.roundId === 'string' ? cleanQuiz.roundId : '';
        if (nextRoundId && nextRoundId !== prevRoundId) {
          next.quizVoters = new Map();
        }
        next.quiz = cleanQuiz;
      }
    }

    if (body.social === null) {
      next.social = null;
    } else if (body.social !== undefined) {
      const cleanSocial = sanitizeServerSocialPayload(body.social, barId, user.uid);
      if (cleanSocial) {
        next.social = cleanSocial;
      }
    }

    if (body.tvBackup === null) {
      next.tvBackup = null;
    } else if (body.tvBackup !== undefined) {
      const cleanBackup = sanitizeServerTvBackupPayload(body.tvBackup, barId, user.uid);
      if (cleanBackup) {
        next.tvBackup = cleanBackup;
      }
    }

    if (typeof body.djHeartbeatMs === 'number' && Number.isFinite(body.djHeartbeatMs)) {
      next.djHeartbeatMs = Date.now();
    }

    if (venueLiveStateStore.size >= 2000 && !venueLiveStateStore.has(barId)) {
      const oldest = venueLiveStateStore.keys().next().value;
      if (oldest) venueLiveStateStore.delete(oldest);
    }
    venueLiveStateStore.set(barId, next);
    res.json({
      tvTheme: next.tvTheme || 'crimson',
      barLogoUrl: next.barLogoUrl || '',
      spotlight: next.spotlight || null,
      menu: next.menu ?? null,
      quiz: next.quiz ?? null,
      social: next.social ?? null,
      tvBackup: next.tvBackup ?? null,
      djHeartbeatMs: next.djHeartbeatMs || 0,
      updatedAtMs: next.updatedAtMs,
    });
  });

  app.post('/api/venue-live/:barId/quiz-vote', async (req, res) => {
    const barId = (req.params.barId || '').trim().toLowerCase();
    if (!/^[a-z0-9-]{2,64}$/.test(barId)) {
      res.status(400).json({error: 'INVALID_BAR_ID'});
      return;
    }
    const user = await verifyFirebaseIdToken(req);
    if (!user) {
      res.status(401).json({error: 'AUTH_REQUIRED'});
      return;
    }
    const body = (req.body || {}) as {
      roundId?: unknown;
      optionIndex?: unknown;
      tableLabel?: unknown;
      clientName?: unknown;
    };
    const roundId = typeof body.roundId === 'string' ? body.roundId.trim() : '';
    const uid = user.uid;
    const optionIndex = typeof body.optionIndex === 'number' ? Math.floor(body.optionIndex) : -1;
    const tableLabel = typeof body.tableLabel === 'string' ? body.tableLabel.trim().slice(0, 24) : '';
    const clientName = typeof body.clientName === 'string' ? body.clientName.trim().slice(0, 40) : '';

    const entry = venueLiveStateStore.get(barId);
    if (!entry?.quiz || entry.quiz.active !== true || entry.quiz.roundId !== roundId) {
      res.status(409).json({error: 'QUIZ_INACTIVE'});
      return;
    }
    const options = Array.isArray(entry.quiz.options)
      ? (entry.quiz.options as Array<{id: string; label: string; votes: number}>)
      : [];
    if (optionIndex < 0 || optionIndex >= options.length || !uid) {
      res.status(400).json({error: 'INVALID_OPTION'});
      return;
    }
    if (!entry.quizVoters) {
      entry.quizVoters = new Map();
    }
    const voteKey = `${roundId}:${uid}`;
    if (entry.quizVoters.has(voteKey)) {
      res.json({quiz: entry.quiz, alreadyVoted: true});
      return;
    }
    entry.quizVoters.set(voteKey, {
      optionIndex,
      ...(tableLabel ? {tableLabel} : {}),
      ...(clientName ? {clientName} : {}),
    });
    const nextOptions = options.map((opt, idx) =>
      idx === optionIndex ? {...opt, votes: (Number(opt.votes) || 0) + 1} : opt
    );
    entry.quiz = {
      ...entry.quiz,
      options: nextOptions,
    };
    entry.updatedAtMs = Date.now();
    venueLiveStateStore.set(barId, entry);
    res.json({quiz: entry.quiz, alreadyVoted: false});
  });

  app.get('/api/health', (_req, res) => {
    refreshQuotaDay();
    res.json({
      ok: true,
      youtubeConfigured: Boolean(
        process.env.YOUTUBE_API_KEY && process.env.YOUTUBE_API_KEY !== 'MY_YOUTUBE_API_KEY'
      ),
      quotaUsedToday,
      quotaLimit: DAILY_QUOTA_LIMIT,
      serverTimeMs: Date.now(),
    });
  });

  app.get('/api/youtube/search', async (req, res) => {
    refreshQuotaDay();
    const rawQuery = typeof req.query.q === 'string' ? req.query.q : '';
    const trimmed = rawQuery.trim();
    if (trimmed.length < 2 || trimmed.length > 100) {
      res.status(400).json({
        error: 'INVALID_QUERY',
        message: 'Veuillez saisir entre 2 et 100 caractères pour rechercher sur YouTube.',
      });
      return;
    }

    const cacheKey = trimmed.toLowerCase().replace(/\s+/g, ' ');
    const cached = searchCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({
        items: cached.items,
        cached: true,
        quotaUsedToday,
        quotaLimit: DAILY_QUOTA_LIMIT,
      });
      return;
    }

    const clientIp = req.ip || 'unknown';
    const now = Date.now();
    const rateEntry = ipRateWindows.get(clientIp);
    if (!rateEntry || rateEntry.resetAt < now) {
      ipRateWindows.set(clientIp, {count: 1, resetAt: now + 60_000});
    } else if (rateEntry.count >= 12) {
      res.status(429).json({
        error: 'RATE_LIMITED',
        message: 'Trop de recherches rapides. Patientez quelques secondes avant de réessayer.',
      });
      return;
    } else {
      rateEntry.count += 1;
    }

    const apiKey = process.env.YOUTUBE_API_KEY;
    if (!apiKey || apiKey === 'MY_YOUTUBE_API_KEY') {
      res.status(503).json({
        error: 'YOUTUBE_API_KEY_MISSING',
        message:
          "La clé YouTube Data API v3 (YOUTUBE_API_KEY) n'est pas encore configurée dans les secrets du serveur.",
      });
      return;
    }

    if (quotaUsedToday + 101 > DAILY_QUOTA_LIMIT - 200) {
      res.status(429).json({
        error: 'QUOTA_PROTECTION',
        message:
          'Le quota journalier YouTube configuré est presque atteint. Utilisez la bibliothèque locale du DJ.',
      });
      return;
    }

    try {
      const searchParams = new URLSearchParams({
        part: 'snippet',
        type: 'video',
        maxResults: '10',
        safeSearch: 'moderate',
        q: trimmed,
        key: apiKey,
      });

      const searchResp = await fetch(
        `https://www.googleapis.com/youtube/v3/search?${searchParams.toString()}`
      );
      const searchJson = (await searchResp.json()) as {
        error?: {message?: string; errors?: Array<{reason?: string}>};
        items?: Array<{
          id?: {videoId?: string};
          snippet?: {
            title?: string;
            channelTitle?: string;
            thumbnails?: {medium?: {url?: string}; default?: {url?: string}};
          };
        }>;
      };

      if (!searchResp.ok) {
        const reason = searchJson.error?.errors?.[0]?.reason || '';
        const rawMsg = searchJson.error?.message || '';
        const lowerMsg = rawMsg.toLowerCase();

        if (reason === 'quotaExceeded' || reason === 'dailyLimitExceeded') {
          quotaUsedToday = DAILY_QUOTA_LIMIT;
          res.status(429).json({
            error: 'YOUTUBE_QUOTA_EXCEEDED',
            message:
              'Le quota gratuit quotidien de YouTube Data API v3 est épuisé pour aujourd’hui. La bibliothèque locale reste disponible.',
          });
          return;
        }

        if (
          reason === 'ipRefererBlocked' ||
          lowerMsg.includes('referer') ||
          lowerMsg.includes('referrer')
        ) {
          res.status(403).json({
            error: 'YOUTUBE_KEY_RESTRICTED',
            message:
              'Clé bloquée par restriction de site web (référent HTTP). Pour YOUTUBE_API_KEY côté serveur, mettez « Restrictions d’application : Aucune » dans Google Cloud Console.',
          });
          return;
        }

        if (reason === 'accessNotConfigured' || lowerMsg.includes('has not been used in project')) {
          res.status(403).json({
            error: 'YOUTUBE_API_DISABLED',
            message:
              'YouTube Data API v3 n’est pas encore activée sur ce projet Google Cloud Console.',
          });
          return;
        }

        res.status(searchResp.status).json({
          error: 'YOUTUBE_API_ERROR',
          message: rawMsg || 'Erreur lors de la recherche YouTube.',
        });
        return;
      }

      const rawItems = (searchJson.items || []).filter((item) => Boolean(item.id?.videoId));
      const videoIds = rawItems.map((item) => item.id!.videoId!).join(',');

      const detailsMap = new Map<string, {durationSec: number; embeddable: boolean}>();
      if (videoIds) {
        const detailsParams = new URLSearchParams({
          part: 'contentDetails,status',
          id: videoIds,
          key: apiKey,
        });
        const detailsResp = await fetch(
          `https://www.googleapis.com/youtube/v3/videos?${detailsParams.toString()}`
        );
        if (detailsResp.ok) {
          const detailsJson = (await detailsResp.json()) as {
            items?: Array<{
              id?: string;
              contentDetails?: {duration?: string};
              status?: {embeddable?: boolean; privacyStatus?: string};
            }>;
          };
          for (const v of detailsJson.items || []) {
            if (!v.id) continue;
            if (v.status?.privacyStatus && v.status.privacyStatus !== 'public') continue;
            detailsMap.set(v.id, {
              durationSec: parseIsoDuration(v.contentDetails?.duration),
              embeddable: v.status?.embeddable !== false,
            });
          }
        }
      }

      quotaUsedToday += 101;

      const items: YouTubeSearchItem[] = rawItems
        .map((item) => {
          const videoId = item.id!.videoId!;
          const details = detailsMap.get(videoId);
          return {
            videoId,
            title: decodeHtmlEntities(item.snippet?.title || 'Sans titre'),
            channelTitle: decodeHtmlEntities(item.snippet?.channelTitle || 'Chaîne YouTube'),
            thumbnailUrl:
              item.snippet?.thumbnails?.medium?.url ||
              item.snippet?.thumbnails?.default?.url ||
              '',
            durationSec: details?.durationSec || 0,
            embeddable: details ? details.embeddable : true,
          };
        })
        .filter((item) => item.videoId.length > 0);

      if (searchCache.size >= 200) {
        const oldestKey = searchCache.keys().next().value;
        if (oldestKey) searchCache.delete(oldestKey);
      }
      searchCache.set(cacheKey, {
        items,
        expiresAt: Date.now() + CACHE_TTL_MS,
      });

      res.json({
        items,
        cached: false,
        quotaUsedToday,
        quotaLimit: DAILY_QUOTA_LIMIT,
      });
    } catch (error) {
      console.error('YouTube proxy error:', error);
      res.status(502).json({
        error: 'YOUTUBE_NETWORK_ERROR',
        message: 'Impossible de joindre les serveurs YouTube pour le moment.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: {server: httpServer},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`RL-Miziki server listening on http://localhost:${PORT}`);
  });
}

startServer();
