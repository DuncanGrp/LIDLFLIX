import { useRef } from 'react';
import { ChevronLeft, ChevronRight, ShieldAlert } from 'lucide-react';
import { BodyCamCard } from './BodyCamCard';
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
  const scrollRef = useRef<HTMLDivElement>(null);

  const scrollByAmount = (direction: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction * Math.max(320, el.clientWidth * 0.78),
      behavior: 'smooth',
    });
  };

  if (!loading && videos.length === 0) {
    return null;
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h2 className="font-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2.5 tracking-tight">
            <ShieldAlert className="w-5 h-5 text-[#FFF000] shrink-0" aria-hidden="true" />
            <span>Police Body Cams</span>
          </h2>
          <p className="text-xs sm:text-sm text-[#94A3B8]">
            Recent US body cams and UK police shows including Police Interceptors, Traffic Cops, and Road Wars.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollByAmount(-1)}
              aria-label="Scroll body cams left"
              className="w-8 h-8 rounded-xl glass-control text-[#CBD5E1] hover:text-white flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollByAmount(1)}
              aria-label="Scroll body cams right"
              className="w-8 h-8 rounded-xl glass-control text-[#CBD5E1] hover:text-white flex items-center justify-center cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={onSeeAll}
            className="px-3.5 py-2 rounded-xl glass-control hover:!border-[#FFF000] text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            See All
          </button>
        </div>
      </div>

      {loading && videos.length === 0 ? (
        <div className="flex gap-4 overflow-hidden">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="w-[280px] sm:w-[320px] shrink-0 space-y-2.5">
              <div className="aspect-video w-full rounded-2xl bg-white/5 animate-pulse" />
              <div className="h-4 w-4/5 rounded bg-white/5 animate-pulse" />
              <div className="h-3 w-3/5 rounded bg-white/5 animate-pulse" />
            </div>
          ))}
        </div>
      ) : (
        <div
          ref={scrollRef}
          className="flex gap-4 overflow-x-auto no-scrollbar pb-2 snap-x snap-mandatory"
        >
          {videos.slice(0, 12).map((video, idx) => (
            <div
              key={video.videoId}
              className="w-[270px] sm:w-[310px] lg:w-[330px] shrink-0 snap-start"
            >
              <BodyCamCard video={video} index={idx} onSelect={onSelectVideo} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
