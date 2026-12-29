import type {
  MediaKind,
  TmdbCollection,
  TmdbCollectionSummary,
  TmdbGenre,
  TmdbHomeBundle,
  TmdbMediaSummary,
  TmdbMovieBrief,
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
  const preferredCountries = ['GB', 'US', 'DE', 'CA'];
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
  const preferredCountries = ['GB', 'US', 'DE', 'CA'];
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
export const STATIC_BACKEND_FALLBACK = 'https://lidlflix.onrender.com';

export function resolveApiBase(): string {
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

  let res: Response | null = null;
  let lastNetworkErr: unknown = null;
  const maxAttempts = 2;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      res = await fetch(fullUrl, { headers: { Accept: 'application/json' } });
      if ((res.status === 502 || res.status === 504) && attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 1500));
        continue;
      }
      break;
    } catch (err) {
      lastNetworkErr = err;
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 1500));
        continue;
      }
      throw new Error(
        'Could not reach the catalog server. It may be waking up or restarting — please try again in a moment.'
      );
    }
  }

  if (!res) {
    throw lastNetworkErr instanceof Error
      ? lastNetworkErr
      : new Error('Could not reach the catalog server.');
  }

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
        : res.status === 502 || res.status === 504
          ? 'The catalog server is temporarily unavailable (it may be waking up or restarting). Please retry shortly.'
          : `Request failed with status ${res.status}`;
    throw new Error(message);
  }

  if (!payload || typeof payload !== 'object') {
    throw new Error('Catalogue service returned an invalid response. Please try again.');
  }

  const shouldCache =
    ttlMs > 0 &&
    !(
      url.includes('/discover/') &&
      Array.isArray((payload as { results?: unknown[] }).results) &&
      (payload as { results: unknown[] }).results.length === 0
    );
  if (shouldCache) {
    clientCache.set(url, { data: payload, expiresAt: Date.now() + ttlMs });
  }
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
    throw new Error('Catalogue response was incomplete. Please retry.');
  }
  return bundle;
}

export const TRUE_CRIME_GENRE_ID = 99080;
export const HARRY_POTTER_GENRE_ID = 99081;
export const ANIME_GENRE_ID = 99082;
export const HORROR_GENRE_ID = 27;
export const THRILLER_GENRE_ID = 53;

function insertGenreSorted(list: TmdbGenre[], genre: TmdbGenre): void {
  if (list.some((g) => g.id === genre.id || g.name.toLowerCase() === genre.name.toLowerCase())) {
    return;
  }
  const idx = list.findIndex((g) => g.name.localeCompare(genre.name) > 0);
  if (idx >= 0) {
    list.splice(idx, 0, genre);
  } else {
    list.push(genre);
  }
}

export function injectCustomGenres(genres: TmdbGenre[], mediaType: MediaKind = 'movie'): TmdbGenre[] {
  const next = [...genres];
  if (!next.some((g) => g.id === ANIME_GENRE_ID || g.name.toLowerCase() === 'anime')) {
    const animIdx = next.findIndex((g) => g.id === 16 || g.name.toLowerCase() === 'animation');
    const insertAt = animIdx >= 0 ? animIdx + 1 : next.length;
    next.splice(insertAt, 0, { id: ANIME_GENRE_ID, name: 'Anime' });
  }
  if (mediaType === 'movie') {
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
  } else {
    insertGenreSorted(next, { id: HORROR_GENRE_ID, name: 'Horror' });
    insertGenreSorted(next, { id: THRILLER_GENRE_ID, name: 'Thriller' });
  }
  return next;
}

export async function getGenres(mediaType: MediaKind): Promise<TmdbGenre[]> {
  const res = await apiGet<{ genres: TmdbGenre[] }>(`/api/tmdb/genres/${mediaType}`, 30 * 60 * 1000);
  return injectCustomGenres(res.genres || [], mediaType);
}

export interface DiscoverCatalogOptions {
  genreIds?: number[];
  sortBy?: string;
  page?: number;
  pageSize?: number;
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
  page = 1,
  pageSize = 20
): Promise<TmdbPaginatedResponse<TmdbMediaSummary>> {
  return discoverCatalog(mediaType, {
    genreIds: genreId ? [genreId] : undefined,
    sortBy,
    page,
    pageSize,
  });
}

