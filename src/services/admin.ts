import type {
  AdminAuthStatus,
  AdminCatalogItem,
  AdminCatalogSource,
  AdminMediaType,
  AdminUserSummary,
  FeedbackStatus,
  FeedbackSubmission,
  FeedbackTopic,
} from '../types/admin';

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

export class AdminApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const fullUrl = path.startsWith('/') ? `${API_BASE}${path}` : path;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  let res: Response;
  try {
    res = await fetch(fullUrl, { ...options, headers });
  } catch {
    if (API_BASE) {
      throw new AdminApiError(
        0,
        `Cannot reach the backend API (${API_BASE}). Make sure your Render backend has been redeployed with the latest Admin code and is awake.`
      );
    }
    throw new AdminApiError(
      0,
      'Cannot reach the server right now. Check your connection or wait a moment and try again.'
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
    throw new AdminApiError(res.status, message);
  }

  if (!payload || typeof payload !== 'object') {
    throw new AdminApiError(502, 'Server returned an unexpected response.');
  }

  return payload as T;
}

export async function submitFeedback(input: {
  name: string;
  email: string;
  topic: FeedbackTopic;
  message: string;
}): Promise<{ ok: boolean; id: string; email: string }> {
  return apiRequest('/api/feedback', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function fetchCustomCatalog(): Promise<AdminCatalogItem[]> {
  const res = await apiRequest<{ items: AdminCatalogItem[] }>('/api/catalog/custom');
  return Array.isArray(res.items) ? res.items : [];
}

export async function getAdminStatus(): Promise<AdminAuthStatus> {
  return apiRequest<AdminAuthStatus>('/api/admin/status');
}

export async function claimAdminPassword(
  password: string
): Promise<{ token: string; expiresAtMs: number }> {
  return apiRequest('/api/admin/claim', {
    method: 'POST',
    body: JSON.stringify({ password }),
  });
}

export async function loginAdmin(
  password: string
): Promise<{ token: string; expiresAtMs: number }> {
  return apiRequest('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ password }),
  });
}

export async function fetchAdminFeedback(token: string): Promise<FeedbackSubmission[]> {
  const res = await apiRequest<{ items: FeedbackSubmission[] }>('/api/admin/feedback', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return Array.isArray(res.items) ? res.items : [];
}

export async function updateFeedbackStatus(
  token: string,
  id: string,
  status: FeedbackStatus
): Promise<FeedbackSubmission> {
  const res = await apiRequest<{ item: FeedbackSubmission }>(
    `/api/admin/feedback/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status }),
    }
  );
  return res.item;
}

export async function deleteFeedback(token: string, id: string): Promise<void> {
  await apiRequest(`/api/admin/feedback/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
}

export interface CreateCatalogItemInput {
  source: AdminCatalogSource;
  mediaType: AdminMediaType;
  tmdbId?: number;
  title: string;
  year: string;
  genre: string;
  overview: string;
  posterUrl: string;
  backdropUrl: string;
  streamUrl?: string;
  voteAverage?: number;
}

export async function createAdminCatalogItem(
  token: string,
  input: CreateCatalogItemInput
): Promise<AdminCatalogItem> {
  const res = await apiRequest<{ item: AdminCatalogItem }>('/api/admin/catalog', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  return res.item;
}

export async function deleteAdminCatalogItem(token: string, id: string): Promise<void> {
  await apiRequest(`/api/admin/catalog/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function fetchAdminUsers(token: string): Promise<AdminUserSummary[]> {
  const res = await apiRequest<{ users: AdminUserSummary[] }>('/api/admin/users', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.users || [];
}

export async function updateAdminUser(
  token: string,
  id: string,
  input: { displayName?: string; newPassword?: string; verified?: boolean }
): Promise<{ id: string; username: string; displayName: string; verified: boolean }> {
  const res = await apiRequest<{
    user: { id: string; username: string; displayName: string; verified: boolean };
  }>(`/api/admin/users/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  return res.user;
}

export async function deleteAdminUser(token: string, id: string): Promise<void> {
  await apiRequest(`/api/admin/users/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
}
