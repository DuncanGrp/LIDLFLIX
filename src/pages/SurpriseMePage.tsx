import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  Film,
  Flame,
  Gift,
  Info,
  Play,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Tv,
} from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { MovieTinderDeck } from '../components/MovieTinderDeck';
import { StreamingAvailabilityBadges } from '../components/StreamingAvailabilityBadges';
import {
  discoverCatalog,
  getGenres,
  getMediaTitle,
  getMediaYear,
  getMovieAgeRating,
  getMovieDetails,
  getTmdbBackdropUrl,
  getTmdbPosterUrl,
  getTvAgeRating,
  getTvDetails,
  searchMovies,
} from '../services/tmdb';
import type {
  MediaKind,
  TmdbGenre,
  TmdbMediaSummary,
  TmdbMovieDetails,
  TmdbTvDetails,
} from '../types/tmdb';

interface SurpriseMePageProps {
  onSelectDetails: (mediaType: MediaKind, tmdbId: number) => void;
  onWatch: (mediaType: MediaKind, tmdbId: number, season?: number, episode?: number) => void;
}

type MediaChoice = 'both' | 'movie' | 'tv';
type RuntimePreset = 'any' | 'short' | 'medium' | 'long';
type EraPreset = 'any' | '2020s' | '2010s' | '2000s' | '1990s' | 'classic';

interface PickResult {
  mediaType: MediaKind;
  summary: TmdbMediaSummary;
  details: TmdbMovieDetails | TmdbTvDetails | null;
}

const RATING_OPTIONS = [
  { label: 'Any Rating', value: 0 },
  { label: '6.0+', value: 6.0 },
  { label: '7.0+', value: 7.0 },
  { label: '7.5+', value: 7.5 },
  { label: '8.0+', value: 8.0 },
];

const ERA_PRESETS: Array<{ id: EraPreset; label: string; from?: number; to?: number }> = [
  { id: 'any', label: 'Any Era' },
  { id: '2020s', label: '2020s', from: 2020, to: 2029 },
  { id: '2010s', label: '2010s', from: 2010, to: 2019 },
  { id: '2000s', label: '2000s', from: 2000, to: 2009 },
  { id: '1990s', label: '1990s', from: 1990, to: 1999 },
  { id: 'classic', label: 'Before 1990', from: 1920, to: 1989 },
];

const RUNTIME_PRESETS: Array<{
  id: RuntimePreset;
  label: string;
  min?: number;
  max?: number;
}> = [
  { id: 'any', label: 'Any Length' },
  { id: 'short', label: 'Under 90m', max: 89 },
  { id: 'medium', label: '90–120m', min: 90, max: 120 },
  { id: 'long', label: 'Over 2h', min: 121 },
];

const GENRE_EQUIVALENTS: Record<string, string[]> = {
  action: ['action', 'action & adventure'],
  adventure: ['adventure', 'action & adventure'],
  'science fiction': ['science fiction', 'sci-fi & fantasy'],
  fantasy: ['fantasy', 'sci-fi & fantasy'],
  war: ['war', 'war & politics'],
};

function resolveGenreIdsForKind(
  selectedNames: string[],
  movieGenres: TmdbGenre[],
  tvGenres: TmdbGenre[],
  kind: MediaKind
): number[] | null {
  if (selectedNames.length === 0) return [];
  const pool = kind === 'movie' ? movieGenres : tvGenres;
  const ids = new Set<number>();

  for (const name of selectedNames) {
    const lower = name.toLowerCase();
    const candidates = GENRE_EQUIVALENTS[lower] || [lower];
    for (const g of pool) {
      const gLower = g.name.toLowerCase();
      if (gLower === lower || candidates.includes(gLower)) {
        ids.add(g.id);
      }
    }
  }

  // If user selected genres that do not exist for this media type (e.g., Music on TV list), return null
  if (ids.size === 0) return null;
  return Array.from(ids);
}

