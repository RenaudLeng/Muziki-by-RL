export type AppMode = 'hub' | 'workspace' | 'client' | 'regie' | 'tv' | 'superadmin' | 'sandbox';

export type TrackSource = 'local' | 'youtube' | 'ambient';
export type RequestTrackSource = 'local' | 'youtube';
export type RequestStatus = 'pending' | 'queued' | 'playing' | 'completed' | 'rejected' | 'cancelled';
export type PlaybackStatus = 'playing' | 'paused' | 'stopped';

export type TvThemeId = 'crimson' | 'gold' | 'afro' | 'emerald';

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
  tvShowDedications?: boolean;
  tvTheme?: TvThemeId;
  whatsappOrderPhone?: string;
  loyaltyVipEnabled?: boolean;
  loyaltyVipThreshold?: number;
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
  visitDaysCount?: number;
  playedTracksCount?: number;
  lastVisitAt?: unknown;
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
  isPriority?: boolean;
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
  isPriority?: boolean;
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
  facebookUrl?: string;
  tiktokUrl?: string;
  youtubeUrl?: string;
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

export type LiveReactionKind = 'fire' | 'clap' | 'dance' | 'love';

export interface LiveReactionDocument {
  id: string;
  barId: string;
  uid: string;
  clientName: string;
  kind: LiveReactionKind;
  createdAt?: unknown;
}

export interface BarPromoItem {
  id: string;
  title: string;
  price: string;
  note?: string;
}

export interface BarPromosExtension {
  barId: string;
  ownerUid: string;
  extType: 'promos';
  enabled: boolean;
  headline: string;
  items: BarPromoItem[];
  updatedAt?: unknown;
}

export interface DuelTrackOption {
  title: string;
  artist: string;
  source: RequestTrackSource;
  localTrackId?: string;
  youtubeVideoId?: string;
  durationSec: number;
}

export interface BarDuelExtension {
  barId: string;
  ownerUid: string;
  extType: 'duel';
  roundId: string;
  active: boolean;
  question: string;
  optionA: DuelTrackOption;
  optionB: DuelTrackOption;
  votesA: number;
  votesB: number;
  endsAtMs: number;
  winner?: 'A' | 'B' | null;
  updatedAt?: unknown;
}

export interface DuelVoteDocument {
  id: string;
  barId: string;
  roundId: string;
  uid: string;
  choice: 'A' | 'B';
  createdAt?: unknown;
}

export interface AmbientScheduleSlot {
  id: string;
  label: string;
  startHour: number;
  endHour: number;
  genres: string[];
}

export interface BarScheduleExtension {
  barId: string;
  ownerUid: string;
  extType: 'schedule';
  enabled: boolean;
  slots: AmbientScheduleSlot[];
  updatedAt?: unknown;
}

export type SpotlightKind = 'birthday' | 'vip' | 'happy_hour' | 'shoutout';

export interface BarSpotlightExtension {
  barId: string;
  ownerUid: string;
  extType: 'spotlight';
  spotlightId: string;
  active: boolean;
  kind: SpotlightKind;
  headline: string;
  message: string;
  tableLabel?: string;
  endsAtMs: number;
  updatedAt?: unknown;
}

export interface BarBrandingExtension {
  barId: string;
  ownerUid: string;
  extType: 'branding';
  logoUrl: string;
  updatedAt?: unknown;
}

export interface PriorityPassDocument {
  id: string;
  barId: string;
  ownerUid: string;
  code: string;
  label: string;
  used: boolean;
  usedByUid?: string | null;
  usedByName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EveningSummaryReport {
  closedAtMs: number;
  totalPlays: number;
  clientPlays: number;
  ambientPlays: number;
  activeClients: number;
  topTracks: TopTrackStat[];
  peakHourLabel: string;
}

export interface TvPairingDocument {
  code: string;
  tvUid: string;
  status: 'waiting' | 'paired';
  barId?: string;
  barName?: string;
  pairedByUid?: string;
  expiresAtMs: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type BarMenuCategory = 'Boissons' | 'Cocktails' | 'Chichas' | 'Tapas & Grill' | 'Happy Hour';

export interface BarMenuItem {
  id: string;
  category: BarMenuCategory;
  title: string;
  priceLabel: string;
  priceNum: number;
  note?: string;
  available: boolean;
}

export interface BarMenuExtension {
  barId: string;
  ownerUid: string;
  extType: 'menu';
  enabled: boolean;
  headline: string;
  currency: string;
  happyHourLabel?: string;
  items: BarMenuItem[];
  updatedAt?: unknown;
}

export type QuizMode = 'quiz' | 'poll';

export interface BarQuizOption {
  id: string;
  label: string;
  votes: number;
}

export interface BarQuizExtension {
  barId: string;
  ownerUid: string;
  extType: 'quiz';
  roundId: string;
  active: boolean;
  mode: QuizMode;
  question: string;
  options: BarQuizOption[];
  correctIndex?: number | null;
  revealed: boolean;
  rewardLabel?: string;
  winnerTable?: string;
  endsAtMs: number;
  updatedAt?: unknown;
}

export interface QuizVoteDocument {
  id: string;
  barId: string;
  roundId: string;
  uid: string;
  optionIndex: number;
  clientName?: string;
  tableLabel?: string;
  createdAt?: unknown;
}

export interface BarSocialExtension {
  barId: string;
  ownerUid: string;
  extType: 'social';
  enabled: boolean;
  headline: string;
  googleReviewUrl?: string;
  instagramUrl?: string;
  tiktokUrl?: string;
  facebookUrl?: string;
  updatedAt?: unknown;
}

export interface TvBackupPlaylistItem {
  id: string;
  title: string;
  artist: string;
  youtubeVideoId: string;
  durationSec?: number;
}

export interface BarTvBackupExtension {
  barId: string;
  ownerUid: string;
  extType: 'tv_backup';
  enabled: boolean;
  inactivitySec: number;
  message: string;
  playlist: TvBackupPlaylistItem[];
  updatedAt?: unknown;
}

