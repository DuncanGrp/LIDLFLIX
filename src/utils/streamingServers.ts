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
  isCineSrc?: boolean;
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
    badge: 'Default · Fast',
    description: 'Ultra fast streaming with synchronized LIDLFLIX controls & audio options.',
    isCineSrc: true,
    buildMovieUrl: (tmdbId, opts) => buildCineSrcMovieUrl(tmdbId, opts),
    buildTvUrl: (tmdbId, s, e, opts) => buildCineSrcTvUrl(tmdbId, s, e, opts),
  },
  {
    id: 'vidsrc-cc',
    number: 2,
    name: 'Server 2 (VidSrc CC)',
    shortName: 'Server 2',
    badge: 'Multi-Source HD',
    description: 'High definition multi-host player with embedded subtitles and stream mirrors.',
    buildMovieUrl: (tmdbId) => `https://vidsrc.cc/v2/embed/movie/${tmdbId}`,
    buildTvUrl: (tmdbId, s, e) =>
      `https://vidsrc.cc/v2/embed/tv/${tmdbId}/${Math.max(1, s)}/${Math.max(1, e)}`,
  },
  {
    id: 'multiembed',
    number: 3,
    name: 'Server 3 (MultiEmbed)',
    shortName: 'Server 3',
    badge: 'High Availability',
    description: 'Multi-provider fallback hub with multiple internal stream providers.',
    buildMovieUrl: (tmdbId) => `https://multiembed.mov/?video_id=${tmdbId}&tmdb=1`,
    buildTvUrl: (tmdbId, s, e) =>
      `https://multiembed.mov/?video_id=${tmdbId}&tmdb=1&s=${Math.max(1, s)}&e=${Math.max(1, e)}`,
  },
  {
    id: 'twoembed',
    number: 4,
    name: 'Server 4 (2Embed)',
    shortName: 'Server 4',
    badge: 'Fast Buffering',
    description: 'Low-latency global cloud player optimized for smooth playback.',
    buildMovieUrl: (tmdbId) => `https://www.2embed.cc/embed/${tmdbId}`,
    buildTvUrl: (tmdbId, s, e) =>
      `https://www.2embed.cc/embedtv/${tmdbId}&s=${Math.max(1, s)}&e=${Math.max(1, e)}`,
  },
  {
    id: 'autoembed',
    number: 5,
    name: 'Server 5 (AutoEmbed)',
    shortName: 'Server 5',
    badge: 'Global CDN',
    description: 'Automated mirror resolver with quick buffering and alternative streams.',
    buildMovieUrl: (tmdbId) => `https://player.autoembed.cc/embed/movie/${tmdbId}`,
    buildTvUrl: (tmdbId, s, e) =>
      `https://player.autoembed.cc/embed/tv/${tmdbId}/${Math.max(1, s)}/${Math.max(1, e)}`,
  },
  {
    id: 'smashystream',
    number: 6,
    name: 'Server 6 (SmashyStream)',
    shortName: 'Server 6',
    badge: 'Backup HD',
    description: 'Reliable backup mirror with integrated video quality and audio controls.',
    buildMovieUrl: (tmdbId) => `https://player.smashystream.com/movie/${tmdbId}`,
    buildTvUrl: (tmdbId, s, e) =>
      `https://player.smashystream.com/tv/${tmdbId}/${Math.max(1, s)}/${Math.max(1, e)}`,
  },
  {
    id: 'vidsrc-xyz',
    number: 7,
    name: 'Server 7 (VidSrc XYZ)',
    shortName: 'Server 7',
    badge: 'Alternative',
    description: 'Alternative VidSrc gateway for bypassing region restrictions or outages.',
    buildMovieUrl: (tmdbId) => `https://vidsrc.xyz/embed/movie?tmdb=${tmdbId}`,
    buildTvUrl: (tmdbId, s, e) =>
      `https://vidsrc.xyz/embed/tv?tmdb=${tmdbId}&season=${Math.max(1, s)}&episode=${Math.max(1, e)}`,
  },
  {
    id: 'embedsu',
    number: 8,
    name: 'Server 8 (Embed.su)',
    shortName: 'Server 8',
    badge: 'Fast Mirror',
    description: 'High-speed alternative embed server with fast initial chunk loading.',
    buildMovieUrl: (tmdbId) => `https://embed.su/embed/movie/${tmdbId}`,
    buildTvUrl: (tmdbId, s, e) =>
      `https://embed.su/embed/tv/${tmdbId}/${Math.max(1, s)}/${Math.max(1, e)}`,
  },
];

export function getStreamingServerById(id?: string): StreamingServer {
  const found = STREAMING_SERVERS.find((s) => s.id === id);
  return found || STREAMING_SERVERS[0];
}
