import { useState } from 'react';
import { AlertTriangle, Play, ShieldAlert } from 'lucide-react';
import type { BodyCamVideo } from '../types/bodycam';

interface BodyCamCardProps {
  video: BodyCamVideo;
  onSelect: (videoId: string) => void;
  index?: number;
  className?: string;
}

export function formatBodyCamDate(publishedAtMs: number): string {
  if (!publishedAtMs) return '';
  try {
    return new Date(publishedAtMs).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export function BodyCamCard({
  video,
  onSelect,
  className = '',
}: BodyCamCardProps) {
  const [imgError, setImgError] = useState(false);
  const dateLabel = formatBodyCamDate(video.publishedAtMs);

  return (
    <button
      type="button"
      onClick={() => onSelect(video.videoId)}
      className={`group text-left w-full flex flex-col gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FFD100] rounded-xl ${className}`}
    >
      <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-[#11141C] border border-white/[0.08] group-hover:border-[#FFD100]/75 group-hover:-translate-y-0.5 transition-all duration-200">
        {!imgError && video.thumbnailUrl ? (
          <img
            src={video.thumbnailUrl}
            alt={video.title}
            loading="lazy"
            draggable={false}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#162036] via-[#11141C] to-[#090B10] flex flex-col items-center justify-center p-4 text-center gap-2">
            <ShieldAlert className="w-7 h-7 text-[#9CA3AF]" aria-hidden="true" />
            <span className="text-xs font-medium text-[#CBD5E1] line-clamp-2">
              {video.channelName}
            </span>
          </div>
        )}

        <div
          className="absolute inset-0 bg-gradient-to-t from-[#090B10]/65 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none"
          aria-hidden="true"
        />

        <span
          className="absolute bottom-2.5 right-2.5 w-9 h-9 rounded-full glass-gold flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-150"
          aria-hidden="true"
        >
          <Play className="w-4 h-4 fill-current ml-0.5" />
        </span>

        {video.discretionRequired && (
          <span className="absolute top-2 left-2 inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-[#FFD100] bg-[#090B10]/85 px-2 py-0.5 rounded-md border border-[#FFD100]/35">
            <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>Discretion</span>
          </span>
        )}
      </div>

      <div className="px-0.5 space-y-0.5 min-w-0">
        <h3 className="font-display text-sm sm:text-[15px] font-semibold text-[#F8FAFC] leading-snug line-clamp-1 group-hover:text-[#FFD100] transition-colors">
          {video.title}
        </h3>
        <p className="text-xs font-mono text-[#9CA3AF] truncate tabular-nums">
          {video.channelName}
          {dateLabel ? ` · ${dateLabel}` : ''}
        </p>
      </div>
    </button>
  );
}
