import { useEffect, useState } from 'react';
import { Check, Film, Loader2, Search, Tv, X } from 'lucide-react';
import {
  getMediaTitle,
  getMediaYear,
  getTmdbHomeBundle,
  getTmdbPosterUrl,
  inferMediaKind,
  searchMovies,
  searchTvShows,
} from '../services/tmdb';
import type { MediaKind, TmdbMediaSummary } from '../types/tmdb';

export interface WatchPartyTitleSelection {
  mediaType: MediaKind;
  tmdbId: number;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseYear: string;
  voteAverage: number;
}

interface WatchPartyTitleFinderProps {
  selectedTitle?: WatchPartyTitleSelection | null;
  onSelectTitle: (selection: WatchPartyTitleSelection) => void;
  compact?: boolean;
  autoFocus?: boolean;
  actionLabel?: string;
}

type SearchScope = 'all' | 'movie' | 'tv';

function toSelection(item: TmdbMediaSummary, forcedKind?: MediaKind): WatchPartyTitleSelection {
  const mediaType = forcedKind || inferMediaKind(item, 'movie');
  return {
    mediaType,
    tmdbId: item.id,
    title: getMediaTitle(item),
    posterPath: item.poster_path ?? null,
    backdropPath: item.backdrop_path ?? null,
    releaseYear: getMediaYear(item),
    voteAverage: typeof item.vote_average === 'number' ? item.vote_average : 0,
  };
}

