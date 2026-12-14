import type { HistoryRecord, WatchlistRecord } from './tmdb';

export interface AccountUser {
  id: string;
  username: string;
  displayName: string;
  verified: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface AuthSessionResponse {
  token: string;
  expiresAtMs: number;
  user: AccountUser;
}

export interface AccountLibrarySnapshot {
  watchlist: WatchlistRecord[];
  history: HistoryRecord[];
  syncedAtMs: number;
  mergedNewCount?: number;
}
