import { type ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { MediaKind, TmdbMediaSummary } from '../types/tmdb';
import { FlickRail } from './FlickRail';
import { TmdbMediaCard } from './TmdbMediaCard';

interface MediaCarouselProps {
  title: string;
  subtitle?: string;
  items: TmdbMediaSummary[];
  mediaKindOverride?: MediaKind;
  variant?: 'landscape' | 'poster';
  onSelectDetails: (mediaType: MediaKind, tmdbId: number) => void;
  onQuickWatch: (mediaType: MediaKind, tmdbId: number) => void;
  actionLabel?: string;
  onActionClick?: () => void;
  headerControls?: ReactNode;
}

export function MediaCarousel({
  title,
  subtitle,
  items,
  mediaKindOverride,
  variant = 'landscape',
  onSelectDetails,
  onQuickWatch,
  actionLabel,
  onActionClick,
  headerControls,
}: MediaCarouselProps) {
  if (!items || items.length === 0) return null;

  return (
    <section className="group/row -mx-4 sm:-mx-8 lg:-mx-12 space-y-1">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-8 lg:px-12">
        <div className="flex flex-1 flex-wrap items-center gap-x-3 gap-y-0.5 min-w-0">
          <h2 className="font-sans text-base sm:text-lg lg:text-xl font-semibold tracking-[-0.01em] text-[#E5E5E5]">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs text-[#808080] truncate">{subtitle}</p>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {headerControls}
          {actionLabel && onActionClick && (
            <button
              type="button"
              onClick={onActionClick}
              className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#B3B3B3] hover:text-[#FFFFFF] transition-all cursor-pointer whitespace-nowrap opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100"
            >
              <span>{actionLabel}</span>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <FlickRail ariaLabel={title} trackClassName="gap-2 sm:gap-2.5 pt-2 pb-2 px-4 sm:px-8 lg:px-12">
        {items.map((item) => (
          <div
            key={`${mediaKindOverride ?? item.media_type ?? 'm'}_${item.id}`}
            className={
              variant === 'landscape'
                ? 'w-[240px] sm:w-[272px] lg:w-[300px] shrink-0 snap-start'
                : 'w-[140px] sm:w-[160px] md:w-[176px] shrink-0 snap-start'
            }
          >
            <TmdbMediaCard
              item={item}
              mediaKindOverride={mediaKindOverride}
              variant={variant}
              onSelectDetails={onSelectDetails}
              onQuickWatch={onQuickWatch}
            />
          </div>
        ))}
      </FlickRail>
    </section>
  );
}
