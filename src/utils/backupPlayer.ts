export const EMBEDMASTER_ORIGIN = 'https://embedmaster.link';

export type BackupPlayerEventType =
  | 'ready'
  | 'play'
  | 'pause'
  | 'timeupdate'
  | 'duration'
  | 'seeked'
  | 'ended'
  | 'volumechange'
  | 'ratechange'
  | 'error';

export interface BackupPlayerParsedEvent {
  type: BackupPlayerEventType;
  currentTime?: number;
  duration?: number;
  volume?: number; // Normalized 0..1
  muted?: boolean;
  playbackRate?: number;
  message?: string;
}

export type BackupPlayerCommand =
  | 'play'
  | 'pause'
  | 'seek'
  | 'volume'
  | 'mute'
  | 'unmute'
  | 'speed'
  | 'fullscreen';

function toFiniteSeconds(val: unknown): number | undefined {
  if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
    return val;
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return undefined;
    const direct = Number(trimmed);
    if (Number.isFinite(direct) && direct >= 0) return direct;
    // Handle HH:MM:SS or MM:SS strings if emitted by PlayerJS
    const parts = trimmed.split(':').map((p) => Number(p));
    if (parts.length >= 2 && parts.length <= 3 && parts.every((n) => Number.isFinite(n) && n >= 0)) {
      if (parts.length === 2) return parts[0] * 60 + parts[1];
      return parts[0] * 3600 + parts[1] * 60 + parts[2];
    }
  }
  return undefined;
}

function normalizeVolume(val: unknown): number | undefined {
  if (val === undefined || val === null) return undefined;
  const num = Number(val);
  if (!Number.isFinite(num)) return undefined;
  // EmbedMaster / PlayerJS emit 0..100; normalize to 0..1
  if (num > 1) {
    return Math.min(1, Math.max(0, num / 100));
  }
  return Math.min(1, Math.max(0, num));
}

/**
 * Sends a playback command to the resolved EmbedMaster iframe strictly targeting its verified origin.
 */
export function sendBackupPlayerCommand(
  iframe: HTMLIFrameElement | null,
  targetOrigin: string,
  command: BackupPlayerCommand,
  value?: number
): void {
  if (!iframe?.contentWindow || !targetOrigin) return;
  if (!/^https:\/\//.test(targetOrigin)) return;

  let payloadValue: number | undefined = value;
  if (command === 'seek' && typeof value === 'number' && Number.isFinite(value)) {
    payloadValue = Math.max(0, Math.floor(value));
  } else if (command === 'volume' && typeof value === 'number' && Number.isFinite(value)) {
    const clamped = Math.min(1, Math.max(0, value));
    payloadValue = Math.round(clamped * 100);
  }

  try {
    iframe.contentWindow.postMessage(
      payloadValue !== undefined
        ? { source: 'embedmaster_player_command', command, value: payloadValue }
        : { source: 'embedmaster_player_command', command },
      targetOrigin
    );
  } catch {
    // Ignore cross-window errors when iframe is unloading
  }
}

/**
 * Safely parses incoming window.postMessage payloads from the EmbedMaster / PlayerJS player.
 * Caller MUST supply the exact resolved origin so untrusted origins are ignored.
 */
export function parseBackupPlayerMessage(
  event: MessageEvent,
  expectedOrigin: string
): BackupPlayerParsedEvent | null {
  if (!expectedOrigin || event.origin !== expectedOrigin) return null;

  let raw = event.data;
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!raw || typeof raw !== 'object') return null;

  const record = raw as Record<string, unknown>;
  if (record.source && record.source !== 'embedmaster_player') {
    return null;
  }

  const rawEvent =
    typeof record.event === 'string'
      ? record.event.trim().toLowerCase()
      : typeof record.type === 'string'
        ? record.type.trim().toLowerCase()
        : '';
  if (!rawEvent) return null;

  const info = record.info;
  const infoObj =
    info && typeof info === 'object' ? (info as Record<string, unknown>) : null;

  switch (rawEvent) {
    case 'init':
    case 'ready':
    case 'ui':
    case 'loaded':
      return { type: 'ready' };

    case 'play':
    case 'start':
    case 'playing':
      return {
        type: 'play',
        currentTime: toFiniteSeconds(infoObj?.time ?? infoObj?.currentTime ?? info),
        duration: toFiniteSeconds(infoObj?.duration ?? record.duration),
      };

    case 'pause':
    case 'paused':
      return {
        type: 'pause',
        currentTime: toFiniteSeconds(infoObj?.time ?? infoObj?.currentTime ?? info),
        duration: toFiniteSeconds(infoObj?.duration ?? record.duration),
      };

    case 'time':
    case 'timeupdate':
    case 'progress':
      return {
        type: 'timeupdate',
        currentTime: toFiniteSeconds(infoObj?.time ?? infoObj?.currentTime ?? record.time ?? info),
        duration: toFiniteSeconds(infoObj?.duration ?? record.duration),
      };

    case 'duration':
    case 'loadedmetadata':
    case 'loadeddata':
      return {
        type: 'duration',
        duration: toFiniteSeconds(infoObj?.duration ?? record.duration ?? info),
      };

    case 'seek':
    case 'userseek':
    case 'seeked':
      return {
        type: 'seeked',
        currentTime: toFiniteSeconds(infoObj?.time ?? infoObj?.currentTime ?? record.time ?? info),
        duration: toFiniteSeconds(infoObj?.duration ?? record.duration),
      };

    case 'end':
    case 'ended':
    case 'finish':
      return { type: 'ended' };

    case 'mute':
      return { type: 'volumechange', muted: true };

    case 'unmute':
      return { type: 'volumechange', muted: false };

    case 'volume':
    case 'volumechange': {
      const vol = normalizeVolume(infoObj?.volume ?? record.volume ?? info);
      const muted =
        typeof infoObj?.muted === 'boolean'
          ? infoObj.muted
          : typeof vol === 'number'
            ? vol === 0
            : undefined;
      return { type: 'volumechange', volume: vol, muted };
    }

    case 'speed':
    case 'ratechange': {
      const rawRate = Number(infoObj?.speed ?? infoObj?.playbackRate ?? record.speed ?? info);
      return Number.isFinite(rawRate) && rawRate > 0
        ? { type: 'ratechange', playbackRate: rawRate }
        : null;
    }

    case 'error':
      return {
        type: 'error',
        message:
          typeof info === 'string'
            ? info
            : typeof infoObj?.message === 'string'
              ? infoObj.message
              : 'The video stream reported an error. Please reload or report it.',
      };

    default:
      return null;
  }
}
