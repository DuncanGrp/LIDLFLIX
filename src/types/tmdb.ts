export type MediaKind = 'movie' | 'tv';

export interface TmdbGenre {
  id: number;
  name: string;
}

export interface TmdbMediaSummary {
  id: number;
  media_type?: 'movie' | 'tv' | 'person';
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date?: string;
  first_air_date?: string;
  vote_average: number;
  vote_count: number;
  popularity: number;
  original_language?: string;
  genre_ids?: number[];
  customId?: string;
  genreLabel?: string;
}

export interface TmdbPersonSummary {
  id: number;
  media_type?: 'person';
  name: string;
  known_for_department?: string;
  profile_path: string | null;
  popularity: number;
  known_for?: TmdbMediaSummary[];
}

export interface TmdbPaginatedResponse<T> {
  page: number;
  results: T[];
  total_pages: number;
  total_results: number;
}

export interface TmdbCastMember {
  id: number;
  name: string;
  character: string;
  profile_path: string | null;
  order: number;
}

export interface TmdbCrewMember {
  id: number;
  name: string;
  job: string;
  department: string;
  profile_path: string | null;
}

export interface TmdbVideo {
  id: string;
  key: string;
  name: string;
  site: string;
  type: string;
  official: boolean;
}

export interface TmdbReleaseDateEntry {
  iso_3166_1: string;
  release_dates: Array<{
    certification: string;
    release_date: string;
    type: number;
  }>;
}

export interface TmdbContentRatingEntry {
  iso_3166_1: string;
  rating: string;
}

export interface TmdbMovieDetails extends TmdbMediaSummary {
  runtime: number | null;
  genres: TmdbGenre[];
  tagline?: string;
  status?: string;
  credits?: {
    cast: TmdbCastMember[];
    crew: TmdbCrewMember[];
  };
  videos?: {
    results: TmdbVideo[];
  };
  release_dates?: {
    results: TmdbReleaseDateEntry[];
  };
  'watch/providers'?: {
    results?: Record<
      string,
      {
        flatrate?: unknown[];
        free?: unknown[];
        ads?: unknown[];
        rent?: unknown[];
        buy?: unknown[];
      }
    >;
  };
  recommendations?: TmdbPaginatedResponse<TmdbMediaSummary>;
  similar?: TmdbPaginatedResponse<TmdbMediaSummary>;
}

export interface TmdbMovieBrief extends TmdbMediaSummary {
  runtime: number | null;
  genres?: TmdbGenre[];
  belongs_to_collection?: {
    id: number;
    name: string;
    poster_path: string | null;
    backdrop_path: string | null;
  } | null;
}

export interface TmdbCollectionPart extends TmdbMediaSummary {
  runtime?: number | null;
  genre_ids?: number[];
}

export interface TmdbCollection {
  id: number;
  name: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  parts: TmdbCollectionPart[];
}

export interface TmdbCollectionSummary {
  id: number;
  name: string;
  overview?: string;
  poster_path: string | null;
  backdrop_path: string | null;
}

export interface TmdbSeasonSummary {
  id: number;
  name: string;
  overview: string;
  poster_path: string | null;
  season_number: number;
  episode_count: number;
  air_date: string | null;
}

export interface TmdbTvDetails extends TmdbMediaSummary {
  number_of_seasons: number;
  number_of_episodes: number;
  episode_run_time?: number[];
  genres: TmdbGenre[];
  tagline?: string;
  status?: string;
  created_by?: Array<{ id: number; name: string; profile_path: string | null }>;
  seasons: TmdbSeasonSummary[];
  credits?: {
    cast: TmdbCastMember[];
    crew: TmdbCrewMember[];
  };
  videos?: {
    results: TmdbVideo[];
  };
  content_ratings?: {
    results: TmdbContentRatingEntry[];
  };
  recommendations?: TmdbPaginatedResponse<TmdbMediaSummary>;
  similar?: TmdbPaginatedResponse<TmdbMediaSummary>;
  next_episode_to_air?: TmdbEpisode | null;
  last_episode_to_air?: TmdbEpisode | null;
}

export interface TmdbEpisode {
  id: number;
  name: string;
  overview: string;
  episode_number: number;
  season_number: number;
  still_path: string | null;
  air_date: string | null;
  runtime: number | null;
  vote_average: number;
}

export interface TmdbSeasonDetails {
  id: number;
  name: string;
  overview: string;
  season_number: number;
  episodes: TmdbEpisode[];
}

export interface TmdbPersonDetails {
  id: number;
  name: string;
  biography: string;
  birthday: string | null;
  place_of_birth: string | null;
  known_for_department: string;
  profile_path: string | null;
  combined_credits?: {
    cast: Array<TmdbMediaSummary & { character?: string }>;
    crew: Array<TmdbMediaSummary & { job?: string }>;
  };
}

export interface TmdbHomeBundle {
  trendingMovies: TmdbPaginatedResponse<TmdbMediaSummary>;
  trendingAll: TmdbPaginatedResponse<TmdbMediaSummary>;
  popularMovies: TmdbPaginatedResponse<TmdbMediaSummary>;
  popularTv: TmdbPaginatedResponse<TmdbMediaSummary>;
  topRatedMovies: TmdbPaginatedResponse<TmdbMediaSummary>;
  topRatedTv: TmdbPaginatedResponse<TmdbMediaSummary>;
  upcomingMovies: TmdbPaginatedResponse<TmdbMediaSummary>;
  nowPlayingMovies: TmdbPaginatedResponse<TmdbMediaSummary>;
  popularAnime?: TmdbPaginatedResponse<TmdbMediaSummary>;
  christmasMovies?: TmdbPaginatedResponse<TmdbMediaSummary>;
  movieGenres: { genres: TmdbGenre[] };
  tvGenres: { genres: TmdbGenre[] };
}

export interface WatchlistRecord {
  mediaId: string;
  tmdbId: number;
  mediaType: MediaKind;
  title: string;
  posterPath: string;
  backdropPath: string;
  releaseYear: string;
  voteAverage: number;
  addedAtMs: number;
}

export interface HistoryRecord {
  mediaId: string;
  tmdbId: number;
  mediaType: MediaKind;
  title: string;
  posterPath: string;
  backdropPath: string;
  releaseYear: string;
  voteAverage: number;
  seasonNumber: number;
  episodeNumber: number;
  episodeTitle: string;
  progressSeconds: number;
  durationSeconds: number;
  completed: boolean;
  lastWatchedAtMs: number;
}
