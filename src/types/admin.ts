import type { AccountThemeId } from './account';

export type FeedbackTopic =
  | 'Title Request'
  | 'Playback Feedback'
  | 'Video Not Playing'
  | 'General Question';
export type FeedbackStatus = 'pending' | 'added';

export interface FeedbackSubmission {
  id: string;
  uid: string;
  name: string;
  email: string;
  topic: FeedbackTopic;
  message: string;
  status: FeedbackStatus;
  createdAtMs: number;
}

export type AdminCatalogSource = 'catalog' | 'custom';
export type AdminMediaType = 'movie' | 'tv';

export interface AdminCatalogItem {
  id: string;
  source: AdminCatalogSource;
  mediaType: AdminMediaType;
  tmdbId?: number;
  title: string;
  year: string;
  genre: string;
  overview: string;
  posterUrl: string;
  backdropUrl: string;
  streamUrl?: string;
  voteAverage: number;
  createdAtMs: number;
}

export interface AdminAuthStatus {
  configured: boolean;
  needsSetup: boolean;
}

export interface AdminUserSummary {
  id: string;
  username: string;
  displayName: string;
  accountType?: 'standard' | 'key';
  verified: boolean;
  suspended: boolean;
  day1Blessed?: boolean;
  winterBlessed?: boolean;
  lgbtqBlessed?: boolean;
  activeTheme?: AccountThemeId;
  watchlistCount: number;
  historyCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export type AnnouncementTone = 'info' | 'gold' | 'alert';

export interface SiteConfig {
  id: 'global';
  announcementEnabled: boolean;
  announcementTitle: string;
  announcementMessage: string;
  announcementTone: AnnouncementTone;
  announcementCtaLabel: string;
  announcementCtaUrl: string;
  announcementVersion: string;
  announcementStartsAtMs?: number;
  announcementEndsAtMs?: number;
  maintenanceMode: boolean;
  maintenanceTitle: string;
  maintenanceMessage: string;
  maintenanceEta: string;
  maintenanceStartsAtMs?: number;
  maintenanceEndsAtMs?: number;
  holidayThemeEnabled: boolean;
  requireAccessKey?: boolean;
  accessGateMessage?: string;
  introEnabled?: boolean;
  introVideoUrl?: string;
  introSkipAfterSeconds?: number;
  commentsEnabled?: boolean;
  watchTogetherEnabled?: boolean;
  referralsEnabled?: boolean;
  bodyCamsEnabled?: boolean;
  updatedAtMs: number;
}

export type LiveRoomSource = 'catalog' | 'custom';

export interface LiveRoomConfig {
  id: 'liveRoom';
  enabled: boolean;
  source: LiveRoomSource;
  mediaType: AdminMediaType;
  tmdbId: number;
  customId: string;
  title: string;
  year: string;
  overview: string;
  posterUrl: string;
  backdropUrl: string;
  startsAtMs: number;
  endsAtMs?: number;
  updatedAtMs: number;
}

export type LiveChannelKind = 'scheduled' | 'alwaysOn';

export interface MarathonFilm {
  tmdbId: number;
  title: string;
  year: string;
  overview: string;
  posterUrl: string;
  backdropUrl: string;
  /** Runtime in minutes (0 when unknown). */
  runtimeMinutes: number;
  releaseDate: string;
}

/** A movie marathon: an ordered list of films that autoplay back-to-back. */
export interface MovieMarathon {
  id: string;
  name: string;
  description: string;
  films: MarathonFilm[];
  enabled: boolean;
  sortOrder: number;
  updatedAtMs: number;
  /** Built-in film universes are defined in code and cannot be edited or deleted. */
  isDefault?: boolean;
}

/** Built-in 24/7 police channel content selector (derived live from the body cam feed). */
export type LiveChannelBodyCamFilter = 'all' | 'us' | 'uk' | 'pursuits';

export interface LiveChannelItem {
  id: string;
  source: LiveRoomSource;
  mediaType: AdminMediaType;
  tmdbId: number;
  customId: string;
  title: string;
  year: string;
  overview: string;
  posterUrl: string;
  backdropUrl: string;
  seasonNumber: number;
  episodeNumber: number;
  /** Nominal runtime in minutes used to schedule back-to-back playback. */
  durationMinutes: number;
}

export interface LiveChannel {
  id: string;
  name: string;
  tagline: string;
  kind: LiveChannelKind;
  enabled: boolean;
  items: LiveChannelItem[];
  /** Scheduled start time; for 24/7 channels an optional loop anchor (0 = shared epoch). */
  startsAtMs: number;
  endsAtMs?: number;
  sortOrder: number;
  updatedAtMs: number;
  /** Built-in channels are defined in code and cannot be edited or deleted. */
  isDefault?: boolean;
  /** When set, built-in channel plays the live body cam feed filtered by this selector. */
  bodyCamFilter?: LiveChannelBodyCamFilter;
}

export interface FeaturedFilmItem {
  id: string;
  mediaType: AdminMediaType;
  tmdbId: number;
  customId: string;
  title: string;
  year: string;
  overview: string;
  posterUrl: string;
  backdropUrl: string;
  voteAverage: number;
  spotlight: boolean;
  order: number;
  createdAtMs: number;
}

export type StreamReportStatus = 'open' | 'resolved';

export interface StreamReportItem {
  id: string;
  mediaType: AdminMediaType;
  tmdbId: number;
  customId: string;
  title: string;
  seasonNumber: number;
  episodeNumber: number;
  serverId: string;
  errorSummary: string;
  details: string;
  reporterUid: string;
  reporterName: string;
  status: StreamReportStatus;
  createdAtMs: number;
}

export interface MediaWatchStatItem {
  id: string;
  mediaType: AdminMediaType;
  tmdbId: number;
  customId: string;
  title: string;
  posterPath: string;
  backdropPath: string;
  releaseYear: string;
  voteAverage: number;
  watchCount: number;
  lastWatchedAtMs: number;
}

export interface ActiveViewerSession {
  sessionId: string;
  displayName: string;
  isAuthenticated: boolean;
  view: string;
  watchingTitle: string;
  mediaType: '' | 'movie' | 'tv';
  tmdbId: number;
  customId: string;
  partyCode: string;
  lastSeenMs: number;
}

export interface ActiveWatchPartyRoomSummary {
  code: string;
  mediaType: 'movie' | 'tv' | 'bodycam';
  tmdbId: number;
  videoId?: string;
  season: number;
  episode: number;
  title: string;
  hostName: string;
  memberCount: number;
  members: Array<{ id: string; displayName: string; isHost: boolean }>;
  isPlaying: boolean;
  playbackSeconds: number;
  lastActivityAtMs: number;
}

export interface AdminLiveTelemetryResponse {
  activeViewersCount: number;
  activeWatchingCount: number;
  activeViewers: ActiveViewerSession[];
  activeRooms: ActiveWatchPartyRoomSummary[];
  serverTimeMs: number;
}

export type MaintenanceSignupStatus = 'pending' | 'notified';

export interface MaintenanceSignupItem {
  id: string;
  email: string;
  status: MaintenanceSignupStatus;
  createdAtMs: number;
}

export interface TelemetrySnapshot {
  timestampMs: number;
  timeLabel: string;
  activeViewers: number;
  activeStreaming: number;
  activeRooms: number;
}

export interface BackupPlayerOverride {
  id: string;
  mediaType: AdminMediaType;
  tmdbId: number;
  seasonNumber: number;
  episodeNumber: number;
  title: string;
  posterPath: string;
  enabled: boolean;
  note: string;
  updatedAtMs: number;
}

export function buildBackupOverrideId(
  mediaType: AdminMediaType,
  tmdbId: number,
  seasonNumber = 0,
  episodeNumber = 0
): string {
  const safeTmdb = Math.max(1, Math.round(Number(tmdbId) || 0));
  if (mediaType === 'tv') {
    const safeS = Math.max(1, Math.round(Number(seasonNumber) || 1));
    const safeE = Math.max(0, Math.round(Number(episodeNumber) || 0));
    return safeE >= 1 ? `tv_${safeTmdb}_s${safeS}_e${safeE}` : `tv_${safeTmdb}_s${safeS}`;
  }
  return `movie_${safeTmdb}`;
}

export type DirectMessageCategory = 'stream_fixed' | 'request_added' | 'general';

export interface DirectMessageItem {
  id: string;
  recipientUid: string;
  senderRole: 'admin';
  subject: string;
  body: string;
  category: DirectMessageCategory;
  relatedTitle: string;
  read: boolean;
  createdAtMs: number;
}

export interface AdminSentMessageItem {
  id: string;
  recipientUid: string;
  recipientUsername: string;
  recipientDisplayName: string;
  subject: string;
  body: string;
  category: DirectMessageCategory;
  relatedTitle: string;
  createdAtMs: number;
}

export interface DmTemplate {
  id: string;
  label: string;
  category: DirectMessageCategory;
  buildSubject: (title?: string, episodeTag?: string) => string;
  buildBody: (title?: string, episodeTag?: string) => string;
}

export const DM_TEMPLATES: DmTemplate[] = [
  {
    id: 'stream_sorted',
    label: 'Stream Sorted',
    category: 'stream_fixed',
    buildSubject: (title) => (title ? `Stream sorted: ${title}` : 'Your stream report is sorted'),
    buildBody: (title) =>
      title
        ? `Hi there! Just letting you know that the stream you reported for "${title}" is now sorted. Give it a quick reload and enjoy watching.`
        : 'Hi there! Just letting you know that the stream issue you reported is now sorted. Give it a quick reload and enjoy watching.',
  },
  {
    id: 'episode_sorted',
    label: 'Episode Sorted',
    category: 'stream_fixed',
    buildSubject: (title, epTag) => {
      const target = [title, epTag].filter(Boolean).join(' ');
      return target ? `Episode sorted: ${target}` : 'Your episode report is sorted';
    },
    buildBody: (title, epTag) => {
      const target = [title ? `"${title}"` : '', epTag].filter(Boolean).join(' ');
      return target
        ? `Hi there! The playback issue with ${target} has been sorted. Reload the episode and it should play smoothly now.`
        : 'Hi there! The playback issue with the episode you reported has been sorted. Reload the episode and it should play smoothly now.';
    },
  },
  {
    id: 'request_added',
    label: 'Request Added',
    category: 'request_added',
    buildSubject: (title) => (title ? `Now available: ${title}` : 'Your title request is added'),
    buildBody: (title) =>
      title
        ? `Good news! Your requested title ("${title}") has been added and is ready to stream on LIDLFLIX. Enjoy!`
        : 'Good news! Your requested title has been added and is ready to stream on LIDLFLIX. Enjoy!',
  },
  {
    id: 'custom',
    label: 'Custom Message',
    category: 'general',
    buildSubject: () => '',
    buildBody: () => '',
  },
];

export type AccessKeyStatus = 'unused' | 'redeemed' | 'revoked';

export interface AccessKeyItem {
  id: string;
  status: AccessKeyStatus;
  durationHours: number;
  isLifetime: boolean;
  note: string;
  createdByUid: string;
  createdAtMs: number;
  redeemedByUid: string;
  redeemedByUsername: string;
  redeemedAtMs: number;
  expiresAtMs: number;
}

export interface UserAccessPass {
  uid: string;
  activeKeyId: string;
  isLifetime: boolean;
  durationHours: number;
  note: string;
  grantedByAdmin: boolean;
  revoked: boolean;
  activatedAtMs: number;
  expiresAtMs: number;
  updatedAtMs: number;
}

export interface AccessDurationPreset {
  id: string;
  label: string;
  durationHours: number;
  isLifetime: boolean;
}

export const ACCESS_DURATION_PRESETS: AccessDurationPreset[] = [
  { id: '24h', label: '24 Hours', durationHours: 24, isLifetime: false },
  { id: '7d', label: '7 Days', durationHours: 24 * 7, isLifetime: false },
  { id: '30d', label: '30 Days', durationHours: 24 * 30, isLifetime: false },
  { id: '90d', label: '90 Days', durationHours: 24 * 90, isLifetime: false },
  { id: '1y', label: '1 Year', durationHours: 24 * 365, isLifetime: false },
  { id: 'lifetime', label: 'Lifetime', durationHours: 0, isLifetime: true },
];

// ==========================================
// Admin Audit Log
// ==========================================

export interface AdminAuditLogEntry {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorName: string;
  action: string;
  targetType: string;
  targetId: string;
  targetLabel: string;
  detail: string;
  createdAtMs: number;
}

export type AuditTargetType =
  | 'general'
  | 'admin'
  | 'user'
  | 'catalog'
  | 'featured'
  | 'comment'
  | 'feedback'
  | 'report'
  | 'dm'
  | 'key'
  | 'pass'
  | 'site'
  | 'maintenance'
  | 'backup'
  | 'party';

export interface AdminAuditTargetInput {
  targetType?: AuditTargetType | string;
  targetId?: string;
  targetLabel?: string;
  detail?: string;
}

// ==========================================
// Catalog Link Health
// ==========================================

export type CatalogLinkStatus = 'reachable' | 'unreachable' | 'unchecked';

export interface CatalogLinkHealthItem {
  id: string;
  itemId: string;
  status: CatalogLinkStatus;
  checkedAtMs: number;
}

// ==========================================
// Comment Moderation
// ==========================================

export interface AdminModerationComment {
  id: string;
  targetKey: string;
  authorId: string;
  username: string;
  displayName: string;
  text: string;
  seasonNumber: number;
  episodeNumber: number;
  createdAtMs: number;
}

// ==========================================
// User 360 View
// ==========================================

export interface UserWatchHistoryItem {
  mediaId: string;
  tmdbId: number;
  mediaType: AdminMediaType;
  title: string;
  posterPath: string;
  seasonNumber: number;
  episodeNumber: number;
  episodeTitle: string;
  progressSeconds: number;
  durationSeconds: number;
  completed: boolean;
  lastWatchedAtMs: number;
}

export interface UserDmItem {
  id: string;
  subject: string;
  body: string;
  category: DirectMessageCategory;
  relatedTitle: string;
  read: boolean;
  createdAtMs: number;
}

export interface UserReferralSummary {
  totalWatchSeconds: number;
  windowStartedAtMs: number;
  generatedInWindow: number;
  totalGenerated: number;
  updatedAtMs: number;
}

export interface AdminUser360 {
  uid: string;
  pass: UserAccessPass | null;
  linkedKeys: AccessKeyItem[];
  history: UserWatchHistoryItem[];
  messages: UserDmItem[];
  referral: UserReferralSummary | null;
}


