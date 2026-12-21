import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreErrors';
import { resolveApiBase } from './tmdb';
import {
  BODYCAM_INCIDENT_TYPES,
  YOUTUBE_CHANNEL_ID_REGEX,
  YOUTUBE_VIDEO_ID_REGEX,
  type BodyCamChannel,
  type BodyCamFeedResponse,
  type BodyCamIncidentType,
  type BodyCamOverride,
} from '../types/bodycam';

const VALID_INCIDENT_SET = new Set<string>(BODYCAM_INCIDENT_TYPES);

function toMillis(val: unknown): number | undefined {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: unknown }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return undefined;
}

function mapChannelDoc(id: string, data: Record<string, unknown>): BodyCamChannel | null {
  if (!YOUTUBE_CHANNEL_ID_REGEX.test(id)) return null;
  const name = typeof data.name === 'string' && data.name.trim() ? data.name.trim().slice(0, 80) : '';
  if (!name) return null;
  return {
    id,
    name,
    handle: typeof data.handle === 'string' ? data.handle.trim().slice(0, 64) : '',
    enabled: Boolean(data.enabled),
    defaultDiscretion: Boolean(data.defaultDiscretion),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

function mapOverrideDoc(videoId: string, data: Record<string, unknown>): BodyCamOverride | null {
  if (!YOUTUBE_VIDEO_ID_REGEX.test(videoId)) return null;
  const rawType = typeof data.incidentType === 'string' ? data.incidentType.trim() : '';
  const incidentType: BodyCamIncidentType | '' = VALID_INCIDENT_SET.has(rawType)
    ? (rawType as BodyCamIncidentType)
    : '';
  return {
    videoId,
    discretionRequired: Boolean(data.discretionRequired),
    discretionReason:
      typeof data.discretionReason === 'string' ? data.discretionReason.trim().slice(0, 160) : '',
    agency: typeof data.agency === 'string' ? data.agency.trim().slice(0, 80) : '',
    city: typeof data.city === 'string' ? data.city.trim().slice(0, 80) : '',
    incidentType,
    hidden: Boolean(data.hidden),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

export function subscribeBodyCamChannels(
  onUpdate: (channels: BodyCamChannel[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, 'bodycamChannels'),
    where('enabled', 'in', [true, false]),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const next: BodyCamChannel[] = [];
      snap.forEach((docSnap) => {
        const mapped = mapChannelDoc(docSnap.id, docSnap.data() as Record<string, unknown>);
        if (mapped) next.push(mapped);
      });
      next.sort((a, b) => a.name.localeCompare(b.name));
      onUpdate(next);
    },
    (error) => {
      onError?.(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'bodycamChannels');
      } catch {
        // Non-fatal fallback to default channels in context
      }
    }
  );
}

export function subscribeBodyCamOverrides(
  onUpdate: (overrides: Record<string, BodyCamOverride>) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, 'bodycamOverrides'),
    where('hidden', 'in', [true, false]),
    limit(500)
  );
  return onSnapshot(
    q,
    (snap) => {
      const next: Record<string, BodyCamOverride> = {};
      snap.forEach((docSnap) => {
        const mapped = mapOverrideDoc(docSnap.id, docSnap.data() as Record<string, unknown>);
        if (mapped) next[mapped.videoId] = mapped;
      });
      onUpdate(next);
    },
    (error) => {
      onError?.(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'bodycamOverrides');
      } catch {
        // Non-fatal fallback when overrides cannot be read
      }
    }
  );
}

export async function fetchBodyCamChannelsOnce(): Promise<BodyCamChannel[]> {
  try {
    const q = query(
      collection(db, 'bodycamChannels'),
      where('enabled', 'in', [true, false]),
      limit(50)
    );
    const snap = await getDocs(q);
    const next: BodyCamChannel[] = [];
    snap.forEach((docSnap) => {
      const mapped = mapChannelDoc(docSnap.id, docSnap.data() as Record<string, unknown>);
      if (mapped) next.push(mapped);
    });
    return next.sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return [];
  }
}

export async function saveBodyCamChannelInFirestore(input: {
  id: string;
  name: string;
  handle?: string;
  enabled: boolean;
  defaultDiscretion: boolean;
}): Promise<BodyCamChannel> {
  const cleanId = input.id.trim();
  if (!YOUTUBE_CHANNEL_ID_REGEX.test(cleanId)) {
    throw new Error('Channel ID must start with "UC" and be 24 characters long.');
  }
  const cleanName = input.name.trim().slice(0, 80);
  if (!cleanName) {
    throw new Error('Please enter a channel name.');
  }
  const rawHandle = (input.handle || '').trim().slice(0, 64);
  const cleanHandle = rawHandle
    ? rawHandle.startsWith('@')
      ? rawHandle
      : `@${rawHandle}`
    : '';

  const payload = {
    id: cleanId,
    name: cleanName,
    handle: cleanHandle,
    enabled: Boolean(input.enabled),
    defaultDiscretion: Boolean(input.defaultDiscretion),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'bodycamChannels', cleanId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `bodycamChannels/${cleanId}`);
  }

  return {
    id: cleanId,
    name: cleanName,
    handle: cleanHandle,
    enabled: Boolean(input.enabled),
    defaultDiscretion: Boolean(input.defaultDiscretion),
    updatedAtMs: Date.now(),
  };
}

