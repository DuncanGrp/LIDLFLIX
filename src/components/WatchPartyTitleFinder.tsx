import { useEffect, useMemo, useState } from 'react';
import { Check, Film, Loader2, Search, ShieldAlert, Tv, X } from 'lucide-react';
import { useBodyCams } from '../context/BodyCamsContext';
import {
  getMediaTitle,
  getMediaYear,
  getTmdbHomeBundle,
  getTmdbPosterUrl,
  inferMediaKind,
  searchMovies,
  searchTvShows,
} from '../services/tmdb';
import type { BodyCamRegion, BodyCamVideo } from '../types/bodycam';
import type { MediaKind, TmdbMediaSummary } from '../types/tmdb';
import type { WatchPartyMediaType } from '../types/watchParty';

export interface WatchPartyTitleSelection {
  mediaType: WatchPartyMediaType;
  tmdbId: number;
  videoId?: string;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseYear: string;
  voteAverage: number;
  subtitle?: string;
  region?: BodyCamRegion;
}

export type WatchPartySearchScope = 'all' | 'movie' | 'tv' | 'bodycam';

interface WatchPartyTitleFinderProps {
  selectedTitle?: WatchPartyTitleSelection | null;
  onSelectTitle: (selection: WatchPartyTitleSelection) => void;
  compact?: boolean;
  autoFocus?: boolean;
  actionLabel?: string;
  defaultScope?: WatchPartySearchScope;
  queuedKeys?: ReadonlySet<string>;
}

export function getWatchPartySelectionKey(item: {
  mediaType: WatchPartyMediaType;
  tmdbId: number;
  videoId?: string;
}): string {
  return item.mediaType === 'bodycam'
    ? `bodycam_${item.videoId || ''}`
    : `${item.mediaType}_${item.tmdbId}`;
}

export function resolveFinderThumbUrl(raw?: string | null): string {
  if (!raw) return '';
  if (raw.startsWith('https://i.ytimg.com/')) return raw;
  return getTmdbPosterUrl(raw, 'w185');
}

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

function bodyCamToSelection(video: BodyCamVideo): WatchPartyTitleSelection {
  const region: BodyCamRegion = video.region === 'UK' ? 'UK' : 'US';
  const parts = [region, video.channelName];
  if (video.incidentType && video.incidentType !== 'Other') {
    parts.push(video.incidentType);
  }
  return {
    mediaType: 'bodycam',
    tmdbId: 0,
    videoId: video.videoId,
    title: video.title,
    posterPath:
      video.thumbnailUrl || `https://i.ytimg.com/vi/${video.videoId}/hqdefault.jpg`,
    backdropPath: null,
    releaseYear: '',
    voteAverage: 0,
    subtitle: parts.join(' · '),
    region,
  };
}

function matchesBodyCamQuery(video: BodyCamVideo, tokens: string[]): boolean {
  if (tokens.length === 0) return true;
  const haystack = [
    video.title,
    video.channelName,
    video.agency,
    video.city,
    video.incidentType,
    video.region || 'US',
    video.region === 'UK' ? 'uk british road wars police interceptors' : 'us american police bodycam',
  ]
    .join(' ')
    .toLowerCase();
  return tokens.every((tok) => haystack.includes(tok));
}

