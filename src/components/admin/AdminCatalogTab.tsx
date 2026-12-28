import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Check,
  Download,
  Film,
  Loader2,
  Play,
  Plus,
  Save,
  Search,
  Trash2,
  Tv,
} from 'lucide-react';
import {
  AdminEmptyState,
  AdminIconTile,
  AdminPill,
  AdminSectionHeader,
  AdminSegmented,
  AdminSkeleton,
} from './AdminUI';
import { useAdmin } from '../../context/AdminContext';
import {
  createAdminCatalogItemInFirestore,
  deleteAdminCatalogItemFromFirestore,
  fetchCatalogLinkHealthFromFirestore,
  probeStreamUrlReachability,
  saveCatalogLinkHealthInFirestore,
} from '../../services/firebaseAdmin';
import {
  getGenres,
  getMediaTitle,
  getMediaYear,
  getTmdbPosterUrl,
  searchMovies,
  searchTvShows,
} from '../../services/tmdb';
import { downloadCsv } from '../../utils/csvExport';
import type { AdminMediaType, CatalogLinkHealthItem, CatalogLinkStatus } from '../../types/admin';
import type { MediaKind, TmdbGenre, TmdbMediaSummary } from '../../types/tmdb';

type AddMode = 'search' | 'custom';

export interface CatalogJumpRequest {
  query: string;
  nonce: number;
}

interface AdminCatalogTabProps {
  jumpRequest: CatalogJumpRequest | null;
  onWatchCatalog: (
    mediaType: MediaKind,
    tmdbId: number,
    season?: number,
    episode?: number
  ) => void;
  onSelectCatalogDetails: (mediaType: MediaKind, tmdbId: number) => void;
  onWatchCustom: (customId: string) => void;
  onBanner: (msg: string) => void;
  formatDate: (ms: number) => string;
}

const CUSTOM_GENRE_OPTIONS = [
  'Action',
  'Adventure',
  'Animation',
  'Anime',
  'Comedy',
  'Crime',
  'Documentary',
  'Drama',
  'Family',
  'Fantasy',
  'Horror',
  'Mystery',
  'Romance',
  'Science Fiction',
  'Thriller',
  'True Crime',
];

