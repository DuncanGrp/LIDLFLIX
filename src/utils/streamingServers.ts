import {
  buildCineSrcMovieUrl,
  buildCineSrcTvUrl,
  CineSrcEmbedOptions,
} from './cinesrc';

export interface StreamingServer {
  id: string;
  number: number;
  name: string;
  shortName: string;
  badge: string;
  description: string;
  isCineSrc: boolean;
  isSynchronized: boolean;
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
    shortName: 'Server 1',
    badge: 'Fast · Synced',
    description: 'Ultra fast streaming with synchronized LIDLFLIX controls & audio options.',
    isCineSrc: true,
    isSynchronized: true,
    buildMovieUrl: (tmdbId, opts) => buildCineSrcMovieUrl(tmdbId, opts),
    buildTvUrl: (tmdbId, s, e, opts) => buildCineSrcTvUrl(tmdbId, s, e, opts),
  },
];

export function getStreamingServerById(): StreamingServer {
  return STREAMING_SERVERS[0];
}
