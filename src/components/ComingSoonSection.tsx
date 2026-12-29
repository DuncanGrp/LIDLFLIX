import { useCallback, useEffect, useMemo, useRef, useState, type TouchEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bookmark,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Film,
  Info,
  Loader2,
  Play,
  Plus,
  RotateCcw,
  Star,
  Tv,
  X,
} from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import {
  ComingSoonDayGroup,
  ComingSoonItem,
  ComingSoonResponse,
  getComingSoonWeek,
  getTitleTrailer,
  getTmdbBackdropUrl,
  getTmdbPosterUrl,
} from '../services/tmdb';
import { MediaKind, TmdbVideo } from '../types/tmdb';

interface ComingSoonSectionProps {
  onSelectDetails: (mediaType: MediaKind, tmdbId: number) => void;
  standalone?: boolean;
}

interface TrailerModalState {
  item: ComingSoonItem;
  video: TmdbVideo | null;
  loading: boolean;
  error: string;
}

const HERO_SLIDE_MS = 8000;

const LONG_DATE_FMT = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const SHORT_DATE_FMT = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const WEEKDAY_SHORT_FMT = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  timeZone: 'UTC',
});
const MONTH_SHORT_FMT = new Intl.DateTimeFormat('en-GB', {
  month: 'short',
  timeZone: 'UTC',
});

function parseIsoDate(isoDate: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate || '');
  if (!match) return null;
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

function getDaysUntil(isoDate: string): number | null {
  const target = parseIsoDate(isoDate);
  if (!target) return null;
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - todayUtc) / 86400000);
}

