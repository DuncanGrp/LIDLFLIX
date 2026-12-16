import type {
  MediaKind,
  TmdbGenre,
  TmdbHomeBundle,
  TmdbMediaSummary,
  TmdbMovieDetails,
  TmdbPaginatedResponse,
  TmdbPersonDetails,
  TmdbPersonSummary,
  TmdbSeasonDetails,
  TmdbTvDetails,
  TmdbVideo,
} from '../types/tmdb';

const TMDB_IMG_BASE = 'https://image.tmdb.org/t/p';

export function getTmdbPosterUrl(
  path: string | null | undefined,
  size: 'w185' | 'w342' | 'w500' | 'w780' = 'w500'
): string {
  if (!path) return '';
  if (/^https?:\/\//i.test(path)) return path;
  return `${TMDB_IMG_BASE}/${size}${path}`;
}

export function getTmdbBackdropUrl(
  path: string | null | undefined,
  size: 'w780' | 'w1280' | 'original' = 'w1280'
): string {
  if (!path) return '';
  if (/^https?:\/\//i.test(path)) return path;
  return `${TMDB_IMG_BASE}/${size}${path}`;
}

export function getTmdbStillUrl(
  path: string | null | undefined,
  size: 'w300' | 'w780' = 'w300'
): string {
  if (!path) return '';
  return `${TMDB_IMG_BASE}/${size}${path}`;
}

export function getTmdbProfileUrl(
  path: string | null | undefined,
  size: 'w185' | 'h632' = 'w185'
): string {
  if (!path) return '';
  return `${TMDB_IMG_BASE}/${size}${path}`;
}

export function getMediaTitle(item: Pick<TmdbMediaSummary, 'title' | 'name' | 'original_title' | 'original_name'>): string {
  return item.title || item.name || item.original_title || item.original_name || 'Untitled';
}

export function getMediaYear(item: Pick<TmdbMediaSummary, 'release_date' | 'first_air_date'>): string {
  const dateStr = item.release_date || item.first_air_date || '';
  return dateStr.length >= 4 ? dateStr.slice(0, 4) : '';
}

export function inferMediaKind(item: TmdbMediaSummary, fallback: MediaKind = 'movie'): MediaKind {
  if (item.media_type === 'tv') return 'tv';
  if (item.media_type === 'movie') return 'movie';
  if (item.first_air_date !== undefined && item.release_date === undefined) return 'tv';
  if (item.name !== undefined && item.title === undefined) return 'tv';
  return fallback;
}

export function getMovieAgeRating(movie: TmdbMovieDetails): string {
  const results = movie.release_dates?.results || [];
  const preferredCountries = ['US', 'GB', 'DE', 'CA'];
  for (const country of preferredCountries) {
    const entry = results.find((r) => r.iso_3166_1 === country);
    const cert = entry?.release_dates?.find((d) => d.certification?.trim().length > 0)?.certification;
    if (cert) return cert.trim();
  }
  for (const entry of results) {
    const cert = entry.release_dates?.find((d) => d.certification?.trim().length > 0)?.certification;
    if (cert) return cert.trim();
  }
  return '';
}

export function getTvAgeRating(tv: TmdbTvDetails): string {
  const results = tv.content_ratings?.results || [];
  const preferredCountries = ['US', 'GB', 'DE', 'CA'];
  for (const country of preferredCountries) {
    const match = results.find((r) => r.iso_3166_1 === country && r.rating?.trim().length > 0);
    if (match) return match.rating.trim();
  }
  return results.find((r) => r.rating?.trim().length > 0)?.rating.trim() || '';
}

export function getMovieDirector(movie: TmdbMovieDetails): string {
  const crew = movie.credits?.crew || [];
  const directors = crew.filter((c) => c.job === 'Director').map((c) => c.name);
  return directors.join(', ');
}

export function getBestTrailer(videos?: { results: TmdbVideo[] }): TmdbVideo | null {
  const list = (videos?.results || []).filter((v) => v.site === 'YouTube' && v.key);
  if (list.length === 0) return null;
  return (
    list.find((v) => v.type === 'Trailer' && v.official) ||
    list.find((v) => v.type === 'Trailer') ||
    list.find((v) => v.type === 'Teaser') ||
    list[0]
  );
}

// Client-side memory cache to keep back/forward navigation instant
const clientCache = new Map<string, { data: unknown; expiresAt: number }>();
const STATIC_BACKEND_FALLBACK = 'https://lidlflix.onrender.com';

function resolveApiBase(): string {
  const configured = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  if (configured) return configured;

  if (typeof window !== 'undefined') {
    const host = window.location.hostname.toLowerCase();
    if (
      host === 'lidlflix.co.uk' ||
      host === 'www.lidlflix.co.uk' ||
      host.endsWith('.github.io')
    ) {
      return STATIC_BACKEND_FALLBACK;
    }
  }
  return '';
}

const API_BASE = resolveApiBase();

async function apiGet<T>(url: string, ttlMs = 3 * 60 * 1000): Promise<T> {
  const fullUrl = url.startsWith('/') ? `${API_BASE}${url}` : url;
  const cached = clientCache.get(url);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.data as T;
  }

  const res = await fetch(fullUrl, { headers: { Accept: 'application/json' } });
  const rawText = await res.text();
  let payload: unknown = null;
  try {
    payload = rawText ? JSON.parse(rawText) : null;
  } catch {
    payload = null;
  }

  if (!res.ok) {
    const errRecord = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : null;
    const message =
      typeof errRecord?.error === 'string'
        ? errRecord.error
        : `Request failed with status ${res.status}`;
    throw new Error(message);
  }

  if (!payload || typeof payload !== 'object') {
    throw new Error('Catalog service returned an invalid response. Please try again.');
  }

  clientCache.set(url, { data: payload, expiresAt: Date.now() + ttlMs });
  return payload as T;
}

export async function getTmdbStatus(): Promise<{ configured: boolean }> {
  return apiGet<{ configured: boolean }>('/api/tmdb/status', 30 * 1000);
}

export async function getTmdbHomeBundle(): Promise<TmdbHomeBundle> {
  const bundle = await apiGet<TmdbHomeBundle>('/api/tmdb/home', 3 * 60 * 1000);
  if (
    !bundle ||
    !Array.isArray(bundle.trendingMovies?.results) ||
    !Array.isArray(bundle.popularMovies?.results)
  ) {
    clientCache.delete('/api/tmdb/home');
    throw new Error('Catalog response was incomplete. Please retry.');
  }
  return bundle;
}

export const TRUE_CRIME_GENRE_ID = 99080;
export const HARRY_POTTER_GENRE_ID = 99081;
export const ANIME_GENRE_ID = 99082;

export function injectCustomGenres(genres: TmdbGenre[]): TmdbGenre[] {
  const next = [...genres];
  if (!next.some((g) => g.id === ANIME_GENRE_ID || g.name.toLowerCase() === 'anime')) {
    const animIdx = next.findIndex((g) => g.id === 16 || g.name.toLowerCase() === 'animation');
    const insertAt = animIdx >= 0 ? animIdx + 1 : next.length;
    next.splice(insertAt, 0, { id: ANIME_GENRE_ID, name: 'Anime' });
  }
  if (!next.some((g) => g.id === TRUE_CRIME_GENRE_ID || g.name.toLowerCase() === 'true crime')) {
    const crimeIdx = next.findIndex((g) => g.id === 80 || g.name.toLowerCase() === 'crime');
    const insertAt = crimeIdx >= 0 ? crimeIdx + 1 : next.length;
    next.splice(insertAt, 0, { id: TRUE_CRIME_GENRE_ID, name: 'True Crime' });
  }
  if (!next.some((g) => g.id === HARRY_POTTER_GENRE_ID || g.name.toLowerCase() === 'harry potter')) {
    const fantasyIdx = next.findIndex((g) => g.id === 14 || g.name.toLowerCase() === 'fantasy');
    const insertAt = fantasyIdx >= 0 ? fantasyIdx + 1 : 0;
    next.splice(insertAt, 0, { id: HARRY_POTTER_GENRE_ID, name: 'Harry Potter' });
  }
  return next;
}

export async function getGenres(mediaType: MediaKind): Promise<TmdbGenre[]> {
  const res = await apiGet<{ genres: TmdbGenre[] }>(`/api/tmdb/genres/${mediaType}`, 30 * 60 * 1000);
  return injectCustomGenres(res.genres || []);
}

export interface DiscoverCatalogOptions {
  genreIds?: number[];
  sortBy?: string;
  page?: number;
  minRating?: number;
  minVotes?: number;
  yearFrom?: number;
  yearTo?: number;
  runtimeMin?: number;
  runtimeMax?: number;
  originalLanguage?: string;
  watchProviders?: string;
  withoutWatchProviders?: string;
  watchRegion?: string;
  watchMonetizationTypes?: string;
  withNetworks?: string;
  withCompanies?: string;
  dateLte?: string;
}

export interface TmdbWatchProviderInfo {
  provider_id: number;
  provider_name: string;
  logo_path: string | null;
  display_priority?: number;
}

export interface TmdbWatchProviderEntry {
  logo_path: string | null;
  provider_id: number;
  provider_name: string;
  display_priority?: number;
}

export interface TmdbRegionProviders {
  link?: string;
  flatrate?: TmdbWatchProviderEntry[];
  free?: TmdbWatchProviderEntry[];
  ads?: TmdbWatchProviderEntry[];
  rent?: TmdbWatchProviderEntry[];
  buy?: TmdbWatchProviderEntry[];
}

export interface TmdbTitleWatchProviders {
  id: number;
  results: Record<string, TmdbRegionProviders>;
}

export async function getWatchProviders(
  mediaType: MediaKind,
  watchRegion = 'GB'
): Promise<TmdbWatchProviderInfo[]> {
  const res = await apiGet<{ results?: TmdbWatchProviderInfo[] }>(
    `/api/tmdb/watch/providers/${mediaType}?watch_region=${encodeURIComponent(watchRegion)}`,
    60 * 60 * 1000
  );
  return res.results || [];
}

export async function getTitleWatchProviders(
  mediaType: MediaKind,
  tmdbId: number
): Promise<TmdbTitleWatchProviders | null> {
  try {
    return await apiGet<TmdbTitleWatchProviders>(
      `/api/tmdb/${mediaType}/${tmdbId}/watch/providers`,
      30 * 60 * 1000
    );
  } catch {
    return null;
  }
}

export async function discoverByGenre(
  mediaType: MediaKind,
  genreId?: number | null,
  sortBy = 'popularity.desc',
  page = 1
): Promise<TmdbPaginatedResponse<TmdbMediaSummary>> {
  return discoverCatalog(mediaType, {
    genreIds: genreId ? [genreId] : undefined,
    sortBy,
    page,
  });
}

export async function discoverCatalog(
  mediaType: MediaKind,
  options: DiscoverCatalogOptions = {}
): Promise<TmdbPaginatedResponse<TmdbMediaSummary>> {
  if (mediaType === 'movie' && options.genreIds && options.genreIds.includes(HARRY_POTTER_GENRE_ID)) {
    const hpIds = [671, 672, 673, 674, 675, 767, 12444, 12445];
    const results = await Promise.all(
      hpIds.map(async (id) => {
        try {
          return await apiGet<TmdbMediaSummary>(`/api/tmdb/movie/${id}`);
        } catch {
          return null;
        }
      })
    );
    const valid = results.filter((r): r is TmdbMediaSummary => r !== null);
    return {
      page: 1,
      results: valid,
      total_pages: 1,
      total_results: valid.length,
    };
  }

  const params = new URLSearchParams({
    sort_by: options.sortBy || 'popularity.desc',
    page: String(options.page || 1),
  });
  let isAnime = false;
  let isNonAnimeAnimation = false;
  if (options.genreIds && options.genreIds.length > 0) {
    const expanded = new Set<number>();
    for (const id of options.genreIds) {
      if (id === ANIME_GENRE_ID) {
        isAnime = true;
        expanded.add(16);
      } else if (id === TRUE_CRIME_GENRE_ID) {
        expanded.add(99);
        expanded.add(80);
      } else {
        expanded.add(id);
      }
    }
    isNonAnimeAnimation = !isAnime && expanded.has(16);
    params.set('with_genres', Array.from(expanded).join(','));
  }
  if (isAnime) {
    params.set('with_original_language', 'ja');
  } else if (options.originalLanguage) {
    params.set('with_original_language', options.originalLanguage);
  }
  if (typeof options.minRating === 'number' && options.minRating > 0) {
    params.set('vote_average.gte', String(options.minRating));
  }
  if (typeof options.minVotes === 'number' && options.minVotes > 0) {
    params.set('vote_count.gte', String(options.minVotes));
  }
  if (typeof options.yearFrom === 'number' && options.yearFrom >= 1900) {
    const dateKey =
      mediaType === 'movie' ? 'primary_release_date.gte' : 'first_air_date.gte';
    params.set(dateKey, `${options.yearFrom}-01-01`);
  }
  if (typeof options.yearTo === 'number' && options.yearTo <= 2100) {
    const dateKey =
      mediaType === 'movie' ? 'primary_release_date.lte' : 'first_air_date.lte';
    params.set(dateKey, `${options.yearTo}-12-31`);
  }
  if (typeof options.runtimeMin === 'number' && options.runtimeMin > 0) {
    params.set('with_runtime.gte', String(options.runtimeMin));
  }
  if (typeof options.runtimeMax === 'number' && options.runtimeMax > 0) {
    params.set('with_runtime.lte', String(options.runtimeMax));
  }
  if (options.dateLte && /^\d{4}-\d{2}-\d{2}$/.test(options.dateLte)) {
    const dateKey =
      mediaType === 'movie' ? 'primary_release_date.lte' : 'first_air_date.lte';
    params.set(dateKey, options.dateLte);
  }
  if (options.watchProviders) {
    params.set('with_watch_providers', options.watchProviders);
    params.set('watch_region', options.watchRegion || 'GB');
    params.set('with_watch_monetization_types', options.watchMonetizationTypes || 'flatrate');
  }
  if (options.withoutWatchProviders) {
    params.set('without_watch_providers', options.withoutWatchProviders);
    if (!params.has('watch_region')) {
      params.set('watch_region', options.watchRegion || 'GB');
    }
  }
  if (options.withNetworks) {
    params.set('with_networks', options.withNetworks);
  }
  if (options.withCompanies) {
    params.set('with_companies', options.withCompanies);
  }

  const response = await apiGet<TmdbPaginatedResponse<TmdbMediaSummary>>(
    `/api/tmdb/discover/${mediaType}?${params.toString()}`
  );
  if (isNonAnimeAnimation && Array.isArray(response.results)) {
    return {
      ...response,
      results: response.results.filter((item) => item.original_language !== 'ja'),
    };
  }
  return response;
}

export async function searchMovies(
  query: string,
  page = 1
): Promise<TmdbPaginatedResponse<TmdbMediaSummary>> {
  const params = new URLSearchParams({ query, page: String(page) });
  return apiGet<TmdbPaginatedResponse<TmdbMediaSummary>>(
    `/api/tmdb/search/movie?${params.toString()}`,
    60 * 1000
  );
}

export async function searchTvShows(
  query: string,
  page = 1
): Promise<TmdbPaginatedResponse<TmdbMediaSummary>> {
  const params = new URLSearchParams({ query, page: String(page) });
  return apiGet<TmdbPaginatedResponse<TmdbMediaSummary>>(
    `/api/tmdb/search/tv?${params.toString()}`,
    60 * 1000
  );
}

export async function searchPeople(
  query: string,
  page = 1
): Promise<TmdbPaginatedResponse<TmdbPersonSummary>> {
  const params = new URLSearchParams({ query, page: String(page) });
  return apiGet<TmdbPaginatedResponse<TmdbPersonSummary>>(
    `/api/tmdb/search/person?${params.toString()}`,
    60 * 1000
  );
}

export async function getMovieDetails(tmdbId: number): Promise<TmdbMovieDetails> {
  return apiGet<TmdbMovieDetails>(`/api/tmdb/movie/${tmdbId}`, 10 * 60 * 1000);
}

export async function getTvDetails(tmdbId: number): Promise<TmdbTvDetails> {
  return apiGet<TmdbTvDetails>(`/api/tmdb/tv/${tmdbId}`, 10 * 60 * 1000);
}

export async function getTvSeasonDetails(
  tmdbId: number,
  seasonNumber: number
): Promise<TmdbSeasonDetails> {
  return apiGet<TmdbSeasonDetails>(
    `/api/tmdb/tv/${tmdbId}/season/${seasonNumber}`,
    10 * 60 * 1000
  );
}

export async function getPersonDetails(personId: number): Promise<TmdbPersonDetails> {
  return apiGet<TmdbPersonDetails>(`/api/tmdb/person/${personId}`, 15 * 60 * 1000);
}

export interface SkipSegment {
  type: 'recap' | 'intro' | 'outro';
  label: string;
  startSeconds: number;
  endSeconds: number;
  source: 'database' | 'quick';
}

export async function getSkipSegments(
  mediaType: MediaKind,
  tmdbId: number,
  seasonNumber?: number,
  episodeNumber?: number
): Promise<SkipSegment[]> {
  try {
    const params = new URLSearchParams({
      mediaType,
      tmdbId: String(tmdbId),
    });
    if (mediaType === 'tv') {
      params.set('season', String(Math.max(1, seasonNumber || 1)));
      params.set('episode', String(Math.max(1, episodeNumber || 1)));
    }
    const res = await apiGet<{ segments?: SkipSegment[] }>(
      `/api/intro?${params.toString()}`,
      30 * 60 * 1000
    );
    return Array.isArray(res?.segments) ? res.segments : [];
  } catch {
    return [];
  }
}

export interface ComingSoonEpisodeInfo {
  seasonNumber: number;
  episodeNumber: number;
  episodeName: string;
  isPremiere: boolean;
  isSeasonPremiere: boolean;
}

export interface ComingSoonItem {
  tmdbId: number;
  mediaType: MediaKind;
  title: string;
  overview: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate: string;
  popularity: number;
  voteAverage: number;
  genreIds: number[];
  episodeInfo?: ComingSoonEpisodeInfo;
}

export interface ComingSoonDayGroup {
  date: string;
  dayLabel: string;
  shortDayLabel: string;
  formattedDate: string;
  items: ComingSoonItem[];
}

export interface ComingSoonResponse {
  startDate: string;
  endDate: string;
  days: ComingSoonDayGroup[];
}

export async function getComingSoonWeek(): Promise<ComingSoonResponse> {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const startDate = `${y}-${m}-${d}`;
  return apiGet<ComingSoonResponse>(
    `/api/tmdb/coming-soon?startDate=${encodeURIComponent(startDate)}`,
    10 * 60 * 1000
  );
}

export async function getTitleTrailer(
  mediaType: MediaKind,
  tmdbId: number
): Promise<TmdbVideo | null> {
  const details =
    mediaType === 'tv' ? await getTvDetails(tmdbId) : await getMovieDetails(tmdbId);
  return getBestTrailer(details.videos);
}

