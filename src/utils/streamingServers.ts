import {
  buildCineSrcMovieUrl,
  buildCineSrcTvUrl,
  CineSrcEmbedOptions,
} from './cinesrc';

export type StreamingServerId = 'cinesrc' | 'vidsrc_buzz';
export type ServerControlMode = 'synced' | 'shielded';

export interface StreamingServer {
  id: StreamingServerId;
  number: number;
  name: string;
  shortName: string;
  badge: string;
  description: string;
  controlMode: ServerControlMode;
  sandboxPolicy?: string;
  referrerPolicy: 'strict-origin-when-cross-origin' | 'no-referrer';
  buildMovieUrl: (
    tmdbId: number,
    options?: CineSrcEmbedOptions
  ) => string;
  buildTvUrl: (
    tmdbId: number,
    seasonNumber: number,
    episodeNumber: number,
    options?: CineSrcEmbedOptions
  ) => string;
}

export const STREAMING_SERVERS: StreamingServer[] = [
  {
    id: 'cinesrc',
    number: 1,
    name: 'Server 1 (CineSRC)',
    shortName: 'Server 1 · CineSRC',
    badge: 'Fast · Synced',
    description: 'Synchronized LIDLFLIX playback controls, resume tracking, and Watch Together.',
    controlMode: 'synced',
    sandboxPolicy: undefined,
    referrerPolicy: 'strict-origin-when-cross-origin',
    buildMovieUrl: (tmdbId, opts) => buildCineSrcMovieUrl(tmdbId, opts),
    buildTvUrl: (tmdbId, s, e, opts) => buildCineSrcTvUrl(tmdbId, s, e, opts),
  },
  {
    id: 'vidsrc_buzz',
    number: 2,
    name: 'Server 2 (VidSrc.buzz)',
    shortName: 'Server 2 · VidSrc.buzz',
    badge: 'Backup · Ad Shield',
    description: 'Sandboxed stream with LIDLFLIX popup and new-tab blocker active.',
    controlMode: 'shielded',
    sandboxPolicy: 'allow-scripts allow-same-origin allow-forms allow-presentation',
    referrerPolicy: 'no-referrer',
    buildMovieUrl: (tmdbId) => `https://vidsrc.buzz/embed/movie/${tmdbId}`,
    buildTvUrl: (tmdbId, s, e) =>
      `https://vidsrc.buzz/embed/tv/${tmdbId}/${Math.max(1, s)}/${Math.max(1, e)}`,
  },
];

export const DEFAULT_STREAMING_SERVER_ID: StreamingServerId = 'cinesrc';

export function getStreamingServerById(id?: string): StreamingServer {
  return STREAMING_SERVERS.find((server) => server.id === id) || STREAMING_SERVERS[0];
}
