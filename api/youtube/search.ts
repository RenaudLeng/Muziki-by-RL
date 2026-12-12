interface VercelRequestLike {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
  headers?: Record<string, string | string[] | undefined>;
  socket?: {remoteAddress?: string};
}

interface VercelResponseLike {
  status: (code: number) => VercelResponseLike;
  setHeader?: (name: string, value: string) => void;
  json: (body: unknown) => void;
}

interface YouTubeSearchItem {
  videoId: string;
  title: string;
  channelTitle: string;
  thumbnailUrl: string;
  durationSec: number;
  embeddable: boolean;
}

const DAILY_QUOTA_LIMIT = 10000;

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

export default async function handler(req: VercelRequestLike, res: VercelResponseLike) {
  if (res.setHeader) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
  }
  if (req.method && req.method !== 'GET') {
    res.status(405).json({error: 'METHOD_NOT_ALLOWED'});
    return;
  }

  const rawQ = req.query?.q;
  const rawQuery = Array.isArray(rawQ) ? rawQ[0] || '' : rawQ || '';
  const trimmed = rawQuery.trim();
  if (trimmed.length < 2 || trimmed.length > 100) {
    res.status(400).json({
      error: 'INVALID_QUERY',
      message: 'Veuillez saisir entre 2 et 100 caractères pour rechercher sur YouTube.',
    });
    return;
  }

  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey || apiKey === 'MY_YOUTUBE_API_KEY') {
    res.status(503).json({
      error: 'YOUTUBE_API_KEY_MISSING',
      message:
        "La clé YouTube Data API v3 (YOUTUBE_API_KEY) n'est pas encore configurée dans les variables d'environnement Vercel.",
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
            'Clé bloquée par restriction de site web (référent HTTP). Pour YOUTUBE_API_KEY sur Vercel, mettez « Restrictions d’application : Aucune » dans Google Cloud Console.',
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

    if (res.setHeader) {
      res.setHeader('Cache-Control', 's-maxage=900, stale-while-revalidate=300');
    }

    res.status(200).json({
      items,
      cached: false,
      quotaLimit: DAILY_QUOTA_LIMIT,
    });
  } catch (error) {
    console.error('Vercel YouTube proxy error:', error);
    res.status(502).json({
      error: 'YOUTUBE_NETWORK_ERROR',
      message: 'Impossible de joindre les serveurs YouTube pour le moment.',
    });
  }
}
