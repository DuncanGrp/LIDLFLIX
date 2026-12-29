import type {
  LiveChannel,
  LiveChannelBodyCamFilter,
  LiveChannelItem,
  LiveRoomConfig,
} from '../types/admin';
import type { BodyCamVideo } from '../types/bodycam';
import type { LiveRoomStatus } from './liveRoom';

/** Shared wall-clock epoch used to rotate built-in 24/7 police channels. */
export const LIVE_CHANNEL_SLOT_EPOCH_MS = Date.UTC(2025, 0, 1, 0, 0, 0);
export const POLICE_LIVE_SLOT_MS = 20 * 60 * 1000;
export const DEFAULT_MOVIE_DURATION_MINUTES = 110;
export const DEFAULT_TV_DURATION_MINUTES = 45;
export const MAX_LIVE_CHANNEL_ITEMS = 60;

function defaultPoliceChannel(
  id: string,
  name: string,
  tagline: string,
  bodyCamFilter: LiveChannelBodyCamFilter,
  sortOrder: number
): LiveChannel {
  return {
    id,
    name,
    tagline,
    kind: 'alwaysOn',
    enabled: true,
    items: [],
    startsAtMs: 0,
    sortOrder,
    updatedAtMs: 0,
    isDefault: true,
    bodyCamFilter,
  };
}

/** Preloaded 24/7 police channels that work out of the box. */
export const DEFAULT_LIVE_CHANNELS: readonly LiveChannel[] = [
  defaultPoliceChannel(
    'police-247',
    'Police Body Cams 24/7',
    'Non-stop body cam footage from US & UK police channels.',
    'all',
    10
  ),
  defaultPoliceChannel(
    'police-uk-247',
    'UK Police Shows 24/7',
    'Police Interceptors, Traffic Cops and Road Wars around the clock.',
    'uk',
    20
  ),
  defaultPoliceChannel(
    'police-us-247',
    'US Police Activity 24/7',
    'Code Blue Cam, Real World Police, Midwest Safety and more.',
    'us',
    30
  ),
  defaultPoliceChannel(
    'police-pursuits-247',
    'Pursuits & Traffic Stops 24/7',
    'High-speed pursuits, traffic stops, DUIs and standoffs on repeat.',
    'pursuits',
    40
  ),
];

export function getLiveChannelItemDurationMinutes(item: LiveChannelItem): number {
  const raw = Number(item.durationMinutes);
  if (Number.isFinite(raw) && raw >= 1) return Math.min(1440, Math.round(raw));
  return item.mediaType === 'tv' ? DEFAULT_TV_DURATION_MINUTES : DEFAULT_MOVIE_DURATION_MINUTES;
}

export function getLiveChannelItemDurationMs(item: LiveChannelItem): number {
  return getLiveChannelItemDurationMinutes(item) * 60 * 1000;
}

export function getLiveChannelTotalDurationMs(channel: LiveChannel): number {
  let total = 0;
  for (const item of channel.items) {
    total += getLiveChannelItemDurationMs(item);
  }
  return total;
}

export function getLiveChannelTotalDurationMinutes(channel: LiveChannel): number {
  let total = 0;
  for (const item of channel.items) {
    total += getLiveChannelItemDurationMinutes(item);
  }
  return total;
}

export function getLiveChannelStatus(channel: LiveChannel, nowMs: number): LiveRoomStatus {
  if (!channel.enabled) return 'off';
  if (channel.kind === 'alwaysOn') {
    return channel.items.length > 0 || channel.bodyCamFilter ? 'live' : 'off';
  }
  if (channel.items.length === 0 || !(channel.startsAtMs > 0)) return 'off';
  if (nowMs < channel.startsAtMs) return 'scheduled';
  if (channel.endsAtMs && channel.endsAtMs > channel.startsAtMs) {
    return nowMs >= channel.endsAtMs ? 'ended' : 'live';
  }
  const totalMs = getLiveChannelTotalDurationMs(channel);
  if (totalMs > 0 && nowMs >= channel.startsAtMs + totalMs) return 'ended';
  return 'live';
}

