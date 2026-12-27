import { useEffect, useState } from 'react';
import { auth } from '../firebase';
import { STATIC_BACKEND_FALLBACK, resolveApiBase } from '../services/tmdb';

// Bundled 1080p (~5.8 Mbps, faststart) default intro — served from the app's own static assets
// so playback starts instantly without proxying the old 4K/47 Mbps GitHub Release file.
export const DEFAULT_INTRO_VIDEO_URL = '/assets/aistudio/lidlflix-intro-1080p.mp4';
export const LEGACY_DEFAULT_INTRO_VIDEO_URL = '/assets/aistudio/Video_Project_2_18a8f9ba.mp4';
export const REMOTE_LEGACY_DEFAULT_INTRO_VIDEO_URL =
  'https://github.com/DuncanGrp/LIDLFLIX/releases/download/intro/Generated.video.1.mp4';
export const DEFAULT_INTRO_SKIP_SECONDS = 3;
export const MAX_INTRO_VIDEO_UPLOAD_BYTES = 60 * 1024 * 1024; // 60 MB max MP4 upload

const LOCAL_ASSET_MP4_PATTERN = /^\/assets\/[a-zA-Z0-9_\-./]+\.mp4$/;
const UPLOADED_INTRO_API_PATTERN = /^\/api\/media\/intro-video(\?v=([0-9]{1,20}))?$/;

const resolvedOriginCache = new Map<string, string>();

function extractIntroVersion(raw: string): string {
  const match = raw.trim().match(UPLOADED_INTRO_API_PATTERN);
  return match && match[2] ? match[2] : '';
}

function getApiBaseUrl(): string {
  return resolveApiBase();
}

export function isUploadedIntroVideoUrl(raw: string): boolean {
  return UPLOADED_INTRO_API_PATTERN.test(raw.trim());
}

export function isValidIntroVideoUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return false;
  if (UPLOADED_INTRO_API_PATTERN.test(trimmed)) {
    return true;
  }
  if (LOCAL_ASSET_MP4_PATTERN.test(trimmed) && !trimmed.includes('..')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function sanitizeIntroVideoUrlOrEmpty(raw: unknown, maxLen = 500): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, maxLen);
  if (!trimmed) return '';
  return isValidIntroVideoUrl(trimmed) ? trimmed : '';
}

export function isDefaultIntroVideoUrl(raw: string): boolean {
  const trimmed = raw.trim();
  return (
    trimmed === DEFAULT_INTRO_VIDEO_URL ||
    trimmed === LEGACY_DEFAULT_INTRO_VIDEO_URL ||
    trimmed === REMOTE_LEGACY_DEFAULT_INTRO_VIDEO_URL
  );
}

export function resolveIntroVideoPlaybackUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  // Saved configs may still point at the legacy local file or the 4K GitHub Releases MP4.
  // Resolve every default alias to the bundled web-optimized intro so playback never stalls
  // behind the Render proxy or a 47 Mbps remote stream.
  if (isDefaultIntroVideoUrl(trimmed)) {
    return DEFAULT_INTRO_VIDEO_URL;
  }
  if (UPLOADED_INTRO_API_PATTERN.test(trimmed)) {
    const cachedOrigin = resolvedOriginCache.get(trimmed);
    if (cachedOrigin !== undefined) {
      return cachedOrigin ? `${cachedOrigin}${trimmed}` : trimmed;
    }
    const base = getApiBaseUrl();
    return base ? `${base}${trimmed}` : trimmed;
  }
  return trimmed;
}

export interface UploadedIntroVideoMeta {
  hasCustomUpload: boolean;
  introVideoUrl?: string;
  originalFilename?: string;
  sizeBytes?: number;
  updatedAtMs?: number;
  version?: string;
  defaultIntroVideoUrl?: string;
  sourceBaseUrl?: string;
}

