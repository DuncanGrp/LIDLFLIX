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
  Star,
  Trash2,
} from 'lucide-react';
import type { AdminCatalogItem, FeaturedFilmItem } from '../../types/admin';
import type { MediaKind, TmdbMediaSummary } from '../../types/tmdb';
import { getMediaTitle, getMediaYear, getTmdbPosterUrl, searchMovies } from '../../services/tmdb';
import {
  AdminIconTile,
  AdminPill,
  AdminSearchField,
  AdminSectionHeader,
} from './AdminUI';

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
        <AdminSectionHeader
          icon={Film}
          accent="gold"
          eyebrow="Homepage Spotlight"
          title="Feature Films on Homepage"
          description="Search films to pin them to the Homepage Hero Spotlight and the Featured Films carousel."
          className="border-b border-[#F8F7F3]/10 pb-4"
        />

        <form
          onSubmit={(e) => void handleSearch(e)}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
        >
          <AdminSearchField
            value={query}
            onChange={setQuery}
            placeholder="Search film title to feature on Homepage..."
            className="flex-1"
          />

          <button
            type="submit"
            disabled={searching}
            className="px-5 py-2.5 rounded-xl glass-gold text-sm font-bold cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {searching ? 'Searching...' : 'Search Films'}
          </button>
        </form>

        {searchError && (
          <p role="alert" className="text-xs text-[#FF9AA6]">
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
                      <div className="w-full h-full flex items-center justify-center text-[#7E8599]">
                        <Film className="w-4 h-4" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <p className="font-display text-sm font-semibold text-[#F8F7F3] truncate">
                      {title}
                    </p>
                    <p className="text-xs font-mono text-[#A9B0C4] tabular-nums">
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
          <div className="pt-2 border-t border-[#F8F7F3]/10 space-y-3">
            <p className="text-xs font-mono uppercase tracking-wider text-[#A9B0C4]">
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
                      alreadyFeatured ? 'glass-control text-emerald-300' : 'glass-control text-[#F8F7F3]'
                    }`}
                  >
                    {alreadyFeatured ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Plus className="w-3.5 h-3.5 text-[#F8F7F3]" />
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
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F8F7F3]/10 pb-3">
          <div className="flex items-center gap-3 min-w-0">
            <AdminIconTile icon={Film} accent="gold" size="md" />
            <div>
              <h2 className="font-display text-xl font-bold text-[#F8F7F3]">
                Active Homepage Featured Films
              </h2>
              <p className="text-xs text-[#A9B0C4]">
                Titles marked Hero Spotlight appear in the main top banner rotation; all titles appear in the Featured Films carousel.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <AdminPill tone="gold">
              {featuredFilms.length} {featuredFilms.length === 1 ? 'film' : 'films'}
            </AdminPill>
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
            <p className="font-display text-base font-semibold text-[#F8F7F3]">
              No films featured yet
            </p>
            <p className="text-sm text-[#A9B0C4]">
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
                    <span className="font-mono text-xs font-bold text-[#F8F7F3] tabular-nums w-6 shrink-0">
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
                        <div className="w-full h-full flex items-center justify-center text-[#7E8599]">
                          <Film className="w-4 h-4" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-display text-base font-bold text-[#F8F7F3] truncate">
                          {item.title}
                        </p>
                        {item.spotlight && (
                          <span className="font-mono text-[11px] uppercase text-[#F8F7F3]">
                            · Hero Spotlight
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-mono text-[#A9B0C4] tabular-nums">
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
                      className="w-8 h-8 rounded-lg glass-control flex items-center justify-center text-[#CDD2E1] hover:text-[#F8F7F3] cursor-pointer disabled:opacity-35"
                      title="Move up"
                      aria-label={`Move ${item.title} up`}
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      disabled={idx === featuredFilms.length - 1 || isBusy}
                      onClick={() => void handleMove(idx, 1)}
                      className="w-8 h-8 rounded-lg glass-control flex items-center justify-center text-[#CDD2E1] hover:text-[#F8F7F3] cursor-pointer disabled:opacity-35"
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
                          ? 'glass-cobalt text-[#07080F]'
                          : 'glass-control text-[#CDD2E1]'
                      }`}
                    >
                      <Star
                        className={`w-3.5 h-3.5 ${
                          item.spotlight ? 'text-[#07080F] fill-[#07080F]' : ''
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
                        className="px-2.5 py-1.5 rounded-lg glass-control text-xs font-semibold text-[#F8F7F3] cursor-pointer"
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
                          className="px-2.5 py-1.5 rounded-lg bg-[#FF3B4E] text-[#07080F] text-xs font-bold cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveId(null)}
                          className="px-2 py-1.5 rounded-lg glass-control text-xs text-[#CDD2E1] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveId(item.id)}
                        className="w-8 h-8 rounded-lg glass-control hover:!border-[#FF3B4E]/70 text-[#FF9AA6] flex items-center justify-center cursor-pointer"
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
