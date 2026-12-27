import { useState } from 'react';
import { AlertTriangle, Play, ShieldAlert } from 'lucide-react';
import type { BodyCamVideo } from '../types/bodycam';
import { formatUkDate } from '../utils/ukFormat';

interface BodyCamCardProps {
  video: BodyCamVideo;
  onSelect: (videoId: string) => void;
  index?: number;
  className?: string;
}

export function formatBodyCamDate(publishedAtMs: number): string {
  return formatUkDate(publishedAtMs, '');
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
      className={`group text-left w-full flex flex-col gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FFFFFF] rounded-[4px] ${className}`}
    >
      <div className="relative aspect-video w-full rounded-[4px] overflow-hidden bg-[#181818] transition-transform duration-200 ease-out group-hover:scale-[1.04] will-change-transform">
        {!imgError && video.thumbnailUrl ? (
          <img
            src={video.thumbnailUrl}
            alt={video.title}
            loading="lazy"
            draggable={false}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#222222] via-[#181818] to-[#141414] flex flex-col items-center justify-center p-4 text-center gap-2">
            <ShieldAlert className="w-7 h-7 text-[#A3A3A3]" aria-hidden="true" />
            <span className="text-xs font-medium text-[#D2D2D2] line-clamp-2">
              {video.channelName}
            </span>
          </div>
        )}

        <div
          className="absolute inset-0 bg-gradient-to-t from-[#141414]/65 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none"
          aria-hidden="true"
        />

        <span
          className="absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full bg-[#FFFFFF] text-[#141414] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-150"
          aria-hidden="true"
        >
          <Play className="w-5 h-5 fill-current ml-0.5" />
        </span>

        {video.discretionRequired && (
          <span className="absolute top-2 left-2 inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-[#FFFFFF] bg-[#141414]/85 px-2 py-0.5 rounded-md border border-[#FFFFFF]/35">
            <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>Discretion</span>
          </span>
        )}
      </div>

      <div className="px-0.5 space-y-0.5 min-w-0">
        <h3 className="font-sans text-sm font-medium text-[#FFFFFF] leading-snug line-clamp-1 group-hover:text-[#D2D2D2] transition-colors">
          {video.title}
        </h3>
        <p className="text-xs font-sans text-[#A3A3A3] truncate tabular-nums">
          {video.channelName}
          {dateLabel ? ` · ${dateLabel}` : ''}
        </p>
      </div>
    </button>
  );
}
