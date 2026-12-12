import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import {fileURLToPath} from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3000;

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
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

interface TvPairingServerEntry {
  code: string;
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
    const code = String(Math.floor(100000 + Math.random() * 900000));
    if (!tvPairingStore.has(code)) return code;
  }
  return String(Math.floor(100000 + Math.random() * 900000));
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

function sanitizeServerBarLogoUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.length > 65536) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed.slice(0, 512);
  if (/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  return null;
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

  app.put(
    '/api/local-audio/:barId/:trackId',
    express.raw({type: '*/*', limit: '25mb'}),
    (req, res) => {
      pruneLocalAudioRelay();
      const {barId, trackId} = req.params;
      if (!isSafeRelayId(barId) || !isSafeRelayId(trackId)) {
        res.status(400).json({error: 'INVALID_ID'});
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
      const rawType = req.headers['content-type'];
      const mimeType =
        typeof rawType === 'string' &&
        (rawType.startsWith('audio/') || rawType.startsWith('video/mp4'))
          ? rawType.split(';')[0].trim()
          : 'audio/mpeg';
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
    const {barId, trackId} = req.params;
    if (!isSafeRelayId(barId) || !isSafeRelayId(trackId)) {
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
    const {barId, trackId} = req.params;
    if (!isSafeRelayId(barId) || !isSafeRelayId(trackId)) {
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
    const expiresAtMs = Date.now() + 15 * 60_000;
    const entry: TvPairingServerEntry = {
      code,
      status: 'waiting',
      expiresAtMs,
    };
    tvPairingStore.set(code, entry);
    res.json(entry);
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
    res.json(entry);
  });

  app.post('/api/tv-pairing/pair', (req, res) => {
    pruneExpiredTvPairings();
    const body = (req.body || {}) as {
      code?: string;
      barId?: string;
      barName?: string;
      operatorUid?: string;
    };
    const code = typeof body.code === 'string' ? body.code.replace(/\D/g, '') : '';
    const barId = typeof body.barId === 'string' ? body.barId.trim().toLowerCase() : '';
    const barName = typeof body.barName === 'string' ? body.barName.trim().slice(0, 80) : '';
    const operatorUid = typeof body.operatorUid === 'string' ? body.operatorUid.trim() : '';

    if (code.length !== 6) {
      res.status(400).json({error: 'INVALID_CODE', message: 'Entrez les 6 chiffres affichés sur l’écran TV.'});
      return;
    }
    if (!/^[a-z0-9-]{2,64}$/.test(barId) || !operatorUid) {
      res.status(400).json({error: 'INVALID_BAR', message: 'Salle ou session opérateur invalide.'});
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
    entry.pairedByUid = operatorUid;
    tvPairingStore.set(code, entry);

    res.json({ok: true, barId, barName: cleanBarName});
  });

  app.delete('/api/tv-pairing/:code', (req, res) => {
    const code = (req.params.code || '').replace(/\D/g, '').slice(0, 6);
    if (code.length === 6) {
      tvPairingStore.delete(code);
    }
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

  app.put('/api/venue-live/:barId', (req, res) => {
    const barId = (req.params.barId || '').trim().toLowerCase();
    if (!/^[a-z0-9-]{2,64}$/.test(barId)) {
      res.status(400).json({error: 'INVALID_BAR_ID'});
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
    } else if (body.menu && typeof body.menu === 'object') {
      next.menu = body.menu as Record<string, unknown>;
    }

    if (body.quiz === null) {
      next.quiz = null;
      next.quizVoters = new Map();
    } else if (body.quiz && typeof body.quiz === 'object') {
      const q = body.quiz as Record<string, unknown>;
      const prevRoundId =
        prev.quiz && typeof prev.quiz.roundId === 'string' ? prev.quiz.roundId : '';
      const nextRoundId = typeof q.roundId === 'string' ? q.roundId : '';
      if (nextRoundId && nextRoundId !== prevRoundId) {
        next.quizVoters = new Map();
      }
      next.quiz = q;
    }

    if (body.social === null) {
      next.social = null;
    } else if (body.social && typeof body.social === 'object') {
      next.social = body.social as Record<string, unknown>;
    }

    if (body.tvBackup === null) {
      next.tvBackup = null;
    } else if (body.tvBackup && typeof body.tvBackup === 'object') {
      next.tvBackup = body.tvBackup as Record<string, unknown>;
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

  app.post('/api/venue-live/:barId/quiz-vote', (req, res) => {
    const barId = (req.params.barId || '').trim().toLowerCase();
    if (!/^[a-z0-9-]{2,64}$/.test(barId)) {
      res.status(400).json({error: 'INVALID_BAR_ID'});
      return;
    }
    const body = (req.body || {}) as {
      roundId?: unknown;
      uid?: unknown;
      optionIndex?: unknown;
      tableLabel?: unknown;
      clientName?: unknown;
    };
    const roundId = typeof body.roundId === 'string' ? body.roundId.trim() : '';
    const uid = typeof body.uid === 'string' ? body.uid.trim().slice(0, 128) : '';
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