export async function deleteBodyCamChannelInFirestore(channelId: string): Promise<void> {
  const cleanId = channelId.trim();
  if (!YOUTUBE_CHANNEL_ID_REGEX.test(cleanId)) {
    throw new Error('Invalid YouTube channel ID.');
  }
  try {
    await deleteDoc(doc(db, 'bodycamChannels', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `bodycamChannels/${cleanId}`);
  }
}

export async function saveBodyCamOverrideInFirestore(input: {
  videoId: string;
  discretionRequired: boolean;
  discretionReason: string;
  agency: string;
  city: string;
  incidentType: BodyCamIncidentType | '';
  hidden: boolean;
}): Promise<BodyCamOverride> {
  const cleanVideoId = input.videoId.trim();
  if (!YOUTUBE_VIDEO_ID_REGEX.test(cleanVideoId)) {
    throw new Error('Invalid YouTube video ID.');
  }

  const incidentType: BodyCamIncidentType | '' = VALID_INCIDENT_SET.has(input.incidentType)
    ? input.incidentType
    : '';

  const payload = {
    videoId: cleanVideoId,
    discretionRequired: Boolean(input.discretionRequired),
    discretionReason: input.discretionReason.trim().slice(0, 160),
    agency: input.agency.trim().slice(0, 80),
    city: input.city.trim().slice(0, 80),
    incidentType,
    hidden: Boolean(input.hidden),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'bodycamOverrides', cleanVideoId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `bodycamOverrides/${cleanVideoId}`);
  }

  return {
    videoId: cleanVideoId,
    discretionRequired: payload.discretionRequired,
    discretionReason: payload.discretionReason,
    agency: payload.agency,
    city: payload.city,
    incidentType: payload.incidentType,
    hidden: payload.hidden,
    updatedAtMs: Date.now(),
  };
}

export async function deleteBodyCamOverrideInFirestore(videoId: string): Promise<void> {
  const cleanVideoId = videoId.trim();
  if (!YOUTUBE_VIDEO_ID_REGEX.test(cleanVideoId)) {
    throw new Error('Invalid YouTube video ID.');
  }
  try {
    await deleteDoc(doc(db, 'bodycamOverrides', cleanVideoId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `bodycamOverrides/${cleanVideoId}`);
  }
}

export async function fetchBodyCamFeedFromServer(
  channels: readonly BodyCamChannel[],
  options?: { forceRefresh?: boolean }
): Promise<BodyCamFeedResponse> {
  const enabledChannels = channels.filter(
    (c) => c.enabled && YOUTUBE_CHANNEL_ID_REGEX.test(c.id)
  );
  if (enabledChannels.length === 0) {
    return {
      videos: [],
      channelsQueried: [],
      failedChannels: [],
      fetchedAtMs: Date.now(),
      stale: false,
    };
  }

  const params = new URLSearchParams();
  params.set('channels', enabledChannels.map((c) => c.id).join(','));
  params.set('names', enabledChannels.map((c) => c.name.replace(/\|/g, ' ').trim()).join('|'));
  const discretionIds = enabledChannels.filter((c) => c.defaultDiscretion).map((c) => c.id);
  params.set('discretion', discretionIds.length > 0 ? discretionIds.join(',') : 'none');
  if (options?.forceRefresh) {
    params.set('refresh', '1');
  }

  const queryStr = params.toString();
  const base = resolveApiBase();
  const candidateUrls: string[] = [];
  if (base) {
    candidateUrls.push(`${base}/api/bodycams?${queryStr}`);
    candidateUrls.push(`/api/bodycams?${queryStr}`);
  } else {
    candidateUrls.push(`/api/bodycams?${queryStr}`);
  }

  let sawNotFound = false;

  for (const url of candidateUrls) {
    const isExternalBase = Boolean(base && url.startsWith(base));
    const maxAttempts = isExternalBase ? 1 : 2;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const res = await fetch(url, {
          method: 'GET',
          headers: { Accept: 'application/json' },
        });

        if (res.status === 404) {
          sawNotFound = true;
          break; // Try next candidate URL
        }

        if ((res.status === 502 || res.status === 504) && attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 1200));
          continue;
        }

        const contentType = res.headers.get('content-type') || '';
        if (!res.ok) {
          let message = 'Unable to load body cam videos right now.';
          if (contentType.includes('application/json')) {
            try {
              const body = (await res.json()) as { error?: string };
              if (body?.error) message = body.error;
            } catch {
              // Keep default message
            }
          }
          throw new Error(message);
        }

        if (!contentType.includes('application/json')) {
          break; // Likely SPA HTML fallback on a static host; try next candidate
        }

        return (await res.json()) as BodyCamFeedResponse;
      } catch (err) {
        const isNetworkError =
          err instanceof TypeError ||
          (err instanceof Error && /failed to fetch|networkerror|load failed/i.test(err.message));

        if (!isNetworkError) {
          throw err;
        }

        if (attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 1200));
          continue;
        }
        // Exhausted retries for this candidate; move to next candidate
      }
    }
  }

  if (base || sawNotFound) {
    throw new Error(
      'The live Body Cams feed endpoint is not available on your deployed backend yet. Redeploy your backend server with the latest update, then click Try Again.'
    );
  }

  throw new Error(
    'Could not reach the Body Cams feed right now. The server may be restarting — please click Try Again in a moment.'
  );
}
