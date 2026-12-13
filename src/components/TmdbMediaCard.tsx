import { useState } from 'react';
import { Bookmark, Check, Film, Play, Tv } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import {
  getMediaTitle,
  getMediaYear,
  getTmdbPosterUrl,
  inferMediaKind,
} from '../services/tmdb';
import { MediaKind, TmdbMediaSummary } from '../types/tmdb';

interface TmdbMediaCardProps {
  item: TmdbMediaSummary;
  mediaKindOverride?: MediaKind;
  onSelectDetails: (mediaType: MediaKind, tmdbId: number) => void;
  onQuickWatch: (mediaType: MediaKind, tmdbId: number) => void;
}

export function TmdbMediaCard({
  item,
  mediaKindOverride,
  onSelectDetails,
  onQuickWatch,
}: TmdbMediaCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const { isInWatchlist, toggleWatchlist, getHistoryEntry } = useLibrary();

  const kind = mediaKindOverride ?? inferMediaKind(item, 'movie');
  const title = getMediaTitle(item);
  const year = getMediaYear(item);
  const posterUrl = getTmdbPosterUrl(item.poster_path, 'w342');
  const rating = item.vote_average > 0 ? item.vote_average.toFixed(1) : 'NR';
  const saved = isInWatchlist(kind, item.id);
  const history = getHistoryEntry(kind, item.id);

  const progressPct =
    history && history.durationSeconds > 0
      ? Math.min(100, Math.round((history.progressSeconds / history.durationSeconds) * 100))
      : 0;

  return (
    <article className="group flex flex-col gap-2.5 w-full">
      <div className="relative aspect-[2/3] rounded-xl overflow-hidden bg-[#0F1420] border border-white/10 transition-transform duration-200 ease-out group-hover:-translate-y-1 group-hover:border-[#0050AA]">
        <button
          type="button"
          onClick={() => onSelectDetails(kind, item.id)}
          className="w-full h-full block text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFF000]"
          aria-label={`View details for ${title}`}
        >
          {posterUrl && !imgFailed ? (
            <img
              src={posterUrl}
              alt={`${title} poster`}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="w-full h-full p-4 flex flex-col justify-between bg-gradient-to-br from-[#0050AA]/30 via-[#0F1420] to-[#07090F]">
              <div className="flex items-center justify-between text-xs font-mono text-[#94A3B8]">
                <span>{year || 'TBA'}</span>
                {kind === 'tv' ? (
                  <Tv className="w-4 h-4 text-[#FFF000]" aria-hidden="true" />
                ) : (
                  <Film className="w-4 h-4 text-[#FFF000]" aria-hidden="true" />
                )}
              </div>
              <h4 className="font-display text-base font-bold text-white line-clamp-3 leading-snug">
                {title}
              </h4>
              <div className="h-1 w-8 bg-[#0050AA] rounded-full" aria-hidden="true" />
            </div>
          )}

          <div
            className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent opacity-70 group-hover:opacity-95 transition-opacity pointer-events-none"
            aria-hidden="true"
          />
        </button>

        {/* Quick Play & Watchlist Controls */}
        {!item.customId && item.id > 0 && (
          <div className="absolute top-2 right-2 flex items-center gap-1.5">
            <button
              type="button"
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
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer border ${
                saved
                  ? 'bg-[#FFF000] border-[#FFF000] text-[#07090F]'
                  : 'bg-black/75 border-white/15 text-white hover:border-[#FFF000]'
              }`}
              title={saved ? 'Remove from My List' : 'Add to My List'}
              aria-label={saved ? `Remove ${title} from My List` : `Add ${title} to My List`}
            >
              {saved ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onQuickWatch(kind, item.id);
          }}
          className="absolute bottom-3 left-3 px-3 py-1.5 rounded-lg bg-[#FFF000] hover:brightness-95 text-[#07090F] text-xs font-bold inline-flex items-center gap-1 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
          aria-label={`Watch ${title}`}
        >
          <Play className="w-3 h-3 fill-current" aria-hidden="true" />
          <span>Watch</span>
        </button>

        {/* Playback progress bar if in history */}
        {progressPct > 0 && (
          <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20 pointer-events-none">
            <div className="h-full bg-[#E60A14]" style={{ width: `${progressPct}%` }} />
          </div>
        )}
      </div>

      {/* Unboxed Metadata */}
      <div className="space-y-0.5 px-0.5">
        <button
          type="button"
          onClick={() => onSelectDetails(kind, item.id)}
          className="font-display text-sm sm:text-[15px] font-semibold text-white hover:text-[#FFF000] transition-colors truncate block w-full text-left cursor-pointer"
        >
          {title}
        </button>
        <p className="text-xs font-mono text-[#94A3B8] tabular-nums truncate">
          {year || 'TBA'} · {rating} · {kind === 'tv' ? 'TV' : 'Movie'}
        </p>
      </div>
    </article>
  );
}
