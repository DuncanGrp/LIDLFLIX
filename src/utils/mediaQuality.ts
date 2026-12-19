import type { MediaKind, TmdbMovieDetails } from '../types/tmdb';

export type MediaQuality = 'HD' | 'CAM';

const DAY_MS = 24 * 60 * 60 * 1000;
const RECENT_MOVIE_WINDOW_DAYS = 120;
const PREFERRED_REGIONS = new Set(['US', 'GB', 'CA', 'AU', 'DE', 'FR']);

function hasAnyWatchProvider(
  watchProviders: TmdbMovieDetails['watch/providers'] | undefined
): boolean {
  const results = watchProviders?.results;
  if (!results || typeof results !== 'object') return false;
  for (const entry of Object.values(results)) {
    if (!entry || typeof entry !== 'object') continue;
    if (
      (Array.isArray(entry.flatrate) && entry.flatrate.length > 0) ||
      (Array.isArray(entry.free) && entry.free.length > 0) ||
      (Array.isArray(entry.ads) && entry.ads.length > 0) ||
      (Array.isArray(entry.rent) && entry.rent.length > 0) ||
      (Array.isArray(entry.buy) && entry.buy.length > 0)
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Computes exact HD vs CAM quality directly from TMDB watch/providers & release_dates.
 * - Available on any streaming/free/rent/buy platform => HD
 * - Digital (type 4) or Physical (type 5) release on or before today => HD
 * - Only Theatrical (type 2 or 3) release within the last 120 days => CAM
 * - Older theatrical or library release => HD
 * - Future release => null (unreleased)
 */
export function detectQualityFromMovieDetails(
  movie: Pick<TmdbMovieDetails, 'release_date' | 'release_dates' | 'watch/providers'> | null | undefined
): MediaQuality | null {
  if (!movie) return null;

  if (hasAnyWatchProvider(movie['watch/providers'])) {
    return 'HD';
  }

  const nowMs = Date.now();
  const results = movie.release_dates?.results || [];

  let earliestDigitalMs = Infinity;
  let earliestTheatricalMs = Infinity;
  let hasAnyFuture = false;

  const inspect = (entries: typeof results) => {
    for (const region of entries) {
      for (const entry of region.release_dates || []) {
        if (!entry.release_date) continue;
        const ms = Date.parse(entry.release_date);
        if (!Number.isFinite(ms)) continue;
        if (ms > nowMs) {
          hasAnyFuture = true;
          continue;
        }
        if (entry.type === 4 || entry.type === 5) {
          if (ms < earliestDigitalMs) earliestDigitalMs = ms;
        } else if (entry.type === 2 || entry.type === 3) {
          if (ms < earliestTheatricalMs) earliestTheatricalMs = ms;
        }
      }
    }
  };

  const preferred = results.filter((r) => r.iso_3166_1 && PREFERRED_REGIONS.has(r.iso_3166_1));
  inspect(preferred.length > 0 ? preferred : results);
  if (!Number.isFinite(earliestDigitalMs) && preferred.length > 0) {
    inspect(results);
  }

  if (Number.isFinite(earliestDigitalMs)) return 'HD';
  if (Number.isFinite(earliestTheatricalMs)) {
    const daysSinceTheater = (nowMs - earliestTheatricalMs) / DAY_MS;
    return daysSinceTheater <= RECENT_MOVIE_WINDOW_DAYS ? 'CAM' : 'HD';
  }

  if (movie.release_date) {
    const ms = Date.parse(movie.release_date);
    if (Number.isFinite(ms)) {
      if (ms > nowMs) return null;
      return (nowMs - ms) / DAY_MS <= 90 ? 'CAM' : 'HD';
    }
  }

  return hasAnyFuture ? null : 'HD';
}

/**
 * Fast synchronous check for list/card items without full release_dates.
 * Returns 'pending' when a movie was released in the last 120 days so the
 * batch hook resolves its real digital/theatrical release date from the server.
 */
export function detectQuickQuality(
  mediaType: MediaKind,
  releaseDate: string | null | undefined,
  options?: { isCustom?: boolean }
): MediaQuality | null | 'pending' {
  if (options?.isCustom) return 'HD';

  if (mediaType === 'tv') {
    if (!releaseDate) return 'HD';
    const ms = Date.parse(releaseDate);
    if (Number.isFinite(ms) && ms > Date.now()) return null;
    return 'HD';
  }

  if (!releaseDate) return null;
  // Support bare year strings like "2024" from watchlist/history records
  const normalized = /^\d{4}$/.test(releaseDate.trim())
    ? `${releaseDate.trim()}-01-01`
    : releaseDate;
  const ms = Date.parse(normalized);
  if (!Number.isFinite(ms)) return null;

  const nowMs = Date.now();
  if (ms > nowMs) return null;

  const daysAgo = (nowMs - ms) / DAY_MS;
  if (daysAgo <= RECENT_MOVIE_WINDOW_DAYS) {
    return 'pending';
  }
  return 'HD';
}

export function fallbackQualityFromReleaseDate(
  releaseDate: string | null | undefined
): MediaQuality | null {
  if (!releaseDate) return null;
  const ms = Date.parse(releaseDate);
  if (!Number.isFinite(ms) || ms > Date.now()) return null;
  return (Date.now() - ms) / DAY_MS <= 90 ? 'CAM' : 'HD';
}
