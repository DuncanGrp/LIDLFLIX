import { useEffect, useState } from 'react';
import { ArrowLeft, Bookmark, Check, Film, Play, User as UserIcon, X } from 'lucide-react';
import { MediaCarousel } from '../components/MediaCarousel';
import { StreamingAvailabilityBadges } from '../components/StreamingAvailabilityBadges';
import { useLibrary } from '../context/LibraryContext';
import {
  getBestTrailer,
  getMediaTitle,
  getMediaYear,
  getMovieAgeRating,
  getMovieDetails,
  getMovieDirector,
  getTmdbBackdropUrl,
  getTmdbPosterUrl,
  getTmdbProfileUrl,
} from '../services/tmdb';
import { MediaKind, TmdbMovieDetails } from '../types/tmdb';

interface MovieDetailsPageProps {
  tmdbId: number;
  onBack: () => void;
  onWatchMovie: (tmdbId: number) => void;
  onSelectDetails: (mediaType: MediaKind, tmdbId: number) => void;
  onBrowseGenre: (mediaType: MediaKind, genreId: number) => void;
}

function formatRuntime(minutes: number | null): string {
  if (!minutes || minutes <= 0) return '';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function MovieDetailsPage({
  tmdbId,
  onBack,
  onWatchMovie,
  onSelectDetails,
  onBrowseGenre,
}: MovieDetailsPageProps) {
  const { isInWatchlist, toggleWatchlist, getHistoryEntry } = useLibrary();
  const [movie, setMovie] = useState<TmdbMovieDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [trailerOpen, setTrailerOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMsg('');
    setTrailerOpen(false);

    getMovieDetails(tmdbId)
      .then((data) => {
        if (!cancelled) setMovie(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to load movie details.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [tmdbId]);

  if (loading) {
    return (
      <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 py-10 space-y-6">
        <div className="h-[420px] rounded-2xl bg-[#0F1420] animate-pulse" />
        <div className="h-32 rounded-2xl bg-[#0F1420] animate-pulse" />
      </div>
    );
  }

  if (errorMsg || !movie) {
    return (
      <div className="max-w-xl mx-auto px-6 py-20 text-center space-y-4">
        <p className="text-sm text-red-200">{errorMsg || 'Movie not found.'}</p>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-lg bg-[#0050AA] text-white text-xs font-semibold cursor-pointer"
        >
          Go Back
        </button>
      </div>
    );
  }

  const title = getMediaTitle(movie);
  const year = getMediaYear(movie);
  const backdropUrl = getTmdbBackdropUrl(movie.backdrop_path, 'w1280');
  const posterUrl = getTmdbPosterUrl(movie.poster_path, 'w500');
  const ageRating = getMovieAgeRating(movie);
  const director = getMovieDirector(movie);
  const runtimeStr = formatRuntime(movie.runtime);
  const trailer = getBestTrailer(movie.videos);
  const cast = (movie.credits?.cast || []).slice(0, 12);
  const similarMovies = movie.similar?.results || [];
  const recommendedMovies = movie.recommendations?.results || [];
  const saved = isInWatchlist('movie', movie.id);
  const history = getHistoryEntry('movie', movie.id);

  return (
    <div className="pb-20">
      {/* Large Backdrop Header */}
      <div className="relative bg-[#07090F] border-b border-white/10">
        {backdropUrl && (
          <img
            src={backdropUrl}
            alt={`${title} backdrop`}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-40"
          />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#07090F] via-[#07090F]/80 to-[#07090F]/55"
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 py-8 lg:py-12 space-y-8">
          <button
            type="button"
            onClick={onBack}
            className="text-xs font-semibold text-[#CBD5E1] hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            {/* Movie Poster */}
            <div className="md:col-span-4 lg:col-span-3">
              <div className="aspect-[2/3] rounded-2xl overflow-hidden bg-[#0F1420] border border-white/15 shadow-2xl max-w-[280px]">
                {posterUrl ? (
                  <img
                    src={posterUrl}
                    alt={`${title} poster`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-6 text-center">
                    <span className="font-display text-xl font-bold text-white">{title}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Metadata & Actions */}
            <div className="md:col-span-8 lg:col-span-9 space-y-5">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#CBD5E1] tabular-nums">
                  <span>{year || 'TBA'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#FFF000] font-semibold">
                    ★ {movie.vote_average > 0 ? movie.vote_average.toFixed(1) : 'NR'}
                  </span>
                  {ageRating && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-white">{ageRating}</span>
                    </>
                  )}
                  {runtimeStr && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{runtimeStr}</span>
                    </>
                  )}
                </div>

                <h1 className="font-display text-3xl sm:text-5xl font-bold text-white tracking-tight [text-wrap:balance]">
                  {title}
                </h1>

                {movie.tagline && (
                  <p className="text-sm italic text-[#94A3B8]">{movie.tagline}</p>
                )}
              </div>

              {/* Genres as interactive unboxed links */}
              {movie.genres?.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#CBD5E1]">
                  {movie.genres.map((g, i) => (
                    <span key={g.id} className="inline-flex items-center gap-2">
                      {i > 0 && <span aria-hidden="true" className="text-[#64748B]">·</span>}
                      <button
                        type="button"
                        onClick={() => onBrowseGenre('movie', g.id)}
                        className="hover:text-[#FFF000] underline-offset-4 hover:underline cursor-pointer"
                      >
                        {g.name}
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <p className="text-[15px] sm:text-base text-[#E2E8F0] leading-relaxed max-w-3xl">
                {movie.overview || 'No description available.'}
              </p>

              {director && (
                <p className="text-sm text-[#94A3B8]">
                  Director: <span className="text-white font-medium">{director}</span>
                </p>
              )}

              {/* Streaming Platform Availability Quick Badges */}
              <div className="pt-1">
                <StreamingAvailabilityBadges
                  mediaType="movie"
                  tmdbId={movie.id}
                  variant="badge-row"
                />
              </div>

              {/* Primary Buttons */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onWatchMovie(movie.id)}
                  className="px-6 py-3 rounded-lg bg-[#FFF000] hover:brightness-95 text-[#07090F] font-bold text-sm inline-flex items-center gap-2 cursor-pointer transition-transform active:scale-[0.98]"
                >
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>
                    {history && history.progressSeconds > 15 && !history.completed
                      ? 'Resume Watching'
                      : 'Watch Now'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void toggleWatchlist({
                      tmdbId: movie.id,
                      mediaType: 'movie',
                      title,
                      posterPath: movie.poster_path,
                      backdropPath: movie.backdrop_path,
                      releaseYear: year,
                      voteAverage: movie.vote_average || 0,
                    })
                  }
                  className={`px-5 py-3 rounded-lg border text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                    saved
                      ? 'bg-[#0050AA] border-[#0050AA] text-white'
                      : 'bg-[#0F1420] border-white/20 hover:border-white/40 text-white'
                  }`}
                >
                  {saved ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                  <span>{saved ? 'In My List' : 'Add to My List'}</span>
                </button>

                {trailer && (
                  <button
                    type="button"
                    onClick={() => setTrailerOpen(true)}
                    className="px-5 py-3 rounded-lg bg-[#0F1420] border border-white/20 hover:border-[#FFF000] text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <Film className="w-4 h-4 text-[#FFF000]" aria-hidden="true" />
                    <span>Watch Trailer</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Streaming Availability Card & Cast & Recommendations */}
      <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 pt-10 space-y-12">
        <StreamingAvailabilityBadges mediaType="movie" tmdbId={movie.id} variant="card" />

        {cast.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-display text-xl font-bold text-white border-b border-white/10 pb-3">
              Top Cast
            </h2>
            <div className="flex gap-4 overflow-x-auto pb-2">
              {cast.map((member) => {
                const photo = getTmdbProfileUrl(member.profile_path, 'w185');
                return (
                  <div
                    key={member.id}
                    className="w-32 shrink-0 bg-[#0F1420] border border-white/10 rounded-xl overflow-hidden"
                  >
                    <div className="aspect-[3/4] bg-[#07090F]">
                      {photo ? (
                        <img
                          src={photo}
                          alt={member.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <UserIcon className="w-8 h-8 text-[#64748B]" />
                        </div>
                      )}
                    </div>
                    <div className="p-2.5 space-y-0.5">
                      <p className="text-xs font-semibold text-white truncate">{member.name}</p>
                      <p className="text-[11px] text-[#94A3B8] truncate">{member.character}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <MediaCarousel
          title="Similar Movies"
          items={similarMovies}
          mediaKindOverride="movie"
          onSelectDetails={onSelectDetails}
          onQuickWatch={(_, id) => onWatchMovie(id)}
        />

        <MediaCarousel
          title="Recommended Movies"
          items={recommendedMovies}
          mediaKindOverride="movie"
          onSelectDetails={onSelectDetails}
          onQuickWatch={(_, id) => onWatchMovie(id)}
        />
      </div>

      {/* Trailer Modal */}
      {trailerOpen && trailer && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${title} Trailer`}
          onClick={() => setTrailerOpen(false)}
        >
          <div
            className="w-full max-w-4xl bg-[#0F1420] border border-white/15 rounded-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
              <p className="font-display text-sm font-semibold text-white">{trailer.name}</p>
              <button
                type="button"
                onClick={() => setTrailerOpen(false)}
                className="w-8 h-8 rounded-lg bg-[#07090F] text-white flex items-center justify-center cursor-pointer"
                aria-label="Close trailer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="aspect-video bg-black">
              <iframe
                src={`https://www.youtube.com/embed/${trailer.key}?autoplay=1&rel=0`}
                title={trailer.name}
                className="w-full h-full border-0"
                allow="autoplay; encrypted-media; fullscreen"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
