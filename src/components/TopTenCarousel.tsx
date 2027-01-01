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
    <section className="group/row -mx-4 sm:-mx-8 lg:-mx-12 space-y-1">
      <h2 className="px-4 sm:px-8 lg:px-12 font-sans text-base sm:text-lg lg:text-xl font-semibold tracking-[-0.01em] text-[#E2E5EF]">
        {title}
      </h2>

      <FlickRail ariaLabel={title} trackClassName="gap-2 sm:gap-3 pt-2 pb-2 px-4 sm:px-8 lg:px-12">
        {topItems.map((item, idx) => {
          const rank = idx + 1;
          const kind = inferMediaKind(item, 'movie');
          const mediaTitle = getMediaTitle(item);
          const year = getMediaYear(item);
          const rating = item.vote_average > 0 ? item.vote_average.toFixed(1) : null;
          const imageUrl =
            getTmdbPosterUrl(item.poster_path, 'w342') ||
            getTmdbBackdropUrl(item.backdrop_path, 'w780');
          const isHighlighted = hoveredIdx !== null ? hoveredIdx === idx : idx === 0;
          const isDoubleDigit = rank >= 10;

          return (
            <article
              key={`${kind}_${item.id}`}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="group relative shrink-0 snap-start flex flex-col"
            >
              <div className="relative flex items-end">
                {/* Netflix-style Outlined Rank Numeral */}
                <svg
                  viewBox={isDoubleDigit ? '0 0 118 120' : '0 0 76 120'}
                  className={`absolute left-0 bottom-0 pointer-events-none select-none z-0 transition-transform duration-200 ${
                    isDoubleDigit
                      ? 'w-[80px] sm:w-[90px] h-[112px] sm:h-[128px]'
                      : 'w-[58px] sm:w-[66px] h-[112px] sm:h-[128px]'
                  } ${isHighlighted ? 'scale-[1.04]' : ''}`}
                  aria-hidden="true"
                >
                  <text
                    x={isDoubleDigit ? '2' : '4'}
                    y="104"
                    fontFamily="Sora, sans-serif"
                    fontWeight="800"
                    fontSize={isDoubleDigit ? '92' : '112'}
                    letterSpacing={isDoubleDigit ? '-6' : '-3'}
                    fill={isHighlighted ? '#1B1F30' : '#07080F'}
                    stroke={isHighlighted ? '#FFC857' : '#878EA3'}
                    strokeWidth={isHighlighted ? '3' : '2.2'}
                    strokeLinejoin="round"
                  >
                    {rank}
                  </text>
                </svg>

                {/* Portrait Poster */}
                <div
                  className={`relative z-10 ml-[44px] sm:ml-[52px] w-[124px] sm:w-[142px] lg:w-[158px] aspect-[2/3] rounded-xl overflow-hidden bg-[#111320] transition-transform duration-200 ease-out group-hover:scale-[1.03] ${
                    isHighlighted ? 'ring-2 ring-[#FFC857] shadow-[0_18px_44px_-18px_rgba(255,200,87,0.45)]' : 'ring-1 ring-[#F8F7F3]/[0.06]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectDetails(kind, item.id)}
                    className="w-full h-full block text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F8F7F3]"
                    aria-label={`#${rank} ${mediaTitle}`}
                  >
                    {imageUrl ? (
                      <img
                        src={imageUrl}
                        alt={mediaTitle}
                        loading="lazy"
                        draggable={false}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#1F2336] to-[#07080F]" />
                    )}

                    <div
                      className="absolute inset-0 bg-gradient-to-t from-[#07080F]/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none"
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
                    className="absolute bottom-2 right-2 z-20 w-9 h-9 rounded-full bg-[#F8F7F3] hover:bg-[#F8F7F3]/80 text-[#07080F] flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-all duration-150 active:scale-95 cursor-pointer"
                    aria-label={`Play ${mediaTitle}`}
                    title={`Play ${mediaTitle}`}
                  >
                    <Play className="w-4 h-4 fill-current ml-0.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="ml-[44px] sm:ml-[52px] w-[124px] sm:w-[142px] lg:w-[158px] pt-2 space-y-0.5">
                <button
                  type="button"
                  onClick={() => onSelectDetails(kind, item.id)}
                  className="font-sans text-xs sm:text-sm font-semibold text-[#F8F7F3] truncate block w-full text-left cursor-pointer hover:text-[#FFC857] transition-colors"
                >
                  {mediaTitle}
                </button>
                <p className="text-[11px] sm:text-xs font-sans text-[#9BA2B6] tabular-nums truncate">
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