export interface LiveChannelPlaybackPosition {
  item: LiveChannelItem;
  itemIndex: number;
  itemStartsAtMs: number;
  itemEndsAtMs: number;
  elapsedInItemSeconds: number;
  totalDurationMs: number;
  cycle: number;
  channelEndsAtMs?: number;
}

/**
 * Resolves which playlist item is on air right now and when its current
 * wall-clock occurrence started. Scheduled channels play items back-to-back
 * (looping until their end time); 24/7 channels loop forever.
 */
export function resolveLiveChannelPlayback(
  channel: LiveChannel,
  nowMs: number
): LiveChannelPlaybackPosition | null {
  if (getLiveChannelStatus(channel, nowMs) !== 'live') return null;
  if (channel.items.length === 0) return null;
  const totalDurationMs = getLiveChannelTotalDurationMs(channel);
  if (!(totalDurationMs > 0)) return null;

  let anchorMs: number;
  if (channel.kind === 'alwaysOn') {
    anchorMs =
      channel.startsAtMs > 0 && channel.startsAtMs <= nowMs
        ? channel.startsAtMs
        : LIVE_CHANNEL_SLOT_EPOCH_MS;
  } else {
    anchorMs = channel.startsAtMs;
  }

  const elapsedMs = Math.max(0, nowMs - anchorMs);
  const cycle = Math.floor(elapsedMs / totalDurationMs);
  const inCycleMs = elapsedMs - cycle * totalDurationMs;
  const cycleStartMs = anchorMs + cycle * totalDurationMs;

  let cursorMs = 0;
  for (let i = 0; i < channel.items.length; i++) {
    const item = channel.items[i];
    const durationMs = getLiveChannelItemDurationMs(item);
    const isLast = i === channel.items.length - 1;
    if (inCycleMs < cursorMs + durationMs || isLast) {
      const offsetMs = Math.max(0, inCycleMs - cursorMs);
      const itemStartsAtMs = cycleStartMs + cursorMs;
      return {
        item,
        itemIndex: i,
        itemStartsAtMs,
        itemEndsAtMs: itemStartsAtMs + durationMs,
        elapsedInItemSeconds: Math.floor(offsetMs / 1000),
        totalDurationMs,
        cycle,
        channelEndsAtMs:
          channel.endsAtMs && channel.endsAtMs > channel.startsAtMs
            ? channel.endsAtMs
            : undefined,
      };
    }
    cursorMs += durationMs;
  }
  return null;
}

export function buildLegacyLiveChannel(liveRoom: LiveRoomConfig): LiveChannel | null {
  if (!liveRoom.enabled) return null;
  const hasTarget =
    liveRoom.source === 'custom' ? liveRoom.customId.trim().length > 0 : liveRoom.tmdbId >= 1;
  if (!hasTarget || !(liveRoom.startsAtMs > 0)) return null;
  const boundedDuration =
    liveRoom.endsAtMs && liveRoom.endsAtMs > liveRoom.startsAtMs
      ? Math.max(1, Math.ceil((liveRoom.endsAtMs - liveRoom.startsAtMs) / 60000))
      : 24 * 60;
  return {
    id: 'movie-room',
    name: 'Movie Room',
    tagline: liveRoom.title
      ? `Public live screening of ${liveRoom.title}`
      : 'Public live screening',
    kind: 'scheduled',
    enabled: true,
    items: [
      {
        id: 'movie-room-item',
        source: liveRoom.source,
        mediaType: liveRoom.mediaType,
        tmdbId: liveRoom.tmdbId,
        customId: liveRoom.customId,
        title: liveRoom.title,
        year: liveRoom.year,
        overview: liveRoom.overview,
        posterUrl: liveRoom.posterUrl,
        backdropUrl: liveRoom.backdropUrl,
        seasonNumber: 1,
        episodeNumber: 1,
        durationMinutes: boundedDuration,
      },
    ],
    startsAtMs: liveRoom.startsAtMs,
    endsAtMs: liveRoom.endsAtMs,
    sortOrder: 0,
    updatedAtMs: liveRoom.updatedAtMs,
  };
}

