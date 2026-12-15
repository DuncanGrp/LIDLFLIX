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
