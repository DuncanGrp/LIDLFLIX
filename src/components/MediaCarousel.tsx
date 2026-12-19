import { type ReactNode, useRef } from 'react';
import { motion } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { MediaKind, TmdbMediaSummary } from '../types/tmdb';
import { TmdbMediaCard } from './TmdbMediaCard';

interface MediaCarouselProps {
  title: string;
  subtitle?: string;
  items: TmdbMediaSummary[];
  mediaKindOverride?: MediaKind;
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
  onSelectDetails,
  onQuickWatch,
  actionLabel,
  onActionClick,
  headerControls,
}: MediaCarouselProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  if (!items || items.length === 0) return null;

  const scrollByAmount = (dir: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const distance = Math.max(320, Math.round(el.clientWidth * 0.75));
    el.scrollBy({ left: dir * distance, behavior: 'smooth' });
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-4"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight">
            {title}
          </h2>
          {subtitle && <p className="text-xs text-[#94A3B8] mt-0.5">{subtitle}</p>}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {headerControls}
          {actionLabel && onActionClick && (
            <button
              type="button"
              onClick={onActionClick}
              className="text-xs font-semibold text-[#FFF000] hover:underline mr-2 cursor-pointer whitespace-nowrap"
            >
              {actionLabel}
            </button>
          )}
          <button
            type="button"
            onClick={() => scrollByAmount(-1)}
            className="w-8 h-8 rounded-lg glass-control hover:border-[#FFF000] text-white flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
            aria-label={`Scroll ${title} left`}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollByAmount(1)}
            className="w-8 h-8 rounded-lg glass-control hover:border-[#FFF000] text-white flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
            aria-label={`Scroll ${title} right`}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollerRef}
        className="flex gap-4 sm:gap-5 overflow-x-auto pt-1.5 pb-2 scroll-smooth snap-x"
      >
        {items.map((item) => (
          <div
            key={`${mediaKindOverride ?? item.media_type ?? 'm'}_${item.id}`}
            className="w-[155px] sm:w-[180px] md:w-[200px] shrink-0 snap-start"
          >
            <TmdbMediaCard
              item={item}
              mediaKindOverride={mediaKindOverride}
              onSelectDetails={onSelectDetails}
              onQuickWatch={onQuickWatch}
            />
          </div>
        ))}
      </div>
    </motion.section>
  );
}
