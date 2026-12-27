import {
  collection,
  doc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import type { AccessKeyItem } from '../types/admin';
import {
  MAX_REFERRAL_KEYS_PER_WINDOW,
  MAX_REFERRAL_WATCH_SECONDS,
  REFERRAL_WINDOW_MS,
  formatReferralWait,
  getReferralTierForSeconds,
  type ReferralState,
  type ReferralTier,
} from '../types/referral';
import { isKeyAccountEmail } from './firebaseAccount';
import { generateRandomAccessKeyCode, mapAccessKeyDoc } from './firebaseAdmin';

export const REFERRAL_KEY_NOTE_PREFIX = 'Referral key from @';
const REFERRAL_USERNAME_REGEX = /^[a-zA-Z0-9._]{3,24}$/;
const MAX_WATCH_TICK_SECONDS = 120;

export interface GenerateReferralKeyResult {
  key: AccessKeyItem;
  tier: ReferralTier;
  remainingInWindow: number;
  windowResetAtMs: number;
}

function toMillis(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  return fallback;
}

function clampInt(val: unknown, min: number, max: number, fallback = 0): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.round(Math.min(max, Math.max(min, n)));
}

function sanitizeReferralUsername(raw: string | null | undefined): string {
  const cleaned = (raw || '').trim().replace(/^@+/, '').slice(0, 24);
  return REFERRAL_USERNAME_REGEX.test(cleaned) ? cleaned : 'viewer';
}

function canTrackReferralAuth(firebaseEmail: string | null | undefined, emailVerified: boolean): boolean {
  return Boolean(emailVerified || isKeyAccountEmail(firebaseEmail));
}

export function mapReferralStateDoc(uid: string, data: Record<string, unknown>): ReferralState {
  return {
    uid: typeof data.uid === 'string' && data.uid ? data.uid : uid,
    totalWatchSeconds: clampInt(data.totalWatchSeconds, 0, MAX_REFERRAL_WATCH_SECONDS, 0),
    windowStartedAtMs: toMillis(data.windowStartedAt, 0),
    generatedInWindow: clampInt(data.generatedInWindow, 0, MAX_REFERRAL_KEYS_PER_WINDOW, 0),
    totalGenerated: clampInt(data.totalGenerated, 0, 1000000, 0),
    lastKeyId: typeof data.lastKeyId === 'string' ? data.lastKeyId : '',
    updatedAtMs: toMillis(data.updatedAt, 0),
  };
}

export function subscribeToReferralState(
  uid: string,
  onData: (state: ReferralState | null) => void,
  onError?: (error: unknown) => void
): () => void {
  if (!uid) return () => {};
  return onSnapshot(
    doc(db, 'referralState', uid),
    (snap) => {
      onData(snap.exists() ? mapReferralStateDoc(snap.id, snap.data() as Record<string, unknown>) : null);
    },
    (err) => {
      onError?.(err);
    }
  );
}

export function subscribeToMyReferralKeys(
  uid: string,
  onData: (keys: AccessKeyItem[]) => void,
  onError?: (error: unknown) => void
): () => void {
  if (!uid) return () => {};
  const q = query(collection(db, 'accessKeys'), where('createdByUid', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const keys = snap.docs
        .map((d) => mapAccessKeyDoc(d.id, d.data() as Record<string, unknown>))
        .filter((k) => k.note.startsWith(REFERRAL_KEY_NOTE_PREFIX))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(keys);
    },
    (err) => {
      onError?.(err);
    }
  );
}

/**
 * Adds watched seconds onto the signed-in user's referral state.
 * Bounded per write so the server-side rules accept small periodic flushes.
 */
