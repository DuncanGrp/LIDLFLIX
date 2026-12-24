import { useState } from 'react';
import { Play } from 'lucide-react';
import {
  getMediaTitle,
  getMediaYear,
  getTmdbBackdropUrl,
  getTmdbPosterUrl,
  inferMediaKind,
} from '../services/tmdb';
import { MediaKind, TmdbMediaSummary } from '../types/tmdb';
import { FlickRail } from './FlickRail';

interface TopTenCarouselProps {
  title?: string;
  items: TmdbMediaSummary[];
  onSelectDetails: (mediaType: MediaKind, tmdbId: number) => void;
  onQuickWatch: (mediaType: MediaKind, tmdbId: number) => void;
}

export function TopTenCarousel({
  title = 'Top 10 Today',
  items,
  onSelectDetails,
  onQuickWatch,
}: TopTenCarouselProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const topItems = items.filter((item) => item.media_type !== 'person').slice(0, 10);
  if (topItems.length === 0) return null;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-display text-lg sm:text-[21px] font-bold tracking-[-0.02em] text-[#F8FAFC]">
          {title}
        </h2>
      </div>

      <FlickRail ariaLabel={title} trackClassName="gap-5 sm:gap-6 pt-1.5 pb-2">
        {topItems.map((item, idx) => {
          const rank = idx + 1;
          const kind = inferMediaKind(item, 'movie');
          const mediaTitle = getMediaTitle(item);
          const year = getMediaYear(item);
          const rating = item.vote_average > 0 ? item.vote_average.toFixed(1) : null;
          const imageUrl =
            getTmdbBackdropUrl(item.backdrop_path, 'w780') ||
            getTmdbPosterUrl(item.poster_path, 'w500');
          const isHighlighted = hoveredIdx !== null ? hoveredIdx === idx : idx === 0;
          const isDoubleDigit = rank >= 10;

          return (
            <article
              key={`${kind}_${item.id}`}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="group flex flex-col gap-2 shrink-0 snap-start"
            >
              <div className="relative flex items-center pl-10 sm:pl-11">
                {/* Clean Geometric Outlined Rank Numeral */}
                <svg
                  viewBox={isDoubleDigit ? '0 0 118 120' : '0 0 76 120'}
                  className={`absolute left-0 bottom-0 pointer-events-none select-none z-0 transition-transform duration-200 ${
                    isDoubleDigit
                      ? 'w-[82px] sm:w-[94px] h-[108px] sm:h-[122px]'
                      : 'w-[60px] sm:w-[68px] h-[108px] sm:h-[122px]'
                  } ${isHighlighted ? 'scale-[1.03]' : ''}`}
                  aria-hidden="true"
                >
                  <text
                    x={isDoubleDigit ? '2' : '4'}
                    y="104"
                    fontFamily="Outfit, sans-serif"
                    fontWeight="800"
                    fontSize={isDoubleDigit ? '92' : '112'}
                    letterSpacing={isDoubleDigit ? '-6' : '-3'}
                    fill={isHighlighted ? '#111622' : '#0D1017'}
                    stroke={isHighlighted ? '#FFD100' : '#334155'}
                    strokeWidth={isHighlighted ? '2.8' : '2'}
                    strokeLinejoin="round"
                  >
                    {rank}
                  </text>
                </svg>

                {/* Clean Unobstructed 16:9 Artwork */}
                <div
                  className={`relative z-10 w-[236px] sm:w-[272px] aspect-video rounded-xl overflow-hidden bg-[#11141C] transition-all duration-200 group-hover:-translate-y-0.5 ${
                    isHighlighted
                      ? 'lidl-card-highlight'
                      : 'border border-white/[0.08] hover:border-[#FFD100]/75'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectDetails(kind, item.id)}
                    className="w-full h-full block text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFD100]"
                    aria-label={`#${rank} ${mediaTitle}`}
                  >
                    {imageUrl ? (
                      <img
                        src={imageUrl}
                        alt={mediaTitle}
                        loading="lazy"
                        draggable={false}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#162036] to-[#090B10]" />
                    )}

                    <div
                      className="absolute inset-0 bg-gradient-to-t from-[#090B10]/65 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none"
                      aria-hidden="true"
                    />
                  </button>

                  {/* Quick Play Hover Button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onQuickWatch(kind, item.id);
                    }}
                    className="absolute bottom-2.5 right-2.5 z-20 w-9 h-9 rounded-full glass-gold flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity duration-150 active:scale-95 cursor-pointer"
                    aria-label={`Play ${mediaTitle}`}
                    title={`Play ${mediaTitle}`}
                  >
                    <Play className="w-4 h-4 fill-current ml-0.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Clean Title & Metadata Aligned Under Artwork */}
              <div className="pl-10 sm:pl-11 w-[276px] sm:w-[316px] space-y-0.5">
                <button
                  type="button"
                  onClick={() => onSelectDetails(kind, item.id)}
                  className="font-display text-sm sm:text-[15px] font-semibold text-[#F8FAFC] group-hover:text-[#FFD100] transition-colors truncate block w-full text-left cursor-pointer"
                >
                  {mediaTitle}
                </button>
                <p className="text-xs font-mono text-[#9CA3AF] tabular-nums truncate">
                  {year || (kind === 'tv' ? 'Series' : 'Movie')}
                  {rating ? ` · ★ ${rating}` : ''}
                  {year ? ` · ${kind === 'tv' ? 'Series' : 'Movie'}` : ''}
                </p>
              </div>
            </article>
          );
        })}
      </FlickRail>
    </section>
  );
}
