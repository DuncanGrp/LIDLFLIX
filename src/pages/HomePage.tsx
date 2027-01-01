import React, { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Play, Search, SlidersHorizontal, X } from 'lucide-react';
import { PERSONALIZATION_GENRES } from '../components/AccountModal';
import { BodyCamCarousel } from '../components/BodyCamCarousel';
import { FeaturedHero } from '../components/FeaturedHero';
import { FlickRail } from '../components/FlickRail';
import { MediaCarousel } from '../components/MediaCarousel';
import { PlatformLogo } from '../components/PlatformLogo';
import { Snowflakes } from '../components/Snowflakes';
import { TopTenCarousel } from '../components/TopTenCarousel';
import { adminItemToSummary, useAdmin } from '../context/AdminContext';
import { useBodyCams } from '../context/BodyCamsContext';
import { useLibrary } from '../context/LibraryContext';
import { useProfile } from '../context/ProfileContext';
import { featuredFilmToSummary, useSiteConfig } from '../context/SiteConfigContext';
import {
  ANIME_GENRE_ID,
  discoverCatalog,
  getMovieDetails,
  getTmdbBackdropUrl,
  getTmdbHomeBundle,
  getTmdbPosterUrl,
  getTvDetails,
  getWatchProviders,
  inferMediaKind,
  injectCustomGenres,
} from '../services/tmdb';
import { MediaKind, TmdbHomeBundle, TmdbMediaSummary } from '../types/tmdb';
import { readPreferredWatchRegion, STREAMING_PLATFORMS } from '../utils/streamingPlatforms';

type FeedLens = 'all' | 'movie' | 'tv' | 'anime' | 'platforms' | 'bodycams';

const FEED_LENS_OPTIONS: Array<{ id: FeedLens; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'movie', label: 'Movies' },
  { id: 'tv', label: 'TV Shows' },
  { id: 'anime', label: 'Anime' },
  { id: 'platforms', label: 'Platforms' },
  { id: 'bodycams', label: 'Body Cams' },
];

const MOVIE_TO_TV_GENRE_MAP: Record<number, number> = {
  28: 10759,
  12: 10759,
  14: 10765,
  878: 10765,
  10749: 18,
};

interface HomePageProps {
  onSelectDetails: (mediaType: MediaKind, tmdbId: number) => void;
  onWatch: (mediaType: MediaKind, tmdbId: number, season?: number, episode?: number) => void;
  onOpenSearch: (initialQuery: string) => void;
  onBrowseGenre: (mediaType: MediaKind, genreId: number) => void;
  onOpenSurprise: () => void;
  onOpenPlatform: (platformId?: string) => void;
  onOpenBodyCams: () => void;
  onWatchBodyCam: (videoId: string) => void;
}

