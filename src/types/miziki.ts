export type AppMode = 'hub' | 'workspace' | 'client' | 'regie' | 'tv' | 'superadmin' | 'sandbox';

export type TrackSource = 'local' | 'youtube' | 'ambient';
export type RequestTrackSource = 'local' | 'youtube';
export type RequestStatus = 'pending' | 'queued' | 'playing' | 'completed' | 'rejected' | 'cancelled';
export type PlaybackStatus = 'playing' | 'paused' | 'stopped';

export interface BarConfiguration {
  maxTrackDurationSec: number;
  cooldownSec: number;
  maxQueueLength: number;
  youtubeEnabled: boolean;
  queueOpen: boolean;
  globalPaused: boolean;
  ambientEnabled: boolean;
  volume: number;
  autoAcceptRequests?: boolean;
  crossfadeEnabled?: boolean;
  blockedKeywordsText?: string;
  tvAnnouncement?: string;
}

export interface BarPublicState {
  connectedClientsCount: number;
  queueCount: number;
}

export interface CurrentTrackState {
  id: string;
  title: string;
  artist: string;
  source: TrackSource;
  youtubeVideoId?: string;
  localTrackId?: string;
  thumbnailUrl?: string;
  clientUid?: string;
  clientName: string;
  tableLabel?: string;
  dedication?: string;
  startedAtMs: number;
  durationSec: number;
  maxDurationSec: number;
  status: PlaybackStatus;
  elapsedBeforePauseMs: number;
}

export interface BarDocument {
  slug: string;
  name: string;
  ownerUid: string;
  configuration: BarConfiguration;
  publicState: BarPublicState;
  currentTrack?: CurrentTrackState | null;
  suspended?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BarUserDocument {
  barId: string;
  uid: string;
  ownerUid: string;
  nickname: string;
  activeRequestId?: string | null;
  cooldownUntilMs: number;
  updatedAt?: unknown;
}

export interface TrackRequestDocument {
  id: string;
  barId: string;
  ownerUid: string;
  uid: string;
  nickname: string;
  tableLabel?: string;
  title: string;
  artist: string;
  source: RequestTrackSource;
  youtubeVideoId?: string;
  localTrackId?: string;
  thumbnailUrl?: string;
  dedication?: string;
  durationSec: number;
  status: RequestStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface QueueItemDocument {
  id: string;
  barId: string;
  ownerUid: string;
  requestId: string;
  clientUid: string;
  clientName: string;
  tableLabel?: string;
  title: string;
  artist: string;
  source: RequestTrackSource;
  youtubeVideoId?: string;
  localTrackId?: string;
  thumbnailUrl?: string;
  dedication?: string;
  durationSec: number;
  order: number;
  likesCount?: number;
  createdAt?: unknown;
}

export interface QueueVoteDocument {
  id: string;
  barId: string;
  queueItemId: string;
  uid: string;
  createdAt?: unknown;
}

export interface LocalTrackMetaDocument {
  id: string;
  barId: string;
  ownerUid: string;
  title: string;
  artist: string;
  genre: string;
  durationSec: number;
  available: boolean;
  inAmbient: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AmbientTrackDocument {
  id: string;
  barId: string;
  ownerUid: string;
  localTrackId: string;
  title: string;
  artist: string;
  durationSec: number;
  order: number;
}

export interface HistoryEntryDocument {
  id: string;
  barId: string;
  ownerUid: string;
  title: string;
  artist: string;
  source: TrackSource;
  clientName: string;
  playedAt?: unknown;
}

export interface TopTrackStat {
  key: string;
  title: string;
  artist: string;
  count: number;
}

export interface BarStatisticsDocument {
  barId: string;
  ownerUid: string;
  totalPlays: number;
  localPlays: number;
  youtubePlays: number;
  ambientPlays: number;
  topTracks: TopTrackStat[];
  updatedAt?: unknown;
}

export interface YouTubeSearchResult {
  videoId: string;
  title: string;
  channelTitle: string;
  thumbnailUrl: string;
  durationSec: number;
  embeddable: boolean;
}

export interface SuperAdminRecord {
  uid: string;
  email: string;
  label: string;
  addedByUid: string;
  createdAt?: unknown;
}

export interface PlatformConfig {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  youtubeGloballyEnabled: boolean;
  defaultMaxTrackDurationSec: number;
  defaultCooldownSec: number;
  defaultMaxQueueLength: number;
  updatedByUid: string;
  updatedAt?: unknown;
}

export type AdminLogAction =
  | 'suspend_bar'
  | 'reactivate_bar'
  | 'delete_bar'
  | 'update_config'
  | 'add_superadmin'
  | 'remove_superadmin'
  | 'toggle_bar_queue'
  | 'create_staff_account'
  | 'toggle_staff_account'
  | 'delete_staff_account';

export type StaffRole = 'manager' | 'dj';

export interface StaffAccountRecord {
  uid: string;
  username: string;
  authEmail: string;
  displayName: string;
  role: StaffRole;
  assignedBarSlug: string;
  active: boolean;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminAuditLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: AdminLogAction;
  targetId: string;
  details: string;
  createdAt?: unknown;
}

export interface SuperAdminBarOverview {
  bar: BarDocument;
  ownerEmail: string;
  totalPlays: number;
}
