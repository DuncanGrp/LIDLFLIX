import { useEffect, useState } from 'react';
import { formatUkIsoDate } from '../utils/ukFormat';
import { ArrowLeft, Bookmark, Check, Play, Tv, User as UserIcon } from 'lucide-react';
import { ActorDetailsModal } from '../components/ActorDetailsModal';
import { MediaCarousel } from '../components/MediaCarousel';
import { QualityBadge } from '../components/QualityBadge';
import { StreamingAvailabilityBadges } from '../components/StreamingAvailabilityBadges';
import { useLibrary } from '../context/LibraryContext';
import { useMediaQuality } from '../hooks/useMediaQuality';
import {
  getMediaTitle,
  getMediaYear,
  getTmdbBackdropUrl,
  getTmdbPosterUrl,
  getTmdbProfileUrl,
  getTmdbStillUrl,
  getTvAgeRating,
  getTvDetails,
  getTvSeasonDetails,
} from '../services/tmdb';
import { MediaKind, TmdbCastMember, TmdbSeasonDetails, TmdbTvDetails } from '../types/tmdb';

interface TvDetailsPageProps {
  tmdbId: number;
  onBack: () => void;
  onWatchEpisode: (tmdbId: number, season: number, episode: number) => void;
  onWatch?: (mediaType: MediaKind, tmdbId: number) => void;
  onSelectDetails: (mediaType: MediaKind, tmdbId: number) => void;
  onBrowseGenre: (mediaType: MediaKind, genreId: number) => void;
}

