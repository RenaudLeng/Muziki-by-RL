import {YouTubeSearchResult} from '../types/miziki';

export interface YouTubeSearchResponse {
  items: YouTubeSearchResult[];
  cached: boolean;
  quotaUsedToday?: number;
  quotaLimit?: number;
}

export class YouTubeSearchError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

const clientCache = new Map<string, {items: YouTubeSearchResult[]; expiresAt: number}>();
const CLIENT_CACHE_TTL_MS = 10 * 60 * 1000;

function parseIsoDuration(iso: string | undefined): number {
  if (!iso) return 0;
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  const hours = Number(match[1] || 0);
  const mins = Number(match[2] || 0);
  const secs = Number(match[3] || 0);
  return hours * 3600 + mins * 60 + secs;
}

function decodeEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;|&#x27;/gi, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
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

function sanitizeYouTubeThumbnail(raw: string | undefined): string {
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

async function searchDirectWithBrowserKey(query: string, apiKey: string): Promise<YouTubeSearchResponse> {
  const searchParams = new URLSearchParams({
    part: 'snippet',
    type: 'video',
    maxResults: '10',
    safeSearch: 'moderate',
    q: query,
    key: apiKey,
  });

  const resp = await fetch(`https://www.googleapis.com/youtube/v3/search?${searchParams.toString()}`);
  const data = (await resp.json()) as {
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

  if (!resp.ok) {
    const reason = data.error?.errors?.[0]?.reason || 'YOUTUBE_API_ERROR';
    throw new YouTubeSearchError(
      reason,
      reason === 'quotaExceeded'
        ? 'Le quota YouTube Data API v3 est épuisé pour aujourd’hui.'
        : data.error?.message || 'Erreur lors de la recherche YouTube.'
    );
  }

  const rawItems = (data.items || []).filter((item) => Boolean(item.id?.videoId));
  const ids = rawItems.map((i) => i.id!.videoId!).join(',');
  const detailsMap = new Map<string, {durationSec: number; embeddable: boolean}>();

  if (ids) {
    const detailsParams = new URLSearchParams({
      part: 'contentDetails,status',
      id: ids,
      key: apiKey,
    });
    const dResp = await fetch(`https://www.googleapis.com/youtube/v3/videos?${detailsParams.toString()}`);
    if (dResp.ok) {
      const dData = (await dResp.json()) as {
        items?: Array<{
          id?: string;
          contentDetails?: {duration?: string};
          status?: {embeddable?: boolean; privacyStatus?: string};
        }>;
      };
      for (const v of dData.items || []) {
        if (!v.id) continue;
        if (v.status?.privacyStatus && v.status.privacyStatus !== 'public') continue;
        detailsMap.set(v.id, {
          durationSec: parseIsoDuration(v.contentDetails?.duration),
          embeddable: v.status?.embeddable !== false,
        });
      }
    }
  }

  const items: YouTubeSearchResult[] = rawItems.map((item) => {
    const videoId = item.id!.videoId!;
    const details = detailsMap.get(videoId);
    return {
      videoId,
      title: decodeEntities(item.snippet?.title || 'Sans titre'),
      channelTitle: decodeEntities(item.snippet?.channelTitle || 'YouTube'),
      thumbnailUrl: sanitizeYouTubeThumbnail(
        item.snippet?.thumbnails?.medium?.url || item.snippet?.thumbnails?.default?.url
      ),
      durationSec: details?.durationSec || 0,
      embeddable: details ? details.embeddable : true,
    };
  });

  return {items, cached: false};
}

export async function searchYouTubeTracks(rawQuery: string): Promise<YouTubeSearchResponse> {
  const trimmed = rawQuery.trim();
  if (trimmed.length < 2) {
    throw new YouTubeSearchError('INVALID_QUERY', 'Saisissez au moins 2 caractères.');
  }

  const cacheKey = trimmed.toLowerCase().replace(/\s+/g, ' ');
  const cached = clientCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return {items: cached.items, cached: true};
  }

  try {
    const resp = await fetch(`/api/youtube/search?q=${encodeURIComponent(trimmed)}`);
    const contentType = resp.headers.get('content-type') || '';

    if (contentType.includes('application/json')) {
      const payload = (await resp.json()) as YouTubeSearchResponse & {
        error?: string;
        message?: string;
      };
      if (!resp.ok) {
        const browserKey = import.meta.env.VITE_YOUTUBE_API_KEY;
        if (payload.error === 'YOUTUBE_API_KEY_MISSING' && browserKey) {
          const direct = await searchDirectWithBrowserKey(trimmed, browserKey);
          clientCache.set(cacheKey, {items: direct.items, expiresAt: Date.now() + CLIENT_CACHE_TTL_MS});
          return direct;
        }
        throw new YouTubeSearchError(
          payload.error || 'YOUTUBE_ERROR',
          payload.message || 'Impossible de rechercher sur YouTube.'
        );
      }

      clientCache.set(cacheKey, {items: payload.items, expiresAt: Date.now() + CLIENT_CACHE_TTL_MS});
      return payload;
    }

    // Static hosting fallback (when no Express backend is present)
    const browserKey = import.meta.env.VITE_YOUTUBE_API_KEY;
    if (browserKey) {
      const direct = await searchDirectWithBrowserKey(trimmed, browserKey);
      clientCache.set(cacheKey, {items: direct.items, expiresAt: Date.now() + CLIENT_CACHE_TTL_MS});
      return direct;
    }

    throw new YouTubeSearchError(
      'YOUTUBE_API_KEY_MISSING',
      'Aucune clé API YouTube configurée (YOUTUBE_API_KEY ou VITE_YOUTUBE_API_KEY).'
    );
  } catch (error) {
    if (error instanceof YouTubeSearchError) {
      throw error;
    }
    const browserKey = import.meta.env.VITE_YOUTUBE_API_KEY;
    if (browserKey) {
      const direct = await searchDirectWithBrowserKey(trimmed, browserKey);
      clientCache.set(cacheKey, {items: direct.items, expiresAt: Date.now() + CLIENT_CACHE_TTL_MS});
      return direct;
    }
    throw new YouTubeSearchError(
      'NETWORK_ERROR',
      'Erreur réseau lors de la recherche YouTube.'
    );
  }
}

export function hasBrowserYouTubeKey(): boolean {
  const key = import.meta.env.VITE_YOUTUBE_API_KEY;
  return Boolean(key && key !== 'MY_YOUTUBE_API_KEY');
}

export interface YouTubeDiagnosticResult {
  ok: boolean;
  source: 'server' | 'browser' | 'none';
  sampleTitle?: string;
  count?: number;
  errorCode?: string;
  message: string;
}

export async function testYouTubeIntegration(): Promise<YouTubeDiagnosticResult> {
  try {
    const resp = await fetch('/api/youtube/search?q=afrobeats');
    const contentType = resp.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const payload = (await resp.json()) as YouTubeSearchResponse & {
        error?: string;
        message?: string;
      };
      if (resp.ok) {
        const first = payload.items?.[0];
        return {
          ok: true,
          source: 'server',
          count: payload.items?.length || 0,
          sampleTitle: first?.title,
          message: first
            ? `API YouTube active côté serveur (${payload.items.length} résultats · ex : « ${first.title} »).`
            : 'API YouTube active côté serveur.',
        };
      }
      if (payload.error === 'YOUTUBE_API_KEY_MISSING' && hasBrowserYouTubeKey()) {
        const direct = await searchDirectWithBrowserKey(
          'afrobeats',
          import.meta.env.VITE_YOUTUBE_API_KEY as string
        );
        const first = direct.items?.[0];
        return {
          ok: true,
          source: 'browser',
          count: direct.items?.length || 0,
          sampleTitle: first?.title,
          message: first
            ? `API YouTube active via clé navigateur (${direct.items.length} résultats · ex : « ${first.title} »).`
            : 'API YouTube active via clé navigateur.',
        };
      }
      return {
        ok: false,
        source: 'server',
        errorCode: payload.error || 'YOUTUBE_API_ERROR',
        message: payload.message || 'La recherche YouTube a retourné une erreur.',
      };
    }

    if (hasBrowserYouTubeKey()) {
      const direct = await searchDirectWithBrowserKey(
        'afrobeats',
        import.meta.env.VITE_YOUTUBE_API_KEY as string
      );
      const first = direct.items?.[0];
      return {
        ok: true,
        source: 'browser',
        count: direct.items?.length || 0,
        sampleTitle: first?.title,
        message: first
          ? `API YouTube active (${direct.items.length} résultats · ex : « ${first.title} »).`
          : 'API YouTube active.',
      };
    }

    return {
      ok: false,
      source: 'none',
      errorCode: 'YOUTUBE_API_KEY_MISSING',
      message: 'Aucune clé YOUTUBE_API_KEY détectée sur cet hébergement.',
    };
  } catch (err) {
    return {
      ok: false,
      source: 'none',
      errorCode: 'NETWORK_ERROR',
      message:
        err instanceof Error
          ? err.message
          : 'Impossible de joindre l’API YouTube depuis cet appareil.',
    };
  }
}

