import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { attachWatchPartyServer } from './server/watchParty.ts';
import { attachAdminRoutes } from './server/adminRoutes.ts';
import { attachUserRoutes } from './server/userRoutes.ts';
import { attachCommentRoutes } from './server/commentRoutes.ts';
import { attachPresenceAndTelemetryRoutes } from './server/presence.ts';
import { attachBodyCamRoutes } from './server/bodycamRoutes.ts';
import { attachIntroVideoRoutes } from './server/introVideoRoutes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const TMDB_BASE_URL = 'https://api.themoviedb.org/3';

interface CacheEntry {
  data: unknown;
  expiresAt: number;
}

interface TmdbGenre {
  id: number;
  name: string;
}

const tmdbCache = new Map<string, CacheEntry>();
const MAX_CACHE_ENTRIES = 500;

function getTmdbCredentials(): { apiKey: string; accessToken: string } {
  return {
    apiKey: (process.env.TMDB_API_KEY || '').trim(),
    accessToken: (process.env.TMDB_ACCESS_TOKEN || '').trim(),
  };
}

function isTmdbConfigured(): boolean {
  const { apiKey, accessToken } = getTmdbCredentials();
  return Boolean(accessToken || apiKey);
}

function getFromCache(key: string): unknown | null {
  const entry = tmdbCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    tmdbCache.delete(key);
    return null;
  }
  return entry.data;
}

function setInCache(key: string, data: unknown, ttlMs: number): void {
  if (tmdbCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = tmdbCache.keys().next().value;
    if (oldestKey) tmdbCache.delete(oldestKey);
  }
  tmdbCache.set(key, {
    data,
    expiresAt: Date.now() + ttlMs,
  });
}

class TmdbHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function fetchTmdb(
  tmdbPath: string,
  params: Record<string, string> = {},
  ttlMs = 5 * 60 * 1000
): Promise<unknown> {
  const { apiKey, accessToken } = getTmdbCredentials();
  if (!accessToken && !apiKey) {
    throw new TmdbHttpError(
      503,
      'Catalog credentials are not configured on the server.'
    );
  }

  const searchParams = new URLSearchParams();
  searchParams.set('language', 'en-GB');
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') {
      searchParams.set(k, v);
    }
  }

  const cacheKey = `${tmdbPath}?${searchParams.toString()}`;
  const cached = getFromCache(cacheKey);
  if (cached !== null) {
    return cached;
  }

  if (!accessToken && apiKey) {
    searchParams.set('api_key', apiKey);
  }

  const targetUrl = `${TMDB_BASE_URL}${tmdbPath}?${searchParams.toString()}`;
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const attemptRequest = async (): Promise<globalThis.Response> => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      return await fetch(targetUrl, { headers, signal: controller.signal });
    } finally {
      clearTimeout(timeout);
    }
  };

  let res = await attemptRequest();
  if (res.status === 429) {
    const retryAfterSec = Math.min(2, Math.max(1, Number(res.headers.get('retry-after')) || 1));
    await new Promise((r) => setTimeout(r, retryAfterSec * 1000));
    res = await attemptRequest();
  }

  if (!res.ok) {
    if (res.status === 401) {
      throw new TmdbHttpError(401, 'Catalog API authentication failed. Please verify your server secret.');
    }
    if (res.status === 404) {
      throw new TmdbHttpError(404, 'Requested title was not found.');
    }
    if (res.status === 429) {
      throw new TmdbHttpError(429, 'Catalog rate limit reached. Please try again shortly.');
    }
    throw new TmdbHttpError(res.status, `Catalog request failed with status ${res.status}.`);
  }

  const data = await res.json();
  setInCache(cacheKey, data, ttlMs);
  return data;
}

function parsePositiveInt(raw: string | undefined, max = 999999999): number | null {
  if (!raw || !/^\d{1,10}$/.test(raw)) return null;
  const num = Number(raw);
  if (!Number.isSafeInteger(num) || num < 0 || num > max) return null;
  return num;
}

function parsePage(raw: unknown): string {
  if (typeof raw !== 'string') return '1';
  const parsed = parsePositiveInt(raw, 500);
  return parsed && parsed >= 1 ? String(parsed) : '1';
}

function parseGenres(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  if (!/^\d+(,\d+)*$/.test(raw) || raw.length > 100) return '';
  return raw;
}

function parseFloatBounded(raw: unknown, min: number, max: number): string {
  if (typeof raw !== 'string' || !/^\d+(\.\d{1,2})?$/.test(raw.trim())) return '';
  const num = Number(raw);
  if (!Number.isFinite(num)) return '';
  return String(Math.min(max, Math.max(min, num)));
}

function parseIntBounded(raw: unknown, min: number, max: number): string {
  if (typeof raw !== 'string' || !/^\d{1,6}$/.test(raw.trim())) return '';
  const num = Number(raw);
  if (!Number.isSafeInteger(num) || num < min || num > max) return '';
  return String(num);
}

function parseIsoDate(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const clean = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return '';
  const year = Number(clean.slice(0, 4));
  if (year < 1900 || year > 2100) return '';
  return clean;
}

