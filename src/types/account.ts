import type { HistoryRecord, WatchlistRecord } from './tmdb';

export interface UserPreferences {
  favoriteGenres: number[];
  autoplayNextEpisode: boolean;
  defaultSubtitles: string;
}

export interface AccountUser {
  id: string;
  uid: string;
  email: string;
  username: string;
  displayName: string;
  photoUrl?: string;
  preferences?: UserPreferences;
  verified: boolean;
  suspended?: boolean;
  emailVerified: boolean;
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