async function batchPaginatedResponse<T extends { id: number }>(
  fetchUpstreamPage: (upstreamPage: number) => Promise<TmdbPaginatedResponse<T>>,
  uiPage: number,
  pageSize: number
): Promise<TmdbPaginatedResponse<T>> {
  const safeUiPage = Math.max(1, uiPage || 1);
  if (pageSize <= 20) {
    return fetchUpstreamPage(safeUiPage);
  }

  const upstreamSize = 20;
  const startIdx = (safeUiPage - 1) * pageSize;
  const endIdx = startIdx + pageSize;
  const firstUpstreamPage = Math.min(500, Math.floor(startIdx / upstreamSize) + 1);
  const lastUpstreamPage = Math.min(500, Math.floor((endIdx - 1) / upstreamSize) + 1);
  const offsetInFirst = startIdx % upstreamSize;

  const firstRes = await fetchUpstreamPage(firstUpstreamPage);
  const maxUpstreamPages = Math.min(500, Math.max(1, firstRes.total_pages || 1));

  const seenIds = new Set<number>();
  const collected: T[] = [];
  const appendItems = (items: T[] = [], startSlice = 0) => {
    for (const item of items.slice(startSlice)) {
      if (seenIds.has(item.id)) continue;
      seenIds.add(item.id);
      collected.push(item);
      if (collected.length >= pageSize) break;
    }
  };

  appendItems(firstRes.results, offsetInFirst);

  if (collected.length < pageSize && lastUpstreamPage > firstUpstreamPage && lastUpstreamPage <= maxUpstreamPages) {
    const pagesToFetch: number[] = [];
    for (let p = firstUpstreamPage + 1; p <= lastUpstreamPage; p += 1) {
      pagesToFetch.push(p);
    }
    const extraResults = await Promise.all(
      pagesToFetch.map((p) => fetchUpstreamPage(p).catch(() => null))
    );
    for (const pageData of extraResults) {
      if (pageData) appendItems(pageData.results, 0);
      if (collected.length >= pageSize) break;
    }
  }

  // Backfill one more upstream page if server-side filters removed items
  const nextBackfillPage = lastUpstreamPage + 1;
  if (collected.length < pageSize && nextBackfillPage <= maxUpstreamPages) {
    const backfill = await fetchUpstreamPage(nextBackfillPage).catch(() => null);
    if (backfill) {
      appendItems(backfill.results, 0);
    }
  }

  const maxReachable = Math.min(
    firstRes.total_results || maxUpstreamPages * upstreamSize,
    maxUpstreamPages * upstreamSize
  );
  const totalPages = Math.max(1, Math.ceil(maxReachable / pageSize));

  return {
    page: safeUiPage,
    results: collected.slice(0, pageSize),
    total_pages: totalPages,
    total_results: firstRes.total_results || collected.length,
  };
}

