import {
  AmbientTrackDocument,
  BarDocument,
  BarStatisticsDocument,
  BarUserDocument,
  CurrentTrackState,
  HistoryEntryDocument,
  LocalTrackMetaDocument,
  QueueItemDocument,
  TrackRequestDocument,
} from '../types/miziki';

export const SANDBOX_BAR_ID = 'salon-test-preprod';

export interface SandboxClientProfile {
  uid: string;
  nickname: string;
}

export const SANDBOX_TEST_CLIENTS: SandboxClientProfile[] = [
  {uid: 'test-client-amina', nickname: 'Amina'},
  {uid: 'test-client-kevin', nickname: 'Kévin'},
  {uid: 'test-client-sarah', nickname: 'Sarah'},
  {uid: 'test-client-junior', nickname: 'Junior'},
];

export interface SandboxState {
  bar: BarDocument;
  requests: TrackRequestDocument[];
  queue: QueueItemDocument[];
  localLibrary: LocalTrackMetaDocument[];
  ambientTracks: AmbientTrackDocument[];
  history: HistoryEntryDocument[];
  stats: BarStatisticsDocument;
  barUsers: Record<string, BarUserDocument>;
  updatedAtMs: number;
}

export function createInitialSandboxState(): SandboxState {
  const now = Date.now();
  const ownerUid = 'sandbox-dj-owner';

  const localLibrary: LocalTrackMetaDocument[] = [
    {
      id: 'demo-afro-sunset',
      barId: SANDBOX_BAR_ID,
      ownerUid,
      title: 'Afro Sunset Groove (Démo)',
      artist: 'DJ Mbolo',
      genre: 'Afrobeats',
      durationSec: 28,
      available: true,
      inAmbient: true,
    },
    {
      id: 'demo-ndombolo-pulse',
      barId: SANDBOX_BAR_ID,
      ownerUid,
      title: 'Ndombolo Night Pulse (Démo)',
      artist: 'Collectif Kinshasa',
      genre: 'Ndombolo',
      durationSec: 30,
      available: true,
      inAmbient: true,
    },
    {
      id: 'demo-amapiano-bass',
      barId: SANDBOX_BAR_ID,
      ownerUid,
      title: 'Amapiano Lounge Bass (Démo)',
      artist: 'Studio RL-Miziki',
      genre: 'Amapiano',
      durationSec: 32,
      available: true,
      inAmbient: false,
    },
    {
      id: 'demo-lounge-acoustic',
      barId: SANDBOX_BAR_ID,
      ownerUid,
      title: 'Douceur Acoustique (Démo)',
      artist: 'Session Live',
      genre: 'Lounge',
      durationSec: 25,
      available: true,
      inAmbient: true,
    },
  ];

  const ambientTracks: AmbientTrackDocument[] = [
    {
      id: 'demo-afro-sunset',
      barId: SANDBOX_BAR_ID,
      ownerUid,
      localTrackId: 'demo-afro-sunset',
      title: 'Afro Sunset Groove (Démo)',
      artist: 'DJ Mbolo',
      durationSec: 28,
      order: 1,
    },
    {
      id: 'demo-ndombolo-pulse',
      barId: SANDBOX_BAR_ID,
      ownerUid,
      localTrackId: 'demo-ndombolo-pulse',
      title: 'Ndombolo Night Pulse (Démo)',
      artist: 'Collectif Kinshasa',
      durationSec: 30,
      order: 2,
    },
    {
      id: 'demo-lounge-acoustic',
      barId: SANDBOX_BAR_ID,
      ownerUid,
      localTrackId: 'demo-lounge-acoustic',
      title: 'Douceur Acoustique (Démo)',
      artist: 'Session Live',
      durationSec: 25,
      order: 3,
    },
  ];

  const queue: QueueItemDocument[] = [
    {
      id: 'sb_q_1',
      barId: SANDBOX_BAR_ID,
      ownerUid,
      requestId: 'sb_req_queued_1',
      clientUid: 'test-client-kevin',
      clientName: 'Kévin',
      title: 'Amapiano Lounge Bass (Démo)',
      artist: 'Studio RL-Miziki',
      source: 'local',
      localTrackId: 'demo-amapiano-bass',
      dedication: 'Pour toute la terrasse du fond !',
      durationSec: 32,
      order: 1,
    },
  ];

  const requests: TrackRequestDocument[] = [
    {
      id: 'sb_req_playing_0',
      barId: SANDBOX_BAR_ID,
      ownerUid,
      uid: 'test-client-sarah',
      nickname: 'Sarah',
      title: 'Afro Sunset Groove (Démo)',
      artist: 'DJ Mbolo',
      source: 'local',
      localTrackId: 'demo-afro-sunset',
      dedication: 'Bonne soirée de pré-production à l’équipe !',
      durationSec: 28,
      status: 'playing',
    },
    {
      id: 'sb_req_queued_1',
      barId: SANDBOX_BAR_ID,
      ownerUid,
      uid: 'test-client-kevin',
      nickname: 'Kévin',
      title: 'Amapiano Lounge Bass (Démo)',
      artist: 'Studio RL-Miziki',
      source: 'local',
      localTrackId: 'demo-amapiano-bass',
      dedication: 'Pour toute la terrasse du fond !',
      durationSec: 32,
      status: 'queued',
    },
    {
      id: 'sb_req_pending_2',
      barId: SANDBOX_BAR_ID,
      ownerUid,
      uid: 'test-client-junior',
      nickname: 'Junior',
      title: 'Ndombolo Night Pulse (Démo)',
      artist: 'Collectif Kinshasa',
      source: 'local',
      localTrackId: 'demo-ndombolo-pulse',
      dedication: 'Montez le son en régie !',
      durationSec: 30,
      status: 'pending',
    },
  ];

  const currentTrack: CurrentTrackState = {
    id: 'sb_req_playing_0',
    title: 'Afro Sunset Groove (Démo)',
    artist: 'DJ Mbolo',
    source: 'local',
    localTrackId: 'demo-afro-sunset',
    clientUid: 'test-client-sarah',
    clientName: 'Sarah',
    dedication: 'Bonne soirée de pré-production à l’équipe !',
    startedAtMs: now,
    durationSec: 28,
    maxDurationSec: 28,
    status: 'paused',
    elapsedBeforePauseMs: 0,
  };

  return {
    bar: {
      slug: SANDBOX_BAR_ID,
      name: 'Salon Test Pré-Prod',
      ownerUid,
      configuration: {
        maxTrackDurationSec: 45,
        cooldownSec: 20,
        maxQueueLength: 10,
        youtubeEnabled: true,
        queueOpen: true,
        globalPaused: false,
        ambientEnabled: true,
        volume: 75,
      },
      publicState: {
        connectedClientsCount: 4,
        queueCount: queue.length,
      },
      currentTrack,
      suspended: false,
    },
    requests,
    queue,
    localLibrary,
    ambientTracks,
    history: [
      {
        id: 'sb_hist_init',
        barId: SANDBOX_BAR_ID,
        ownerUid,
        title: 'Douceur Acoustique (Démo)',
        artist: 'Session Live',
        source: 'ambient',
        clientName: 'Ambiance Bar',
        playedAt: now - 120_000,
      },
    ],
    stats: {
      barId: SANDBOX_BAR_ID,
      ownerUid,
      totalPlays: 1,
      localPlays: 0,
      youtubePlays: 0,
      ambientPlays: 1,
      topTracks: [
        {
          key: 'session live::douceur acoustique (démo)',
          title: 'Douceur Acoustique (Démo)',
          artist: 'Session Live',
          count: 1,
        },
      ],
    },
    barUsers: {
      'test-client-amina': {
        barId: SANDBOX_BAR_ID,
        uid: 'test-client-amina',
        ownerUid,
        nickname: 'Amina',
        activeRequestId: null,
        cooldownUntilMs: 0,
      },
      'test-client-kevin': {
        barId: SANDBOX_BAR_ID,
        uid: 'test-client-kevin',
        ownerUid,
        nickname: 'Kévin',
        activeRequestId: 'sb_req_queued_1',
        cooldownUntilMs: 0,
      },
      'test-client-sarah': {
        barId: SANDBOX_BAR_ID,
        uid: 'test-client-sarah',
        ownerUid,
        nickname: 'Sarah',
        activeRequestId: 'sb_req_playing_0',
        cooldownUntilMs: 0,
      },
      'test-client-junior': {
        barId: SANDBOX_BAR_ID,
        uid: 'test-client-junior',
        ownerUid,
        nickname: 'Junior',
        activeRequestId: 'sb_req_pending_2',
        cooldownUntilMs: 0,
      },
    },
    updatedAtMs: now,
  };
}
