import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Bookmark, Calendar, Check, Film, Loader2, Play, RotateCcw, Tv, X } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import {
  ComingSoonDayGroup,
  ComingSoonItem,
  ComingSoonResponse,
  getComingSoonWeek,
  getTitleTrailer,
  getTmdbBackdropUrl,
  getTmdbPosterUrl,
} from '../services/tmdb';
import { MediaKind, TmdbVideo } from '../types/tmdb';

interface ComingSoonSectionProps {
  onSelectDetails: (mediaType: MediaKind, tmdbId: number) => void;
}

interface TrailerModalState {
  item: ComingSoonItem;
  video: TmdbVideo | null;
  loading: boolean;
  error: string;
}

export function ComingSoonSection({ onSelectDetails }: ComingSoonSectionProps) {
  const { isInWatchlist, toggleWatchlist } = useLibrary();

  const [schedule, setSchedule] = useState<ComingSoonResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [selectedDay, setSelectedDay] = useState<string>('all');
  const [mediaFilter, setMediaFilter] = useState<'all' | 'movie' | 'tv'>('all');
  const [failedPosters, setFailedPosters] = useState<Set<string>>(() => new Set());
  const [trailerModal, setTrailerModal] = useState<TrailerModalState | null>(null);

  const loadSchedule = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await getComingSoonWeek();
      setSchedule(data);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to load upcoming releases right now.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSchedule();
  }, [loadSchedule]);

  useEffect(() => {
    if (!trailerModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setTrailerModal(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [trailerModal]);

  const filteredDays = useMemo<ComingSoonDayGroup[]>(() => {
    if (!schedule?.days) return [];
    return schedule.days.map((day) => ({
      ...day,
      items: day.items.filter((item) =>
        mediaFilter === 'all' ? true : item.mediaType === mediaFilter
      ),
    }));
  }, [mediaFilter, schedule]);

  const totalMatchingCount = useMemo(
    () => filteredDays.reduce((sum, day) => sum + day.items.length, 0),
    [filteredDays]
  );

  const visibleDays = useMemo(() => {
    if (selectedDay === 'all') {
      return filteredDays.filter((day) => day.items.length > 0);
    }
    return filteredDays.filter((day) => day.date === selectedDay);
  }, [filteredDays, selectedDay]);

  const handleOpenTrailer = async (item: ComingSoonItem) => {
    setTrailerModal({
      item,
      video: null,
      loading: true,
      error: '',
    });

    try {
      const video = await getTitleTrailer(item.mediaType, item.tmdbId);
      setTrailerModal((prev) => {
        if (
          !prev ||
          prev.item.tmdbId !== item.tmdbId ||
          prev.item.mediaType !== item.mediaType
        ) {
          return prev;
        }
        return {
          ...prev,
          video,
          loading: false,
          error: video ? '' : 'No official trailer is listed for this upcoming release yet.',
        };
      });
    } catch (err) {
      setTrailerModal((prev) => {
        if (
          !prev ||
          prev.item.tmdbId !== item.tmdbId ||
          prev.item.mediaType !== item.mediaType
        ) {
          return prev;
        }
        return {
          ...prev,
          video: null,
          loading: false,
          error:
            err instanceof Error
              ? err.message
              : 'Could not load trailer right now.',
        };
      });
    }
  };

  const handleToggleMyList = (item: ComingSoonItem) => {
    void toggleWatchlist({
      tmdbId: item.tmdbId,
      mediaType: item.mediaType,
      title: item.title,
      posterPath: item.posterPath,
      backdropPath: item.backdropPath,
      releaseYear: item.releaseDate ? item.releaseDate.slice(0, 4) : '',
      voteAverage: item.voteAverage || 0,
    });
  };

  return (
    <section className="space-y-5" aria-labelledby="coming-soon-heading">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/10 pb-3">
        <div className="space-y-1">
          <h2
            id="coming-soon-heading"
            className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight [text-wrap:balance]"
          >
            Coming Soon · Week Ahead
          </h2>
          <p className="text-xs sm:text-sm text-[#94A3B8]">
            Movies and TV episodes scheduled across the next 7 days.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#0F1420] border border-white/10 rounded-lg self-start sm:self-auto shrink-0">
          {(['all', 'movie', 'tv'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setMediaFilter(tab)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                mediaFilter === tab
                  ? 'bg-[#0050AA] text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              {tab === 'all' ? 'All' : tab === 'movie' ? 'Movies' : 'TV Shows'}
            </button>
          ))}
        </div>
      </div>

      {/* Loading Skeleton */}
      {loading && (
        <div className="space-y-4">
          <div className="flex gap-2 overflow-hidden">
            {Array.from({ length: 7 }).map((_, i) => (
              <div
                key={i}
                className="h-9 w-28 rounded-lg bg-[#0F1420] border border-white/10 animate-pulse shrink-0"
              />
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-36 rounded-xl bg-[#0F1420] border border-white/10 animate-pulse"
              />
            ))}
          </div>
        </div>
      )}

      {/* Error State */}
      {!loading && errorMsg && (
        <div className="rounded-xl bg-[#0F1420] border border-white/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-sm text-[#CBD5E1]">{errorMsg}</p>
          <button
            type="button"
            onClick={() => void loadSchedule()}
            className="px-4 py-2 rounded-lg bg-[#FFF000] text-[#07090F] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Retry Schedule</span>
          </button>
        </div>
      )}

      {/* Day Selector & Day-Grouped Releases */}
      {!loading && !errorMsg && schedule && (
        <>
          <div
            className="flex items-center gap-2 overflow-x-auto pb-1"
            role="tablist"
            aria-label="Filter upcoming releases by day"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedDay === 'all'}
              onClick={() => setSelectedDay('all')}
              className={`px-3.5 py-2 rounded-lg border text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                selectedDay === 'all'
                  ? 'bg-[#FFF000] border-[#FFF000] text-[#07090F]'
                  : 'bg-[#0F1420] border-white/10 text-[#CBD5E1] hover:border-white/30 hover:text-white'
              }`}
            >
              <span>All 7 Days</span>
              <span
                className={`font-mono tabular-nums ${
                  selectedDay === 'all' ? 'text-[#07090F]/80' : 'text-[#94A3B8]'
                }`}
              >
                {totalMatchingCount}
              </span>
            </button>

            {filteredDays.map((day) => {
              const isSelected = selectedDay === day.date;
              const count = day.items.length;
              return (
                <button
                  key={day.date}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedDay(day.date)}
                  className={`px-3.5 py-2 rounded-lg border text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#FFF000] border-[#FFF000] text-[#07090F]'
                      : count === 0
                        ? 'bg-[#0F1420]/60 border-white/5 text-[#64748B] hover:text-[#CBD5E1] hover:border-white/20'
                        : 'bg-[#0F1420] border-white/10 text-[#CBD5E1] hover:border-white/30 hover:text-white'
                  }`}
                >
                  <span>
                    {day.shortDayLabel} · {day.formattedDate}
                  </span>
                  <span
                    className={`font-mono tabular-nums ${
                      isSelected ? 'text-[#07090F]/80' : 'text-[#94A3B8]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {visibleDays.length === 0 || (selectedDay === 'all' && totalMatchingCount === 0) ? (
            <div className="rounded-xl bg-[#0F1420] border border-white/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-white">
                  No matching releases found for this filter.
                </p>
                <p className="text-xs text-[#94A3B8]">
                  Switch back to All 7 Days or show both Movies and TV Shows to see the full schedule.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMediaFilter('all');
                  setSelectedDay('all');
                }}
                className="px-4 py-2 rounded-lg bg-[#0050AA] hover:bg-[#0060CC] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Show Full Week
              </button>
            </div>
          ) : (
            <div className="space-y-8">
              {visibleDays.map((day) => (
                <div key={day.date} className="space-y-4">
                  {/* Day Group Header */}
                  <div className="flex items-baseline justify-between gap-4 border-b border-white/10 pb-2">
                    <div className="flex items-baseline gap-2.5 min-w-0">
                      <h3 className="font-display text-base sm:text-lg font-bold text-white tracking-tight">
                        {day.dayLabel}
                      </h3>
                      <span className="text-xs font-mono text-[#94A3B8] tabular-nums">
                        {day.formattedDate}
                      </span>
                    </div>
                    <span className="text-xs font-mono text-[#94A3B8] tabular-nums shrink-0">
                      {day.items.length} {day.items.length === 1 ? 'release' : 'releases'}
                    </span>
                  </div>

                  {day.items.length === 0 ? (
                    <div className="rounded-xl bg-[#0F1420] border border-white/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <p className="text-xs sm:text-sm text-[#94A3B8]">
                        No major {mediaFilter === 'movie' ? 'movie' : mediaFilter === 'tv' ? 'TV' : ''}{' '}
                        premieres listed for {day.dayLabel} ({day.formattedDate}).
                      </p>
                      <button
                        type="button"
                        onClick={() => setSelectedDay('all')}
                        className="px-3.5 py-1.5 rounded-lg bg-[#07090F] border border-white/15 hover:border-[#FFF000] text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        View All 7 Days
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                      {day.items.map((item) => {
                        const cardKey = `${item.mediaType}_${item.tmdbId}`;
                        const posterUrl = !failedPosters.has(cardKey)
                          ? getTmdbPosterUrl(item.posterPath, 'w342')
                          : '';
                        const saved = isInWatchlist(item.mediaType, item.tmdbId);

                        const ep = item.episodeInfo;
                        const epCode = ep
                          ? `S${String(ep.seasonNumber).padStart(2, '0')}E${String(
                              ep.episodeNumber
                            ).padStart(2, '0')}`
                          : '';

                        const typeLabel =
                          item.mediaType === 'movie'
                            ? 'Movie'
                            : ep?.isPremiere
                              ? 'New Series'
                              : ep?.isSeasonPremiere
                                ? 'New Season'
                                : 'New Episode';

                        return (
                          <article
                            key={cardKey}
                            className="bg-[#0F1420] border border-white/10 hover:border-[#0050AA] rounded-xl p-3.5 flex gap-3.5 transition-colors"
                          >
                            {/* Poster Thumbnail */}
                            <button
                              type="button"
                              onClick={() => onSelectDetails(item.mediaType, item.tmdbId)}
                              aria-label={`View details for ${item.title}`}
                              className="w-20 sm:w-24 aspect-[2/3] rounded-lg overflow-hidden bg-[#07090F] shrink-0 cursor-pointer group"
                            >
                              {posterUrl ? (
                                <img
                                  src={posterUrl}
                                  alt={`${item.title} poster`}
                                  referrerPolicy="no-referrer"
                                  loading="lazy"
                                  onError={() =>
                                    setFailedPosters((prev) => new Set(prev).add(cardKey))
                                  }
                                  className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                                />
                              ) : (
                                <div className="w-full h-full flex flex-col items-center justify-center p-2 text-center gap-1.5 bg-gradient-to-b from-[#0050AA]/25 to-[#07090F]">
                                  {item.mediaType === 'tv' ? (
                                    <Tv className="w-5 h-5 text-[#94A3B8]" aria-hidden="true" />
                                  ) : (
                                    <Film className="w-5 h-5 text-[#94A3B8]" aria-hidden="true" />
                                  )}
                                  <span className="text-[10px] font-medium text-[#CBD5E1] line-clamp-2">
                                    {item.title}
                                  </span>
                                </div>
                              )}
                            </button>

                            {/* Info + Quick Actions */}
                            <div className="flex-1 min-w-0 flex flex-col justify-between gap-2.5">
                              <div className="space-y-1">
                                {/* Unboxed metadata line */}
                                <div className="flex items-center gap-1.5 text-xs text-[#94A3B8] truncate tabular-nums">
                                  <span className="text-[#FFF000] font-semibold shrink-0">
                                    {typeLabel}
                                  </span>
                                  {epCode && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="font-mono text-[#CBD5E1] shrink-0">
                                        {epCode}
                                      </span>
                                    </>
                                  )}
                                  {ep?.episodeName ? (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="truncate text-[#CBD5E1]">
                                        {ep.episodeName}
                                      </span>
                                    </>
                                  ) : (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="font-mono shrink-0">
                                        {day.formattedDate}
                                      </span>
                                      {item.voteAverage > 0 && (
                                        <>
                                          <span aria-hidden="true">·</span>
                                          <span className="font-mono text-[#CBD5E1] shrink-0">
                                            ★ {item.voteAverage.toFixed(1)}
                                          </span>
                                        </>
                                      )}
                                    </>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  onClick={() => onSelectDetails(item.mediaType, item.tmdbId)}
                                  className="font-display text-sm sm:text-base font-bold text-white hover:text-[#FFF000] transition-colors truncate block w-full text-left cursor-pointer"
                                >
                                  {item.title}
                                </button>

                                <p className="text-xs text-[#CBD5E1] line-clamp-2 leading-relaxed">
                                  {item.overview ||
                                    'Release details and cast info available on the title page.'}
                                </p>
                              </div>

                              {/* Quick Actions */}
                              <div className="flex items-center gap-2 pt-0.5 flex-wrap">
                                <button
                                  type="button"
                                  onClick={() => handleToggleMyList(item)}
                                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                                    saved
                                      ? 'bg-[#0050AA] border-[#0050AA] text-white'
                                      : 'bg-[#07090F] border-white/15 hover:border-white/40 text-white'
                                  }`}
                                >
                                  {saved ? (
                                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                  ) : (
                                    <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                                  )}
                                  <span>{saved ? 'In My List' : 'Add to My List'}</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => void handleOpenTrailer(item)}
                                  className="px-3 py-1.5 rounded-lg bg-[#FFF000] hover:brightness-95 text-[#07090F] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                                >
                                  <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                                  <span>Play Trailer</span>
                                </button>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Inline Trailer Modal */}
      {trailerModal && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${trailerModal.item.title} Trailer`}
          onClick={() => setTrailerModal(null)}
        >
          <div
            className="w-full max-w-4xl bg-[#0F1420] border border-white/15 rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="font-display text-sm sm:text-base font-bold text-white truncate">
                  {trailerModal.item.title}
                </p>
                <p className="text-xs text-[#94A3B8] truncate">
                  {trailerModal.video?.name || `Releases ${trailerModal.item.releaseDate}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTrailerModal(null)}
                className="w-8 h-8 rounded-lg bg-[#07090F] border border-white/10 text-white hover:border-white/30 flex items-center justify-center shrink-0 cursor-pointer"
                aria-label="Close trailer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="aspect-video bg-[#07090F] relative">
              {trailerModal.loading ? (
                <div className="w-full h-full flex flex-col items-center justify-center gap-3 text-[#CBD5E1]">
                  <Loader2 className="w-7 h-7 animate-spin text-[#FFF000]" aria-hidden="true" />
                  <p className="text-xs font-medium">Loading official trailer...</p>
                </div>
              ) : trailerModal.video ? (
                <iframe
                  src={`https://www.youtube.com/embed/${trailerModal.video.key}?autoplay=1&rel=0`}
                  title={trailerModal.video.name || `${trailerModal.item.title} Trailer`}
                  className="w-full h-full border-0"
                  allow="autoplay; encrypted-media; fullscreen"
                  allowFullScreen
                />
              ) : (
                <div className="w-full h-full relative flex flex-col items-center justify-center p-6 text-center">
                  {trailerModal.item.backdropPath && (
                    <img
                      src={getTmdbBackdropUrl(trailerModal.item.backdropPath, 'w780')}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover opacity-25"
                    />
                  )}
                  <div className="relative z-10 max-w-md space-y-3">
                    <Calendar className="w-8 h-8 text-[#FFF000] mx-auto" aria-hidden="true" />
                    <p className="font-display text-base font-bold text-white">
                      Trailer Not Available Yet
                    </p>
                    <p className="text-xs sm:text-sm text-[#CBD5E1]">
                      {trailerModal.error}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        const { mediaType, tmdbId } = trailerModal.item;
                        setTrailerModal(null);
                        onSelectDetails(mediaType, tmdbId);
                      }}
                      className="px-4 py-2 rounded-lg bg-[#FFF000] text-[#07090F] text-xs font-bold cursor-pointer"
                    >
                      Open Title Details
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 bg-[#07090F]/60">
              <span className="text-xs font-mono text-[#94A3B8] tabular-nums">
                Release Date: {trailerModal.item.releaseDate}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleToggleMyList(trailerModal.item)}
                  className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    isInWatchlist(trailerModal.item.mediaType, trailerModal.item.tmdbId)
                      ? 'bg-[#0050AA] border-[#0050AA] text-white'
                      : 'bg-[#0F1420] border-white/15 hover:border-white/40 text-white'
                  }`}
                >
                  {isInWatchlist(trailerModal.item.mediaType, trailerModal.item.tmdbId) ? (
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {isInWatchlist(trailerModal.item.mediaType, trailerModal.item.tmdbId)
                      ? 'In My List'
                      : 'Add to My List'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const { mediaType, tmdbId } = trailerModal.item;
                    setTrailerModal(null);
                    onSelectDetails(mediaType, tmdbId);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-[#0F1420] border border-white/15 hover:border-[#FFF000] text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  View Details
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
