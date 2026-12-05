import {
  BarConfiguration,
  CurrentTrackState,
  QueueItemDocument,
  RequestTrackSource,
  TopTrackStat,
  TrackRequestDocument,
} from '../types/miziki';
import {
  createInitialSandboxState,
  SANDBOX_BAR_ID,
  SandboxState,
} from './sandboxSeed';

export {
  createInitialSandboxState,
  SANDBOX_BAR_ID,
  SANDBOX_TEST_CLIENTS,
  type SandboxClientProfile,
  type SandboxState,
} from './sandboxSeed';
export {getDemoAudioObjectUrl} from './demoAudioSynth';

const STORAGE_KEY = 'rl_miziki_sandbox_state_v1';
const CHANNEL_NAME = 'rl_miziki_sandbox_sync_v1';

export function loadSandboxState(): SandboxState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const init = createInitialSandboxState();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(init));
      return init;
    }
    const parsed = JSON.parse(raw) as SandboxState;
    if (!parsed?.bar?.slug || !Array.isArray(parsed.queue)) {
      throw new Error('Invalid sandbox cache');
    }
    return parsed;
  } catch {
    const init = createInitialSandboxState();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(init));
    } catch {
      // Ignore storage quota errors
    }
    return init;
  }
}

export function persistAndBroadcastSandboxState(state: SandboxState): SandboxState {
  const next: SandboxState = {
    ...state,
    updatedAtMs: Date.now(),
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.postMessage(next);
      ch.close();
    }
  } catch {
    // Ignore BroadcastChannel errors
  }
  return next;
}

export function subscribeSandboxSync(onState: (state: SandboxState) => void): () => void {
  let ch: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      ch = new BroadcastChannel(CHANNEL_NAME);
      ch.onmessage = (event) => {
        if (event.data && typeof event.data === 'object' && 'bar' in event.data) {
          onState(event.data as SandboxState);
        }
      };
    }
  } catch {
    // Ignore unsupported BroadcastChannel
  }

  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY && e.newValue) {
      try {
        onState(JSON.parse(e.newValue) as SandboxState);
      } catch {
        // Ignore parse error
      }
    }
  };
  window.addEventListener('storage', onStorage);

  return () => {
    ch?.close();
    window.removeEventListener('storage', onStorage);
  };
}

export function applySubmitRequest(
  state: SandboxState,
  params: {
    uid: string;
    nickname: string;
    title: string;
    artist: string;
    source: RequestTrackSource;
    youtubeVideoId?: string;
    localTrackId?: string;
    thumbnailUrl?: string;
    dedication?: string;
    durationSec: number;
  }
): SandboxState {
  const now = Date.now();
  const existingUser = state.barUsers[params.uid];
  if (existingUser?.activeRequestId) {
    throw new Error('Ce client test a déjà un passage actif dans la file.');
  }
  if (existingUser && existingUser.cooldownUntilMs > now) {
    const rem = Math.ceil((existingUser.cooldownUntilMs - now) / 1000);
    throw new Error(`Délai de récupération en cours (${rem}s restantes).`);
  }
  if (!state.bar.configuration.queueOpen) {
    throw new Error('La file de demandes est actuellement fermée en régie.');
  }
  if (state.queue.length >= state.bar.configuration.maxQueueLength) {
    throw new Error('La file d’attente est complète.');
  }

  const cleanNickname = params.nickname.trim().slice(0, 40) || 'Invité';
  const reqId = `sb_req_${now}_${Math.random().toString(36).slice(2, 6)}`;
  const newRequest: TrackRequestDocument = {
    id: reqId,
    barId: SANDBOX_BAR_ID,
    ownerUid: state.bar.ownerUid,
    uid: params.uid,
    nickname: cleanNickname,
    title: params.title.trim().slice(0, 160) || 'Sans titre',
    artist: params.artist.trim().slice(0, 120) || 'Artiste inconnu',
    source: params.source,
    youtubeVideoId: params.youtubeVideoId,
    localTrackId: params.localTrackId,
    thumbnailUrl: params.thumbnailUrl,
    dedication: params.dedication?.trim().slice(0, 140) || undefined,
    durationSec: Math.max(10, Math.min(7200, Math.round(params.durationSec || 180))),
    status: 'pending',
    createdAt: now,
  };

  return {
    ...state,
    requests: [...state.requests, newRequest],
    barUsers: {
      ...state.barUsers,
      [params.uid]: {
        barId: SANDBOX_BAR_ID,
        uid: params.uid,
        ownerUid: state.bar.ownerUid,
        nickname: cleanNickname,
        activeRequestId: reqId,
        cooldownUntilMs: existingUser?.cooldownUntilMs || 0,
      },
    },
  };
}

