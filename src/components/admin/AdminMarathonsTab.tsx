import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Clapperboard,
  Clock,
  ExternalLink,
  Film,
  Layers,
  ListVideo,
  Loader2,
  Pencil,
  Plus,
  Power,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  AdminEmptyState,
  AdminPill,
  AdminSearchField,
  AdminSectionHeader,
  AdminSegmented,
  AdminSkeleton,
} from './AdminUI';
import { useSiteConfig } from '../../context/SiteConfigContext';
import {
  deleteMarathonFromFirestore,
  saveMarathonInFirestore,
} from '../../services/firebaseAdmin';
import {
  getMediaTitle,
  getMediaYear,
  getMovieBrief,
  getTmdbBackdropUrl,
  getTmdbCollection,
  getTmdbPosterUrl,
  searchCollections,
  searchMovies,
} from '../../services/tmdb';
import type { MarathonFilm, MovieMarathon } from '../../types/admin';
import type { TmdbCollectionPart, TmdbCollectionSummary, TmdbMediaSummary } from '../../types/tmdb';
import { formatRuntimeMinutes } from '../../utils/liveChannels';
import {
  DEFAULT_MOVIE_MARATHONS,
  MAX_MARATHON_FILMS,
  getMarathonTotalRuntimeMinutes,
  sortMarathons,
} from '../../utils/marathons';

interface AdminMarathonsTabProps {
  onBanner: (msg: string) => void;
  onError: (msg: string) => void;
  onOpenMarathons: () => void;
}

interface MarathonDraft {
  id: string;
  isNew: boolean;
  name: string;
  description: string;
  enabled: boolean;
  sortOrder: number;
  films: MarathonFilm[];
}

type SearchMode = 'movies' | 'franchises';