export function WatchPartyTitleFinder({
  selectedTitle = null,
  onSelectTitle,
  compact = false,
  autoFocus = false,
  actionLabel,
}: WatchPartyTitleFinderProps) {
  const [queryText, setQueryText] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [scope, setScope] = useState<SearchScope>('all');
  const [trendingPool, setTrendingPool] = useState<WatchPartyTitleSelection[]>([]);
  const [results, setResults] = useState<WatchPartyTitleSelection[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(queryText.trim());
    }, 280);
    return () => window.clearTimeout(timer);
  }, [queryText]);

  // Preload popular trending picks for immediate zero-query browsing
  useEffect(() => {
    let cancelled = false;
    getTmdbHomeBundle()
      .then((bundle) => {
        if (cancelled) return;
        const seen = new Set<string>();
        const combined: WatchPartyTitleSelection[] = [];
        const pushList = (items: TmdbMediaSummary[], kind?: MediaKind) => {
          for (const item of items) {
            if (!item || !item.id) continue;
            const resolvedKind = kind || inferMediaKind(item, 'movie');
            if (item.media_type === 'person') continue;
            const key = `${resolvedKind}_${item.id}`;
            if (seen.has(key)) continue;
            seen.add(key);
            combined.push(toSelection(item, resolvedKind));
          }
        };

        pushList(bundle.trendingAll?.results || []);
        pushList(bundle.popularMovies?.results || [], 'movie');
        pushList(bundle.popularTv?.results || [], 'tv');
        setTrendingPool(combined);
      })
      .catch(() => {
        // Non-fatal; user can still search directly
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Run live search whenever debounced query or scope changes
  useEffect(() => {
    let cancelled = false;
    if (!debouncedQuery) {
      setErrorMsg('');
      setLoading(false);
      const filtered = trendingPool.filter((item) =>
        scope === 'all' ? true : item.mediaType === scope
      );
      setResults(filtered.slice(0, 18));
      return;
    }

    setLoading(true);
    setErrorMsg('');

    const run = async () => {
      try {
        const [movieRes, tvRes] = await Promise.all([
          scope === 'tv'
            ? Promise.resolve(null)
            : searchMovies(debouncedQuery, 1, 12),
          scope === 'movie'
            ? Promise.resolve(null)
            : searchTvShows(debouncedQuery, 1, 12),
        ]);
        if (cancelled) return;

        const merged: Array<WatchPartyTitleSelection & { score: number }> = [];
        const seen = new Set<string>();

        const addItems = (items: TmdbMediaSummary[] | undefined, kind: MediaKind) => {
          if (!items) return;
          items.forEach((item, index) => {
            if (!item || !item.id) return;
            const key = `${kind}_${item.id}`;
            if (seen.has(key)) return;
            seen.add(key);
            const sel = toSelection(item, kind);
            const hasPosterBoost = sel.posterPath ? 25 : 0;
            const popBoost = Math.min(80, (item.popularity || 0) * 0.4);
            const rankBoost = Math.max(0, 20 - index * 1.5);
            merged.push({
              ...sel,
              score: hasPosterBoost + popBoost + rankBoost,
            });
          });
        };

        addItems(movieRes?.results, 'movie');
        addItems(tvRes?.results, 'tv');

        merged.sort((a, b) => b.score - a.score);
        setResults(merged.slice(0, 20));
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to search titles right now.');
          setResults([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [debouncedQuery, scope, trendingPool]);

  return (
    <div className="space-y-2.5">
      {/* Search Box + Scope Filter */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1 min-w-0">
          <Search
            className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            autoFocus={autoFocus}
            maxLength={80}
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Find a movie or TV show..."
            aria-label="Search movies and TV shows for Watch Party"
            className="w-full pl-8 pr-8 py-2 rounded-xl glass-control focus:!border-[#0050AA] focus:outline-none text-xs sm:text-sm text-white placeholder:text-[#64748B]"
          />
          {queryText && (
            <button
              type="button"
              onClick={() => setQueryText('')}
              aria-label="Clear title search"
              className="w-6 h-6 rounded-lg text-[#94A3B8] hover:text-white flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-1 p-1 glass-control rounded-xl shrink-0">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'movie', label: 'Movies' },
              { id: 'tv', label: 'TV' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setScope(tab.id)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                scope === tab.id
                  ? 'glass-cobalt text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Section Header */}
      <div className="flex items-center justify-between text-[11px] text-[#94A3B8] px-0.5">
        <span>
          {debouncedQuery
            ? `Search results for "${debouncedQuery}"`
            : 'Popular picks right now'}
        </span>
        {loading && (
          <span className="inline-flex items-center gap-1 text-[#FFF000]">
            <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
            <span>Searching</span>
          </span>
        )}
      </div>

      {/* Scrollable Results List */}
      <div
        className={`overflow-y-auto pr-1 space-y-1.5 ${
          compact ? 'max-h-[210px]' : 'max-h-[235px]'
        }`}
      >
        {errorMsg ? (
          <p role="alert" className="text-xs text-[#FCA5A5] py-4 text-center px-2">
            {errorMsg}
          </p>
        ) : loading && results.length === 0 ? (
          <div className="space-y-1.5">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-14 rounded-xl bg-white/5 animate-pulse border border-white/5"
              />
            ))}
          </div>
        ) : results.length === 0 ? (
          <div className="py-6 text-center space-y-1">
            <p className="text-xs font-medium text-[#CBD5E1]">
              {debouncedQuery
                ? 'No matching movies or TV shows found.'
                : 'Type a movie or TV show title above.'}
            </p>
            {debouncedQuery && (
              <p className="text-[11px] text-[#94A3B8]">
                Try a shorter title or switch between All, Movies, and TV.
              </p>
            )}
          </div>
        ) : (
          results.map((item) => {
            const posterUrl = getTmdbPosterUrl(item.posterPath, 'w185');
            const isSelected =
              selectedTitle?.tmdbId === item.tmdbId &&
              selectedTitle?.mediaType === item.mediaType;

            return (
              <button
                key={`${item.mediaType}_${item.tmdbId}`}
                type="button"
                onClick={() => onSelectTitle(item)}
                className={`w-full text-left flex items-center gap-3 p-2 rounded-xl border transition-colors cursor-pointer ${
                  isSelected
                    ? 'glass-cobalt border-[#FFF000]/75'
                    : 'bg-white/[0.03] hover:bg-white/[0.08] border-white/10 hover:border-white/25'
                }`}
              >
                <div className="w-9 h-[52px] rounded-lg overflow-hidden bg-white/5 border border-white/10 shrink-0 flex items-center justify-center">
                  {posterUrl ? (
                    <img
                      src={posterUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  ) : item.mediaType === 'tv' ? (
                    <Tv className="w-4 h-4 text-[#94A3B8]" aria-hidden="true" />
                  ) : (
                    <Film className="w-4 h-4 text-[#94A3B8]" aria-hidden="true" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-xs sm:text-sm font-semibold text-white truncate">
                    {item.title}
                  </p>
                  <div className="flex items-center gap-1.5 text-[11px] text-[#94A3B8] tabular-nums mt-0.5">
                    <span>{item.mediaType === 'tv' ? 'TV Show' : 'Movie'}</span>
                    {item.releaseYear && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{item.releaseYear}</span>
                      </>
                    )}
                    {item.voteAverage > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#FFF000]">★ {item.voteAverage.toFixed(1)}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="shrink-0">
                  {isSelected ? (
                    <span className="w-6 h-6 rounded-full bg-[#FFF000] text-[#07090F] flex items-center justify-center">
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                    </span>
                  ) : actionLabel ? (
                    <span className="px-2.5 py-1 rounded-lg glass-control text-[11px] font-semibold text-white whitespace-nowrap">
                      {actionLabel}
                    </span>
                  ) : null}
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
