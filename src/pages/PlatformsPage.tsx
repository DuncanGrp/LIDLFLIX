import { useEffect, useMemo, useState } from 'react';
import { Globe, Info, RotateCcw } from 'lucide-react';
import { PlatformLogo } from '../components/PlatformLogo';
import { TmdbMediaCard } from '../components/TmdbMediaCard';
import {
  ANIME_GENRE_ID,
  discoverCatalog,
  getGenres,
  getWatchProviders,
  inferMediaKind,
  TmdbWatchProviderInfo,
} from '../services/tmdb';
import { MediaKind, TmdbGenre, TmdbMediaSummary } from '../types/tmdb';
import {
  getStreamingPlatformById,
  readPreferredWatchRegion,
  resolveEffectiveRegion,
  STREAMING_PLATFORMS,
  WATCH_REGIONS,
  WatchRegionCode,
  writePreferredWatchRegion,
} from '../utils/streamingPlatforms';

interface PlatformsSyncState {
  provider: string;
  mediaType: MediaKind;
  region: WatchRegionCode;
  page: number;
  genreId: number;
  sortBy: string;
  scope: 'exclusives' | 'all';
}

interface PlatformsPageProps {
  initialPlatformId?: string;
  initialMediaType?: MediaKind;
  initialRegion?: WatchRegionCode;
  initialPage?: number;
  initialGenreId?: number;
  initialSortBy?: string;
  initialScope?: 'exclusives' | 'all';
  onSyncRoute?: (next: PlatformsSyncState) => void;
  onSelectDetails: (mediaType: MediaKind, tmdbId: number) => void;
  onWatch: (mediaType: MediaKind, tmdbId: number) => void;
}

