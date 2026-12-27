import { ChevronRight } from 'lucide-react';
import { BodyCamCard } from './BodyCamCard';
import { FlickRail } from './FlickRail';
import type { BodyCamVideo } from '../types/bodycam';

interface BodyCamCarouselProps {
  videos: BodyCamVideo[];
  loading: boolean;
  onSelectVideo: (videoId: string) => void;
  onSeeAll: () => void;
}

export function BodyCamCarousel({
  videos,
  loading,
  onSelectVideo,
  onSeeAll,
}: BodyCamCarouselProps) {
  if (!loading && videos.length === 0) {
    return null;
  }

  return (
    <section className="group/row -mx-4 sm:-mx-8 lg:-mx-12 space-y-1">
      <div className="flex items-center justify-between gap-3 px-4 sm:px-8 lg:px-12">
        <h2 className="font-sans text-base sm:text-lg lg:text-xl font-semibold tracking-[-0.01em] text-[#E5E5E5]">
          Police Body Cams
        </h2>

        <button
          type="button"
          onClick={onSeeAll}
          className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#B3B3B3] hover:text-[#FFFFFF] transition-all whitespace-nowrap shrink-0 cursor-pointer opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100"
        >
          <span>Explore All</span>
          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {loading && videos.length === 0 ? (
        <div className="flex gap-2 overflow-hidden pt-2 px-4 sm:px-8 lg:px-12">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="w-[240px] sm:w-[272px] shrink-0 space-y-2.5">
              <div className="aspect-video w-full rounded-[4px] bg-[#FFFFFF]/[0.05] animate-pulse" />
              <div className="h-4 w-4/5 rounded bg-[#FFFFFF]/[0.05] animate-pulse" />
              <div className="h-3 w-3/5 rounded bg-[#FFFFFF]/[0.05] animate-pulse" />
            </div>
          ))}
        </div>
      ) : (
        <FlickRail ariaLabel="Police Body Cams" trackClassName="gap-2 sm:gap-2.5 pt-2 pb-2 px-4 sm:px-8 lg:px-12">
          {videos.slice(0, 12).map((video, idx) => (
            <div
              key={video.videoId}
              className="w-[240px] sm:w-[272px] lg:w-[300px] shrink-0 snap-start"
            >
              <BodyCamCard video={video} index={idx} onSelect={onSelectVideo} />
            </div>
          ))}
        </FlickRail>
      )}
    </section>
  );
}
