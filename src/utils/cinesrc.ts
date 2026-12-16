export const CINESRC_ORIGIN = 'https://cinesrc.st';

export type CineSrcEventType =
  | 'cinesrc:ready'
  | 'cinesrc:play'
  | 'cinesrc:pause'
  | 'cinesrc:timeupdate'
  | 'cinesrc:seeking'
  | 'cinesrc:seeked'
  | 'cinesrc:ended'
  | 'cinesrc:volumechange'
  | 'cinesrc:ratechange'
  | 'cinesrc:loadedmetadata'
  | 'cinesrc:nextepisode'
  | 'cinesrc:sourceused'
  | 'cinesrc:error'
  | 'cinesrc:response';

export interface CineSrcParsedEvent {
  type: CineSrcEventType;
  currentTime?: number;
  duration?: number;
  volume?: number;
  muted?: boolean;
  playbackRate?: number;
  season?: number;
  episode?: number;
  sourceId?: string;
  message?: string;
  command?: string;
  result?: unknown;
}

const KNOWN_CINESRC_EVENTS = new Set<CineSrcEventType>([
  'cinesrc:ready',
  'cinesrc:play',
  'cinesrc:pause',
  'cinesrc:timeupdate',
  'cinesrc:seeking',
  'cinesrc:seeked',
  'cinesrc:ended',
  'cinesrc:volumechange',
  'cinesrc:ratechange',
  'cinesrc:loadedmetadata',
  'cinesrc:nextepisode',
  'cinesrc:sourceused',
  'cinesrc:error',
  'cinesrc:response',
]);

export interface CineSrcEmbedOptions {
  startTimeSeconds?: number;
  preferredServerId?: string;
  accentHex?: string;
  subtitles?: string;
  subtitleLang?: string;
  audioLang?: string;
  muted?: boolean;
  autoSkip?: boolean;
}

function appendCommonEmbedParams(params: URLSearchParams, options?: CineSrcEmbedOptions): void {
  params.set('color', options?.accentHex || '#FFF000');
  if (options?.startTimeSeconds && options.startTimeSeconds > 5) {
    params.set('t', String(Math.floor(options.startTimeSeconds)));
    params.set('continueprompt', 'false');
  }
  if (options?.preferredServerId && options.preferredServerId !== 'auto') {
    params.set('prioritize', 'true');
    params.set('lastserver', options.preferredServerId);
  }
  if (options?.muted) {
    params.set('muted', 'true');
  }
  if (options?.autoSkip) {
    params.set('autoskip', 'true');
  }
  if (options?.subtitles === 'off') {
    params.set('subtitles', 'off');
  } else if (options?.subtitleLang && options.subtitleLang !== 'off') {
    params.set('subtitles', 'auto');
    if (options.subtitleLang !== 'auto') {
      params.set('subtitlelang', options.subtitleLang);
    }
  }
  if (options?.audioLang && options.audioLang !== 'default') {
    params.set('audio', options.audioLang);
    params.set('lang', options.audioLang);
  }
}

export function buildCineSrcMovieUrl(
  tmdbId: number,
  options?: CineSrcEmbedOptions
): string {
  const params = new URLSearchParams();
  appendCommonEmbedParams(params, options);
  return `${CINESRC_ORIGIN}/embed/movie/${tmdbId}?${params.toString()}`;
}

export function buildCineSrcTvUrl(
  tmdbId: number,
  seasonNumber: number,
  episodeNumber: number,
  options?: CineSrcEmbedOptions
): string {
  const params = new URLSearchParams();
  params.set('s', String(Math.max(1, seasonNumber)));
  params.set('e', String(Math.max(1, episodeNumber)));
  appendCommonEmbedParams(params, options);
  return `${CINESRC_ORIGIN}/embed/tv/${tmdbId}?${params.toString()}`;
}

export type CineSrcCommand =
  | 'play'
  | 'pause'
  | 'seek'
  | 'setVolume'
  | 'getVolume'
  | 'getDuration'
  | 'getCurrentTime'
  | 'setPlaybackRate'
  | 'getPlaybackRate';

export function sendCineSrcCommand(
  iframe: HTMLIFrameElement | null,
  command: CineSrcCommand,
  args: unknown[] = []
): void {
  if (!iframe?.contentWindow) return;
  try {
    iframe.contentWindow.postMessage(
      {
        type: 'cinesrc:command',
        command,
        args,
      },
      CINESRC_ORIGIN
    );
  } catch {
    // Ignore cross-window errors if iframe is unloading
  }
}

function toFiniteNumber(val: unknown): number | undefined {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

/**
 * Parses incoming window.postMessage payloads from CineSRC safely.
 * Caller MUST verify event.origin === CINESRC_ORIGIN before passing data.
 */
export function parseCineSrcMessage(event: MessageEvent): CineSrcParsedEvent | null {
  if (event.origin !== CINESRC_ORIGIN) return null;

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
  const rawType = typeof record.type === 'string' ? record.type : typeof record.event === 'string' ? record.event : '';
  if (!KNOWN_CINESRC_EVENTS.has(rawType as CineSrcEventType)) {
    return null;
  }

  const nested =
    record.data && typeof record.data === 'object'
      ? (record.data as Record<string, unknown>)
      : record;

  return {
    type: rawType as CineSrcEventType,
    currentTime: toFiniteNumber(nested.currentTime ?? nested.time ?? record.currentTime),
    duration: toFiniteNumber(nested.duration ?? record.duration),
    volume: toFiniteNumber(nested.volume ?? record.volume),
    muted: typeof (nested.muted ?? record.muted) === 'boolean' ? Boolean(nested.muted ?? record.muted) : undefined,
    playbackRate: toFiniteNumber(nested.playbackRate ?? record.playbackRate),
    season: toFiniteNumber(nested.season ?? nested.s ?? record.season),
    episode: toFiniteNumber(nested.episode ?? nested.e ?? record.episode),
    sourceId:
      typeof (nested.sourceId ?? record.sourceId) === 'string'
        ? String(nested.sourceId ?? record.sourceId)
        : undefined,
    message:
      typeof (nested.message ?? nested.error ?? record.message) === 'string'
        ? String(nested.message ?? nested.error ?? record.message)
        : undefined,
    command: typeof record.command === 'string' ? record.command : undefined,
    result: record.result,
  };
}