function getCountdownLabel(isoDate: string): string {
  const days = getDaysUntil(isoDate);
  if (days === null) return '';
  if (days <= 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return `In ${days} days`;
}

function getEpisodeCode(ep: ComingSoonItem['episodeInfo']): string {
  if (!ep) return '';
  return `S${String(ep.seasonNumber).padStart(2, '0')}E${String(ep.episodeNumber).padStart(2, '0')}`;
}

function getTypeLabel(item: ComingSoonItem): string {
  if (item.mediaType === 'movie') return 'Movie';
  const ep = item.episodeInfo;
  if (!ep) return 'TV Show';
  if (ep.isPremiere) return 'Series Premiere';
  if (ep.isSeasonPremiere) return 'Season Premiere';
  return 'New Episode';
}

export function ComingSoonSection({
  onSelectDetails,
  standalone = false,
}: ComingSoonSectionProps) {
  const { isInWatchlist, toggleWatchlist } = useLibrary();

  const [schedule, setSchedule] = useState<ComingSoonResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [selectedDay, setSelectedDay] = useState<string>('all');
  const [mediaFilter, setMediaFilter] = useState<'all' | 'movie' | 'tv'>('all');
  const [failedPosters, setFailedPosters] = useState<Set<string>>(() => new Set());
  const [trailerModal, setTrailerModal] = useState<TrailerModalState | null>(null);
  const [heroIndex, setHeroIndex] = useState(0);
  const heroTouchStartX = useRef<number | null>(null);

  const HeadingTag = standalone ? 'h1' : 'h2';

  const loadSchedule = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await getComingSoonWeek();
      setSchedule(data);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to load upcoming releases right now.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSchedule();
  }, [loadSchedule]);

  useEffect(() => {
    if (!trailerModal) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setTrailerModal(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [trailerModal]);

  const filteredDays = useMemo<ComingSoonDayGroup[]>(() => {
    if (!schedule?.days) return [];
    return schedule.days.map((day) => ({
      ...day,
      items: day.items.filter((item) =>
        mediaFilter === 'all' ? true : item.mediaType === mediaFilter
      ),
    }));
  }, [mediaFilter, schedule]);

  const totalMatchingCount = useMemo(
    () => filteredDays.reduce((sum, day) => sum + day.items.length, 0),
    [filteredDays]
  );

  const visibleDays = useMemo(() => {
    if (selectedDay === 'all') {
      return filteredDays.filter((day) => day.items.length > 0);
    }
    return filteredDays.filter((day) => day.date === selectedDay);
  }, [filteredDays, selectedDay]);

  const heroSlides = useMemo<ComingSoonItem[]>(() => {
    if (!schedule?.days) return [];
    const seen = new Set<string>();
    const pool: ComingSoonItem[] = [];
    for (const day of schedule.days) {
      for (const item of day.items) {
        const key = `${item.mediaType}_${item.tmdbId}`;
        if (seen.has(key)) continue;
        if (!item.backdropPath && !item.posterPath) continue;
        seen.add(key);
        pool.push(item);
      }
    }
    return pool
      .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
      .slice(0, 5);
  }, [schedule]);

  const safeHeroIndex = heroSlides.length > 0 ? heroIndex % heroSlides.length : 0;
  const heroItem = heroSlides[safeHeroIndex] ?? null;

  useEffect(() => {
    if (heroSlides.length <= 1) return;
    const timer = window.setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % heroSlides.length);
    }, HERO_SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [heroSlides.length, heroIndex]);

  const goHeroStep = (dir: -1 | 1) => {
    if (heroSlides.length <= 1) return;
    setHeroIndex((prev) => (prev + dir + heroSlides.length) % heroSlides.length);
  };

  const handleHeroTouchStart = (e: TouchEvent<HTMLElement>) => {
    heroTouchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleHeroTouchEnd = (e: TouchEvent<HTMLElement>) => {
    if (heroTouchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? heroTouchStartX.current;
    const dx = endX - heroTouchStartX.current;
    heroTouchStartX.current = null;
    if (Math.abs(dx) > 48) {
      goHeroStep(dx < 0 ? 1 : -1);
    }
  };

  const handleOpenTrailer = async (item: ComingSoonItem) => {
    setTrailerModal({
      item,
      video: null,
      loading: true,
      error: '',
    });

    try {
      const video = await getTitleTrailer(item.mediaType, item.tmdbId);
      setTrailerModal((prev) => {
        if (
          !prev ||
          prev.item.tmdbId !== item.tmdbId ||
          prev.item.mediaType !== item.mediaType
        ) {
          return prev;
        }
        return {
          ...prev,
          video,
          loading: false,
          error: video ? '' : 'No official trailer is listed for this upcoming release yet.',
        };
      });
    } catch (err) {
      setTrailerModal((prev) => {
        if (
          !prev ||
          prev.item.tmdbId !== item.tmdbId ||
          prev.item.mediaType !== item.mediaType
        ) {
          return prev;
        }
        return {
          ...prev,
          video: null,
          loading: false,
          error: err instanceof Error ? err.message : 'Could not load trailer right now.',
        };
      });
    }
  };

  const handleToggleMyList = (item: ComingSoonItem) => {
    void toggleWatchlist({
      tmdbId: item.tmdbId,
      mediaType: item.mediaType,
      title: item.title,
      posterPath: item.posterPath,
      backdropPath: item.backdropPath,
      releaseYear: item.releaseDate ? item.releaseDate.slice(0, 4) : '',
      voteAverage: item.voteAverage || 0,
    });
  };

  const resetFilters = () => {
    setMediaFilter('all');
    setSelectedDay('all');
  };

  const heroKey = heroItem ? `${heroItem.mediaType}_${heroItem.tmdbId}` : '';
  const heroBackdropUrl = heroItem
    ? getTmdbBackdropUrl(heroItem.backdropPath, 'original') ||
      getTmdbPosterUrl(heroItem.posterPath, 'w780')
    : '';
  const heroSaved = heroItem ? isInWatchlist(heroItem.mediaType, heroItem.tmdbId) : false;
  const heroEpisodeCode = heroItem ? getEpisodeCode(heroItem.episodeInfo) : '';
  const heroReleaseDate = heroItem ? parseIsoDate(heroItem.releaseDate) : null;
  const heroEpisodeName = heroItem?.episodeInfo?.episodeName?.trim() || '';

  return (
    <section
      aria-label="Coming Soon — Week Ahead"
      className="relative w-full pb-16 sm:pb-20"
    >
      {/* Loading Skeleton */}
      {loading && (
        <div aria-busy="true" aria-label="Loading upcoming releases">
          <div className="relative min-h-[440px] sm:min-h-[520px] lg:min-h-[600px] w-full overflow-hidden bg-[#181818]">
            <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-[#1f1f1f] via-[#181818] to-[#141414]" />
            <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-[#141414] to-transparent" />
            <div className="relative z-10 max-w-[1440px] mx-auto w-full px-4 sm:px-8 lg:px-12 h-full min-h-[440px] sm:min-h-[520px] lg:min-h-[600px] flex flex-col justify-end pb-20 gap-4">
              <div className="h-6 w-36 rounded bg-white/10 animate-pulse" />
              <div className="h-12 sm:h-16 w-2/3 max-w-xl rounded bg-white/10 animate-pulse" />
              <div className="h-4 w-64 rounded bg-white/10 animate-pulse" />
              <div className="h-4 w-80 max-w-full rounded bg-white/10 animate-pulse" />
              <div className="flex gap-2.5 pt-2">
                <div className="h-11 w-36 rounded-[4px] bg-white/15 animate-pulse" />
                <div className="h-11 w-32 rounded-[4px] bg-white/10 animate-pulse" />
              </div>
            </div>
          </div>
          <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 -mt-8 relative z-20">
            <div className="rounded-[8px] bg-[#181818] border border-white/10 p-3 flex gap-2 overflow-hidden">
              {Array.from({ length: 7 }).map((_, i) => (
                <div key={i} className="h-[74px] w-24 rounded-[6px] bg-white/[0.06] animate-pulse shrink-0" />
              ))}
            </div>
          </div>
          <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pt-10 space-y-6">
            <div className="h-6 w-48 rounded bg-white/10 animate-pulse" />
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-x-3 gap-y-6 sm:gap-x-4 sm:gap-y-8">
              {Array.from({ length: 10 }).map((_, i) => (
                <div key={i} className="space-y-2">
                  <div className="aspect-[2/3] w-full rounded-[6px] bg-white/[0.06] animate-pulse" />
                  <div className="h-3.5 w-5/6 rounded bg-white/[0.06] animate-pulse" />
                  <div className="h-3 w-3/5 rounded bg-white/[0.06] animate-pulse" />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Error State */}
      {!loading && errorMsg && (
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pt-10">
          <div className="rounded-[8px] bg-[#181818] border border-white/10 p-10 text-center space-y-4 max-w-xl mx-auto">
            <div className="w-12 h-12 rounded-full bg-white/[0.06] flex items-center justify-center mx-auto">
              <Calendar className="w-6 h-6 text-[#B3B3B3]" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#FFFFFF]">
                Schedule unavailable
              </h1>
              <p className="text-sm text-[#B3B3B3]">{errorMsg}</p>
            </div>
            <button
              type="button"
              onClick={() => void loadSchedule()}
              className="px-5 py-2.5 rounded-[4px] bg-[#FFFFFF] hover:bg-[#FFFFFF]/80 text-[#141414] text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Retry Schedule</span>
            </button>
          </div>
        </div>
      )}

      {!loading && !errorMsg && schedule && (
        <>
          {/* Hero Spotlight Billboard */}
          {heroItem && (
            <section
              aria-label="Featured upcoming release"
              onTouchStart={handleHeroTouchStart}
              onTouchEnd={handleHeroTouchEnd}
              className="relative w-full overflow-hidden bg-[#141414]"
            >
              <div className="relative min-h-[520px] sm:min-h-[580px] lg:min-h-[640px] w-full flex items-end">
                <AnimatePresence mode="sync">
                  {heroBackdropUrl && (
                    <motion.img
                      key={heroKey}
                      src={heroBackdropUrl}
                      alt={`${heroItem.title} backdrop`}
                      referrerPolicy="no-referrer"
                      initial={{ opacity: 0, scale: 1.02 }}
                      animate={{ opacity: 1, scale: 1.06 }}
                      exit={{ opacity: 0 }}
                      transition={{
                        opacity: { duration: 0.65, ease: 'easeOut' },
                        scale: { duration: HERO_SLIDE_MS / 1000 + 0.5, ease: 'linear' },
                      }}
                      className="absolute inset-0 w-full h-full object-cover object-center will-change-transform"
                    />
                  )}
                </AnimatePresence>

                {!heroBackdropUrl && (
                  <div
                    className="absolute inset-0 bg-gradient-to-br from-[#2a1215] via-[#181818] to-[#141414]"
                    aria-hidden="true"
                  />
                )}

                {/* Cinema Scrims */}
                <div
                  className="absolute inset-0 bg-gradient-to-r from-[#141414] via-[#141414]/75 sm:via-[#141414]/40 to-transparent pointer-events-none"
                  aria-hidden="true"
                />
                <div
                  className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/70 via-black/20 to-transparent pointer-events-none"
                  aria-hidden="true"
                />
                <div
                  className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-[#141414] via-[#141414]/75 to-transparent pointer-events-none"
                  aria-hidden="true"
                />

                <div className="relative z-10 max-w-[1440px] mx-auto w-full px-4 sm:px-8 lg:px-12 pt-16 pb-20 sm:pb-24 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={heroKey}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                      className="max-w-2xl space-y-4"
                    >
                      {/* Brand Glyph Badge */}
                      <div className="inline-flex items-end gap-2.5">
                        <span
                          className="font-display text-[34px] sm:text-[42px] font-extrabold leading-[0.8] tracking-[-0.05em] text-[#E61E2A] drop-shadow-[0_2px_12px_rgba(230,30,42,0.55)]"
                          aria-hidden="true"
                        >
                          L
                        </span>
                        <span className="pb-0.5 text-[11px] sm:text-xs font-semibold uppercase tracking-[0.45em] text-[#D2D2D2]">
                          Coming Soon
                        </span>
                      </div>

                      <HeadingTag className="font-display text-[2rem] leading-[1.03] sm:text-5xl lg:text-6xl xl:text-[68px] font-extrabold tracking-[-0.03em] text-[#FFFFFF] [text-wrap:balance] drop-shadow-[0_6px_28px_rgba(0,0,0,0.75)]">
                        {heroItem.title}
                      </HeadingTag>

                      {/* Metadata Row */}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs sm:text-sm text-[#D2D2D2] tabular-nums">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[3px] bg-[#E61E2A] text-[#141414] text-[11px] font-bold uppercase tracking-wider">
                          <Calendar className="w-3 h-3" aria-hidden="true" />
                          <span>{getCountdownLabel(heroItem.releaseDate)}</span>
                        </span>
                        {heroReleaseDate && (
                          <span className="font-medium text-[#FFFFFF]">
                            {SHORT_DATE_FMT.format(heroReleaseDate)}
                          </span>
                        )}
                        <span className="px-1.5 py-px border border-[#FFFFFF]/40 rounded-[2px] text-[10px] font-semibold uppercase tracking-wider text-[#D2D2D2]">
                          {getTypeLabel(heroItem)}
                        </span>
                        {heroEpisodeCode && (
                          <span className="px-1.5 py-px border border-[#FFFFFF]/40 rounded-[2px] text-[10px] font-mono font-semibold uppercase tracking-wider text-[#D2D2D2]">
                            {heroEpisodeCode}
                          </span>
                        )}
                        {heroItem.voteAverage > 0 && (
                          <span className="inline-flex items-center gap-1 text-[#FFFFFF] font-semibold">
                            <Star
                              className="w-3.5 h-3.5 fill-[#FFD100] text-[#FFD100]"
                              aria-hidden="true"
                            />
                            <span>{heroItem.voteAverage.toFixed(1)}</span>
                          </span>
                        )}
                      </div>

                      {heroEpisodeName && (
                        <p className="text-sm sm:text-base font-medium text-[#FFFFFF]/90">
                          {heroEpisodeName}
                        </p>
                      )}

                      <p className="text-sm sm:text-base lg:text-[17px] text-[#D2D2D2] leading-relaxed line-clamp-3 max-w-xl [text-shadow:0_2px_10px_rgba(0,0,0,0.6)]">
                        {heroItem.overview ||
                          'Release details, cast info and trailers are available on the title page.'}
                      </p>

                      {/* Action Row */}
                      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
                        <motion.button
                          whileTap={{ scale: 0.96 }}
                          type="button"
                          onClick={() => void handleOpenTrailer(heroItem)}
                          className="px-6 sm:px-7 py-2.5 sm:py-3 rounded-[4px] bg-[#FFFFFF] hover:bg-[#FFFFFF]/80 text-[#141414] font-bold text-sm sm:text-base inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                        >
                          <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current" aria-hidden="true" />
                          <span>Play Trailer</span>
                        </motion.button>

                        <motion.button
                          whileTap={{ scale: 0.96 }}
                          type="button"
                          onClick={() => handleToggleMyList(heroItem)}
                          className="px-5 sm:px-6 py-2.5 sm:py-3 rounded-[4px] bg-[#6D6D6E]/70 hover:bg-[#6D6D6E]/45 backdrop-blur-sm text-[#FFFFFF] font-semibold text-sm sm:text-base inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                        >
                          {heroSaved ? (
                            <Check className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                          ) : (
                            <Plus className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                          )}
                          <span>{heroSaved ? 'In My List' : 'My List'}</span>
                        </motion.button>

                        <motion.button
                          whileTap={{ scale: 0.96 }}
                          type="button"
                          onClick={() => onSelectDetails(heroItem.mediaType, heroItem.tmdbId)}
                          className="px-5 sm:px-6 py-2.5 sm:py-3 rounded-[4px] bg-[#2A2A2A]/80 hover:bg-[#424242]/90 border border-[#FFFFFF]/15 backdrop-blur-sm text-[#D2D2D2] hover:text-[#FFFFFF] font-semibold text-sm sm:text-base inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                        >
                          <Info className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                          <span>More Info</span>
                        </motion.button>
                      </div>
                    </motion.div>
                  </AnimatePresence>

                  {/* Slide Indicators + Paddles */}
                  {heroSlides.length > 1 && (
                    <div className="flex items-center gap-3 self-start lg:self-end shrink-0">
                      <div className="flex items-center gap-1.5">
                        {heroSlides.map((slide, idx) => {
                          const isCurrent = idx === safeHeroIndex;
                          return (
                            <button
                              key={`${slide.mediaType}_${slide.tmdbId}`}
                              type="button"
                              onClick={() => setHeroIndex(idx)}
                              className={`relative h-1.5 rounded-full overflow-hidden transition-all duration-300 cursor-pointer ${
                                isCurrent
                                  ? 'w-9 bg-[#FFFFFF]/25'
                                  : 'w-2.5 bg-[#FFFFFF]/25 hover:bg-[#FFFFFF]/60'
                              }`}
                              aria-label={`Show featured upcoming title ${idx + 1}: ${slide.title}`}
                            >
                              {isCurrent && (
                                <motion.span
                                  key={heroKey}
                                  initial={{ scaleX: 0 }}
                                  animate={{ scaleX: 1 }}
                                  transition={{ duration: HERO_SLIDE_MS / 1000, ease: 'linear' }}
                                  className="absolute inset-0 bg-[#E61E2A] origin-left rounded-full"
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-1.5 ml-1">
                        <button
                          type="button"
                          onClick={() => goHeroStep(-1)}
                          aria-label="Previous featured title"
                          className="w-9 h-9 rounded-full bg-black/45 hover:bg-black/75 text-[#FFFFFF] flex items-center justify-center active:scale-95 transition-colors cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => goHeroStep(1)}
                          aria-label="Next featured title"
                          className="w-9 h-9 rounded-full bg-black/45 hover:bg-black/75 text-[#FFFFFF] flex items-center justify-center active:scale-95 transition-colors cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* Schedule Control Panel: Week Strip + Media Filter */}
          <div
            className={`max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 relative z-20 ${
              heroItem ? '-mt-8 sm:-mt-12' : 'pt-6'
            }`}
          >
            <div className="rounded-[8px] bg-[#181818]/95 backdrop-blur-md border border-[#FFFFFF]/10 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.95)] p-2.5 sm:p-3 space-y-3">
              <div
                className="flex items-stretch gap-2 overflow-x-auto no-scrollbar"
                role="tablist"
                aria-label="Filter upcoming releases by day"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={selectedDay === 'all'}
                  onClick={() => setSelectedDay('all')}
                  className={`group shrink-0 min-w-[92px] px-3.5 py-2.5 rounded-[6px] border text-left transition-colors cursor-pointer ${
                    selectedDay === 'all'
                      ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#141414]'
                      : 'bg-[#FFFFFF]/[0.04] border-[#FFFFFF]/10 text-[#FFFFFF] hover:bg-[#FFFFFF]/[0.1] hover:border-[#FFFFFF]/25'
                  }`}
                >
                  <span
                    className={`flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider leading-none ${
                      selectedDay === 'all'
                        ? 'text-[#E61E2A]'
                        : 'text-[#A3A3A3] group-hover:text-[#FFFFFF]'
                    }`}
                  >
                    <Calendar className="w-3 h-3" aria-hidden="true" />
                    <span>Week Ahead</span>
                  </span>
                  <span className="mt-1.5 block font-display text-lg font-extrabold leading-none whitespace-nowrap">
                    7 Days
                  </span>
                  <span
                    className={`mt-1.5 block text-[10px] font-medium leading-none tabular-nums ${
                      selectedDay === 'all' ? 'text-[#141414]/70' : 'text-[#D2D2D2]'
                    }`}
                  >
                    {totalMatchingCount} {totalMatchingCount === 1 ? 'release' : 'releases'}
                  </span>
                </button>

                {filteredDays.map((day) => {
                  const isSelected = selectedDay === day.date;
                  const count = day.items.length;
                  const parsedDate = parseIsoDate(day.date);
                  const dayNumber = parsedDate ? parsedDate.getUTCDate() : null;
                  const weekdayLabel = parsedDate
                    ? WEEKDAY_SHORT_FMT.format(parsedDate)
                    : day.shortDayLabel;
                  const monthLabel = parsedDate ? MONTH_SHORT_FMT.format(parsedDate) : '';
                  const isSpecialDay = day.dayLabel === 'Today' || day.dayLabel === 'Tomorrow';

                  return (
                    <button
                      key={day.date}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => setSelectedDay(day.date)}
                      className={`group shrink-0 min-w-[92px] px-3.5 py-2.5 rounded-[6px] border text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#141414]'
                          : count === 0
                            ? 'bg-[#FFFFFF]/[0.02] border-[#FFFFFF]/5 text-[#FFFFFF]/50 hover:bg-[#FFFFFF]/[0.06]'
                            : 'bg-[#FFFFFF]/[0.04] border-[#FFFFFF]/10 text-[#FFFFFF] hover:bg-[#FFFFFF]/[0.1] hover:border-[#FFFFFF]/25'
                      }`}
                    >
                      <span
                        className={`block text-[10px] font-bold uppercase tracking-wider leading-none ${
                          isSelected
                            ? 'text-[#E61E2A]'
                            : isSpecialDay
                              ? 'text-[#FFFFFF]'
                              : 'text-[#A3A3A3] group-hover:text-[#FFFFFF]'
                        }`}
                      >
                        {isSpecialDay ? day.dayLabel : weekdayLabel}
                      </span>
                      <span className="mt-1.5 flex items-baseline gap-1.5">
                        <span className="font-display text-lg font-extrabold leading-none tabular-nums">
                          {dayNumber ?? day.formattedDate}
                        </span>
                        <span
                          className={`text-[10px] font-semibold uppercase leading-none ${
                            isSelected ? 'text-[#141414]/70' : 'text-[#A3A3A3]'
                          }`}
                        >
                          {monthLabel}
                        </span>
                      </span>
                      <span
                        className={`mt-1.5 block text-[10px] font-medium leading-none tabular-nums ${
                          isSelected
                            ? 'text-[#141414]/70'
                            : count === 0
                              ? 'text-[#808080]'
                              : 'text-[#D2D2D2]'
                        }`}
                      >
                        {count} {count === 1 ? 'release' : 'releases'}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-0.5">
                <p className="text-xs text-[#A3A3A3]">
                  <span className="font-semibold text-[#FFFFFF]">{totalMatchingCount}</span>{' '}
                  {totalMatchingCount === 1 ? 'release' : 'releases'} scheduled over the next 7 days
                </p>
                <div className="flex items-center gap-0.5 rounded-[4px] bg-[#FFFFFF]/[0.06] p-0.5">
                  {(['all', 'movie', 'tv'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setMediaFilter(tab)}
                      className={`px-3 py-1.5 rounded-[3px] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        mediaFilter === tab
                          ? 'bg-[#FFFFFF] text-[#141414]'
                          : 'text-[#B3B3B3] hover:text-[#FFFFFF]'
                      }`}
                    >
                      {tab === 'all' ? 'All' : tab === 'movie' ? 'Movies' : 'TV Shows'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Schedule Results */}
          <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pt-8 sm:pt-10">
            {visibleDays.length === 0 || (selectedDay === 'all' && totalMatchingCount === 0) ? (
              <div className="rounded-[8px] bg-[#181818] border border-[#FFFFFF]/10 p-10 text-center space-y-4">
                <div className="w-12 h-12 rounded-full bg-[#FFFFFF]/[0.06] flex items-center justify-center mx-auto">
                  <Calendar className="w-6 h-6 text-[#B3B3B3]" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <p className="font-display text-lg font-bold text-[#FFFFFF]">
                    No matching releases found
                  </p>
                  <p className="text-sm text-[#B3B3B3] max-w-md mx-auto">
                    Switch back to All 7 Days or show both Movies and TV Shows to see the full
                    upcoming schedule.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-5 py-2.5 rounded-[4px] bg-[#FFFFFF] hover:bg-[#FFFFFF]/80 text-[#141414] text-sm font-bold whitespace-nowrap cursor-pointer transition-colors"
                >
                  Show Full Week
                </button>
              </div>
            ) : (
              <div className="space-y-12 sm:space-y-16">
                {visibleDays.map((day) => {
                  const parsedDay = parseIsoDate(day.date);
                  const dayNumber = parsedDay ? parsedDay.getUTCDate() : null;
                  const weekdayShort = parsedDay
                    ? WEEKDAY_SHORT_FMT.format(parsedDay)
                    : day.shortDayLabel;
                  const fullDateLabel = parsedDay
                    ? LONG_DATE_FMT.format(parsedDay)
                    : day.formattedDate;

                  return (
                    <section key={day.date} aria-label={`Releases on ${fullDateLabel}`}>
                      {/* Day Group Header */}
                      <div className="flex items-center justify-between gap-4 border-b border-[#FFFFFF]/10 pb-3 mb-5">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex flex-col items-center justify-center w-12 h-12 rounded-[6px] bg-[#181818] border border-[#FFFFFF]/10 shrink-0">
                            <span className="text-[9px] font-bold uppercase tracking-wider text-[#E61E2A] leading-none">
                              {weekdayShort}
                            </span>
                            <span className="font-display text-xl font-extrabold text-[#FFFFFF] leading-tight tabular-nums">
                              {dayNumber ?? '—'}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <h2 className="font-display text-lg sm:text-2xl font-bold text-[#FFFFFF] tracking-tight truncate">
                              {day.dayLabel}
                            </h2>
                            <p className="text-xs sm:text-sm text-[#A3A3A3] truncate">
                              {fullDateLabel}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-medium text-[#A3A3A3] tabular-nums shrink-0">
                          {day.items.length} {day.items.length === 1 ? 'release' : 'releases'}
                        </span>
                      </div>

                      {day.items.length === 0 ? (
                        <div className="rounded-[8px] bg-[#181818] border border-[#FFFFFF]/10 p-8 text-center space-y-3">
                          <Calendar
                            className="w-6 h-6 text-[#808080] mx-auto"
                            aria-hidden="true"
                          />
                          <p className="text-sm text-[#D2D2D2]">
                            No major{' '}
                            {mediaFilter === 'movie'
                              ? 'movie'
                              : mediaFilter === 'tv'
                                ? 'TV'
                                : ''}{' '}
                            premieres listed for {day.dayLabel} ({day.formattedDate}).
                          </p>
                          <button
                            type="button"
                            onClick={() => setSelectedDay('all')}
                            className="px-4 py-2 rounded-[4px] bg-[#FFFFFF] hover:bg-[#FFFFFF]/80 text-[#141414] text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
                          >
                            View All 7 Days
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-x-3 gap-y-6 sm:gap-x-4 sm:gap-y-8">
                          {day.items.map((item) => {
                            const cardKey = `${item.mediaType}_${item.tmdbId}`;
                            const posterUrl = !failedPosters.has(cardKey)
                              ? getTmdbPosterUrl(item.posterPath, 'w342')
                              : '';
                            const saved = isInWatchlist(item.mediaType, item.tmdbId);
                            const ep = item.episodeInfo;
                            const epCode = getEpisodeCode(ep);
                            const epName = ep?.episodeName?.trim() || '';
                            const typeLabel = getTypeLabel(item);
                            const daysUntil = getDaysUntil(item.releaseDate);
                            const countdownLabel = getCountdownLabel(item.releaseDate);
                            const isReleaseToday = daysUntil !== null && daysUntil <= 0;
                            const topBadge =
                              item.mediaType === 'movie'
                                ? 'Movie'
                                : epCode || typeLabel;
                            const metaParts: string[] = [typeLabel];
                            if (item.voteAverage > 0) {
                              metaParts.push(`★ ${item.voteAverage.toFixed(1)}`);
                            }

                            return (
                              <article key={cardKey} className="group relative min-w-0">
                                <div className="relative aspect-[2/3] rounded-[6px] overflow-hidden bg-[#1c1c1c] ring-1 ring-[#FFFFFF]/[0.06] shadow-[0_12px_30px_-18px_rgba(0,0,0,0.95)] transition-transform duration-200 ease-out group-hover:scale-[1.04] group-hover:z-10 will-change-transform">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onSelectDetails(item.mediaType, item.tmdbId)
                                    }
                                    aria-label={`View details for ${item.title}`}
                                    className="w-full h-full block text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFFFFF]"
                                  >
                                    {posterUrl ? (
                                      <img
                                        src={posterUrl}
                                        alt={`${item.title} poster`}
                                        referrerPolicy="no-referrer"
                                        loading="lazy"
                                        draggable={false}
                                        onError={() =>
                                          setFailedPosters((prev) => new Set(prev).add(cardKey))
                                        }
                                        className="w-full h-full object-cover"
                                      />
                                    ) : (
                                      <div className="w-full h-full p-3.5 flex flex-col justify-between bg-gradient-to-br from-[#2a1416] via-[#181818] to-[#141414]">
                                        <div className="flex items-center justify-between text-[11px] font-mono text-[#A3A3A3]">
                                          <span>
                                            {item.releaseDate
                                              ? item.releaseDate.slice(0, 4)
                                              : 'TBA'}
                                          </span>
                                          {item.mediaType === 'tv' ? (
                                            <Tv className="w-4 h-4 text-[#FFFFFF]" aria-hidden="true" />
                                          ) : (
                                            <Film className="w-4 h-4 text-[#FFFFFF]" aria-hidden="true" />
                                          )}
                                        </div>
                                        <h4 className="font-display text-sm font-bold text-[#FFFFFF] line-clamp-3 leading-snug">
                                          {item.title}
                                        </h4>
                                        <div className="h-0.5 w-7 bg-[#E61E2A] rounded-full" aria-hidden="true" />
                                      </div>
                                    )}

                                    <div
                                      className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none"
                                      aria-hidden="true"
                                    />
                                  </button>

                                  {/* Type / Episode Badge */}
                                  <span className="absolute top-2 left-2 z-10 pointer-events-none inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[3px] bg-black/75 backdrop-blur-sm text-[#FFFFFF] text-[10px] font-bold uppercase tracking-wider leading-tight">
                                    {item.mediaType === 'tv' ? (
                                      <Tv className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                                    ) : (
                                      <Film className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                                    )}
                                    <span>{topBadge}</span>
                                  </span>

                                  {/* Countdown Badge */}
                                  {countdownLabel && (
                                    <span
                                      className={`absolute top-2 right-2 z-10 pointer-events-none px-1.5 py-0.5 rounded-[3px] text-[10px] font-bold uppercase tracking-wider leading-tight backdrop-blur-sm ${
                                        isReleaseToday
                                          ? 'bg-[#E61E2A] text-[#141414]'
                                          : 'bg-black/75 text-[#FFFFFF]'
                                      }`}
                                    >
                                      {countdownLabel}
                                    </span>
                                  )}

                                  {/* Hover Quick Actions */}
                                  <div className="absolute inset-x-2.5 bottom-2.5 z-10 flex items-center justify-between gap-2 transition-opacity duration-150 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100">
                                    <button
                                      type="button"
                                      onClick={() => void handleOpenTrailer(item)}
                                      className="w-9 h-9 rounded-full bg-[#FFFFFF] hover:bg-[#FFFFFF]/80 text-[#141414] flex items-center justify-center cursor-pointer active:scale-95 transition-colors"
                                      aria-label={`Play trailer for ${item.title}`}
                                      title={`Play trailer for ${item.title}`}
                                    >
                                      <Play
                                        className="w-4 h-4 fill-current ml-0.5"
                                        aria-hidden="true"
                                      />
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => handleToggleMyList(item)}
                                      className={`w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer active:scale-95 transition-colors backdrop-blur-sm ${
                                        saved
                                          ? 'bg-[#FFFFFF] text-[#141414] border-[#FFFFFF]'
                                          : 'bg-[#141414]/80 text-[#FFFFFF] border-[#FFFFFF]/50 hover:border-[#FFFFFF]'
                                      }`}
                                      aria-label={
                                        saved
                                          ? `Remove ${item.title} from My List`
                                          : `Add ${item.title} to My List`
                                      }
                                      title={saved ? 'In My List' : 'Add to My List'}
                                    >
                                      {saved ? (
                                        <Check className="w-4 h-4" aria-hidden="true" />
                                      ) : (
                                        <Bookmark className="w-4 h-4" aria-hidden="true" />
                                      )}
                                    </button>
                                  </div>
                                </div>

                                {/* Card Metadata */}
                                <div className="mt-2 px-0.5 space-y-0.5 min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => onSelectDetails(item.mediaType, item.tmdbId)}
                                    className="font-sans text-[13px] sm:text-sm font-medium text-[#FFFFFF] hover:text-[#D2D2D2] truncate block w-full text-left cursor-pointer transition-colors"
                                  >
                                    {item.title}
                                  </button>
                                  <p className="text-[11px] sm:text-xs font-sans text-[#A3A3A3] tabular-nums truncate">
                                    {metaParts.join(' · ')}
                                  </p>
                                  {epName && (
                                    <p className="text-[11px] font-sans text-[#808080] truncate">
                                      {epName}
                                    </p>
                                  )}
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            )}
          </div>

          {/* Trailer Modal */}
          <AnimatePresence>
            {trailerModal && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
                role="dialog"
                aria-modal="true"
                aria-label={`${trailerModal.item.title} Trailer`}
                onClick={() => setTrailerModal(null)}
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.97, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98, y: 6 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="relative w-full max-w-5xl max-h-[92vh] flex flex-col bg-[#181818] rounded-[8px] overflow-hidden border border-[#FFFFFF]/10 shadow-[0_32px_90px_-24px_rgba(0,0,0,0.98)]"
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Player Area */}
                  <div className="relative aspect-video bg-black shrink-0">
                    <button
                      type="button"
                      onClick={() => setTrailerModal(null)}
                      className="absolute top-3 right-3 z-20 w-9 h-9 rounded-full bg-black/70 hover:bg-black text-[#FFFFFF] flex items-center justify-center cursor-pointer transition-colors"
                      aria-label="Close trailer"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>

                    {trailerModal.loading ? (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-3 text-[#D2D2D2]">
                        <Loader2 className="w-8 h-8 animate-spin text-[#FFFFFF]" aria-hidden="true" />
                        <p className="text-xs sm:text-sm font-medium">Loading official trailer...</p>
                      </div>
                    ) : trailerModal.video ? (
                      <iframe
                        src={`https://www.youtube.com/embed/${trailerModal.video.key}?autoplay=1&rel=0`}
                        title={trailerModal.video.name || `${trailerModal.item.title} Trailer`}
                        className="w-full h-full border-0"
                        allow="autoplay; encrypted-media; fullscreen"
                        allowFullScreen
                      />
                    ) : (
                      <div className="w-full h-full relative flex flex-col items-center justify-center p-6 text-center">
                        {trailerModal.item.backdropPath && (
                          <img
                            src={getTmdbBackdropUrl(trailerModal.item.backdropPath, 'w780')}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="absolute inset-0 w-full h-full object-cover opacity-25"
                          />
                        )}
                        <div className="relative z-10 max-w-md space-y-3">
                          <div className="w-12 h-12 rounded-full bg-[#FFFFFF]/10 flex items-center justify-center mx-auto">
                            <Calendar className="w-6 h-6 text-[#FFFFFF]" aria-hidden="true" />
                          </div>
                          <p className="font-display text-lg font-bold text-[#FFFFFF]">
                            Trailer Coming Soon
                          </p>
                          <p className="text-xs sm:text-sm text-[#D2D2D2]">
                            {trailerModal.error}
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              const { mediaType, tmdbId } = trailerModal.item;
                              setTrailerModal(null);
                              onSelectDetails(mediaType, tmdbId);
                            }}
                            className="px-5 py-2.5 rounded-[4px] bg-[#FFFFFF] hover:bg-[#FFFFFF]/80 text-[#141414] text-sm font-bold cursor-pointer transition-colors"
                          >
                            Open Title Details
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Info + Actions */}
                  <div className="p-4 sm:p-6 space-y-4 overflow-y-auto border-t border-[#FFFFFF]/[0.06]">
                    <div className="space-y-1.5 min-w-0">
                      <h3 className="font-display text-xl sm:text-2xl font-bold text-[#FFFFFF] leading-tight">
                        {trailerModal.item.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs sm:text-sm text-[#B3B3B3] tabular-nums">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[3px] bg-[#E61E2A] text-[#141414] text-[11px] font-bold uppercase tracking-wider">
                          <Calendar className="w-3 h-3" aria-hidden="true" />
                          <span>{getCountdownLabel(trailerModal.item.releaseDate)}</span>
                        </span>
                        {(() => {
                          const parsed = parseIsoDate(trailerModal.item.releaseDate);
                          return parsed ? (
                            <span className="font-medium text-[#FFFFFF]">
                              {SHORT_DATE_FMT.format(parsed)}
                            </span>
                          ) : null;
                        })()}
                        <span className="inline-flex items-center gap-1.5">
                          {trailerModal.item.mediaType === 'tv' ? (
                            <Tv className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <Film className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>{getTypeLabel(trailerModal.item)}</span>
                        </span>
                        {trailerModal.item.episodeInfo && (
                          <span className="font-mono text-[#D2D2D2]">
                            {getEpisodeCode(trailerModal.item.episodeInfo)}
                          </span>
                        )}
                        {trailerModal.item.episodeInfo?.episodeName ? (
                          <span className="text-[#D2D2D2] truncate max-w-[240px]">
                            {trailerModal.item.episodeInfo.episodeName}
                          </span>
                        ) : null}
                        {trailerModal.item.voteAverage > 0 && (
                          <span className="inline-flex items-center gap-1 text-[#FFFFFF] font-semibold">
                            <Star
                              className="w-3.5 h-3.5 fill-[#FFD100] text-[#FFD100]"
                              aria-hidden="true"
                            />
                            <span>{trailerModal.item.voteAverage.toFixed(1)}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {trailerModal.item.overview && (
                      <p className="text-sm text-[#D2D2D2] leading-relaxed line-clamp-3 max-w-3xl">
                        {trailerModal.item.overview}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          const { mediaType, tmdbId } = trailerModal.item;
                          setTrailerModal(null);
                          onSelectDetails(mediaType, tmdbId);
                        }}
                        className="px-5 py-2.5 rounded-[4px] bg-[#FFFFFF] hover:bg-[#FFFFFF]/80 text-[#141414] text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                      >
                        <Info className="w-4 h-4" aria-hidden="true" />
                        <span>View Details</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleMyList(trailerModal.item)}
                        className={`px-5 py-2.5 rounded-[4px] text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                          isInWatchlist(
                            trailerModal.item.mediaType,
                            trailerModal.item.tmdbId
                          )
                            ? 'bg-[#FFFFFF]/20 border border-[#FFFFFF]/40 text-[#FFFFFF]'
                            : 'bg-[#6D6D6E]/70 hover:bg-[#6D6D6E]/45 text-[#FFFFFF]'
                        }`}
                      >
                        {isInWatchlist(
                          trailerModal.item.mediaType,
                          trailerModal.item.tmdbId
                        ) ? (
                          <Check className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Plus className="w-4 h-4" aria-hidden="true" />
                        )}
                        <span>
                          {isInWatchlist(
                            trailerModal.item.mediaType,
                            trailerModal.item.tmdbId
                          )
                            ? 'In My List'
                            : 'My List'}
                        </span>
                      </button>
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}
    </section>
  );
}
