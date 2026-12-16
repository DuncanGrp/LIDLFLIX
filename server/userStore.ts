import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { AccountUser } from '../src/types/account.ts';
import type { AdminUserSummary } from '../src/types/admin.ts';
import type { HistoryRecord, WatchlistRecord } from '../src/types/tmdb.ts';

export interface StoredUserAccount {
  id: string;
  username: string;
  usernameKey: string;
  displayName: string;
  verified?: boolean;
  salt: string;
  passwordHash: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface StoredUserLibrary {
  watchlist: WatchlistRecord[];
  history: HistoryRecord[];
  updatedAtMs: number;
}

interface LidlflixUsersStoreData {
  users: StoredUserAccount[];
  libraries: Record<string, StoredUserLibrary>;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveDataDir(): string {
  const configured = (process.env.LIDLFLIX_DATA_DIR || '').trim();
  if (configured) {
    return path.resolve(configured);
  }
  return path.resolve(__dirname, 'data');
}

const STORE_DIR = resolveDataDir();
const STORE_FILE = path.join(STORE_DIR, 'lidlflix-users.json');

let cache: LidlflixUsersStoreData | null = null;

function ensureStoreLoaded(): LidlflixUsersStoreData {
  if (cache) return cache;

  try {
    if (!fs.existsSync(STORE_FILE)) {
      cache = { users: [], libraries: {} };
      return cache;
    }

    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LidlflixUsersStoreData>;
    cache = {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      libraries:
        parsed.libraries && typeof parsed.libraries === 'object' && !Array.isArray(parsed.libraries)
          ? parsed.libraries
          : {},
    };
    return cache;
  } catch {
    cache = { users: [], libraries: {} };
    return cache;
  }
}

function persistStore(next: LidlflixUsersStoreData): void {
  cache = next;
  fs.mkdirSync(STORE_DIR, { recursive: true });
  const tempFile = `${STORE_FILE}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(next, null, 2), 'utf8');
  fs.renameSync(tempFile, STORE_FILE);
}

export function toPublicUser(user: StoredUserAccount): AccountUser {
  return {
    id: user.id,
    uid: user.id,
    email: '',
    username: user.username,
    displayName: user.displayName,
    verified: Boolean(user.verified),
    emailVerified: true,
    createdAtMs: user.createdAtMs,
    updatedAtMs: user.updatedAtMs,
  };
}

export function findUserByUsername(username: string): StoredUserAccount | null {
  const key = username.trim().toLowerCase();
  if (!key) return null;
  return ensureStoreLoaded().users.find((u) => u.usernameKey === key) || null;
}

export function findUserById(userId: string): StoredUserAccount | null {
  if (!userId) return null;
  return ensureStoreLoaded().users.find((u) => u.id === userId) || null;
}

export function createUserAccount(input: {
  username: string;
  displayName: string;
  salt: string;
  passwordHash: string;
}): StoredUserAccount {
  const store = ensureStoreLoaded();
  const now = Date.now();
  const created: StoredUserAccount = {
    id: `usr_${crypto.randomUUID()}`,
    username: input.username,
    usernameKey: input.username.toLowerCase(),
    displayName: input.displayName,
    verified: false,
    salt: input.salt,
    passwordHash: input.passwordHash,
    createdAtMs: now,
    updatedAtMs: now,
  };

  persistStore({
    ...store,
    users: [...store.users, created],
    libraries: {
      ...store.libraries,
      [created.id]: { watchlist: [], history: [], updatedAtMs: now },
    },
  });

  return created;
}

export function updateUserDisplayName(userId: string, displayName: string): StoredUserAccount | null {
  const store = ensureStoreLoaded();
  const idx = store.users.findIndex((u) => u.id === userId);
  if (idx === -1) return null;

  const updated: StoredUserAccount = {
    ...store.users[idx],
    displayName,
    updatedAtMs: Date.now(),
  };
  const nextUsers = [...store.users];
  nextUsers[idx] = updated;
  persistStore({ ...store, users: nextUsers });
  return updated;
}

export function updateUserPasswordHash(
  userId: string,
  salt: string,
  passwordHash: string
): StoredUserAccount | null {
  const store = ensureStoreLoaded();
  const idx = store.users.findIndex((u) => u.id === userId);
  if (idx === -1) return null;

  const updated: StoredUserAccount = {
    ...store.users[idx],
    salt,
    passwordHash,
    updatedAtMs: Date.now(),
  };
  const nextUsers = [...store.users];
  nextUsers[idx] = updated;
  persistStore({ ...store, users: nextUsers });
  return updated;
}

export function updateUserVerified(
  userId: string,
  verified: boolean
): StoredUserAccount | null {
  const store = ensureStoreLoaded();
  const idx = store.users.findIndex((u) => u.id === userId);
  if (idx === -1) return null;

  const updated: StoredUserAccount = {
    ...store.users[idx],
    verified: Boolean(verified),
    updatedAtMs: Date.now(),
  };
  const nextUsers = [...store.users];
  nextUsers[idx] = updated;
  persistStore({ ...store, users: nextUsers });
  return updated;
}

export function getUserLibrary(userId: string): StoredUserLibrary {
  const store = ensureStoreLoaded();
  const lib = store.libraries[userId];
  if (!lib) {
    return { watchlist: [], history: [], updatedAtMs: Date.now() };
  }
  return {
    watchlist: Array.isArray(lib.watchlist) ? lib.watchlist : [],
    history: Array.isArray(lib.history) ? lib.history : [],
    updatedAtMs: typeof lib.updatedAtMs === 'number' ? lib.updatedAtMs : Date.now(),
  };
}

export function mergeUserLibrary(
  userId: string,
  guestWatchlist: WatchlistRecord[],
  guestHistory: HistoryRecord[]
): { library: StoredUserLibrary; mergedNewCount: number } {
  const store = ensureStoreLoaded();
  const current = getUserLibrary(userId);
  let mergedNewCount = 0;

  const watchlistByKey = new Map<string, WatchlistRecord>();
  for (const item of current.watchlist) {
    watchlistByKey.set(item.mediaId, item);
  }
  for (const item of guestWatchlist) {
    const existing = watchlistByKey.get(item.mediaId);
    if (!existing) {
      watchlistByKey.set(item.mediaId, item);
      mergedNewCount += 1;
    } else if (item.addedAtMs > existing.addedAtMs) {
      watchlistByKey.set(item.mediaId, item);
    }
  }

  const historyByKey = new Map<string, HistoryRecord>();
  for (const item of current.history) {
    historyByKey.set(item.mediaId, item);
  }
  for (const item of guestHistory) {
    const existing = historyByKey.get(item.mediaId);
    if (!existing) {
      historyByKey.set(item.mediaId, item);
      mergedNewCount += 1;
    } else if (item.lastWatchedAtMs > existing.lastWatchedAtMs) {
      historyByKey.set(item.mediaId, item);
    }
  }

  const nextLib: StoredUserLibrary = {
    watchlist: [...watchlistByKey.values()]
      .sort((a, b) => b.addedAtMs - a.addedAtMs)
      .slice(0, 500),
    history: [...historyByKey.values()]
      .sort((a, b) => b.lastWatchedAtMs - a.lastWatchedAtMs)
      .slice(0, 500),
    updatedAtMs: Date.now(),
  };

  persistStore({
    ...store,
    libraries: {
      ...store.libraries,
      [userId]: nextLib,
    },
  });

  return { library: nextLib, mergedNewCount };
}

export function upsertUserWatchlistItem(
  userId: string,
  item: WatchlistRecord
): StoredUserLibrary {
  const store = ensureStoreLoaded();
  const current = getUserLibrary(userId);
  const nextWatchlist = [
    item,
    ...current.watchlist.filter((w) => w.mediaId !== item.mediaId),
  ].slice(0, 500);

  const nextLib: StoredUserLibrary = {
    watchlist: nextWatchlist,
    history: current.history,
    updatedAtMs: Date.now(),
  };

  persistStore({
    ...store,
    libraries: {
      ...store.libraries,
      [userId]: nextLib,
    },
  });

  return nextLib;
}

export function removeUserWatchlistItem(userId: string, mediaId: string): StoredUserLibrary {
  const store = ensureStoreLoaded();
  const current = getUserLibrary(userId);
  const nextLib: StoredUserLibrary = {
    watchlist: current.watchlist.filter((w) => w.mediaId !== mediaId),
    history: current.history,
    updatedAtMs: Date.now(),
  };

  persistStore({
    ...store,
    libraries: {
      ...store.libraries,
      [userId]: nextLib,
    },
  });

  return nextLib;
}

export function upsertUserHistoryItem(userId: string, item: HistoryRecord): StoredUserLibrary {
  const store = ensureStoreLoaded();
  const current = getUserLibrary(userId);
  const nextHistory = [
    item,
    ...current.history.filter((h) => h.mediaId !== item.mediaId),
  ].slice(0, 500);

  const nextLib: StoredUserLibrary = {
    watchlist: current.watchlist,
    history: nextHistory,
    updatedAtMs: Date.now(),
  };

  persistStore({
    ...store,
    libraries: {
      ...store.libraries,
      [userId]: nextLib,
    },
  });

  return nextLib;
}

export function removeUserHistoryItem(userId: string, mediaId: string): StoredUserLibrary {
  const store = ensureStoreLoaded();
  const current = getUserLibrary(userId);
  const nextLib: StoredUserLibrary = {
    watchlist: current.watchlist,
    history: current.history.filter((h) => h.mediaId !== mediaId),
    updatedAtMs: Date.now(),
  };

  persistStore({
    ...store,
    libraries: {
      ...store.libraries,
      [userId]: nextLib,
    },
  });

  return nextLib;
}

export function listAllUsersWithCounts(): AdminUserSummary[] {
  const store = ensureStoreLoaded();
  return [...store.users]
    .sort((a, b) => b.createdAtMs - a.createdAtMs)
    .map((u) => {
      const lib = store.libraries[u.id];
      return {
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        verified: Boolean(u.verified),
        suspended: false,
        watchlistCount: Array.isArray(lib?.watchlist) ? lib.watchlist.length : 0,
        historyCount: Array.isArray(lib?.history) ? lib.history.length : 0,
        createdAtMs: u.createdAtMs,
        updatedAtMs: u.updatedAtMs,
      };
    });
}

export function deleteUserAccount(userId: string): boolean {
  const store = ensureStoreLoaded();
  const nextUsers = store.users.filter((u) => u.id !== userId);
  if (nextUsers.length === store.users.length) return false;
  const nextLibraries = { ...store.libraries };
  delete nextLibraries[userId];
  persistStore({
    ...store,
    users: nextUsers,
    libraries: nextLibraries,
  });
  return true;
}

