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
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 min-w-0">
          <h2 className="font-display text-lg sm:text-[21px] font-bold tracking-[-0.02em] text-[#F8FAFC]">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs text-[#9CA3AF] truncate">{subtitle}</p>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {headerControls}
          {actionLabel && onActionClick && (
            <button
              type="button"
              onClick={onActionClick}
              className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#9CA3AF] hover:text-[#FFD100] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{actionLabel}</span>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <FlickRail ariaLabel={title} trackClassName="gap-4 sm:gap-5 pt-1 pb-2">
        {items.map((item) => (
          <div
            key={`${mediaKindOverride ?? item.media_type ?? 'm'}_${item.id}`}
            className={
              variant === 'landscape'
                ? 'w-[252px] sm:w-[280px] lg:w-[298px] shrink-0 snap-start'
                : 'w-[155px] sm:w-[178px] md:w-[196px] shrink-0 snap-start'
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
