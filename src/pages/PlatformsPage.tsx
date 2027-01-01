import { useEffect, useMemo, useState } from 'react';
import { formatUkNumber } from '../utils/ukFormat';
import { ChevronLeft, ChevronRight, Globe, Info, RotateCcw } from 'lucide-react';
import { FlickRail } from '../components/FlickRail';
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
    <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 py-8 sm:py-10 space-y-6">
      {/* Page Heading & Compact Filter Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#F8F7F3]/10 pb-4">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F8F7F3] tracking-[-0.02em]">
          Streaming Platforms
        </h1>

        <div className="flex flex-wrap items-center gap-2">
          {/* Media Type Toggle: Movies | TV Shows */}
          <div
            className="inline-flex items-center p-0.5 rounded-full bg-[#111320] border border-[#F8F7F3]/10"
            role="tablist"
            aria-label="Media type"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mediaType === 'movie'}
              onClick={() => handleSelectMediaType('movie')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                mediaType === 'movie'
                  ? 'glass-gold font-bold'
                  : 'text-[#9BA2B6] hover:text-[#F8F7F3]'
              }`}
            >
              Movies
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mediaType === 'tv'}
              onClick={() => handleSelectMediaType('tv')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                mediaType === 'tv'
                  ? 'glass-gold font-bold'
                  : 'text-[#9BA2B6] hover:text-[#F8F7F3]'
              }`}
            >
              TV Shows
            </button>
          </div>

          {/* Exclusives vs Full Library Toggle */}
          <div
            className="inline-flex items-center p-0.5 rounded-full bg-[#111320] border border-[#F8F7F3]/10"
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
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                catalogScope === 'exclusives'
                  ? 'bg-[#1B1F30] text-[#F8F7F3]'
                  : 'text-[#9BA2B6] hover:text-[#F8F7F3]'
              }`}
            >
              Exclusives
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
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                catalogScope === 'all'
                  ? 'bg-[#1B1F30] text-[#F8F7F3]'
                  : 'text-[#9BA2B6] hover:text-[#F8F7F3]'
              }`}
            >
              Full Library
            </button>
          </div>

          {/* Region Switcher */}
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-[#111320] border border-[#F8F7F3]/10 text-xs text-[#F8F7F3]">
            <Globe className="w-3.5 h-3.5 text-[#F8F7F3] shrink-0" aria-hidden="true" />
            <select
              value={region}
              onChange={(e) => handleChangeRegion(e.target.value as WatchRegionCode)}
              aria-label="Streaming catalog region"
              className="bg-transparent text-xs font-semibold text-[#F8F7F3] focus:outline-none cursor-pointer"
            >
              {WATCH_REGIONS.map((r) => (
                <option key={r.code} value={r.code} className="bg-[#111320] text-[#F8F7F3]">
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
            className="px-3.5 py-2 rounded-full bg-[#111320] border border-[#F8F7F3]/10 text-xs font-semibold text-[#F8F7F3] cursor-pointer focus:outline-none focus:border-[#F8F7F3]"
          >
            <option value="popularity.desc" className="bg-[#111320] text-[#F8F7F3]">Most Popular</option>
            <option value="vote_count.desc" className="bg-[#111320] text-[#F8F7F3]">Most Watched</option>
            <option value="vote_average.desc" className="bg-[#111320] text-[#F8F7F3]">Top Rated</option>
            <option value={mediaType === 'tv' ? 'first_air_date.desc' : 'primary_release_date.desc'} className="bg-[#111320] text-[#F8F7F3]">
              Newest Releases
            </option>
          </select>
        </div>
      </div>

      {/* 7 Streaming Platform Selector Logos */}
      <div
        className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-7 gap-2.5 sm:gap-3"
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
              className={`group p-3 sm:p-3.5 rounded-xl transition-all duration-200 cursor-pointer flex items-center justify-center ${
                isSelected
                  ? 'bg-[#1F2336] border border-[#F8F7F3] shadow-[0_8px_24px_-12px_rgba(242,184,102,0.45)] -translate-y-0.5'
                  : 'bg-[#111320]/80 border border-[#F8F7F3]/8 hover:border-[#F8F7F3]/25 hover:-translate-y-0.5'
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
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F8F7F3]">
                {activePlatform.name} — {mediaType === 'tv' ? 'TV Shows' : 'Movies'}
              </h2>
              <p className="text-xs sm:text-sm text-[#A9B0C4]">
                {activePlatform.tagline}
              </p>
            </div>
          </div>

          {!loading && !errorMsg && (
            <p className="text-xs font-mono text-[#A9B0C4] tabular-nums whitespace-nowrap">
              {formatUkNumber(totalResults)} {effectiveKind === 'tv' ? 'series' : 'movies'} ·{' '}
              {isTvExclusives ? 'Original series' : `${effectiveRegion} catalogue`}
            </p>
          )}
        </div>

        {usedFallback && !isTvExclusives && (
          <div className="rounded-2xl glass-surface px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#CDD2E1]">
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 text-[#F8F7F3] shrink-0" aria-hidden="true" />
              <span>
                Showing the <strong className="text-[#F8F7F3]">US catalogue</strong> because{' '}
                {activePlatform.name} does not operate natively in {selectedRegionLabel}. All titles stream directly on LIDLFLIX.
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleChangeRegion('US')}
              className="px-3 py-1.5 rounded-xl glass-cobalt text-[#07080F] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Switch Region to US
            </button>
          </div>
        )}
      </div>

      {/* Flickable Genre Filter Strip */}
      <FlickRail variant="strip" ariaLabel="Genres" trackClassName="gap-2 py-0.5">
        <button
          type="button"
          onClick={() => {
            setSelectedGenreId(0);
            setPage(1);
            syncRoute({ genreId: 0, page: 1 });
          }}
          className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
            selectedGenreId === 0
              ? 'glass-gold font-bold'
              : 'bg-[#111320]/80 border border-[#F8F7F3]/10 text-[#CDD2E1] hover:text-[#F8F7F3] hover:border-[#F8F7F3]/25'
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
            className={`px-4 py-2 rounded-full text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-all ${
              selectedGenreId === g.id
                ? 'glass-gold font-bold'
                : 'bg-[#111320]/80 border border-[#F8F7F3]/10 text-[#CDD2E1] hover:text-[#F8F7F3] hover:border-[#F8F7F3]/25'
            }`}
          >
            {g.name}
          </button>
        ))}
      </FlickRail>

      {/* Error State */}
      {errorMsg && (
        <div className="p-6 rounded-2xl glass-surface !border-[#FF3B4E]/45 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
          <p className="font-display text-lg font-semibold text-[#F8F7F3]">
            No titles found for this filter combination
          </p>
          <p className="text-sm text-[#A9B0C4]">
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

          {/* Clean Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-6">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => goToPage(page - 10)}
                aria-label="Skip back 10 pages"
                className="hidden sm:inline-flex items-center justify-center px-3 py-2 rounded-full bg-[#111320] border border-[#F8F7F3]/10 text-xs font-mono text-[#9BA2B6] hover:text-[#F8F7F3] hover:border-[#F8F7F3]/50 disabled:opacity-35 disabled:pointer-events-none whitespace-nowrap shrink-0 tabular-nums cursor-pointer transition-colors"
              >
                -10
              </button>

              <button
                type="button"
                disabled={page <= 1}
                onClick={() => goToPage(page - 1)}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-full bg-[#111320] border border-[#F8F7F3]/12 text-xs font-semibold text-[#F8F7F3] hover:border-[#F8F7F3]/60 disabled:opacity-35 disabled:pointer-events-none whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Previous</span>
              </button>

              <span className="px-3 text-xs font-mono text-[#9BA2B6] tabular-nums whitespace-nowrap">
                {page} / {totalPages}
              </span>

              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => goToPage(page + 1)}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-full bg-[#111320] border border-[#F8F7F3]/12 text-xs font-semibold text-[#F8F7F3] hover:border-[#F8F7F3]/60 disabled:opacity-35 disabled:pointer-events-none whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => goToPage(page + 10)}
                aria-label="Skip forward 10 pages"
                className="hidden sm:inline-flex items-center justify-center px-3 py-2 rounded-full bg-[#111320] border border-[#F8F7F3]/10 text-xs font-mono text-[#9BA2B6] hover:text-[#F8F7F3] hover:border-[#F8F7F3]/50 disabled:opacity-35 disabled:pointer-events-none whitespace-nowrap shrink-0 tabular-nums cursor-pointer transition-colors"
              >
                +10
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
