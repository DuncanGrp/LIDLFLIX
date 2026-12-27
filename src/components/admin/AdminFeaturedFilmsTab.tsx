import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Film,
  Loader2,
  Play,
  Plus,
  Save,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import type { AdminCatalogItem, FeaturedFilmItem } from '../../types/admin';
import type { MediaKind, TmdbMediaSummary } from '../../types/tmdb';
import { getMediaTitle, getMediaYear, getTmdbPosterUrl, searchMovies } from '../../services/tmdb';

interface AdminFeaturedFilmsTabProps {
  featuredFilms: FeaturedFilmItem[];
  customCatalog: AdminCatalogItem[];
  onAddFeaturedFilm: (input: {
    mediaType: 'movie' | 'tv';
    tmdbId: number;
    customId?: string;
    title: string;
    year: string;
    overview: string;
    posterUrl: string;
    backdropUrl: string;
    voteAverage: number;
    spotlight?: boolean;
    order?: number;
  }) => Promise<void>;
  onUpdateFeaturedFilm: (
    item: FeaturedFilmItem,
    patch: { spotlight?: boolean; order?: number }
  ) => Promise<void>;
  onDeleteFeaturedFilm: (id: string) => Promise<void>;
  onWatchCatalog: (mediaType: MediaKind, tmdbId: number) => void;
  onSelectCatalogDetails: (mediaType: MediaKind, tmdbId: number) => void;
  onWatchCustom: (customId: string) => void;
}