export async function addWatchTimeSeconds(deltaSeconds: number): Promise<void> {
  const current = auth.currentUser;
  if (!current) return;
  if (!canTrackReferralAuth(current.email, current.emailVerified)) return;

  const delta = clampInt(deltaSeconds, 1, MAX_WATCH_TICK_SECONDS, 0);
  if (delta <= 0) return;

  const uid = current.uid;
  const stateRef = doc(db, 'referralState', uid);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(stateRef);
    if (!snap.exists()) {
      tx.set(stateRef, {
        uid,
        totalWatchSeconds: delta,
        windowStartedAt: serverTimestamp(),
        generatedInWindow: 0,
        totalGenerated: 0,
        lastKeyId: '',
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const data = snap.data() as Record<string, unknown>;
    const existingTotal = clampInt(data.totalWatchSeconds, 0, MAX_REFERRAL_WATCH_SECONDS, 0);
    if (existingTotal >= MAX_REFERRAL_WATCH_SECONDS) return;

    tx.set(stateRef, {
      uid,
      totalWatchSeconds: Math.min(MAX_REFERRAL_WATCH_SECONDS, existingTotal + delta),
      windowStartedAt: data.windowStartedAt,
      generatedInWindow: clampInt(data.generatedInWindow, 0, MAX_REFERRAL_KEYS_PER_WINDOW, 0),
      totalGenerated: clampInt(data.totalGenerated, 0, 1000000, 0),
      lastKeyId: typeof data.lastKeyId === 'string' ? data.lastKeyId : '',
      updatedAt: serverTimestamp(),
    });
  });
}

/**
 * Generates a referral access key for the signed-in user.
 * Quota: keys per rolling 28-day window, scaling with total hours watched.
 * Key length also scales with hours watched (top tier unlocks Lifetime keys).
 */
export async function generateReferralKey(usernameHint: string): Promise<GenerateReferralKeyResult> {
  const current = auth.currentUser;
  if (!current) {
    throw new Error('Please sign in to generate a referral key.');
  }
  if (!canTrackReferralAuth(current.email, current.emailVerified)) {
    throw new Error('Please verify your email address before generating referral keys.');
  }

  const uid = current.uid;
  const cleanUsername = sanitizeReferralUsername(usernameHint);
  const stateRef = doc(db, 'referralState', uid);
  const keyId = generateRandomAccessKeyCode();
  const keyRef = doc(db, 'accessKeys', keyId);

  let result: GenerateReferralKeyResult | null = null;

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(stateRef);
    const raw = snap.exists() ? (snap.data() as Record<string, unknown>) : null;
    const existing = raw ? mapReferralStateDoc(snap.id, raw) : null;

    const totalWatchSeconds = existing?.totalWatchSeconds ?? 0;
    const tier = getReferralTierForSeconds(totalWatchSeconds);
    const nowMs = Date.now();
    const windowExpired = !existing || nowMs - existing.windowStartedAtMs >= REFERRAL_WINDOW_MS;

    let windowStartedAtValue: unknown;
    let windowStartedAtMs: number;
    let generatedInWindow: number;
    let totalGenerated: number;

    if (windowExpired) {
      generatedInWindow = 1;
      totalGenerated = (existing?.totalGenerated ?? 0) + 1;
      windowStartedAtValue = serverTimestamp();
      windowStartedAtMs = nowMs;
    } else {
      if (existing.generatedInWindow >= tier.keysPerWindow) {
        const resetAtMs = existing.windowStartedAtMs + REFERRAL_WINDOW_MS;
        const waitLabel = formatReferralWait(resetAtMs - nowMs);
        throw new Error(
          `You've already generated all ${tier.keysPerWindow} referral keys for this 28-day window. Your next key unlocks in ${waitLabel}.`
        );
      }
      generatedInWindow = existing.generatedInWindow + 1;
      totalGenerated = existing.totalGenerated + 1;
      windowStartedAtValue = raw?.windowStartedAt;
      windowStartedAtMs = existing.windowStartedAtMs;
    }

    const note = `${REFERRAL_KEY_NOTE_PREFIX}${cleanUsername}`;

    tx.set(keyRef, {
      id: keyId,
      status: 'unused',
      durationHours: tier.keyIsLifetime ? 0 : tier.keyDurationHours,
      isLifetime: tier.keyIsLifetime,
      note,
      createdByUid: uid,
      createdAt: serverTimestamp(),
      redeemedByUid: '',
      redeemedByUsername: '',
      redeemedAt: null,
      expiresAtMs: 0,
    });

    tx.set(stateRef, {
      uid,
      totalWatchSeconds,
      windowStartedAt: windowStartedAtValue,
      generatedInWindow,
      totalGenerated,
      lastKeyId: keyId,
      updatedAt: serverTimestamp(),
    });

    result = {
      key: {
        id: keyId,
        status: 'unused',
        durationHours: tier.keyIsLifetime ? 0 : tier.keyDurationHours,
        isLifetime: tier.keyIsLifetime,
        note,
        createdByUid: uid,
        createdAtMs: nowMs,
        redeemedByUid: '',
        redeemedByUsername: '',
        redeemedAtMs: 0,
        expiresAtMs: 0,
      },
      tier,
      remainingInWindow: Math.max(0, tier.keysPerWindow - generatedInWindow),
      windowResetAtMs: windowStartedAtMs + REFERRAL_WINDOW_MS,
    };
  });

  if (!result) {
    throw new Error('Unable to generate a referral key right now.');
  }
  return result;
}