function makeMarathonId(): string {
  return `marathon_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function describeMarathonError(error: unknown, fallback: string): string {
  const raw = error instanceof Error ? error.message : '';
  let detail = raw;
  if (raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as { error?: string };
      if (parsed.error) detail = parsed.error;
    } catch {
      // Keep raw message
    }
  }
  if (/permission|PERMISSION_DENIED|insufficient/i.test(`${detail} ${raw}`)) {
    return 'Firestore blocked this movie marathon action. Publish the updated Firestore rules (the new marathons block) in the Firebase console, then try again.';
  }
  return detail || fallback;
}

function filmFromMovieSummary(item: TmdbMediaSummary): MarathonFilm {
  const releaseDate = item.release_date || '';
  return {
    tmdbId: item.id,
    title: getMediaTitle(item),
    year: releaseDate.length >= 4 ? releaseDate.slice(0, 4) : getMediaYear(item),
    overview: (item.overview || '').slice(0, 800),
    posterUrl: getTmdbPosterUrl(item.poster_path, 'w342'),
    backdropUrl: getTmdbBackdropUrl(item.backdrop_path, 'w1280'),
    runtimeMinutes: 0,
    releaseDate,
  };
}

function filmFromCollectionPart(part: TmdbCollectionPart): MarathonFilm {
  const releaseDate = part.release_date || '';
  return {
    tmdbId: part.id,
    title: getMediaTitle(part),
    year: releaseDate.length >= 4 ? releaseDate.slice(0, 4) : getMediaYear(part),
    overview: (part.overview || '').slice(0, 800),
    posterUrl: getTmdbPosterUrl(part.poster_path, 'w342'),
    backdropUrl: getTmdbBackdropUrl(part.backdrop_path, 'w1280'),
    runtimeMinutes: part.runtime && part.runtime > 0 ? Math.round(part.runtime) : 0,
    releaseDate,
  };
}

/* ---------- Search picker: find movies / franchises and click Add ---------- */

function MarathonFilmPicker({
  existingIds,
  onAddMovies,
  onAddCollection,
  onError,
}: {
  existingIds: Set<number>;
  onAddMovies: (films: MarathonFilm[], label: string) => void;
  onAddCollection: (collectionId: number, collectionName: string, films: MarathonFilm[]) => void;
  onError: (msg: string) => void;
}) {
  const [mode, setMode] = useState<SearchMode>('movies');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [movieResults, setMovieResults] = useState<TmdbMediaSummary[]>([]);
  const [collectionResults, setCollectionResults] = useState<TmdbCollectionSummary[]>([]);
  const [loadingCollectionId, setLoadingCollectionId] = useState<number | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setMovieResults([]);
      setCollectionResults([]);
      setHasSearched(false);
      setSearchError('');
      setSearching(false);
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      setSearching(true);
      setSearchError('');
      setHasSearched(true);
      void (async () => {
        try {
          if (mode === 'movies') {
            const res = await searchMovies(q);
            if (!active) return;
            setMovieResults(
              (res.results || []).filter((item) => item.media_type !== 'person')
            );
          } else {
            const res = await searchCollections(q);
            if (!active) return;
            setCollectionResults(res.results || []);
          }
        } catch (error) {
          if (!active) return;
          setSearchError(error instanceof Error ? error.message : 'TMDB search failed.');
          if (mode === 'movies') setMovieResults([]);
          else setCollectionResults([]);
        } finally {
          if (active) setSearching(false);
        }
      })();
    }, 420);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [mode, query]);

  const handleAddMovie = useCallback(
    (item: TmdbMediaSummary) => {
      onAddMovies([filmFromMovieSummary(item)], getMediaTitle(item));
    },
    [onAddMovies]
  );

  const handleAddCollection = useCallback(
    async (summary: TmdbCollectionSummary) => {
      if (loadingCollectionId !== null) return;
      setLoadingCollectionId(summary.id);
      try {
        const collection = await getTmdbCollection(summary.id);
        const parts = [...(collection.parts || [])].sort((a, b) => {
          const aDate = a.release_date || '9999-12-31';
          const bDate = b.release_date || '9999-12-31';
          return aDate.localeCompare(bDate);
        });
        if (parts.length === 0) {
          onError('TMDB returned no films for that franchise.');
          return;
        }
        onAddCollection(
          summary.id,
          collection.name || summary.name,
          parts.map((part) => filmFromCollectionPart(part))
        );
      } catch (error) {
        onError(
          error instanceof Error
            ? error.message
            : 'Unable to load that franchise from TMDB right now.'
        );
      } finally {
        setLoadingCollectionId(null);
      }
    },
    [loadingCollectionId, onAddCollection, onError]
  );

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#D2D2D2]">Search &amp; add films</p>
          <AdminSegmented<SearchMode>
            ariaLabel="Marathon search mode"
            value={mode}
            onChange={(next) => setMode(next)}
            options={[
              { id: 'movies', label: 'Search Movies' },
              { id: 'franchises', label: 'Search Franchises' },
            ]}
          />
        </div>
        <p className="text-[11px] text-[#808080] leading-relaxed max-w-md">
          {mode === 'movies'
            ? 'Type a film name (e.g. "Iron Man"), then click Add on each film you want in the marathon.'
            : 'Type a franchise name (e.g. "Iron Man"), then click Add all films to pull the whole TMDB collection in release order. You can reorder afterwards.'}
        </p>
      </div>

      <AdminSearchField
        value={query}
        onChange={setQuery}
        placeholder={
          mode === 'movies'
            ? 'Search TMDB for a movie, e.g. Iron Man'
            : 'Search TMDB for a franchise / collection, e.g. Iron Man Collection'
        }
        ariaLabel="Search TMDB for marathon films"
      />

      {searchError && (
        <div className="rounded-xl border border-[#E61E2A]/40 bg-[#E61E2A]/10 px-4 py-3 text-xs text-[#FCA5A5] leading-relaxed">
          {searchError}
        </div>
      )}

      {searching && <AdminSkeleton rows={2} />}

      {!searching && !searchError && hasSearched && mode === 'movies' && (
        <>
          {movieResults.length === 0 ? (
            <p className="text-xs text-[#B3B3B3] py-1">
              No films matched &ldquo;{query.trim()}&rdquo;. Try another spelling.
            </p>
          ) : (
            <ul className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {movieResults.map((item) => {
                const already = existingIds.has(item.id);
                const poster = getTmdbPosterUrl(item.poster_path, 'w185');
                const year = getMediaYear(item);
                return (
                  <li
                    key={item.id}
                    className="rounded-2xl border border-[#FFFFFF]/10 glass-control p-2.5 flex items-center gap-3"
                  >
                    {poster ? (
                      <img
                        src={poster}
                        alt=""
                        loading="lazy"
                        className="w-11 h-16 object-cover rounded-lg border border-[#FFFFFF]/10 shrink-0 bg-black/40"
                      />
                    ) : (
                      <span className="w-11 h-16 rounded-lg border border-[#FFFFFF]/10 shrink-0 bg-[#FFFFFF]/[0.05] flex items-center justify-center">
                        <Film className="w-4 h-4 text-[#808080]" aria-hidden="true" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-sm font-semibold text-[#FFFFFF] truncate">
                        {getMediaTitle(item)}
                        {year ? (
                          <span className="ml-2 text-[11px] font-mono font-normal text-[#B3B3B3] tabular-nums">
                            {year}
                          </span>
                        ) : null}
                      </p>
                      {item.overview && (
                        <p className="text-[11px] text-[#B3B3B3] leading-relaxed line-clamp-2">
                          {item.overview}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={already}
                      onClick={() => handleAddMovie(item)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-colors ${
                        already
                          ? 'glass-control text-[#808080] cursor-default'
                          : 'glass-gold cursor-pointer hover:scale-[1.02]'
                      }`}
                    >
                      {already ? (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Added</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Add</span>
                        </>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {!searching && !searchError && hasSearched && mode === 'franchises' && (
        <>
          {collectionResults.length === 0 ? (
            <p className="text-xs text-[#B3B3B3] py-1">
              No franchises matched &ldquo;{query.trim()}&rdquo;. Try the franchise name or switch
              to Search Movies.
            </p>
          ) : (
            <ul className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {collectionResults.map((collection) => {
                const poster = getTmdbPosterUrl(collection.poster_path, 'w185');
                const loadingThis = loadingCollectionId === collection.id;
                return (
                  <li
                    key={collection.id}
                    className="rounded-2xl border border-[#FFFFFF]/10 glass-control p-2.5 flex items-center gap-3"
                  >
                    {poster ? (
                      <img
                        src={poster}
                        alt=""
                        loading="lazy"
                        className="w-11 h-16 object-cover rounded-lg border border-[#FFFFFF]/10 shrink-0 bg-black/40"
                      />
                    ) : (
                      <span className="w-11 h-16 rounded-lg border border-[#FFFFFF]/10 shrink-0 bg-[#FFFFFF]/[0.05] flex items-center justify-center">
                        <Layers className="w-4 h-4 text-[#808080]" aria-hidden="true" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-sm font-semibold text-[#FFFFFF] truncate">
                        {collection.name}
                      </p>
                      {collection.overview && (
                        <p className="text-[11px] text-[#B3B3B3] leading-relaxed line-clamp-2">
                          {collection.overview}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={loadingCollectionId !== null}
                      onClick={() => void handleAddCollection(collection)}
                      className="px-3.5 py-2 rounded-xl glass-gold text-xs font-bold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer transition-transform hover:scale-[1.02] disabled:opacity-60 disabled:cursor-default disabled:hover:scale-100"
                    >
                      {loadingThis ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          <span>Loading…</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Add all films</span>
                        </>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

/* ---------- Main admin tab ---------- */

export function AdminMarathonsTab({
  onBanner,
  onError,
  onOpenMarathons,
}: AdminMarathonsTabProps) {
  const { customMarathons } = useSiteConfig();
  const [draft, setDraft] = useState<MarathonDraft | null>(null);
  const [saving, setSaving] = useState<'save' | 'delete' | null>(null);
  const [saveError, setSaveError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const sortedCustomMarathons = useMemo(
    () => sortMarathons(customMarathons),
    [customMarathons]
  );

  const draftFilmIds = useMemo(
    () => new Set((draft?.films ?? []).map((film) => film.tmdbId)),
    [draft]
  );

  const openNewMarathon = useCallback(() => {
    const maxSort = sortedCustomMarathons.reduce((max, item) => Math.max(max, item.sortOrder), 0);
    setDraft({
      id: makeMarathonId(),
      isNew: true,
      name: '',
      description: '',
      enabled: true,
      sortOrder: maxSort + 10,
      films: [],
    });
    setSaveError('');
    setConfirmDeleteId(null);
  }, [sortedCustomMarathons]);

  const openEditMarathon = useCallback((marathon: MovieMarathon) => {
    setDraft({
      id: marathon.id,
      isNew: false,
      name: marathon.name,
      description: marathon.description,
      enabled: marathon.enabled,
      sortOrder: marathon.sortOrder,
      films: marathon.films.map((film) => ({ ...film })),
    });
    setSaveError('');
    setConfirmDeleteId(null);
  }, []);

  const patchDraft = useCallback((patch: Partial<MarathonDraft>) => {
    setDraft((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  const closeDraft = useCallback(() => {
    setDraft(null);
    setSaveError('');
    setConfirmDeleteId(null);
  }, []);

  // Patch TMDB runtime/overview onto films that are still in the draft
  const enrichDraftFilms = useCallback((films: MarathonFilm[]) => {
    const ids = Array.from(new Set(films.map((film) => film.tmdbId)));
    if (ids.length === 0) return;
    void (async () => {
      const patches = new Map<number, { runtimeMinutes: number; overview: string }>();
      await Promise.all(
        ids.map(async (id) => {
          try {
            const brief = await getMovieBrief(id);
            const runtime =
              brief.runtime && brief.runtime > 0 && brief.runtime <= 600
                ? Math.round(brief.runtime)
                : 0;
            const overview = (brief.overview || '').slice(0, 800);
            if (runtime > 0 || overview) {
              patches.set(id, { runtimeMinutes: runtime, overview });
            }
          } catch {
            // Runtime enrichment is optional — films still play without it
          }
        })
      );
      if (patches.size === 0) return;
      setDraft((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          films: prev.films.map((film) => {
            const patch = patches.get(film.tmdbId);
            if (!patch) return film;
            return {
              ...film,
              runtimeMinutes: film.runtimeMinutes > 0 ? film.runtimeMinutes : patch.runtimeMinutes,
              overview: film.overview || patch.overview,
            };
          }),
        };
      });
    })();
  }, []);

  const appendFilmsToDraft = useCallback(
    (films: MarathonFilm[], label: string) => {
      const base: MarathonDraft =
        draft ?? {
          id: makeMarathonId(),
          isNew: true,
          name: '',
          description: '',
          enabled: true,
          sortOrder:
            sortedCustomMarathons.reduce((max, item) => Math.max(max, item.sortOrder), 0) + 10,
          films: [],
        };
      const existing = new Set(base.films.map((film) => film.tmdbId));
      const fresh = films.filter((film) => !existing.has(film.tmdbId));
      if (fresh.length === 0) {
        onError(`${label} is already in this marathon.`);
        return;
      }
      const room = MAX_MARATHON_FILMS - base.films.length;
      if (room <= 0) {
        onError(`A movie marathon can hold up to ${MAX_MARATHON_FILMS} films.`);
        return;
      }
      const toAdd = fresh.slice(0, room);
      setDraft({ ...base, films: [...base.films, ...toAdd] });
      setSaveError('');
      if (toAdd.length < fresh.length) {
        onBanner(
          `Added ${toAdd.length} film${toAdd.length === 1 ? '' : 's'} (${MAX_MARATHON_FILMS} film limit reached).`
        );
      } else if (toAdd.length === 1) {
        onBanner(`Added "${toAdd[0].title}" to the marathon.`);
      } else {
        onBanner(`Added ${toAdd.length} films from ${label} in release order.`);
      }
      enrichDraftFilms(toAdd);
    },
    [draft, enrichDraftFilms, onBanner, onError, sortedCustomMarathons]
  );

  const handleAddMovies = useCallback(
    (films: MarathonFilm[], label: string) => {
      appendFilmsToDraft(films, label);
    },
    [appendFilmsToDraft]
  );

  const handleAddCollection = useCallback(
    (_collectionId: number, collectionName: string, films: MarathonFilm[]) => {
      appendFilmsToDraft(films, collectionName);
    },
    [appendFilmsToDraft]
  );

  const removeDraftFilm = useCallback((tmdbId: number) => {
    setDraft((prev) =>
      prev ? { ...prev, films: prev.films.filter((film) => film.tmdbId !== tmdbId) } : prev
    );
  }, []);

  const moveDraftFilm = useCallback((tmdbId: number, direction: -1 | 1) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const index = prev.films.findIndex((film) => film.tmdbId === tmdbId);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= prev.films.length) return prev;
      const next = [...prev.films];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, films: next };
    });
  }, []);

  const saveDraft = useCallback(async () => {
    if (!draft) return;
    const name = draft.name.trim();
    if (!name) {
      const message = 'Give the movie marathon a name first.';
      setSaveError(message);
      onError(message);
      return;
    }
    if (draft.enabled && draft.films.length === 0) {
      const message = 'Add at least one film before publishing the marathon.';
      setSaveError(message);
      onError(message);
      return;
    }
    setSaving('save');
    setSaveError('');
    try {
      const saved = await saveMarathonInFirestore({
        id: draft.id,
        name,
        description: draft.description.trim(),
        enabled: draft.enabled,
        sortOrder: draft.sortOrder,
        films: draft.films,
      });
      setDraft(null);
      onBanner(
        saved.enabled
          ? `Marathon published: ${saved.name} (${saved.films.length} film${saved.films.length === 1 ? '' : 's'}).`
          : `Marathon saved as hidden: ${saved.name}.`
      );
    } catch (error) {
      const message = describeMarathonError(error, 'Unable to save the movie marathon right now.');
      setSaveError(message);
      onError(message);
    } finally {
      setSaving(null);
    }
  }, [draft, onBanner, onError]);

  const handleDeleteMarathon = useCallback(
    async (marathonId: string) => {
      setSaving('delete');
      setSaveError('');
      try {
        await deleteMarathonFromFirestore(marathonId);
        setConfirmDeleteId(null);
        setDraft((prev) => (prev && prev.id === marathonId ? null : prev));
        onBanner('Movie marathon deleted.');
      } catch (error) {
        const message = describeMarathonError(error, 'Unable to delete the movie marathon.');
        setSaveError(message);
        onError(message);
      } finally {
        setSaving(null);
      }
    },
    [onBanner, onError]
  );

  const isSaving = saving !== null;
  const draftRuntime = draft ? getMarathonTotalRuntimeMinutes(draft.films) : 0;

  return (
    <div className="space-y-5">
      <AdminSectionHeader
        icon={Clapperboard}
        accent="gold"
        eyebrow="Movie Marathon"
        title="Film Universes &amp; Custom Marathons"
        description="Create your own movie marathons: search for a movie or franchise, click Add on the films you want, and they autoplay back-to-back on the Movie Marathon page. Official universes like Iron Man 1–3 and the full MCU chronological order are built in."
        actions={
          <>
            <button
              type="button"
              onClick={openNewMarathon}
              className="px-4 py-2.5 rounded-xl glass-gold text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>New Marathon</span>
            </button>
            <button
              type="button"
              onClick={onOpenMarathons}
              className="px-4 py-2.5 rounded-xl glass-control hover:!border-[#FFFFFF]/70 text-xs font-semibold text-[#FFFFFF] inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Open Movie Marathon Page</span>
            </button>
          </>
        }
      />

      {/* ---------- Marathon editor ---------- */}
      {draft && (
        <div className="glass-surface rounded-3xl p-5 sm:p-7 space-y-6 border border-[#FFFFFF]/15">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#F6D365]">
                {draft.isNew ? 'New Movie Marathon' : 'Edit Movie Marathon'}
              </p>
              <h3 className="font-display text-xl font-bold text-[#FFFFFF]">
                {draft.name.trim() || 'Untitled Marathon'}
              </h3>
              <p className="text-[11px] font-mono text-[#B3B3B3] tabular-nums">
                {draft.films.length} film{draft.films.length === 1 ? '' : 's'}
                {draftRuntime > 0 ? ` · ${formatRuntimeMinutes(draftRuntime)} total` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={closeDraft}
              className="px-3 py-1.5 rounded-lg glass-control hover:!border-[#FFFFFF]/60 text-xs font-semibold text-[#D2D2D2] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Close</span>
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-[1fr_150px]">
            <label className="block space-y-2">
              <span className="text-xs font-semibold text-[#D2D2D2]">Marathon name</span>
              <input
                type="text"
                value={draft.name}
                maxLength={80}
                onChange={(e) => patchDraft({ name: e.target.value })}
                placeholder="e.g. Iron Man 1 to Iron Man 3"
                className="w-full px-4 py-3 rounded-xl glass-control focus:border-[#F6D365] focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080]"
              />
            </label>
            <label className="block space-y-2">
              <span className="text-xs font-semibold text-[#D2D2D2]">Sort order</span>
              <input
                type="number"
                min={0}
                max={9999}
                value={draft.sortOrder}
                onChange={(e) => {
                  const parsed = Number(e.target.value);
                  patchDraft({
                    sortOrder: Number.isFinite(parsed)
                      ? Math.max(0, Math.min(9999, Math.round(parsed)))
                      : 0,
                  });
                }}
                className="w-full px-4 py-3 rounded-xl glass-control focus:border-[#F6D365] focus:outline-none text-sm text-[#FFFFFF] bg-[#181818] tabular-nums"
              />
            </label>
          </div>

          <label className="block space-y-2">
            <span className="text-xs font-semibold text-[#D2D2D2]">Description (optional)</span>
            <textarea
              value={draft.description}
              maxLength={300}
              rows={2}
              onChange={(e) => patchDraft({ description: e.target.value })}
              placeholder="Shown on the Movie Marathon page, e.g. Tony Stark's complete solo run."
              className="w-full px-4 py-3 rounded-xl glass-control focus:border-[#F6D365] focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080] resize-y"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#D2D2D2]">Visibility</p>
              <button
                type="button"
                role="switch"
                aria-checked={draft.enabled}
                onClick={() => patchDraft({ enabled: !draft.enabled })}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer border transition-colors ${
                  draft.enabled
                    ? 'glass-gold border-[#F6D365]/50 text-[#141414]'
                    : 'glass-control border-transparent text-[#B3B3B3] hover:text-[#FFFFFF]'
                }`}
              >
                <Power className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{draft.enabled ? 'Published' : 'Hidden'}</span>
              </button>
            </div>
            <p className="text-[11px] text-[#808080] leading-relaxed max-w-md">
              Published marathons appear on the public Movie Marathon page and autoplay film after
              film. Hidden marathons stay here in the admin only.
            </p>
          </div>

          <div className="h-px bg-[#FFFFFF]/10" aria-hidden="true" />

          <MarathonFilmPicker
            existingIds={draftFilmIds}
            onAddMovies={handleAddMovies}
            onAddCollection={handleAddCollection}
            onError={onError}
          />

          <div className="space-y-2.5">
            <p className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.18em] text-[#B3B3B3]">
              <ListVideo className="w-3.5 h-3.5" aria-hidden="true" />
              Marathon order · {draft.films.length}/{MAX_MARATHON_FILMS} films
            </p>
            {draft.films.length === 0 ? (
              <p className="text-xs text-[#B3B3B3] rounded-xl border border-dashed border-[#FFFFFF]/15 px-4 py-5 text-center">
                No films yet — search above and click Add to build your marathon.
              </p>
            ) : (
              <ol className="space-y-2">
                {draft.films.map((film, index) => {
                  const poster = getTmdbPosterUrl(film.posterUrl || film.backdropUrl, 'w185');
                  return (
                    <li
                      key={`${film.tmdbId}_${index}`}
                      className="rounded-2xl border border-[#FFFFFF]/10 glass-control p-2.5 flex items-center gap-3"
                    >
                      <span className="w-6 h-6 rounded-lg bg-[#FFFFFF]/[0.07] text-[#D2D2D2] text-[11px] font-mono font-bold inline-flex items-center justify-center shrink-0 tabular-nums">
                        {index + 1}
                      </span>
                      {poster ? (
                        <img
                          src={poster}
                          alt=""
                          loading="lazy"
                          className="w-10 h-14 object-cover rounded-lg border border-[#FFFFFF]/10 shrink-0 bg-black/40"
                        />
                      ) : (
                        <span className="w-10 h-14 rounded-lg border border-[#FFFFFF]/10 shrink-0 bg-[#FFFFFF]/[0.05] flex items-center justify-center">
                          <Film className="w-4 h-4 text-[#808080]" aria-hidden="true" />
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#FFFFFF] truncate">
                          {film.title}
                          {film.year ? (
                            <span className="ml-2 text-[11px] font-mono font-normal text-[#B3B3B3] tabular-nums">
                              {film.year}
                            </span>
                          ) : null}
                        </p>
                        <p className="text-[11px] font-mono text-[#B3B3B3] tabular-nums">
                          TMDB #{film.tmdbId}
                          {film.runtimeMinutes > 0
                            ? ` · ${formatRuntimeMinutes(film.runtimeMinutes)}`
                            : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => moveDraftFilm(film.tmdbId, -1)}
                          disabled={index === 0}
                          className="w-8 h-8 rounded-lg glass-control hover:!border-[#FFFFFF]/60 text-[#D2D2D2] inline-flex items-center justify-center cursor-pointer disabled:opacity-35 disabled:cursor-default"
                          aria-label={`Move ${film.title} up`}
                        >
                          <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveDraftFilm(film.tmdbId, 1)}
                          disabled={index === draft.films.length - 1}
                          className="w-8 h-8 rounded-lg glass-control hover:!border-[#FFFFFF]/60 text-[#D2D2D2] inline-flex items-center justify-center cursor-pointer disabled:opacity-35 disabled:cursor-default"
                          aria-label={`Move ${film.title} down`}
                        >
                          <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeDraftFilm(film.tmdbId)}
                          className="w-8 h-8 rounded-lg glass-control hover:!border-[#E61E2A]/60 hover:text-[#FCA5A5] text-[#D2D2D2] inline-flex items-center justify-center cursor-pointer"
                          aria-label={`Remove ${film.title} from marathon`}
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>

          {saveError && (
            <div className="rounded-xl border border-[#E61E2A]/40 bg-[#E61E2A]/10 px-4 py-3 text-xs text-[#FCA5A5] leading-relaxed">
              {saveError}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void saveDraft()}
              className="px-5 py-2.5 rounded-xl glass-gold text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-transform hover:scale-[1.02] disabled:opacity-60 disabled:cursor-default disabled:hover:scale-100"
            >
              {saving === 'save' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{saving === 'save' ? 'Saving…' : 'Save Marathon'}</span>
            </button>
            {!draft.isNew && (
              <>
                {confirmDeleteId === draft.id ? (
                  <>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => void handleDeleteMarathon(draft.id)}
                      className="px-4 py-2.5 rounded-xl bg-[#E61E2A] text-[#FFFFFF] text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      {saving === 'delete' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>Yes, delete forever</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-4 py-2.5 rounded-xl glass-control text-xs font-semibold text-[#D2D2D2] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => setConfirmDeleteId(draft.id)}
                    className="px-4 py-2.5 rounded-xl glass-control hover:!border-[#E61E2A]/60 text-xs font-semibold text-[#D2D2D2] hover:text-[#FCA5A5] inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Delete Marathon</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* ---------- Quick picker when no draft is open ---------- */}
      {!draft && (
        <div className="glass-surface rounded-3xl p-5 sm:p-7 space-y-4 border border-[#FFFFFF]/15">
          <div className="space-y-1">
            <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#F6D365]">
              Create a custom marathon
            </p>
            <h3 className="font-display text-lg font-bold text-[#FFFFFF]">
              Search a movie — click Add — the rest is automatic
            </h3>
            <p className="text-xs text-[#B3B3B3] leading-relaxed">
              Start typing any film or franchise below and click Add. We&apos;ll open a new marathon
              with that film and let you add the rest, then save it to the Movie Marathon page.
            </p>
          </div>
          <MarathonFilmPicker
            existingIds={draftFilmIds}
            onAddMovies={handleAddMovies}
            onAddCollection={handleAddCollection}
            onError={onError}
          />
        </div>
      )}

      {/* ---------- Custom marathons list ---------- */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.18em] text-[#B3B3B3]">
            <Clapperboard className="w-3.5 h-3.5" aria-hidden="true" />
            Your Custom Marathons · {sortedCustomMarathons.length}
          </p>
          <p className="text-[11px] font-mono text-[#808080]">
            Stored in Firestore · visible on the Movie Marathon page
          </p>
        </div>

        {sortedCustomMarathons.length === 0 ? (
          <AdminEmptyState
            icon={Clapperboard}
            accent="gold"
            title="No custom marathons yet"
            description="Search for a movie above or press New Marathon to build your first custom film universe."
            action={
              <button
                type="button"
                onClick={openNewMarathon}
                className="px-4 py-2 rounded-xl glass-gold text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>New Marathon</span>
              </button>
            }
          />
        ) : (
          <ul className="space-y-2.5">
            {sortedCustomMarathons.map((marathon) => {
              const totalRuntime = getMarathonTotalRuntimeMinutes(marathon.films);
              const posters = marathon.films
                .slice(0, 3)
                .map((film) => getTmdbPosterUrl(film.posterUrl || film.backdropUrl, 'w185'))
                .filter(Boolean);
              return (
                <li
                  key={marathon.id}
                  className="rounded-2xl border border-[#FFFFFF]/10 glass-control p-3.5 sm:p-4 flex flex-wrap items-center gap-3 sm:gap-4"
                >
                  <div className="flex items-end -space-x-2.5 shrink-0">
                    {posters.length > 0 ? (
                      posters.map((poster, index) => (
                        <img
                          key={`${poster}_${index}`}
                          src={poster}
                          alt=""
                          loading="lazy"
                          className="w-9 h-14 object-cover rounded-lg border border-[#FFFFFF]/15 bg-black/40"
                        />
                      ))
                    ) : (
                      <span className="w-10 h-14 rounded-lg border border-[#FFFFFF]/10 bg-[#FFFFFF]/[0.05] flex items-center justify-center">
                        <Film className="w-4 h-4 text-[#808080]" aria-hidden="true" />
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-[#FFFFFF] truncate">{marathon.name}</p>
                      {marathon.enabled ? (
                        <AdminPill tone="success" dot>
                          Published
                        </AdminPill>
                      ) : (
                        <AdminPill tone="neutral">Hidden</AdminPill>
                      )}
                    </div>
                    {marathon.description && (
                      <p className="text-[11px] text-[#B3B3B3] leading-relaxed line-clamp-1">
                        {marathon.description}
                      </p>
                    )}
                    <p className="text-[11px] font-mono text-[#B3B3B3] tabular-nums flex flex-wrap items-center gap-x-3 gap-y-0.5">
                      <span className="inline-flex items-center gap-1">
                        <ListVideo className="w-3 h-3" aria-hidden="true" />
                        {marathon.films.length} film{marathon.films.length === 1 ? '' : 's'}
                      </span>
                      {totalRuntime > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          {formatRuntimeMinutes(totalRuntime)}
                        </span>
                      )}
                      <span>Order #{marathon.sortOrder}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditMarathon(marathon)}
                      className="px-3.5 py-2 rounded-xl glass-control hover:!border-[#FFFFFF]/60 text-xs font-semibold text-[#FFFFFF] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                    {confirmDeleteId === marathon.id ? (
                      <>
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => void handleDeleteMarathon(marathon.id)}
                          className="px-3.5 py-2 rounded-xl bg-[#E61E2A] text-[#FFFFFF] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                        >
                          {saving === 'delete' ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>Confirm delete</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-3 py-2 rounded-xl glass-control text-xs font-semibold text-[#D2D2D2] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => setConfirmDeleteId(marathon.id)}
                        className="px-3.5 py-2 rounded-xl glass-control hover:!border-[#E61E2A]/60 text-xs font-semibold text-[#D2D2D2] hover:text-[#FCA5A5] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* ---------- Built-in official universes ---------- */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.18em] text-[#B3B3B3]">
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            Official Film Universes · {DEFAULT_MOVIE_MARATHONS.length} built in
          </p>
          <p className="text-[11px] font-mono text-[#808080]">
            Always available · autoplay enabled
          </p>
        </div>
        <ul className="grid gap-2.5 sm:grid-cols-2">
          {DEFAULT_MOVIE_MARATHONS.map((marathon) => (
            <li
              key={marathon.id}
              className="rounded-2xl border border-[#FFFFFF]/10 glass-control p-3.5 space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-[#FFFFFF] truncate">{marathon.name}</p>
                <AdminPill tone="gold">
                  {marathon.films.length} film{marathon.films.length === 1 ? '' : 's'}
                </AdminPill>
              </div>
              <p className="text-[11px] text-[#B3B3B3] leading-relaxed line-clamp-2">
                {marathon.description}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