export function AdminCatalogTab({
  jumpRequest,
  onWatchCatalog,
  onSelectCatalogDetails,
  onWatchCustom,
  onBanner,
  formatDate,
}: AdminCatalogTabProps) {
  const { customCatalog, refreshCustomCatalog } = useAdmin();

  const [addMode, setAddMode] = useState<AddMode>('search');
  const [catalogSearchQuery, setCatalogSearchQuery] = useState('');
  const [catalogSearchKind, setCatalogSearchKind] = useState<'both' | 'movie' | 'tv'>('both');
  const [searchResults, setSearchResults] = useState<TmdbMediaSummary[]>([]);
  const [searchingCatalog, setSearchingCatalog] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [genreMap, setGenreMap] = useState<Record<number, string>>({});
  const [addingItemKey, setAddingItemKey] = useState<string | null>(null);
  const [confirmDeleteCatalogId, setConfirmDeleteCatalogId] = useState<string | null>(null);
  const [error, setError] = useState('');

  // Link health (stored in the separate catalogLinkHealth collection)
  const [linkHealthMap, setLinkHealthMap] = useState<Record<string, CatalogLinkHealthItem>>({});
  const [checkingLinks, setCheckingLinks] = useState(false);
  const [checkProgress, setCheckProgress] = useState<{ done: number; total: number } | null>(
    null
  );
  const [checkingItemIds, setCheckingItemIds] = useState<Set<string>>(() => new Set());

  // Custom Stream Form
  const [customType, setCustomType] = useState<AdminMediaType>('movie');
  const [customTitle, setCustomTitle] = useState('');
  const [customYear, setCustomYear] = useState(String(new Date().getFullYear()));
  const [customGenre, setCustomGenre] = useState('Drama');
  const [customRating, setCustomRating] = useState('8.0');
  const [customOverview, setCustomOverview] = useState('');
  const [customPosterUrl, setCustomPosterUrl] = useState('');
  const [customBackdropUrl, setCustomBackdropUrl] = useState('');
  const [customStreamUrl, setCustomStreamUrl] = useState('');
  const [submittingCustom, setSubmittingCustom] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getGenres('movie'), getGenres('tv')])
      .then(([movies, tv]) => {
        if (cancelled) return;
        const next: Record<number, string> = {};
        const assign = (g: TmdbGenre) => {
          if (!next[g.id]) next[g.id] = g.name;
        };
        movies.forEach(assign);
        tv.forEach(assign);
        setGenreMap(next);
      })
      .catch(() => {
        // Non-fatal
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetchCatalogLinkHealthFromFirestore().then((items) => {
      if (cancelled) return;
      const next: Record<string, CatalogLinkHealthItem> = {};
      items.forEach((item) => {
        next[item.itemId] = item;
      });
      setLinkHealthMap(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const executeCatalogSearch = useCallback(
    async (query: string, kind: 'both' | 'movie' | 'tv') => {
      const clean = query.trim();
      if (!clean) {
        setSearchResults([]);
        setHasSearched(false);
        return;
      }
      setSearchingCatalog(true);
      setError('');
      setHasSearched(true);
      try {
        if (kind === 'movie') {
          const res = await searchMovies(clean, 1);
          setSearchResults((res.results || []).map((r) => ({ ...r, media_type: 'movie' })));
        } else if (kind === 'tv') {
          const res = await searchTvShows(clean, 1);
          setSearchResults((res.results || []).map((r) => ({ ...r, media_type: 'tv' })));
        } else {
          const [movies, tv] = await Promise.all([searchMovies(clean, 1), searchTvShows(clean, 1)]);
          const mList = (movies.results || []).map((r) => ({
            ...r,
            media_type: 'movie' as const,
          }));
          const tList = (tv.results || []).map((r) => ({ ...r, media_type: 'tv' as const }));
          const combined: TmdbMediaSummary[] = [];
          const len = Math.max(mList.length, tList.length);
          for (let i = 0; i < len; i++) {
            if (mList[i]) combined.push(mList[i]);
            if (tList[i]) combined.push(tList[i]);
          }
          setSearchResults(combined.slice(0, 24));
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Catalog search failed.');
      } finally {
        setSearchingCatalog(false);
      }
    },
    []
  );

  // Jump from a title request in the Inbox ("Find & Add")
  const lastJumpNonce = useRef(0);
  useEffect(() => {
    if (!jumpRequest || jumpRequest.nonce === lastJumpNonce.current) return;
    lastJumpNonce.current = jumpRequest.nonce;
    setAddMode('search');
    setCatalogSearchQuery(jumpRequest.query);
    if (jumpRequest.query) {
      void executeCatalogSearch(jumpRequest.query, catalogSearchKind);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jumpRequest]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void executeCatalogSearch(catalogSearchQuery, catalogSearchKind);
  };

  const handleAddFromSearch = async (summary: TmdbMediaSummary) => {
    const mediaType: AdminMediaType = summary.media_type === 'tv' ? 'tv' : 'movie';
    const title = getMediaTitle(summary);
    const year = getMediaYear(summary);
    const firstGenreId = summary.genre_ids?.[0];
    const genre = (firstGenreId && genreMap[firstGenreId]) || 'Drama';
    const key = `${mediaType}_${summary.id}`;
    setAddingItemKey(key);
    setError('');

    try {
      await createAdminCatalogItemInFirestore({
        source: 'catalog',
        mediaType,
        tmdbId: summary.id,
        title,
        year,
        genre,
        overview: summary.overview || '',
        posterUrl: summary.poster_path || '',
        backdropUrl: summary.backdrop_path || summary.poster_path || '',
        voteAverage: summary.vote_average || 0,
      });
      await refreshCustomCatalog();
      onBanner(
        `Added "${title}" to Home, ${mediaType === 'tv' ? 'TV Shows' : 'Movies'}, and Search.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin request failed.');
    } finally {
      setAddingItemKey(null);
    }
  };

  const handleAddCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const title = customTitle.trim();
    const stream = customStreamUrl.trim();
    const poster = customPosterUrl.trim();
    const backdrop = customBackdropUrl.trim();

    if (!title) {
      setError('Please enter a title.');
      return;
    }
    try {
      const parsedStream = new URL(stream);
      if (parsedStream.protocol !== 'https:') {
        setError('Video stream or embed link must start with https://');
        return;
      }
    } catch {
      setError('Please enter a valid https:// video or embed URL.');
      return;
    }

    if (poster) {
      try {
        const parsedPoster = new URL(poster);
        if (parsedPoster.protocol !== 'https:') {
          setError('Poster image URL must start with https://');
          return;
        }
      } catch {
        setError('Please enter a valid https:// poster image URL or leave it blank.');
        return;
      }
    }

    if (backdrop) {
      try {
        const parsedBackdrop = new URL(backdrop);
        if (parsedBackdrop.protocol !== 'https:') {
          setError('Backdrop image URL must start with https://');
          return;
        }
      } catch {
        setError('Please enter a valid https:// backdrop image URL or leave it blank.');
        return;
      }
    }

    setSubmittingCustom(true);
    try {
      const created = await createAdminCatalogItemInFirestore({
        source: 'custom',
        mediaType: customType,
        title,
        year: /^\d{4}$/.test(customYear.trim()) ? customYear.trim() : '',
        genre: customGenre,
        overview: customOverview.trim(),
        posterUrl: poster,
        backdropUrl: backdrop || poster,
        streamUrl: stream,
        voteAverage: Number(customRating) || 0,
      });
      await refreshCustomCatalog();
      onBanner(
        `Published "${created.title}" across Home, ${customType === 'tv' ? 'TV Shows' : 'Movies'}, and Search.`
      );
      setCustomTitle('');
      setCustomOverview('');
      setCustomPosterUrl('');
      setCustomBackdropUrl('');
      setCustomStreamUrl('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin request failed.');
    } finally {
      setSubmittingCustom(false);
    }
  };

  const handleDeleteCatalogItem = async (item: { id: string; title: string }) => {
    setError('');
    try {
      await deleteAdminCatalogItemFromFirestore(item.id);
      await refreshCustomCatalog();
      setLinkHealthMap((prev) => {
        if (!prev[item.id]) return prev;
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      setConfirmDeleteCatalogId(null);
      onBanner(`Removed "${item.title}" from Admin additions.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin request failed.');
    }
  };

  const checkableLinksCount = useMemo(
    () => customCatalog.filter((item) => Boolean((item.streamUrl || '').trim())).length,
    [customCatalog]
  );
  const reachableLinksCount = useMemo(
    () =>
      customCatalog.filter(
        (item) =>
          Boolean((item.streamUrl || '').trim()) &&
          linkHealthMap[item.id]?.status === 'reachable'
      ).length,
    [customCatalog, linkHealthMap]
  );
  const unreachableLinksCount = useMemo(
    () =>
      customCatalog.filter(
        (item) =>
          Boolean((item.streamUrl || '').trim()) &&
          linkHealthMap[item.id]?.status === 'unreachable'
      ).length,
    [customCatalog, linkHealthMap]
  );

  const handleCheckLinks = async () => {
    const targets = customCatalog.filter((item) => Boolean((item.streamUrl || '').trim()));
    if (targets.length === 0) {
      onBanner('No custom stream links to check yet — publish a Custom Stream Link first.');
      return;
    }
    setCheckingLinks(true);
    setCheckProgress({ done: 0, total: targets.length });
    setError('');
    let reachable = 0;
    let unreachable = 0;
    for (let i = 0; i < targets.length; i += 1) {
      const item = targets[i];
      setCheckingItemIds((prev) => new Set(prev).add(item.id));
      try {
        const status: CatalogLinkStatus = await probeStreamUrlReachability(item.streamUrl || '');
        const saved = await saveCatalogLinkHealthInFirestore(item.id, status);
        setLinkHealthMap((prev) => ({ ...prev, [item.id]: saved }));
        if (status === 'reachable') reachable += 1;
        else unreachable += 1;
      } catch {
        unreachable += 1;
        try {
          const saved = await saveCatalogLinkHealthInFirestore(item.id, 'unreachable');
          setLinkHealthMap((prev) => ({ ...prev, [item.id]: saved }));
        } catch {
          // Non-fatal — the next Check Links run will retry
        }
      } finally {
        setCheckingItemIds((prev) => {
          const next = new Set(prev);
          next.delete(item.id);
          return next;
        });
        setCheckProgress({ done: i + 1, total: targets.length });
      }
    }
    setCheckingLinks(false);
    setCheckProgress(null);
    onBanner(
      `Link check finished — ${reachable} reachable, ${unreachable} unreachable out of ${targets.length}.`
    );
  };

  const handleExportCatalogCsv = () => {
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    downloadCsv(
      `lidlflix-catalog-${stamp}.csv`,
      [
        'ID',
        'Title',
        'Source',
        'Media Type',
        'Year',
        'Genre',
        'TMDB ID',
        'Stream URL',
        'Link Status',
        'Link Checked (ms)',
        'Link Checked (local)',
        'Created (ms)',
        'Created (local)',
      ],
      customCatalog.map((item) => {
        const health = linkHealthMap[item.id];
        return [
          item.id,
          item.title,
          item.source,
          item.mediaType,
          item.year,
          item.genre,
          item.tmdbId ?? '',
          item.streamUrl || '',
          health?.status || 'unchecked',
          health?.checkedAtMs || '',
          health?.checkedAtMs ? formatDate(health.checkedAtMs) : '',
          item.createdAtMs,
          formatDate(item.createdAtMs),
        ];
      })
    );
  };

  const existingCatalogKeys = useMemo(() => {
    const set = new Set<string>();
    for (const item of customCatalog) {
      if (item.source === 'catalog' && item.tmdbId) {
        set.add(`${item.mediaType}_${item.tmdbId}`);
      }
    }
    return set;
  }, [customCatalog]);

  return (
    <section className="space-y-8">
      <div className="glass-surface rounded-2xl p-6 space-y-6">
        <AdminSectionHeader
          icon={Film}
          accent="sky"
          eyebrow="Catalogue Studio"
          title="Add Movie or TV Show"
          description="Search existing titles to feature them, or publish a custom stream URL."
          className="border-b border-[#FFFFFF]/10 pb-4"
          actions={
            <AdminSegmented<AddMode>
              ariaLabel="Add title mode"
              value={addMode}
              onChange={setAddMode}
              options={[
                { id: 'search', label: 'Search Catalogue' },
                { id: 'custom', label: 'Custom Stream Link' },
              ]}
            />
          }
        />

        {error && (
          <div
            role="alert"
            className="px-4 py-3 rounded-xl bg-[#E61E2A]/15 border border-[#E61E2A]/40 text-sm text-[#FCA5A5] flex items-center justify-between gap-3"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError('')}
              className="text-xs text-[#FFFFFF] hover:underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {addMode === 'search' ? (
          <div className="space-y-5">
            <form
              onSubmit={handleSearchSubmit}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
            >
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 text-[#B3B3B3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={catalogSearchQuery}
                  onChange={(e) => setCatalogSearchQuery(e.target.value)}
                  placeholder="Search movie or TV show title..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl glass-control focus:border-[#E61E2A] focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080]"
                />
              </div>

              <AdminSegmented<'both' | 'movie' | 'tv'>
                ariaLabel="Filter media type"
                value={catalogSearchKind}
                onChange={setCatalogSearchKind}
                options={[
                  { id: 'both', label: 'Movies & TV' },
                  { id: 'movie', label: 'Movies' },
                  { id: 'tv', label: 'TV' },
                ]}
              />

              <button
                type="submit"
                disabled={searchingCatalog}
                className="px-5 py-2.5 rounded-xl glass-gold text-sm font-bold cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                {searchingCatalog ? 'Searching...' : 'Search Titles'}
              </button>
            </form>

            {searchingCatalog && searchResults.length === 0 ? (
              <AdminSkeleton rows={2} className="[&>div]:h-24" />
            ) : searchResults.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {searchResults.map((item) => {
                  const mediaType: AdminMediaType = item.media_type === 'tv' ? 'tv' : 'movie';
                  const key = `${mediaType}_${item.id}`;
                  const alreadyAdded = existingCatalogKeys.has(key);
                  const title = getMediaTitle(item);
                  const year = getMediaYear(item);
                  const poster = getTmdbPosterUrl(item.poster_path, 'w185');
                  const firstGenre =
                    (item.genre_ids?.[0] && genreMap[item.genre_ids[0]]) || 'Drama';

                  return (
                    <div
                      key={key}
                      className="glass-control rounded-xl p-3 flex items-center gap-3.5"
                    >
                      <div className="w-14 h-20 rounded-lg overflow-hidden bg-black/40 shrink-0">
                        {poster ? (
                          <img
                            src={poster}
                            alt={title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#808080]">
                            {mediaType === 'tv' ? (
                              <Tv className="w-5 h-5" />
                            ) : (
                              <Film className="w-5 h-5" />
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0 space-y-1">
                        <p className="font-display text-sm font-semibold text-[#FFFFFF] truncate">
                          {title}
                        </p>
                        <p className="text-xs font-mono text-[#B3B3B3] truncate tabular-nums">
                          {year || 'TBA'} · {mediaType === 'tv' ? 'TV' : 'Movie'} · {firstGenre}
                          {item.vote_average > 0 ? ` · ★ ${item.vote_average.toFixed(1)}` : ''}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={alreadyAdded || addingItemKey === key}
                        onClick={() => void handleAddFromSearch(item)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-all ${
                          alreadyAdded
                            ? 'glass-control text-emerald-300 cursor-default'
                            : 'glass-gold disabled:opacity-60'
                        }`}
                      >
                        {alreadyAdded ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Added</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" />
                            <span>{addingItemKey === key ? 'Adding...' : 'Add'}</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : hasSearched ? (
              <AdminEmptyState
                icon={Search}
                accent="neutral"
                title="No titles found"
                description="Try a different spelling, a shorter title, or switch the media filter to Movies & TV."
              />
            ) : null}
          </div>
        ) : (
          <form onSubmit={handleAddCustomSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#D2D2D2]">Type</span>
                <select
                  value={customType}
                  onChange={(e) => setCustomType(e.target.value as AdminMediaType)}
                  className="w-full px-3.5 py-2.5 rounded-xl glass-control bg-[#181818] text-sm text-[#FFFFFF]"
                >
                  <option value="movie" className="bg-[#181818] text-[#FFFFFF]">
                    Movie
                  </option>
                  <option value="tv" className="bg-[#181818] text-[#FFFFFF]">
                    TV Show
                  </option>
                </select>
              </label>

              <label className="block space-y-1.5 sm:col-span-2">
                <span className="text-xs font-semibold text-[#D2D2D2]">Title</span>
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="e.g. Indie Feature Film"
                  className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#E61E2A] focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#D2D2D2]">Release Year</span>
                <input
                  type="text"
                  maxLength={4}
                  value={customYear}
                  onChange={(e) => setCustomYear(e.target.value)}
                  placeholder="2025"
                  className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#E61E2A] focus:outline-none text-sm text-[#FFFFFF] font-mono"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#D2D2D2]">Genre</span>
                <select
                  value={customGenre}
                  onChange={(e) => setCustomGenre(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl glass-control bg-[#181818] text-sm text-[#FFFFFF]"
                >
                  {CUSTOM_GENRE_OPTIONS.map((g) => (
                    <option key={g} value={g} className="bg-[#181818] text-[#FFFFFF]">
                      {g}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#D2D2D2]">Rating (0–10)</span>
                <input
                  type="number"
                  min={0}
                  max={10}
                  step={0.1}
                  value={customRating}
                  onChange={(e) => setCustomRating(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#E61E2A] focus:outline-none text-sm text-[#FFFFFF] font-mono"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#D2D2D2]">
                  Video / Embed URL (https://)
                </span>
                <input
                  type="url"
                  value={customStreamUrl}
                  onChange={(e) => setCustomStreamUrl(e.target.value)}
                  placeholder="https://example.com/embed/video"
                  className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#E61E2A] focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#D2D2D2]">
                  Poster Image URL (optional https://)
                </span>
                <input
                  type="url"
                  value={customPosterUrl}
                  onChange={(e) => setCustomPosterUrl(e.target.value)}
                  placeholder="https://example.com/poster.jpg"
                  className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#E61E2A] focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#D2D2D2]">
                  Backdrop Image URL (optional https://)
                </span>
                <input
                  type="url"
                  value={customBackdropUrl}
                  onChange={(e) => setCustomBackdropUrl(e.target.value)}
                  placeholder="https://example.com/backdrop.jpg"
                  className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#E61E2A] focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080]"
                />
              </label>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#D2D2D2]">Synopsis</span>
              <textarea
                rows={3}
                value={customOverview}
                onChange={(e) => setCustomOverview(e.target.value)}
                placeholder="Short description shown on the watch page..."
                className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#E61E2A] focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080]"
              />
            </label>

            <button
              type="submit"
              disabled={submittingCustom}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl glass-gold text-sm font-bold cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>
                {submittingCustom ? 'Saving & Publishing...' : 'Save & Publish to LIDLFLIX'}
              </span>
            </button>
          </form>
        )}
      </div>

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#FFFFFF]/10 pb-3">
          <div className="flex items-center gap-3 min-w-0">
            <AdminIconTile icon={Film} accent="gold" size="md" />
            <div>
              <h2 className="font-display text-xl font-bold text-[#FFFFFF]">
                Published Admin Additions
              </h2>
              <p className="text-xs text-[#B3B3B3]">
                Live in Home, Movies/TV pages, and Search.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <AdminPill tone="info">
              {customCatalog.length} {customCatalog.length === 1 ? 'title' : 'titles'}
            </AdminPill>
            {checkableLinksCount > 0 && (
              <AdminPill
                tone={
                  unreachableLinksCount > 0
                    ? 'danger'
                    : reachableLinksCount > 0
                      ? 'success'
                      : 'neutral'
                }
                dot={unreachableLinksCount > 0}
              >
                {reachableLinksCount} reachable · {unreachableLinksCount} down
              </AdminPill>
            )}
            <button
              type="button"
              onClick={() => void handleCheckLinks()}
              disabled={checkingLinks || checkableLinksCount === 0}
              className="px-3.5 py-2 rounded-xl glass-cobalt text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              title={
                checkableLinksCount === 0
                  ? 'Publish a Custom Stream Link first to check reachability'
                  : 'Probe every custom stream URL and save link health'
              }
            >
              {checkingLinks ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Activity className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {checkingLinks && checkProgress
                  ? `Checking ${checkProgress.done}/${checkProgress.total}...`
                  : 'Check Links'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleExportCatalogCsv}
              disabled={customCatalog.length === 0}
              className="px-3.5 py-2 rounded-xl glass-gold text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {customCatalog.length === 0 ? (
          <AdminEmptyState
            icon={Film}
            accent="sky"
            title="No movies or TV shows added by Admin yet"
            description="Use Search Catalogue or Custom Stream Link above to publish your first title across LIDLFLIX."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {customCatalog.map((item) => {
              const poster = getTmdbPosterUrl(item.posterUrl, 'w185');
              const confirmingDelete = confirmDeleteCatalogId === item.id;
              const hasStream = Boolean((item.streamUrl || '').trim());
              const health = linkHealthMap[item.id];
              const isCheckingItem = checkingItemIds.has(item.id);

              return (
                <article
                  key={item.id}
                  className="glass-surface rounded-2xl p-4 flex items-center gap-4"
                >
                  <div className="w-14 h-20 rounded-lg overflow-hidden bg-black/40 shrink-0">
                    {poster ? (
                      <img
                        src={poster}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#808080]">
                        {item.mediaType === 'tv' ? (
                          <Tv className="w-5 h-5" />
                        ) : (
                          <Film className="w-5 h-5" />
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <p className="text-[11px] font-mono text-[#B3B3B3] tabular-nums truncate">
                      <span className="text-[#FFFFFF] uppercase">
                        {item.source === 'custom' ? 'Custom' : 'Catalogue'}
                      </span>{' '}
                      · {item.mediaType === 'tv' ? 'TV' : 'Movie'} · {item.year || 'TBA'} ·{' '}
                      {item.genre}
                    </p>
                    <p className="font-display text-base font-bold text-[#FFFFFF] truncate">
                      {item.title}
                    </p>
                    {hasStream && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {isCheckingItem ? (
                          <AdminPill tone="info" dot pulse>
                            Checking...
                          </AdminPill>
                        ) : health?.status === 'reachable' ? (
                          <AdminPill tone="success" dot>
                            Reachable
                          </AdminPill>
                        ) : health?.status === 'unreachable' ? (
                          <AdminPill tone="danger" dot>
                            Unreachable
                          </AdminPill>
                        ) : (
                          <AdminPill tone="neutral">Link unchecked</AdminPill>
                        )}
                        {health?.checkedAtMs ? (
                          <span className="text-[10px] font-mono text-[#808080] tabular-nums">
                            Checked {formatDate(health.checkedAtMs)}
                          </span>
                        ) : null}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        if (item.source === 'catalog' && item.tmdbId) {
                          onWatchCatalog(item.mediaType, item.tmdbId);
                        } else {
                          onWatchCustom(item.id);
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg glass-gold text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Watch</span>
                    </button>

                    {item.source === 'catalog' && item.tmdbId && (
                      <button
                        type="button"
                        onClick={() => onSelectCatalogDetails(item.mediaType, item.tmdbId!)}
                        className="px-2.5 py-1.5 rounded-lg glass-control text-xs font-semibold text-[#FFFFFF] cursor-pointer"
                      >
                        Details
                      </button>
                    )}

                    {confirmingDelete ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleDeleteCatalogItem(item)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#E61E2A] text-[#141414] text-xs font-bold cursor-pointer"
                        >
                          Remove
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCatalogId(null)}
                          className="px-2 py-1.5 rounded-lg glass-control text-xs text-[#D2D2D2] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteCatalogId(item.id)}
                        className="w-8 h-8 rounded-lg glass-control hover:!border-[#E61E2A]/70 text-[#FCA5A5] flex items-center justify-center cursor-pointer"
                        title="Remove"
                        aria-label={`Remove ${item.title}`}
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
