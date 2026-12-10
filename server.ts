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

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.set('trust proxy', true);
  app.use(express.json({limit: '1mb'}));

  app.get('/api/health', (_req, res) => {
    refreshQuotaDay();
    res.json({
      ok: true,
      youtubeConfigured: Boolean(
        process.env.YOUTUBE_API_KEY && process.env.YOUTUBE_API_KEY !== 'MY_YOUTUBE_API_KEY'
      ),
      quotaUsedToday,
      quotaLimit: DAILY_QUOTA_LIMIT,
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
