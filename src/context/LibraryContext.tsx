import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { HistoryRecord, MediaKind, WatchlistRecord } from '../types/tmdb';

const LS_WATCHLIST = 'lidlflix_tmdb_watchlist_v2';
const LS_HISTORY = 'lidlflix_tmdb_history_v2';

export interface WatchlistInput {
  tmdbId: number;
  mediaType: MediaKind;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseYear: string;
  voteAverage: number;
}

export interface HistoryProgressInput {
  tmdbId: number;
  mediaType: MediaKind;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseYear: string;
  voteAverage: number;
  seasonNumber?: number;
  episodeNumber?: number;
  episodeTitle?: string;
  progressSeconds?: number;
  durationSeconds?: number;
  completed?: boolean;
  immediate?: boolean;
}

interface LibraryContextValue {
  watchlist: WatchlistRecord[];
  watchlistIds: Set<string>;
  history: HistoryRecord[];
  historyMap: Map<string, HistoryRecord>;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  dismissToast: () => void;
  isInWatchlist: (mediaType: MediaKind, tmdbId: number) => boolean;
  toggleWatchlist: (item: WatchlistInput) => Promise<void>;
  getHistoryEntry: (mediaType: MediaKind, tmdbId: number) => HistoryRecord | undefined;
  saveWatchProgress: (input: HistoryProgressInput) => Promise<void>;
  removeFromHistory: (mediaId: string) => Promise<void>;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

export function makeMediaKey(mediaType: MediaKind, tmdbId: number): string {
  return `${mediaType}_${tmdbId}`;
}

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocalJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function clampStr(val: string | null | undefined, max: number): string {
  return (val || '').trim().slice(0, max);
}

function sanitizeTmdbPath(val: string | null | undefined): string {
  const trimmed = clampStr(val, 200);
  if (!trimmed) return '';
  return /^\/[a-zA-Z0-9_\-.]+$/.test(trimmed) ? trimmed : '';
}

function clampNum(val: number | undefined, min: number, max: number, fallback = 0): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

function clampInt(val: number | undefined, min: number, max: number, fallback = 0): number {
  return Math.round(clampNum(val, min, max, fallback));
}

export function LibraryProvider({ children }: { children: React.ReactNode }) {
  const [watchlist, setWatchlist] = useState<WatchlistRecord[]>(() =>
    readLocalJson<WatchlistRecord[]>(LS_WATCHLIST, [])
  );
  const [history, setHistory] = useState<HistoryRecord[]>(() =>
    readLocalJson<HistoryRecord[]>(LS_HISTORY, [])
  );

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const lastHistorySaveRef = useRef<Map<string, number>>(new Map());

  const showToast = useCallback((msg: string) => setToastMessage(msg), []);
  const dismissToast = useCallback(() => setToastMessage(null), []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3500);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  useEffect(() => {
    writeLocalJson(LS_WATCHLIST, watchlist);
  }, [watchlist]);

  useEffect(() => {
    writeLocalJson(LS_HISTORY, history);
  }, [history]);

  const watchlistIds = useMemo(() => new Set(watchlist.map((w) => w.mediaId)), [watchlist]);
  const historyMap = useMemo(() => {
    const map = new Map<string, HistoryRecord>();
    for (const h of history) map.set(h.mediaId, h);
    return map;
  }, [history]);

  const isInWatchlist = useCallback(
    (mediaType: MediaKind, tmdbId: number) => watchlistIds.has(makeMediaKey(mediaType, tmdbId)),
    [watchlistIds]
  );

  const getHistoryEntry = useCallback(
    (mediaType: MediaKind, tmdbId: number) => historyMap.get(makeMediaKey(mediaType, tmdbId)),
    [historyMap]
  );

  const toggleWatchlist = useCallback(
    async (item: WatchlistInput) => {
      const mediaId = makeMediaKey(item.mediaType, item.tmdbId);
      const exists = watchlistIds.has(mediaId);

      setWatchlist((prev) =>
        exists
          ? prev.filter((w) => w.mediaId !== mediaId)
          : [
              {
                mediaId,
                tmdbId: clampInt(item.tmdbId, 1, 999999999, 1),
                mediaType: item.mediaType === 'tv' ? 'tv' : 'movie',
                title: clampStr(item.title, 200) || 'Untitled',
                posterPath: sanitizeTmdbPath(item.posterPath),
                backdropPath: sanitizeTmdbPath(item.backdropPath),
                releaseYear: clampStr(item.releaseYear, 10),
                voteAverage: clampNum(item.voteAverage, 0, 10, 0),
                addedAtMs: Date.now(),
              },
              ...prev,
            ]
      );
      showToast(exists ? `Removed "${item.title}" from My List.` : `Added "${item.title}" to My List.`);
    },
    [showToast, watchlistIds]
  );

  const saveWatchProgress = useCallback(
    async (input: HistoryProgressInput) => {
      const mediaId = makeMediaKey(input.mediaType, input.tmdbId);
      const existing = historyMap.get(mediaId);

      const now = Date.now();
      const lastWrite = lastHistorySaveRef.current.get(mediaId) || 0;
      if (!input.immediate && existing && now - lastWrite < 5000) {
        return;
      }
      lastHistorySaveRef.current.set(mediaId, now);

      const nextRecord: HistoryRecord = {
        mediaId,
        tmdbId: clampInt(input.tmdbId, 1, 999999999, 1),
        mediaType: input.mediaType === 'tv' ? 'tv' : 'movie',
        title: clampStr(input.title, 200) || 'Untitled',
        posterPath: sanitizeTmdbPath(input.posterPath),
        backdropPath: sanitizeTmdbPath(input.backdropPath),
        releaseYear: clampStr(input.releaseYear, 10),
        voteAverage: clampNum(input.voteAverage, 0, 10, 0),
        seasonNumber: clampInt(input.seasonNumber ?? existing?.seasonNumber, 0, 200, 0),
        episodeNumber: clampInt(input.episodeNumber ?? existing?.episodeNumber, 0, 2000, 0),
        episodeTitle: clampStr(input.episodeTitle ?? existing?.episodeTitle, 200),
        progressSeconds: clampNum(input.progressSeconds ?? existing?.progressSeconds, 0, 86400, 0),
        durationSeconds: clampNum(input.durationSeconds ?? existing?.durationSeconds, 0, 86400, 0),
        completed: input.completed ?? existing?.completed ?? false,
        lastWatchedAtMs: now,
      };

      setHistory((prev) => [nextRecord, ...prev.filter((h) => h.mediaId !== mediaId)]);
    },
    [historyMap]
  );

  const removeFromHistory = useCallback(
    async (mediaId: string) => {
      setHistory((prev) => prev.filter((h) => h.mediaId !== mediaId));
      showToast('Removed from Continue Watching.');
    },
    [showToast]
  );

  const value: LibraryContextValue = {
    watchlist,
    watchlistIds,
    history,
    historyMap,
    toastMessage,
    showToast,
    dismissToast,
    isInWatchlist,
    toggleWatchlist,
    getHistoryEntry,
    saveWatchProgress,
    removeFromHistory,
  };

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary(): LibraryContextValue {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary must be used within a LibraryProvider');
  return ctx;
}
