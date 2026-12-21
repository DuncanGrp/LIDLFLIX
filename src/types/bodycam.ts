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

export interface BodyCamChannel {
  id: string; // YouTube Channel ID (UC...)
  name: string;
  handle: string;
  enabled: boolean;
  defaultDiscretion: boolean;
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

export const DEFAULT_BODYCAM_CHANNELS: readonly BodyCamChannel[] = [
  {
    id: 'UCCKkuXux09y-TCg-BQxCjNA',
    name: 'Code Blue Cam',
    handle: '@CodeBlueCam',
    enabled: true,
    defaultDiscretion: false,
    isDefault: true,
  },
  {
    id: 'UCXMYxKMh3prxnM_4kYZuB3g',
    name: 'PoliceActivity',
    handle: '@PoliceActivity',
    enabled: true,
    defaultDiscretion: true,
    isDefault: true,
  },
  {
    id: 'UCazRf1jcMNZEL1MS5i_rWQQ',
    name: 'Midwest Safety',
    handle: '@MidwestSafety',
    enabled: true,
    defaultDiscretion: false,
    isDefault: true,
  },
  {
    id: 'UCBp67ylEHji0O8IBL0bQI7A',
    name: 'Real World Police',
    handle: '@RealWorldPolice',
    enabled: true,
    defaultDiscretion: false,
    isDefault: true,
  },
] as const;

export const YOUTUBE_CHANNEL_ID_REGEX = /^UC[a-zA-Z0-9_-]{22}$/;
export const YOUTUBE_VIDEO_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;