export function sortLiveChannels(channels: LiveChannel[]): LiveChannel[] {
  return [...channels].sort((a, b) => {
    const aDefault = a.isDefault ? 1 : 0;
    const bDefault = b.isDefault ? 1 : 0;
    if (aDefault !== bDefault) return aDefault - bDefault;
    if (a.kind !== b.kind) return a.kind === 'scheduled' ? -1 : 1;
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.name.localeCompare(b.name);
  });
}

/** Merges built-in 24/7 police channels, admin-created channels and any legacy movie room. */
export function mergeLiveChannels(
  customChannels: LiveChannel[],
  liveRoom: LiveRoomConfig
): LiveChannel[] {
  const byId = new Map<string, LiveChannel>();
  for (const def of DEFAULT_LIVE_CHANNELS) {
    byId.set(def.id, { ...def });
  }
  for (const channel of customChannels) {
    byId.set(channel.id, channel);
  }
  const legacy = buildLegacyLiveChannel(liveRoom);
  if (legacy && !byId.has(legacy.id)) {
    byId.set(legacy.id, legacy);
  }
  return sortLiveChannels(Array.from(byId.values()));
}

/** Picks the channel shown first on the Live page. */
export function pickDefaultLiveChannel(
  channels: LiveChannel[],
  nowMs: number
): LiveChannel | null {
  const enabled = channels.filter((c) => c.enabled);
  if (enabled.length === 0) return null;
  const liveScheduled = enabled.find(
    (c) => !c.isDefault && c.kind === 'scheduled' && getLiveChannelStatus(c, nowMs) === 'live'
  );
  if (liveScheduled) return liveScheduled;
  const upcoming = enabled.find(
    (c) => !c.isDefault && c.kind === 'scheduled' && getLiveChannelStatus(c, nowMs) === 'scheduled'
  );
  if (upcoming) return upcoming;
  const customAlwaysOn = enabled.find(
    (c) => !c.isDefault && c.kind === 'alwaysOn' && c.items.length > 0
  );
  if (customAlwaysOn) return customAlwaysOn;
  return enabled.find((c) => c.isDefault) ?? enabled[0];
}

const PURSUIT_INCIDENT_TYPES = new Set(['Pursuit', 'Traffic Stop', 'DUI', 'Standoff', 'K-9 / Search']);

/** Orders and filters the public body cam feed for a built-in 24/7 police channel. */
export function filterBodyCamVideosForLive(
  videos: BodyCamVideo[],
  filter?: LiveChannelBodyCamFilter
): BodyCamVideo[] {
  const sorted = [...videos].sort(
    (a, b) => b.publishedAtMs - a.publishedAtMs || a.videoId.localeCompare(b.videoId)
  );
  if (!filter || filter === 'all') return sorted;
  const filtered =
    filter === 'us'
      ? sorted.filter((v) => (v.region || 'US') === 'US')
      : filter === 'uk'
        ? sorted.filter((v) => (v.region || 'US') === 'UK')
        : sorted.filter((v) => PURSUIT_INCIDENT_TYPES.has(v.incidentType));
  return filtered.length > 0 ? filtered : sorted;
}

/** Deterministic active clip index for a built-in 24/7 police channel. */
export function getPoliceChannelWallClockPlacement(
  videoCount: number,
  nowMs: number
): { index: number; slotStartMs: number; offsetSeconds: number } {
  if (videoCount <= 0) return { index: 0, slotStartMs: nowMs, offsetSeconds: 0 };
  const elapsed = Math.max(0, nowMs - LIVE_CHANNEL_SLOT_EPOCH_MS);
  const slotNumber = Math.floor(elapsed / POLICE_LIVE_SLOT_MS);
  const offsetMs = elapsed - slotNumber * POLICE_LIVE_SLOT_MS;
  return {
    index: slotNumber % videoCount,
    slotStartMs: LIVE_CHANNEL_SLOT_EPOCH_MS + slotNumber * POLICE_LIVE_SLOT_MS,
    offsetSeconds: Math.floor(offsetMs / 1000),
  };
}

export function getLiveChannelArtwork(channel: LiveChannel): string {
  const first = channel.items[0];
  return first ? first.backdropUrl || first.posterUrl || '' : '';
}

export function formatRuntimeMinutes(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  if (hours <= 0) return `${minutes}m`;
  return `${hours}h ${String(minutes).padStart(2, '0')}m`;
}
