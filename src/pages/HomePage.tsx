import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronRight, Play, Search, X } from 'lucide-react';
import { PERSONALIZATION_GENRES } from '../components/AccountModal';
import { BodyCamCarousel } from '../components/BodyCamCarousel';
import { FeaturedHero } from '../components/FeaturedHero';
import { MediaCarousel } from '../components/MediaCarousel';
import { PlatformLogo } from '../components/PlatformLogo';
import { Snowflakes } from '../components/Snowflakes';
import { adminItemToSummary, useAdmin } from '../context/AdminContext';
import { useBodyCams } from '../context/BodyCamsContext';
import { useLibrary } from '../context/LibraryContext';
import { useProfile } from '../context/ProfileContext';
import { featuredFilmToSummary, useSiteConfig } from '../context/SiteConfigContext';
import {
  ANIME_GENRE_ID,
  discoverCatalog,
  getMovieDetails,
  getTmdbHomeBundle,
  getTmdbPosterUrl,
  getTvDetails,
  getWatchProviders,
  injectCustomGenres,
} from '../services/tmdb';
import { MediaKind, TmdbHomeBundle, TmdbMediaSummary } from '../types/tmdb';
import { readPreferredWatchRegion, STREAMING_PLATFORMS } from '../utils/streamingPlatforms';