export function WatchPartyTitleFinder({
  selectedTitle = null,
  onSelectTitle,
  compact = false,
  autoFocus = false,
  actionLabel,
  defaultScope = 'all',
  queuedKeys,
}: WatchPartyTitleFinderProps) {
  const { videos: bodyCamVideos, loading: bodyCamsLoading } = useBodyCams();

  const [queryText, setQueryText] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [scope, setScope] = useState<WatchPartySearchScope>(defaultScope);
  const [trendingPool, setTrendingPool] = useState<WatchPartyTitleSelection[]>([]);
  const [tmdbResults, setTmdbResults] = useState<WatchPartyTitleSelection[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(queryText.trim());
    }, 240);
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
        // Non-fatal; user can still search directly or pick body cams
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const bodyCamResults = useMemo<WatchPartyTitleSelection[]>(() => {
    if (scope === 'movie' || scope === 'tv') return [];
    const tokens = debouncedQuery
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    const matched =
      tokens.length === 0
        ? bodyCamVideos
        : bodyCamVideos.filter((v) => matchesBodyCamQuery(v, tokens));
    const cap = scope === 'bodycam' ? 28 : debouncedQuery ? 8 : 6;
    return matched.slice(0, cap).map(bodyCamToSelection);
  }, [bodyCamVideos, debouncedQuery, scope]);

  // Run live TMDB search whenever debounced query or scope changes
  useEffect(() => {
    let cancelled = false;

    if (scope === 'bodycam') {
      setErrorMsg('');
      setLoading(false);
      setTmdbResults([]);
      return;
    }

    if (!debouncedQuery) {
      setErrorMsg('');
      setLoading(false);
      const filtered = trendingPool.filter((item) =>
        scope === 'all' ? true : item.mediaType === scope
      );
      setTmdbResults(filtered.slice(0, scope === 'all' ? 14 : 18));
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
        setTmdbResults(merged.slice(0, 18));
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to search titles right now.');
          setTmdbResults([]);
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

  const results = useMemo<WatchPartyTitleSelection[]>(() => {
    if (scope === 'bodycam') return bodyCamResults;
    if (scope === 'movie' || scope === 'tv') return tmdbResults;
    if (!debouncedQuery) {
      // Interleave popular Movies/TV with a few fresh US/UK Body Cams
      const out: WatchPartyTitleSelection[] = [];
      let bIdx = 0;
      for (let i = 0; i < tmdbResults.length; i++) {
        out.push(tmdbResults[i]);
        if ((i + 1) % 3 === 0 && bIdx < bodyCamResults.length) {
          out.push(bodyCamResults[bIdx++]);
        }
      }
      while (bIdx < bodyCamResults.length) {
        out.push(bodyCamResults[bIdx++]);
      }
      return out;
    }
    return [...tmdbResults, ...bodyCamResults];
  }, [bodyCamResults, debouncedQuery, scope, tmdbResults]);

  const isSearching = loading || (scope === 'bodycam' && bodyCamsLoading && results.length === 0);

  return (
    <div className="space-y-2.5">
      {/* Search Box + Scope Filter */}
      <div className="space-y-2">
        <div className="relative flex-1 min-w-0">
          <Search
            className="w-3.5 h-3.5 text-[#B3B3B3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            autoFocus={autoFocus}
            maxLength={80}
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder={
              scope === 'bodycam'
                ? 'Search US & UK body cams, forces, cities...'
                : 'Find a movie, TV show, or body cam...'
            }
            aria-label="Search movies, TV shows, and body cams for Watch Party"
            className="w-full pl-8 pr-8 py-2 rounded-xl glass-control focus:!border-[#E61E2A] focus:outline-none text-xs sm:text-sm text-[#FFFFFF] placeholder:text-[#808080]"
          />
          {queryText && (
            <button
              type="button"
              onClick={() => setQueryText('')}
              aria-label="Clear title search"
              className="w-7 h-7 rounded-lg text-[#B3B3B3] hover:text-[#FFFFFF] flex items-center justify-center absolute right-1 top-1/2 -translate-y-1/2 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-4 gap-1 p-1 glass-control rounded-xl">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'movie', label: 'Movies' },
              { id: 'tv', label: 'TV' },
              { id: 'bodycam', label: 'Body Cams' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setScope(tab.id)}
              className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                scope === tab.id
                  ? 'glass-cobalt text-[#141414]'
                  : 'text-[#B3B3B3] hover:text-[#FFFFFF]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Section Header */}
      <div className="flex items-center justify-between text-[11px] text-[#B3B3B3] px-0.5">
        <span className="truncate">
          {debouncedQuery
            ? `Results for "${debouncedQuery}"`
            : scope === 'bodycam'
              ? 'Latest US & UK body cam clips'
              : 'Popular picks & latest body cams'}
        </span>
        {isSearching && (
          <span className="inline-flex items-center gap-1 text-[#FFFFFF] shrink-0 ml-2">
            <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
            <span>Loading</span>
          </span>
        )}
      </div>

      {/* Scrollable Results List */}
      <div
        className={`overflow-y-auto pr-1 space-y-1.5 ${
          compact ? 'max-h-[215px]' : 'max-h-[245px]'
        }`}
      >
        {errorMsg && results.length === 0 ? (
          <p role="alert" className="text-xs text-[#FCA5A5] py-4 text-center px-2">
            {errorMsg}
          </p>
        ) : isSearching && results.length === 0 ? (
          <div className="space-y-1.5">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-14 rounded-xl bg-[#FFFFFF]/5 animate-pulse border border-[#FFFFFF]/5"
              />
            ))}
          </div>
        ) : results.length === 0 ? (
          <div className="py-6 text-center space-y-1">
            <p className="text-xs font-medium text-[#D2D2D2]">
              {debouncedQuery
                ? 'No matching movies, TV shows, or body cams found.'
                : 'Type a title, police force, or city above.'}
            </p>
            {debouncedQuery && (
              <p className="text-[11px] text-[#B3B3B3]">
                Try a shorter keyword or switch between All, Movies, TV, and Body Cams.
              </p>
            )}
          </div>
        ) : (
          results.map((item) => {
            const itemKey = getWatchPartySelectionKey(item);
            const thumbUrl = resolveFinderThumbUrl(item.posterPath);
            const isSelected =
              selectedTitle !== null &&
              getWatchPartySelectionKey(selectedTitle) === itemKey;
            const isAlreadyQueued = Boolean(queuedKeys?.has(itemKey));

            return (
              <button
                key={itemKey}
                type="button"
                disabled={isAlreadyQueued}
                onClick={() => onSelectTitle(item)}
                className={`w-full text-left flex items-center gap-3 p-2 rounded-xl border transition-colors ${
                  isAlreadyQueued
                    ? 'bg-[#FFFFFF]/[0.02] border-[#FFFFFF]/5 opacity-60 cursor-default'
                    : isSelected
                      ? 'glass-cobalt border-[#FFFFFF]/75 cursor-pointer'
                      : 'bg-[#FFFFFF]/[0.03] hover:bg-[#FFFFFF]/[0.08] border-[#FFFFFF]/10 hover:border-[#FFFFFF]/25 cursor-pointer'
                }`}
              >
                <div
                  className={`${
                    item.mediaType === 'bodycam' ? 'w-14 h-9' : 'w-9 h-[52px]'
                  } rounded-lg overflow-hidden bg-[#FFFFFF]/5 border border-[#FFFFFF]/10 shrink-0 flex items-center justify-center`}
                >
                  {thumbUrl ? (
                    <img
                      src={thumbUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  ) : item.mediaType === 'bodycam' ? (
                    <ShieldAlert className="w-4 h-4 text-[#FFFFFF]" aria-hidden="true" />
                  ) : item.mediaType === 'tv' ? (
                    <Tv className="w-4 h-4 text-[#B3B3B3]" aria-hidden="true" />
                  ) : (
                    <Film className="w-4 h-4 text-[#B3B3B3]" aria-hidden="true" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p
                    className={`text-xs sm:text-sm font-semibold truncate ${
                      isSelected ? 'text-[#141414]' : 'text-[#FFFFFF]'
                    }`}
                  >
                    {item.title}
                  </p>
                  <div
                    className={`flex items-center gap-1.5 text-[11px] tabular-nums mt-0.5 truncate ${
                      isSelected ? 'text-[#141414]/80' : 'text-[#B3B3B3]'
                    }`}
                  >
                    {item.mediaType === 'bodycam' ? (
                      <>
                        <span
                          className={`font-medium shrink-0 ${
                            isSelected ? 'text-[#141414]/90' : 'text-[#FFFFFF]/90'
                          }`}
                        >
                          Body Cam
                        </span>
                        {item.subtitle && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{item.subtitle}</span>
                          </>
                        )}
                      </>
                    ) : (
                      <>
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
                            <span className={isSelected ? 'text-[#141414]' : 'text-[#FFFFFF]'}>
                              ★ {item.voteAverage.toFixed(1)}
                            </span>
                          </>
                        )}
                      </>
                    )}
                  </div>
                </div>

                <div className="shrink-0">
                  {isAlreadyQueued ? (
                    <span className="px-2 py-1 rounded-lg bg-[#FFFFFF]/5 text-[11px] font-medium text-[#B3B3B3] whitespace-nowrap">
                      Queued
                    </span>
                  ) : isSelected ? (
                    <span className="w-6 h-6 rounded-full bg-[#FFFFFF] text-[#141414] flex items-center justify-center">
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                    </span>
                  ) : actionLabel ? (
                    <span className="px-2.5 py-1 rounded-lg glass-control text-[11px] font-semibold text-[#FFFFFF] whitespace-nowrap">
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
