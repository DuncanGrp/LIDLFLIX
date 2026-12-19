import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreErrors';
import {
  deleteHistoryItemInFirestore,
  deleteWatchlistItemInFirestore,
  fetchLibraryFromFirestore,
  isMainProfileId,
  mapHistoryDoc,
  mapWatchlistDoc,
  mergeLibraryToFirestore,
  putHistoryItemInFirestore,
  putWatchlistItemInFirestore,
  resolveLibraryCollectionSegments,
} from '../services/firebaseAccount';
import { HistoryRecord, MediaKind, WatchlistRecord } from '../types/tmdb';
import { useAccount } from './AccountContext';
import { getProfileHistoryKey, getProfileWatchlistKey, useProfile } from './ProfileContext';

const LS_WATCHLIST = 'lidlflix_tmdb_watchlist_v2';
const LS_HISTORY = 'lidlflix_tmdb_history_v2';
const LS_MIGRATED_PREFIX = 'lidlflix_lib_migrated_v1_';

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
  isCloudSynced: boolean;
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

function hasMigratedProfile(uid: string, profileId: string): boolean {
  try {
    return localStorage.getItem(`${LS_MIGRATED_PREFIX}${uid}_${profileId}`) === '1';
  } catch {
    return false;
  }
}

function markProfileMigrated(uid: string, profileId: string): void {
  try {
    localStorage.setItem(`${LS_MIGRATED_PREFIX}${uid}_${profileId}`, '1');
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
  const { user, authOrigin } = useAccount();
  const { activeProfile } = useProfile();

  const activeProfileId = activeProfile?.id || 'profile_main';
  const isMainProfile = isMainProfileId(activeProfileId);
  const canCloudSync = Boolean(user && user.emailVerified);
  const profileWatchlistKey = getProfileWatchlistKey(activeProfileId);
  const profileHistoryKey = getProfileHistoryKey(activeProfileId);

  const [watchlist, setWatchlist] = useState<WatchlistRecord[]>(() =>
    readLocalJson<WatchlistRecord[]>(
      profileWatchlistKey,
      isMainProfile ? readLocalJson<WatchlistRecord[]>(LS_WATCHLIST, []) : []
    )
  );
  const [history, setHistory] = useState<HistoryRecord[]>(() =>
    readLocalJson<HistoryRecord[]>(
      profileHistoryKey,
      isMainProfile ? readLocalJson<HistoryRecord[]>(LS_HISTORY, []) : []
    )
  );
  const [syncingLibrary, setSyncingLibrary] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const lastHistorySaveRef = useRef<Map<string, number>>(new Map());
  const signedInUidRef = useRef<string | null>(null);
  const greetedSignInUidRef = useRef<string | null>(null);
  const migratedKeysRef = useRef<Set<string>>(new Set());
  const activeSyncKeyRef = useRef<string>('');
  const activeStorageProfileRef = useRef<string>(activeProfileId);

  const showToast = useCallback((msg: string) => setToastMessage(msg), []);
  const dismissToast = useCallback(() => setToastMessage(null), []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3500);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  // Re-hydrate cached local state immediately when the active family profile changes
  useEffect(() => {
    const loadedWatchlist = readLocalJson<WatchlistRecord[]>(
      profileWatchlistKey,
      isMainProfile ? readLocalJson<WatchlistRecord[]>(LS_WATCHLIST, []) : []
    );
    const loadedHistory = readLocalJson<HistoryRecord[]>(
      profileHistoryKey,
      isMainProfile ? readLocalJson<HistoryRecord[]>(LS_HISTORY, []) : []
    );
    activeStorageProfileRef.current = activeProfileId;
    setWatchlist(loadedWatchlist);
    setHistory(loadedHistory);
  }, [activeProfileId, isMainProfile, profileHistoryKey, profileWatchlistKey]);

  // Persist to profile-scoped storage keys (and mirror main profile to legacy keys)
  useEffect(() => {
    if (activeStorageProfileRef.current !== activeProfileId) return;
    writeLocalJson(profileWatchlistKey, watchlist);
    if (isMainProfile) {
      writeLocalJson(LS_WATCHLIST, watchlist);
    }
  }, [activeProfileId, isMainProfile, profileWatchlistKey, watchlist]);

  useEffect(() => {
    if (activeStorageProfileRef.current !== activeProfileId) return;
    writeLocalJson(profileHistoryKey, history);
    if (isMainProfile) {
      writeLocalJson(LS_HISTORY, history);
    }
  }, [activeProfileId, isMainProfile, profileHistoryKey, history]);

  // One-time safe merge + live Firestore onSnapshot sync for EVERY family profile
  useEffect(() => {
    if (!user) {
      if (signedInUidRef.current !== null) {
        signedInUidRef.current = null;
        greetedSignInUidRef.current = null;
        migratedKeysRef.current.clear();
        activeSyncKeyRef.current = '';
        activeStorageProfileRef.current = 'profile_main';
        setWatchlist(
          readLocalJson<WatchlistRecord[]>(
            getProfileWatchlistKey('profile_main'),
            readLocalJson<WatchlistRecord[]>(LS_WATCHLIST, [])
          )
        );
        setHistory(
          readLocalJson<HistoryRecord[]>(
            getProfileHistoryKey('profile_main'),
            readLocalJson<HistoryRecord[]>(LS_HISTORY, [])
          )
        );
        showToast('Signed out.');
      }
      setSyncingLibrary(false);
      return;
    }

    if (!user.emailVerified) {
      setSyncingLibrary(false);
      return;
    }

    const uid = user.uid;
    const profileId = activeProfileId;
    const profileIsMain = isMainProfileId(profileId);
    const syncKey = `${uid}::${profileId}`;
    signedInUidRef.current = uid;
    activeSyncKeyRef.current = syncKey;

    let cancelled = false;
    let unsubWatchlist: (() => void) | null = null;
    let unsubHistory: (() => void) | null = null;

    const watchKey = getProfileWatchlistKey(profileId);
    const histKey = getProfileHistoryKey(profileId);
    const watchSegs = resolveLibraryCollectionSegments(uid, profileId, 'watchlist');
    const histSegs = resolveLibraryCollectionSegments(uid, profileId, 'history');
    const watchlistPath = watchSegs.join('/');
    const historyPath = histSegs.join('/');

    const attachListeners = () => {
      if (cancelled || activeSyncKeyRef.current !== syncKey) return;

      unsubWatchlist = onSnapshot(
        query(collection(db, ...watchSegs), where('ownerId', '==', uid), limit(500)),
        (snap) => {
          if (cancelled || activeSyncKeyRef.current !== syncKey) return;
          const items = snap.docs
            .map((d) => mapWatchlistDoc(d.id, d.data() as Record<string, unknown>))
            .sort((a, b) => b.addedAtMs - a.addedAtMs);
          writeLocalJson(watchKey, items);
          if (profileIsMain) {
            writeLocalJson(LS_WATCHLIST, items);
          }
          setWatchlist(items);
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, watchlistPath);
          } catch {
            // Non-fatal: continue using cached local library while offline
          }
        }
      );

      unsubHistory = onSnapshot(
        query(collection(db, ...histSegs), where('ownerId', '==', uid), limit(500)),
        (snap) => {
          if (cancelled || activeSyncKeyRef.current !== syncKey) return;
          const items = snap.docs
            .map((d) => mapHistoryDoc(d.id, d.data() as Record<string, unknown>))
            .sort((a, b) => b.lastWatchedAtMs - a.lastWatchedAtMs);
          writeLocalJson(histKey, items);
          if (profileIsMain) {
            writeLocalJson(LS_HISTORY, items);
          }
          setHistory(items);
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, historyPath);
          } catch {
            // Non-fatal: continue using cached local library while offline
          }
        }
      );
    };

    const alreadyMigrated =
      migratedKeysRef.current.has(syncKey) || hasMigratedProfile(uid, profileId);

    if (alreadyMigrated) {
      migratedKeysRef.current.add(syncKey);
      setSyncingLibrary(false);
      attachListeners();
    } else {
      const localWatchlist = readLocalJson<WatchlistRecord[]>(
        watchKey,
        profileIsMain ? readLocalJson<WatchlistRecord[]>(LS_WATCHLIST, []) : []
      );
      const localHistory = readLocalJson<HistoryRecord[]>(
        histKey,
        profileIsMain ? readLocalJson<HistoryRecord[]>(LS_HISTORY, []) : []
      );
      const hasLocalSaves = localWatchlist.length > 0 || localHistory.length > 0;

      setSyncingLibrary(true);

      const syncPromise = hasLocalSaves
        ? mergeLibraryToFirestore(uid, localWatchlist, localHistory, profileId)
        : fetchLibraryFromFirestore(uid, profileId);

      syncPromise
        .then((snapshot) => {
          if (cancelled || activeSyncKeyRef.current !== syncKey) return;
          migratedKeysRef.current.add(syncKey);
          markProfileMigrated(uid, profileId);
          writeLocalJson(watchKey, snapshot.watchlist);
          writeLocalJson(histKey, snapshot.history);
          if (profileIsMain) {
            writeLocalJson(LS_WATCHLIST, snapshot.watchlist);
            writeLocalJson(LS_HISTORY, snapshot.history);
          }
          setWatchlist(snapshot.watchlist);
          setHistory(snapshot.history);

          const mergedCount = snapshot.mergedNewCount || 0;
          if (authOrigin === 'interactive' && greetedSignInUidRef.current !== uid) {
            greetedSignInUidRef.current = uid;
            showToast(
              mergedCount > 0
                ? `Signed in as ${user.displayName} — synced ${mergedCount} saved ${
                    mergedCount === 1 ? 'item' : 'items'
                  } to your account.`
                : `Signed in as ${user.displayName}.`
            );
          } else if (mergedCount > 0) {
            showToast(
              `Synced ${mergedCount} saved ${mergedCount === 1 ? 'item' : 'items'} for ${
                activeProfile.name
              }.`
            );
          }
        })
        .catch(() => {
          if (cancelled || activeSyncKeyRef.current !== syncKey) return;
          if (authOrigin === 'interactive' && greetedSignInUidRef.current !== uid) {
            greetedSignInUidRef.current = uid;
            showToast('Signed in, but could not sync your saved list right now.');
          }
        })
        .finally(() => {
          if (!cancelled && activeSyncKeyRef.current === syncKey) {
            setSyncingLibrary(false);
            attachListeners();
          }
        });
    }

    return () => {
      cancelled = true;
      unsubWatchlist?.();
      unsubHistory?.();
    };
  }, [activeProfile.name, activeProfileId, authOrigin, showToast, user]);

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
      const targetProfileId = activeProfileId;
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
      showToast(
        exists
          ? `Removed "${item.title}" from ${activeProfile.name}'s My List.`
          : `Added "${item.title}" to ${activeProfile.name}'s My List.`
      );

      if (canCloudSync && user) {
        try {
          if (exists) {
            await deleteWatchlistItemInFirestore(user.uid, mediaId, nextCount, targetProfileId);
          } else {
            await putWatchlistItemInFirestore(user.uid, nextRecord, nextCount, targetProfileId);
          }
        } catch {
          showToast('Saved locally; cloud sync will retry shortly.');
        }
      }
    },
    [activeProfile.name, activeProfileId, canCloudSync, showToast, user, watchlist.length, watchlistIds]
  );

  const saveWatchProgress = useCallback(
    async (input: HistoryProgressInput) => {
      const mediaId = makeMediaKey(input.mediaType, input.tmdbId);
      const targetProfileId = activeProfileId;
      const throttleKey = `${targetProfileId}:${mediaId}`;
      const existing = historyMap.get(mediaId);

      const now = Date.now();
      const lastWrite = lastHistorySaveRef.current.get(throttleKey) || 0;
      if (!input.immediate && existing && now - lastWrite < 5000) {
        return;
      }
      lastHistorySaveRef.current.set(throttleKey, now);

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
        if (activeStorageProfileRef.current !== targetProfileId) return;
        setHistory((prev) => [nextRecord, ...prev.filter((h) => h.mediaId !== mediaId)]);
      });

      if (canCloudSync && user) {
        try {
          await putHistoryItemInFirestore(user.uid, nextRecord, nextCount, targetProfileId);
        } catch {
          // Non-fatal background sync
        }
      }
    },
    [activeProfileId, canCloudSync, history.length, historyMap, user]
  );

  const removeFromHistory = useCallback(
    async (mediaId: string) => {
      const targetProfileId = activeProfileId;
      const nextCount = Math.max(0, history.filter((h) => h.mediaId !== mediaId).length);
      setHistory((prev) => prev.filter((h) => h.mediaId !== mediaId));
      showToast('Removed from Continue Watching.');

      if (canCloudSync && user) {
        try {
          await deleteHistoryItemInFirestore(user.uid, mediaId, nextCount, targetProfileId);
        } catch {
          // Non-fatal
        }
      }
    },
    [activeProfileId, canCloudSync, history, showToast, user]
  );

  const value: LibraryContextValue = {
    watchlist,
    watchlistIds,
    history,
    historyMap,
    syncingLibrary,
    isCloudSynced: canCloudSync,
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
