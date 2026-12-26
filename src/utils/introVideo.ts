import { useEffect, useState } from 'react';
import {
  Bytes,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { STATIC_BACKEND_FALLBACK, resolveApiBase } from '../services/tmdb';

export const DEFAULT_INTRO_VIDEO_URL = '/assets/aistudio/Video_Project_2_18a8f9ba.mp4';
export const DEFAULT_INTRO_SKIP_SECONDS = 3;
export const MAX_INTRO_VIDEO_UPLOAD_BYTES = 60 * 1024 * 1024; // 60 MB max durable cloud MP4
export const INTRO_CHUNK_SIZE_BYTES = 750_000; // 750 KB binary chunks (safely under Firestore 1 MiB doc limit)
const MAX_INTRO_CHUNK_COUNT = 86;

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

export function resolveIntroVideoPlaybackUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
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

export function sanitizeIntroVideoUrlOrEmpty(raw: unknown, maxLen = 500): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, maxLen);
  if (!trimmed) return '';
  return isValidIntroVideoUrl(trimmed) ? trimmed : '';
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

function hasValidMp4Header(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 12) return false;
  const headerSlice = bytes.subarray(0, Math.min(64, bytes.byteLength));
  let ascii = '';
  for (let i = 0; i < headerSlice.length; i += 1) {
    ascii += String.fromCharCode(headerSlice[i]);
  }
  const boxType = ascii.slice(4, 8);
  if (
    boxType === 'ftyp' ||
    boxType === 'free' ||
    boxType === 'skip' ||
    boxType === 'wide' ||
    boxType === 'moov' ||
    boxType === 'mdat'
  ) {
    return true;
  }
  return ascii.includes('ftyp');
}

function sanitizeDisplayFilename(raw: string): string {
  const base = raw
    .replace(/[/\\]/g, '')
    .replace(/[^a-zA-Z0-9._\- ]+/g, '')
    .trim()
    .slice(0, 100);
  if (!base) return 'custom-intro.mp4';
  return base.toLowerCase().endsWith('.mp4') ? base : `${base}.mp4`;
}

async function computeSha256Hex(buffer: ArrayBuffer): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', buffer);
    const arr = new Uint8Array(digest);
    return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback deterministic 64-char hex digest if subtle crypto is unavailable in an insecure context
  const view = new Uint8Array(buffer);
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < view.length; i += 1) {
    h1 = Math.imul(h1 ^ view[i], 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ ((view[i] + i) & 0xff), 0x85ebca6b) >>> 0;
  }
  return (
    h1.toString(16).padStart(8, '0') +
    h2.toString(16).padStart(8, '0') +
    view.length.toString(16).padStart(16, '0')
  ).padEnd(64, '0');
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

