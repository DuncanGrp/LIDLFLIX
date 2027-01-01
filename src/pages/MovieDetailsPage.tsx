import { useEffect, useState } from 'react';
import { ArrowLeft, Bookmark, Check, Film, Play, User as UserIcon, X } from 'lucide-react';
import { ActorDetailsModal } from '../components/ActorDetailsModal';
import { MediaCarousel } from '../components/MediaCarousel';
import { QualityBadge } from '../components/QualityBadge';
import { StreamingAvailabilityBadges } from '../components/StreamingAvailabilityBadges';
import { useLibrary } from '../context/LibraryContext';
import { useMediaQuality } from '../hooks/useMediaQuality';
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
import { MediaKind, TmdbCastMember, TmdbMovieDetails } from '../types/tmdb';

interface MovieDetailsPageProps {
  tmdbId: number;
  onBack: () => void;
  onWatchMovie: (tmdbId: number) => void;
  onWatch?: (mediaType: MediaKind, tmdbId: number) => void;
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
  onWatch,
  onSelectDetails,
  onBrowseGenre,
}: MovieDetailsPageProps) {
  const { isInWatchlist, toggleWatchlist, getHistoryEntry } = useLibrary();
  const [movie, setMovie] = useState<TmdbMovieDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [selectedActor, setSelectedActor] = useState<TmdbCastMember | null>(null);
  const quality = useMediaQuality('movie', tmdbId, movie?.release_date, {
    movieDetails: movie,
  });

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMsg('');
    setTrailerOpen(false);
    setSelectedActor(null);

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
        <div className="h-[420px] rounded-3xl glass-surface animate-pulse" />
        <div className="h-32 rounded-2xl glass-surface animate-pulse" />
      </div>
    );
  }

  if (errorMsg || !movie) {
    return (
      <div className="max-w-xl mx-auto px-6 py-20 text-center space-y-4">
        <div className="glass-surface rounded-2xl p-8 space-y-4">
          <p className="text-sm text-red-200">{errorMsg || 'Movie not found.'}</p>
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-2 rounded-xl glass-cobalt text-[#07080F] text-xs font-semibold cursor-pointer"
          >
            Go Back
          </button>
        </div>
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
      <div className="relative overflow-hidden border-b border-[#F8F7F3]/10">
        {backdropUrl && (
          <img
            src={backdropUrl}
            alt={`${title} backdrop`}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-40"
          />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#04050B] via-[#04050B]/75 to-[#04050B]/50"
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 py-8 lg:py-12 space-y-8">
          <button
            type="button"
            onClick={onBack}
            className="px-3.5 py-2 rounded-xl glass-control text-xs font-semibold text-[#CDD2E1] hover:text-[#F8F7F3] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[#F8F7F3]" />
            <span>Back</span>
          </button>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            {/* Movie Poster */}
            <div className="md:col-span-4 lg:col-span-3">
              <div className="relative aspect-[2/3] rounded-2xl overflow-hidden glass-surface max-w-[280px]">
                {quality && (
                  <div className="absolute top-3 left-3 z-10 pointer-events-none">
                    <QualityBadge quality={quality} variant="overlay" />
                  </div>
                )}
                {posterUrl ? (
                  <img
                    src={posterUrl}
                    alt={`${title} poster`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-6 text-center">
                    <span className="font-display text-xl font-bold text-[#F8F7F3]">{title}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Metadata & Actions */}
            <div className="md:col-span-8 lg:col-span-9 space-y-5">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#CDD2E1] tabular-nums">
                  <span>{year || 'TBA'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#F8F7F3] font-semibold">
                    ★ {movie.vote_average > 0 ? movie.vote_average.toFixed(1) : 'NR'}
                  </span>
                  {ageRating && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#F8F7F3]">{ageRating}</span>
                    </>
                  )}
                  {runtimeStr && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{runtimeStr}</span>
                    </>
                  )}
                  {quality && (
                    <>
                      <span aria-hidden="true">·</span>
                      <QualityBadge quality={quality} variant="inline" />
                    </>
                  )}
                </div>

                <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#F8F7F3] tracking-tight [text-wrap:balance]">
                  {title}
                </h1>

                {movie.tagline && (
                  <p className="text-sm italic text-[#A9B0C4]">{movie.tagline}</p>
                )}
              </div>

              {/* Genres as interactive unboxed links */}
              {movie.genres?.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#CDD2E1]">
                  {movie.genres.map((g, i) => (
                    <span key={g.id} className="inline-flex items-center gap-2">
                      {i > 0 && <span aria-hidden="true" className="text-[#7E8599]">·</span>}
                      <button
                        type="button"
                        onClick={() => onBrowseGenre('movie', g.id)}
                        className="hover:text-[#F8F7F3] underline-offset-4 hover:underline cursor-pointer"
                      >
                        {g.name}
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <p className="text-[15px] sm:text-base text-[#CDD2E1] leading-relaxed max-w-3xl">
                {movie.overview || 'No description available.'}
              </p>

              {director && (
                <p className="text-sm text-[#A9B0C4]">
                  Director: <span className="text-[#F8F7F3] font-medium">{director}</span>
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
                  className="px-6 py-3 rounded-xl glass-gold font-bold text-sm inline-flex items-center gap-2 cursor-pointer active:scale-[0.98]"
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
                  className={`px-5 py-3 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-all ${
                    saved
                      ? 'glass-cobalt text-[#07080F]'
                      : 'glass-control text-[#F8F7F3]'
                  }`}
                >
                  {saved ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                  <span>{saved ? 'In My List' : 'Add to My List'}</span>
                </button>

                {trailer && (
                  <button
                    type="button"
                    onClick={() => setTrailerOpen(true)}
                    className="px-5 py-3 rounded-xl glass-control text-[#F8F7F3] text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Film className="w-4 h-4 text-[#F8F7F3]" aria-hidden="true" />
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
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#F8F7F3]/10 pb-3">
              <h2 className="font-display text-xl font-bold text-[#F8F7F3]">Top Cast</h2>
              <span className="text-xs text-[#A9B0C4]">
                Click an actor to see their bio &amp; best films or shows
              </span>
            </div>
            <div className="flex gap-4 overflow-x-auto pb-2">
              {cast.map((member) => {
                const photo = getTmdbProfileUrl(member.profile_path, 'w185');
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => setSelectedActor(member)}
                    className="w-32 shrink-0 glass-surface-interactive rounded-xl overflow-hidden text-left cursor-pointer group hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F8F7F3]"
                    aria-label={`View ${member.name}'s profile and best films and shows`}
                  >
                    <div className="aspect-[3/4] bg-black/30 overflow-hidden">
                      {photo ? (
                        <img
                          src={photo}
                          alt={member.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <UserIcon className="w-8 h-8 text-[#7E8599]" />
                        </div>
                      )}
                    </div>
                    <div className="p-2.5 space-y-0.5">
                      <p className="text-xs font-semibold text-[#F8F7F3] group-hover:text-[#F8F7F3] transition-colors truncate">
                        {member.name}
                      </p>
                      <p className="text-[11px] text-[#A9B0C4] truncate">{member.character}</p>
                    </div>
                  </button>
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
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${title} Trailer`}
          onClick={() => setTrailerOpen(false)}
        >
          <div
            className="w-full max-w-4xl glass-elevated rounded-3xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[#F8F7F3]/10 flex items-center justify-between">
              <p className="font-display text-sm font-semibold text-[#F8F7F3]">{trailer.name}</p>
              <button
                type="button"
                onClick={() => setTrailerOpen(false)}
                className="w-8 h-8 rounded-xl glass-control text-[#F8F7F3] flex items-center justify-center cursor-pointer"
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
      {/* Actor Profile Modal */}
      <ActorDetailsModal
        actor={selectedActor}
        excludeMediaKey={`movie_${movie.id}`}
        onClose={() => setSelectedActor(null)}
        onSelectDetails={onSelectDetails}
        onWatch={
          onWatch ??
          ((kind, id) => {
            if (kind === 'movie') onWatchMovie(id);
            else onSelectDetails(kind, id);
          })
        }
      />
    </div>
  );
}