export function PlatformsPage({
  initialPlatformId = 'netflix',
  initialMediaType = 'movie',
  initialRegion,
  initialPage = 1,
  initialGenreId = 0,
  initialSortBy = 'popularity.desc',
  initialScope = 'exclusives',
  onSyncRoute,
  onSelectDetails,
  onWatch,
}: PlatformsPageProps) {
  const [selectedPlatformId, setSelectedPlatformId] = useState<string>(
    () => getStreamingPlatformById(initialPlatformId).id
  );
  const [mediaType, setMediaType] = useState<MediaKind>(initialMediaType);
  const [region, setRegion] = useState<WatchRegionCode>(
    () => initialRegion || readPreferredWatchRegion()
  );
  const [selectedGenreId, setSelectedGenreId] = useState<number>(initialGenreId || 0);
  const [sortBy, setSortBy] = useState<string>(initialSortBy || 'popularity.desc');
  const [catalogScope, setCatalogScope] = useState<'exclusives' | 'all'>(
    initialScope || 'exclusives'
  );
  const [page, setPage] = useState<number>(() => Math.max(1, Math.min(500, initialPage || 1)));
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalResults, setTotalResults] = useState<number>(0);
  const [items, setItems] = useState<TmdbMediaSummary[]>([]);
  const [genres, setGenres] = useState<TmdbGenre[]>([]);
  const [providerLogos, setProviderLogos] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  useEffect(() => {
    setSelectedPlatformId(getStreamingPlatformById(initialPlatformId).id);
    setMediaType(initialMediaType);
    if (initialRegion) {
      setRegion(initialRegion);
      writePreferredWatchRegion(initialRegion);
    }
    setSelectedGenreId(initialGenreId || 0);
    setSortBy(initialSortBy || 'popularity.desc');
    setCatalogScope(initialScope || 'exclusives');
    setPage(Math.max(1, Math.min(500, initialPage || 1)));
  }, [
    initialGenreId,
    initialMediaType,
    initialPage,
    initialPlatformId,
    initialRegion,
    initialScope,
    initialSortBy,
  ]);

  const activePlatform = useMemo(
    () => getStreamingPlatformById(selectedPlatformId),
    [selectedPlatformId]
  );

  const { effectiveRegion, usedFallback } = useMemo(
    () => resolveEffectiveRegion(activePlatform, region),
    [activePlatform, region]
  );

  const selectedRegionLabel = useMemo(
    () => WATCH_REGIONS.find((r) => r.code === region)?.label || region,
    [region]
  );

  // Load official provider logos (from US + active region so all 7 icons resolve cleanly)
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getWatchProviders('movie', 'US').catch(() => [] as TmdbWatchProviderInfo[]),
      getWatchProviders('movie', region).catch(() => [] as TmdbWatchProviderInfo[]),
    ]).then(([usProviders, localProviders]) => {
      if (cancelled) return;
      const nextLogos: Record<number, string> = {};
      for (const entry of [...usProviders, ...localProviders]) {
        if (entry.logo_path && !nextLogos[entry.provider_id]) {
          nextLogos[entry.provider_id] = entry.logo_path;
        }
      }
      setProviderLogos(nextLogos);
    });
    return () => {
      cancelled = true;
    };
  }, [region]);

  // Load TMDB genres for the active media type
  useEffect(() => {
    let cancelled = false;
    getGenres(mediaType)
      .then((list) => {
        if (!cancelled) {
          setGenres(list.filter((g) => g.id !== 99081));
        }
      })
      .catch(() => {
        if (!cancelled) setGenres([]);
      });
    return () => {
      cancelled = true;
    };
  }, [mediaType]);

  const effectiveKind: MediaKind = selectedGenreId === ANIME_GENRE_ID ? 'tv' : mediaType;
  const isTvExclusives = effectiveKind === 'tv' && catalogScope === 'exclusives';
  const isMovieExclusives = effectiveKind === 'movie' && catalogScope === 'exclusives';
  const effectiveSortBy =
    effectiveKind === 'tv' && sortBy === 'primary_release_date.desc'
      ? 'first_air_date.desc'
      : effectiveKind === 'movie' && sortBy === 'first_air_date.desc'
        ? 'primary_release_date.desc'
        : sortBy;

  // Load paginated catalog for the active platform + region + mediaType + genre + sort
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMsg('');

    const isNewestSort =
      effectiveSortBy === 'primary_release_date.desc' ||
      effectiveSortBy === 'first_air_date.desc';
    const todayIso = new Date().toISOString().slice(0, 10);

    discoverCatalog(effectiveKind, {
      withNetworks: isTvExclusives ? activePlatform.tmdbNetworkIds : undefined,
      watchProviders: isTvExclusives ? undefined : activePlatform.tmdbProviderIds,
      withoutWatchProviders: isMovieExclusives ? activePlatform.excludeProviderIds : undefined,
      watchRegion: isTvExclusives ? undefined : effectiveRegion,
      watchMonetizationTypes: isTvExclusives ? undefined : 'flatrate',
      genreIds: selectedGenreId > 0 ? [selectedGenreId] : undefined,
      sortBy: effectiveSortBy,
      minVotes:
        effectiveSortBy === 'vote_average.desc'
          ? effectiveKind === 'tv' && (selectedGenreId === 27 || selectedGenreId === 53)
            ? 25
            : 200
          : isNewestSort
            ? 5
            : isTvExclusives
              ? effectiveKind === 'tv' && (selectedGenreId === 27 || selectedGenreId === 53)
                ? 5
                : 20
              : 35,
      dateLte: isNewestSort ? todayIso : undefined,
      page,
      pageSize: 30,
    })
      .then((res) => {
        if (!cancelled) {
          setItems(res.results || []);
          setTotalPages(Math.max(1, Math.min(500, res.total_pages || 1)));
          setTotalResults(res.total_results || (res.results?.length ?? 0));
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to load platform catalog.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    activePlatform.excludeProviderIds,
    activePlatform.tmdbNetworkIds,
    activePlatform.tmdbProviderIds,
    effectiveKind,
    effectiveRegion,
    effectiveSortBy,
    isMovieExclusives,
    isTvExclusives,
    page,
    reloadNonce,
    selectedGenreId,
  ]);

  const syncRoute = (overrides: Partial<PlatformsSyncState>) => {
    onSyncRoute?.({
      provider: overrides.provider ?? selectedPlatformId,
      mediaType: overrides.mediaType ?? mediaType,
      region: overrides.region ?? region,
      page: overrides.page ?? page,
      genreId: overrides.genreId ?? selectedGenreId,
      sortBy: overrides.sortBy ?? sortBy,
      scope: overrides.scope ?? catalogScope,
    });
  };

  const handleSelectPlatform = (platformId: string) => {
    setSelectedPlatformId(platformId);
    setPage(1);
    syncRoute({ provider: platformId, page: 1 });
  };

  const handleSelectMediaType = (nextType: MediaKind) => {
    if (nextType === mediaType) return;
    const nextSort =
      sortBy === 'primary_release_date.desc' || sortBy === 'first_air_date.desc'
        ? nextType === 'tv'
          ? 'first_air_date.desc'
          : 'primary_release_date.desc'
        : sortBy;
    setMediaType(nextType);
    setSelectedGenreId(0);
    setSortBy(nextSort);
    setPage(1);
    syncRoute({ mediaType: nextType, genreId: 0, sortBy: nextSort, page: 1 });
  };

  const handleChangeRegion = (nextRegion: WatchRegionCode) => {
    setRegion(nextRegion);
    writePreferredWatchRegion(nextRegion);
    setPage(1);
    syncRoute({ region: nextRegion, page: 1 });
  };

  const handleResetFilters = () => {
    setSelectedGenreId(0);
    setSortBy('popularity.desc');
    setPage(1);
    syncRoute({ genreId: 0, sortBy: 'popularity.desc', page: 1 });
  };

  const goToPage = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    setPage(clamped);
    syncRoute({ page: clamped });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 py-10 space-y-8">
      {/* Page Heading & Region Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-bold text-white tracking-tight">
            Streaming Platforms
          </h1>
          <p className="text-sm text-[#94A3B8]">
            Explore movies and series across major streaming services and watch directly on LIDLFLIX.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Media Type Toggle: Movies | TV Shows */}
          <div
            className="inline-flex items-center p-1 rounded-xl glass-surface"
            role="tablist"
            aria-label="Media type"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mediaType === 'movie'}
              onClick={() => handleSelectMediaType('movie')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                mediaType === 'movie'
                  ? 'glass-gold font-bold'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              Movies
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mediaType === 'tv'}
              onClick={() => handleSelectMediaType('tv')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                mediaType === 'tv'
                  ? 'glass-gold font-bold'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              TV Shows
            </button>
          </div>

          {/* Exclusives vs Full Catalog Toggle */}
          <div
            className="inline-flex items-center p-1 rounded-xl glass-surface"
            role="tablist"
            aria-label="Catalog filter scope"
          >
            <button
              type="button"
              role="tab"
              aria-selected={catalogScope === 'exclusives'}
              onClick={() => {
                setCatalogScope('exclusives');
                setPage(1);
                syncRoute({ scope: 'exclusives', page: 1 });
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                catalogScope === 'exclusives'
                  ? 'glass-cobalt text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              Platform Exclusives
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={catalogScope === 'all'}
              onClick={() => {
                setCatalogScope('all');
                setPage(1);
                syncRoute({ scope: 'all', page: 1 });
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                catalogScope === 'all'
                  ? 'glass-cobalt text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              Full Library
            </button>
          </div>

          {/* Region Switcher */}
          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl glass-control text-xs text-white">
            <Globe className="w-3.5 h-3.5 text-[#FFF000] shrink-0" aria-hidden="true" />
            <span className="text-[#94A3B8] whitespace-nowrap">Region</span>
            <select
              value={region}
              onChange={(e) => handleChangeRegion(e.target.value as WatchRegionCode)}
              aria-label="Streaming catalog region"
              className="bg-transparent text-xs font-semibold text-white focus:outline-none cursor-pointer"
            >
              {WATCH_REGIONS.map((r) => (
                <option key={r.code} value={r.code} className="bg-[#0F1420] text-white">
                  {r.label}
                </option>
              ))}
            </select>
          </label>

          {/* Sort Order */}
          <select
            value={sortBy}
            onChange={(e) => {
              const nextSort = e.target.value;
              setSortBy(nextSort);
              setPage(1);
              syncRoute({ sortBy: nextSort, page: 1 });
            }}
            aria-label="Sort catalog"
            className="px-3.5 py-2 rounded-xl glass-control bg-[#0F1420] text-xs font-medium text-white cursor-pointer"
          >
            <option value="popularity.desc" className="bg-[#0F1420] text-white">Most Popular</option>
            <option value="vote_count.desc" className="bg-[#0F1420] text-white">Most Watched</option>
            <option value="vote_average.desc" className="bg-[#0F1420] text-white">Top Rated</option>
            <option value={mediaType === 'tv' ? 'first_air_date.desc' : 'primary_release_date.desc'} className="bg-[#0F1420] text-white">
              Newest Releases
            </option>
          </select>
        </div>
      </div>

      {/* 7 Streaming Platform Selector Logos */}
      <div
        className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-7 gap-3"
        role="listbox"
        aria-label="Select streaming platform"
      >
        {STREAMING_PLATFORMS.map((platform) => {
          const isSelected = platform.id === activePlatform.id;
          const matchedLogoPath = platform.tmdbProviderIds
            .split('|')
            .map((id) => providerLogos[Number(id)])
            .find(Boolean);
          return (
            <button
              key={platform.id}
              type="button"
              role="option"
              aria-selected={isSelected}
              aria-label={platform.name}
              title={platform.name}
              onClick={() => handleSelectPlatform(platform.id)}
              className={`group p-3.5 rounded-2xl transition-all duration-200 cursor-pointer flex items-center justify-center ${
                isSelected
                  ? 'glass-cobalt !border-[#FFF000]/80 -translate-y-0.5'
                  : 'glass-surface-interactive hover:-translate-y-0.5'
              }`}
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

      {/* Active Platform Summary & Regional Notice */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <PlatformLogo
              platform={activePlatform}
              logoPath={activePlatform.tmdbProviderIds
                .split('|')
                .map((id) => providerLogos[Number(id)])
                .find(Boolean)}
              size="lg"
            />
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                {activePlatform.name} — {mediaType === 'tv' ? 'TV Shows' : 'Movies'}
              </h2>
              <p className="text-xs sm:text-sm text-[#94A3B8]">
                {activePlatform.tagline}
              </p>
            </div>
          </div>

          {!loading && !errorMsg && (
            <p className="text-xs font-mono text-[#94A3B8] tabular-nums whitespace-nowrap">
              {totalResults.toLocaleString()} {effectiveKind === 'tv' ? 'series' : 'movies'} ·{' '}
              {isTvExclusives ? 'Original series' : `${effectiveRegion} catalog`}
            </p>
          )}
        </div>

        {usedFallback && !isTvExclusives && (
          <div className="rounded-2xl glass-surface px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#CBD5E1]">
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 text-[#FFF000] shrink-0" aria-hidden="true" />
              <span>
                Showing the <strong className="text-white">US catalog</strong> because{' '}
                {activePlatform.name} does not operate natively in {selectedRegionLabel}. All titles stream directly on LIDLFLIX.
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleChangeRegion('US')}
              className="px-3 py-1.5 rounded-xl glass-cobalt text-white font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Switch Region to US
            </button>
          </div>
        )}
      </div>

      {/* Genre Filter Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => {
            setSelectedGenreId(0);
            setPage(1);
            syncRoute({ genreId: 0, page: 1 });
          }}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
            selectedGenreId === 0
              ? 'glass-gold font-bold'
              : 'glass-control text-[#CBD5E1] hover:text-white'
          }`}
        >
          All Genres
        </button>
        {genres.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => {
              setSelectedGenreId(g.id);
              setPage(1);
              syncRoute({ genreId: g.id, page: 1 });
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-all ${
              selectedGenreId === g.id
                ? 'glass-cobalt text-white font-semibold'
                : 'glass-control text-[#CBD5E1] hover:text-white'
            }`}
          >
            {g.name}
          </button>
        ))}
      </div>

      {/* Error State */}
      {errorMsg && (
        <div className="p-6 rounded-2xl glass-surface !border-[#E60A14]/45 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-sm text-red-200">{errorMsg}</p>
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="px-4 py-2 rounded-xl glass-gold text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Catalog Grid */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5">
          {Array.from({ length: 30 }).map((_, idx) => (
            <div key={idx} className="aspect-[2/3] rounded-2xl glass-surface animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="glass-surface rounded-2xl p-10 text-center space-y-3">
          <p className="font-display text-lg font-semibold text-white">
            No titles found for this filter combination
          </p>
          <p className="text-sm text-[#94A3B8]">
            Try clearing the genre filter or switching between Movies and TV Shows.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="px-4 py-2 rounded-xl glass-gold text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset Filters</span>
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5">
            {items.map((item) => (
              <TmdbMediaCard
                key={`${activePlatform.id}_${mediaType}_${item.id}`}
                item={item}
                mediaKindOverride={inferMediaKind(item, mediaType)}
                qualityOverride="HD"
                onSelectDetails={onSelectDetails}
                onQuickWatch={onWatch}
              />
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-4">
              {([100, 10, 5] as const).map((step) => (
                <button
                  key={`back-${step}`}
                  type="button"
                  disabled={page <= 1}
                  onClick={() => goToPage(page - step)}
                  aria-label={`Skip back ${step} pages`}
                  className="px-3 py-2 rounded-xl glass-control text-xs font-mono font-medium text-[#CBD5E1] hover:text-white disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap shrink-0 tabular-nums cursor-pointer"
                >
                  -{step}
                </button>
              ))}

              <button
                type="button"
                disabled={page <= 1}
                onClick={() => goToPage(page - 1)}
                className="px-4 py-2 rounded-xl glass-control text-xs font-semibold text-white disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap shrink-0 cursor-pointer"
              >
                Previous
              </button>

              <span className="px-2 text-xs font-mono text-[#94A3B8] tabular-nums whitespace-nowrap">
                Page {page} of {totalPages}
              </span>

              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => goToPage(page + 1)}
                className="px-4 py-2 rounded-xl glass-control text-xs font-semibold text-white disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap shrink-0 cursor-pointer"
              >
                Next
              </button>

              {([5, 10, 100] as const).map((step) => (
                <button
                  key={`fwd-${step}`}
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => goToPage(page + step)}
                  aria-label={`Skip forward ${step} pages`}
                  className="px-3 py-2 rounded-xl glass-control text-xs font-mono font-medium text-[#CBD5E1] hover:text-white disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap shrink-0 tabular-nums cursor-pointer"
                >
                  +{step}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