export function AdminFeaturedFilmsTab({
  featuredFilms,
  customCatalog,
  onAddFeaturedFilm,
  onUpdateFeaturedFilm,
  onDeleteFeaturedFilm,
  onWatchCatalog,
  onSelectCatalogDetails,
  onWatchCustom,
}: AdminFeaturedFilmsTabProps) {
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [results, setResults] = useState<TmdbMediaSummary[]>([]);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [savingAll, setSavingAll] = useState(false);
  const [savedListNotice, setSavedListNotice] = useState(false);

  const handleSaveAllFeatured = async () => {
    if (savingAll || featuredFilms.length === 0) return;
    setSavingAll(true);
    setSavedListNotice(false);
    try {
      for (let i = 0; i < featuredFilms.length; i++) {
        const film = featuredFilms[i];
        await onUpdateFeaturedFilm(film, { order: i, spotlight: film.spotlight });
      }
      setSavedListNotice(true);
      window.setTimeout(() => setSavedListNotice(false), 3500);
    } finally {
      setSavingAll(false);
    }
  };

  const existingIds = useMemo(() => {
    return new Set(featuredFilms.map((f) => f.id));
  }, [featuredFilms]);

  const customMovieAdditions = useMemo(
    () => customCatalog.filter((item) => item.mediaType === 'movie'),
    [customCatalog]
  );

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = query.trim();
    if (!clean) {
      setResults([]);
      return;
    }
    setSearching(true);
    setSearchError('');
    try {
      const res = await searchMovies(clean, 1);
      setResults((res.results || []).slice(0, 12));
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Movie search failed.');
    } finally {
      setSearching(false);
    }
  };

  const handleFeatureTmdbMovie = async (movie: TmdbMediaSummary) => {
    const key = `movie_${movie.id}`;
    setBusyKey(key);
    setSearchError('');
    try {
      await onAddFeaturedFilm({
        mediaType: 'movie',
        tmdbId: movie.id,
        title: getMediaTitle(movie),
        year: getMediaYear(movie),
        overview: movie.overview || '',
        posterUrl: movie.poster_path || '',
        backdropUrl: movie.backdrop_path || movie.poster_path || '',
        voteAverage: movie.vote_average || 0,
        spotlight: true,
        order: featuredFilms.length,
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleFeatureCustomMovie = async (item: AdminCatalogItem) => {
    const key = item.source === 'custom' ? `custom_${item.id}` : `movie_${item.tmdbId || 0}`;
    setBusyKey(key);
    try {
      await onAddFeaturedFilm({
        mediaType: item.mediaType,
        tmdbId: item.tmdbId || 0,
        customId: item.source === 'custom' ? item.id : '',
        title: item.title,
        year: item.year,
        overview: item.overview,
        posterUrl: item.posterUrl,
        backdropUrl: item.backdropUrl || item.posterUrl,
        voteAverage: item.voteAverage,
        spotlight: true,
        order: featuredFilms.length,
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= featuredFilms.length) return;
    const current = featuredFilms[index];
    const swapTarget = featuredFilms[targetIndex];
    setBusyKey(current.id);
    try {
      await Promise.all([
        onUpdateFeaturedFilm(current, { order: targetIndex }),
        onUpdateFeaturedFilm(swapTarget, { order: index }),
      ]);
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <section className="space-y-8">
      {/* Search & Feature Film Panel */}
      <div className="glass-surface rounded-2xl p-6 space-y-5">
        <div>
          <h2 className="font-display text-xl font-bold text-[#FFFFFF]">
            Feature Films on Homepage
          </h2>
          <p className="text-xs text-[#B3B3B3] mt-0.5">
            Search films to pin them to the Homepage Hero Spotlight and the Featured Films carousel.
          </p>
        </div>

        <form
          onSubmit={(e) => void handleSearch(e)}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
        >
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#B3B3B3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search film title to feature on Homepage..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl glass-control focus:border-[#E61E2A] focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080]"
            />
          </div>

          <button
            type="submit"
            disabled={searching}
            className="px-5 py-2.5 rounded-xl glass-gold text-sm font-bold cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {searching ? 'Searching...' : 'Search Films'}
          </button>
        </form>

        {searchError && (
          <p role="alert" className="text-xs text-[#FCA5A5]">
            {searchError}
          </p>
        )}

        {results.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {results.map((movie) => {
              const id = `movie_${movie.id}`;
              const alreadyFeatured = existingIds.has(id);
              const poster = getTmdbPosterUrl(movie.poster_path, 'w185');
              const title = getMediaTitle(movie);
              const year = getMediaYear(movie);

              return (
                <div
                  key={id}
                  className="glass-control rounded-xl p-3 flex items-center gap-3.5"
                >
                  <div className="w-12 h-18 rounded-lg overflow-hidden bg-black/40 shrink-0">
                    {poster ? (
                      <img
                        src={poster}
                        alt={title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#808080]">
                        <Film className="w-4 h-4" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <p className="font-display text-sm font-semibold text-[#FFFFFF] truncate">
                      {title}
                    </p>
                    <p className="text-xs font-mono text-[#B3B3B3] tabular-nums">
                      {year || 'TBA'}
                      {movie.vote_average > 0 ? ` · ★ ${movie.vote_average.toFixed(1)}` : ''}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={alreadyFeatured || busyKey === id}
                    onClick={() => void handleFeatureTmdbMovie(movie)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-all ${
                      alreadyFeatured
                        ? 'glass-control text-emerald-300 cursor-default'
                        : 'glass-gold disabled:opacity-60'
                    }`}
                  >
                    {alreadyFeatured ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Featured</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        <span>{busyKey === id ? 'Saving...' : 'Feature'}</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {customMovieAdditions.length > 0 && (
          <div className="pt-2 border-t border-[#FFFFFF]/10 space-y-3">
            <p className="text-xs font-mono uppercase tracking-wider text-[#B3B3B3]">
              Or Feature From Published Admin Films
            </p>
            <div className="flex flex-wrap gap-2">
              {customMovieAdditions.map((item) => {
                const featureId =
                  item.source === 'custom' ? `custom_${item.id}` : `movie_${item.tmdbId || 0}`;
                const alreadyFeatured = existingIds.has(featureId);
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={alreadyFeatured || busyKey === featureId}
                    onClick={() => void handleFeatureCustomMovie(item)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                      alreadyFeatured ? 'glass-control text-emerald-300' : 'glass-control text-[#FFFFFF]'
                    }`}
                  >
                    {alreadyFeatured ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Plus className="w-3.5 h-3.5 text-[#FFFFFF]" />
                    )}
                    <span>{item.title}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Currently Featured List */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#FFFFFF]/10 pb-3">
          <div>
            <h2 className="font-display text-xl font-bold text-[#FFFFFF]">
              Active Homepage Featured Films
            </h2>
            <p className="text-xs text-[#B3B3B3]">
              Titles marked Hero Spotlight appear in the main top banner rotation; all titles appear in the Featured Films carousel.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono text-[#B3B3B3] tabular-nums">
              {featuredFilms.length} {featuredFilms.length === 1 ? 'film' : 'films'}
            </span>
            {featuredFilms.length > 0 && (
              <button
                type="button"
                disabled={savingAll || busyKey !== null}
                onClick={() => void handleSaveAllFeatured()}
                className="px-4 py-2 rounded-xl glass-gold text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                {savingAll ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : savedListNotice ? (
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>
                  {savingAll
                    ? 'Saving...'
                    : savedListNotice
                      ? 'Saved!'
                      : 'Save Featured List'}
                </span>
              </button>
            )}
          </div>
        </div>

        {featuredFilms.length === 0 ? (
          <div className="glass-surface rounded-2xl p-8 text-center space-y-1.5">
            <p className="font-display text-base font-semibold text-[#FFFFFF]">
              No films featured yet
            </p>
            <p className="text-sm text-[#B3B3B3]">
              Search for any film above to feature it at the top of the LIDLFLIX Homepage.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {featuredFilms.map((item, idx) => {
              const poster = getTmdbPosterUrl(item.posterUrl, 'w185');
              const confirmingRemove = confirmRemoveId === item.id;
              const isBusy = busyKey === item.id;

              return (
                <article
                  key={item.id}
                  className="glass-surface rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4 min-w-0 flex-1">
                    <span className="font-mono text-xs font-bold text-[#FFFFFF] tabular-nums w-6 shrink-0">
                      #{idx + 1}
                    </span>

                    <div className="w-12 h-18 rounded-lg overflow-hidden bg-black/40 shrink-0">
                      {poster ? (
                        <img
                          src={poster}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#808080]">
                          <Film className="w-4 h-4" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-display text-base font-bold text-[#FFFFFF] truncate">
                          {item.title}
                        </p>
                        {item.spotlight && (
                          <span className="font-mono text-[11px] uppercase text-[#FFFFFF]">
                            · Hero Spotlight
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-mono text-[#B3B3B3] tabular-nums">
                        {item.year || 'TBA'}
                        {item.voteAverage > 0 ? ` · ★ ${item.voteAverage.toFixed(1)}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0 || isBusy}
                      onClick={() => void handleMove(idx, -1)}
                      className="w-8 h-8 rounded-lg glass-control flex items-center justify-center text-[#D2D2D2] hover:text-[#FFFFFF] cursor-pointer disabled:opacity-35"
                      title="Move up"
                      aria-label={`Move ${item.title} up`}
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      disabled={idx === featuredFilms.length - 1 || isBusy}
                      onClick={() => void handleMove(idx, 1)}
                      className="w-8 h-8 rounded-lg glass-control flex items-center justify-center text-[#D2D2D2] hover:text-[#FFFFFF] cursor-pointer disabled:opacity-35"
                      title="Move down"
                      aria-label={`Move ${item.title} down`}
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setBusyKey(item.id);
                        void onUpdateFeaturedFilm(item, { spotlight: !item.spotlight }).finally(() =>
                          setBusyKey(null)
                        );
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                        item.spotlight
                          ? 'glass-cobalt text-[#141414]'
                          : 'glass-control text-[#D2D2D2]'
                      }`}
                    >
                      <Star
                        className={`w-3.5 h-3.5 ${
                          item.spotlight ? 'text-[#141414] fill-[#141414]' : ''
                        }`}
                      />
                      <span>{item.spotlight ? 'Spotlight ON' : 'Spotlight OFF'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (item.customId) {
                          onWatchCustom(item.customId);
                        } else if (item.tmdbId > 0) {
                          onWatchCatalog(item.mediaType, item.tmdbId);
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg glass-gold text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Watch</span>
                    </button>

                    {!item.customId && item.tmdbId > 0 && (
                      <button
                        type="button"
                        onClick={() => onSelectCatalogDetails(item.mediaType, item.tmdbId)}
                        className="px-2.5 py-1.5 rounded-lg glass-control text-xs font-semibold text-[#FFFFFF] cursor-pointer"
                      >
                        Details
                      </button>
                    )}

                    {confirmingRemove ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setBusyKey(item.id);
                            void onDeleteFeaturedFilm(item.id).finally(() => {
                              setBusyKey(null);
                              setConfirmRemoveId(null);
                            });
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#E61E2A] text-[#141414] text-xs font-bold cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveId(null)}
                          className="px-2 py-1.5 rounded-lg glass-control text-xs text-[#D2D2D2] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveId(item.id)}
                        className="w-8 h-8 rounded-lg glass-control hover:!border-[#E61E2A]/70 text-[#FCA5A5] flex items-center justify-center cursor-pointer"
                        aria-label={`Remove ${item.title} from featured`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