async function fetchDiscoverUpstreamPage(
  mediaType: MediaKind,
  options: DiscoverCatalogOptions,
  upstreamPage: number
): Promise<TmdbPaginatedResponse<TmdbMediaSummary>> {
  const params = new URLSearchParams({
    sort_by: options.sortBy || 'popularity.desc',
    page: String(upstreamPage),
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
  if (
    mediaType === 'tv' &&
    (!Array.isArray(response.results) || response.results.length === 0) &&
    options.genreIds &&
    (options.genreIds.includes(HORROR_GENRE_ID) || options.genreIds.includes(THRILLER_GENRE_ID))
  ) {
    const wantsHorror = options.genreIds.includes(HORROR_GENRE_ID);
    const fallbackParams = new URLSearchParams(params);
    fallbackParams.set('with_genres', wantsHorror ? '9648,10765' : '80,9648');
    const genreFallback = await apiGet<TmdbPaginatedResponse<TmdbMediaSummary>>(
      `/api/tmdb/discover/tv?${fallbackParams.toString()}`
    ).catch(() => null);
    if (genreFallback && Array.isArray(genreFallback.results) && genreFallback.results.length > 0) {
      return genreFallback;
    }
    const queryTerm = wantsHorror ? 'horror' : 'thriller';
    return searchTvShows(queryTerm, upstreamPage);
  }
  if (isNonAnimeAnimation && Array.isArray(response.results)) {
    return {
      ...response,
      results: response.results.filter((item) => item.original_language !== 'ja'),
    };
  }
  return response;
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

  const pageSize = options.pageSize ?? 20;
  const uiPage = options.page || 1;
  return batchPaginatedResponse(
    (upstreamPage) => fetchDiscoverUpstreamPage(mediaType, options, upstreamPage),
    uiPage,
    pageSize
  );
}

export async function searchMovies(
  query: string,
  page = 1,
  pageSize = 20
): Promise<TmdbPaginatedResponse<TmdbMediaSummary>> {
  return batchPaginatedResponse(
    (upstreamPage) => {
      const params = new URLSearchParams({ query, page: String(upstreamPage) });
      return apiGet<TmdbPaginatedResponse<TmdbMediaSummary>>(
        `/api/tmdb/search/movie?${params.toString()}`,
        60 * 1000
      );
    },
    page,
    pageSize
  );
}

export async function searchTvShows(
  query: string,
  page = 1,
  pageSize = 20
): Promise<TmdbPaginatedResponse<TmdbMediaSummary>> {
  return batchPaginatedResponse(
    (upstreamPage) => {
      const params = new URLSearchParams({ query, page: String(upstreamPage) });
      return apiGet<TmdbPaginatedResponse<TmdbMediaSummary>>(
        `/api/tmdb/search/tv?${params.toString()}`,
        60 * 1000
      );
    },
    page,
    pageSize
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

export async function getMovieBrief(tmdbId: number): Promise<TmdbMovieBrief> {
  return apiGet<TmdbMovieBrief>(`/api/tmdb/movie/${tmdbId}/brief`, 24 * 60 * 60 * 1000);
}

export async function getTmdbCollection(collectionId: number): Promise<TmdbCollection> {
  return apiGet<TmdbCollection>(`/api/tmdb/collection/${collectionId}`, 24 * 60 * 60 * 1000);
}

export async function searchCollections(
  query: string,
  page = 1
): Promise<TmdbPaginatedResponse<TmdbCollectionSummary>> {
  const params = new URLSearchParams({ query, page: String(page) });
  return apiGet<TmdbPaginatedResponse<TmdbCollectionSummary>>(
    `/api/tmdb/search/collection?${params.toString()}`,
    60 * 1000
  );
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

async function buildComingSoonWeekFallback(startDate: string): Promise<ComingSoonResponse> {
  const [yearNum, monthNum, dayNum] = startDate.split('-').map(Number);
  const baseUtcMs = Date.UTC(yearNum, monthNum - 1, dayNum);
  const weekdayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: 'UTC' });
  const shortWeekdayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' });
  const dateFmt = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const dayMeta: Array<{
    date: string;
    dayLabel: string;
    shortDayLabel: string;
    formattedDate: string;
  }> = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(baseUtcMs + i * 86400 * 1000);
    const iso = d.toISOString().slice(0, 10);
    dayMeta.push({
      date: iso,
      dayLabel: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : weekdayFmt.format(d),
      shortDayLabel: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : shortWeekdayFmt.format(d),
      formattedDate: dateFmt.format(d),
    });
  }

  const endDate = dayMeta[dayMeta.length - 1].date;
  const dayKeySet = new Set(dayMeta.map((d) => d.date));

  const safeList = (url: string) =>
    apiGet<TmdbPaginatedResponse<TmdbMediaSummary>>(url, 10 * 60 * 1000)
      .then((res) => res.results || [])
      .catch(() => [] as TmdbMediaSummary[]);

  const [
    moviesPage1,
    moviesPage2,
    upcomingPool,
    tvOnAirPage1,
    tvOnAirPage2,
    tvNewSeriesWindow,
  ] = await Promise.all([
    safeList(
      `/api/tmdb/discover/movie?primary_release_date.gte=${encodeURIComponent(startDate)}&primary_release_date.lte=${encodeURIComponent(endDate)}&sort_by=popularity.desc&page=1`
    ),
    safeList(
      `/api/tmdb/discover/movie?primary_release_date.gte=${encodeURIComponent(startDate)}&primary_release_date.lte=${encodeURIComponent(endDate)}&sort_by=popularity.desc&page=2`
    ),
    safeList('/api/tmdb/movie/list/upcoming?page=1'),
    safeList('/api/tmdb/tv/list/on_the_air?page=1'),
    safeList('/api/tmdb/tv/list/on_the_air?page=2'),
    safeList(
      `/api/tmdb/discover/tv?first_air_date.gte=${encodeURIComponent(startDate)}&first_air_date.lte=${encodeURIComponent(endDate)}&sort_by=popularity.desc&page=1`
    ),
  ]);

  const dayBuckets = new Map<string, ComingSoonItem[]>();
  for (const meta of dayMeta) {
    dayBuckets.set(meta.date, []);
  }
  const seenKeys = new Set<string>();

  for (const m of [...moviesPage1, ...moviesPage2, ...upcomingPool]) {
    const relDate = typeof m.release_date === 'string' ? m.release_date.slice(0, 10) : '';
    if (!relDate || !dayKeySet.has(relDate)) continue;
    if (!m.poster_path && !m.backdrop_path) continue;
    const dedupeKey = `movie_${m.id}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    dayBuckets.get(relDate)?.push({
      tmdbId: m.id,
      mediaType: 'movie',
      title: m.title || m.original_title || 'Untitled Movie',
      overview: m.overview || '',
      posterPath: m.poster_path || null,
      backdropPath: m.backdrop_path || null,
      releaseDate: relDate,
      popularity: typeof m.popularity === 'number' ? m.popularity : 0,
      voteAverage: typeof m.vote_average === 'number' ? m.vote_average : 0,
      genreIds: Array.isArray(m.genre_ids) ? m.genre_ids : [],
    });
  }

  const tvCandidatesMap = new Map<number, TmdbMediaSummary>();
  for (const tv of [...tvNewSeriesWindow, ...tvOnAirPage1, ...tvOnAirPage2]) {
    if (!tv || !tv.id) continue;
    if (!tv.poster_path && !tv.backdrop_path) continue;
    const prev = tvCandidatesMap.get(tv.id);
    if (!prev || (tv.popularity || 0) > (prev.popularity || 0)) {
      tvCandidatesMap.set(tv.id, tv);
    }
  }

  const topTvCandidates = Array.from(tvCandidatesMap.values())
    .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
    .slice(0, 28);

  const tvDetails = await Promise.all(
    topTvCandidates.map((cand) =>
      getTvDetails(cand.id)
        .then((detail) => ({ cand, detail }))
        .catch(() => ({ cand, detail: null }))
    )
  );

  for (const { cand, detail } of tvDetails) {
    if (!detail) continue;
    const dedupeKey = `tv_${detail.id || cand.id}`;
    if (seenKeys.has(dedupeKey)) continue;

    const nextEp = detail.next_episode_to_air;
    const lastEp = detail.last_episode_to_air;
    const nextDate = typeof nextEp?.air_date === 'string' ? nextEp.air_date.slice(0, 10) : '';
    const lastDate = typeof lastEp?.air_date === 'string' ? lastEp.air_date.slice(0, 10) : '';
    const firstAir =
      typeof detail.first_air_date === 'string' ? detail.first_air_date.slice(0, 10) : '';

    let matchedDate = '';
    let matchedEp: TmdbTvDetails['next_episode_to_air'] = null;

    if (nextDate && dayKeySet.has(nextDate)) {
      matchedDate = nextDate;
      matchedEp = nextEp;
    } else if (lastDate && dayKeySet.has(lastDate) && lastDate === startDate) {
      matchedDate = lastDate;
      matchedEp = lastEp;
    } else if (firstAir && dayKeySet.has(firstAir)) {
      matchedDate = firstAir;
      matchedEp = {
        id: 0,
        air_date: firstAir,
        season_number: 1,
        episode_number: 1,
        name: 'Series Premiere',
        overview: '',
        still_path: null,
        runtime: null,
        vote_average: 0,
      };
    }

    if (!matchedDate) continue;
    seenKeys.add(dedupeKey);

    const seasonNum = typeof matchedEp?.season_number === 'number' ? matchedEp.season_number : 1;
    const episodeNum =
      typeof matchedEp?.episode_number === 'number' ? matchedEp.episode_number : 1;

    dayBuckets.get(matchedDate)?.push({
      tmdbId: detail.id || cand.id,
      mediaType: 'tv',
      title: detail.name || detail.original_name || cand.name || 'Untitled Series',
      overview: detail.overview || cand.overview || '',
      posterPath: detail.poster_path || cand.poster_path || null,
      backdropPath: detail.backdrop_path || cand.backdrop_path || null,
      releaseDate: matchedDate,
      popularity: typeof detail.popularity === 'number' ? detail.popularity : cand.popularity || 0,
      voteAverage:
        typeof detail.vote_average === 'number' ? detail.vote_average : cand.vote_average || 0,
      genreIds: Array.isArray(cand.genre_ids) ? cand.genre_ids : [],
      episodeInfo: {
        seasonNumber: seasonNum,
        episodeNumber: episodeNum,
        episodeName: (matchedEp?.name || '').trim(),
        isPremiere: seasonNum === 1 && episodeNum === 1,
        isSeasonPremiere: seasonNum > 1 && episodeNum === 1,
      },
    });
  }

  return {
    startDate,
    endDate,
    days: dayMeta.map((meta) => ({
      ...meta,
      items: (dayBuckets.get(meta.date) || [])
        .sort((a, b) => b.popularity - a.popularity)
        .slice(0, 20),
    })),
  };
}

export async function getComingSoonWeek(): Promise<ComingSoonResponse> {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const startDate = `${y}-${m}-${d}`;
  const url = `/api/tmdb/coming-soon?startDate=${encodeURIComponent(startDate)}`;

  try {
    return await apiGet<ComingSoonResponse>(url, 10 * 60 * 1000);
  } catch {
    const fallback = await buildComingSoonWeekFallback(startDate);
    clientCache.set(url, { data: fallback, expiresAt: Date.now() + 10 * 60 * 1000 });
    return fallback;
  }
}

export async function getTitleTrailer(
  mediaType: MediaKind,
  tmdbId: number
): Promise<TmdbVideo | null> {
  const details =
    mediaType === 'tv' ? await getTvDetails(tmdbId) : await getMovieDetails(tmdbId);
  return getBestTrailer(details.videos);
}

