import type { MediaComment } from '../types/comment';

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

export class CommentApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function commentRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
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
    throw new CommentApiError(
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
    throw new CommentApiError(res.status, message);
  }

  if (!payload || typeof payload !== 'object') {
    throw new CommentApiError(502, 'Server returned an unexpected response.');
  }

  return payload as T;
}

export async function fetchComments(targetKey: string): Promise<MediaComment[]> {
  const res = await commentRequest<{ comments: MediaComment[] }>(
    `/api/comments/${encodeURIComponent(targetKey)}`
  );
  return Array.isArray(res.comments) ? res.comments : [];
}

export async function postComment(
  token: string | null,
  targetKey: string,
  input: {
    text: string;
    seasonNumber?: number;
    episodeNumber?: number;
  }
): Promise<MediaComment> {
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await commentRequest<{ comment: MediaComment }>(
    `/api/comments/${encodeURIComponent(targetKey)}`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify(input),
    }
  );
  return res.comment;
}

export async function deleteOwnComment(
  token: string | null,
  commentId: string
): Promise<void> {
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  await commentRequest(`/api/comments/${encodeURIComponent(commentId)}`, {
    method: 'DELETE',
    headers,
  });
}

export async function deleteAdminComment(
  adminToken: string,
  commentId: string
): Promise<void> {
  await commentRequest(`/api/admin/comments/${encodeURIComponent(commentId)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${adminToken}`,
    },
  });
}
