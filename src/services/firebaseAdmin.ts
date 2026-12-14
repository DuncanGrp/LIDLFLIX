import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { ADMIN_BOOTSTRAP_EMAIL, auth, db, googleProvider } from '../firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreErrors';
import type {
  AdminCatalogItem,
  AdminCatalogSource,
  AdminMediaType,
  AdminUserSummary,
  FeedbackStatus,
  FeedbackSubmission,
  FeedbackTopic,
} from '../types/admin';
import { ensureAccountUserProfiles, mapFirebaseAuthError } from './firebaseAccount';

function toMillis(val: unknown, fallback = Date.now()): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  return fallback;
}

function clampStr(val: unknown, max: number): string {
  return typeof val === 'string' ? val.trim().slice(0, max) : '';
}

function clampNum(val: unknown, min: number, max: number, fallback = 0): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function clampInt(val: unknown, min: number, max: number, fallback = 0): number {
  return Math.round(clampNum(val, min, max, fallback));
}

function sanitizeCatalogMediaPathOrUrl(val: string | undefined): string {
  const clean = (val || '').trim().slice(0, 500);
  if (!clean) return '';
  if (/^\/[a-zA-Z0-9_\-.]+$/.test(clean) || /^https:\/\/.+/.test(clean)) {
    return clean;
  }
  return '';
}

export async function checkIsFirebaseAdmin(firebaseUser: User | null): Promise<boolean> {
  if (!firebaseUser || !firebaseUser.emailVerified) {
    return false;
  }
  if (firebaseUser.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL) {
    return true;
  }
  try {
    const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
    return adminSnap.exists();
  } catch {
    return false;
  }
}

export async function signInAdminWithGoogle(): Promise<User> {
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    await ensureAccountUserProfiles(cred.user);
    return cred.user;
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
}

