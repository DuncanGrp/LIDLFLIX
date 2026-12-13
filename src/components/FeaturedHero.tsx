import { useEffect, useState } from 'react';
import { Bookmark, Check, Info, Play, Shuffle } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import {
  getMediaTitle,
  getMediaYear,
  getTmdbBackdropUrl,
  inferMediaKind,
} from '../services/tmdb';
import { MediaKind, TmdbMediaSummary } from '../types/tmdb';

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
    }, 9000);
    return () => window.clearInterval(timer);
  }, [featuredList.length]);

  const active = featuredList[activeIndex] ?? items[0];
  if (!active) return null;

  const kind = inferMediaKind(active, 'movie');
  const title = getMediaTitle(active);
  const year = getMediaYear(active);
  const backdropUrl = getTmdbBackdropUrl(active.backdrop_path, 'w1280');
  const rating = active.vote_average > 0 ? active.vote_average.toFixed(1) : 'NR';
  const saved = isInWatchlist(kind, active.id);

  return (
    <section className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 pt-6 pb-8">
      <div className="relative rounded-2xl overflow-hidden bg-[#0F1420] border border-white/10 min-h-[420px] lg:min-h-[500px] flex items-end">
        {backdropUrl && (
          <img
            src={backdropUrl}
            alt={`${title} backdrop`}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
        )}

        {/* Measured Contrast Scrims */}
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#07090F] via-[#07090F]/80 to-transparent"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#07090F] via-[#07090F]/30 to-transparent"
          aria-hidden="true"
        />

        <div className="relative z-10 w-full p-6 sm:p-10 lg:p-12 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#CBD5E1] tabular-nums">
              <span className="text-[#FFF000] font-semibold">Featured Movies</span>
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
            </div>

            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white [text-wrap:balance] leading-[1.08]">
              {title}
            </h1>

            <p className="text-sm sm:text-base text-[#CBD5E1] leading-relaxed line-clamp-3">
              {active.overview || 'Stream now on Lidlflix.'}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onWatch(kind, active.id)}
                className="px-6 py-3 rounded-lg bg-[#FFF000] hover:brightness-95 text-[#07090F] font-bold text-sm inline-flex items-center gap-2 cursor-pointer transition-transform active:scale-[0.98]"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>Watch Now</span>
              </button>

              <button
                type="button"
                onClick={() => onSelectDetails(kind, active.id)}
                className="px-5 py-3 rounded-lg bg-[#0050AA] hover:bg-[#0060CC] text-white font-semibold text-sm inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Info className="w-4 h-4" aria-hidden="true" />
                <span>Details</span>
              </button>

              <button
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
                className={`px-4 py-3 rounded-lg border text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition-colors ${
                  saved
                    ? 'bg-[#0F1420] border-[#FFF000] text-[#FFF000]'
                    : 'bg-[#07090F]/75 border-white/20 hover:border-white/40 text-white'
                }`}
              >
                {saved ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                <span>{saved ? 'In My List' : 'Add to My List'}</span>
              </button>

              {onOpenSurprise && (
                <button
                  type="button"
                  onClick={onOpenSurprise}
                  className="px-4 py-3 rounded-lg bg-[#07090F]/75 border border-white/20 hover:border-[#FFF000] text-white text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <Shuffle className="w-4 h-4 text-[#FFF000]" aria-hidden="true" />
                  <span>Surprise Me</span>
                </button>
              )}
            </div>
          </div>

          {/* Slide switcher */}
          {featuredList.length > 1 && (
            <div className="flex items-center gap-2 self-start lg:self-end">
              {featuredList.map((f, idx) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === activeIndex ? 'w-8 bg-[#FFF000]' : 'w-3 bg-white/30 hover:bg-white/60'
                  }`}
                  aria-label={`Show featured movie ${idx + 1}: ${getMediaTitle(f)}`}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
