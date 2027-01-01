import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, ChevronLeft, ChevronRight, Search, User as UserIcon, X } from 'lucide-react';
import { FlickRail } from '../components/FlickRail';
import { TmdbMediaCard } from '../components/TmdbMediaCard';
import { adminItemToSummary, useAdmin } from '../context/AdminContext';
import { useLibrary } from '../context/LibraryContext';
import { useProfile } from '../context/ProfileContext';
import {
  discoverByGenre,
  getGenres,
  getMediaTitle,
  getPersonDetails,
  getTmdbProfileUrl,
  inferMediaKind,
  searchMovies,
  searchPeople,
  searchTvShows,
} from '../services/tmdb';
import {
  MediaKind,
  TmdbGenre,
  TmdbMediaSummary,
  TmdbPersonDetails,
  TmdbPersonSummary,
} from '../types/tmdb';

export type ExploreMode = 'movies' | 'tv' | 'search' | 'mylist';

interface ExplorePageProps {
  mode: ExploreMode;
  initialGenreId?: number;
  initialPage?: number;
  initialSortBy?: string;
  initialQuery?: string;
  onSyncBrowseRoute?: (genreId: number, page: number, sortBy: string) => void;
  onSelectDetails: (mediaType: MediaKind, tmdbId: number) => void;
  onWatch: (mediaType: MediaKind, tmdbId: number) => void;
}