export function applyCancelRequest(
  state: SandboxState,
  uid: string,
  requestId: string
): SandboxState {
  const user = state.barUsers[uid];
  return {
    ...state,
    requests: state.requests.map((r) =>
      r.id === requestId ? {...r, status: 'cancelled'} : r
    ),
    barUsers: user
      ? {
          ...state.barUsers,
          [uid]: {...user, activeRequestId: null},
        }
      : state.barUsers,
  };
}

export function applyAcceptRequest(state: SandboxState, requestId: string): SandboxState {
  const req = state.requests.find((r) => r.id === requestId);
  if (!req || req.status !== 'pending') return state;
  if (state.queue.length >= state.bar.configuration.maxQueueLength) return state;

  const nextOrder = state.queue.reduce((m, q) => Math.max(m, q.order), 0) + 1;
  const qItem: QueueItemDocument = {
    id: `sb_q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    barId: SANDBOX_BAR_ID,
    ownerUid: state.bar.ownerUid,
    requestId: req.id,
    clientUid: req.uid,
    clientName: req.nickname,
    title: req.title,
    artist: req.artist,
    source: req.source,
    youtubeVideoId: req.youtubeVideoId,
    localTrackId: req.localTrackId,
    thumbnailUrl: req.thumbnailUrl,
    dedication: req.dedication,
    durationSec: req.durationSec,
    order: nextOrder,
  };

  const nextQueue = [...state.queue, qItem];
  return {
    ...state,
    requests: state.requests.map((r) =>
      r.id === req.id ? {...r, status: 'queued'} : r
    ),
    queue: nextQueue,
    bar: {
      ...state.bar,
      publicState: {
        ...state.bar.publicState,
        queueCount: nextQueue.length,
      },
    },
  };
}

export function applyAcceptAllPending(state: SandboxState): SandboxState {
  let next = state;
  for (const req of state.requests.filter((r) => r.status === 'pending')) {
    if (next.queue.length >= next.bar.configuration.maxQueueLength) break;
    next = applyAcceptRequest(next, req.id);
  }
  return next;
}

export function applyRejectRequest(state: SandboxState, requestId: string): SandboxState {
  const req = state.requests.find((r) => r.id === requestId);
  if (!req) return state;
  const user = state.barUsers[req.uid];
  return {
    ...state,
    requests: state.requests.map((r) =>
      r.id === requestId ? {...r, status: 'rejected'} : r
    ),
    barUsers: user
      ? {
          ...state.barUsers,
          [req.uid]: {...user, activeRequestId: null},
        }
      : state.barUsers,
  };
}

export function applyRemoveQueueItem(state: SandboxState, queueItemId: string): SandboxState {
  const item = state.queue.find((q) => q.id === queueItemId);
  if (!item) return state;
  const nextQueue = state.queue.filter((q) => q.id !== queueItemId);
  const user = state.barUsers[item.clientUid];
  return {
    ...state,
    queue: nextQueue,
    requests: state.requests.map((r) =>
      r.id === item.requestId ? {...r, status: 'rejected'} : r
    ),
    barUsers: user
      ? {
          ...state.barUsers,
          [item.clientUid]: {...user, activeRequestId: null},
        }
      : state.barUsers,
    bar: {
      ...state.bar,
      publicState: {
        ...state.bar.publicState,
        queueCount: nextQueue.length,
      },
    },
  };
}

export function applySwapQueueOrder(
  state: SandboxState,
  indexA: number,
  indexB: number
): SandboxState {
  if (
    indexA < 0 ||
    indexB < 0 ||
    indexA >= state.queue.length ||
    indexB >= state.queue.length
  ) {
    return state;
  }
  const nextQueue = [...state.queue];
  const temp = nextQueue[indexA];
  nextQueue[indexA] = nextQueue[indexB];
  nextQueue[indexB] = temp;
  return {
    ...state,
    queue: nextQueue.map((item, idx) => ({...item, order: idx + 1})),
  };
}

export function applyAdvancePlayback(state: SandboxState, stopOnly = false): SandboxState {
  const now = Date.now();
  const prevTrack = state.bar.currentTrack;

  let nextRequests = [...state.requests];
  const nextBarUsers = {...state.barUsers};
  let nextHistory = [...state.history];
  let nextStats = {...state.stats, topTracks: [...state.stats.topTracks]};

  if (prevTrack) {
    nextHistory = [
      {
        id: `sb_h_${now}_${Math.random().toString(36).slice(2, 6)}`,
        barId: SANDBOX_BAR_ID,
        ownerUid: state.bar.ownerUid,
        title: prevTrack.title,
        artist: prevTrack.artist,
        source: prevTrack.source,
        clientName: prevTrack.clientName,
        playedAt: now,
      },
      ...nextHistory,
    ].slice(0, 30);

    const trackKey = `${prevTrack.artist}::${prevTrack.title}`.toLowerCase();
    const topTracks: TopTrackStat[] = [...nextStats.topTracks];
    const idx = topTracks.findIndex((t) => t.key === trackKey);
    if (idx >= 0) {
      topTracks[idx] = {...topTracks[idx], count: topTracks[idx].count + 1};
    } else {
      topTracks.push({
        key: trackKey,
        title: prevTrack.title,
        artist: prevTrack.artist,
        count: 1,
      });
    }
    topTracks.sort((a, b) => b.count - a.count);

    nextStats = {
      ...nextStats,
      totalPlays: nextStats.totalPlays + 1,
      localPlays: nextStats.localPlays + (prevTrack.source === 'local' ? 1 : 0),
      youtubePlays: nextStats.youtubePlays + (prevTrack.source === 'youtube' ? 1 : 0),
      ambientPlays: nextStats.ambientPlays + (prevTrack.source === 'ambient' ? 1 : 0),
      topTracks: topTracks.slice(0, 20),
    };

    if (prevTrack.source !== 'ambient' && prevTrack.clientUid) {
      nextRequests = nextRequests.map((r) =>
        r.id === prevTrack.id ? {...r, status: 'completed'} : r
      );
      const u = nextBarUsers[prevTrack.clientUid];
      if (u) {
        nextBarUsers[prevTrack.clientUid] = {
          ...u,
          activeRequestId: null,
          cooldownUntilMs: now + state.bar.configuration.cooldownSec * 1000,
        };
      }
    }
  }

  let nextQueue = [...state.queue];
  let nextCurrent: CurrentTrackState | null = null;

  if (!stopOnly && !state.bar.configuration.globalPaused) {
    if (nextQueue.length > 0) {
      const nextItem = nextQueue[0];
      nextQueue = nextQueue.slice(1);
      nextRequests = nextRequests.map((r) =>
        r.id === nextItem.requestId ? {...r, status: 'playing'} : r
      );
      const effectiveDuration =
        nextItem.durationSec > 0
          ? nextItem.durationSec
          : state.bar.configuration.maxTrackDurationSec;
      nextCurrent = {
        id: nextItem.requestId,
        title: nextItem.title,
        artist: nextItem.artist,
        source: nextItem.source,
        youtubeVideoId: nextItem.youtubeVideoId,
        localTrackId: nextItem.localTrackId,
        thumbnailUrl: nextItem.thumbnailUrl,
        clientUid: nextItem.clientUid,
        clientName: nextItem.clientName,
        dedication: nextItem.dedication,
        startedAtMs: now,
        durationSec: effectiveDuration,
        maxDurationSec: Math.min(
          effectiveDuration,
          state.bar.configuration.maxTrackDurationSec
        ),
        status: 'playing',
        elapsedBeforePauseMs: 0,
      };
    } else if (state.bar.configuration.ambientEnabled && state.ambientTracks.length > 0) {
      const curIdx =
        prevTrack?.source === 'ambient'
          ? state.ambientTracks.findIndex((t) => t.localTrackId === prevTrack.localTrackId)
          : -1;
      const nextAmbient =
        state.ambientTracks[(curIdx + 1) % state.ambientTracks.length];
      nextCurrent = {
        id: `sb_amb_${now}`,
        title: nextAmbient.title,
        artist: nextAmbient.artist,
        source: 'ambient',
        localTrackId: nextAmbient.localTrackId,
        clientName: 'Ambiance Bar',
        startedAtMs: now,
        durationSec: nextAmbient.durationSec || 28,
        maxDurationSec: nextAmbient.durationSec || 28,
        status: 'playing',
        elapsedBeforePauseMs: 0,
      };
    }
  }

  return {
    ...state,
    requests: nextRequests,
    queue: nextQueue,
    barUsers: nextBarUsers,
    history: nextHistory,
    stats: nextStats,
    bar: {
      ...state.bar,
      currentTrack: nextCurrent,
      publicState: {
        ...state.bar.publicState,
        queueCount: nextQueue.length,
      },
    },
  };
}

export function applyTogglePlayPause(state: SandboxState): SandboxState {
  const cur = state.bar.currentTrack;
  if (!cur) return state;
  const now = Date.now();
  const nextTrack: CurrentTrackState =
    cur.status === 'playing'
      ? {
          ...cur,
          status: 'paused',
          elapsedBeforePauseMs:
            cur.elapsedBeforePauseMs + Math.max(0, now - cur.startedAtMs),
          startedAtMs: now,
        }
      : {
          ...cur,
          status: 'playing',
          startedAtMs: now,
        };
  return {
    ...state,
    bar: {
      ...state.bar,
      currentTrack: nextTrack,
    },
  };
}

export function applyUpdateConfig(
  state: SandboxState,
  config: BarConfiguration
): SandboxState {
  return {
    ...state,
    bar: {
      ...state.bar,
      configuration: config,
    },
  };
}

export function applyInjectBurstRequests(state: SandboxState): SandboxState {
  const samples = [
    {
      uid: 'test-client-amina',
      nickname: 'Amina',
      title: 'Douceur Acoustique (Démo)',
      artist: 'Session Live',
      localTrackId: 'demo-lounge-acoustic',
      durationSec: 25,
      dedication: 'Test pré-prod depuis la table VIP !',
    },
    {
      uid: `test-burst-${Date.now()}-1`,
      nickname: 'Moussa',
      title: 'Afro Sunset Groove (Démo)',
      artist: 'DJ Mbolo',
      localTrackId: 'demo-afro-sunset',
      durationSec: 28,
      dedication: 'Big up au DJ ce soir !',
    },
    {
      uid: `test-burst-${Date.now()}-2`,
      nickname: 'Chloé',
      title: 'Amapiano Lounge Bass (Démo)',
      artist: 'Studio RL-Miziki',
      localTrackId: 'demo-amapiano-bass',
      durationSec: 32,
      dedication: '',
    },
  ];

  let next = state;
  for (const s of samples) {
    try {
      next = applySubmitRequest(next, {
        uid: s.uid,
        nickname: s.nickname,
        title: s.title,
        artist: s.artist,
        source: 'local',
        localTrackId: s.localTrackId,
        durationSec: s.durationSec,
        dedication: s.dedication,
      });
    } catch {
      // Skip if client already has an active request or cooldown
    }
  }
  return next;
}
