import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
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
  user: User | null;
  authReady: boolean;
  authBusy: boolean;
  watchlist: WatchlistRecord[];
  watchlistIds: Set<string>;
  history: HistoryRecord[];
  historyMap: Map<string, HistoryRecord>;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  dismissToast: () => void;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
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
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  const [localWatchlist, setLocalWatchlist] = useState<WatchlistRecord[]>(() =>
    readLocalJson<WatchlistRecord[]>(LS_WATCHLIST, [])
  );
  const [localHistory, setLocalHistory] = useState<HistoryRecord[]>(() =>
    readLocalJson<HistoryRecord[]>(LS_HISTORY, [])
  );

  const [cloudWatchlist, setCloudWatchlist] = useState<WatchlistRecord[]>([]);
  const [cloudHistory, setCloudHistory] = useState<HistoryRecord[]>([]);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const lastCloudWriteRef = useRef<Map<string, number>>(new Map());

  const showToast = useCallback((msg: string) => setToastMessage(msg), []);
  const dismissToast = useCallback(() => setToastMessage(null), []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3500);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  useEffect(() => {
    writeLocalJson(LS_WATCHLIST, localWatchlist);
  }, [localWatchlist]);

  useEffect(() => {
    writeLocalJson(LS_HISTORY, localHistory);
  }, [localHistory]);

  const mergeGuestToCloud = useCallback(
    async (uid: string) => {
      const guestW = readLocalJson<WatchlistRecord[]>(LS_WATCHLIST, []);
      const guestH = readLocalJson<HistoryRecord[]>(LS_HISTORY, []);
      if (guestW.length === 0 && guestH.length === 0) return;

      const [wSnap, hSnap] = await Promise.all([
        getDocs(query(collection(db, 'users', uid, 'watchlist'), where('ownerId', '==', uid), limit(100))),
        getDocs(query(collection(db, 'users', uid, 'history'), where('ownerId', '==', uid), limit(100))),
      ]);

      const existingW = new Set(wSnap.docs.map((d) => d.id));
      const existingH = new Set(hSnap.docs.map((d) => d.id));
      const batch = writeBatch(db);
      let ops = 0;

      for (const w of guestW) {
        if (!w.mediaId || !w.tmdbId || existingW.has(w.mediaId)) continue;
        batch.set(doc(db, 'users', uid, 'watchlist', w.mediaId), {
          mediaId: w.mediaId,
          ownerId: uid,
          tmdbId: clampInt(w.tmdbId, 1, 999999999, 1),
          mediaType: w.mediaType === 'tv' ? 'tv' : 'movie',
          title: clampStr(w.title, 200) || 'Untitled',
          posterPath: sanitizeTmdbPath(w.posterPath),
          backdropPath: sanitizeTmdbPath(w.backdropPath),
          releaseYear: clampStr(w.releaseYear, 10),
          voteAverage: clampNum(w.voteAverage, 0, 10, 0),
          addedAt: serverTimestamp(),
        });
        ops++;
      }

      for (const h of guestH) {
        if (!h.mediaId || !h.tmdbId || existingH.has(h.mediaId)) continue;
        batch.set(doc(db, 'users', uid, 'history', h.mediaId), {
          mediaId: h.mediaId,
          ownerId: uid,
          tmdbId: clampInt(h.tmdbId, 1, 999999999, 1),
          mediaType: h.mediaType === 'tv' ? 'tv' : 'movie',
          title: clampStr(h.title, 200) || 'Untitled',
          posterPath: sanitizeTmdbPath(h.posterPath),
          backdropPath: sanitizeTmdbPath(h.backdropPath),
          releaseYear: clampStr(h.releaseYear, 10),
          voteAverage: clampNum(h.voteAverage, 0, 10, 0),
          seasonNumber: clampInt(h.seasonNumber, 0, 200, 0),
          episodeNumber: clampInt(h.episodeNumber, 0, 2000, 0),
          episodeTitle: clampStr(h.episodeTitle, 200),
          progressSeconds: clampNum(h.progressSeconds, 0, 86400, 0),
          durationSeconds: clampNum(h.durationSeconds, 0, 86400, 0),
          completed: Boolean(h.completed),
          lastWatchedAt: serverTimestamp(),
        });
        ops++;
      }

      if (ops > 0) {
        await batch.commit();
        setLocalWatchlist([]);
        setLocalHistory([]);
        showToast('My List and Continue Watching synced to your account.');
      }
    },
    [showToast]
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (nextUser) {
        const userPath = `users/${nextUser.uid}`;
        try {
          const safePhoto =
            nextUser.photoURL && nextUser.photoURL.startsWith('https://')
              ? clampStr(nextUser.photoURL, 500)
              : '';
          await setDoc(
            doc(db, 'users', nextUser.uid),
            {
              uid: nextUser.uid,
              displayName: clampStr(nextUser.displayName || 'Lidlflix Viewer', 100),
              photoUrl: safePhoto,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
          await mergeGuestToCloud(nextUser.uid);
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, userPath);
        }
      } else {
        setCloudWatchlist([]);
        setCloudHistory([]);
      }
    });
    return unsub;
  }, [mergeGuestToCloud]);

  useEffect(() => {
    const uid = user?.uid;
    if (!authReady || !uid) return;

    const watchlistPath = `users/${uid}/watchlist`;
    const historyPath = `users/${uid}/history`;

    const unsubWatch = onSnapshot(
      query(collection(db, watchlistPath), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        const items: WatchlistRecord[] = snap.docs
          .map((d) => {
            const data = d.data();
            if (!data.tmdbId || !data.title) return null;
            return {
              mediaId: data.mediaId,
              tmdbId: Number(data.tmdbId),
              mediaType: (data.mediaType === 'tv' ? 'tv' : 'movie') as MediaKind,
              title: String(data.title),
              posterPath: String(data.posterPath || ''),
              backdropPath: String(data.backdropPath || ''),
              releaseYear: String(data.releaseYear || ''),
              voteAverage: Number(data.voteAverage || 0),
              addedAtMs: data.addedAt?.toMillis ? data.addedAt.toMillis() : Date.now(),
            };
          })
          .filter((x): x is WatchlistRecord => x !== null)
          .sort((a, b) => b.addedAtMs - a.addedAtMs);
        setCloudWatchlist(items);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, watchlistPath);
      }
    );

    const unsubHist = onSnapshot(
      query(collection(db, historyPath), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        const items: HistoryRecord[] = snap.docs
          .map((d) => {
            const data = d.data();
            if (!data.tmdbId || !data.title) return null;
            return {
              mediaId: data.mediaId,
              tmdbId: Number(data.tmdbId),
              mediaType: (data.mediaType === 'tv' ? 'tv' : 'movie') as MediaKind,
              title: String(data.title),
              posterPath: String(data.posterPath || ''),
              backdropPath: String(data.backdropPath || ''),
              releaseYear: String(data.releaseYear || ''),
              voteAverage: Number(data.voteAverage || 0),
              seasonNumber: Number(data.seasonNumber || 0),
              episodeNumber: Number(data.episodeNumber || 0),
              episodeTitle: String(data.episodeTitle || ''),
              progressSeconds: Number(data.progressSeconds || 0),
              durationSeconds: Number(data.durationSeconds || 0),
              completed: Boolean(data.completed),
              lastWatchedAtMs: data.lastWatchedAt?.toMillis ? data.lastWatchedAt.toMillis() : Date.now(),
            };
          })
          .filter((x): x is HistoryRecord => x !== null)
          .sort((a, b) => b.lastWatchedAtMs - a.lastWatchedAtMs);
        setCloudHistory(items);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, historyPath);
      }
    );

    return () => {
      unsubWatch();
      unsubHist();
    };
  }, [authReady, user?.uid]);

  const signInWithGoogle = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in! Your My List & Continue Watching sync across devices.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        showToast('Could not complete Google Sign-In.');
      }
    } finally {
      setAuthBusy(false);
    }
  }, [showToast]);

  const signOutUser = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOut(auth);
      showToast('Signed out.');
    } finally {
      setAuthBusy(false);
    }
  }, [showToast]);

  const watchlist = user ? cloudWatchlist : localWatchlist;
  const history = user ? cloudHistory : localHistory;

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

      if (user) {
        const path = `users/${user.uid}/watchlist/${mediaId}`;
        try {
          if (exists) {
            await deleteDoc(doc(db, 'users', user.uid, 'watchlist', mediaId));
            showToast(`Removed "${item.title}" from My List.`);
          } else {
            await setDoc(doc(db, 'users', user.uid, 'watchlist', mediaId), {
              mediaId,
              ownerId: user.uid,
              tmdbId: clampInt(item.tmdbId, 1, 999999999, 1),
              mediaType: item.mediaType,
              title: clampStr(item.title, 200) || 'Untitled',
              posterPath: sanitizeTmdbPath(item.posterPath),
              backdropPath: sanitizeTmdbPath(item.backdropPath),
              releaseYear: clampStr(item.releaseYear, 10),
              voteAverage: clampNum(item.voteAverage, 0, 10, 0),
              addedAt: serverTimestamp(),
            });
            showToast(`Added "${item.title}" to My List.`);
          }
        } catch (err) {
          handleFirestoreError(err, exists ? OperationType.DELETE : OperationType.CREATE, path);
        }
      } else {
        setLocalWatchlist((prev) =>
          exists
            ? prev.filter((w) => w.mediaId !== mediaId)
            : [
                {
                  mediaId,
                  tmdbId: item.tmdbId,
                  mediaType: item.mediaType,
                  title: item.title,
                  posterPath: item.posterPath || '',
                  backdropPath: item.backdropPath || '',
                  releaseYear: item.releaseYear,
                  voteAverage: item.voteAverage,
                  addedAtMs: Date.now(),
                },
                ...prev,
              ]
        );
        showToast(exists ? `Removed "${item.title}" from My List.` : `Added "${item.title}" to My List.`);
      }
    },
    [showToast, user, watchlistIds]
  );

  const saveWatchProgress = useCallback(
    async (input: HistoryProgressInput) => {
      const mediaId = makeMediaKey(input.mediaType, input.tmdbId);
      const existing = historyMap.get(mediaId);

      const nextRecord: HistoryRecord = {
        mediaId,
        tmdbId: input.tmdbId,
        mediaType: input.mediaType,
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
        lastWatchedAtMs: Date.now(),
      };

      // Throttle frequent timeupdate writes (local every 5s, Firestore every 10s unless immediate)
      const now = Date.now();
      const lastWrite = lastCloudWriteRef.current.get(mediaId) || 0;
      const throttleMs = user ? 10000 : 5000;
      if (!input.immediate && existing && now - lastWrite < throttleMs) {
        return;
      }
      lastCloudWriteRef.current.set(mediaId, now);

      if (!user) {
        setLocalHistory((prev) => [nextRecord, ...prev.filter((h) => h.mediaId !== mediaId)]);
        return;
      }

      const path = `users/${user.uid}/history/${mediaId}`;
      try {
        if (existing) {
          await updateDoc(doc(db, 'users', user.uid, 'history', mediaId), {
            title: nextRecord.title,
            posterPath: nextRecord.posterPath,
            backdropPath: nextRecord.backdropPath,
            releaseYear: nextRecord.releaseYear,
            voteAverage: nextRecord.voteAverage,
            seasonNumber: nextRecord.seasonNumber,
            episodeNumber: nextRecord.episodeNumber,
            episodeTitle: nextRecord.episodeTitle,
            progressSeconds: nextRecord.progressSeconds,
            durationSeconds: nextRecord.durationSeconds,
            completed: nextRecord.completed,
            lastWatchedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'users', user.uid, 'history', mediaId), {
            mediaId,
            ownerId: user.uid,
            tmdbId: nextRecord.tmdbId,
            mediaType: nextRecord.mediaType,
            title: nextRecord.title,
            posterPath: nextRecord.posterPath,
            backdropPath: nextRecord.backdropPath,
            releaseYear: nextRecord.releaseYear,
            voteAverage: nextRecord.voteAverage,
            seasonNumber: nextRecord.seasonNumber,
            episodeNumber: nextRecord.episodeNumber,
            episodeTitle: nextRecord.episodeTitle,
            progressSeconds: nextRecord.progressSeconds,
            durationSeconds: nextRecord.durationSeconds,
            completed: nextRecord.completed,
            lastWatchedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, existing ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    },
    [historyMap, user]
  );

  const removeFromHistory = useCallback(
    async (mediaId: string) => {
      if (user) {
        const path = `users/${user.uid}/history/${mediaId}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'history', mediaId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, path);
        }
      } else {
        setLocalHistory((prev) => prev.filter((h) => h.mediaId !== mediaId));
      }
      showToast('Removed from Continue Watching.');
    },
    [showToast, user]
  );

  const value: LibraryContextValue = {
    user,
    authReady,
    authBusy,
    watchlist,
    watchlistIds,
    history,
    historyMap,
    toastMessage,
    showToast,
    dismissToast,
    signInWithGoogle,
    signOutUser,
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
