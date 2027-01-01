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
      className="relative w-full overflow-hidden bg-[#07080F] border-b border-[#F8F7F3]/[0.06]"
    >
      <div className="relative min-h-[72vh] sm:min-h-[80vh] lg:min-h-[88vh] max-h-[900px] w-full flex items-end">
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

        {/* Netflix Billboard Scrims */}
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#07080F] via-[#07080F]/70 sm:via-[#07080F]/35 to-transparent pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-black/80 via-black/25 to-transparent pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute inset-x-0 bottom-0 h-48 sm:h-64 bg-gradient-to-t from-[#07080F] via-[#07080F]/70 to-transparent pointer-events-none"
          aria-hidden="true"
        />

        {/* Billboard Content */}
        <div className="relative z-10 max-w-[1440px] mx-auto w-full px-4 sm:px-8 lg:px-12 pt-24 pb-32 sm:pb-40 lg:pb-48 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={slideKey}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-xl lg:max-w-2xl space-y-4"
            >
              {/* Editorial Eyebrow Pill */}
              <div className="inline-flex items-center gap-2 rounded-full border border-[#F8F7F3]/15 bg-[#07080F]/45 px-3.5 py-1.5 backdrop-blur-md">
                <span
                  className="h-2 w-2 rounded-full bg-gradient-to-r from-[#FF3B4E] to-[#FF8A3D] shadow-[0_0_12px_rgba(255,59,78,0.8)]"
                  aria-hidden="true"
                />
                <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.28em] text-[#F8F7F3]">
                  Featured {kind === 'tv' ? 'Series' : 'Film'}
                </span>
              </div>

              {/* Billboard Headline */}
              <h1 className="font-display text-[2.15rem] leading-[0.98] sm:text-6xl lg:text-7xl xl:text-[78px] font-extrabold tracking-[-0.045em] text-[#F8F7F3] [text-wrap:balance] drop-shadow-[0_8px_34px_rgba(0,0,0,0.8)]">
                {title}
              </h1>

              {/* Metadata Row */}
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-[13px] text-[#CDD2E1] tabular-nums">
                {rating && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#FFC857]/30 bg-[#FFC857]/15 px-2.5 py-1 text-[#FFC857] font-bold">
                    <Star className="w-3.5 h-3.5 fill-[#FFC857] text-[#FFC857]" aria-hidden="true" />
                    <span>{rating}</span>
                  </span>
                )}
                {year && (
                  <span className="rounded-full border border-[#F8F7F3]/12 bg-[#07080F]/45 px-2.5 py-1 backdrop-blur-md">{year}</span>
                )}
                <span className="rounded-full border border-[#F8F7F3]/12 bg-[#07080F]/45 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] backdrop-blur-md">
                  {kind === 'tv' ? 'Series' : 'Movie'}
                </span>
                {activeQuality && (
                  <span className="rounded-full border border-[#F8F7F3]/12 bg-[#07080F]/45 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] backdrop-blur-md">
                    {activeQuality === 'HD' ? 'Full HD' : activeQuality}
                  </span>
                )}
                <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#F8F7F3]/60">LIDLFLIX</span>
              </div>

              {/* Concise Synopsis */}
              <p className="text-sm sm:text-base lg:text-[17px] text-[#CDD2E1] leading-relaxed line-clamp-3 max-w-xl [text-shadow:0_2px_12px_rgba(0,0,0,0.65)]">
                {active.overview || 'Stream in crisp HD quality on LIDLFLIX.'}
              </p>

              {/* Action Row */}
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={() => onWatch(kind, active.id)}
                  className="px-6 sm:px-7 py-2.5 sm:py-3 rounded-full bg-[#F8F7F3] hover:bg-white text-[#07080F] font-bold text-sm sm:text-base inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-all shadow-[0_12px_34px_-14px_rgba(248,247,243,0.5)] hover:shadow-[0_16px_40px_-12px_rgba(248,247,243,0.55)]"
                >
                  <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current" aria-hidden="true" />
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
                  className="px-5 sm:px-6 py-2.5 sm:py-3 rounded-full lidl-red-outline-btn font-semibold text-sm sm:text-base inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {saved ? (
                    <Check className="w-4 h-4 sm:w-5 sm:h-5 text-[#F8F7F3]" aria-hidden="true" />
                  ) : (
                    <Plus className="w-4 h-4 sm:w-5 sm:h-5 text-[#F8F7F3]" aria-hidden="true" />
                  )}
                  <span>{saved ? 'In My List' : 'My List'}</span>
                </motion.button>

                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={() => onSelectDetails(kind, active.id)}
                  className="px-5 sm:px-6 py-2.5 sm:py-3 rounded-full lidl-outline-btn font-semibold text-sm sm:text-base inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Info className="w-4 h-4 sm:w-5 sm:h-5 text-[#CDD2E1]" aria-hidden="true" />
                  <span>More Info</span>
                </motion.button>
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Slide Indicators + Paddles */}
          {featuredList.length > 1 && (
            <div className="flex items-center gap-3 self-start lg:self-end rounded-full border border-[#F8F7F3]/10 bg-[#07080F]/45 px-3.5 py-2 backdrop-blur-md">
              <div className="flex items-center gap-1.5">
                {featuredList.map((f, idx) => {
                  const isCurrent = idx === safeIndex;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      className={`relative h-1.5 rounded-full overflow-hidden transition-all duration-300 cursor-pointer ${
                        isCurrent ? 'w-9 bg-[#F8F7F3]/20' : 'w-2.5 bg-[#F8F7F3]/25 hover:bg-[#F8F7F3]/60'
                      }`}
                      aria-label={`Show featured title ${idx + 1}: ${getMediaTitle(f)}`}
                    >
                      {isCurrent && (
                        <motion.span
                          key={slideKey}
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={{ duration: HERO_SLIDE_MS / 1000, ease: 'linear' }}
                          className="absolute inset-0 bg-gradient-to-r from-[#FF3B4E] to-[#FF8A3D] origin-left rounded-full"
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
                  className="w-8 h-8 rounded-full bg-[#F8F7F3]/10 hover:bg-[#F8F7F3]/20 text-[#F8F7F3] flex items-center justify-center active:scale-95 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => goStep(1)}
                  aria-label="Next featured title"
                  className="w-8 h-8 rounded-full bg-[#F8F7F3]/10 hover:bg-[#F8F7F3]/20 text-[#F8F7F3] flex items-center justify-center active:scale-95 transition-colors cursor-pointer"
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
