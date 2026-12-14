import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccountApiError,
  deleteAccountHistoryItem,
  deleteAccountWatchlistItem,
  fetchAccountLibrary,
  mergeAccountLibrary,
  putAccountHistoryItem,
  putAccountWatchlistItem,
} from '../services/account';
import { HistoryRecord, MediaKind, WatchlistRecord } from '../types/tmdb';
import { useAccount } from './AccountContext';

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
  syncingLibrary: boolean;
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

function removeLocalKey(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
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
  const { user, token, authOrigin, clearExpiredSession } = useAccount();

  const [watchlist, setWatchlist] = useState<WatchlistRecord[]>(() =>
    readLocalJson<WatchlistRecord[]>(LS_WATCHLIST, [])
  );
  const [history, setHistory] = useState<HistoryRecord[]>(() =>
    readLocalJson<HistoryRecord[]>(LS_HISTORY, [])
  );
  const [syncingLibrary, setSyncingLibrary] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const lastHistorySaveRef = useRef<Map<string, number>>(new Map());
  const syncedUserIdRef = useRef<string | null>(null);

  const showToast = useCallback((msg: string) => setToastMessage(msg), []);
  const dismissToast = useCallback(() => setToastMessage(null), []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3500);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  // Persist to localStorage only in guest mode so signed-in user libraries stay isolated
  useEffect(() => {
    if (user) return;
    writeLocalJson(LS_WATCHLIST, watchlist);
  }, [user, watchlist]);

  useEffect(() => {
    if (user) return;
    writeLocalJson(LS_HISTORY, history);
  }, [history, user]);

  // Sync guest library on interactive sign-in, or load cloud library silently when session restores
  useEffect(() => {
    if (!user) {
      if (syncedUserIdRef.current !== null) {
        syncedUserIdRef.current = null;
        setWatchlist(readLocalJson<WatchlistRecord[]>(LS_WATCHLIST, []));
        setHistory(readLocalJson<HistoryRecord[]>(LS_HISTORY, []));
        showToast('Signed out.');
      }
      return;
    }

    if (syncedUserIdRef.current === user.id) {
      return;
    }

    let cancelled = false;
    const activeToken = token;
    const activeUser = user;
    const guestWatchlist = readLocalJson<WatchlistRecord[]>(LS_WATCHLIST, []);
    const guestHistory = readLocalJson<HistoryRecord[]>(LS_HISTORY, []);
    const hasGuestSaves = guestWatchlist.length > 0 || guestHistory.length > 0;

    setSyncingLibrary(true);

    const syncPromise = hasGuestSaves
      ? mergeAccountLibrary(activeToken, {
          watchlist: guestWatchlist,
          history: guestHistory,
        })
      : fetchAccountLibrary(activeToken);

    syncPromise
      .then((snapshot) => {
        if (cancelled) return;
        syncedUserIdRef.current = activeUser.id;
        setWatchlist(snapshot.watchlist);
        setHistory(snapshot.history);
        if (hasGuestSaves) {
          removeLocalKey(LS_WATCHLIST);
          removeLocalKey(LS_HISTORY);
        }
        const mergedCount = snapshot.mergedNewCount || 0;
        if (authOrigin === 'interactive') {
          showToast(
            mergedCount > 0
              ? `Signed in as ${activeUser.displayName} — synced ${mergedCount} saved ${
                  mergedCount === 1 ? 'item' : 'items'
                } to your account.`
              : `Signed in as ${activeUser.displayName}.`
          );
        } else if (mergedCount > 0) {
          showToast(
            `Synced ${mergedCount} saved ${mergedCount === 1 ? 'item' : 'items'} to your account.`
          );
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof AccountApiError && err.status === 401) {
          clearExpiredSession();
          return;
        }
        if (authOrigin === 'interactive') {
          showToast(
            err instanceof Error
              ? err.message
              : 'Signed in, but could not load your saved list right now.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setSyncingLibrary(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [authOrigin, clearExpiredSession, showToast, token, user]);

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
      const nextRecord: WatchlistRecord = {
        mediaId,
        tmdbId: clampInt(item.tmdbId, -999999999, 999999999, 1) || 1,
        mediaType: item.mediaType === 'tv' ? 'tv' : 'movie',
        title: clampStr(item.title, 200) || 'Untitled',
        posterPath: sanitizeTmdbPath(item.posterPath),
        backdropPath: sanitizeTmdbPath(item.backdropPath),
        releaseYear: clampStr(item.releaseYear, 10),
        voteAverage: clampNum(item.voteAverage, 0, 10, 0),
        addedAtMs: Date.now(),
      };

      setWatchlist((prev) =>
        exists ? prev.filter((w) => w.mediaId !== mediaId) : [nextRecord, ...prev]
      );
      showToast(exists ? `Removed "${item.title}" from My List.` : `Added "${item.title}" to My List.`);

      if (user) {
        try {
          if (exists) {
            await deleteAccountWatchlistItem(token, mediaId);
          } else {
            await putAccountWatchlistItem(token, nextRecord);
          }
        } catch (err) {
          if (err instanceof AccountApiError && err.status === 401) {
            clearExpiredSession();
            showToast('Your sign-in session expired. Please sign in again.');
          }
        }
      }
    },
    [clearExpiredSession, showToast, token, user, watchlistIds]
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
        tmdbId: clampInt(input.tmdbId, -999999999, 999999999, 1) || 1,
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

      if (user) {
        try {
          await putAccountHistoryItem(token, nextRecord);
        } catch (err) {
          if (err instanceof AccountApiError && err.status === 401) {
            clearExpiredSession();
          }
        }
      }
    },
    [clearExpiredSession, historyMap, token, user]
  );

  const removeFromHistory = useCallback(
    async (mediaId: string) => {
      setHistory((prev) => prev.filter((h) => h.mediaId !== mediaId));
      showToast('Removed from Continue Watching.');

      if (user) {
        try {
          await deleteAccountHistoryItem(token, mediaId);
        } catch (err) {
          if (err instanceof AccountApiError && err.status === 401) {
            clearExpiredSession();
          }
        }
      }
    },
    [clearExpiredSession, showToast, token, user]
  );

  const value: LibraryContextValue = {
    watchlist,
    watchlistIds,
    history,
    historyMap,
    syncingLibrary,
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
