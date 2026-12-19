import { useEffect, useState } from 'react';
import { resolveApiBase } from '../services/tmdb';
import type { MediaKind, TmdbMovieDetails } from '../types/tmdb';
import {
  detectQualityFromMovieDetails,
  detectQuickQuality,
  fallbackQualityFromReleaseDate,
  type MediaQuality,
} from '../utils/mediaQuality';

type QualityListener = (quality: MediaQuality | null) => void;

const qualityCache = new Map<number, MediaQuality | null>();
const pendingIds = new Set<number>();
const listeners = new Map<number, Set<QualityListener>>();
let flushTimer: number | null = null;

function notify(id: number, quality: MediaQuality | null): void {
  qualityCache.set(id, quality);
  const subs = listeners.get(id);
  if (!subs) return;
  for (const cb of subs) {
    cb(quality);
  }
}

async function flushBatch(): Promise<void> {
  flushTimer = null;
  const batch = Array.from(pendingIds).slice(0, 40);
  if (batch.length === 0) return;
  for (const id of batch) pendingIds.delete(id);

  // Schedule another flush if more IDs remain queued
  if (pendingIds.size > 0 && flushTimer === null) {
    flushTimer = window.setTimeout(() => void flushBatch(), 60);
  }

  try {
    const base = resolveApiBase();
    const res = await fetch(`${base}/api/tmdb/qualities?movies=${batch.join(',')}`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const data = (await res.json()) as { qualities?: Record<string, MediaQuality | null> };
    const map = data?.qualities || {};
    for (const id of batch) {
      const value = map[String(id)];
      if (value === 'HD' || value === 'CAM' || value === null) {
        notify(id, value);
      } else {
        notify(id, null);
      }
    }
  } catch {
    // Graceful fallback: do not cache hard failures forever; notify listeners with null so they can use date fallback
    for (const id of batch) {
      const subs = listeners.get(id);
      if (subs) {
        for (const cb of subs) cb(null);
      }
    }
  }
}

function subscribeMovieQuality(id: number, listener: QualityListener): () => void {
  let set = listeners.get(id);
  if (!set) {
    set = new Set();
    listeners.set(id, set);
  }
  set.add(listener);

  if (qualityCache.has(id)) {
    listener(qualityCache.get(id) ?? null);
  } else {
    pendingIds.add(id);
    if (flushTimer === null) {
      flushTimer = window.setTimeout(() => void flushBatch(), 40);
    }
  }

  return () => {
    const current = listeners.get(id);
    if (current) {
      current.delete(listener);
      if (current.size === 0) listeners.delete(id);
    }
  };
}

export function useMediaQuality(
  mediaType: MediaKind,
  tmdbId: number | null | undefined,
  releaseDate: string | null | undefined,
  options?: {
    movieDetails?: TmdbMovieDetails | null;
    isCustom?: boolean;
    override?: MediaQuality | null;
  }
): MediaQuality | null {
  const hasOverride = options?.override !== undefined;
  const detailsQuality =
    !hasOverride &&
    mediaType === 'movie' &&
    options?.movieDetails &&
    (options.movieDetails.release_dates || options.movieDetails['watch/providers'])
      ? detectQualityFromMovieDetails(options.movieDetails)
      : undefined;

  const quick = hasOverride
    ? options?.override ?? null
    : detailsQuality !== undefined
      ? detailsQuality
      : detectQuickQuality(mediaType, releaseDate, { isCustom: options?.isCustom });

  const needsLookup =
    !hasOverride &&
    quick === 'pending' &&
    mediaType === 'movie' &&
    typeof tmdbId === 'number' &&
    tmdbId > 0 &&
    !options?.isCustom;

  const [resolved, setResolved] = useState<MediaQuality | null>(() => {
    if (!needsLookup || !tmdbId) return null;
    return qualityCache.has(tmdbId)
      ? (qualityCache.get(tmdbId) ?? null)
      : fallbackQualityFromReleaseDate(releaseDate);
  });

  useEffect(() => {
    if (!needsLookup || !tmdbId) return;
    if (qualityCache.has(tmdbId)) {
      setResolved(qualityCache.get(tmdbId) ?? null);
      return;
    }
    return subscribeMovieQuality(tmdbId, (q) => {
      setResolved(q ?? fallbackQualityFromReleaseDate(releaseDate));
    });
  }, [needsLookup, releaseDate, tmdbId]);

  if (hasOverride) return options?.override ?? null;
  if (detailsQuality !== undefined) return detailsQuality;
  if (quick !== 'pending') return quick;
  return resolved;
}
