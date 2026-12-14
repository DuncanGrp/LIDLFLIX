import type { AccountLibrarySnapshot, AccountUser, AuthSessionResponse } from '../types/account';
import type { HistoryRecord, WatchlistRecord } from '../types/tmdb';

const STATIC_BACKEND_FALLBACK = 'https://lidlflix.onrender.com';

function resolveApiBase(): string {
  const configured = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  if (configured) return configured;

  if (typeof window !== 'undefined') {
    const host = window.location.hostname.toLowerCase();
    if (
      host === 'lidlflix.co.uk' ||
      host === 'www.lidlflix.co.uk' ||
      host.endsWith('.github.io')
    ) {
      return STATIC_BACKEND_FALLBACK;
    }
  }
  return '';
}

const API_BASE = resolveApiBase();

export class AccountApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function accountRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const fullUrl = path.startsWith('/') ? `${API_BASE}${path}` : path;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Requested-With': 'LIDLFLIX',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  let res: Response;
  try {
    res = await fetch(fullUrl, {
      ...options,
      credentials: 'include',
      headers,
    });
  } catch {
    if (API_BASE) {
      throw new AccountApiError(
        0,
        `Cannot reach the account server (${API_BASE}). Make sure your backend is deployed and awake, then try again.`
      );
    }
    throw new AccountApiError(
      0,
      'Cannot reach the server right now. Check your connection and try again.'
    );
  }

  const rawText = await res.text();
  let payload: unknown = null;
  try {
    payload = rawText ? JSON.parse(rawText) : null;
  } catch {
    payload = null;
  }

  if (!res.ok) {
    const errRecord =
      payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : null;
    const message =
      typeof errRecord?.error === 'string'
        ? errRecord.error
        : `Request failed with status ${res.status}`;
    throw new AccountApiError(res.status, message);
  }

  if (!payload || typeof payload !== 'object') {
    throw new AccountApiError(502, 'Server returned an unexpected response.');
  }

  return payload as T;
}

function authHeaders(token: string | null): Record<string, string> {
  if (!token) return {};
  return {
    Authorization: `Bearer ${token}`,
  };
}

export async function fetchAuthSession(): Promise<{
  authenticated: boolean;
  user: AccountUser | null;
}> {
  return accountRequest('/api/auth/session');
}

export async function registerAccount(input: {
  username: string;
  displayName?: string;
  password: string;
}): Promise<AuthSessionResponse> {
  return accountRequest('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function loginAccount(input: {
  username: string;
  password: string;
}): Promise<AuthSessionResponse> {
  return accountRequest('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function logoutAccount(): Promise<{ ok: boolean }> {
  return accountRequest('/api/auth/logout', {
    method: 'POST',
  });
}

export async function updateAccountProfile(
  token: string | null,
  input: { displayName: string }
): Promise<{ user: AccountUser }> {
  return accountRequest('/api/auth/profile', {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify(input),
  });
}

export async function changeAccountPassword(
  token: string | null,
  input: { currentPassword: string; newPassword: string }
): Promise<{ ok: boolean }> {
  return accountRequest('/api/auth/password', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(input),
  });
}

export async function fetchAccountLibrary(token: string | null): Promise<AccountLibrarySnapshot> {
  return accountRequest('/api/account/library', {
    headers: authHeaders(token),
  });
}

export async function mergeAccountLibrary(
  token: string | null,
  input: { watchlist: WatchlistRecord[]; history: HistoryRecord[] }
): Promise<AccountLibrarySnapshot> {
  return accountRequest('/api/account/library/merge', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(input),
  });
}

export async function putAccountWatchlistItem(
  token: string | null,
  item: WatchlistRecord
): Promise<AccountLibrarySnapshot> {
  return accountRequest('/api/account/library/watchlist', {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(item),
  });
}

export async function deleteAccountWatchlistItem(
  token: string | null,
  mediaId: string
): Promise<AccountLibrarySnapshot> {
  return accountRequest(`/api/account/library/watchlist/${encodeURIComponent(mediaId)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
}

export async function putAccountHistoryItem(
  token: string | null,
  item: HistoryRecord
): Promise<AccountLibrarySnapshot> {
  return accountRequest('/api/account/library/history', {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(item),
  });
}

export async function deleteAccountHistoryItem(
  token: string | null,
  mediaId: string
): Promise<AccountLibrarySnapshot> {
  return accountRequest(`/api/account/library/history/${encodeURIComponent(mediaId)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
}