async function fetchIntroMetaFromFirestore(): Promise<UploadedIntroVideoMeta | null> {
  try {
    const snap = await getDoc(doc(db, 'introMedia', 'active'));
    if (!snap.exists()) return null;
    const data = snap.data() as {
      version?: string;
      originalFilename?: string;
      sizeBytes?: number;
      updatedAtMs?: number;
    };
    if (!data.version || !/^\d{1,20}$/.test(data.version)) return null;
    return {
      hasCustomUpload: true,
      introVideoUrl: `/api/media/intro-video?v=${data.version}`,
      originalFilename: data.originalFilename || 'custom-intro.mp4',
      sizeBytes: typeof data.sizeBytes === 'number' ? data.sizeBytes : undefined,
      updatedAtMs: typeof data.updatedAtMs === 'number' ? data.updatedAtMs : undefined,
      version: data.version,
      sourceBaseUrl: getApiBaseUrl(),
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

  // Check Firestore directly in case the server is still warming its local cache
  const cloudMeta = await fetchIntroMetaFromFirestore();
  if (cloudMeta?.hasCustomUpload && (!expectedVersion || cloudMeta.version === expectedVersion)) {
    if (cloudMeta.introVideoUrl) {
      resolvedOriginCache.set(cloudMeta.introVideoUrl, primaryBase);
    }
    return cloudMeta;
  }

  // Fallback check against the live backend if local preview does not yet hold the uploaded file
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

async function warmServerIntroCache(
  file: File,
  idToken: string,
  filename: string,
  version: string,
  onProgress?: (fraction: number) => void
): Promise<void> {
  const base = getApiBaseUrl();
  const endpoint = `${base}/api/admin/intro-video`;

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', endpoint, true);
    xhr.setRequestHeader('Authorization', `Bearer ${idToken}`);
    xhr.setRequestHeader('Content-Type', 'video/mp4');
    xhr.setRequestHeader('X-Intro-Filename', filename);
    xhr.setRequestHeader('X-Intro-Version', version);

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        onProgress?.(Math.min(1, ev.loaded / ev.total));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(1);
        resolve();
      } else {
        reject(new Error(`Server cache warm failed (${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error('Server cache warm network error'));
    xhr.onabort = () => reject(new Error('Server cache warm aborted'));
    xhr.send(file);
  });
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
    throw new Error('MP4 file is too large. Please keep your intro clip under 60 MB so it saves permanently.');
  }

  const arrayBuffer = await file.arrayBuffer();
  const fullBytes = new Uint8Array(arrayBuffer);
  if (!hasValidMp4Header(fullBytes)) {
    throw new Error('That file does not appear to be a valid MP4 video. Please select an .mp4 file.');
  }

  const totalBytes = fullBytes.byteLength;
  const originalFilename = sanitizeDisplayFilename(file.name);
  const updatedAtMs = Date.now();
  const version = String(updatedAtMs);
  const sha256 = await computeSha256Hex(arrayBuffer);
  const chunkCount = Math.ceil(totalBytes / INTRO_CHUNK_SIZE_BYTES);

  if (chunkCount > MAX_INTRO_CHUNK_COUNT) {
    throw new Error('MP4 file is too large. Please keep your intro clip under 60 MB.');
  }

  // Check previous chunk count so we can delete any leftover trailing chunks after updating
  let prevChunkCount = 0;
  try {
    const existingSnap = await getDoc(doc(db, 'introMedia', 'active'));
    if (existingSnap.exists()) {
      const existingData = existingSnap.data() as { chunkCount?: unknown };
      if (typeof existingData.chunkCount === 'number' && Number.isFinite(existingData.chunkCount)) {
        prevChunkCount = existingData.chunkCount;
      }
    }
  } catch {
    // Non-fatal
  }

  onProgress?.(4, 0, totalBytes);

  // 1. Persist binary MP4 chunks permanently to Firestore (survives all server rebuilds & restarts)
  let uploadedBytesCount = 0;
  const concurrency = 4;
  let nextIndex = 0;

  const uploadWorker = async () => {
    while (nextIndex < chunkCount) {
      const i = nextIndex;
      nextIndex += 1;
      const start = i * INTRO_CHUNK_SIZE_BYTES;
      const end = Math.min(totalBytes, start + INTRO_CHUNK_SIZE_BYTES);
      const slice = fullBytes.subarray(start, end);
      const chunkId = `chunk_${i}`;

      await setDoc(doc(db, 'introMedia', 'active', 'chunks', chunkId), {
        id: chunkId,
        version,
        index: i,
        data: Bytes.fromUint8Array(slice),
        updatedAt: serverTimestamp(),
      });

      uploadedBytesCount += slice.byteLength;
      const pct = Math.min(84, Math.max(5, Math.round((uploadedBytesCount / totalBytes) * 80) + 4));
      onProgress?.(pct, uploadedBytesCount, totalBytes);
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(concurrency, chunkCount) }, () => uploadWorker())
  );

  // 2. Atomically publish the active manifest so any server instance immediately restores this exact version
  await setDoc(doc(db, 'introMedia', 'active'), {
    id: 'active',
    version,
    originalFilename,
    sizeBytes: totalBytes,
    chunkCount,
    chunkSizeBytes: INTRO_CHUNK_SIZE_BYTES,
    sha256,
    updatedAtMs,
    updatedAt: serverTimestamp(),
  });

  onProgress?.(88, totalBytes, totalBytes);

  // Clean up any trailing obsolete chunks from an older larger video in the background
  if (prevChunkCount > chunkCount) {
    for (let i = chunkCount; i < prevChunkCount; i += 1) {
      void deleteDoc(doc(db, 'introMedia', 'active', 'chunks', `chunk_${i}`)).catch(() => undefined);
    }
  }

  // 3. Warm the running server's local disk cache immediately (non-fatal: server also hydrates from Firestore on demand)
  try {
    const idToken = await currentUser.getIdToken();
    await warmServerIntroCache(file, idToken, originalFilename, version, (fraction) => {
      const pct = Math.min(99, 88 + Math.round(fraction * 11));
      onProgress?.(pct, totalBytes, totalBytes);
    });
  } catch {
    // Cloud copy is already saved safely in Firestore; server will auto-hydrate it on the next request
  }

  const introVideoUrl = `/api/media/intro-video?v=${version}`;
  resolvedOriginCache.set(introVideoUrl, getApiBaseUrl());
  onProgress?.(100, totalBytes, totalBytes);

  return {
    introVideoUrl,
    originalFilename,
    sizeBytes: totalBytes,
    updatedAtMs,
    version,
  };
}

export async function deleteUploadedIntroVideo(): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in as an admin first.');
  }

  // 1. Delete persistent cloud manifest & binary chunks from Firestore
  let chunkCount = 0;
  try {
    const snap = await getDoc(doc(db, 'introMedia', 'active'));
    if (snap.exists()) {
      const data = snap.data() as { chunkCount?: unknown };
      if (typeof data.chunkCount === 'number' && Number.isFinite(data.chunkCount)) {
        chunkCount = data.chunkCount;
      }
      await deleteDoc(doc(db, 'introMedia', 'active'));
    }
  } catch {
    // Continue to delete chunks & server cache
  }

  if (chunkCount > 0) {
    const deletions: Promise<void>[] = [];
    for (let i = 0; i < Math.min(chunkCount, MAX_INTRO_CHUNK_COUNT); i += 1) {
      deletions.push(
        deleteDoc(doc(db, 'introMedia', 'active', 'chunks', `chunk_${i}`)).catch(() => undefined)
      );
    }
    await Promise.all(deletions);
  }

  // 2. Evict running server's local disk cache
  try {
    const idToken = await currentUser.getIdToken();
    const base = getApiBaseUrl();
    await fetch(`${base}/api/admin/intro-video`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${idToken}`,
        Accept: 'application/json',
      },
    });
  } catch {
    // Non-fatal: cloud manifest is already removed so server will sync cleanly
  }
}
