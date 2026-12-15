import { CineSrcEmbedOptions } from './cinesrc';

export const VIDSRC_BUZZ_ORIGIN = 'https://vidsrc.buzz';

const SUBTITLE_ISO_MAP: Record<string, string> = {
  auto: 'en',
  english: 'en',
  spanish: 'es',
  french: 'fr',
  german: 'de',
  japanese: 'ja',
  korean: 'ko',
  portuguese: 'pt',
  italian: 'it',
  arabic: 'ar',
};

function appendVidSrcParams(params: URLSearchParams, options?: CineSrcEmbedOptions): void {
  params.set('autoplay', '1');
  if (options?.subtitleLang && options.subtitleLang !== 'off') {
    const code = SUBTITLE_ISO_MAP[options.subtitleLang.toLowerCase()];
    if (code) {
      params.set('sub.lang', code);
    }
  }
}

export function buildVidSrcMovieUrl(
  tmdbId: number,
  options?: CineSrcEmbedOptions
): string {
  const params = new URLSearchParams();
  appendVidSrcParams(params, options);
  return `${VIDSRC_BUZZ_ORIGIN}/embed/movie/${tmdbId}?${params.toString()}`;
}

export function buildVidSrcTvUrl(
  tmdbId: number,
  seasonNumber: number,
  episodeNumber: number,
  options?: CineSrcEmbedOptions
): string {
  const params = new URLSearchParams();
  appendVidSrcParams(params, options);
  return `${VIDSRC_BUZZ_ORIGIN}/embed/tv/${tmdbId}/${Math.max(1, seasonNumber)}/${Math.max(
    1,
    episodeNumber
  )}?${params.toString()}`;
}

export type VidSrcCommand = 'play' | 'pause' | 'seek' | 'setVolume' | 'setPlaybackRate';

export function sendVidSrcCommand(
  iframe: HTMLIFrameElement | null,
  command: VidSrcCommand,
  args: unknown[] = []
): void {
  if (!iframe?.contentWindow) return;
  try {
    const win = iframe.contentWindow;
    // Dispatch common player postMessage formats supported across VidSrc/JW/Plyr/PlayerJS embeds
    win.postMessage({ type: command, command, args }, VIDSRC_BUZZ_ORIGIN);
    win.postMessage({ event: command, data: args[0] }, VIDSRC_BUZZ_ORIGIN);
    if (command === 'seek' && typeof args[0] === 'number') {
      win.postMessage({ method: 'seek', value: args[0] }, VIDSRC_BUZZ_ORIGIN);
    } else if (command === 'setVolume' && typeof args[0] === 'number') {
      win.postMessage({ method: 'setVolume', value: args[0] }, VIDSRC_BUZZ_ORIGIN);
    } else if (command === 'play' || command === 'pause') {
      win.postMessage({ method: command }, VIDSRC_BUZZ_ORIGIN);
    }
  } catch {
    // Ignore cross-window errors if iframe is unloading
  }
}

export interface VidSrcParsedEvent {
  type: 'play' | 'pause' | 'timeupdate' | 'volumechange' | 'ended';
  currentTime?: number;
  duration?: number;
  volume?: number;
  muted?: boolean;
}

function toFiniteNumber(val: unknown): number | undefined {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

export function parseVidSrcMessage(event: MessageEvent): VidSrcParsedEvent | null {
  if (event.origin !== VIDSRC_BUZZ_ORIGIN) return null;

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
  const nested =
    record.data && typeof record.data === 'object'
      ? (record.data as Record<string, unknown>)
      : record;

  const rawEvent = String(
    nested.event ?? record.event ?? record.type ?? ''
  ).toLowerCase();

  if (rawEvent === 'play' || rawEvent === 'playing') {
    return {
      type: 'play',
      currentTime: toFiniteNumber(nested.currentTime ?? nested.time ?? record.currentTime),
      duration: toFiniteNumber(nested.duration ?? record.duration),
    };
  }
  if (rawEvent === 'pause' || rawEvent === 'paused') {
    return {
      type: 'pause',
      currentTime: toFiniteNumber(nested.currentTime ?? nested.time ?? record.currentTime),
      duration: toFiniteNumber(nested.duration ?? record.duration),
    };
  }
  if (rawEvent === 'timeupdate' || rawEvent === 'time' || record.type === 'PLAYER_EVENT') {
    return {
      type: 'timeupdate',
      currentTime: toFiniteNumber(nested.currentTime ?? nested.time ?? record.currentTime),
      duration: toFiniteNumber(nested.duration ?? record.duration),
    };
  }
  if (rawEvent === 'volumechange') {
    return {
      type: 'volumechange',
      volume: toFiniteNumber(nested.volume ?? record.volume),
      muted:
        typeof (nested.muted ?? record.muted) === 'boolean'
          ? Boolean(nested.muted ?? record.muted)
          : undefined,
    };
  }
  if (rawEvent === 'ended' || rawEvent === 'complete') {
    return { type: 'ended' };
  }

  return null;
}