export async function signInAdminWithEmail(email: string, password: string): Promise<User> {
  try {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    await ensureAccountUserProfiles(cred.user);
    return cred.user;
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
}

export async function registerBootstrapAdminWithEmail(email: string, password: string): Promise<User> {
  try {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    try {
      await sendEmailVerification(cred.user);
    } catch {
      // Non-fatal
    }
    return cred.user;
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
}

export async function signOutFirebaseAdmin(): Promise<void> {
  await signOut(auth);
}

export async function submitFeedbackToFirestore(input: {
  name: string;
  email: string;
  topic: FeedbackTopic;
  message: string;
}): Promise<{ ok: boolean; id: string; email: string }> {
  const feedbackRef = doc(collection(db, 'feedback'));
  const id = feedbackRef.id;
  const cleanEmail = input.email.trim().slice(0, 120);

  try {
    await setDoc(feedbackRef, {
      id,
      name: input.name.trim().slice(0, 80),
      email: cleanEmail,
      topic: input.topic,
      message: input.message.trim().slice(0, 1000),
      status: 'pending',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `feedback/${id}`);
  }

  return { ok: true, id, email: cleanEmail };
}

export async function fetchCustomCatalogFromFirestore(): Promise<AdminCatalogItem[]> {
  let snap;
  try {
    snap = await getDocs(
      query(
        collection(db, 'catalogItems'),
        where('mediaType', 'in', ['movie', 'tv']),
        limit(200)
      )
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'catalogItems');
  }

  return snap.docs
    .map((d) => {
      const data = d.data() as Record<string, unknown>;
      const source: AdminCatalogSource = data.source === 'custom' ? 'custom' : 'catalog';
      const mediaType: AdminMediaType = data.mediaType === 'tv' ? 'tv' : 'movie';
      const rawTmdbId = Number(data.tmdbId) || 0;
      const rawStream = typeof data.streamUrl === 'string' ? data.streamUrl : '';
      return {
        id: String(data.id || d.id),
        source,
        mediaType,
        tmdbId: rawTmdbId > 0 ? rawTmdbId : undefined,
        title: clampStr(data.title, 140) || 'Untitled',
        year: clampStr(data.year, 10),
        genre: clampStr(data.genre, 60) || 'Drama',
        overview: clampStr(data.overview, 800),
        posterUrl: clampStr(data.posterUrl, 500),
        backdropUrl: clampStr(data.backdropUrl, 500),
        streamUrl: rawStream || undefined,
        voteAverage: clampNum(data.voteAverage, 0, 10, 0),
        createdAtMs: toMillis(data.createdAt),
      } satisfies AdminCatalogItem;
    })
    .sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export async function fetchAdminFeedbackFromFirestore(): Promise<FeedbackSubmission[]> {
  let snap;
  try {
    snap = await getDocs(query(collection(db, 'feedback'), limit(200)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'feedback');
  }

  return snap.docs
    .map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: String(data.id || d.id),
        name: clampStr(data.name, 80),
        email: clampStr(data.email, 120),
        topic: (data.topic as FeedbackTopic) || 'General Question',
        message: clampStr(data.message, 1000),
        status: data.status === 'added' ? 'added' : 'pending',
        createdAtMs: toMillis(data.createdAt),
      } satisfies FeedbackSubmission;
    })
    .sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export async function updateFeedbackStatusInFirestore(
  id: string,
  status: FeedbackStatus
): Promise<FeedbackSubmission> {
  const ref = doc(db, 'feedback', id);
  const path = `feedback/${id}`;
  try {
    await updateDoc(ref, { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  const data = (snap.data() || {}) as Record<string, unknown>;
  return {
    id,
    name: clampStr(data.name, 80),
    email: clampStr(data.email, 120),
    topic: (data.topic as FeedbackTopic) || 'General Question',
    message: clampStr(data.message, 1000),
    status: data.status === 'added' ? 'added' : 'pending',
    createdAtMs: toMillis(data.createdAt),
  };
}

export async function deleteFeedbackFromFirestore(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'feedback', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `feedback/${id}`);
  }
}

export interface CreateFirestoreCatalogItemInput {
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

export async function createAdminCatalogItemInFirestore(
  input: CreateFirestoreCatalogItemInput
): Promise<AdminCatalogItem> {
  const itemRef = doc(collection(db, 'catalogItems'));
  const id = itemRef.id;
  const source: AdminCatalogSource = input.source === 'custom' ? 'custom' : 'catalog';
  const mediaType: AdminMediaType = input.mediaType === 'tv' ? 'tv' : 'movie';
  const tmdbIdInt = source === 'catalog' ? clampInt(input.tmdbId, 1, 999999999, 1) : 0;
  const streamUrl = source === 'custom' ? (input.streamUrl || '').trim().slice(0, 800) : '';
  const posterUrl = sanitizeCatalogMediaPathOrUrl(input.posterUrl);
  const backdropUrl = sanitizeCatalogMediaPathOrUrl(input.backdropUrl) || posterUrl;
  const title = input.title.trim().slice(0, 140) || 'Untitled';
  const year = input.year.trim().slice(0, 10);
  const genre = input.genre.trim().slice(0, 60) || 'Drama';
  const overview = input.overview.trim().slice(0, 800);
  const voteAverage = clampNum(input.voteAverage, 0, 10, 0);

  try {
    await setDoc(itemRef, {
      id,
      source,
      mediaType,
      tmdbId: tmdbIdInt,
      title,
      year,
      genre,
      overview,
      posterUrl,
      backdropUrl,
      streamUrl,
      voteAverage,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `catalogItems/${id}`);
  }

  return {
    id,
    source,
    mediaType,
    tmdbId: tmdbIdInt > 0 ? tmdbIdInt : undefined,
    title,
    year,
    genre,
    overview,
    posterUrl,
    backdropUrl,
    streamUrl: streamUrl || undefined,
    voteAverage,
    createdAtMs: Date.now(),
  };
}

export async function deleteAdminCatalogItemFromFirestore(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'catalogItems', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `catalogItems/${id}`);
  }
}

export async function fetchAdminUsersFromFirestore(): Promise<AdminUserSummary[]> {
  let snap;
  try {
    snap = await getDocs(query(collection(db, 'users'), limit(200)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }

  return snap.docs
    .map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: String(data.uid || d.id),
        username: clampStr(data.username, 24) || 'viewer',
        displayName: clampStr(data.displayName, 40) || 'Viewer',
        verified: Boolean(data.verified),
        watchlistCount: clampInt(data.watchlistCount, 0, 5000, 0),
        historyCount: clampInt(data.historyCount, 0, 5000, 0),
        createdAtMs: toMillis(data.createdAt),
        updatedAtMs: toMillis(data.updatedAt),
      } satisfies AdminUserSummary;
    })
    .sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export async function updateAdminUserInFirestore(
  uid: string,
  input: { displayName?: string; verified?: boolean }
): Promise<{ id: string; username: string; displayName: string; verified: boolean }> {
  const userRef = doc(db, 'users', uid);
  const publicRef = doc(db, 'publicProfiles', uid);

  let userSnap;
  try {
    userSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }
  if (!userSnap.exists()) {
    throw new Error('User profile not found.');
  }

  const currentData = userSnap.data() as Record<string, unknown>;
  const usernameFallback = `user_${uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || 'viewer'}`;
  const rawUsername = clampStr(currentData.username, 24).toLowerCase();
  const safeUsername = /^[a-zA-Z0-9._]{3,24}$/.test(rawUsername) ? rawUsername : usernameFallback;
  const nextDisplayName =
    input.displayName !== undefined
      ? clampStr(input.displayName, 40) || String(currentData.displayName || safeUsername)
      : clampStr(currentData.displayName, 40) || safeUsername;
  const nextVerified =
    input.verified !== undefined ? Boolean(input.verified) : Boolean(currentData.verified);
  const rawPhoto = clampStr(currentData.photoUrl, 500);
  const safePhotoUrl = rawPhoto.startsWith('https://') ? rawPhoto : '';
  const safeWatchlistCount = clampInt(currentData.watchlistCount, 0, 5000, 0);
  const safeHistoryCount = clampInt(currentData.historyCount, 0, 5000, 0);
  const hasCreatedTimestamp =
    currentData.createdAt &&
    typeof currentData.createdAt === 'object' &&
    'toMillis' in currentData.createdAt &&
    typeof (currentData.createdAt as Timestamp).toMillis === 'function';

  const batch = writeBatch(db);
  batch.set(userRef, {
    uid,
    username: safeUsername,
    displayName: nextDisplayName,
    photoUrl: safePhotoUrl,
    verified: nextVerified,
    watchlistCount: safeWatchlistCount,
    historyCount: safeHistoryCount,
    createdAt: hasCreatedTimestamp ? currentData.createdAt : serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(publicRef, {
    uid,
    username: safeUsername,
    displayName: nextDisplayName,
    verified: nextVerified,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }

  return {
    id: uid,
    username: safeUsername,
    displayName: nextDisplayName,
    verified: nextVerified,
  };
}

export async function deleteAdminUserFromFirestore(uid: string): Promise<void> {
  // Clean up subcollections first, then remove user & publicProfile docs
  const [watchSnap, histSnap] = await Promise.all([
    getDocs(query(collection(db, 'users', uid, 'watchlist'), limit(500))),
    getDocs(query(collection(db, 'users', uid, 'history'), limit(500))),
  ]);

  const batch = writeBatch(db);
  watchSnap.docs.slice(0, 200).forEach((d) => batch.delete(d.ref));
  histSnap.docs.slice(0, 200).forEach((d) => batch.delete(d.ref));
  batch.delete(doc(db, 'users', uid));
  batch.delete(doc(db, 'publicProfiles', uid));

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}