export function HomePage({
  onSelectDetails,
  onWatch,
  onOpenSearch,
  onBrowseGenre,
  onOpenSurprise,
  onOpenPlatform,
  onOpenBodyCams,
  onWatchBodyCam,
}: HomePageProps) {
  const { history, watchlist, removeFromHistory } = useLibrary();
  const { activeProfile } = useProfile();
  const { customCatalog } = useAdmin();
  const { featuredFilms, siteConfig } = useSiteConfig();
  const { videos: bodyCamVideos, loading: bodyCamsLoading } = useBodyCams();

  const favoriteGenres = useMemo(
    () => activeProfile?.preferences?.favoriteGenres ?? [],
    [activeProfile?.preferences?.favoriteGenres]
  );
  const favoriteGenresKey = favoriteGenres.join(',');

  const adminAddedItems = useMemo(
    () => customCatalog.map(adminItemToSummary),
    [customCatalog]
  );

  const featuredFilmItems = useMemo(
    () => featuredFilms.map(featuredFilmToSummary),
    [featuredFilms]
  );

  const [bundle, setBundle] = useState<TmdbHomeBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [quickQuery, setQuickQuery] = useState('');
  const [feedLens, setFeedLens] = useState<FeedLens>('all');
  const [showGenres, setShowGenres] = useState(false);
  const [topRatedTab, setTopRatedTab] = useState<'all' | 'movie' | 'tv'>('all');
  const [personalizedRecs, setPersonalizedRecs] = useState<TmdbMediaSummary[]>([]);
  const [recSubtitle, setRecSubtitle] = useState<string>('');
  const [providerLogos, setProviderLogos] = useState<Record<number, string>>({});

  const loadHome = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await getTmdbHomeBundle();
      setBundle(data);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to load catalog right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadHome();
  }, []);

  useEffect(() => {
    let cancelled = false;
    const preferredRegion = readPreferredWatchRegion();
    Promise.all([
      getWatchProviders('movie', 'US').catch(() => []),
      getWatchProviders('movie', preferredRegion).catch(() => []),
    ]).then(([usProviders, localProviders]) => {
      if (cancelled) return;
      const logos: Record<number, string> = {};
      for (const entry of [...usProviders, ...localProviders]) {
        if (entry.logo_path && !logos[entry.provider_id]) {
          logos[entry.provider_id] = entry.logo_path;
        }
      }
      setProviderLogos(logos);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!bundle) return;
    let cancelled = false;
    let timerId: number | null = null;

    const runFetch = () => {
      if (cancelled) return;
      const genreIds = favoriteGenresKey
        ? favoriteGenresKey.split(',').map(Number).filter((n) => Number.isFinite(n) && n > 0)
        : [];

      if (genreIds.length > 0) {
        const topGenres = genreIds.slice(0, 3);
        const genreNames = topGenres
          .map((id) => PERSONALIZATION_GENRES.find((g) => g.id === id)?.name)
          .filter((n): n is string => Boolean(n));

        void (async () => {
          try {
            const requests = topGenres.flatMap((gid) => {
            const tvGid = MOVIE_TO_TV_GENRE_MAP[gid] ?? gid;
            return [
              discoverCatalog('movie', { genreIds: [gid], sortBy: 'popularity.desc', page: 1 })
                .then((res) => (res.results ?? []).map((r) => ({ ...r, media_type: 'movie' as const })))
                .catch(() => []),
              discoverCatalog('tv', { genreIds: [tvGid], sortBy: 'popularity.desc', page: 1 })
                .then((res) => (res.results ?? []).map((r) => ({ ...r, media_type: 'tv' as const })))
                .catch(() => []),
            ];
          });

          const buckets = await Promise.all(requests);
          if (cancelled) return;

          const seen = new Set<string>();
          const watchedKeys = new Set(history.map((h) => `${h.mediaType}_${h.tmdbId}`));
          const merged: TmdbMediaSummary[] = [];
          const maxLen = buckets.reduce((max, b) => Math.max(max, b.length), 0);

          for (let i = 0; i < maxLen; i++) {
            for (const bucket of buckets) {
              const item = bucket[i];
              if (!item || !item.poster_path) continue;
              const key = `${item.media_type}_${item.id}`;
              if (seen.has(key) || watchedKeys.has(key)) continue;
              seen.add(key);
              merged.push(item);
              if (merged.length >= 24) break;
            }
            if (merged.length >= 24) break;
          }

            if (merged.length > 0) {
              setPersonalizedRecs(merged);
              setRecSubtitle(genreNames.length > 0 ? genreNames.join(' · ') : '');
              return;
            }
          } catch {
            // Fall through to history/watchlist seed below
          }
        })();

        return;
      }

      const seed = history[0]
        ? { id: history[0].tmdbId, type: history[0].mediaType, title: history[0].title }
        : watchlist[0]
          ? { id: watchlist[0].tmdbId, type: watchlist[0].mediaType, title: watchlist[0].title }
          : bundle.trendingMovies?.results?.[0]
            ? {
                id: bundle.trendingMovies.results[0].id,
                type: 'movie' as MediaKind,
                title: bundle.trendingMovies.results[0].title || 'Trending',
              }
            : null;

      if (!seed) return;

      void (async () => {
        try {
          if (seed.type === 'movie') {
            const details = await getMovieDetails(seed.id);
            if (!cancelled) {
              const recs = details.recommendations?.results?.length
                ? details.recommendations.results
                : details.similar?.results || [];
              setPersonalizedRecs(recs.map((r) => ({ ...r, media_type: 'movie' })));
              setRecSubtitle(history[0] || watchlist[0] ? `Because you watched ${seed.title}` : '');
            }
          } else {
            const details = await getTvDetails(seed.id);
            if (!cancelled) {
              const recs = details.recommendations?.results?.length
                ? details.recommendations.results
                : details.similar?.results || [];
              setPersonalizedRecs(recs.map((r) => ({ ...r, media_type: 'tv' })));
              setRecSubtitle(history[0] || watchlist[0] ? `Because you watched ${seed.title}` : '');
            }
          }
        } catch {
          // Silently fall back to trending movies
        }
      })();
    };

    // Defer non-critical personalization fetch slightly so Hero & Continue Watching paint immediately
    timerId = window.setTimeout(runFetch, 350);

    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [bundle, favoriteGenresKey, history, watchlist]);

  const recentlyReleased = useMemo(() => {
    if (!bundle) return [];
    const seen = new Set<number>();
    const combined: TmdbMediaSummary[] = [];
    const nowPlaying = bundle.nowPlayingMovies?.results ?? [];
    const upcoming = bundle.upcomingMovies?.results ?? [];
    for (const m of [...nowPlaying, ...upcoming]) {
      if (!seen.has(m.id)) {
        seen.add(m.id);
        combined.push({ ...m, media_type: 'movie' });
      }
    }
    return combined;
  }, [bundle]);

  const topRatedItems = useMemo(() => {
    if (!bundle) return [];
    const effectiveTab = feedLens === 'movie' ? 'movie' : feedLens === 'tv' ? 'tv' : topRatedTab;
    const movies = (bundle.topRatedMovies?.results ?? []).map((m) => ({
      ...m,
      media_type: 'movie' as const,
    }));
    const tv = (bundle.topRatedTv?.results ?? []).map((t) => ({
      ...t,
      media_type: 'tv' as const,
    }));
    if (effectiveTab === 'movie') return movies;
    if (effectiveTab === 'tv') return tv;
    const interleaved: TmdbMediaSummary[] = [];
    const len = Math.max(movies.length, tv.length);
    for (let i = 0; i < len; i++) {
      if (movies[i]) interleaved.push(movies[i]);
      if (tv[i]) interleaved.push(tv[i]);
    }
    return interleaved;
  }, [bundle, feedLens, topRatedTab]);

  const trendingMovies = bundle?.trendingMovies?.results ?? [];

  const heroItems = useMemo(() => {
    const spotlightFirst = featuredFilmItems.filter((item) => Boolean(item.backdrop_path));
    if (spotlightFirst.length === 0) return trendingMovies;
    const merged = [...spotlightFirst];
    for (const m of trendingMovies) {
      if (!merged.some((item) => item.id === m.id && (item.media_type || 'movie') === 'movie')) {
        merged.push(m);
      }
      if (merged.length >= 5) break;
    }
    return merged;
  }, [featuredFilmItems, trendingMovies]);

  const handleQuickSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (quickQuery.trim()) {
      onOpenSearch(quickQuery.trim());
    }
  };

  if (loading) {
    return (
      <div className="pb-20 space-y-8">
        <div className="h-[72vh] min-h-[420px] w-full bg-[#111320] animate-pulse" />
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 grid grid-cols-2 sm:grid-cols-4 gap-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="aspect-video rounded-xl bg-[#111320] animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (errorMsg || !bundle) {
    const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
    const hasConfiguredApiBase = Boolean(import.meta.env.VITE_API_BASE_URL);
    const looksLikeStaticHost =
      !hasConfiguredApiBase &&
      (hostname.endsWith('github.io') ||
        (hostname !== 'localhost' &&
          hostname !== '127.0.0.1' &&
          (errorMsg.includes('status 404') || errorMsg.includes('invalid response'))));

    const lowerErr = errorMsg.toLowerCase();
    const isCredentialsError =
      lowerErr.includes('credential') ||
      lowerErr.includes('authentication') ||
      lowerErr.includes('status 401');
    const isServerUnreachable =
      !isCredentialsError &&
      (lowerErr.includes('failed to fetch') ||
        lowerErr.includes('could not reach') ||
        lowerErr.includes('temporarily unavailable') ||
        lowerErr.includes('networkerror') ||
        lowerErr.includes('status 502') ||
        lowerErr.includes('status 503') ||
        lowerErr.includes('status 504'));

    return (
      <div className="max-w-2xl mx-auto px-6 py-20 text-center space-y-5">
        <div className="bg-[#111320] border border-[#F8F7F3]/10 rounded-xl p-8 space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#F8F7F3]">
            {isServerUnreachable ? 'Catalogue Server Reconnecting' : 'Catalogue Connection Needed'}
          </h1>
          <p className="text-sm text-[#CDD2E1] leading-relaxed">
            {errorMsg || 'Could not load catalogue.'}
          </p>
          <p className="text-xs text-[#9BA2B6] leading-relaxed">
            {looksLikeStaticHost ? (
              <>
                Static hosts such as GitHub Pages do not run the backend catalogue proxy. Set the repository variable <span className="font-mono text-[#F8F7F3]">VITE_API_BASE_URL</span> in GitHub Actions to your deployed LIDLFLIX backend URL and re-run the deploy workflow.
              </>
            ) : isServerUnreachable ? (
              <>
                The backend server appears to be waking up, restarting, or temporarily unreachable. Wait a few seconds and click Retry Connection.
              </>
            ) : (
              <>
                Ensure your catalog API credentials are configured in your server Secrets.
              </>
            )}
          </p>
          <button
            type="button"
            onClick={() => void loadHome()}
            className="px-5 py-2.5 rounded-xl glass-gold font-bold text-sm cursor-pointer"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  const trendingAll = (bundle.trendingAll?.results ?? []).filter((i) => i.media_type !== 'person');
  const popularMovies = bundle.popularMovies?.results ?? [];
  const popularTv = bundle.popularTv?.results ?? [];
  const popularAnime = bundle.popularAnime?.results ?? [];
  const christmasMovies = bundle.christmasMovies?.results ?? [];
  const movieGenres = injectCustomGenres(bundle.movieGenres?.genres ?? []);
  const recommendedList = personalizedRecs.length > 0 ? personalizedRecs : trendingMovies;

  const filteredTopTen =
    feedLens === 'movie'
      ? trendingAll.filter((i) => inferMediaKind(i, 'movie') === 'movie')
      : feedLens === 'tv'
        ? trendingAll.filter((i) => inferMediaKind(i, 'movie') === 'tv')
        : trendingAll;

  const filteredHistory =
    feedLens === 'movie'
      ? history.filter((h) => h.mediaType === 'movie')
      : feedLens === 'tv'
        ? history.filter((h) => h.mediaType === 'tv')
        : history;

  const showAll = feedLens === 'all';
  const showMovies = showAll || feedLens === 'movie';
  const showTv = showAll || feedLens === 'tv';
  const showAnime = showAll || feedLens === 'anime' || feedLens === 'tv';
  const showPlatforms = showAll || feedLens === 'platforms';
  const bodyCamsEnabled = siteConfig.bodyCamsEnabled !== false;
  const showBodyCams = bodyCamsEnabled && (showAll || feedLens === 'bodycams');

  return (
    <div className="pb-24 relative">
      {siteConfig.holidayThemeEnabled && (
        <>
          <Snowflakes />
          <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pt-20 lg:pt-24">
            <div className="bg-[#111320] border border-[#F8F7F3]/15 rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="text-xl" role="img" aria-label="Christmas tree">🎄</span>
                <p className="font-display text-sm font-bold text-[#F8F7F3]">
                  Merry Christmas &amp; Happy Holidays from LIDLFLIX
                </p>
              </div>
              <span className="text-xs font-semibold font-mono tracking-wider uppercase text-[#F8F7F3]">
                Season&apos;s Greetings
              </span>
            </div>
          </div>
        </>
      )}

      {/* 1. Sleek Flickable Hero */}
      <FeaturedHero
        items={heroItems}
        onWatch={(kind, id) => onWatch(kind, id)}
        onSelectDetails={onSelectDetails}
        onOpenSurprise={onOpenSurprise}
      />

      <div className="relative z-20 -mt-24 sm:-mt-32 lg:-mt-40 px-4 sm:px-8 lg:px-12 space-y-10 pb-4">
        {/* 2. Clean Quick-Filter, Collapsible Genres & Inline Search Bar */}
        <div className="space-y-2.5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <FlickRail
                variant="strip"
                ariaLabel="Feed filter"
                className="min-w-0 flex-1"
                trackClassName="gap-1.5 py-0.5"
              >
                {FEED_LENS_OPTIONS.filter(
                  (opt) => opt.id !== 'bodycams' || bodyCamsEnabled
                ).map((opt) => {
                  const isActive = feedLens === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFeedLens(opt.id)}
                      className={`min-h-[40px] sm:min-h-0 px-4 py-2 rounded-full text-xs sm:text-[13px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                        isActive
                          ? 'glass-gold font-bold'
                          : 'bg-[#F8F7F3]/[0.03] border border-[#F8F7F3]/12 text-[#CDD2E1] hover:text-[#F8F7F3] hover:border-[#F8F7F3]/30'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
                {(showAll || feedLens === 'movie' || feedLens === 'tv') && movieGenres.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowGenres((prev) => !prev)}
                    aria-expanded={showGenres}
                    className={`min-h-[40px] sm:min-h-0 px-3.5 py-2 rounded-full text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                      showGenres
                        ? 'glass-cobalt !border-[#F8F7F3]/40 text-[#07080F]'
                        : 'bg-[#F8F7F3]/[0.03] border border-[#F8F7F3]/12 text-[#CDD2E1] hover:text-[#F8F7F3] hover:border-[#F8F7F3]/30'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Genres</span>
                  </button>
                )}
              </FlickRail>
            </div>

            <form
              onSubmit={handleQuickSearchSubmit}
              className="relative w-full md:w-64 lg:w-72 shrink-0"
            >
              <Search
                className="w-4 h-4 text-[#9BA2B6] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Quick search... (press /)"
                aria-label="Search movies, TV shows, or actors"
                className="min-h-[40px] sm:min-h-0 w-full pl-9 pr-4 py-2 rounded-full bg-[#111320]/80 border border-[#F8F7F3]/12 focus:border-[#FFC857]/70 focus:bg-[#151929] focus:outline-none text-xs sm:text-sm text-[#F8F7F3] placeholder:text-[#7E8599] transition-colors"
              />
            </form>
          </div>

          {/* Expandable Genre Drawer (keeps Hero → Continue Watching clean above the fold) */}
          {showGenres && (showAll || feedLens === 'movie' || feedLens === 'tv') && movieGenres.length > 0 && (
            <div className="rounded-2xl bg-[#111320]/90 border border-[#F8F7F3]/[0.08] p-3 flex flex-wrap gap-1.5 shadow-[0_18px_44px_-28px_rgba(0,0,0,0.9)]">
              {movieGenres.slice(0, 14).map((genre) => (
                <button
                  key={genre.id}
                  type="button"
                  onClick={() =>
                    onBrowseGenre(
                      feedLens === 'tv' || genre.id === ANIME_GENRE_ID ? 'tv' : 'movie',
                      genre.id
                    )
                  }
                  className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-[#F8F7F3]/[0.05] border border-[#F8F7F3]/[0.1] hover:border-[#FFC857]/50 hover:text-[#FFC857] text-xs font-medium text-[#CDD2E1] whitespace-nowrap cursor-pointer transition-colors"
                >
                  {genre.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 3. Continue Watching (Smooth Horizontal Flick Rail) */}
        {(showAll || feedLens === 'movie' || feedLens === 'tv') && filteredHistory.length > 0 && (
          <section className="group/row -mx-4 sm:-mx-8 lg:-mx-12 space-y-1">
            <div className="flex items-center justify-between gap-4 px-4 sm:px-8 lg:px-12">
              <h2 className="font-display text-[17px] sm:text-xl lg:text-[22px] font-bold tracking-[-0.03em] text-[#F8F7F3]">
                Continue Watching
              </h2>
              <span className="text-xs font-sans text-[#7E8599] tabular-nums">
                {filteredHistory.length}
              </span>
            </div>

            <FlickRail ariaLabel="Continue Watching" trackClassName="gap-2 sm:gap-2.5 pt-2 pb-2 px-4 sm:px-8 lg:px-12">
              {filteredHistory.slice(0, 10).map((entry) => {
                const thumb =
                  getTmdbBackdropUrl(entry.backdropPath, 'w780') ||
                  getTmdbPosterUrl(entry.posterPath, 'w342');
                const pct =
                  entry.durationSeconds > 0
                    ? Math.min(100, Math.round((entry.progressSeconds / entry.durationSeconds) * 100))
                    : 0;
                const minsLeft =
                  entry.durationSeconds > entry.progressSeconds
                    ? Math.max(1, Math.round((entry.durationSeconds - entry.progressSeconds) / 60))
                    : 0;

                return (
                  <article
                    key={entry.mediaId}
                    className="group relative flex flex-col gap-2 w-[240px] sm:w-[272px] lg:w-[300px] shrink-0 snap-start"
                  >
                    <div className="relative aspect-video rounded-xl overflow-hidden bg-[#111320] ring-1 ring-[#F8F7F3]/[0.06] transition-all duration-300 ease-out group-hover:scale-[1.03] group-hover:ring-[#FFC857]/40 group-hover:z-10 will-change-transform">
                      <button
                        type="button"
                        onClick={() =>
                          onWatch(
                            entry.mediaType,
                            entry.tmdbId,
                            entry.seasonNumber || undefined,
                            entry.episodeNumber || undefined
                          )
                        }
                        className="w-full h-full block text-left cursor-pointer"
                        aria-label={`Resume ${entry.title}`}
                      >
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={entry.title}
                            draggable={false}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-[#1F2336] to-[#07080F]" />
                        )}

                        <div
                          className="absolute inset-0 bg-gradient-to-t from-[#07080F]/65 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none"
                          aria-hidden="true"
                        />
                      </button>

                      <div className="absolute top-2 right-2 z-10 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-150">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void removeFromHistory(entry.mediaId);
                          }}
                          className="w-9 h-9 sm:w-8 sm:h-8 rounded-full bg-[#07080F]/85 border border-[#F8F7F3]/20 text-[#CDD2E1] hover:text-[#F8F7F3] hover:border-[#FF3B4E] flex items-center justify-center cursor-pointer"
                          title="Remove from Continue Watching"
                          aria-label={`Remove ${entry.title} from Continue Watching`}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          onWatch(
                            entry.mediaType,
                            entry.tmdbId,
                            entry.seasonNumber || undefined,
                            entry.episodeNumber || undefined
                          )
                        }
                        className="absolute bottom-3 right-2.5 z-10 w-10 h-10 rounded-full bg-[#F8F7F3] hover:bg-[#F8F7F3]/80 text-[#07080F] flex items-center justify-center opacity-95 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-all duration-150 active:scale-95 cursor-pointer"
                        title={`Resume ${entry.title}`}
                        aria-label={`Resume ${entry.title}`}
                      >
                        <Play className="w-5 h-5 fill-current ml-0.5" aria-hidden="true" />
                      </button>

                      <div className="absolute inset-x-0 bottom-0 h-1 bg-[#F8F7F3]/20 pointer-events-none">
                        <div
                          className="h-full bg-[#FF3B4E]"
                          style={{ width: `${Math.max(pct, entry.completed ? 100 : 8)}%` }}
                        />
                      </div>
                    </div>

                    <div className="px-0.5 space-y-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          onWatch(
                            entry.mediaType,
                            entry.tmdbId,
                            entry.seasonNumber || undefined,
                            entry.episodeNumber || undefined
                          )
                        }
                        className="font-sans text-sm font-medium text-[#F8F7F3] truncate block w-full text-left cursor-pointer hover:text-[#CDD2E1] transition-colors"
                      >
                        {entry.title}
                      </button>
                      <p className="text-xs font-sans text-[#9BA2B6] tabular-nums truncate">
                        {entry.mediaType === 'tv' && entry.seasonNumber > 0
                          ? `S${String(entry.seasonNumber).padStart(2, '0')}E${String(entry.episodeNumber).padStart(2, '0')}`
                          : entry.releaseYear || 'Movie'}
                        {minsLeft > 0 ? ` · ${minsLeft}m left` : entry.completed ? ' · Finished' : ''}
                      </p>
                    </div>
                  </article>
                );
              })}
            </FlickRail>
          </section>
        )}

        {/* 4. Top 10 Today */}
        {(showAll || feedLens === 'movie' || feedLens === 'tv') && filteredTopTen.length > 0 && (
          <TopTenCarousel
            title={
              feedLens === 'movie'
                ? 'Top 10 Movies Today'
                : feedLens === 'tv'
                  ? 'Top 10 Series Today'
                  : 'Top 10 on LIDLFLIX Today'
            }
            items={filteredTopTen}
            onSelectDetails={onSelectDetails}
            onQuickWatch={(kind, id) => onWatch(kind, id)}
          />
        )}

        {/* 5. Admin Curated Spotlight & Additions */}
        {showAll && featuredFilmItems.length > 0 && (
          <MediaCarousel
            title="Featured Picks"
            items={featuredFilmItems}
            onSelectDetails={onSelectDetails}
            onQuickWatch={(kind, id) => onWatch(kind, id)}
          />
        )}

        {showAll && adminAddedItems.length > 0 && (
          <MediaCarousel
            title="New on LIDLFLIX"
            items={adminAddedItems}
            onSelectDetails={onSelectDetails}
            onQuickWatch={(kind, id) => onWatch(kind, id)}
          />
        )}

        {/* 6. Streaming Platforms Strip */}
        {showPlatforms && (
          <section className="group/row space-y-1">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-[17px] sm:text-xl lg:text-[22px] font-bold tracking-[-0.03em] text-[#F8F7F3]">
                Streaming Platforms
              </h2>
              <button
                type="button"
                onClick={() => onOpenPlatform()}
                className="inline-flex items-center gap-1 rounded-full border border-[#F8F7F3]/10 bg-[#F8F7F3]/[0.04] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-[#A9B0C4] hover:text-[#F8F7F3] hover:border-[#F8F7F3]/30 transition-all whitespace-nowrap shrink-0 cursor-pointer opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100"
              >
                <span>Explore All</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-7 gap-2 pt-2">
              {STREAMING_PLATFORMS.map((platform) => {
                const matchedLogoPath = platform.tmdbProviderIds
                  .split('|')
                  .map((id) => providerLogos[Number(id)])
                  .find(Boolean);
                return (
                  <button
                    key={platform.id}
                    type="button"
                    onClick={() => onOpenPlatform(platform.id)}
                    aria-label={`Browse ${platform.name}`}
                    title={platform.name}
                    className="group bg-[#111320] border border-[#F8F7F3]/[0.06] hover:border-[#FFC857]/40 hover:bg-[#151929] rounded-2xl p-3.5 cursor-pointer flex items-center justify-center transition-all duration-200 active:scale-[0.97]"
                  >
                    <PlatformLogo
                      platform={platform}
                      logoPath={matchedLogoPath}
                      size="tile"
                    />
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* 7. Popular Movies */}
        {showMovies && (
          <MediaCarousel
            title="Popular Movies"
            items={popularMovies}
            mediaKindOverride="movie"
            onSelectDetails={onSelectDetails}
            onQuickWatch={(kind, id) => onWatch(kind, id)}
            actionLabel="Explore All"
            onActionClick={() => onBrowseGenre('movie', 0)}
          />
        )}

        {/* 8. Popular TV Shows */}
        {showTv && (
          <MediaCarousel
            title="Popular TV Shows"
            items={popularTv}
            mediaKindOverride="tv"
            onSelectDetails={onSelectDetails}
            onQuickWatch={(kind, id) => onWatch(kind, id, 1, 1)}
            actionLabel="Explore All"
            onActionClick={() => onBrowseGenre('tv', 0)}
          />
        )}

        {/* 9. Popular Anime */}
        {showAnime && popularAnime.length > 0 && (
          <MediaCarousel
            title="Popular Anime"
            items={popularAnime}
            mediaKindOverride="tv"
            onSelectDetails={onSelectDetails}
            onQuickWatch={(kind, id) => onWatch(kind, id, 1, 1)}
            actionLabel="Explore All"
            onActionClick={() => onBrowseGenre('tv', ANIME_GENRE_ID)}
          />
        )}

        {/* 10. Christmas & Holiday Specials */}
        {showMovies && siteConfig.holidayThemeEnabled && christmasMovies.length > 0 && (
          <MediaCarousel
            title="Holiday Specials"
            items={christmasMovies}
            mediaKindOverride="movie"
            onSelectDetails={onSelectDetails}
            onQuickWatch={(kind, id) => onWatch(kind, id)}
          />
        )}

        {/* 11. Recently Released */}
        {showMovies && (
          <MediaCarousel
            title="Recently Released"
            items={recentlyReleased}
            mediaKindOverride="movie"
            onSelectDetails={onSelectDetails}
            onQuickWatch={(kind, id) => onWatch(kind, id)}
          />
        )}

        {/* 12. Police Body Cams */}
        {showBodyCams && (
          <BodyCamCarousel
            videos={bodyCamVideos}
            loading={bodyCamsLoading}
            onSelectVideo={onWatchBodyCam}
            onSeeAll={onOpenBodyCams}
          />
        )}

        {/* 13. Top Rated */}
        {(showAll || feedLens === 'movie' || feedLens === 'tv') && (
          <MediaCarousel
            title="Top Rated"
            items={topRatedItems}
            mediaKindOverride={feedLens === 'movie' ? 'movie' : feedLens === 'tv' ? 'tv' : undefined}
            onSelectDetails={onSelectDetails}
            onQuickWatch={(kind, id) => onWatch(kind, id)}
            headerControls={
              showAll ? (
                <div className="flex items-center gap-0.5 p-1 rounded-full bg-[#111320] border border-[#F8F7F3]/12">
                  {(['all', 'movie', 'tv'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setTopRatedTab(tab)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                        topRatedTab === tab
                          ? 'glass-gold font-bold'
                          : 'text-[#9BA2B6] hover:text-[#F8F7F3]'
                      }`}
                    >
                      {tab === 'all' ? 'All' : tab === 'movie' ? 'Movies' : 'TV'}
                    </button>
                  ))}
                </div>
              ) : undefined
            }
          />
        )}

        {/* 14. Recommended For You */}
        {showAll && (
          <MediaCarousel
            title="Recommended For You"
            subtitle={recSubtitle || undefined}
            items={recommendedList}
            onSelectDetails={onSelectDetails}
            onQuickWatch={(kind, id) => onWatch(kind, id)}
          />
        )}
      </div>
    </div>
  );
}
