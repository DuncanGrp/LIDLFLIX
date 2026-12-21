export type BodyCamIncidentType =
  | 'Traffic Stop'
  | 'Pursuit'
  | 'Arrest'
  | 'DUI'
  | 'Welfare Check'
  | 'Critical Incident'
  | 'Domestic'
  | 'Standoff'
  | 'K-9 / Search'
  | 'Other';

export const BODYCAM_INCIDENT_TYPES: readonly BodyCamIncidentType[] = [
  'Traffic Stop',
  'Pursuit',
  'Arrest',
  'DUI',
  'Welfare Check',
  'Critical Incident',
  'Domestic',
  'Standoff',
  'K-9 / Search',
  'Other',
] as const;

export type BodyCamRegion = 'US' | 'UK';

export interface BodyCamChannel {
  id: string; // YouTube Channel ID (UC...)
  name: string;
  handle: string;
  enabled: boolean;
  defaultDiscretion: boolean;
  region?: BodyCamRegion;
  isDefault?: boolean;
  updatedAtMs?: number;
}

export interface BodyCamOverride {
  videoId: string; // 11-char YouTube Video ID
  discretionRequired: boolean;
  discretionReason: string;
  agency: string;
  city: string;
  incidentType: BodyCamIncidentType | '';
  hidden: boolean;
  updatedAtMs?: number;
}

export interface BodyCamVideo {
  videoId: string;
  channelId: string;
  channelName: string;
  region?: BodyCamRegion;
  title: string;
  description: string;
  publishedAt: string;
  publishedAtMs: number;
  thumbnailUrl: string;
  watchUrl: string;
  agency: string;
  city: string;
  incidentType: BodyCamIncidentType;
  discretionRequired: boolean;
  discretionReason: string;
  hidden?: boolean;
  hasOverride?: boolean;
}

export interface BodyCamFeedResponse {
  videos: BodyCamVideo[];
  channelsQueried: string[];
  failedChannels: string[];
  fetchedAtMs: number;
  stale: boolean;
}

export const DEFAULT_US_BODYCAM_CHANNELS: readonly BodyCamChannel[] = [
  {
    id: 'UCCKkuXux09y-TCg-BQxCjNA',
    name: 'Code Blue Cam',
    handle: '@CodeBlueCam',
    enabled: true,
    defaultDiscretion: false,
    region: 'US',
    isDefault: true,
  },
  {
    id: 'UCXMYxKMh3prxnM_4kYZuB3g',
    name: 'PoliceActivity',
    handle: '@PoliceActivity',
    enabled: true,
    defaultDiscretion: true,
    region: 'US',
    isDefault: true,
  },
  {
    id: 'UCazRf1jcMNZEL1MS5i_rWQQ',
    name: 'Midwest Safety',
    handle: '@MidwestSafety',
    enabled: true,
    defaultDiscretion: false,
    region: 'US',
    isDefault: true,
  },
  {
    id: 'UCBp67ylEHji0O8IBL0bQI7A',
    name: 'Real World Police',
    handle: '@RealWorldPolice',
    enabled: true,
    defaultDiscretion: false,
    region: 'US',
    isDefault: true,
  },
] as const;

export const DEFAULT_UK_BODYCAM_CHANNELS: readonly BodyCamChannel[] = [
  {
    id: 'UCcjq_zNPiCrXc94clo3C7Lg',
    name: 'Police Interceptors',
    handle: '@PoliceInterceptorsYT',
    enabled: true,
    defaultDiscretion: false,
    region: 'UK',
    isDefault: true,
  },
  {
    id: 'UCPxV0K6FofzdAO5yUEBe8Jg',
    name: 'Blue Light · Traffic Cops',
    handle: '@_bluelight',
    enabled: true,
    defaultDiscretion: false,
    region: 'UK',
    isDefault: true,
  },
  {
    id: 'UC6YvOY5Q4gaK4z9vBgFRDRQ',
    name: 'Road Wars & Stop Search',
    handle: '@rezistudios',
    enabled: true,
    defaultDiscretion: false,
    region: 'UK',
    isDefault: true,
  },
  {
    id: 'UCMbAYTio2anP1p6qAwvmJvQ',
    name: 'Road Wars & Car Wars',
    handle: '@BritishCrimeShows',
    enabled: true,
    defaultDiscretion: false,
    region: 'UK',
    isDefault: true,
  },
] as const;

export const DEFAULT_BODYCAM_CHANNELS: readonly BodyCamChannel[] = [
  ...DEFAULT_US_BODYCAM_CHANNELS,
  ...DEFAULT_UK_BODYCAM_CHANNELS,
] as const;

export const UK_BODYCAM_CHANNEL_IDS = new Set<string>(
  DEFAULT_UK_BODYCAM_CHANNELS.map((c) => c.id)
);

const UK_CHANNEL_TEXT_HINT =
  /\b(uk\s+police|british\s+(?:police|crime|cops)|road\s+wars|car\s+wars|police\s+interceptors|traffic\s+cops|motorway\s+cops|blue\s+light|met\s+police|essex\s+police|northumbria\s+police|yorkshire\s+police|manchester\s+police|police\s+scotland|psni|stop\s+search|crimewatch\s+uk)\b/i;

export function resolveBodyCamChannelRegion(channel: {
  id: string;
  name?: string;
  handle?: string;
  region?: BodyCamRegion;
}): BodyCamRegion {
  if (channel.region === 'UK' || channel.region === 'US') {
    return channel.region;
  }
  if (UK_BODYCAM_CHANNEL_IDS.has(channel.id)) {
    return 'UK';
  }
  const combined = `${channel.name || ''} ${channel.handle || ''}`;
  if (UK_CHANNEL_TEXT_HINT.test(combined)) {
    return 'UK';
  }
  return 'US';
}

export const YOUTUBE_CHANNEL_ID_REGEX = /^UC[a-zA-Z0-9_-]{22}$/;
export const YOUTUBE_VIDEO_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;