export function SurpriseMePage({ onSelectDetails, onWatch }: SurpriseMePageProps) {
  const { isInWatchlist, toggleWatchlist } = useLibrary();
  const { siteConfig } = useSiteConfig();
  const isHoliday = siteConfig.holidayThemeEnabled;

  const [movieGenres, setMovieGenres] = useState<TmdbGenre[]>([]);
  const [tvGenres, setTvGenres] = useState<TmdbGenre[]>([]);
  const [genresLoading, setGenresLoading] = useState(true);

  const [activeMode, setActiveMode] = useState<'tinder' | 'classic'>('tinder');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [mediaChoice, setMediaChoice] = useState<MediaChoice>('both');
  const [selectedGenreNames, setSelectedGenreNames] = useState<string[]>([]);
  const [minRating, setMinRating] = useState<number>(0);
  const [eraPreset, setEraPreset] = useState<EraPreset>('any');
  const [yearFromInput, setYearFromInput] = useState('');
  const [yearToInput, setYearToInput] = useState('');
  const [runtimePreset, setRuntimePreset] = useState<RuntimePreset>('any');

  const [spinning, setSpinning] = useState(false);
  const [giftSpinning, setGiftSpinning] = useState(false);
  const [spinError, setSpinError] = useState('');
  const [currentPick, setCurrentPick] = useState<PickResult | null>(null);
  const [recentPicks, setRecentPicks] = useState<PickResult[]>([]);

  const seenKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    setGenresLoading(true);
    Promise.all([getGenres('movie'), getGenres('tv')])
      .then(([mGenres, tGenres]) => {
        if (!cancelled) {
          setMovieGenres(mGenres);
          setTvGenres(tGenres);
        }
      })
      .catch(() => {
        // Non-fatal; picker still works without genre list
      })
      .finally(() => {
        if (!cancelled) setGenresLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const visibleGenres = useMemo(() => {
    if (mediaChoice === 'movie') return movieGenres;
    if (mediaChoice === 'tv') return tvGenres;
    const seen = new Set<string>();
    const combined: TmdbGenre[] = [];
    for (const g of [...movieGenres, ...tvGenres]) {
      const key = g.name.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        combined.push(g);
      }
    }
    return combined.sort((a, b) => a.name.localeCompare(b.name));
  }, [mediaChoice, movieGenres, tvGenres]);

  const parsedYearBounds = useMemo(() => {
    const fromNum = Number(yearFromInput.trim());
    const toNum = Number(yearToInput.trim());
    const validFrom =
      yearFromInput.trim().length === 4 && Number.isFinite(fromNum) && fromNum >= 1900 && fromNum <= 2100
        ? fromNum
        : undefined;
    const validTo =
      yearToInput.trim().length === 4 && Number.isFinite(toNum) && toNum >= 1900 && toNum <= 2100
        ? toNum
        : undefined;
    if (validFrom && validTo && validFrom > validTo) {
      return { yearFrom: validTo, yearTo: validFrom };
    }
    return { yearFrom: validFrom, yearTo: validTo };
  }, [yearFromInput, yearToInput]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (mediaChoice !== 'both') count += 1;
    if (selectedGenreNames.length > 0) count += 1;
    if (minRating > 0) count += 1;
    if (parsedYearBounds.yearFrom !== undefined || parsedYearBounds.yearTo !== undefined) count += 1;
    if (mediaChoice !== 'tv' && runtimePreset !== 'any') count += 1;
    return count;
  }, [
    mediaChoice,
    minRating,
    parsedYearBounds.yearFrom,
    parsedYearBounds.yearTo,
    runtimePreset,
    selectedGenreNames.length,
  ]);

  const handleSelectEra = (preset: EraPreset) => {
    setEraPreset(preset);
    const match = ERA_PRESETS.find((e) => e.id === preset);
    if (!match || preset === 'any') {
      setYearFromInput('');
      setYearToInput('');
      return;
    }
    setYearFromInput(match.from ? String(match.from) : '');
    setYearToInput(match.to ? String(match.to) : '');
  };

  const handleToggleGenre = (genreName: string) => {
    setSelectedGenreNames((prev) =>
      prev.includes(genreName) ? prev.filter((g) => g !== genreName) : [...prev, genreName]
    );
  };

  const handleResetFilters = () => {
    setMediaChoice('both');
    setSelectedGenreNames([]);
    setMinRating(0);
    setEraPreset('any');
    setYearFromInput('');
    setYearToInput('');
    setRuntimePreset('any');
    setSpinError('');
  };

  const handleSpin = useCallback(
    async (useQuickDefaults = false) => {
      setSpinning(true);
      setSpinError('');

      try {
        const effectiveMedia: MediaChoice = useQuickDefaults ? 'both' : mediaChoice;
        const effectiveGenres = useQuickDefaults ? [] : selectedGenreNames;
        const effectiveMinRating = useQuickDefaults ? 0 : minRating;
        const effectiveYears = useQuickDefaults
          ? { yearFrom: undefined, yearTo: undefined }
          : parsedYearBounds;
        const effectiveRuntime =
          useQuickDefaults || effectiveMedia === 'tv' ? 'any' : runtimePreset;

        const kindsToTry: MediaKind[] =
          effectiveMedia === 'movie'
            ? ['movie']
            : effectiveMedia === 'tv'
              ? ['tv']
              : Math.random() < 0.5
                ? ['movie', 'tv']
                : ['tv', 'movie'];

        const runtimeRule = RUNTIME_PRESETS.find((r) => r.id === effectiveRuntime);
        let chosen: { kind: MediaKind; item: TmdbMediaSummary } | null = null;

        for (const kind of kindsToTry) {
          const resolvedIds = resolveGenreIdsForKind(
            effectiveGenres,
            movieGenres,
            tvGenres,
            kind
          );
          if (resolvedIds === null) {
            continue;
          }

          const sortChoices =
            effectiveMinRating >= 7
              ? ['popularity.desc', 'vote_average.desc', 'vote_count.desc']
              : ['popularity.desc', 'vote_count.desc'];
          const sortBy = sortChoices[Math.floor(Math.random() * sortChoices.length)];

          const queryOptions = {
            genreIds: resolvedIds,
            sortBy,
            minRating: effectiveMinRating || undefined,
            minVotes: effectiveMinRating >= 7 ? 150 : 40,
            yearFrom: effectiveYears.yearFrom,
            yearTo: effectiveYears.yearTo,
            runtimeMin: kind === 'movie' ? runtimeRule?.min : undefined,
            runtimeMax: kind === 'movie' ? runtimeRule?.max : undefined,
          };

          const firstPage = await discoverCatalog(kind, { ...queryOptions, page: 1 });
          if (!firstPage.results || firstPage.results.length === 0) {
            continue;
          }

          const maxPage = Math.min(Math.max(1, firstPage.total_pages || 1), 20);
          const randomPage = maxPage > 1 ? Math.floor(Math.random() * maxPage) + 1 : 1;

          const pageData =
            randomPage === 1
              ? firstPage
              : await discoverCatalog(kind, { ...queryOptions, page: randomPage });

          const rawPool =
            pageData.results && pageData.results.length > 0 ? pageData.results : firstPage.results;

          const filteredPool = rawPool.filter((item) => {
            if (effectiveMinRating > 0 && (item.vote_average || 0) < effectiveMinRating) {
              return false;
            }
            if (effectiveYears.yearFrom || effectiveYears.yearTo) {
              const yr = Number(getMediaYear(item));
              if (!yr) return false;
              if (effectiveYears.yearFrom && yr < effectiveYears.yearFrom) return false;
              if (effectiveYears.yearTo && yr > effectiveYears.yearTo) return false;
            }
            return true;
          });

          const candidatePool = filteredPool.length > 0 ? filteredPool : rawPool;
          const unseen = candidatePool.filter(
            (item) => !seenKeysRef.current.has(`${kind}_${item.id}`)
          );
          const finalPool = unseen.length > 0 ? unseen : candidatePool;
          const withArt = finalPool.filter((item) => Boolean(item.poster_path || item.backdrop_path));
          const pickFrom = withArt.length > 0 ? withArt : finalPool;

          const selectedItem = pickFrom[Math.floor(Math.random() * pickFrom.length)];
          if (selectedItem) {
            chosen = { kind, item: selectedItem };
            break;
          }
        }

        if (!chosen) {
          setSpinError(
            'No movies or TV shows matched every filter. Try loosening the minimum rating, expanding the year range, or resetting filters.'
          );
          return;
        }

        seenKeysRef.current.add(`${chosen.kind}_${chosen.item.id}`);

        let details: TmdbMovieDetails | TmdbTvDetails | null = null;
        try {
          details =
            chosen.kind === 'movie'
              ? await getMovieDetails(chosen.item.id)
              : await getTvDetails(chosen.item.id);
        } catch {
          details = null;
        }

        const nextPick: PickResult = {
          mediaType: chosen.kind,
          summary: { ...chosen.item, media_type: chosen.kind },
          details,
        };

        setCurrentPick(nextPick);
        setRecentPicks((prev) => {
          const deduped = prev.filter(
            (p) => !(p.mediaType === nextPick.mediaType && p.summary.id === nextPick.summary.id)
          );
          return [nextPick, ...deduped].slice(0, 8);
        });
      } catch (err) {
        setSpinError(
          err instanceof Error ? err.message : 'Unable to roll a random title right now. Please try again.'
        );
      } finally {
        setSpinning(false);
      }
    },
    [
      mediaChoice,
      minRating,
      movieGenres,
      parsedYearBounds,
      runtimePreset,
      selectedGenreNames,
      tvGenres,
    ]
  );

  const handleSpinGiftBox = useCallback(async () => {
    setGiftSpinning(true);
    setSpinError('');
    try {
      const queries = isHoliday
        ? ['Christmas', 'Holiday', 'Santa', 'Elf', 'Winter Wonderland']
        : ['Adventure', 'Mystery', 'Classic', 'Space', 'Heist'];
      const q = queries[Math.floor(Math.random() * queries.length)];
      const searchRes = await searchMovies(q, Math.floor(Math.random() * 2) + 1);
      const results = searchRes.results || [];
      const validPool = results.filter((item) => Boolean(item.poster_path || item.backdrop_path));
      const unseen = validPool.filter((item) => !seenKeysRef.current.has(`movie_${item.id}`));
      const finalPool = unseen.length > 0 ? unseen : validPool.length > 0 ? validPool : results;
      const pick = finalPool[Math.floor(Math.random() * finalPool.length)] || results[0];

      if (!pick) {
        setSpinError(
          isHoliday
            ? 'Could not unwrap Christmas gift box right now. Try again!'
            : 'Could not unwrap a surprise pick right now. Try again!'
        );
        return;
      }

      seenKeysRef.current.add(`movie_${pick.id}`);
      let details = null;
      try {
        details = await getMovieDetails(pick.id);
      } catch {
        details = null;
      }

      const nextPick: PickResult = {
        mediaType: 'movie',
        summary: { ...pick, media_type: 'movie' },
        details,
      };

      setCurrentPick(nextPick);
      setRecentPicks((prev) => [
        nextPick,
        ...prev.filter((p) => !(p.mediaType === 'movie' && p.summary.id === nextPick.summary.id)),
      ].slice(0, 8));
    } catch (err) {
      setSpinError(
        err instanceof Error
          ? err.message
          : isHoliday
            ? 'Failed to unwrap Christmas gift box.'
            : 'Failed to unwrap surprise pick.'
      );
    } finally {
      setGiftSpinning(false);
    }
  }, [isHoliday]);

  // Compute active spotlight display fields
  const activeItem = currentPick?.details || currentPick?.summary || null;
  const activeKind = currentPick?.mediaType || 'movie';
  const activeTitle = activeItem ? getMediaTitle(activeItem) : '';
  const activeYear = activeItem ? getMediaYear(activeItem) : '';
  const activePoster = activeItem ? getTmdbPosterUrl(activeItem.poster_path, 'w500') : '';
  const activeBackdrop = activeItem ? getTmdbBackdropUrl(activeItem.backdrop_path, 'w1280') : '';
  const activeRating = activeItem && activeItem.vote_average > 0 ? activeItem.vote_average.toFixed(1) : 'NR';
  const activeSaved = currentPick ? isInWatchlist(activeKind, currentPick.summary.id) : false;

  const activeDurationLabel = useMemo(() => {
    if (!currentPick?.details) return '';
    if (currentPick.mediaType === 'movie') {
      const m = currentPick.details as TmdbMovieDetails;
      return m.runtime ? `${m.runtime}m` : '';
    }
    const t = currentPick.details as TmdbTvDetails;
    if (!t.number_of_seasons) return '';
    return `${t.number_of_seasons} ${t.number_of_seasons === 1 ? 'Season' : 'Seasons'}`;
  }, [currentPick]);

  const activeAgeRating = useMemo(() => {
    if (!currentPick?.details) return '';
    return currentPick.mediaType === 'movie'
      ? getMovieAgeRating(currentPick.details as TmdbMovieDetails)
      : getTvAgeRating(currentPick.details as TmdbTvDetails);
  }, [currentPick]);

  const activeGenreList = useMemo(() => {
    if (currentPick?.details?.genres && currentPick.details.genres.length > 0) {
      return currentPick.details.genres.map((g) => g.name).slice(0, 4);
    }
    const ids = currentPick?.summary.genre_ids || [];
    const lookup = activeKind === 'movie' ? movieGenres : tvGenres;
    return ids
      .map((id) => lookup.find((g) => g.id === id)?.name)
      .filter((name): name is string => Boolean(name))
      .slice(0, 4);
  }, [activeKind, currentPick, movieGenres, tvGenres]);

  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 py-8 pb-20 space-y-8">
      {/* Header & Mode Switcher */}
      <section className="glass-surface rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#F8F7F3]">
            Surprise Me
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F8F7F3] tracking-tight [text-wrap:balance]">
            {activeMode === 'tinder'
              ? 'Swipe trailers to find your next watch'
              : 'Not sure what to watch next?'}
          </h1>
          <p className="text-sm sm:text-base text-[#CDD2E1] leading-relaxed">
            {activeMode === 'tinder'
              ? 'Watch auto-playing trailers and swipe left to pass, swipe right to save to My List, or Super Like to stream immediately.'
              : 'Spin up a random movie or TV series in one click, or switch to Advanced mode to filter by genres, rating, release era, and runtime.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {/* Mode Switcher Tabs: Movie Tinder | Classic Spin */}
          <div
            role="tablist"
            aria-label="Surprise Me mode"
            className="inline-flex items-center gap-1 p-1 glass-control rounded-xl"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeMode === 'tinder'}
              onClick={() => setActiveMode('tinder')}
              className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-all ${
                activeMode === 'tinder'
                  ? 'glass-gold text-[#07080F]'
                  : 'text-[#CDD2E1] hover:text-[#F8F7F3]'
              }`}
            >
              <Flame className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Movie Tinder</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeMode === 'classic'}
              onClick={() => setActiveMode('classic')}
              className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-all ${
                activeMode === 'classic'
                  ? 'glass-cobalt text-[#07080F]'
                  : 'text-[#CDD2E1] hover:text-[#F8F7F3]'
              }`}
            >
              <Shuffle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Classic Spin</span>
            </button>
          </div>

          {activeMode === 'classic' && (
            <button
              type="button"
              disabled={spinning}
              onClick={() => void handleSpin(false)}
              className="min-h-[48px] px-6 py-3 rounded-xl glass-gold font-display font-bold text-sm sm:text-base inline-flex items-center gap-2.5 whitespace-nowrap cursor-pointer disabled:opacity-60 active:scale-[0.98]"
            >
              <Shuffle className={`w-4 h-4 shrink-0 ${spinning ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>
                {spinning
                  ? 'Picking...'
                  : currentPick
                    ? 'Spin Again'
                    : 'Pick Something Random'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowAdvanced((prev) => !prev)}
            className={`min-h-[48px] px-4 py-3 rounded-xl text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-all ${
              showAdvanced
                ? 'glass-cobalt text-[#07080F]'
                : 'glass-control text-[#F8F7F3]'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </span>
          </button>
        </div>
      </section>

      {/* Collapsible Advanced Picky Filters Panel (shared across Movie Tinder & Classic Spin) */}
      {showAdvanced && (
        <section
          aria-label="Advanced picker filters"
          className="glass-surface rounded-3xl p-6 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F8F7F3]/10 pb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#F8F7F3]">Advanced Picky Mode</h2>
              <p className="text-xs text-[#A9B0C4] mt-0.5">
                Dial in exactly what kind of film or series you want before spinning.
              </p>
            </div>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-3.5 py-1.5 rounded-xl glass-control text-xs font-semibold text-[#CDD2E1] hover:text-[#F8F7F3] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset Filters</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Media Type + Minimum Rating + Runtime Column */}
            <div className="lg:col-span-5 space-y-5">
              {/* Type */}
              <div className="space-y-2">
                <span className="block text-xs font-semibold text-[#CDD2E1]">What to Watch</span>
                <div className="grid grid-cols-3 gap-1 p-1 glass-control rounded-xl">
                  {(['both', 'movie', 'tv'] as const).map((choice) => (
                    <button
                      key={choice}
                      type="button"
                      onClick={() => setMediaChoice(choice)}
                      className={`py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-all ${
                        mediaChoice === choice
                          ? 'glass-cobalt text-[#07080F]'
                          : 'text-[#A9B0C4] hover:text-[#F8F7F3]'
                      }`}
                    >
                      {choice === 'movie' && <Film className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                      {choice === 'tv' && <Tv className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                      <span>
                        {choice === 'both' ? 'Both' : choice === 'movie' ? 'Movies' : 'TV Shows'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Minimum Rating */}
              <div className="space-y-2">
                <span className="block text-xs font-semibold text-[#CDD2E1]">
                  Minimum Star Rating
                </span>
                <div className="flex flex-wrap gap-2">
                  {RATING_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setMinRating(opt.value)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold tabular-nums whitespace-nowrap cursor-pointer transition-all ${
                        minRating === opt.value
                          ? 'glass-gold font-bold'
                          : 'glass-control text-[#CDD2E1] hover:text-[#F8F7F3]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Release Era & Year Range */}
              <div className="space-y-2.5">
                <span className="block text-xs font-semibold text-[#CDD2E1]">
                  Release Era or Year Range
                </span>
                <div className="flex flex-wrap gap-2">
                  {ERA_PRESETS.map((era) => (
                    <button
                      key={era.id}
                      type="button"
                      onClick={() => handleSelectEra(era.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-all ${
                        eraPreset === era.id
                          ? 'glass-cobalt text-[#07080F]'
                          : 'glass-control text-[#CDD2E1] hover:text-[#F8F7F3]'
                      }`}
                    >
                      {era.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-mono text-[#A9B0C4]">From Year</span>
                    <input
                      type="number"
                      min={1920}
                      max={2030}
                      value={yearFromInput}
                      onChange={(e) => {
                        setEraPreset('any');
                        setYearFromInput(e.target.value);
                      }}
                      placeholder="e.g. 1995"
                      className="w-full px-3 py-2 rounded-xl glass-control focus:border-[#FF3B4E] focus:outline-none text-xs font-mono text-[#F8F7F3] tabular-nums placeholder:text-[#7E8599]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-mono text-[#A9B0C4]">To Year</span>
                    <input
                      type="number"
                      min={1920}
                      max={2030}
                      value={yearToInput}
                      onChange={(e) => {
                        setEraPreset('any');
                        setYearToInput(e.target.value);
                      }}
                      placeholder="e.g. 2025"
                      className="w-full px-3 py-2 rounded-xl glass-control focus:border-[#FF3B4E] focus:outline-none text-xs font-mono text-[#F8F7F3] tabular-nums placeholder:text-[#7E8599]"
                    />
                  </label>
                </div>
              </div>

              {/* Movie Runtime Length */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#CDD2E1]">Movie Runtime Length</span>
                  {mediaChoice === 'tv' && (
                    <span className="text-[11px] font-mono text-[#A9B0C4]">Applies to movies</span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {RUNTIME_PRESETS.map((rt) => (
                    <button
                      key={rt.id}
                      type="button"
                      disabled={mediaChoice === 'tv'}
                      onClick={() => setRuntimePreset(rt.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-all disabled:opacity-45 disabled:cursor-not-allowed ${
                        runtimePreset === rt.id && mediaChoice !== 'tv'
                          ? 'glass-cobalt text-[#07080F]'
                          : 'glass-control text-[#CDD2E1] hover:text-[#F8F7F3]'
                      }`}
                    >
                      {rt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Genre Multi-Select Column */}
            <div className="lg:col-span-7 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#CDD2E1]">
                  Genres{' '}
                  {selectedGenreNames.length > 0
                    ? `(${selectedGenreNames.length} selected)`
                    : '(Any genre)'}
                </span>
                {selectedGenreNames.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedGenreNames([])}
                    className="text-xs text-[#F8F7F3] hover:underline cursor-pointer"
                  >
                    Clear genres
                  </button>
                )}
              </div>

              {genresLoading ? (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {Array.from({ length: 12 }).map((_, i) => (
                    <div key={i} className="h-9 rounded-xl glass-control animate-pulse" />
                  ))}
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {visibleGenres.map((genre) => {
                    const selected = selectedGenreNames.includes(genre.name);
                    return (
                      <button
                        key={genre.id}
                        type="button"
                        onClick={() => handleToggleGenre(genre.name)}
                        className={`px-3 py-2 rounded-xl text-xs font-medium whitespace-nowrap cursor-pointer transition-all ${
                          selected
                            ? 'glass-gold font-bold'
                            : 'glass-control text-[#CDD2E1] hover:text-[#F8F7F3]'
                        }`}
                      >
                        {genre.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="pt-2 border-t border-[#F8F7F3]/10 flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs text-[#A9B0C4]">
              {activeFilterCount === 0
                ? activeMode === 'tinder'
                  ? 'No filters active — swiping across all popular movies and series with trailers.'
                  : 'No filters active — will spin across all popular movies and series.'
                : `${activeFilterCount} filter ${activeFilterCount === 1 ? 'rule' : 'rules'} active.`}
            </p>
            {activeMode === 'tinder' ? (
              <button
                type="button"
                onClick={() => setShowAdvanced(false)}
                className="px-5 py-2.5 rounded-xl glass-gold text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Apply &amp; Close</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={spinning}
                onClick={() => void handleSpin(false)}
                className="px-5 py-2.5 rounded-xl glass-gold text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                <Shuffle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Spin With Filters</span>
              </button>
            )}
          </div>
        </section>
      )}

      {activeMode === 'tinder' ? (
        <MovieTinderDeck
          mediaChoice={mediaChoice}
          onMediaChoiceChange={setMediaChoice}
          selectedGenreNames={selectedGenreNames}
          minRating={minRating}
          yearFrom={parsedYearBounds.yearFrom}
          yearTo={parsedYearBounds.yearTo}
          runtimePreset={runtimePreset}
          movieGenres={movieGenres}
          tvGenres={tvGenres}
          activeFilterCount={activeFilterCount}
          onResetFilters={handleResetFilters}
          onOpenFilters={() => setShowAdvanced(true)}
          onSelectDetails={onSelectDetails}
          onWatch={onWatch}
        />
      ) : (
        <>
          {/* Surprise Spotlight Wheel Banner */}
          <section className="glass-surface !border-[#F8F7F3]/45 rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 relative overflow-hidden">
            <div
              className="absolute inset-0 bg-gradient-to-r from-[#FF3B4E]/35 via-transparent to-[#FF3B4E]/20 pointer-events-none"
              aria-hidden="true"
            />
            <div className="absolute -right-8 -bottom-8 opacity-15 pointer-events-none text-9xl">
              {isHoliday ? '🎁' : '🎬'}
            </div>
            <div className="space-y-2 max-w-xl relative z-10">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold font-mono uppercase tracking-[0.18em] text-[#F8F7F3]">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isHoliday ? 'HOLIDAY SPECIAL' : 'MYSTERY PICK'}</span>
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F8F7F3] tracking-tight">
                {isHoliday ? '🎁 Christmas Gift Box Surprise Wheel' : 'Mystery Movie Surprise Wheel'}
              </h2>
              <p className="text-sm text-[#CDD2E1] leading-relaxed">
                {isHoliday
                  ? 'Spin the magical holiday wheel or unwrap a surprise gift box to reveal a cozy Christmas movie pick instantly!'
                  : 'Spin the mystery wheel to uncover an unexpected crowd-pleasing movie pick instantly!'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0 relative z-10">
              <button
                type="button"
                disabled={giftSpinning}
                onClick={() => void handleSpinGiftBox()}
                className="px-6 py-3.5 rounded-xl glass-gold font-display font-bold text-sm sm:text-base inline-flex items-center gap-2.5 whitespace-nowrap cursor-pointer disabled:opacity-60 active:scale-[0.98]"
              >
                {isHoliday ? (
                  <Gift className={`w-5 h-5 shrink-0 ${giftSpinning ? 'animate-bounce text-[#FF3B4E]' : ''}`} aria-hidden="true" />
                ) : (
                  <Shuffle className={`w-5 h-5 shrink-0 ${giftSpinning ? 'animate-spin' : ''}`} aria-hidden="true" />
                )}
                <span>
                  {giftSpinning
                    ? isHoliday
                      ? 'Unwrapping Gift...'
                      : 'Picking Mystery Film...'
                    : isHoliday
                      ? 'Spin Gift Box Wheel 🎁'
                      : 'Spin Mystery Wheel'}
                </span>
              </button>
            </div>
          </section>

      {/* Error State when strict filters return zero matches */}
      {spinError && (
        <div
          role="alert"
          className="glass-surface !border-[#FF3B4E]/45 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <p className="text-sm text-[#FF9AA6]">{spinError}</p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                handleResetFilters();
                void handleSpin(true);
              }}
              className="px-4 py-2 rounded-xl glass-gold text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              Reset &amp; Spin Any
            </button>
          </div>
        </div>
      )}

      {/* Spotlight Pick Result Area */}
      {spinning ? (
        <div className="glass-surface rounded-3xl p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-4 lg:col-span-3 aspect-[2/3] rounded-2xl glass-control animate-pulse" />
          <div className="md:col-span-8 lg:col-span-9 space-y-4">
            <div className="h-4 w-40 rounded glass-control animate-pulse" />
            <div className="h-9 w-3/4 rounded glass-control animate-pulse" />
            <div className="h-20 w-full rounded glass-control animate-pulse" />
            <div className="flex gap-3">
              <div className="h-11 w-36 rounded-xl glass-control animate-pulse" />
              <div className="h-11 w-28 rounded-xl glass-control animate-pulse" />
            </div>
          </div>
        </div>
      ) : currentPick && activeItem ? (
        <>
          <section
            aria-live="polite"
            className="relative rounded-3xl overflow-hidden glass-surface"
          >
          {activeBackdrop && (
            <img
              src={activeBackdrop}
              alt={`${activeTitle} backdrop`}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-35"
            />
          )}
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#04050B]/92 via-[#04050B]/78 to-[#04050B]/60"
            aria-hidden="true"
          />

          <div className="relative z-10 p-6 sm:p-8 lg:p-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            {/* Poster */}
            <div className="md:col-span-4 lg:col-span-3">
              <div className="aspect-[2/3] rounded-2xl overflow-hidden glass-surface max-w-[260px] mx-auto md:max-w-none">
                {activePoster ? (
                  <img
                    src={activePoster}
                    alt={`${activeTitle} poster`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-4 text-center font-display text-lg font-bold text-[#A9B0C4]">
                    {activeTitle}
                  </div>
                )}
              </div>
            </div>

            {/* Metadata + Overview + Preview Card Actions */}
            <div className="md:col-span-8 lg:col-span-9 space-y-5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#CDD2E1] tabular-nums">
                <span className="text-[#F8F7F3] font-semibold">Tonight&apos;s Pick</span>
                <span aria-hidden="true">·</span>
                <span>{activeKind === 'tv' ? 'TV Series' : 'Movie'}</span>
                {activeYear && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{activeYear}</span>
                  </>
                )}
                {activeDurationLabel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{activeDurationLabel}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>★ {activeRating}</span>
                {activeAgeRating && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{activeAgeRating}</span>
                  </>
                )}
              </div>

              <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-[#F8F7F3] tracking-tight [text-wrap:balance] leading-[1.08]">
                {activeTitle}
              </h2>

              {activeGenreList.length > 0 && (
                <p className="text-xs font-mono text-[#A9B0C4]">
                  {activeGenreList.join(' · ')}
                </p>
              )}

              <p className="text-sm sm:text-base text-[#CDD2E1] leading-relaxed max-w-3xl">
                {activeItem.overview || 'Ready to stream immediately on LIDLFLIX.'}
              </p>

              {/* Streaming Platform Availability Quick Badges */}
              <div className="pt-1">
                <StreamingAvailabilityBadges
                  mediaType={activeKind}
                  tmdbId={currentPick.summary.id}
                  variant="badge-row"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    onWatch(
                      activeKind,
                      currentPick.summary.id,
                      activeKind === 'tv' ? 1 : undefined,
                      activeKind === 'tv' ? 1 : undefined
                    )
                  }
                  className="px-6 py-3 rounded-xl glass-gold font-bold text-sm inline-flex items-center gap-2 whitespace-nowrap cursor-pointer active:scale-[0.98]"
                >
                  <Play className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
                  <span>Watch Now</span>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectDetails(activeKind, currentPick.summary.id)}
                  className="px-5 py-3 rounded-xl glass-cobalt text-[#07080F] font-semibold text-sm inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Details</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void toggleWatchlist({
                      tmdbId: currentPick.summary.id,
                      mediaType: activeKind,
                      title: activeTitle,
                      posterPath: activeItem.poster_path,
                      backdropPath: activeItem.backdrop_path,
                      releaseYear: activeYear,
                      voteAverage: activeItem.vote_average || 0,
                    })
                  }
                  className={`px-4 py-3 rounded-xl text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-all ${
                    activeSaved
                      ? 'glass-cobalt !border-[#F8F7F3]/70 text-[#07080F]'
                      : 'glass-control text-[#F8F7F3]'
                  }`}
                >
                  {activeSaved ? (
                    <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <Bookmark className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{activeSaved ? 'In My List' : 'Add to My List'}</span>
                </button>

                <button
                  type="button"
                  disabled={spinning}
                  onClick={() => void handleSpin(false)}
                  className="px-4 py-3 rounded-xl glass-control text-[#F8F7F3] text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Shuffle className="w-4 h-4 text-[#F8F7F3] shrink-0" aria-hidden="true" />
                  <span>Spin Again</span>
                </button>
              </div>
            </div>
          </div>
        </section>

          {/* Detailed Streaming Availability Card */}
          <StreamingAvailabilityBadges
            mediaType={activeKind}
            tmdbId={currentPick.summary.id}
            variant="card"
          />
        </>
      ) : (
        /* Initial Ready State before first spin */
        <section className="glass-surface rounded-3xl p-8 sm:p-12 text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl glass-cobalt text-[#07080F] flex items-center justify-center mx-auto">
            <Shuffle className="w-7 h-7" aria-hidden="true" />
          </div>
          <div className="space-y-2 max-w-lg mx-auto">
            <h2 className="font-display text-2xl font-bold text-[#F8F7F3]">Ready When You Are</h2>
            <p className="text-sm text-[#A9B0C4] leading-relaxed">
              Click <span className="text-[#F8F7F3] font-semibold">Pick Something Random</span>{' '}
              above for an instant suggestion, or open{' '}
              <span className="text-[#F8F7F3] font-semibold">Advanced</span> to narrow down genres,
              minimum rating, decade, and movie runtime.
            </p>
          </div>
        </section>
      )}

      {/* Session Recent Spins Tray */}
      {recentPicks.length > 1 && (
        <section className="space-y-4">
          <div className="flex items-end justify-between gap-4 border-b border-[#F8F7F3]/10 pb-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#F8F7F3]">Recent Spins</h2>
              <p className="text-xs text-[#A9B0C4]">
                Click any previous spin to preview it again.
              </p>
            </div>
            <span className="text-xs font-mono text-[#A9B0C4] tabular-nums">
              {recentPicks.length} rolled
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            {recentPicks.map((pick) => {
              const title = getMediaTitle(pick.summary);
              const poster = getTmdbPosterUrl(pick.summary.poster_path, 'w342');
              const isSelected =
                currentPick?.mediaType === pick.mediaType &&
                currentPick?.summary.id === pick.summary.id;

              return (
                <button
                  key={`${pick.mediaType}_${pick.summary.id}`}
                  type="button"
                  onClick={() => setCurrentPick(pick)}
                  className={`text-left rounded-2xl overflow-hidden glass-surface-interactive cursor-pointer ${
                    isSelected ? '!border-[#F8F7F3]/80' : ''
                  }`}
                >
                  <div className="aspect-[2/3] bg-black/30">
                    {poster ? (
                      <img
                        src={poster}
                        alt={title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center p-2 text-center text-xs text-[#A9B0C4]">
                        {title}
                      </div>
                    )}
                  </div>
                  <div className="p-2">
                    <p className="text-xs font-semibold text-[#F8F7F3] truncate">{title}</p>
                    <p className="text-[11px] font-mono text-[#A9B0C4] tabular-nums">
                      {pick.mediaType === 'tv' ? 'Series' : 'Movie'} ·{' '}
                      {getMediaYear(pick.summary) || '—'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}
        </>
      )}
    </div>
  );
}
