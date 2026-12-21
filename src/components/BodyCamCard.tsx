import { useState } from 'react';
import { motion } from 'motion/react';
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
  index = 0,
  className = '',
}: BodyCamCardProps) {
  const [imgError, setImgError] = useState(false);
  const dateLabel = formatBodyCamDate(video.publishedAtMs);

  return (
    <motion.button
      type="button"
      onClick={() => onSelect(video.videoId)}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.28,
        delay: Math.min(index * 0.03, 0.24),
        ease: [0.16, 1, 0.3, 1],
      }}
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.98 }}
      className={`group text-left w-full flex flex-col gap-2.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FFF000] rounded-2xl ${className}`}
    >
      <div className="relative aspect-video w-full rounded-2xl overflow-hidden glass-surface-interactive card-sheen bg-[#0B101C]">
        {!imgError && video.thumbnailUrl ? (
          <img
            src={video.thumbnailUrl}
            alt={video.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#0F172A] via-[#0B1325] to-[#05070E] flex flex-col items-center justify-center p-4 text-center gap-2">
            <ShieldAlert className="w-7 h-7 text-[#94A3B8]" aria-hidden="true" />
            <span className="text-xs font-medium text-[#CBD5E1] line-clamp-2">
              {video.channelName}
            </span>
          </div>
        )}

        {/* Measured bottom scrim for legibility */}
        <div
          className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent opacity-85 group-hover:opacity-95 transition-opacity"
          aria-hidden="true"
        />

        {/* Hover play affordance */}
        <div
          className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200"
          aria-hidden="true"
        >
          <span className="w-11 h-11 rounded-full glass-gold flex items-center justify-center shadow-lg">
            <Play className="w-5 h-5 fill-current ml-0.5" />
          </span>
        </div>

        {/* Bottom inline channel + discreet warning note */}
        <div className="absolute inset-x-0 bottom-0 p-3 flex items-center justify-between gap-2 text-[11px] font-medium">
          <span className="text-white/95 truncate">{video.channelName}</span>
          {video.discretionRequired && (
            <span className="inline-flex items-center gap-1 text-[#FDE68A] shrink-0 whitespace-nowrap bg-black/65 px-2 py-0.5 rounded-md border border-[#F59E0B]/40">
              <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Discretion</span>
            </span>
          )}
        </div>
      </div>

      <div className="px-0.5 space-y-1 min-w-0">
        <h3 className="font-display text-sm font-semibold text-white leading-snug line-clamp-2 group-hover:text-[#FFF000] transition-colors">
          {video.title}
        </h3>
        <p className="text-xs text-[#94A3B8] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
          <span className="font-mono text-[11px] text-[#CBD5E1]">
            {video.region || 'US'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="truncate max-w-[160px]">{video.agency}</span>
          <span aria-hidden="true">·</span>
          <span>{video.incidentType}</span>
          {dateLabel && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[11px]">{dateLabel}</span>
            </>
          )}
        </p>
      </div>
    </motion.button>
  );
}