const MOVIE_TO_TV_GENRE_MAP: Record<number, number> = {
  28: 10759, // Action -> Action & Adventure
  12: 10759, // Adventure -> Action & Adventure
  14: 10765, // Fantasy -> Sci-Fi & Fantasy
  878: 10765, // Sci-Fi -> Sci-Fi & Fantasy
  10749: 18, // Romance -> Drama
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

  // Dynamically populate "Recommended For You" from favorite genres first, then history/watchlist/trending
  useEffect(() => {
    if (!bundle) return;
    let cancelled = false;

    const genreIds = favoriteGenresKey
      ? favoriteGenresKey.split(',').map(Number).filter((n) => Number.isFinite(n) && n > 0)
      : [];

    if (genreIds.length > 0) {
      const topGenres = genreIds.slice(0, 3);
      const genreNames = topGenres
        .map((id) => PERSONALIZATION_GENRES.find((g) => g.id === id)?.name)
        .filter((n): n is string => Boolean(n));

      (async () => {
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
            setRecSubtitle(
              genreNames.length > 0
                ? `Tailored to your favorite genres: ${genreNames.join(', ')}`
                : 'Tailored to your favorite genres'
            );
            return;
          }
        } catch {
          // Fall through to history/watchlist seed below
        }
      })();

      return () => {
        cancelled = true;
      };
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

    (async () => {
      try {
        if (seed.type === 'movie') {
          const details = await getMovieDetails(seed.id);
          if (!cancelled) {
            const recs = details.recommendations?.results?.length
              ? details.recommendations.results
              : details.similar?.results || [];
            setPersonalizedRecs(recs.map((r) => ({ ...r, media_type: 'movie' })));
            setRecSubtitle(history[0] || watchlist[0] ? `Based on ${seed.title}` : '');
          }
        } else {
          const details = await getTvDetails(seed.id);
          if (!cancelled) {
            const recs = details.recommendations?.results?.length
              ? details.recommendations.results
              : details.similar?.results || [];
            setPersonalizedRecs(recs.map((r) => ({ ...r, media_type: 'tv' })));
            setRecSubtitle(history[0] || watchlist[0] ? `Based on ${seed.title}` : '');
          }
        }
      } catch {
        // Silently fall back to trending movies if recommendation lookup fails
      }
    })();

    return () => {
      cancelled = true;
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
    const movies = (bundle.topRatedMovies?.results ?? []).map((m) => ({
      ...m,
      media_type: 'movie' as const,
    }));
    const tv = (bundle.topRatedTv?.results ?? []).map((t) => ({
      ...t,
      media_type: 'tv' as const,
    }));
    if (topRatedTab === 'movie') return movies;
    if (topRatedTab === 'tv') return tv;
    const interleaved: TmdbMediaSummary[] = [];
    const len = Math.max(movies.length, tv.length);
    for (let i = 0; i < len; i++) {
      if (movies[i]) interleaved.push(movies[i]);
      if (tv[i]) interleaved.push(tv[i]);
    }
    return interleaved;
  }, [bundle, topRatedTab]);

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
      <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 py-10 space-y-10">
        <div className="h-[440px] rounded-3xl glass-surface animate-pulse" />
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-5">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="aspect-[2/3] rounded-2xl glass-surface animate-pulse" />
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
        <div className="glass-surface border-[#E60A14]/40 rounded-3xl p-8 space-y-4">
          <h1 className="font-display text-2xl font-bold text-white">
            {isServerUnreachable ? 'Catalog Server Reconnecting' : 'Catalog Connection Needed'}
          </h1>
          <p className="text-sm text-[#CBD5E1] leading-relaxed">
            {errorMsg || 'Could not load catalog.'}
          </p>
          <p className="text-xs text-[#94A3B8] leading-relaxed">
            {looksLikeStaticHost ? (
              <>
                Static hosts such as GitHub Pages do not run the backend catalog proxy. Set the repository variable <span className="font-mono text-[#FFF000]">VITE_API_BASE_URL</span> in GitHub Actions to your deployed Lidlflix backend URL and re-run the deploy workflow.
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

  const trendingAll = bundle.trendingAll?.results ?? [];
  const popularMovies = bundle.popularMovies?.results ?? [];
  const popularTv = bundle.popularTv?.results ?? [];
  const popularAnime = bundle.popularAnime?.results ?? [];
  const christmasMovies = bundle.christmasMovies?.results ?? [];
  const movieGenres = injectCustomGenres(bundle.movieGenres?.genres ?? []);

  const recommendedList =
    personalizedRecs.length > 0 ? personalizedRecs : trendingMovies;

  return (
    <div className="pb-20 relative">
      {siteConfig.holidayThemeEnabled && (
        <>
          <Snowflakes />
          {/* Christmas Holiday Greeting Banner */}
          <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 pt-4">
            <div className="glass-surface border-[#FFF000]/35 rounded-2xl px-5 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="text-xl" role="img" aria-label="Christmas tree">🎄</span>
                <div>
                  <p className="font-display text-sm font-bold text-white">
                    Merry Christmas &amp; Happy Holidays from LIDLFLIX!
                  </p>
                  <p className="text-xs text-[#CBD5E1]">
                    Enjoy festive holiday movies, cozy winter specials, and watch together with loved ones.
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold font-mono tracking-wider uppercase text-[#FFF000]">
                Season&apos;s Greetings
              </span>
            </div>
          </div>
        </>
      )}
      {/* 1. Featured Movies Hero */}
      <FeaturedHero
        items={heroItems}
        onWatch={(kind, id) => onWatch(kind, id)}
        onSelectDetails={onSelectDetails}
        onOpenSurprise={onOpenSurprise}
      />

      <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 space-y-12">
        {/* Quick Global Search & Genre Strip */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 glass-surface rounded-2xl p-4">
          <form onSubmit={handleQuickSearchSubmit} className="relative flex-1 max-w-lg">
            <Search
              className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="Search movies, TV shows, or actors..."
              aria-label="Search movies, TV shows, or actors"
              className="w-full pl-10 pr-24 py-2.5 rounded-xl glass-control focus:border-[#FFF000] focus:outline-none text-sm text-white placeholder:text-[#94A3B8]"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 px-3.5 py-1.5 rounded-lg glass-cobalt text-white text-xs font-semibold cursor-pointer"
            >
              Search
            </button>
          </form>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
            {movieGenres.slice(0, 8).map((genre) => (
              <button
                key={genre.id}
                type="button"
                onClick={() =>
                  onBrowseGenre(genre.id === ANIME_GENRE_ID ? 'tv' : 'movie', genre.id)
                }
                className="px-3 py-1.5 rounded-lg glass-control hover:border-[#FFF000] text-xs font-medium text-[#CBD5E1] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                {genre.name}
              </button>
            ))}
          </div>
        </div>

        {/* 2. Continue Watching */}
        <section className="space-y-4">
          <div className="flex items-end justify-between gap-4 border-b border-white/10 pb-3">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight">
                Continue Watching
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Pick up right where you left off across movies and episodes.
              </p>
            </div>
            {history.length > 0 && (
              <span className="text-xs font-mono text-[#94A3B8] tabular-nums">
                {history.length} {history.length === 1 ? 'title' : 'titles'}
              </span>
            )}
          </div>

          {history.length === 0 ? (
            <div className="rounded-2xl glass-surface p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-sm text-[#CBD5E1]">
                Start watching any movie or TV episode and your progress will save here automatically and sync across your devices.
              </p>
              {trendingMovies[0] && (
                <button
                  type="button"
                  onClick={() => onWatch('movie', trendingMovies[0].id)}
                  className="px-4 py-2 rounded-xl glass-gold text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Start Watching Now
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <AnimatePresence initial={false}>
              {history.slice(0, 8).map((entry) => {
                const poster = getTmdbPosterUrl(entry.posterPath, 'w185');
                const pct =
                  entry.durationSeconds > 0
                    ? Math.min(100, Math.round((entry.progressSeconds / entry.durationSeconds) * 100))
                    : 0;
                const minsLeft =
                  entry.durationSeconds > entry.progressSeconds
                    ? Math.max(1, Math.round((entry.durationSeconds - entry.progressSeconds) / 60))
                    : 0;

                return (
                  <motion.div
                    layout
                    key={entry.mediaId}
                    initial={{ opacity: 0, scale: 0.96, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.94 }}
                    transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                    whileHover={{ y: -2 }}
                    className="glass-surface-interactive rounded-2xl p-3 flex items-center gap-3"
                  >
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
                      className="w-14 h-20 rounded-xl overflow-hidden bg-[#07090F] shrink-0 cursor-pointer"
                      aria-label={`Resume ${entry.title}`}
                    >
                      {poster ? (
                        <img
                          src={poster}
                          alt={entry.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs font-mono text-[#94A3B8]">
                          {entry.mediaType.toUpperCase()}
                        </div>
                      )}
                    </button>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectDetails(entry.mediaType, entry.tmdbId)}
                        className="font-display text-sm font-semibold text-white hover:text-[#FFF000] truncate block w-full text-left cursor-pointer"
                      >
                        {entry.title}
                      </button>
                      <p className="text-xs font-mono text-[#94A3B8] tabular-nums truncate">
                        {entry.mediaType === 'tv' && entry.seasonNumber > 0
                          ? `S${String(entry.seasonNumber).padStart(2, '0')}E${String(entry.episodeNumber).padStart(2, '0')}`
                          : entry.releaseYear || 'Movie'}
                        {minsLeft > 0 ? ` · ${minsLeft}m left` : entry.completed ? ' · Completed' : ''}
                      </p>
                      <div className="h-1 w-full bg-white/10 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#FFF000]"
                          style={{ width: `${Math.max(pct, entry.completed ? 100 : 8)}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5 shrink-0">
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
                        className="w-8 h-8 rounded-lg glass-gold flex items-center justify-center cursor-pointer"
                        title="Resume"
                        aria-label={`Resume ${entry.title}`}
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeFromHistory(entry.mediaId)}
                        className="w-8 h-8 rounded-lg glass-control text-[#CBD5E1] hover:text-white flex items-center justify-center cursor-pointer"
                        title="Remove"
                        aria-label={`Remove ${entry.title} from Continue Watching`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </motion.div>
                );
              })}
              </AnimatePresence>
            </div>
          )}
        </section>

        {/* 2b. Browse by Streaming Platform */}
        <section className="space-y-4">
          <div className="flex items-end justify-between gap-4 border-b border-white/10 pb-3">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight">
                Streaming Platforms
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Browse full movie and TV libraries from Netflix, Disney+, Prime Video, and more.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenPlatform()}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#FFF000] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>View All Platforms</span>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-7 gap-3">
            {STREAMING_PLATFORMS.map((platform, idx) => {
              const matchedLogoPath = platform.tmdbProviderIds
                .split('|')
                .map((id) => providerLogos[Number(id)])
                .find(Boolean);
              return (
                <motion.button
                  key={platform.id}
                  type="button"
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{
                    duration: 0.28,
                    delay: Math.min(idx * 0.04, 0.24),
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  whileHover={{ y: -3 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => onOpenPlatform(platform.id)}
                  aria-label={`Browse ${platform.name}`}
                  title={platform.name}
                  className="group glass-surface-interactive hover:border-[#FFF000] rounded-2xl p-4 cursor-pointer flex items-center justify-center"
                >
                  <PlatformLogo
                    platform={platform}
                    logoPath={matchedLogoPath}
                    size="tile"
                  />
                </motion.button>
              );
            })}
          </div>
        </section>

        {/* Featured Films (Admin Curated) */}
        {featuredFilmItems.length > 0 && (
          <MediaCarousel
            title="Featured Films"
            subtitle="Spotlight movies and specials selected for the homepage."
            items={featuredFilmItems}
            onSelectDetails={onSelectDetails}
            onQuickWatch={(kind, id) => onWatch(kind, id)}
          />
        )}

        {/* Added on LIDLFLIX (Admin Additions) */}
        {adminAddedItems.length > 0 && (
          <MediaCarousel
            title="Added on LIDLFLIX"
            subtitle="Freshly added movies and TV series."
            items={adminAddedItems}
            onSelectDetails={onSelectDetails}
            onQuickWatch={(kind, id) => onWatch(kind, id)}
          />
        )}

        {/* 3. Trending Now */}
        <MediaCarousel
          title="Trending Now"
          subtitle="Movies and series surging today."
          items={trendingAll.filter((i) => i.media_type !== 'person')}
          onSelectDetails={onSelectDetails}
          onQuickWatch={(kind, id) => onWatch(kind, id)}
        />

        {/* 4. Popular Movies */}
        <MediaCarousel
          title="Popular Movies"
          items={popularMovies}
          mediaKindOverride="movie"
          onSelectDetails={onSelectDetails}
          onQuickWatch={(kind, id) => onWatch(kind, id)}
          actionLabel="Explore All Movies"
          onActionClick={() => onBrowseGenre('movie', 0)}
        />

        {/* 5. Popular TV Shows */}
        <MediaCarousel
          title="Popular TV Shows"
          items={popularTv}
          mediaKindOverride="tv"
          onSelectDetails={onSelectDetails}
          onQuickWatch={(kind, id) => onWatch(kind, id, 1, 1)}
          actionLabel="Explore All TV Shows"
          onActionClick={() => onBrowseGenre('tv', 0)}
        />

        {/* 5b. Popular Anime */}
        {popularAnime.length > 0 && (
          <MediaCarousel
            title="Popular Anime"
            subtitle="Trending Japanese animated series."
            items={popularAnime}
            mediaKindOverride="tv"
            onSelectDetails={onSelectDetails}
            onQuickWatch={(kind, id) => onWatch(kind, id, 1, 1)}
            actionLabel="Explore Anime"
            onActionClick={() => onBrowseGenre('tv', ANIME_GENRE_ID)}
          />
        )}

        {/* 5c. Christmas & Holiday Specials */}
        {siteConfig.holidayThemeEnabled && christmasMovies.length > 0 && (
          <MediaCarousel
            title="🎄 Christmas & Holiday Specials"
            subtitle="Cozy festive movies and holiday favorites."
            items={christmasMovies}
            mediaKindOverride="movie"
            onSelectDetails={onSelectDetails}
            onQuickWatch={(kind, id) => onWatch(kind, id)}
          />
        )}

        {/* 6. Recently Released */}
        <MediaCarousel
          title="Recently Released"
          subtitle="Now playing in theaters and upcoming releases."
          items={recentlyReleased}
          mediaKindOverride="movie"
          onSelectDetails={onSelectDetails}
          onQuickWatch={(kind, id) => onWatch(kind, id)}
        />

        {/* 6b. Police Body Cams (Auto-Pulled YouTube Feeds) */}
        <BodyCamCarousel
          videos={bodyCamVideos}
          loading={bodyCamsLoading}
          onSelectVideo={onWatchBodyCam}
          onSeeAll={onOpenBodyCams}
        />

        {/* 7. Top Rated (with Movie/TV switch) */}
        <MediaCarousel
          title="Top Rated"
          subtitle="Highest-rated cinema and television."
          items={topRatedItems}
          onSelectDetails={onSelectDetails}
          onQuickWatch={(kind, id) => onWatch(kind, id)}
          headerControls={
            <div className="flex items-center gap-1 p-1 glass-surface rounded-xl mr-1">
              {(['all', 'movie', 'tv'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setTopRatedTab(tab)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    topRatedTab === tab ? 'glass-cobalt text-white' : 'text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  {tab === 'all' ? 'All' : tab === 'movie' ? 'Movies' : 'TV'}
                </button>
              ))}
            </div>
          }
        />

        {/* 8. Recommended For You */}
        <MediaCarousel
          title="Recommended For You"
          subtitle={recSubtitle || 'Curated dynamically from recommendations'}
          items={recommendedList}
          onSelectDetails={onSelectDetails}
          onQuickWatch={(kind, id) => onWatch(kind, id)}
        />
      </div>
    </div>
  );
}