export function ExplorePage({
  mode,
  initialGenreId = 0,
  initialPage = 1,
  initialSortBy = 'popularity.desc',
  initialQuery = '',
  onSyncBrowseRoute,
  onSelectDetails,
  onWatch,
}: ExplorePageProps) {
  const { watchlist, isCloudSynced } = useLibrary();
  const { activeProfile } = useProfile();
  const { customCatalog } = useAdmin();

  const normalizedInitialPage = Math.max(1, Math.min(500, initialPage || 1));

  // Browse state (movies / tv)
  const [genres, setGenres] = useState<TmdbGenre[]>([]);
  const [selectedGenreId, setSelectedGenreId] = useState<number>(initialGenreId);
  const [sortBy, setSortBy] = useState<string>(initialSortBy || 'popularity.desc');
  const [browseItems, setBrowseItems] = useState<TmdbMediaSummary[]>([]);
  const [browsePage, setBrowsePage] = useState(normalizedInitialPage);
  const [browseTotalPages, setBrowseTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Search state
  const [queryText, setQueryText] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [searchScope, setSearchScope] = useState<'movie' | 'tv' | 'person'>('movie');
  const [movieResults, setMovieResults] = useState<TmdbMediaSummary[]>([]);
  const [tvResults, setTvResults] = useState<TmdbMediaSummary[]>([]);
  const [personResults, setPersonResults] = useState<TmdbPersonSummary[]>([]);
  const [selectedPerson, setSelectedPerson] = useState<TmdbPersonDetails | null>(null);
  const [personLoading, setPersonLoading] = useState(false);

  useEffect(() => {
    setSelectedGenreId(initialGenreId);
    setSortBy(initialSortBy || 'popularity.desc');
    setBrowsePage(Math.max(1, Math.min(500, initialPage || 1)));
  }, [initialGenreId, initialPage, initialSortBy, mode]);

  useEffect(() => {
    if (initialQuery) {
      setQueryText(initialQuery);
      setDebouncedQuery(initialQuery);
    }
  }, [initialQuery]);

  // Debounce search input
  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQuery(queryText.trim()), 320);
    return () => window.clearTimeout(t);
  }, [queryText]);

  // Load genres for movies/tv mode
  useEffect(() => {
    if (mode !== 'movies' && mode !== 'tv') return;
    const kind: MediaKind = mode === 'tv' ? 'tv' : 'movie';
    let cancelled = false;
    getGenres(kind)
      .then((list) => {
        if (!cancelled) setGenres(list);
      })
      .catch(() => {
        if (!cancelled) setGenres([]);
      });
    return () => {
      cancelled = true;
    };
  }, [mode]);

  // Load browse results for movies/tv
  useEffect(() => {
    if (mode !== 'movies' && mode !== 'tv') return;
    const kind: MediaKind = mode === 'tv' ? 'tv' : 'movie';
    let cancelled = false;
    setLoading(true);
    setErrorMsg('');

    discoverByGenre(kind, selectedGenreId || null, sortBy, browsePage, 30)
      .then((res) => {
        if (!cancelled) {
          setBrowseItems(res.results || []);
          setBrowseTotalPages(Math.min(500, res.total_pages || 1));
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Failed to load catalog.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [mode, selectedGenreId, sortBy, browsePage]);

  // Execute search across Movies, TV Shows, and People
  useEffect(() => {
    if (mode !== 'search') return;
    if (!debouncedQuery) {
      setMovieResults([]);
      setTvResults([]);
      setPersonResults([]);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setErrorMsg('');
    setSelectedPerson(null);

    Promise.all([
      searchMovies(debouncedQuery, 1, 30),
      searchTvShows(debouncedQuery, 1, 30),
      searchPeople(debouncedQuery, 1),
    ])
      .then(([movies, tv, people]) => {
        if (!cancelled) {
          setMovieResults(movies.results || []);
          setTvResults(tv.results || []);
          setPersonResults(people.results || []);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Search request failed.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [mode, debouncedQuery]);

  const openPerson = async (personId: number) => {
    setPersonLoading(true);
    try {
      const details = await getPersonDetails(personId);
      setSelectedPerson(details);
    } catch {
      // Ignore transient lookup error
    } finally {
      setPersonLoading(false);
    }
  };

  const mergedSearchMovies = useMemo(() => {
    const q = debouncedQuery.toLowerCase();
    if (!q) return movieResults;
    const customMatches = customCatalog
      .filter(
        (c) =>
          c.mediaType === 'movie' &&
          (c.title.toLowerCase().includes(q) ||
            c.overview.toLowerCase().includes(q) ||
            c.genre.toLowerCase().includes(q))
      )
      .map(adminItemToSummary);
    const seen = new Set(customMatches.map((m) => m.id));
    return [...customMatches, ...movieResults.filter((m) => !seen.has(m.id))];
  }, [customCatalog, debouncedQuery, movieResults]);

  const mergedSearchTv = useMemo(() => {
    const q = debouncedQuery.toLowerCase();
    if (!q) return tvResults;
    const customMatches = customCatalog
      .filter(
        (c) =>
          c.mediaType === 'tv' &&
          (c.title.toLowerCase().includes(q) ||
            c.overview.toLowerCase().includes(q) ||
            c.genre.toLowerCase().includes(q))
      )
      .map(adminItemToSummary);
    const seen = new Set(customMatches.map((m) => m.id));
    return [...customMatches, ...tvResults.filter((m) => !seen.has(m.id))];
  }, [customCatalog, debouncedQuery, tvResults]);

  const selectedGenreName = useMemo(
    () => genres.find((g) => g.id === selectedGenreId)?.name?.toLowerCase() || '',
    [genres, selectedGenreId]
  );

  const mergedBrowseItems = useMemo(() => {
    if (mode !== 'movies' && mode !== 'tv') return browseItems;
    if (browsePage !== 1) return browseItems;
    const targetKind: MediaKind = mode === 'tv' ? 'tv' : 'movie';
    const matchingCustom = customCatalog
      .filter((c) => {
        if (c.mediaType !== targetKind) return false;
        if (selectedGenreId === 0) return true;
        return selectedGenreName && c.genre.toLowerCase() === selectedGenreName;
      })
      .map(adminItemToSummary);
    if (matchingCustom.length === 0) return browseItems;
    const customIds = new Set(matchingCustom.map((m) => m.id));
    return [...matchingCustom, ...browseItems.filter((item) => !customIds.has(item.id))];
  }, [browseItems, browsePage, customCatalog, mode, selectedGenreId, selectedGenreName]);

  if (mode === 'mylist') {
    const asSummaries: TmdbMediaSummary[] = watchlist.map((w) => ({
      id: w.tmdbId,
      media_type: w.mediaType,
      title: w.mediaType === 'movie' ? w.title : undefined,
      name: w.mediaType === 'tv' ? w.title : undefined,
      overview: '',
      poster_path: w.posterPath || null,
      backdrop_path: w.backdropPath || null,
      release_date: w.mediaType === 'movie' ? w.releaseYear : undefined,
      first_air_date: w.mediaType === 'tv' ? w.releaseYear : undefined,
      vote_average: w.voteAverage,
      vote_count: 0,
      popularity: 0,
    }));

    return (
      <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 py-10 space-y-6">
        <div className="border-b border-[#F8F7F3]/10 pb-4 flex items-baseline justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold text-[#F8F7F3]">
              {activeProfile.name}&#39;s My List
            </h1>
            <p className="text-sm text-[#A9B0C4] mt-1">
              {isCloudSynced
                ? `Saved movies and TV series for ${activeProfile.name}, synced live across your devices.`
                : 'Your saved movies and TV series on this device. Sign in to sync across devices.'}
            </p>
          </div>
          <span className="text-xs font-mono text-[#A9B0C4] tabular-nums">
            {asSummaries.length} {asSummaries.length === 1 ? 'title' : 'titles'}
          </span>
        </div>

        {asSummaries.length === 0 ? (
          <div className="glass-surface rounded-2xl p-10 text-center space-y-2">
            <p className="font-display text-lg font-semibold text-[#F8F7F3]">
              {activeProfile.name}&#39;s My List is empty
            </p>
            <p className="text-sm text-[#A9B0C4]">
              Use the bookmark icon on any movie or TV show to save it for later.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5">
            {asSummaries.map((item, idx) => (
              <motion.div
                key={`${item.media_type}_${item.id}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.28,
                  delay: Math.min(idx * 0.03, 0.24),
                  ease: [0.16, 1, 0.3, 1],
                }}
              >
                <TmdbMediaCard
                  item={item}
                  onSelectDetails={onSelectDetails}
                  onQuickWatch={onWatch}
                />
              </motion.div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (mode === 'search') {
    const activeCount =
      searchScope === 'movie'
        ? mergedSearchMovies.length
        : searchScope === 'tv'
          ? mergedSearchTv.length
          : personResults.length;

    return (
      <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 py-10 space-y-8">
        <div className="space-y-4">
          <h1 className="font-display text-3xl font-bold text-[#F8F7F3]">Search</h1>
          <div className="relative max-w-2xl">
            <Search
              className="w-5 h-5 text-[#A9B0C4] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              autoFocus
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Type a movie title, TV show, or actor/director name..."
              aria-label="Search movies, TV shows, and people"
              className="w-full pl-12 pr-10 py-3.5 rounded-2xl glass-control focus:border-[#FF3B4E] focus:outline-none text-base text-[#F8F7F3] placeholder:text-[#7E8599]"
            />
            {queryText && (
              <button
                type="button"
                onClick={() => setQueryText('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A9B0C4] hover:text-[#F8F7F3] p-1 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {(
              [
                { id: 'movie', label: `Movies (${mergedSearchMovies.length})` },
                { id: 'tv', label: `TV Shows (${mergedSearchTv.length})` },
                { id: 'person', label: `People (${personResults.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setSearchScope(tab.id);
                  setSelectedPerson(null);
                }}
                className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                  searchScope === tab.id
                    ? 'glass-gold font-bold'
                    : 'glass-control text-[#CDD2E1] hover:text-[#F8F7F3]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {errorMsg && (
          <div className="p-4 rounded-xl bg-[#FF3B4E]/15 border border-[#FF3B4E]/40 text-sm text-red-200 backdrop-blur-md">
            {errorMsg}
          </div>
        )}

        {personLoading && (
          <p className="text-sm text-[#A9B0C4]">Loading person filmography...</p>
        )}

        {selectedPerson ? (
          <div className="space-y-6 glass-surface rounded-2xl p-6">
            <button
              type="button"
              onClick={() => setSelectedPerson(null)}
              className="text-xs font-semibold text-[#F8F7F3] inline-flex items-center gap-1.5 cursor-pointer hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to people results</span>
            </button>

            <div className="flex flex-col sm:flex-row gap-6 items-start">
              {selectedPerson.profile_path ? (
                <img
                  src={getTmdbProfileUrl(selectedPerson.profile_path, 'w185')}
                  alt={selectedPerson.name}
                  referrerPolicy="no-referrer"
                  className="w-28 h-36 rounded-xl object-cover shrink-0 border border-[#F8F7F3]/10"
                />
              ) : (
                <div className="w-28 h-36 rounded-xl bg-[#07080F] flex items-center justify-center shrink-0">
                  <UserIcon className="w-8 h-8 text-[#A9B0C4]" />
                </div>
              )}
              <div className="space-y-2">
                <h2 className="font-display text-2xl font-bold text-[#F8F7F3]">{selectedPerson.name}</h2>
                <p className="text-xs font-mono text-[#A9B0C4]">
                  {selectedPerson.known_for_department}
                  {selectedPerson.place_of_birth ? ` · ${selectedPerson.place_of_birth}` : ''}
                </p>
                {selectedPerson.biography && (
                  <p className="text-sm text-[#CDD2E1] leading-relaxed line-clamp-4 max-w-3xl">
                    {selectedPerson.biography}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="font-display text-lg font-semibold text-[#F8F7F3]">Known For</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-4">
                {(selectedPerson.combined_credits?.cast || [])
                  .filter((c) => c.media_type === 'movie' || c.media_type === 'tv')
                  .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
                  .slice(0, 12)
                  .map((credit) => (
                    <TmdbMediaCard
                      key={`${credit.media_type}_${credit.id}`}
                      item={credit}
                      onSelectDetails={onSelectDetails}
                      onQuickWatch={onWatch}
                    />
                  ))}
              </div>
            </div>
          </div>
        ) : !debouncedQuery ? (
          <div className="glass-surface rounded-2xl p-10 text-center">
            <p className="text-sm text-[#A9B0C4]">
              Start typing above to search across Movies, TV Shows, and People.
            </p>
          </div>
        ) : loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="aspect-[2/3] rounded-2xl glass-surface animate-pulse" />
            ))}
          </div>
        ) : activeCount === 0 ? (
          <div className="glass-surface rounded-2xl p-10 text-center">
            <p className="text-sm text-[#A9B0C4]">
              No {searchScope === 'movie' ? 'movies' : searchScope === 'tv' ? 'TV shows' : 'people'} matched &ldquo;{debouncedQuery}&rdquo;.
            </p>
          </div>
        ) : searchScope === 'person' ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-5">
            {personResults.map((person) => {
              const photo = getTmdbProfileUrl(person.profile_path, 'w185');
              const knownTitles = (person.known_for || [])
                .map((k) => getMediaTitle(k))
                .slice(0, 2)
                .join(', ');

              return (
                <button
                  key={person.id}
                  type="button"
                  onClick={() => void openPerson(person.id)}
                  className="glass-surface-interactive rounded-2xl overflow-hidden text-left hover:-translate-y-1 cursor-pointer"
                >
                  <div className="aspect-[2/3] bg-black/30">
                    {photo ? (
                      <img
                        src={photo}
                        alt={person.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <UserIcon className="w-10 h-10 text-[#7E8599]" />
                      </div>
                    )}
                  </div>
                  <div className="p-3 space-y-0.5">
                    <p className="font-display text-sm font-semibold text-[#F8F7F3] truncate">
                      {person.name}
                    </p>
                    <p className="text-xs text-[#A9B0C4] truncate">
                      {person.known_for_department || 'Cast & Crew'}
                    </p>
                    {knownTitles && (
                      <p className="text-[11px] text-[#7E8599] truncate">{knownTitles}</p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5">
            {(searchScope === 'movie' ? mergedSearchMovies : mergedSearchTv).map((item) => (
              <TmdbMediaCard
                key={`${searchScope}_${item.customId || item.id}`}
                item={item}
                mediaKindOverride={searchScope === 'tv' ? 'tv' : 'movie'}
                onSelectDetails={onSelectDetails}
                onQuickWatch={onWatch}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  // Movies or TV Shows genre browser
  const kind: MediaKind = mode === 'tv' ? 'tv' : 'movie';

  const goToPage = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(browseTotalPages, nextPage));
    setBrowsePage(clamped);
    onSyncBrowseRoute?.(selectedGenreId, clamped, sortBy);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 py-8 sm:py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F8F7F3]/10 pb-4">
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#F8F7F3]">
          {kind === 'tv' ? 'TV Shows' : 'Movies'}
        </h1>

        <select
          value={sortBy}
          onChange={(e) => {
            const nextSort = e.target.value;
            setSortBy(nextSort);
            setBrowsePage(1);
            onSyncBrowseRoute?.(selectedGenreId, 1, nextSort);
          }}
          aria-label="Sort order"
          className="px-4 py-2 rounded-full bg-[#111320] border border-[#F8F7F3]/12 hover:border-[#F8F7F3]/60 text-xs font-semibold text-[#F8F7F3] cursor-pointer focus:outline-none focus:border-[#F8F7F3]"
        >
          <option value="popularity.desc" className="bg-[#111320] text-[#F8F7F3]">Most Popular</option>
          <option value="vote_average.desc" className="bg-[#111320] text-[#F8F7F3]">Top Rated</option>
          <option value={kind === 'tv' ? 'first_air_date.desc' : 'primary_release_date.desc'} className="bg-[#111320] text-[#F8F7F3]">
            Newest Releases
          </option>
        </select>
      </div>

      {/* Flickable Genre Strip */}
      <FlickRail variant="strip" ariaLabel="Genres" trackClassName="gap-2 py-0.5">
        <button
          type="button"
          onClick={() => {
            setSelectedGenreId(0);
            setBrowsePage(1);
            onSyncBrowseRoute?.(0, 1, sortBy);
          }}
          className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
            selectedGenreId === 0
              ? 'glass-gold font-bold'
              : 'bg-[#111320]/80 border border-[#F8F7F3]/10 text-[#CDD2E1] hover:text-[#F8F7F3] hover:border-[#F8F7F3]/25'
          }`}
        >
          All Genres
        </button>
        {genres.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => {
              setSelectedGenreId(g.id);
              setBrowsePage(1);
              onSyncBrowseRoute?.(g.id, 1, sortBy);
            }}
            className={`px-4 py-2 rounded-full text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-all ${
              selectedGenreId === g.id
                ? 'glass-gold font-bold'
                : 'bg-[#111320]/80 border border-[#F8F7F3]/10 text-[#CDD2E1] hover:text-[#F8F7F3] hover:border-[#F8F7F3]/25'
            }`}
          >
            {g.name}
          </button>
        ))}
      </FlickRail>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-[#FF3B4E]/15 border border-[#FF3B4E]/40 text-sm text-red-200 backdrop-blur-md">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5">
          {Array.from({ length: 30 }).map((_, idx) => (
            <div key={idx} className="aspect-[2/3] rounded-2xl glass-surface animate-pulse" />
          ))}
        </div>
      ) : mergedBrowseItems.length === 0 ? (
        <div className="glass-surface rounded-2xl p-10 text-center space-y-3">
          <p className="font-display text-lg font-semibold text-[#F8F7F3]">
            No {kind === 'tv' ? 'TV shows' : 'movies'} found for this filter
          </p>
          <p className="text-sm text-[#A9B0C4]">
            Try resetting the genre filter or changing the sort order.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedGenreId(0);
              setBrowsePage(1);
              onSyncBrowseRoute?.(0, 1, sortBy);
            }}
            className="px-4 py-2 rounded-xl glass-gold text-xs font-bold cursor-pointer"
          >
            Show All {kind === 'tv' ? 'TV Shows' : 'Movies'}
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5">
            {mergedBrowseItems.map((item) => (
              <TmdbMediaCard
                key={`${kind}_${item.customId || item.id}`}
                item={item}
                mediaKindOverride={inferMediaKind(item, kind)}
                onSelectDetails={onSelectDetails}
                onQuickWatch={onWatch}
              />
            ))}
          </div>

          <div className="flex items-center justify-center gap-2 pt-6">
            <button
              type="button"
              disabled={browsePage <= 1}
              onClick={() => goToPage(browsePage - 10)}
              aria-label="Skip back 10 pages"
              className="hidden sm:inline-flex items-center justify-center px-3 py-2 rounded-full bg-[#111320] border border-[#F8F7F3]/10 text-xs font-mono text-[#9BA2B6] hover:text-[#F8F7F3] hover:border-[#F8F7F3]/50 disabled:opacity-35 disabled:pointer-events-none whitespace-nowrap shrink-0 tabular-nums cursor-pointer transition-colors"
            >
              -10
            </button>

            <button
              type="button"
              disabled={browsePage <= 1}
              onClick={() => goToPage(browsePage - 1)}
              className="inline-flex items-center gap-1 px-4 py-2 rounded-full bg-[#111320] border border-[#F8F7F3]/12 text-xs font-semibold text-[#F8F7F3] hover:border-[#F8F7F3]/60 disabled:opacity-35 disabled:pointer-events-none whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Previous</span>
            </button>

            <span className="px-3 text-xs font-mono text-[#9BA2B6] tabular-nums whitespace-nowrap">
              {browsePage} / {browseTotalPages}
            </span>

            <button
              type="button"
              disabled={browsePage >= browseTotalPages}
              onClick={() => goToPage(browsePage + 1)}
              className="inline-flex items-center gap-1 px-4 py-2 rounded-full bg-[#111320] border border-[#F8F7F3]/12 text-xs font-semibold text-[#F8F7F3] hover:border-[#F8F7F3]/60 disabled:opacity-35 disabled:pointer-events-none whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              disabled={browsePage >= browseTotalPages}
              onClick={() => goToPage(browsePage + 10)}
              aria-label="Skip forward 10 pages"
              className="hidden sm:inline-flex items-center justify-center px-3 py-2 rounded-full bg-[#111320] border border-[#F8F7F3]/10 text-xs font-mono text-[#9BA2B6] hover:text-[#F8F7F3] hover:border-[#F8F7F3]/50 disabled:opacity-35 disabled:pointer-events-none whitespace-nowrap shrink-0 tabular-nums cursor-pointer transition-colors"
            >
              +10
            </button>
          </div>
        </>
      )}
    </div>
  );
}
