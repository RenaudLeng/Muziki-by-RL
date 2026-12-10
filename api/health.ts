interface VercelRequestLike {
  method?: string;
}

interface VercelResponseLike {
  status: (code: number) => VercelResponseLike;
  json: (body: unknown) => void;
}

const DAILY_QUOTA_LIMIT = 10000;

export default function handler(req: VercelRequestLike, res: VercelResponseLike) {
  if (req.method && req.method !== 'GET') {
    res.status(405).json({ok: false, error: 'METHOD_NOT_ALLOWED'});
    return;
  }

  const youtubeConfigured = Boolean(
    process.env.YOUTUBE_API_KEY && process.env.YOUTUBE_API_KEY !== 'MY_YOUTUBE_API_KEY'
  );

  res.status(200).json({
    ok: true,
    youtubeConfigured,
    quotaUsedToday: 0,
    quotaLimit: DAILY_QUOTA_LIMIT,
    serverTimeMs: Date.now(),
  });
}
