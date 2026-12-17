import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  deleteHistoryItemInFirestore,
  deleteWatchlistItemInFirestore,
  fetchLibraryFromFirestore,
  mergeLibraryToFirestore,
  putHistoryItemInFirestore,
  putWatchlistItemInFirestore,
} from '../services/firebaseAccount';
import { HistoryRecord, MediaKind, WatchlistRecord } from '../types/tmdb';
import { useAccount } from './AccountContext';
import { getProfileHistoryKey, getProfileWatchlistKey, useProfile } from './ProfileContext';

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
  const { user, authOrigin } = useAccount();
  const { activeProfile } = useProfile();
  const canCloudSync = Boolean(user && user.emailVerified && activeProfile.isMain);

  const activeProfileId = activeProfile?.id || 'profile_main';
  const profileWatchlistKey = getProfileWatchlistKey(activeProfileId);
  const profileHistoryKey = getProfileHistoryKey(activeProfileId);

  const [watchlist, setWatchlist] = useState<WatchlistRecord[]>(() =>
    readLocalJson<WatchlistRecord[]>(
      profileWatchlistKey,
      readLocalJson<WatchlistRecord[]>(LS_WATCHLIST, [])
    )
  );
  const [history, setHistory] = useState<HistoryRecord[]>(() =>
    readLocalJson<HistoryRecord[]>(
      profileHistoryKey,
      readLocalJson<HistoryRecord[]>(LS_HISTORY, [])
    )
  );
  const [syncingLibrary, setSyncingLibrary] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const lastHistorySaveRef = useRef<Map<string, number>>(new Map());
  const syncedUserIdRef = useRef<string | null>(null);
  const activeStorageProfileRef = useRef<string>(activeProfileId);
  const activeIsMainRef = useRef<boolean>(Boolean(activeProfile.isMain));
  activeIsMainRef.current = Boolean(activeProfile.isMain);

  const showToast = useCallback((msg: string) => setToastMessage(msg), []);
  const dismissToast = useCallback(() => setToastMessage(null), []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3500);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  // Re-hydrate local state whenever the active profile changes
  useEffect(() => {
    const loadedWatchlist = readLocalJson<WatchlistRecord[]>(profileWatchlistKey, []);
    const loadedHistory = readLocalJson<HistoryRecord[]>(profileHistoryKey, []);
    activeStorageProfileRef.current = activeProfileId;
    setWatchlist(loadedWatchlist);
    setHistory(loadedHistory);
  }, [activeProfileId, profileHistoryKey, profileWatchlistKey]);

  // Persist to profile-scoped storage keys (and mirror main profile to legacy keys)
  useEffect(() => {
    if (activeStorageProfileRef.current !== activeProfileId) return;
    writeLocalJson(profileWatchlistKey, watchlist);
    if (activeProfile.isMain) {
      writeLocalJson(LS_WATCHLIST, watchlist);
    }
  }, [activeProfile.isMain, activeProfileId, profileWatchlistKey, watchlist]);

  useEffect(() => {
    if (activeStorageProfileRef.current !== activeProfileId) return;
    writeLocalJson(profileHistoryKey, history);
    if (activeProfile.isMain) {
      writeLocalJson(LS_HISTORY, history);
    }
  }, [activeProfile.isMain, activeProfileId, profileHistoryKey, history]);

  // Sync guest library on interactive verified sign-in, or load cloud library silently when session restores
  useEffect(() => {
    if (!user) {
      if (syncedUserIdRef.current !== null) {
        syncedUserIdRef.current = null;
        setWatchlist(readLocalJson<WatchlistRecord[]>(getProfileWatchlistKey('profile_main'), readLocalJson<WatchlistRecord[]>(LS_WATCHLIST, [])));
        setHistory(readLocalJson<HistoryRecord[]>(getProfileHistoryKey('profile_main'), readLocalJson<HistoryRecord[]>(LS_HISTORY, [])));
        showToast('Signed out.');
      }
      return;
    }

    if (!user.emailVerified) {
      return;
    }

    if (syncedUserIdRef.current === user.uid) {
      return;
    }

    let cancelled = false;
    const activeUser = user;
    const guestWatchlist = readLocalJson<WatchlistRecord[]>(
      LS_WATCHLIST,
      readLocalJson<WatchlistRecord[]>(getProfileWatchlistKey('profile_main'), [])
    );
    const guestHistory = readLocalJson<HistoryRecord[]>(
      LS_HISTORY,
      readLocalJson<HistoryRecord[]>(getProfileHistoryKey('profile_main'), [])
    );
    const hasGuestSaves = guestWatchlist.length > 0 || guestHistory.length > 0;

    setSyncingLibrary(true);

    const syncPromise = hasGuestSaves
      ? mergeLibraryToFirestore(activeUser.uid, guestWatchlist, guestHistory)
      : fetchLibraryFromFirestore(activeUser.uid);

    syncPromise
      .then((snapshot) => {
        if (cancelled) return;
        syncedUserIdRef.current = activeUser.uid;
        writeLocalJson(getProfileWatchlistKey('profile_main'), snapshot.watchlist);
        writeLocalJson(getProfileHistoryKey('profile_main'), snapshot.history);
        writeLocalJson(LS_WATCHLIST, snapshot.watchlist);
        writeLocalJson(LS_HISTORY, snapshot.history);
        if (activeIsMainRef.current) {
          setWatchlist(snapshot.watchlist);
          setHistory(snapshot.history);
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
        if (authOrigin === 'interactive') {
          showToast(
            err instanceof Error
              ? 'Signed in, but could not sync your saved list right now.'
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
  }, [authOrigin, showToast, user]);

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
      const nextCount = exists ? Math.max(0, watchlist.length - 1) : watchlist.length + 1;
      const nextRecord: WatchlistRecord = {
        mediaId,
        tmdbId: clampInt(item.tmdbId, 1, 999999999, 1) || 1,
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

      if (canCloudSync && user) {
        try {
          if (exists) {
            await deleteWatchlistItemInFirestore(user.uid, mediaId, nextCount);
          } else {
            await putWatchlistItemInFirestore(user.uid, nextRecord, nextCount);
          }
        } catch {
          showToast('Saved locally; cloud sync will retry shortly.');
        }
      }
    },
    [canCloudSync, showToast, user, watchlist.length, watchlistIds]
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

      const nextCount = existing ? history.length : history.length + 1;

      const nextRecord: HistoryRecord = {
        mediaId,
        tmdbId: clampInt(input.tmdbId, 1, 999999999, 1) || 1,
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

      queueMicrotask(() => {
        setHistory((prev) => [nextRecord, ...prev.filter((h) => h.mediaId !== mediaId)]);
      });

      if (canCloudSync && user) {
        try {
          await putHistoryItemInFirestore(user.uid, nextRecord, nextCount);
        } catch {
          // Non-fatal background sync
        }
      }
    },
    [canCloudSync, history.length, historyMap, user]
  );

  const removeFromHistory = useCallback(
    async (mediaId: string) => {
      const nextCount = Math.max(0, history.filter((h) => h.mediaId !== mediaId).length);
      setHistory((prev) => prev.filter((h) => h.mediaId !== mediaId));
      showToast('Removed from Continue Watching.');

      if (canCloudSync && user) {
        try {
          await deleteHistoryItemInFirestore(user.uid, mediaId, nextCount);
        } catch {
          // Non-fatal
        }
      }
    },
    [canCloudSync, history, showToast, user]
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
