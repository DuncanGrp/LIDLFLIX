import { useState } from 'react';
import { motion } from 'motion/react';
import { Bookmark, Check, Film, Play, Tv } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { useMediaQuality } from '../hooks/useMediaQuality';
import { QualityBadge } from './QualityBadge';
import {
  getMediaTitle,
  getMediaYear,
  getTmdbBackdropUrl,
  getTmdbPosterUrl,
  inferMediaKind,
} from '../services/tmdb';
import { MediaKind, TmdbMediaSummary } from '../types/tmdb';

interface TmdbMediaCardProps {
  item: TmdbMediaSummary;
  mediaKindOverride?: MediaKind;
  qualityOverride?: 'HD' | 'CAM';
  variant?: 'poster' | 'landscape';
  onSelectDetails: (mediaType: MediaKind, tmdbId: number) => void;
  onQuickWatch: (mediaType: MediaKind, tmdbId: number) => void;
}

export function TmdbMediaCard({
  item,
  mediaKindOverride,
  qualityOverride,
  variant = 'poster',
  onSelectDetails,
  onQuickWatch,
}: TmdbMediaCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const { isInWatchlist, toggleWatchlist, getHistoryEntry } = useLibrary();

  const kind = mediaKindOverride ?? inferMediaKind(item, 'movie');
  const title = getMediaTitle(item);
  const year = getMediaYear(item);
  const posterUrl = getTmdbPosterUrl(item.poster_path, 'w342');
  const landscapeUrl =
    getTmdbBackdropUrl(item.backdrop_path, 'w780') ||
    getTmdbPosterUrl(item.poster_path, 'w500');
  const rating = item.vote_average > 0 ? item.vote_average.toFixed(1) : null;
  const saved = isInWatchlist(kind, item.id);
  const history = getHistoryEntry(kind, item.id);
  const releaseDate = kind === 'tv' ? item.first_air_date : item.release_date;
  const quality = useMediaQuality(kind, item.id, releaseDate, {
    isCustom: Boolean(item.customId),
    override: qualityOverride,
  });

  const progressPct =
    history && history.durationSeconds > 0
      ? Math.min(100, Math.round((history.progressSeconds / history.durationSeconds) * 100))
      : 0;

  const metaParts: string[] = [];
  if (year) metaParts.push(year);
  if (rating) metaParts.push(`★ ${rating}`);
  if (!mediaKindOverride) metaParts.push(kind === 'tv' ? 'Series' : 'Movie');
  const metaLine = metaParts.join(' · ');

  if (variant === 'landscape') {
    return (
      <article className="group flex flex-col gap-2 w-full">
        <div className="relative aspect-video rounded-xl overflow-hidden bg-[#11141C] border border-white/[0.08] group-hover:border-[#FFD100]/75 group-hover:-translate-y-0.5 group-hover:shadow-[0_14px_30px_-14px_rgba(0,0,0,0.85)] transition-all duration-200 will-change-transform">
          <button
            type="button"
            onClick={() => onSelectDetails(kind, item.id)}
            className="w-full h-full block text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFD100]"
            aria-label={`View details for ${title}`}
          >
            {landscapeUrl && !imgFailed ? (
              <img
                src={landscapeUrl}
                alt={`${title} still`}
                loading="lazy"
                draggable={false}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
              />
            ) : (
              <div className="w-full h-full p-4 flex flex-col justify-between bg-gradient-to-br from-[#162036] via-[#11141C] to-[#090B10]">
                <div className="flex items-center justify-between text-xs font-mono text-[#9CA3AF]">
                  <span>{year || 'TBA'}</span>
                  {kind === 'tv' ? (
                    <Tv className="w-4 h-4 text-[#FFD100]" aria-hidden="true" />
                  ) : (
                    <Film className="w-4 h-4 text-[#FFD100]" aria-hidden="true" />
                  )}
                </div>
                <span className="font-display text-sm font-semibold text-[#F8FAFC] line-clamp-2">
                  {title}
                </span>
              </div>
            )}

            <div
              className="absolute inset-0 bg-gradient-to-t from-[#090B10]/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none"
              aria-hidden="true"
            />
          </button>

          {quality && (
            <div
              className={`absolute top-2 left-2 z-10 pointer-events-none transition-opacity duration-150 ${
                quality === 'CAM' ? 'opacity-95' : 'opacity-0 group-hover:opacity-95'
              }`}
            >
              <QualityBadge quality={quality} variant="overlay" />
            </div>
          )}

          {/* Hover Quick Actions */}
          <div
            className={`absolute bottom-2.5 right-2.5 z-10 flex items-center gap-1.5 transition-opacity duration-150 ${
              saved ? 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100' : 'opacity-0 group-hover:opacity-100'
            } focus-within:opacity-100`}
          >
            {!item.customId && item.id > 0 && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.88 }}
                onClick={(e) => {
                  e.stopPropagation();
                  void toggleWatchlist({
                    tmdbId: item.id,
                    mediaType: kind,
                    title,
                    posterPath: item.poster_path,
                    backdropPath: item.backdrop_path,
                    releaseYear: year,
                    voteAverage: item.vote_average || 0,
                  });
                }}
                className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                  saved
                    ? 'bg-[#2563EB] text-white border border-[#60A5FA]'
                    : 'bg-[#090B10]/85 text-[#F8FAFC] border border-white/20 hover:border-[#FFD100]'
                }`}
                title={saved ? 'Remove from My List' : 'Save to My List'}
                aria-label={saved ? `Remove ${title} from My List` : `Save ${title} to My List`}
              >
                {saved ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
              </motion.button>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onQuickWatch(kind, item.id);
              }}
              className="w-9 h-9 rounded-full glass-gold flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
              title={`Watch ${title}`}
              aria-label={`Watch ${title}`}
            >
              <Play className="w-4 h-4 fill-current ml-0.5" aria-hidden="true" />
            </button>
          </div>

          {progressPct > 0 && (
            <div className="absolute inset-x-0 bottom-0 z-10 h-1 bg-white/15 pointer-events-none">
              <div
                className="h-full bg-[#FFD100]"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}
        </div>

        {/* Clean Metadata Below Artwork */}
        <div className="px-0.5 space-y-0.5">
          <button
            type="button"
            onClick={() => onSelectDetails(kind, item.id)}
            className="font-display text-sm sm:text-[15px] font-semibold text-[#F8FAFC] group-hover:text-[#FFD100] transition-colors truncate block w-full text-left cursor-pointer"
          >
            {title}
          </button>
          {metaLine && (
            <p className="text-xs font-mono text-[#9CA3AF] tabular-nums truncate">
              {metaLine}
            </p>
          )}
        </div>
      </article>
    );
  }

  return (
    <article className="group flex flex-col gap-2 w-full">
      <div className="relative aspect-[2/3] rounded-xl overflow-hidden bg-[#11141C] border border-white/[0.08] group-hover:border-[#FFD100]/75 group-hover:-translate-y-0.5 group-hover:shadow-[0_14px_30px_-14px_rgba(0,0,0,0.85)] transition-all duration-200 will-change-transform">
        <button
          type="button"
          onClick={() => onSelectDetails(kind, item.id)}
          className="w-full h-full block text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFD100]"
          aria-label={`View details for ${title}`}
        >
          {posterUrl && !imgFailed ? (
            <img
              src={posterUrl}
              alt={`${title} poster`}
              loading="lazy"
              draggable={false}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
            />
          ) : (
            <div className="w-full h-full p-4 flex flex-col justify-between bg-gradient-to-br from-[#162036] via-[#11141C] to-[#090B10]">
              <div className="flex items-center justify-between text-xs font-mono text-[#9CA3AF]">
                <span>{year || 'TBA'}</span>
                {kind === 'tv' ? (
                  <Tv className="w-4 h-4 text-[#FFD100]" aria-hidden="true" />
                ) : (
                  <Film className="w-4 h-4 text-[#FFD100]" aria-hidden="true" />
                )}
              </div>
              <h4 className="font-display text-base font-bold text-[#F8FAFC] line-clamp-3 leading-snug">
                {title}
              </h4>
              <div className="h-0.5 w-7 bg-[#2563EB] rounded-full" aria-hidden="true" />
            </div>
          )}

          <div
            className="absolute inset-0 bg-gradient-to-t from-[#090B10]/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none"
            aria-hidden="true"
          />
        </button>

        {quality && (
          <div
            className={`absolute top-2 left-2 z-10 pointer-events-none transition-opacity duration-150 ${
              quality === 'CAM' ? 'opacity-95' : 'opacity-0 group-hover:opacity-95'
            }`}
          >
            <QualityBadge quality={quality} variant="overlay" />
          </div>
        )}

        {!item.customId && item.id > 0 && (
          <div
            className={`absolute top-2 right-2 z-10 transition-opacity duration-150 ${
              saved ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
            }`}
          >
            <motion.button
              type="button"
              whileTap={{ scale: 0.86 }}
              onClick={(e) => {
                e.stopPropagation();
                void toggleWatchlist({
                  tmdbId: item.id,
                  mediaType: kind,
                  title,
                  posterPath: item.poster_path,
                  backdropPath: item.backdrop_path,
                  releaseYear: year,
                  voteAverage: item.vote_average || 0,
                });
              }}
              className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                saved
                  ? 'glass-gold'
                  : 'bg-[#090B10]/82 border border-white/20 text-[#F8FAFC] hover:border-[#FFD100]'
              }`}
              title={saved ? 'Remove from My List' : 'Save to My List'}
              aria-label={saved ? `Remove ${title} from My List` : `Save ${title} to My List`}
            >
              {saved ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
            </motion.button>
          </div>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onQuickWatch(kind, item.id);
          }}
          className="absolute bottom-2.5 right-2.5 z-10 w-9 h-9 rounded-full glass-gold flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity duration-150 active:scale-95 cursor-pointer"
          aria-label={`Watch ${title}`}
          title={`Watch ${title}`}
        >
          <Play className="w-4 h-4 fill-current ml-0.5" aria-hidden="true" />
        </button>

        {progressPct > 0 && (
          <div className="absolute inset-x-0 bottom-0 z-10 h-1 bg-white/15 pointer-events-none">
            <div
              className="h-full bg-[#FFD100]"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}
      </div>

      <div className="space-y-0.5 px-0.5">
        <button
          type="button"
          onClick={() => onSelectDetails(kind, item.id)}
          className="font-display text-sm sm:text-[15px] font-semibold text-[#F8FAFC] group-hover:text-[#FFD100] transition-colors truncate block w-full text-left cursor-pointer"
        >
          {title}
        </button>
        {metaLine && (
          <p className="text-xs font-mono text-[#9CA3AF] tabular-nums truncate">
            {metaLine}
          </p>
        )}
      </div>
    </article>
  );
}