export function TvDetailsPage({
  tmdbId,
  onBack,
  onWatchEpisode,
  onWatch,
  onSelectDetails,
  onBrowseGenre,
}: TvDetailsPageProps) {
  const { isInWatchlist, toggleWatchlist, getHistoryEntry } = useLibrary();
  const [tv, setTv] = useState<TmdbTvDetails | null>(null);
  const [selectedSeason, setSelectedSeason] = useState<number>(1);
  const [seasonDetails, setSeasonDetails] = useState<TmdbSeasonDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [seasonLoading, setSeasonLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [selectedActor, setSelectedActor] = useState<TmdbCastMember | null>(null);

  const history = getHistoryEntry('tv', tmdbId);
  const quality = useMediaQuality('tv', tmdbId, tv?.first_air_date);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMsg('');
    setSelectedActor(null);

    getTvDetails(tmdbId)
      .then((data) => {
        if (cancelled) return;
        setTv(data);
        const regularSeasons = (data.seasons || []).filter((s) => s.season_number >= 1);
        const firstSeason = regularSeasons[0]?.season_number ?? data.seasons?.[0]?.season_number ?? 1;
        const preferred =
          history?.seasonNumber && history.seasonNumber >= 1
            ? history.seasonNumber
            : firstSeason;
        setSelectedSeason(preferred);
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to load TV show details.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tmdbId]);

  useEffect(() => {
    if (!tv) return;
    let cancelled = false;
    setSeasonLoading(true);

    getTvSeasonDetails(tmdbId, selectedSeason)
      .then((data) => {
        if (!cancelled) setSeasonDetails(data);
      })
      .catch(() => {
        if (!cancelled) setSeasonDetails(null);
      })
      .finally(() => {
        if (!cancelled) setSeasonLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [tmdbId, selectedSeason, tv]);

  if (loading) {
    return (
      <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 py-10 space-y-6">
        <div className="h-[400px] rounded-3xl glass-surface animate-pulse" />
        <div className="h-64 rounded-2xl glass-surface animate-pulse" />
      </div>
    );
  }

  if (errorMsg || !tv) {
    return (
      <div className="max-w-xl mx-auto px-6 py-20 text-center space-y-4">
        <div className="glass-surface rounded-2xl p-8 space-y-4">
          <p className="text-sm text-red-200">{errorMsg || 'TV show not found.'}</p>
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-2 rounded-xl glass-cobalt text-[#FFFFFF] text-xs font-semibold cursor-pointer"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  const title = getMediaTitle(tv);
  const year = getMediaYear(tv);
  const backdropUrl = getTmdbBackdropUrl(tv.backdrop_path, 'w1280');
  const posterUrl = getTmdbPosterUrl(tv.poster_path, 'w500');
  const ageRating = getTvAgeRating(tv);
  const cast = (tv.credits?.cast || []).slice(0, 12);
  const seasons = (tv.seasons || []).filter((s) => s.episode_count > 0);
  const episodes = seasonDetails?.episodes || [];
  const recommendations = tv.recommendations?.results || tv.similar?.results || [];
  const saved = isInWatchlist('tv', tv.id);

  const resumeSeason = history?.seasonNumber && history.seasonNumber >= 1 ? history.seasonNumber : 1;
  const resumeEpisode = history?.episodeNumber && history.episodeNumber >= 1 ? history.episodeNumber : 1;

  return (
    <div className="pb-20">
      {/* Show Backdrop Header */}
      <div className="relative overflow-hidden border-b border-[#FFFFFF]/10">
        {backdropUrl && (
          <img
            src={backdropUrl}
            alt={`${title} backdrop`}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-40"
          />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#0F0F0F] via-[#0F0F0F]/75 to-[#0F0F0F]/50"
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 py-8 lg:py-12 space-y-8">
          <button
            type="button"
            onClick={onBack}
            className="px-3.5 py-2 rounded-xl glass-control text-xs font-semibold text-[#D2D2D2] hover:text-[#FFFFFF] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[#FFFFFF]" />
            <span>Back</span>
          </button>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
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
                    <span className="font-display text-xl font-bold text-[#FFFFFF]">{title}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="md:col-span-8 lg:col-span-9 space-y-5">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#D2D2D2] tabular-nums">
                  <span>{year || 'TBA'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#FFFFFF] font-semibold">
                    ★ {tv.vote_average > 0 ? tv.vote_average.toFixed(1) : 'NR'}
                  </span>
                  {ageRating && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#FFFFFF]">{ageRating}</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>
                    {tv.number_of_seasons} {tv.number_of_seasons === 1 ? 'Season' : 'Seasons'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{tv.number_of_episodes} Episodes</span>
                  {quality && (
                    <>
                      <span aria-hidden="true">·</span>
                      <QualityBadge quality={quality} variant="inline" />
                    </>
                  )}
                </div>

                <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#FFFFFF] tracking-tight [text-wrap:balance]">
                  {title}
                </h1>
              </div>

              {tv.genres?.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#D2D2D2]">
                  {tv.genres.map((g, i) => (
                    <span key={g.id} className="inline-flex items-center gap-2">
                      {i > 0 && <span aria-hidden="true" className="text-[#808080]">·</span>}
                      <button
                        type="button"
                        onClick={() => onBrowseGenre('tv', g.id)}
                        className="hover:text-[#FFFFFF] underline-offset-4 hover:underline cursor-pointer"
                      >
                        {g.name}
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <p className="text-[15px] sm:text-base text-[#D2D2D2] leading-relaxed max-w-3xl">
                {tv.overview || 'No description available.'}
              </p>

              {/* Streaming Platform Availability Quick Badges */}
              <div className="pt-1">
                <StreamingAvailabilityBadges
                  mediaType="tv"
                  tmdbId={tv.id}
                  variant="badge-row"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onWatchEpisode(tv.id, resumeSeason, resumeEpisode)}
                  className="px-6 py-3 rounded-xl glass-gold font-bold text-sm inline-flex items-center gap-2 cursor-pointer active:scale-[0.98]"
                >
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>
                    {history?.seasonNumber
                      ? `Resume S${String(resumeSeason).padStart(2, '0')}E${String(resumeEpisode).padStart(2, '0')}`
                      : 'Watch S01E01'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void toggleWatchlist({
                      tmdbId: tv.id,
                      mediaType: 'tv',
                      title,
                      posterPath: tv.poster_path,
                      backdropPath: tv.backdrop_path,
                      releaseYear: year,
                      voteAverage: tv.vote_average || 0,
                    })
                  }
                  className={`px-5 py-3 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-all ${
                    saved
                      ? 'glass-cobalt text-[#FFFFFF]'
                      : 'glass-control text-[#FFFFFF]'
                  }`}
                >
                  {saved ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                  <span>{saved ? 'In My List' : 'Add to My List'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Streaming Availability Card & Season Selector & Episodes */}
      <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 pt-10 space-y-12">
        <StreamingAvailabilityBadges mediaType="tv" tmdbId={tv.id} variant="card" />

        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#FFFFFF]/10 pb-4">
            <h2 className="font-display text-2xl font-bold text-[#FFFFFF]">Episodes</h2>

            <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
              {seasons.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedSeason(s.season_number)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                    selectedSeason === s.season_number
                      ? 'glass-cobalt text-[#FFFFFF]'
                      : 'glass-control text-[#D2D2D2] hover:text-[#FFFFFF]'
                  }`}
                >
                  {s.season_number === 0 ? 'Specials' : `Season ${s.season_number}`}
                </button>
              ))}
            </div>
          </div>

          {seasonLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-28 rounded-2xl glass-surface animate-pulse" />
              ))}
            </div>
          ) : episodes.length === 0 ? (
            <p className="text-sm text-[#B3B3B3]">No episode details found for this season.</p>
          ) : (
            <div className="space-y-3">
              {episodes.map((ep) => {
                const stillUrl = getTmdbStillUrl(ep.still_path, 'w300');
                const isLastWatched =
                  history?.seasonNumber === ep.season_number &&
                  history?.episodeNumber === ep.episode_number;

                return (
                  <button
                    key={ep.id}
                    type="button"
                    onClick={() => onWatchEpisode(tv.id, ep.season_number, ep.episode_number)}
                    className={`w-full text-left rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row gap-4 items-start sm:items-center cursor-pointer group ${
                      isLastWatched
                        ? 'glass-cobalt/80 glass-surface-interactive !border-[#FFD100]/50'
                        : 'glass-surface-interactive'
                    }`}
                  >
                    <div className="w-full sm:w-48 aspect-video rounded-xl overflow-hidden bg-black/40 relative shrink-0">
                      {stillUrl ? (
                        <img
                          src={stillUrl}
                          alt={ep.name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Tv className="w-6 h-6 text-[#808080]" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <span className="w-10 h-10 rounded-full bg-[#FFFFFF] text-[#141414] flex items-center justify-center">
                          <Play className="w-4 h-4 fill-current" />
                        </span>
                      </div>
                    </div>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#B3B3B3] tabular-nums">
                        <span className="text-[#FFFFFF] font-semibold">
                          E{String(ep.episode_number).padStart(2, '0')}
                        </span>
                        {ep.runtime && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{ep.runtime}m</span>
                          </>
                        )}
                        {ep.air_date && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{formatUkIsoDate(ep.air_date)}</span>
                          </>
                        )}
                        {isLastWatched && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#FFFFFF]">Last Watched</span>
                          </>
                        )}
                      </div>

                      <h3 className="font-display text-base sm:text-lg font-semibold text-[#FFFFFF] group-hover:text-[#FFFFFF] transition-colors">
                        {ep.name}
                      </h3>

                      <p className="text-sm text-[#D2D2D2] leading-relaxed line-clamp-2">
                        {ep.overview || 'No episode description available.'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {cast.length > 0 && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#FFFFFF]/10 pb-3">
              <h2 className="font-display text-xl font-bold text-[#FFFFFF]">Series Cast</h2>
              <span className="text-xs text-[#B3B3B3]">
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
                    className="w-32 shrink-0 glass-surface-interactive rounded-xl overflow-hidden text-left cursor-pointer group hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFFFFF]"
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
                          <UserIcon className="w-8 h-8 text-[#808080]" />
                        </div>
                      )}
                    </div>
                    <div className="p-2.5 space-y-0.5">
                      <p className="text-xs font-semibold text-[#FFFFFF] group-hover:text-[#FFFFFF] transition-colors truncate">
                        {member.name}
                      </p>
                      <p className="text-[11px] text-[#B3B3B3] truncate">{member.character}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        <MediaCarousel
          title="Recommended TV Shows"
          items={recommendations}
          mediaKindOverride="tv"
          onSelectDetails={onSelectDetails}
          onQuickWatch={(_, id) => onWatchEpisode(id, 1, 1)}
        />
      </div>

      {/* Actor Profile Modal */}
      <ActorDetailsModal
        actor={selectedActor}
        excludeMediaKey={`tv_${tv.id}`}
        onClose={() => setSelectedActor(null)}
        onSelectDetails={onSelectDetails}
        onWatch={
          onWatch ??
          ((kind, id) => {
            if (kind === 'tv') onWatchEpisode(id, 1, 1);
            else onSelectDetails(kind, id);
          })
        }
      />
    </div>
  );
}
