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
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-lg sm:text-[21px] font-bold tracking-[-0.02em] text-[#F8FAFC]">
          Police Body Cams
        </h2>

        <button
          type="button"
          onClick={onSeeAll}
          className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#9CA3AF] hover:text-[#FFD100] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>See all</span>
          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {loading && videos.length === 0 ? (
        <div className="flex gap-4 overflow-hidden">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="w-[272px] sm:w-[308px] shrink-0 space-y-2.5">
              <div className="aspect-video w-full rounded-xl bg-white/[0.05] animate-pulse" />
              <div className="h-4 w-4/5 rounded bg-white/[0.05] animate-pulse" />
              <div className="h-3 w-3/5 rounded bg-white/[0.05] animate-pulse" />
            </div>
          ))}
        </div>
      ) : (
        <FlickRail ariaLabel="Police Body Cams" trackClassName="gap-4 sm:gap-5 pt-1 pb-2">
          {videos.slice(0, 12).map((video, idx) => (
            <div
              key={video.videoId}
              className="w-[272px] sm:w-[304px] lg:w-[322px] shrink-0 snap-start"
            >
              <BodyCamCard video={video} index={idx} onSelect={onSelectVideo} />
            </div>
          ))}
        </FlickRail>
      )}
    </section>
  );
}