function asyncRoute(
  handler: (req: Request, res: Response) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res).catch(next);
  };
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json());
  attachWatchPartyServer(app, httpServer);
  attachAdminRoutes(app);
  attachUserRoutes(app);
  attachCommentRoutes(app);
  attachPresenceAndTelemetryRoutes(app);
  attachBodyCamRoutes(app);
  attachIntroVideoRoutes(app);

  // Generous per-IP throttle so the server-held TMDB key cannot be burned by a request loop
  const tmdbRateMap = new Map<string, number[]>();
  const TMDB_RATE_WINDOW_MS = 60_000;
  const TMDB_RATE_MAX = 300;

  // Allow static deployments (e.g., GitHub Pages) to query this public TMDB proxy via VITE_API_BASE_URL
  app.use('/api/tmdb', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Accept, Content-Type');
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    const ip = req.ip || 'unknown';
    const now = Date.now();
    const recent = (tmdbRateMap.get(ip) || []).filter((t) => now - t < TMDB_RATE_WINDOW_MS);
    if (recent.length >= TMDB_RATE_MAX) {
      tmdbRateMap.set(ip, recent);
      res.setHeader('Retry-After', '60');
      res.status(429).json({ error: 'Too many requests. Please slow down.' });
      return;
    }
    recent.push(now);
    tmdbRateMap.set(ip, recent);
    if (tmdbRateMap.size > 5000) {
      for (const [key, hits] of tmdbRateMap) {
        if (!hits.length || now - hits[hits.length - 1] >= TMDB_RATE_WINDOW_MS) {
          tmdbRateMap.delete(key);
        }
      }
    }
    next();
  });

  // Health & TMDB readiness check (never exposes secrets)
  app.get('/api/tmdb/status', (_req, res) => {
    res.json({ configured: isTmdbConfigured() });
  });

  // Aggregated homepage payload for fast single-roundtrip rendering
  app.get(
    '/api/tmdb/home',
    asyncRoute(async (_req, res) => {
      const [
        trendingMovies,
        trendingAll,
        popularMovies,
        popularTv,
        topRatedMovies,
        topRatedTv,
        upcomingMovies,
        nowPlayingMovies,
        popularAnime,
        christmasMovies,
        movieGenres,
        tvGenres,
      ] = await Promise.all([
        fetchTmdb('/trending/movie/week', { page: '1' }, 5 * 60 * 1000),
        fetchTmdb('/trending/all/day', { page: '1' }, 5 * 60 * 1000),
        fetchTmdb('/movie/popular', { page: '1' }, 5 * 60 * 1000),
        fetchTmdb('/tv/popular', { page: '1' }, 5 * 60 * 1000),
        fetchTmdb('/movie/top_rated', { page: '1' }, 10 * 60 * 1000),
        fetchTmdb('/tv/top_rated', { page: '1' }, 10 * 60 * 1000),
        fetchTmdb('/movie/upcoming', { page: '1' }, 10 * 60 * 1000),
        fetchTmdb('/movie/now_playing', { page: '1' }, 5 * 60 * 1000),
        fetchTmdb(
          '/discover/tv',
          {
            with_genres: '16',
            with_original_language: 'ja',
            sort_by: 'popularity.desc',
            include_adult: 'false',
            page: '1',
          },
          10 * 60 * 1000
        ).catch(() => ({ page: 1, results: [], total_pages: 1, total_results: 0 })),
        fetchTmdb(
          '/search/movie',
          { query: 'Christmas', page: '1', include_adult: 'false' },
          10 * 60 * 1000
        ).catch(() => ({ page: 1, results: [], total_pages: 1, total_results: 0 })),
        fetchTmdb('/genre/movie/list', {}, 60 * 60 * 1000),
        fetchTmdb('/genre/tv/list', {}, 60 * 60 * 1000),
      ]);

      res.json({
        trendingMovies,
        trendingAll,
        popularMovies,
        popularTv,
        topRatedMovies,
        topRatedTv,
        upcomingMovies,
        nowPlayingMovies,
        popularAnime,
        christmasMovies,
        movieGenres,
        tvGenres,
      });
    })
  );

  // Coming Soon: 7-day rolling release schedule combining upcoming movies and airing TV episodes
  app.get(
    '/api/tmdb/coming-soon',
    asyncRoute(async (req, res) => {
      const requestedStart = parseIsoDate(req.query.startDate);
      const londonParts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/London',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(new Date());
      const ukToday = `${londonParts.find((p) => p.type === 'year')?.value || '2026'}-${londonParts.find((p) => p.type === 'month')?.value || '01'}-${londonParts.find((p) => p.type === 'day')?.value || '01'}`;
      const todayIso = requestedStart || ukToday;

      const routeCacheKey = `coming-soon:v2-gb:${todayIso}`;
      const cached = getFromCache(routeCacheKey);
      if (cached !== null) {
        res.json(cached);
        return;
      }

      const [yearNum, monthNum, dayNum] = todayIso.split('-').map(Number);
      const baseUtcMs = Date.UTC(yearNum, monthNum - 1, dayNum);
      const dayMeta: Array<{
        date: string;
        dayLabel: string;
        shortDayLabel: string;
        formattedDate: string;
      }> = [];

      const weekdayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: 'UTC' });
      const shortWeekdayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' });
      const dateFmt = new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        timeZone: 'UTC',
      });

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

      const startDate = dayMeta[0].date;
      const endDate = dayMeta[dayMeta.length - 1].date;
      const dayKeySet = new Set(dayMeta.map((d) => d.date));

      interface RawTmdbResult {
        id: number;
        title?: string;
        name?: string;
        original_title?: string;
        original_name?: string;
        overview?: string;
        poster_path?: string | null;
        backdrop_path?: string | null;
        release_date?: string;
        first_air_date?: string;
        vote_average?: number;
        vote_count?: number;
        popularity?: number;
        genre_ids?: number[];
      }

      interface RawTvDetail extends RawTmdbResult {
        next_episode_to_air?: {
          air_date?: string | null;
          episode_number?: number;
          season_number?: number;
          name?: string;
        } | null;
        last_episode_to_air?: {
          air_date?: string | null;
          episode_number?: number;
          season_number?: number;
          name?: string;
        } | null;
      }

      const safePaginated = (promise: Promise<unknown>) =>
        promise
          .then((d) => ((d as { results?: RawTmdbResult[] })?.results || []))
          .catch(() => [] as RawTmdbResult[]);

      const [
        moviesPage1,
        moviesPage2,
        upcomingPool,
        tvOnAirPage1,
        tvOnAirPage2,
        tvAirWindow,
        tvNewSeriesWindow,
      ] = await Promise.all([
        safePaginated(
          fetchTmdb(
            '/discover/movie',
            {
              'primary_release_date.gte': startDate,
              'primary_release_date.lte': endDate,
              sort_by: 'popularity.desc',
              include_adult: 'false',
              page: '1',
            },
            15 * 60 * 1000
          )
        ),
        safePaginated(
          fetchTmdb(
            '/discover/movie',
            {
              'primary_release_date.gte': startDate,
              'primary_release_date.lte': endDate,
              sort_by: 'popularity.desc',
              include_adult: 'false',
              page: '2',
            },
            15 * 60 * 1000
          )
        ),
        safePaginated(fetchTmdb('/movie/upcoming', { page: '1' }, 15 * 60 * 1000)),
        safePaginated(fetchTmdb('/tv/on_the_air', { page: '1' }, 15 * 60 * 1000)),
        safePaginated(fetchTmdb('/tv/on_the_air', { page: '2' }, 15 * 60 * 1000)),
        safePaginated(
          fetchTmdb(
            '/discover/tv',
            {
              'air_date.gte': startDate,
              'air_date.lte': endDate,
              sort_by: 'popularity.desc',
              include_adult: 'false',
              page: '1',
            },
            15 * 60 * 1000
          )
        ),
        safePaginated(
          fetchTmdb(
            '/discover/tv',
            {
              'first_air_date.gte': startDate,
              'first_air_date.lte': endDate,
              sort_by: 'popularity.desc',
              include_adult: 'false',
              page: '1',
            },
            15 * 60 * 1000
          )
        ),
      ]);

      interface ComingSoonEntry {
        tmdbId: number;
        mediaType: 'movie' | 'tv';
        title: string;
        overview: string;
        posterPath: string | null;
        backdropPath: string | null;
        releaseDate: string;
        popularity: number;
        voteAverage: number;
        genreIds: number[];
        episodeInfo?: {
          seasonNumber: number;
          episodeNumber: number;
          episodeName: string;
          isPremiere: boolean;
          isSeasonPremiere: boolean;
        };
      }

      const dayBuckets = new Map<string, ComingSoonEntry[]>();
      for (const meta of dayMeta) {
        dayBuckets.set(meta.date, []);
      }

      const seenKeys = new Set<string>();

      // 1. Add movies releasing inside [startDate .. endDate]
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

      // 2. Deduplicate candidate TV shows, prioritize by popularity, and enrich exact air dates
      const tvCandidatesMap = new Map<number, RawTmdbResult>();
      for (const tv of [...tvNewSeriesWindow, ...tvOnAirPage1, ...tvAirWindow, ...tvOnAirPage2]) {
        if (!tv || !tv.id) continue;
        if (!tv.poster_path && !tv.backdrop_path) continue;
        const prev = tvCandidatesMap.get(tv.id);
        if (!prev || (tv.popularity || 0) > (prev.popularity || 0)) {
          tvCandidatesMap.set(tv.id, tv);
        }
      }

      const topTvCandidates = Array.from(tvCandidatesMap.values())
        .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
        .slice(0, 36);

      const tvDetails = await Promise.all(
        topTvCandidates.map((cand) =>
          fetchTmdb(`/tv/${cand.id}`, {}, 30 * 60 * 1000)
            .then((d) => ({ cand, detail: d as RawTvDetail }))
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
        let matchedEp: RawTvDetail['next_episode_to_air'] = null;

        if (nextDate && dayKeySet.has(nextDate)) {
          matchedDate = nextDate;
          matchedEp = nextEp;
        } else if (lastDate && dayKeySet.has(lastDate) && lastDate === startDate) {
          matchedDate = lastDate;
          matchedEp = lastEp;
        } else if (firstAir && dayKeySet.has(firstAir)) {
          matchedDate = firstAir;
          matchedEp = {
            air_date: firstAir,
            season_number: 1,
            episode_number: 1,
            name: 'Series Premiere',
          };
        }

        if (!matchedDate) continue;
        seenKeys.add(dedupeKey);

        const seasonNum =
          typeof matchedEp?.season_number === 'number' ? matchedEp.season_number : 1;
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
          popularity:
            typeof detail.popularity === 'number'
              ? detail.popularity
              : cand.popularity || 0,
          voteAverage:
            typeof detail.vote_average === 'number'
              ? detail.vote_average
              : cand.vote_average || 0,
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

      const days = dayMeta.map((meta) => {
        const rawItems = dayBuckets.get(meta.date) || [];
        const sortedItems = rawItems
          .sort((a, b) => b.popularity - a.popularity)
          .slice(0, 20);
        return {
          ...meta,
          items: sortedItems,
        };
      });

      const payload = {
        startDate,
        endDate,
        days,
      };
      setInCache(routeCacheKey, payload, 15 * 60 * 1000);
      res.json(payload);
    })
  );

  // Trending
  app.get(
    '/api/tmdb/trending/:mediaType/:timeWindow',
    asyncRoute(async (req, res) => {
      const mediaType = req.params.mediaType;
      const timeWindow = req.params.timeWindow;
      if (!['all', 'movie', 'tv'].includes(mediaType) || !['day', 'week'].includes(timeWindow)) {
        res.status(400).json({ error: 'Invalid trending media type or time window.' });
        return;
      }
      const data = await fetchTmdb(
        `/trending/${mediaType}/${timeWindow}`,
        { page: parsePage(req.query.page) },
        5 * 60 * 1000
      );
      res.json(data);
    })
  );

  // Movie & TV lists
  const ALLOWED_MOVIE_LISTS = new Set(['popular', 'top_rated', 'upcoming', 'now_playing']);
  app.get(
    '/api/tmdb/movie/list/:category',
    asyncRoute(async (req, res) => {
      const { category } = req.params;
      if (!ALLOWED_MOVIE_LISTS.has(category)) {
        res.status(400).json({ error: 'Invalid movie list category.' });
        return;
      }
      const data = await fetchTmdb(
        `/movie/${category}`,
        { page: parsePage(req.query.page) },
        5 * 60 * 1000
      );
      res.json(data);
    })
  );

  const ALLOWED_TV_LISTS = new Set(['popular', 'top_rated', 'on_the_air', 'airing_today']);
  app.get(
    '/api/tmdb/tv/list/:category',
    asyncRoute(async (req, res) => {
      const { category } = req.params;
      if (!ALLOWED_TV_LISTS.has(category)) {
        res.status(400).json({ error: 'Invalid TV list category.' });
        return;
      }
      const data = await fetchTmdb(
        `/tv/${category}`,
        { page: parsePage(req.query.page) },
        5 * 60 * 1000
      );
      res.json(data);
    })
  );

  const TRUE_CRIME_GENRE_ID = 99080;
  const HARRY_POTTER_GENRE_ID = 99081;
  const ANIME_GENRE_ID = 99082;
  const HORROR_GENRE_ID = 27;
  const THRILLER_GENRE_ID = 53;

  const TV_HORROR_KEYWORD_TERMS = [
    'horror',
    'supernatural horror',
    'slasher',
    'zombie',
    'haunted house',
    'body horror',
    'psychological horror',
    'folk horror',
  ];
  const TV_THRILLER_KEYWORD_TERMS = [
    'thriller',
    'psychological thriller',
    'suspense',
    'crime thriller',
    'spy thriller',
    'political thriller',
    'mystery thriller',
  ];

  async function resolveTmdbKeywordIds(terms: string[]): Promise<number[]> {
    const matches = await Promise.all(
      terms.map(async (term) => {
        try {
          const data = (await fetchTmdb(
            '/search/keyword',
            { query: term },
            24 * 60 * 60 * 1000
          )) as { results?: Array<{ id: number; name: string }> };
          const list = Array.isArray(data?.results) ? data.results : [];
          const lower = term.toLowerCase();
          const exact = list.find((k) => k.name.toLowerCase() === lower);
          if (exact && Number.isFinite(exact.id)) return exact.id;
          const boundary = new RegExp(`\\b${lower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
          const partial = list.find((k) => boundary.test(k.name));
          return partial && Number.isFinite(partial.id) ? partial.id : null;
        } catch {
          return null;
        }
      })
    );
    return Array.from(new Set(matches.filter((id): id is number => typeof id === 'number' && id > 0)));
  }

  function insertGenreAlphabetically(list: TmdbGenre[], genre: TmdbGenre): void {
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

  // Genres
  app.get(
    '/api/tmdb/genres/:mediaType',
    asyncRoute(async (req, res) => {
      const { mediaType } = req.params;
      if (mediaType !== 'movie' && mediaType !== 'tv') {
        res.status(400).json({ error: 'Invalid genre media type.' });
        return;
      }
      const data = (await fetchTmdb(`/genre/${mediaType}/list`, {}, 60 * 60 * 1000)) as {
        genres: TmdbGenre[];
      };
      const genres = data.genres || [];
      const next = [...genres];
      if (!next.some((g) => g.id === ANIME_GENRE_ID || g.name.toLowerCase() === 'anime')) {
        const animIdx = next.findIndex((g) => g.id === 16 || g.name.toLowerCase() === 'animation');
        const insertAt = animIdx >= 0 ? animIdx + 1 : next.length;
        next.splice(insertAt, 0, { id: ANIME_GENRE_ID, name: 'Anime' });
      }
      if (mediaType === 'movie') {
        if (!next.some((g) => g.id === TRUE_CRIME_GENRE_ID)) {
          const crimeIdx = next.findIndex((g) => g.id === 80 || g.name.toLowerCase() === 'crime');
          const insertAt = crimeIdx >= 0 ? crimeIdx + 1 : next.length;
          next.splice(insertAt, 0, { id: TRUE_CRIME_GENRE_ID, name: 'True Crime' });
        }
        if (!next.some((g) => g.id === HARRY_POTTER_GENRE_ID)) {
          const fantasyIdx = next.findIndex((g) => g.id === 14 || g.name.toLowerCase() === 'fantasy');
          const insertAt = fantasyIdx >= 0 ? fantasyIdx + 1 : 0;
          next.splice(insertAt, 0, { id: HARRY_POTTER_GENRE_ID, name: 'Harry Potter' });
        }
      } else {
        insertGenreAlphabetically(next, { id: HORROR_GENRE_ID, name: 'Horror' });
        insertGenreAlphabetically(next, { id: THRILLER_GENRE_ID, name: 'Thriller' });
      }
      res.json({ genres: next });
    })
  );

  // Discover by genre
  app.get(
    '/api/tmdb/discover/:mediaType',
    asyncRoute(async (req, res) => {
      const { mediaType } = req.params;
      if (mediaType !== 'movie' && mediaType !== 'tv') {
        res.status(400).json({ error: 'Invalid discover media type.' });
        return;
      }

      const genresStr = typeof req.query.with_genres === 'string' ? req.query.with_genres : '';
      const genreIdList = genresStr.split(',').map(Number).filter((n) => Number.isFinite(n) && n > 0);

      if (mediaType === 'movie' && genreIdList.includes(HARRY_POTTER_GENRE_ID)) {
        const hpIds = [671, 672, 673, 674, 675, 767, 12444, 12445];
        const results = await Promise.all(
          hpIds.map(async (id) => {
            try {
              return await fetchTmdb(`/movie/${id}`, {}, 15 * 60 * 1000);
            } catch {
              return null;
            }
          })
        );
        const valid = results.filter((r): r is unknown => r !== null);
        res.json({
          page: 1,
          results: valid,
          total_pages: 1,
          total_results: valid.length,
        });
        return;
      }

      const allowedSorts = new Set([
        'popularity.desc',
        'vote_average.desc',
        'vote_count.desc',
        'primary_release_date.desc',
        'first_air_date.desc',
      ]);
      const rawSort = typeof req.query.sort_by === 'string' ? req.query.sort_by : 'popularity.desc';
      const sortBy = allowedSorts.has(rawSort) ? rawSort : 'popularity.desc';
      const rawGenres = parseGenres(req.query.with_genres);
      const isAnimeQuery = genreIdList.includes(ANIME_GENRE_ID);
      const isTvHorror = mediaType === 'tv' && genreIdList.includes(HORROR_GENRE_ID);
      const isTvThriller = mediaType === 'tv' && genreIdList.includes(THRILLER_GENRE_ID);

      const expandedSet = new Set<number>();
      if (rawGenres) {
        for (const id of rawGenres.split(',').map(Number)) {
          if (id === ANIME_GENRE_ID) {
            expandedSet.add(16);
          } else if (id === TRUE_CRIME_GENRE_ID) {
            expandedSet.add(99);
            expandedSet.add(80);
          } else if (mediaType === 'tv' && (id === HORROR_GENRE_ID || id === THRILLER_GENRE_ID)) {
            // Handled via TMDB keyword discovery below since TMDB TV genres do not natively index 27/53
          } else if (id > 0) {
            expandedSet.add(id);
          }
        }
      }

      let tvKeywordFilter = '';
      if (isTvHorror || isTvThriller) {
        const keywordTerms: string[] = [];
        if (isTvHorror) keywordTerms.push(...TV_HORROR_KEYWORD_TERMS);
        if (isTvThriller) keywordTerms.push(...TV_THRILLER_KEYWORD_TERMS);
        const keywordIds = await resolveTmdbKeywordIds(keywordTerms);
        if (keywordIds.length > 0) {
          tvKeywordFilter = keywordIds.join('|');
        } else if (expandedSet.size === 0) {
          if (isTvHorror) {
            expandedSet.add(9648);
            expandedSet.add(10765);
          }
          if (isTvThriller) {
            expandedSet.add(80);
            expandedSet.add(9648);
          }
        }
      }

      const expandedGenres = Array.from(expandedSet).join(',');

      const params: Record<string, string> = {
        page: parsePage(req.query.page),
        sort_by: sortBy,
        include_adult: 'false',
      };
      if (expandedGenres) params.with_genres = expandedGenres;
      if (tvKeywordFilter) params.with_keywords = tvKeywordFilter;
      if (isTvHorror) params.without_genres = '10762';

      const rawOrigLang =
        typeof req.query.with_original_language === 'string'
          ? req.query.with_original_language.trim().toLowerCase()
          : '';
      const isExplicitAnime = isAnimeQuery || rawOrigLang === 'ja';
      const excludeJapaneseAnimation = !isExplicitAnime && expandedSet.has(16);

      if (isAnimeQuery) {
        params.with_original_language = 'ja';
      } else if (/^[a-z]{2}$/.test(rawOrigLang)) {
        params.with_original_language = rawOrigLang;
      }

      if (excludeJapaneseAnimation) {
        params.without_keywords = '210024';
      }

      const minRating = parseFloatBounded(req.query['vote_average.gte'], 0, 10);
      if (minRating) params['vote_average.gte'] = minRating;

      const minVotes = parseIntBounded(req.query['vote_count.gte'], 0, 50000);
      if (minVotes) {
        params['vote_count.gte'] = minVotes;
      } else if (sortBy === 'vote_average.desc') {
        params['vote_count.gte'] = isTvHorror || isTvThriller ? '50' : '200';
      }

      if (mediaType === 'movie') {
        const gte = parseIsoDate(req.query['primary_release_date.gte']);
        const lte = parseIsoDate(req.query['primary_release_date.lte']);
        if (gte) params['primary_release_date.gte'] = gte;
        if (lte) params['primary_release_date.lte'] = lte;
      } else {
        const gte = parseIsoDate(req.query['first_air_date.gte']);
        const lte = parseIsoDate(req.query['first_air_date.lte']);
        if (gte) params['first_air_date.gte'] = gte;
        if (lte) params['first_air_date.lte'] = lte;
      }

      const runtimeMin = parseIntBounded(req.query['with_runtime.gte'], 1, 600);
      const runtimeMax = parseIntBounded(req.query['with_runtime.lte'], 1, 600);
      if (runtimeMin) params['with_runtime.gte'] = runtimeMin;
      if (runtimeMax) params['with_runtime.lte'] = runtimeMax;

      const rawWatchProviders =
        typeof req.query.with_watch_providers === 'string'
          ? req.query.with_watch_providers.trim()
          : '';
      if (rawWatchProviders && /^\d+([|,]\d+)*$/.test(rawWatchProviders) && rawWatchProviders.length <= 60) {
        params.with_watch_providers = rawWatchProviders;
        const rawRegion =
          typeof req.query.watch_region === 'string'
            ? req.query.watch_region.trim().toUpperCase()
            : '';
        params.watch_region = /^[A-Z]{2}$/.test(rawRegion) ? rawRegion : 'GB';

        const allowedMonetization = new Set(['flatrate', 'free', 'ads', 'rent', 'buy']);
        const rawMonetization =
          typeof req.query.with_watch_monetization_types === 'string'
            ? req.query.with_watch_monetization_types.trim().toLowerCase()
            : '';
        const monetizationTokens = rawMonetization
          .split(/[|,]/)
          .filter((t) => allowedMonetization.has(t));
        params.with_watch_monetization_types =
          monetizationTokens.length > 0 ? monetizationTokens.join('|') : 'flatrate';
      }

      const rawWithoutWatchProviders =
        typeof req.query.without_watch_providers === 'string'
          ? req.query.without_watch_providers.trim()
          : '';
      if (
        rawWithoutWatchProviders &&
        /^\d+([|,]\d+)*$/.test(rawWithoutWatchProviders) &&
        rawWithoutWatchProviders.length <= 80
      ) {
        params.without_watch_providers = rawWithoutWatchProviders;
        if (!params.watch_region) {
          const rawRegion =
            typeof req.query.watch_region === 'string'
              ? req.query.watch_region.trim().toUpperCase()
              : '';
          params.watch_region = /^[A-Z]{2}$/.test(rawRegion) ? rawRegion : 'GB';
        }
      }

      const rawNetworks =
        typeof req.query.with_networks === 'string' ? req.query.with_networks.trim() : '';
      if (rawNetworks && /^\d+([|,]\d+)*$/.test(rawNetworks) && rawNetworks.length <= 60) {
        params.with_networks = rawNetworks;
      }

      const rawCompanies =
        typeof req.query.with_companies === 'string' ? req.query.with_companies.trim() : '';
      if (rawCompanies && /^\d+([|,]\d+)*$/.test(rawCompanies) && rawCompanies.length <= 80) {
        params.with_companies = rawCompanies;
      }

      if (!excludeJapaneseAnimation) {
        const data = (await fetchTmdb(`/discover/${mediaType}`, params, 5 * 60 * 1000)) as {
          results?: unknown[];
        };
        if (
          (isTvHorror || isTvThriller) &&
          Array.isArray(data?.results) &&
          data.results.length === 0 &&
          params.with_keywords
        ) {
          const fallbackParams = { ...params };
          delete fallbackParams.with_keywords;
          if (!fallbackParams.with_genres) {
            fallbackParams.with_genres = isTvHorror ? '9648,10765' : '80,9648';
          }
          const fallbackData = await fetchTmdb(`/discover/${mediaType}`, fallbackParams, 5 * 60 * 1000);
          res.json(fallbackData);
          return;
        }
        res.json(data);
        return;
      }

      const requestedPage = Number(params.page) || 1;
      type DiscoverPage = {
        page: number;
        results: Array<{ id: number; original_language?: string }>;
        total_pages: number;
        total_results: number;
      };

      const firstData = (await fetchTmdb(
        `/discover/${mediaType}`,
        params,
        5 * 60 * 1000
      )) as DiscoverPage;

      const seenIds = new Set<number>();
      const nonJapaneseResults: Array<{ id: number; original_language?: string }> = [];
      const pushFiltered = (items: Array<{ id: number; original_language?: string }> = []) => {
        for (const item of items) {
          if (item.original_language === 'ja' || seenIds.has(item.id)) continue;
          seenIds.add(item.id);
          nonJapaneseResults.push(item);
        }
      };

      pushFiltered(firstData.results);

      const maxPages = Math.min(500, firstData.total_pages || 1);
      if (nonJapaneseResults.length < 20 && requestedPage < maxPages) {
        const extraPageNumbers = [requestedPage + 1, requestedPage + 2].filter(
          (p) => p <= maxPages
        );
        const extraPages = await Promise.all(
          extraPageNumbers.map((p) =>
            fetchTmdb(
              `/discover/${mediaType}`,
              { ...params, page: String(p) },
              5 * 60 * 1000
            )
              .then((d) => d as DiscoverPage)
              .catch(() => null)
          )
        );
        for (const extra of extraPages) {
          if (extra) pushFiltered(extra.results);
          if (nonJapaneseResults.length >= 20) break;
        }
      }

      res.json({
        page: requestedPage,
        results: nonJapaneseResults.slice(0, 20),
        total_pages: firstData.total_pages || 1,
        total_results: firstData.total_results || nonJapaneseResults.length,
      });
    })
  );

  // Watch providers list by region (official logos & availability)
  app.get(
    '/api/tmdb/watch/providers/:mediaType',
    asyncRoute(async (req, res) => {
      const { mediaType } = req.params;
      if (mediaType !== 'movie' && mediaType !== 'tv') {
        res.status(400).json({ error: 'Invalid watch provider media type.' });
        return;
      }
      const rawRegion =
        typeof req.query.watch_region === 'string'
          ? req.query.watch_region.trim().toUpperCase()
          : 'GB';
      const watchRegion = /^[A-Z]{2}$/.test(rawRegion) ? rawRegion : 'GB';
      const data = await fetchTmdb(
        `/watch/providers/${mediaType}`,
        { watch_region: watchRegion },
        24 * 60 * 60 * 1000
      );
      res.json(data);
    })
  );

  // Batch movie HD / CAM quality detection from TMDB release_dates (cached 12h)
  type DetectedQuality = 'HD' | 'CAM' | null;
  const QUALITY_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
  const movieQualityCache = new Map<number, { quality: DetectedQuality; expiresAt: number }>();
  const inflightQualityLookups = new Map<number, Promise<DetectedQuality>>();

  function hasStreamingProvider(watchProviders: unknown): boolean {
    if (!watchProviders || typeof watchProviders !== 'object') return false;
    const wp = watchProviders as {
      results?: Record<
        string,
        {
          flatrate?: unknown[];
          free?: unknown[];
          ads?: unknown[];
          rent?: unknown[];
          buy?: unknown[];
        }
      >;
    };
    const results = wp.results;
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

  function evaluateMovieQualityFromTmdb(data: unknown): DetectedQuality {
    if (!data || typeof data !== 'object') return null;
    const movie = data as {
      release_date?: string;
      release_dates?: {
        results?: Array<{
          iso_3166_1?: string;
          release_dates?: Array<{ type?: number; release_date?: string }>;
        }>;
      };
      'watch/providers'?: unknown;
    };

    // Anything available on any streaming, free, ad-supported, rent, or buy platform is guaranteed HD
    if (hasStreamingProvider(movie['watch/providers'])) {
      return 'HD';
    }

    const nowMs = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const results = movie.release_dates?.results || [];
    const preferred = new Set(['US', 'GB', 'CA', 'AU', 'DE', 'FR']);

    let earliestDigitalMs = Infinity;
    let earliestTheatricalMs = Infinity;
    let hasAnyFuture = false;

    const inspectEntries = (entries: typeof results) => {
      for (const region of entries) {
        for (const entry of region.release_dates || []) {
          if (!entry.release_date) continue;
          const ms = Date.parse(entry.release_date);
          if (!Number.isFinite(ms)) continue;
          if (ms > nowMs) {
            hasAnyFuture = true;
            continue;
          }
          // TMDB release types: 2 = Limited Theatrical, 3 = Theatrical, 4 = Digital, 5 = Physical
          if (entry.type === 4 || entry.type === 5) {
            if (ms < earliestDigitalMs) earliestDigitalMs = ms;
          } else if (entry.type === 2 || entry.type === 3) {
            if (ms < earliestTheatricalMs) earliestTheatricalMs = ms;
          }
        }
      }
    };

    const preferredEntries = results.filter((r) => r.iso_3166_1 && preferred.has(r.iso_3166_1));
    inspectEntries(preferredEntries.length > 0 ? preferredEntries : results);
    // Also check global releases for digital availability if preferred regions didn't have one yet
    if (!Number.isFinite(earliestDigitalMs) && preferredEntries.length > 0) {
      inspectEntries(results);
    }

    if (Number.isFinite(earliestDigitalMs)) {
      return 'HD';
    }

    if (Number.isFinite(earliestTheatricalMs)) {
      const daysSinceTheater = (nowMs - earliestTheatricalMs) / dayMs;
      return daysSinceTheater <= 120 ? 'CAM' : 'HD';
    }

    if (movie.release_date) {
      const primaryMs = Date.parse(movie.release_date);
      if (Number.isFinite(primaryMs)) {
        if (primaryMs > nowMs) return null;
        const daysSincePrimary = (nowMs - primaryMs) / dayMs;
        return daysSincePrimary <= 90 ? 'CAM' : 'HD';
      }
    }

    return hasAnyFuture ? null : 'HD';
  }

  async function lookupMovieQuality(id: number): Promise<DetectedQuality> {
    const cached = movieQualityCache.get(id);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.quality;
    }
    const existing = inflightQualityLookups.get(id);
    if (existing) return existing;

    const task = fetchTmdb(
      `/movie/${id}`,
      { append_to_response: 'release_dates,watch/providers' },
      QUALITY_CACHE_TTL_MS
    )
      .then((movieData) => {
        const quality = evaluateMovieQualityFromTmdb(movieData);
        movieQualityCache.set(id, {
          quality,
          expiresAt: Date.now() + QUALITY_CACHE_TTL_MS,
        });
        return quality;
      })
      .catch(() => null)
      .finally(() => {
        inflightQualityLookups.delete(id);
      });

    inflightQualityLookups.set(id, task);
    return task;
  }

  app.get(
    '/api/tmdb/qualities',
    asyncRoute(async (req, res) => {
      const rawMovies = typeof req.query.movies === 'string' ? req.query.movies : '';
      const ids = Array.from(
        new Set(
          rawMovies
            .split(',')
            .map((part) => parsePositiveInt(part.trim()))
            .filter((n): n is number => n !== null)
        )
      ).slice(0, 40);

      const qualities: Record<string, DetectedQuality> = {};
      if (ids.length === 0) {
        res.json({ qualities });
        return;
      }

      // Limit concurrent upstream TMDB requests to 6
      const batchSize = 6;
      for (let i = 0; i < ids.length; i += batchSize) {
        const slice = ids.slice(i, i + batchSize);
        const results = await Promise.all(
          slice.map(async (id) => ({ id, quality: await lookupMovieQuality(id) }))
        );
        for (const r of results) {
          qualities[String(r.id)] = r.quality;
        }
      }

      res.json({ qualities });
    })
  );

  // Search (movie, tv, person, multi, collection)
  app.get(
    '/api/tmdb/search/:searchType',
    asyncRoute(async (req, res) => {
      const { searchType } = req.params;
      if (!['movie', 'tv', 'person', 'multi', 'collection'].includes(searchType)) {
        res.status(400).json({ error: 'Invalid search type.' });
        return;
      }
      const rawQuery = typeof req.query.query === 'string' ? req.query.query.trim() : '';
      if (!rawQuery || rawQuery.length > 120) {
        res.status(400).json({ error: 'Search query must be between 1 and 120 characters.' });
        return;
      }
      const data = await fetchTmdb(
        `/search/${searchType}`,
        searchType === 'collection'
          ? { query: rawQuery, page: parsePage(req.query.page) }
          : { query: rawQuery, page: parsePage(req.query.page), include_adult: 'false' },
        2 * 60 * 1000
      );
      res.json(data);
    })
  );

  // Movie Brief (lightweight metadata only — used by Movie Marathon film resolution)
  app.get(
    '/api/tmdb/movie/:id/brief',
    asyncRoute(async (req, res) => {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid movie ID.' });
        return;
      }
      const data = await fetchTmdb(`/movie/${id}`, {}, 24 * 60 * 60 * 1000);
      res.json(data);
    })
  );

  // Movie Details (with credits, videos, release_dates, recommendations, similar, watch/providers)
  app.get(
    '/api/tmdb/movie/:id',
    asyncRoute(async (req, res) => {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid movie ID.' });
        return;
      }
      const data = await fetchTmdb(
        `/movie/${id}`,
        { append_to_response: 'credits,videos,release_dates,recommendations,similar,watch/providers' },
        15 * 60 * 1000
      );
      res.json(data);
    })
  );

  // Collection Details (TMDB film franchises — used by Movie Marathon admin)
  app.get(
    '/api/tmdb/collection/:id',
    asyncRoute(async (req, res) => {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid collection ID.' });
        return;
      }
      const data = await fetchTmdb(`/collection/${id}`, {}, 24 * 60 * 60 * 1000);
      res.json(data);
    })
  );

  // TV Show Details (with credits, videos, content_ratings, recommendations, similar, watch/providers)
  app.get(
    '/api/tmdb/tv/:id',
    asyncRoute(async (req, res) => {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid TV show ID.' });
        return;
      }
      const data = await fetchTmdb(
        `/tv/${id}`,
        { append_to_response: 'credits,videos,content_ratings,recommendations,similar,watch/providers' },
        15 * 60 * 1000
      );
      res.json(data);
    })
  );

  // Watch providers for a specific movie or TV show
  app.get(
    '/api/tmdb/:mediaType/:id/watch/providers',
    asyncRoute(async (req, res) => {
      const { mediaType, id: rawId } = req.params;
      if (mediaType !== 'movie' && mediaType !== 'tv') {
        res.status(400).json({ error: 'Invalid media type.' });
        return;
      }
      const id = parsePositiveInt(rawId);
      if (!id) {
        res.status(400).json({ error: 'Invalid title ID.' });
        return;
      }
      const data = await fetchTmdb(
        `/${mediaType}/${id}/watch/providers`,
        {},
        30 * 60 * 1000
      );
      res.json(data);
    })
  );

  // TV Season Episodes
  app.get(
    '/api/tmdb/tv/:id/season/:seasonNumber',
    asyncRoute(async (req, res) => {
      const id = parsePositiveInt(req.params.id);
      const seasonNumber = parsePositiveInt(req.params.seasonNumber, 200);
      if (!id || seasonNumber === null) {
        res.status(400).json({ error: 'Invalid TV show ID or season number.' });
        return;
      }
      const data = await fetchTmdb(`/tv/${id}/season/${seasonNumber}`, {}, 15 * 60 * 1000);
      res.json(data);
    })
  );

  // Person Details + Filmography
  app.get(
    '/api/tmdb/person/:id',
    asyncRoute(async (req, res) => {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid person ID.' });
        return;
      }
      const data = await fetchTmdb(
        `/person/${id}`,
        { append_to_response: 'combined_credits' },
        30 * 60 * 1000
      );
      res.json(data);
    })
  );

  // Skip Intro / Recap / Outro timestamps (TheIntroDB v4 + IntroDB.app)
  app.get(
    '/api/intro',
    asyncRoute(async (req, res) => {
      const mediaType = req.query.mediaType === 'tv' ? 'tv' : 'movie';
      const tmdbId = parsePositiveInt(
        typeof req.query.tmdbId === 'string' ? req.query.tmdbId : undefined
      );
      if (!tmdbId) {
        res.status(400).json({ error: 'Invalid TMDB ID.', segments: [] });
        return;
      }

      const season =
        mediaType === 'tv'
          ? parsePositiveInt(
              typeof req.query.season === 'string' ? req.query.season : '1',
              200
            ) ?? 1
          : 0;
      const episode =
        mediaType === 'tv'
          ? parsePositiveInt(
              typeof req.query.episode === 'string' ? req.query.episode : '1',
              2000
            ) ?? 1
          : 0;

      const cacheKey = `intro:${mediaType}:${tmdbId}:s${season}:e${episode}`;
      const cached = getFromCache(cacheKey);
      if (cached !== null) {
        res.json(cached);
        return;
      }

      interface NormalizedSkipSegment {
        type: 'recap' | 'intro' | 'outro';
        label: string;
        startSeconds: number;
        endSeconds: number;
        source: 'database';
      }

      const fetchWithTimeout = async (url: string, timeoutMs = 3500) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
          const response = await fetch(url, {
            headers: { Accept: 'application/json' },
            signal: controller.signal,
          });
          if (!response.ok) return null;
          return (await response.json()) as Record<string, unknown>;
        } catch {
          return null;
        } finally {
          clearTimeout(timer);
        }
      };

      const theIntroDbUrl =
        mediaType === 'tv'
          ? `https://api.theintrodb.org/v4/media?tmdb_id=${tmdbId}&season=${season}&episode=${episode}`
          : `https://api.theintrodb.org/v4/media?tmdb_id=${tmdbId}`;

      // Resolve IMDb ID via TMDB external_ids if available so IntroDB.app can also be queried
      const getImdbId = async (): Promise<string | null> => {
        try {
          const ext = (await fetchTmdb(
            `/${mediaType}/${tmdbId}/external_ids`,
            {},
            24 * 60 * 60 * 1000
          )) as { imdb_id?: string | null };
          return ext?.imdb_id && /^tt\d+$/i.test(ext.imdb_id) ? ext.imdb_id : null;
        } catch {
          return null;
        }
      };

      const [theIntroData, imdbId] = await Promise.all([
        fetchWithTimeout(theIntroDbUrl),
        getImdbId(),
      ]);

      const introDbAppUrl = imdbId
        ? mediaType === 'tv'
          ? `https://api.introdb.app/segments?imdb_id=${encodeURIComponent(imdbId)}&season=${season}&episode=${episode}`
          : `https://api.introdb.app/segments?imdb_id=${encodeURIComponent(imdbId)}&is_movie=true`
        : null;

      const introDbAppData = introDbAppUrl ? await fetchWithTimeout(introDbAppUrl) : null;

      const segmentMap = new Map<'recap' | 'intro' | 'outro', NormalizedSkipSegment>();

      const registerSegment = (
        type: 'recap' | 'intro' | 'outro',
        label: string,
        startSeconds: number,
        endSeconds: number
      ) => {
        if (
          !Number.isFinite(startSeconds) ||
          !Number.isFinite(endSeconds) ||
          startSeconds < 0 ||
          endSeconds <= startSeconds + 2
        ) {
          return;
        }
        if (!segmentMap.has(type)) {
          segmentMap.set(type, {
            type,
            label,
            startSeconds: Math.round(startSeconds * 10) / 10,
            endSeconds: Math.round(endSeconds * 10) / 10,
            source: 'database',
          });
        }
      };

      // 1. Parse recap and intro first (TheIntroDB v4 -> IntroDB.app fallback)
      if (theIntroData) {
        const parseMsList = (
          key: string,
          type: 'recap' | 'intro',
          label: string
        ) => {
          const arr = theIntroData[key];
          if (!Array.isArray(arr) || arr.length === 0) return;
          const first = arr[0] as { start_ms?: number | null; end_ms?: number | null };
          if (typeof first?.start_ms === 'number' && typeof first?.end_ms === 'number') {
            registerSegment(type, label, first.start_ms / 1000, first.end_ms / 1000);
          }
        };
        parseMsList('recap', 'recap', 'Skip Recap');
        parseMsList('intro', 'intro', 'Skip Intro');
      }

      const parseAppSeg = (
        key: string,
        type: 'recap' | 'intro' | 'outro',
        label: string
      ) => {
        if (!introDbAppData) return;
        const seg = introDbAppData[key] as
          | { start_sec?: number; end_sec?: number; start_ms?: number; end_ms?: number }
          | null
          | undefined;
        if (!seg) return;
        const start =
          typeof seg.start_sec === 'number'
            ? seg.start_sec
            : typeof seg.start_ms === 'number'
              ? seg.start_ms / 1000
              : NaN;
        const end =
          typeof seg.end_sec === 'number'
            ? seg.end_sec
            : typeof seg.end_ms === 'number'
              ? seg.end_ms / 1000
              : NaN;
        registerSegment(type, label, start, end);
      };

      parseAppSeg('recap', 'recap', 'Skip Recap');
      parseAppSeg('intro', 'intro', 'Skip Intro');

      // 2. Parse end credits (prefer IntroDB.app outro, fallback to TheIntroDB last credits block after intro)
      parseAppSeg('outro', 'outro', 'Skip Credits');
      if (!segmentMap.has('outro') && theIntroData && Array.isArray(theIntroData.credits)) {
        const introEnd = segmentMap.get('intro')?.endSeconds ?? 0;
        const creditsArr = theIntroData.credits as Array<{
          start_ms?: number | null;
          end_ms?: number | null;
        }>;
        const validEndCredits = [...creditsArr]
          .reverse()
          .find(
            (c) =>
              typeof c?.start_ms === 'number' &&
              typeof c?.end_ms === 'number' &&
              c.start_ms / 1000 >= Math.max(300, introEnd + 60)
          );
        if (
          validEndCredits &&
          typeof validEndCredits.start_ms === 'number' &&
          typeof validEndCredits.end_ms === 'number'
        ) {
          registerSegment(
            'outro',
            'Skip Credits',
            validEndCredits.start_ms / 1000,
            validEndCredits.end_ms / 1000
          );
        }
      }

      const segments = Array.from(segmentMap.values()).sort(
        (a, b) => a.startSeconds - b.startSeconds
      );
      const payload = { segments };
      setInCache(cacheKey, payload, 60 * 60 * 1000);
      res.json(payload);
    })
  );

  const CINESRC_FALLBACK_SERVERS = [
    { id: 'nebula', name: 'Nebula', featured: true, rank: 120, flags: ['us'] },
    { id: 'light', name: 'Light', rank: 111, flags: ['us'] },
    { id: 'flux', name: 'Flux', rank: 110.5, flags: ['us'] },
    { id: 'erebus', name: 'Erebus', rank: 100, flags: ['us'] },
    { id: 'ember', name: 'Ember', rank: 99.5, flags: ['us'] },
    { id: 'comet', name: 'Comet', rank: 99, flags: ['us'] },
    { id: 'frost', name: 'Frost', rank: 98.5, flags: ['us'] },
    { id: 'wave', name: 'Wave', rank: 98, flags: ['us'] },
    { id: 'orbit', name: 'Orbit', rank: 92, flags: ['us'] },
    { id: 'storm', name: 'Storm', rank: 91, flags: ['us'] },
    { id: 'aurora', name: 'Aurora', rank: 90, flags: ['us'] },
    { id: 'river', name: 'River', rank: 88, flags: ['us'] },
    { id: 'surge', name: 'Surge', rank: 86, flags: ['us'] },
    { id: 'mist', name: 'Mist', rank: 85, flags: ['us'] },
    { id: 'tempest', name: 'Tempest', rank: 81, flags: ['us'] },
    { id: 'thunder', name: 'Thunder', rank: 80, flags: ['us'] },
    { id: 'paris', name: 'Paris', regionLabel: 'FR / EN', rank: 72, flags: ['fr'] },
    { id: 'brisa', name: 'Brisa', regionLabel: 'ES / LAT', rank: 62, flags: ['mx'] },
  ];

  // Live CineSRC streaming server list (auto-syncs any newly added servers on CineSRC)
  app.get('/api/cinesrc/servers', async (_req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    const cacheKey = 'cinesrc:servers:list';
    const cached = getFromCache(cacheKey);
    if (cached !== null) {
      res.json(cached);
      return;
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const upstream = await fetch('https://cinesrc.st/embed/movie/550', {
          method: 'POST',
          headers: {
            'Next-Action': '002b8fd2ba06314f3861ef8f42c2c717e9d7456a38',
            Accept: 'text/x-component',
            'Content-Type': 'text/plain;charset=UTF-8',
            'User-Agent': 'Mozilla/5.0',
          },
          body: '[]',
          signal: controller.signal,
        });

        if (upstream.ok) {
          const text = await upstream.text();
          const line = text
            .split('\n')
            .find((l) => l.startsWith('1:['));
          if (line) {
            const rawList = JSON.parse(line.slice(2)) as Array<{
              id?: string;
              name?: string;
              rank?: number;
              flags?: string[];
            }>;
            const normalized = rawList
              .filter((s) => typeof s.id === 'string' && typeof s.name === 'string')
              .map((s) => {
                const rawName = String(s.name);
                const featured = rawName.includes('⭐') || s.id === 'nebula';
                const cleanName = rawName
                  .replace(/^[\u2B50\uFE0F\s]+/g, '')
                  .replace(/\s*\(([^)]+)\)\s*$/, '')
                  .trim();
                const parenMatch = rawName.match(/\(([^)]+)\)/);
                const regionLabel = parenMatch
                  ? parenMatch[1].replace('&', ' / ').replace('ENG', 'EN')
                  : undefined;
                return {
                  id: String(s.id),
                  name: cleanName || rawName,
                  ...(regionLabel ? { regionLabel } : {}),
                  ...(featured ? { featured: true } : {}),
                  rank: typeof s.rank === 'number' ? s.rank : 0,
                  flags: Array.isArray(s.flags) ? s.flags : [],
                };
              });

            if (normalized.length > 0) {
              const payload = { servers: normalized, live: true };
              setInCache(cacheKey, payload, 5 * 60 * 1000);
              res.json(payload);
              return;
            }
          }
        }
      } finally {
        clearTimeout(timeout);
      }
    } catch {
      // Fall back to verified CineSRC server catalog
    }

    const fallbackPayload = { servers: CINESRC_FALLBACK_SERVERS, live: false };
    setInCache(cacheKey, fallbackPayload, 60 * 1000);
    res.json(fallbackPayload);
  });

  // ==========================================
  // CodeSpecters Backup Player (Server-Side Secret Resolver)
  // ==========================================

  interface BackupResolveCacheEntry {
    embedUrl: string;
    origin: string;
    supportsOverlay: boolean;
    expiresAt: number;
  }

  const backupResolveCache = new Map<string, BackupResolveCacheEntry>();
  const EMBEDMASTER_ORIGIN = 'https://embedmaster.link';

  function isSafeExternalHttpsUrl(raw: string): URL | null {
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== 'https:') return null;
      const host = parsed.hostname.toLowerCase();
      if (
        !host ||
        host === 'localhost' ||
        host.endsWith('.local') ||
        host.endsWith('.internal') ||
        /^(\d{1,3}\.){3}\d{1,3}$/.test(host) ||
        host.startsWith('[')
      ) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  function parseBackupMediaQuery(
    req: Request
  ): { mediaType: 'movie' | 'tv'; tmdbId: number; season: number; episode: number } | null {
    const mediaType =
      req.query.mediaType === 'tv' ? 'tv' : req.query.mediaType === 'movie' ? 'movie' : '';
    const tmdbId = Number(req.query.tmdbId);
    if (!mediaType || !Number.isInteger(tmdbId) || tmdbId < 1 || tmdbId > 999999999) {
      return null;
    }
    if (mediaType === 'tv') {
      const season = Number(req.query.season);
      const episode = Number(req.query.episode);
      if (
        !Number.isInteger(season) ||
        season < 1 ||
        season > 200 ||
        !Number.isInteger(episode) ||
        episode < 1 ||
        episode > 2000
      ) {
        return null;
      }
      return { mediaType, tmdbId, season, episode };
    }
    return { mediaType, tmdbId, season: 0, episode: 0 };
  }

  async function resolveCodeSpectersStream(target: {
    mediaType: 'movie' | 'tv';
    tmdbId: number;
    season: number;
    episode: number;
  }): Promise<Omit<BackupResolveCacheEntry, 'expiresAt'>> {
    const apiKey = (process.env.CODESPECTERS_API_KEY || '').trim();
    if (!apiKey) {
      throw Object.assign(new Error('This video source is not yet configured on the server.'), {
        status: 503,
      });
    }

    const cacheKey =
      target.mediaType === 'tv'
        ? `tv_${target.tmdbId}_s${target.season}_e${target.episode}`
        : `movie_${target.tmdbId}`;
    const cached = backupResolveCache.get(cacheKey);
    if (cached && Date.now() < cached.expiresAt) {
      return {
        embedUrl: cached.embedUrl,
        origin: cached.origin,
        supportsOverlay: cached.supportsOverlay,
      };
    }

    const upstreamPath =
      target.mediaType === 'tv'
        ? `/api/tv/${target.tmdbId}/${target.season}/${target.episode}`
        : `/api/movie/${target.tmdbId}`;
    const upstreamUrl = new URL(upstreamPath, 'https://api.codespecters.com');
    upstreamUrl.searchParams.set('apikey', apiKey);

    const upstreamRes = await fetch(upstreamUrl.toString(), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });

    if (!upstreamRes.ok) {
      throw Object.assign(new Error('Could not resolve video source right now.'), {
        status: 502,
      });
    }

    const payload = (await upstreamRes.json().catch(() => null)) as {
      sources?: Array<{ url?: unknown; name?: unknown }>;
    } | null;
    const sources = Array.isArray(payload?.sources) ? payload.sources : [];
    let resolvedUrl: URL | null = null;
    for (const s of sources) {
      if (typeof s?.url === 'string') {
        const candidate = isSafeExternalHttpsUrl(s.url);
        if (candidate) {
          resolvedUrl = candidate;
          break;
        }
      }
    }

    if (!resolvedUrl) {
      throw Object.assign(new Error('No playable stream source was found for this title.'), {
        status: 404,
      });
    }

    const supportsOverlay = resolvedUrl.origin === EMBEDMASTER_ORIGIN;
    if (supportsOverlay) {
      resolvedUrl.searchParams.set('skin', 'onyx');
      resolvedUrl.searchParams.set('welcome_page', 'off');
    }

    const result = {
      embedUrl: resolvedUrl.toString(),
      origin: resolvedUrl.origin,
      supportsOverlay,
    };

    if (backupResolveCache.size >= 300) {
      const oldest = backupResolveCache.keys().next().value;
      if (oldest) backupResolveCache.delete(oldest);
    }
    backupResolveCache.set(cacheKey, {
      ...result,
      expiresAt: Date.now() + 5 * 60 * 1000,
    });

    return result;
  }

  // Allow static deployments (e.g., lidlflix.co.uk / GitHub Pages) to query backup player status/resolve
  app.use('/api/backup-player', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Accept, Content-Type');
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/backup-player/status', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const configured = Boolean((process.env.CODESPECTERS_API_KEY || '').trim());
    res.json({ configured });
  });

  app.get('/api/backup-player/resolve', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const target = parseBackupMediaQuery(req);
    if (!target) {
      res.status(400).json({ error: 'Invalid media target.' });
      return;
    }

    try {
      const resolved = await resolveCodeSpectersStream(target);
      res.json({
        configured: true,
        embedUrl: resolved.embedUrl,
        origin: resolved.origin,
        supportsOverlay: resolved.supportsOverlay,
      });
    } catch (err) {
      const status =
        typeof err === 'object' && err !== null && 'status' in err && typeof (err as { status: unknown }).status === 'number'
          ? (err as { status: number }).status
          : 502;
      const message =
        err instanceof Error ? err.message : 'Could not load this video source right now.';
      res.status(status).json({ error: message });
    }
  });

  app.get('/api/backup-player/embed', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const target = parseBackupMediaQuery(req);
    if (!target) {
      res.status(400).json({ error: 'Invalid media target.' });
      return;
    }

    try {
      const resolved = await resolveCodeSpectersStream(target);
      res.redirect(302, resolved.embedUrl);
    } catch (err) {
      const status =
        typeof err === 'object' && err !== null && 'status' in err && typeof (err as { status: unknown }).status === 'number'
          ? (err as { status: number }).status
          : 502;
      res
        .status(status)
        .type('html')
        .send(
          `<!doctype html><html><head><meta charset="utf-8"><title>Stream Unavailable</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#05070e;color:#e2e8f0;font-family:system-ui,sans-serif;text-align:center;padding:24px}.card{max-width:420px;background:rgba(16,24,42,.85);border:1px solid rgba(255,255,255,.15);border-radius:16px;padding:24px}h1{font-size:18px;margin:0 0 8px;color:#fff}p{font-size:13px;line-height:1.5;color:#94a3b8;margin:0}</style></head><body><div class="card"><h1>Stream Temporarily Unavailable</h1><p>${status === 503 ? 'This video source is not yet configured on the server. Please check back shortly.' : 'We could not load this stream right now. Please try reloading.'}</p></div></body></html>`
        );
    }
  });

  // Ensure unmatched /api/* routes return JSON 404 instead of SPA index.html
  app.use('/api', (req, res) => {
    if (req.method === 'GET' || req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    }
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // API error handler
  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof TmdbHttpError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    console.error('TMDB proxy error:', err instanceof Error ? err.message : 'Unknown error');
    res.status(502).json({ error: 'Failed to reach catalog service. Please try again shortly.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Lidlflix server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
