import { type TouchEvent, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronLeft, ChevronRight, Info, Play, Plus, Star } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { useMediaQuality } from '../hooks/useMediaQuality';
import {
  getMediaTitle,
  getMediaYear,
  getTmdbBackdropUrl,
  inferMediaKind,
} from '../services/tmdb';
import { MediaKind, TmdbMediaSummary } from '../types/tmdb';

const HERO_SLIDE_MS = 9000;

interface FeaturedHeroProps {
  items: TmdbMediaSummary[];
  onWatch: (mediaType: MediaKind, tmdbId: number) => void;
  onSelectDetails: (mediaType: MediaKind, tmdbId: number) => void;
  onOpenSurprise?: () => void;
}

export function FeaturedHero({ items, onWatch, onSelectDetails }: FeaturedHeroProps) {
  const { isInWatchlist, toggleWatchlist, getHistoryEntry } = useLibrary();
  const featuredList = items.filter((m) => Boolean(m.backdrop_path)).slice(0, 5);
  const [activeIndex, setActiveIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (featuredList.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % featuredList.length);
    }, HERO_SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [activeIndex, featuredList.length]);

  const safeIndex = featuredList.length > 0 ? activeIndex % featuredList.length : 0;
  const active = featuredList[safeIndex] ?? items[0];
  const activeKind = active ? inferMediaKind(active, 'movie') : 'movie';
  const activeReleaseDate = active
    ? activeKind === 'tv'
      ? active.first_air_date
      : active.release_date
    : null;
  const activeQuality = useMediaQuality(activeKind, active?.id ?? null, activeReleaseDate, {
    isCustom: Boolean(active?.customId),
  });
  if (!active) return null;

  const goStep = (dir: -1 | 1) => {
    if (featuredList.length <= 1) return;
    setActiveIndex((prev) => (prev + dir + featuredList.length) % featuredList.length);
  };

  const handleTouchStart = (e: TouchEvent<HTMLElement>) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: TouchEvent<HTMLElement>) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const dx = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) > 48) {
      goStep(dx < 0 ? 1 : -1);
    }
  };

  const kind = activeKind;
  const title = getMediaTitle(active);
  const year = getMediaYear(active);
  const backdropUrl = getTmdbBackdropUrl(active.backdrop_path, 'original');
  const rating = active.vote_average > 0 ? active.vote_average.toFixed(1) : null;
  const saved = isInWatchlist(kind, active.id);
  const historyEntry = getHistoryEntry(kind, active.id);
  const slideKey = `${kind}_${active.id}`;

  const playLabel =
    kind === 'tv' && historyEntry && historyEntry.seasonNumber > 0
      ? `Resume S${historyEntry.seasonNumber} · E${historyEntry.episodeNumber}`
      : kind === 'tv'
        ? 'Watch S1 · E1'
        : historyEntry && historyEntry.progressSeconds > 30 && !historyEntry.completed
          ? 'Resume Film'
          : 'Watch Now';

  return (
    <section
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative w-full overflow-hidden bg-[#090B10]"
    >
      <div className="relative min-h-[400px] sm:min-h-[455px] lg:min-h-[510px] w-full flex items-end lg:items-center">
        {/* Full-Bleed Backdrop */}
        <AnimatePresence mode="sync">
          {backdropUrl && (
            <motion.img
              key={slideKey}
              src={backdropUrl}
              alt={`${title} backdrop`}
              referrerPolicy="no-referrer"
              initial={{ opacity: 0, scale: 1.02 }}
              animate={{ opacity: 1, scale: 1.06 }}
              exit={{ opacity: 0 }}
              transition={{
                opacity: { duration: 0.65, ease: 'easeOut' },
                scale: { duration: HERO_SLIDE_MS / 1000 + 0.5, ease: 'linear' },
              }}
              className="absolute inset-0 w-full h-full object-cover object-center lg:object-[72%_center] will-change-transform"
            />
          )}
        </AnimatePresence>

        {/* Clean Modern Carbon Contrast Scrims */}
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#090B10] via-[#090B10]/85 sm:via-[#090B10]/68 to-transparent pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#090B10] via-[#090B10]/30 to-[#090B10]/20 pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#090B10] via-[#090B10]/88 to-transparent pointer-events-none"
          aria-hidden="true"
        />

        {/* Hero Editorial Content */}
        <div className="relative z-10 max-w-[1440px] mx-auto w-full px-5 sm:px-6 lg:px-10 pt-10 pb-14 sm:pt-12 sm:pb-16 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={slideKey}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-xl lg:max-w-2xl space-y-3.5"
            >
              {/* Clean Brand Kicker */}
              <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.18em] text-[#9CA3AF]">
                <span className="font-bold text-[#F8FAFC]">
                  LIDL<span className="text-[#E61E2A]">FLIX</span>
                </span>
                <span className="text-white/25" aria-hidden="true">·</span>
                <span>{kind === 'tv' ? 'Featured Series' : 'Featured Film'}</span>
              </div>

              {/* Clean Geometric Headline */}
              <h1 className="font-display text-3xl sm:text-5xl lg:text-[56px] font-extrabold tracking-[-0.03em] text-[#F8FAFC] [text-wrap:balance] leading-[1.03] drop-shadow-[0_6px_28px_rgba(0,0,0,0.75)]">
                {title}
              </h1>

              {/* Concise Synopsis */}
              <p className="text-sm sm:text-[15px] text-[#CBD5E1] leading-relaxed line-clamp-2 max-w-xl">
                {active.overview || 'Stream in crisp HD quality on LIDLFLIX.'}
              </p>

              {/* Clean Unboxed Dot-Separated Metadata Row */}
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-[13px] font-mono text-[#CBD5E1] tabular-nums">
                {year && <span className="text-[#F8FAFC]">{year}</span>}
                {year && <span className="text-white/25" aria-hidden="true">·</span>}
                <span>{kind === 'tv' ? 'Series' : 'Movie'}</span>
                {activeQuality && (
                  <>
                    <span className="text-white/25" aria-hidden="true">·</span>
                    <span className="text-[#F8FAFC] uppercase tracking-wider">
                      {activeQuality === 'HD' ? 'Full HD' : activeQuality}
                    </span>
                  </>
                )}
                {rating && (
                  <>
                    <span className="text-white/25" aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-[#FFD100] font-semibold">
                      <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      <span>{rating}</span>
                    </span>
                  </>
                )}
              </div>

              {/* Clean Modern Action Row */}
              <div className="flex flex-wrap items-center gap-2.5 pt-1.5">
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={() => onWatch(kind, active.id)}
                  className="px-6 py-2.5 sm:py-3 rounded-full glass-gold font-extrabold text-sm inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>{playLabel}</span>
                </motion.button>

                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={() =>
                    void toggleWatchlist({
                      tmdbId: active.id,
                      mediaType: kind,
                      title,
                      posterPath: active.poster_path,
                      backdropPath: active.backdrop_path,
                      releaseYear: year,
                      voteAverage: active.vote_average || 0,
                    })
                  }
                  className="px-5 py-2.5 sm:py-3 rounded-full lidl-red-outline-btn font-semibold text-sm inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {saved ? (
                    <Check className="w-4 h-4 text-[#FFD100]" aria-hidden="true" />
                  ) : (
                    <Plus className="w-4 h-4 text-[#FFD100]" aria-hidden="true" />
                  )}
                  <span>{saved ? 'In My List' : 'My List'}</span>
                </motion.button>

                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={() => onSelectDetails(kind, active.id)}
                  className="px-5 py-2.5 sm:py-3 rounded-full lidl-outline-btn font-semibold text-sm inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Info className="w-4 h-4 text-[#9CA3AF]" aria-hidden="true" />
                  <span>Details</span>
                </motion.button>
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Flick Controls + Progress Indicators */}
          {featuredList.length > 1 && (
            <div className="flex items-center gap-3 self-start lg:self-end">
              <div className="flex items-center gap-1.5">
                {featuredList.map((f, idx) => {
                  const isCurrent = idx === safeIndex;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      className={`relative h-1.5 rounded-full overflow-hidden transition-all duration-300 cursor-pointer ${
                        isCurrent ? 'w-10 bg-white/20' : 'w-2.5 bg-white/20 hover:bg-white/50'
                      }`}
                      aria-label={`Show featured title ${idx + 1}: ${getMediaTitle(f)}`}
                    >
                      {isCurrent && (
                        <motion.span
                          key={slideKey}
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={{ duration: HERO_SLIDE_MS / 1000, ease: 'linear' }}
                          className="absolute inset-0 bg-[#FFD100] origin-left rounded-full"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5 ml-1">
                <button
                  type="button"
                  onClick={() => goStep(-1)}
                  aria-label="Previous featured title"
                  className="w-9 h-9 rounded-full bg-[#11141C]/85 border border-white/[0.12] text-[#CBD5E1] hover:text-white hover:border-[#FFD100] flex items-center justify-center backdrop-blur-md active:scale-95 transition-all cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => goStep(1)}
                  aria-label="Next featured title"
                  className="w-9 h-9 rounded-full bg-[#11141C]/85 border border-white/[0.12] text-[#CBD5E1] hover:text-white hover:border-[#FFD100] flex items-center justify-center backdrop-blur-md active:scale-95 transition-all cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