async function fetchIntroMetaFromBase(base: string): Promise<UploadedIntroVideoMeta | null> {
  try {
    const res = await fetch(`${base}/api/media/intro-video/meta`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as UploadedIntroVideoMeta;
    return {
      ...data,
      sourceBaseUrl: base,
    };
  } catch {
    return null;
  }
}

export async function fetchUploadedIntroVideoMeta(
  expectedUrl?: string
): Promise<UploadedIntroVideoMeta | null> {
  const expectedVersion = expectedUrl ? extractIntroVersion(expectedUrl) : '';
  const primaryBase = getApiBaseUrl();
  const primaryMeta = await fetchIntroMetaFromBase(primaryBase);

  const primaryMatches = Boolean(
    primaryMeta?.hasCustomUpload && (!expectedVersion || primaryMeta.version === expectedVersion)
  );
  if (primaryMatches && primaryMeta) {
    if (primaryMeta.introVideoUrl) {
      resolvedOriginCache.set(primaryMeta.introVideoUrl, primaryBase);
    }
    return primaryMeta;
  }

  // Fallback check against the live backend if local preview does not hold the uploaded file
  if (primaryBase !== STATIC_BACKEND_FALLBACK) {
    const fallbackMeta = await fetchIntroMetaFromBase(STATIC_BACKEND_FALLBACK);
    const fallbackMatches = Boolean(
      fallbackMeta?.hasCustomUpload &&
        (!expectedVersion || fallbackMeta.version === expectedVersion)
    );
    if (fallbackMatches && fallbackMeta) {
      if (fallbackMeta.introVideoUrl) {
        resolvedOriginCache.set(fallbackMeta.introVideoUrl, STATIC_BACKEND_FALLBACK);
      }
      return fallbackMeta;
    }
  }

  return primaryMeta;
}

export function useResolvedIntroVideoUrl(raw: string): string {
  const trimmed = raw.trim();
  const [resolved, setResolved] = useState(() => resolveIntroVideoPlaybackUrl(trimmed));

  useEffect(() => {
    const initial = resolveIntroVideoPlaybackUrl(trimmed);
    setResolved(initial);

    if (!isUploadedIntroVideoUrl(trimmed)) return;
    if (resolvedOriginCache.has(trimmed)) return;

    let active = true;
    void fetchUploadedIntroVideoMeta(trimmed).then((meta) => {
      if (!active || !meta?.hasCustomUpload) return;
      const origin = meta.sourceBaseUrl || '';
      const targetUrl = origin ? `${origin}${trimmed}` : trimmed;
      resolvedOriginCache.set(trimmed, origin);
      setResolved(targetUrl);
    });

    return () => {
      active = false;
    };
  }, [trimmed]);

  return resolved;
}

export interface UploadIntroVideoResult {
  introVideoUrl: string;
  originalFilename: string;
  sizeBytes: number;
  updatedAtMs: number;
  version: string;
}

export async function uploadIntroVideoMp4(
  file: File,
  onProgress?: (pct: number, loadedBytes: number, totalBytes: number) => void
): Promise<UploadIntroVideoResult> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in as an admin before uploading an intro video.');
  }

  const lowerName = file.name.toLowerCase();
  const isMp4Type = file.type === 'video/mp4' || lowerName.endsWith('.mp4');
  if (!isMp4Type) {
    throw new Error('Please select a valid .mp4 video file.');
  }

  if (file.size < 12) {
    throw new Error('The selected MP4 file is empty or corrupted.');
  }
  if (file.size > MAX_INTRO_VIDEO_UPLOAD_BYTES) {
    throw new Error('MP4 file is too large. Please choose a clip under 60 MB.');
  }

  const idToken = await currentUser.getIdToken();
  const base = getApiBaseUrl();
  const endpoint = `${base}/api/admin/intro-video`;
  const cleanHeaderFilename = file.name.replace(/[^\x20-\x7E]/g, '').slice(0, 100) || 'intro.mp4';

  return new Promise<UploadIntroVideoResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', endpoint, true);
    xhr.timeout = 180_000;
    xhr.setRequestHeader('Authorization', `Bearer ${idToken}`);
    xhr.setRequestHeader('Content-Type', 'video/mp4');
    xhr.setRequestHeader('X-Intro-Filename', cleanHeaderFilename);

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        const pct = Math.min(99, Math.round((ev.loaded / ev.total) * 100));
        onProgress?.(pct, ev.loaded, ev.total);
      }
    };

    xhr.onload = () => {
      let parsed: Record<string, unknown> = {};
      try {
        parsed = JSON.parse(xhr.responseText || '{}') as Record<string, unknown>;
      } catch {
        // Non-JSON response
      }

      if (xhr.status >= 200 && xhr.status < 300 && typeof parsed.introVideoUrl === 'string') {
        resolvedOriginCache.set(parsed.introVideoUrl, base);
        onProgress?.(100, file.size, file.size);
        resolve({
          introVideoUrl: parsed.introVideoUrl,
          originalFilename:
            typeof parsed.originalFilename === 'string'
              ? parsed.originalFilename
              : cleanHeaderFilename,
          sizeBytes: typeof parsed.sizeBytes === 'number' ? parsed.sizeBytes : file.size,
          updatedAtMs:
            typeof parsed.updatedAtMs === 'number' ? parsed.updatedAtMs : Date.now(),
          version: typeof parsed.version === 'string' ? parsed.version : String(Date.now()),
        });
        return;
      }

      const errorMessage =
        typeof parsed.error === 'string' && parsed.error
          ? parsed.error
          : `Upload failed (HTTP ${xhr.status}). Please try again.`;
      reject(new Error(errorMessage));
    };

    xhr.ontimeout = () => {
      reject(new Error('Upload timed out. Please check your connection and try again.'));
    };

    xhr.onerror = () => {
      reject(
        new Error(
          'Could not reach the upload server. Check your connection or backend configuration and try again.'
        )
      );
    };

    xhr.onabort = () => {
      reject(new Error('Upload was cancelled.'));
    };

    xhr.send(file);
  });
}

export async function deleteUploadedIntroVideo(): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in as an admin first.');
  }
  const idToken = await currentUser.getIdToken();
  const base = getApiBaseUrl();
  const res = await fetch(`${base}/api/admin/intro-video`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${idToken}`,
      Accept: 'application/json',
    },
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || 'Could not remove uploaded intro video.');
  }
}
