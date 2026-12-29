import type { HistoryRecord, WatchlistRecord } from './tmdb';

export interface UserPreferences {
  favoriteGenres: number[];
  autoplayNextEpisode: boolean;
  defaultSubtitles: string;
}

export type AccountThemeId = 'default' | 'day1' | 'winter' | 'lgbtq';
export type AccountType = 'standard' | 'key';

export interface AccountUser {
  id: string;
  uid: string;
  email: string;
  username: string;
  displayName: string;
  photoUrl?: string;
  preferences?: UserPreferences;
  accountType?: AccountType;
  isKeyAccount?: boolean;
  /** True when the account has an email + password credential (includes key accounts). */
  hasPassword?: boolean;
  /** True when the account is linked to Google sign-in. */
  hasGoogleProvider?: boolean;
  verified: boolean;
  suspended?: boolean;
  day1Blessed?: boolean;
  winterBlessed?: boolean;
  lgbtqBlessed?: boolean;
  activeTheme?: AccountThemeId;
  day1BlessingSeen?: boolean;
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
