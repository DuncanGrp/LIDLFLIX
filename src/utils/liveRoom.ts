import type { LiveRoomConfig } from '../types/admin';

export type LiveRoomStatus = 'off' | 'scheduled' | 'live' | 'ended';

export interface LiveRoomCountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalSeconds: number;
}

export function hasLiveRoomTarget(
  config: Pick<LiveRoomConfig, 'source' | 'tmdbId' | 'customId'>
): boolean {
  if (config.source === 'custom') return config.customId.trim().length > 0;
  return Number.isFinite(config.tmdbId) && config.tmdbId >= 1;
}

export function getLiveRoomStatus(config: LiveRoomConfig, nowMs: number): LiveRoomStatus {
  if (!config.enabled || !hasLiveRoomTarget(config) || !(config.startsAtMs > 0)) return 'off';
  if (nowMs < config.startsAtMs) return 'scheduled';
  if (config.endsAtMs && config.endsAtMs > config.startsAtMs && nowMs >= config.endsAtMs) {
    return 'ended';
  }
  return 'live';
}

/** Whole seconds elapsed since the scheduled start (never negative). */
export function getLiveElapsedSeconds(startsAtMs: number, nowMs: number): number {
  return Math.max(0, Math.floor((nowMs - startsAtMs) / 1000));
}

/** Splits a remaining millisecond span into padded countdown units (rounds up so zero only shows at start). */
export function splitCountdown(msRemaining: number): LiveRoomCountdownParts {
  const totalSeconds = Math.max(0, Math.ceil(msRemaining / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { days, hours, minutes, seconds, totalSeconds };
}

/** Formats a millisecond span as `X d HH:MM:SS` (or `HH:MM:SS` when under a day). */
export function formatCountdownClock(ms: number): string {
  const { days, hours, minutes, seconds } = splitCountdown(ms);
  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  return days > 0 ? `${days}d ${hh}:${mm}:${ss}` : `${hh}:${mm}:${ss}`;
}

/** Formats elapsed whole seconds as `HH:MM:SS` (hours can exceed 24). */
export function formatElapsedSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':');
}
