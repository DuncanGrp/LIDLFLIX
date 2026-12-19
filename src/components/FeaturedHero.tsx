import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bookmark, Check, Info, Play, Shuffle } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { useMediaQuality } from '../hooks/useMediaQuality';
import { QualityBadge } from './QualityBadge';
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

export function FeaturedHero({ items, onWatch, onSelectDetails, onOpenSurprise }: FeaturedHeroProps) {
  const { isInWatchlist, toggleWatchlist } = useLibrary();
  const featuredList = items.filter((m) => Boolean(m.backdrop_path)).slice(0, 5);
  const [activeIndex, setActiveIndex] = useState(0);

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

  const kind = activeKind;
  const title = getMediaTitle(active);
  const year = getMediaYear(active);
  const backdropUrl = getTmdbBackdropUrl(active.backdrop_path, 'w1280');
  const rating = active.vote_average > 0 ? active.vote_average.toFixed(1) : 'NR';
  const saved = isInWatchlist(kind, active.id);
  const slideKey = `${kind}_${active.id}`;

  return (
    <section className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 pt-6 pb-8">
      <div className="relative rounded-3xl overflow-hidden glass-surface min-h-[420px] lg:min-h-[500px] flex items-end shadow-2xl">
        <AnimatePresence mode="sync">
          {backdropUrl && (
            <motion.img
              key={slideKey}
              src={backdropUrl}
              alt={`${title} backdrop`}
              referrerPolicy="no-referrer"
              initial={{ opacity: 0, scale: 1.04 }}
              animate={{ opacity: 1, scale: 1.08 }}
              exit={{ opacity: 0 }}
              transition={{
                opacity: { duration: 0.7, ease: 'easeOut' },
                scale: { duration: HERO_SLIDE_MS / 1000 + 0.6, ease: 'linear' },
              }}
              className="absolute inset-0 w-full h-full object-cover object-center will-change-transform"
            />
          )}
        </AnimatePresence>

        {/* Measured Contrast Scrims */}
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#07090F] via-[#07090F]/80 to-transparent pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#07090F] via-[#07090F]/30 to-transparent pointer-events-none"
          aria-hidden="true"
        />

        <div className="relative z-10 w-full p-6 sm:p-10 lg:p-12 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={slideKey}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-2xl space-y-4"
            >
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#CBD5E1] tabular-nums">
                <span className="text-[#FFF000] font-semibold">Featured</span>
                <span aria-hidden="true">·</span>
                <span>{kind === 'tv' ? 'TV Series' : 'Movie'}</span>
                {year && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{year}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>★ {rating}</span>
                {activeQuality && (
                  <>
                    <span aria-hidden="true">·</span>
                    <QualityBadge quality={activeQuality} variant="inline" />
                  </>
                )}
              </div>

              <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white [text-wrap:balance] leading-[1.08] drop-shadow-sm">
                {title}
              </h1>

              <p className="text-sm sm:text-base text-[#CBD5E1] leading-relaxed line-clamp-3">
                {active.overview || 'Stream now on Lidlflix.'}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={() => onWatch(kind, active.id)}
                  className="px-6 py-3 rounded-xl glass-gold font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>Watch Now</span>
                </motion.button>

                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={() => onSelectDetails(kind, active.id)}
                  className="px-5 py-3 rounded-xl glass-cobalt text-white font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <Info className="w-4 h-4" aria-hidden="true" />
                  <span>Details</span>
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
                  className={`px-4 py-3 rounded-xl text-sm font-medium inline-flex items-center gap-2 cursor-pointer ${
                    saved
                      ? 'glass-elevated border-[#FFF000] text-[#FFF000]'
                      : 'glass-control text-white'
                  }`}
                >
                  {saved ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                  <span>{saved ? 'In My List' : 'Add to My List'}</span>
                </motion.button>

                {onOpenSurprise && (
                  <motion.button
                    whileTap={{ scale: 0.96 }}
                    type="button"
                    onClick={onOpenSurprise}
                    className="px-4 py-3 rounded-xl glass-control hover:border-[#FFF000] text-white text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                  >
                    <Shuffle className="w-4 h-4 text-[#FFF000]" aria-hidden="true" />
                    <span>Surprise Me</span>
                  </motion.button>
                )}
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Animated slide switcher with timed progress indicator */}
          {featuredList.length > 1 && (
            <div className="flex items-center gap-2 self-start lg:self-end">
              {featuredList.map((f, idx) => {
                const isCurrent = idx === safeIndex;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className={`relative h-1.5 rounded-full overflow-hidden transition-all duration-300 cursor-pointer ${
                      isCurrent ? 'w-10 bg-white/25' : 'w-3 bg-white/30 hover:bg-white/60'
                    }`}
                    aria-label={`Show featured title ${idx + 1}: ${getMediaTitle(f)}`}
                  >
                    {isCurrent && (
                      <motion.span
                        key={slideKey}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{ duration: HERO_SLIDE_MS / 1000, ease: 'linear' }}
                        className="absolute inset-0 bg-[#FFF000] origin-left rounded-full"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
