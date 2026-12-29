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
  getCountFromServer,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { ADMIN_BOOTSTRAP_EMAIL, auth, db, googleProvider } from '../firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreErrors';
import type { AccountThemeId } from '../types/account';
import type {
  AccessKeyItem,
  AccessKeyStatus,
  AdminAuditLogEntry,
  AdminAuditTargetInput,
  AdminCatalogItem,
  AdminCatalogSource,
  AdminLiveTelemetryResponse,
  AdminMediaType,
  AdminSentMessageItem,
  AdminUser360,
  AdminUserSummary,
  AnnouncementTone,
  BackupPlayerOverride,
  CatalogLinkHealthItem,
  CatalogLinkStatus,
  DirectMessageCategory,
  DirectMessageItem,
  FeaturedFilmItem,
  FeedbackStatus,
  FeedbackSubmission,
  FeedbackTopic,
  LiveChannel,
  LiveChannelItem,
  LiveRoomConfig,
  LiveRoomSource,
  MarathonFilm,
  MaintenanceSignupItem,
  MaintenanceSignupStatus,
  MediaWatchStatItem,
  MovieMarathon,
  SiteConfig,
  StreamReportItem,
  StreamReportStatus,
  UserAccessPass,
  UserDmItem,
  UserReferralSummary,
  UserWatchHistoryItem,
} from '../types/admin';
import { buildBackupOverrideId } from '../types/admin';
import {
  ensureAccountUserProfiles,
  isKeyAccountEmail,
  isVerifiedAuthUser,
  mapFirebaseAuthError,
  normalizeKeyCodeInput,
  normalizeStrictKeyUsername,
  sanitizeAvatarUrl,
} from './firebaseAccount';
import { resolveApiBase } from './tmdb';
import {
  DEFAULT_INTRO_SKIP_SECONDS,
  DEFAULT_INTRO_VIDEO_URL,
  isDefaultIntroVideoUrl,
  sanitizeIntroVideoUrlOrEmpty,
} from '../utils/introVideo';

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

function sanitizeCtaUrl(val: string | undefined): string {
  const clean = (val || '').trim().slice(0, 300);
  if (!clean) return '';
  if (/^https:\/\/.+/.test(clean) || /^#\/[a-zA-Z0-9_\-/?=&%.]*$/.test(clean)) {
    return clean;
  }
  return '';
}

// ==========================================
// Admin Audit Log (best-effort, never blocks the action itself)
// ==========================================

export function mapAdminAuditLogDoc(id: string, data: Record<string, unknown>): AdminAuditLogEntry {
  return {
    id: typeof data.id === 'string' && data.id ? data.id : id,
    actorUid: clampStr(data.actorUid, 128),
    actorEmail: clampStr(data.actorEmail, 120),
    actorName: clampStr(data.actorName, 80) || 'Admin',
    action: clampStr(data.action, 80) || 'admin.action',
    targetType: clampStr(data.targetType, 40) || 'general',
    targetId: clampStr(data.targetId, 160),
    targetLabel: clampStr(data.targetLabel, 160),
    detail: clampStr(data.detail, 300),
    createdAtMs: toMillis(data.createdAt, 0),
  };
}

export async function logAdminAudit(
  action: string,
  target: AdminAuditTargetInput = {}
): Promise<void> {
  try {
    const actor = auth.currentUser;
    if (!actor) return;
    const ref = doc(collection(db, 'adminAuditLog'));
    await setDoc(ref, {
      id: ref.id,
      actorUid: actor.uid,
      actorEmail: clampStr(actor.email, 120),
      actorName:
        clampStr(actor.displayName, 80) ||
        clampStr(actor.email?.split('@')[0], 80) ||
        'Admin',
      action: clampStr(action, 80) || 'admin.action',
      targetType: clampStr(target.targetType, 40) || 'general',
      targetId: clampStr(target.targetId, 160),
      targetLabel: clampStr(target.targetLabel, 160),
      detail: clampStr(target.detail, 300),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Audit logging is best-effort — a failed log write must never fail the admin action.
  }
}

export async function fetchAdminAuditLogFromFirestore(maxItems = 300): Promise<AdminAuditLogEntry[]> {
  const safeLimit = clampInt(maxItems, 1, 500, 300);
  let snap;
  try {
    snap = await getDocs(
      query(collection(db, 'adminAuditLog'), orderBy('createdAt', 'desc'), limit(safeLimit))
    );
  } catch {
    try {
      snap = await getDocs(query(collection(db, 'adminAuditLog'), limit(safeLimit)));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'adminAuditLog');
    }
  }
  return snap.docs
    .map((d) => mapAdminAuditLogDoc(d.id, d.data() as Record<string, unknown>))
    .sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  id: 'global',
  announcementEnabled: false,
  announcementTitle: '',
  announcementMessage: '',
  announcementTone: 'info',
  announcementCtaLabel: '',
  announcementCtaUrl: '',
  announcementVersion: 'v1',
  maintenanceMode: false,
  maintenanceTitle: 'LIDLFLIX is undergoing scheduled maintenance',
  maintenanceMessage:
    'We are upgrading our streaming servers and catalog experience. Playback will resume shortly.',
  maintenanceEta: '',
  holidayThemeEnabled: true,
  requireAccessKey: true,
  accessGateMessage: '',
  introEnabled: true,
  introVideoUrl: DEFAULT_INTRO_VIDEO_URL,
  introSkipAfterSeconds: DEFAULT_INTRO_SKIP_SECONDS,
  commentsEnabled: true,
  watchTogetherEnabled: true,
  referralsEnabled: true,
  bodyCamsEnabled: true,
  updatedAtMs: 0,
};

export function mapSiteConfigDoc(data: Record<string, unknown> | undefined): SiteConfig {
  if (!data) return { ...DEFAULT_SITE_CONFIG };
  const tone: AnnouncementTone =
    data.announcementTone === 'gold' || data.announcementTone === 'alert'
      ? data.announcementTone
      : 'info';
  const rawSkip = Number(data.introSkipAfterSeconds);
  const introSkipAfterSeconds = Number.isFinite(rawSkip)
    ? Math.max(0, Math.min(60, Math.round(rawSkip)))
    : DEFAULT_INTRO_SKIP_SECONDS;
  const savedIntroUrl = sanitizeIntroVideoUrlOrEmpty(data.introVideoUrl, 500);
  const introVideoUrl =
    !savedIntroUrl || isDefaultIntroVideoUrl(savedIntroUrl)
      ? DEFAULT_INTRO_VIDEO_URL
      : savedIntroUrl;
  const introEnabled =
    data.introEnabled === undefined || (data.introEnabled === false && !savedIntroUrl)
      ? true
      : Boolean(data.introEnabled);
  return {
    id: 'global',
    announcementEnabled: Boolean(data.announcementEnabled),
    announcementTitle: clampStr(data.announcementTitle, 100),
    announcementMessage: clampStr(data.announcementMessage, 500),
    announcementTone: tone,
    announcementCtaLabel: clampStr(data.announcementCtaLabel, 40),
    announcementCtaUrl: sanitizeCtaUrl(typeof data.announcementCtaUrl === 'string' ? data.announcementCtaUrl : ''),
    announcementVersion: clampStr(data.announcementVersion, 40) || 'v1',
    announcementStartsAtMs:
      typeof data.announcementStartsAtMs === 'number' &&
      Number.isFinite(data.announcementStartsAtMs) &&
      data.announcementStartsAtMs > 0
        ? data.announcementStartsAtMs
        : undefined,
    announcementEndsAtMs:
      typeof data.announcementEndsAtMs === 'number' &&
      Number.isFinite(data.announcementEndsAtMs) &&
      data.announcementEndsAtMs > 0
        ? data.announcementEndsAtMs
        : undefined,
    maintenanceMode: Boolean(data.maintenanceMode),
    maintenanceTitle:
      clampStr(data.maintenanceTitle, 120) || DEFAULT_SITE_CONFIG.maintenanceTitle,
    maintenanceMessage:
      clampStr(data.maintenanceMessage, 600) || DEFAULT_SITE_CONFIG.maintenanceMessage,
    maintenanceEta: clampStr(data.maintenanceEta, 80),
    maintenanceStartsAtMs: typeof data.maintenanceStartsAtMs === 'number' ? data.maintenanceStartsAtMs : undefined,
    maintenanceEndsAtMs: typeof data.maintenanceEndsAtMs === 'number' ? data.maintenanceEndsAtMs : undefined,
    holidayThemeEnabled: data.holidayThemeEnabled === undefined ? true : Boolean(data.holidayThemeEnabled),
    requireAccessKey: data.requireAccessKey === undefined ? true : Boolean(data.requireAccessKey),
    accessGateMessage: clampStr(data.accessGateMessage, 300),
    introEnabled,
    introVideoUrl,
    introSkipAfterSeconds,
    commentsEnabled: data.commentsEnabled === undefined ? true : Boolean(data.commentsEnabled),
    watchTogetherEnabled:
      data.watchTogetherEnabled === undefined ? true : Boolean(data.watchTogetherEnabled),
    referralsEnabled: data.referralsEnabled === undefined ? true : Boolean(data.referralsEnabled),
    bodyCamsEnabled: data.bodyCamsEnabled === undefined ? true : Boolean(data.bodyCamsEnabled),
    updatedAtMs: toMillis(data.updatedAt, 0),
  };
}

export const DEFAULT_LIVE_ROOM_CONFIG: LiveRoomConfig = {
  id: 'liveRoom',
  enabled: false,
  source: 'catalog',
  mediaType: 'movie',
  tmdbId: 0,
  customId: '',
  title: '',
  year: '',
  overview: '',
  posterUrl: '',
  backdropUrl: '',
  startsAtMs: 0,
  endsAtMs: undefined,
  updatedAtMs: 0,
};

export function mapLiveRoomDoc(data: Record<string, unknown> | undefined): LiveRoomConfig {
  if (!data) return { ...DEFAULT_LIVE_ROOM_CONFIG };
  const startsAtMs =
    typeof data.startsAtMs === 'number' && Number.isFinite(data.startsAtMs) && data.startsAtMs > 0
      ? Math.round(data.startsAtMs)
      : 0;
  const endsAtMs =
    typeof data.endsAtMs === 'number' && Number.isFinite(data.endsAtMs) && data.endsAtMs > 0
      ? Math.round(data.endsAtMs)
      : undefined;
  return {
    id: 'liveRoom',
    enabled: Boolean(data.enabled),
    source: data.source === 'custom' ? 'custom' : 'catalog',
    mediaType: data.mediaType === 'tv' ? 'tv' : 'movie',
    tmdbId: clampInt(data.tmdbId, 0, 10_000_000, 0),
    customId: clampStr(data.customId, 128),
    title: clampStr(data.title, 140),
    year: clampStr(data.year, 10),
    overview: clampStr(data.overview, 800),
    posterUrl: sanitizeCatalogMediaPathOrUrl(
      typeof data.posterUrl === 'string' ? data.posterUrl : ''
    ),
    backdropUrl: sanitizeCatalogMediaPathOrUrl(
      typeof data.backdropUrl === 'string' ? data.backdropUrl : ''
    ),
    startsAtMs,
    endsAtMs,
    updatedAtMs: toMillis(data.updatedAt, 0),
  };
}

export function checkIsSiteOwner(firebaseUser: User | null): boolean {
  if (!firebaseUser || !firebaseUser.emailVerified || isKeyAccountEmail(firebaseUser.email)) {
    return false;
  }
  return firebaseUser.email?.trim().toLowerCase() === ADMIN_BOOTSTRAP_EMAIL;
}

export async function checkIsFirebaseAdmin(firebaseUser: User | null): Promise<boolean> {
  if (!firebaseUser || !firebaseUser.emailVerified || isKeyAccountEmail(firebaseUser.email)) {
    return false;
  }
  if (checkIsSiteOwner(firebaseUser)) {
    return true;
  }
  try {
    const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
    return adminSnap.exists();
  } catch {
    return false;
  }
}

export async function fetchAdminUidsFromFirestore(): Promise<string[]> {
  if (!checkIsSiteOwner(auth.currentUser)) {
    return [];
  }
  try {
    const snap = await getDocs(query(collection(db, 'admins'), limit(100)));
    return snap.docs.map((d) => d.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admins');
  }
}

export async function grantAdminRoleInFirestore(uid: string): Promise<void> {
  if (!checkIsSiteOwner(auth.currentUser)) {
    throw new Error('Only the site owner can grant admin access.');
  }
  const cleanUid = uid.trim();
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanUid)) {
    throw new Error('Invalid user ID.');
  }
  try {
    await setDoc(doc(db, 'admins', cleanUid), {
      uid: cleanUid,
      grantedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `admins/${cleanUid}`);
  }
  void logAdminAudit('admin.grant', {
    targetType: 'admin',
    targetId: cleanUid,
    targetLabel: cleanUid,
    detail: 'Granted admin console access',
  });
}

export async function revokeAdminRoleInFirestore(uid: string): Promise<void> {
  if (!checkIsSiteOwner(auth.currentUser)) {
    throw new Error('Only the site owner can revoke admin access.');
  }
  const cleanUid = uid.trim();
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanUid)) {
    throw new Error('Invalid user ID.');
  }
  if (auth.currentUser?.uid === cleanUid) {
    throw new Error('You cannot remove admin access from your own owner account.');
  }
  try {
    await deleteDoc(doc(db, 'admins', cleanUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admins/${cleanUid}`);
  }
  void logAdminAudit('admin.revoke', {
    targetType: 'admin',
    targetId: cleanUid,
    targetLabel: cleanUid,
    detail: 'Revoked admin console access',
  });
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
  const uid = auth.currentUser?.uid || '';

  try {
    await setDoc(feedbackRef, {
      id,
      uid,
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
        uid: clampStr(data.uid, 128),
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
  void logAdminAudit('feedback.status', {
    targetType: 'feedback',
    targetId: id,
    detail: `Marked ${status}`,
  });

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  const data = (snap.data() || {}) as Record<string, unknown>;
  return {
    id,
    uid: clampStr(data.uid, 128),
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
  void logAdminAudit('feedback.delete', { targetType: 'feedback', targetId: id });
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

  void logAdminAudit('catalog.create', {
    targetType: 'catalog',
    targetId: id,
    targetLabel: `${mediaType === 'tv' ? 'TV' : 'Movie'} · ${title}`,
    detail: source === 'custom' ? 'Custom stream link published' : 'TMDB title added to catalog',
  });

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
  let label = id;
  try {
    const snap = await getDoc(doc(db, 'catalogItems', id));
    if (snap.exists()) {
      const data = snap.data() as Record<string, unknown>;
      label = clampStr(data.title, 140) || id;
    }
  } catch {
    // Label lookup is best-effort only
  }
  try {
    await deleteDoc(doc(db, 'catalogItems', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `catalogItems/${id}`);
  }
  void deleteCatalogLinkHealthFromFirestore(id);
  void logAdminAudit('catalog.delete', {
    targetType: 'catalog',
    targetId: id,
    targetLabel: label,
  });
}

export async function fetchTotalRegisteredUsersCount(): Promise<number> {
  try {
    const countSnap = await getCountFromServer(collection(db, 'users'));
    return countSnap.data().count;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function fetchAdminUsersFromFirestore(): Promise<AdminUserSummary[]> {
  let snap;
  try {
    snap = await getDocs(query(collection(db, 'users'), limit(500)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }

  return snap.docs
    .map((d) => {
      const data = d.data() as Record<string, unknown>;
      const day1Blessed = Boolean(data.day1Blessed);
      const winterBlessed = Boolean(data.winterBlessed);
      const lgbtqBlessed = Boolean(data.lgbtqBlessed);
      const activeTheme: AccountThemeId =
        lgbtqBlessed && data.activeTheme === 'lgbtq'
          ? 'lgbtq'
          : winterBlessed && data.activeTheme === 'winter'
            ? 'winter'
            : day1Blessed && data.activeTheme === 'day1'
              ? 'day1'
              : 'default';
      return {
        id: String(data.uid || d.id),
        username: clampStr(data.username, 24) || 'viewer',
        displayName: clampStr(data.displayName, 40) || 'Viewer',
        accountType: data.accountType === 'key' ? 'key' : 'standard',
        verified: Boolean(data.verified),
        suspended: Boolean(data.suspended),
        day1Blessed,
        winterBlessed,
        lgbtqBlessed,
        activeTheme,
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
  input: {
    displayName?: string;
    verified?: boolean;
    suspended?: boolean;
    day1Blessed?: boolean;
    winterBlessed?: boolean;
    lgbtqBlessed?: boolean;
    activeTheme?: AccountThemeId;
  }
): Promise<{
  id: string;
  username: string;
  displayName: string;
  verified: boolean;
  suspended: boolean;
  day1Blessed: boolean;
  winterBlessed: boolean;
  lgbtqBlessed: boolean;
  activeTheme: AccountThemeId;
}> {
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
  const nextSuspended =
    input.suspended !== undefined ? Boolean(input.suspended) : Boolean(currentData.suspended);
  const prevDay1Blessed = Boolean(currentData.day1Blessed);
  const nextDay1Blessed =
    input.day1Blessed !== undefined ? Boolean(input.day1Blessed) : prevDay1Blessed;
  const prevWinterBlessed = Boolean(currentData.winterBlessed);
  const nextWinterBlessed =
    input.winterBlessed !== undefined ? Boolean(input.winterBlessed) : prevWinterBlessed;
  const prevLgbtqBlessed = Boolean(currentData.lgbtqBlessed);
  const nextLgbtqBlessed =
    input.lgbtqBlessed !== undefined ? Boolean(input.lgbtqBlessed) : prevLgbtqBlessed;

  const resolveAllowedTheme = (candidate: unknown): AccountThemeId => {
    if (candidate === 'lgbtq' && nextLgbtqBlessed) return 'lgbtq';
    if (candidate === 'winter' && nextWinterBlessed) return 'winter';
    if (candidate === 'day1' && nextDay1Blessed) return 'day1';
    return 'default';
  };

  const nextActiveTheme: AccountThemeId =
    input.activeTheme !== undefined
      ? resolveAllowedTheme(input.activeTheme)
      : input.lgbtqBlessed === true && !prevLgbtqBlessed
        ? 'lgbtq'
        : input.winterBlessed === true && !prevWinterBlessed
          ? 'winter'
          : input.day1Blessed === true && !prevDay1Blessed
            ? 'day1'
            : resolveAllowedTheme(currentData.activeTheme);
  const nextBlessingSeen = Boolean(currentData.day1BlessingSeen);
  const safePhotoUrl = sanitizeAvatarUrl(
    typeof currentData.photoUrl === 'string' ? currentData.photoUrl : ''
  );
  const safeWatchlistCount = clampInt(currentData.watchlistCount, 0, 5000, 0);
  const safeHistoryCount = clampInt(currentData.historyCount, 0, 5000, 0);
  const hasCreatedTimestamp =
    currentData.createdAt &&
    typeof currentData.createdAt === 'object' &&
    'toMillis' in currentData.createdAt &&
    typeof (currentData.createdAt as Timestamp).toMillis === 'function';

  const nextAccountType = currentData.accountType === 'key' ? 'key' : 'standard';

  const batch = writeBatch(db);
  batch.set(userRef, {
    uid,
    username: safeUsername,
    displayName: nextDisplayName,
    photoUrl: safePhotoUrl,
    verified: nextVerified,
    accountType: nextAccountType,
    suspended: nextSuspended,
    day1Blessed: nextDay1Blessed,
    winterBlessed: nextWinterBlessed,
    lgbtqBlessed: nextLgbtqBlessed,
    activeTheme: nextActiveTheme,
    day1BlessingSeen: nextBlessingSeen,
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
    suspended: nextSuspended,
    day1Blessed: nextDay1Blessed,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }

  const changedKeys = Object.keys(input).filter(
    (key) => (input as Record<string, unknown>)[key] !== undefined
  );
  void logAdminAudit('user.update', {
    targetType: 'user',
    targetId: uid,
    targetLabel: `@${safeUsername}`,
    detail: changedKeys.length > 0 ? `Changed ${changedKeys.join(', ')}` : 'Saved account settings',
  });

  return {
    id: uid,
    username: safeUsername,
    displayName: nextDisplayName,
    verified: nextVerified,
    suspended: nextSuspended,
    day1Blessed: nextDay1Blessed,
    winterBlessed: nextWinterBlessed,
    lgbtqBlessed: nextLgbtqBlessed,
    activeTheme: nextActiveTheme,
  };
}

export async function deleteAdminUserFromFirestore(uid: string): Promise<void> {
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
  void logAdminAudit('user.delete', {
    targetType: 'user',
    targetId: uid,
    detail: 'Deleted account, watchlist and history',
  });
}

// ==========================================
// Site Config (Announcements & Maintenance)
// ==========================================

export async function fetchSiteConfigFromFirestore(): Promise<SiteConfig> {
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'global'));
    return snap.exists()
      ? mapSiteConfigDoc(snap.data() as Record<string, unknown>)
      : { ...DEFAULT_SITE_CONFIG };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'siteConfig/global');
  }
}

export async function saveSiteConfigInFirestore(
  input: Omit<SiteConfig, 'id' | 'updatedAtMs'>
): Promise<SiteConfig> {
  const startsAt =
    typeof input.maintenanceStartsAtMs === 'number' &&
    Number.isFinite(input.maintenanceStartsAtMs) &&
    input.maintenanceStartsAtMs > 0
      ? Math.round(input.maintenanceStartsAtMs)
      : null;
  const endsAt =
    typeof input.maintenanceEndsAtMs === 'number' &&
    Number.isFinite(input.maintenanceEndsAtMs) &&
    input.maintenanceEndsAtMs > 0
      ? Math.round(input.maintenanceEndsAtMs)
      : null;
  const announcementStartsAt =
    typeof input.announcementStartsAtMs === 'number' &&
    Number.isFinite(input.announcementStartsAtMs) &&
    input.announcementStartsAtMs > 0
      ? Math.round(input.announcementStartsAtMs)
      : null;
  const announcementEndsAt =
    typeof input.announcementEndsAtMs === 'number' &&
    Number.isFinite(input.announcementEndsAtMs) &&
    input.announcementEndsAtMs > 0
      ? Math.round(input.announcementEndsAtMs)
      : null;
  const commentsEnabled = input.commentsEnabled === undefined ? true : Boolean(input.commentsEnabled);
  const watchTogetherEnabled =
    input.watchTogetherEnabled === undefined ? true : Boolean(input.watchTogetherEnabled);
  const referralsEnabled =
    input.referralsEnabled === undefined ? true : Boolean(input.referralsEnabled);
  const bodyCamsEnabled =
    input.bodyCamsEnabled === undefined ? true : Boolean(input.bodyCamsEnabled);

  const payload = {
    id: 'global' as const,
    announcementEnabled: Boolean(input.announcementEnabled),
    announcementTitle: clampStr(input.announcementTitle, 100),
    announcementMessage: clampStr(input.announcementMessage, 500),
    announcementTone: (
      input.announcementTone === 'gold' || input.announcementTone === 'alert'
        ? input.announcementTone
        : 'info'
    ) as AnnouncementTone,
    announcementCtaLabel: clampStr(input.announcementCtaLabel, 40),
    announcementCtaUrl: sanitizeCtaUrl(input.announcementCtaUrl),
    announcementVersion: clampStr(input.announcementVersion, 40) || `v_${Date.now()}`,
    announcementStartsAtMs: announcementStartsAt,
    announcementEndsAtMs: announcementEndsAt,
    maintenanceMode: Boolean(input.maintenanceMode),
    maintenanceTitle:
      clampStr(input.maintenanceTitle, 120) || DEFAULT_SITE_CONFIG.maintenanceTitle,
    maintenanceMessage:
      clampStr(input.maintenanceMessage, 600) || DEFAULT_SITE_CONFIG.maintenanceMessage,
    maintenanceEta: clampStr(input.maintenanceEta, 80),
    maintenanceStartsAtMs: startsAt,
    maintenanceEndsAtMs: endsAt,
    holidayThemeEnabled:
      input.holidayThemeEnabled === undefined ? true : Boolean(input.holidayThemeEnabled),
    requireAccessKey:
      input.requireAccessKey === undefined ? true : Boolean(input.requireAccessKey),
    accessGateMessage: clampStr(input.accessGateMessage, 300),
    introEnabled: input.introEnabled === undefined ? true : Boolean(input.introEnabled),
    introVideoUrl: sanitizeIntroVideoUrlOrEmpty(input.introVideoUrl, 500),
    introSkipAfterSeconds: Number.isFinite(Number(input.introSkipAfterSeconds))
      ? Math.max(0, Math.min(60, Math.round(Number(input.introSkipAfterSeconds))))
      : DEFAULT_INTRO_SKIP_SECONDS,
    commentsEnabled,
    watchTogetherEnabled,
    referralsEnabled,
    bodyCamsEnabled,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'siteConfig', 'global'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'siteConfig/global');
  }

  void logAdminAudit('site.update', {
    targetType: 'site',
    targetId: 'global',
    targetLabel: 'Global site configuration',
    detail: `Announcement ${payload.announcementEnabled ? 'on' : 'off'} · Maintenance ${payload.maintenanceMode ? 'on' : 'off'} · Flags c:${commentsEnabled ? 'on' : 'off'} wt:${watchTogetherEnabled ? 'on' : 'off'} ref:${referralsEnabled ? 'on' : 'off'} bc:${bodyCamsEnabled ? 'on' : 'off'}`,
  });

  return {
    ...payload,
    announcementStartsAtMs: announcementStartsAt ?? undefined,
    announcementEndsAtMs: announcementEndsAt ?? undefined,
    maintenanceStartsAtMs: startsAt ?? undefined,
    maintenanceEndsAtMs: endsAt ?? undefined,
    updatedAtMs: Date.now(),
  };
}

// ==========================================
// Live Public Movie Room
// ==========================================

export async function fetchLiveRoomFromFirestore(): Promise<LiveRoomConfig> {
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'liveRoom'));
    return snap.exists()
      ? mapLiveRoomDoc(snap.data() as Record<string, unknown>)
      : { ...DEFAULT_LIVE_ROOM_CONFIG };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'siteConfig/liveRoom');
  }
}

export async function saveLiveRoomInFirestore(
  input: Omit<LiveRoomConfig, 'id' | 'updatedAtMs'>
): Promise<LiveRoomConfig> {
  const source: LiveRoomConfig['source'] = input.source === 'custom' ? 'custom' : 'catalog';
  const mediaType: LiveRoomConfig['mediaType'] = input.mediaType === 'tv' ? 'tv' : 'movie';
  const title = clampStr(input.title, 140);
  const customId = clampStr(input.customId, 128);
  const tmdbId = clampInt(input.tmdbId, 0, 10_000_000, 0);
  const startsAtMs =
    typeof input.startsAtMs === 'number' && Number.isFinite(input.startsAtMs) && input.startsAtMs > 0
      ? Math.round(input.startsAtMs)
      : 0;
  const endsAtMs =
    typeof input.endsAtMs === 'number' && Number.isFinite(input.endsAtMs) && input.endsAtMs > 0
      ? Math.round(input.endsAtMs)
      : null;
  const enabled = Boolean(input.enabled);

  if (enabled) {
    if (!title) throw new Error('Choose a movie for the live room first.');
    if (source === 'catalog') {
      if (tmdbId < 1) throw new Error('Choose a TMDB movie for the live room.');
    } else if (!customId) {
      throw new Error('Choose a custom stream for the live room.');
    }
    if (!(startsAtMs > 0)) throw new Error('Set a start date and time for the live room.');
    if (endsAtMs !== null && endsAtMs <= startsAtMs) {
      throw new Error('End time must be after the start time.');
    }
  }

  const payload = {
    id: 'liveRoom' as const,
    enabled,
    source,
    mediaType,
    tmdbId: source === 'catalog' ? tmdbId : 0,
    customId: source === 'custom' ? customId : '',
    title,
    year: clampStr(input.year, 10),
    overview: clampStr(input.overview, 800),
    posterUrl: sanitizeCatalogMediaPathOrUrl(input.posterUrl),
    backdropUrl: sanitizeCatalogMediaPathOrUrl(input.backdropUrl),
    startsAtMs,
    endsAtMs,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'siteConfig', 'liveRoom'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'siteConfig/liveRoom');
  }

  void logAdminAudit('liveRoom.update', {
    targetType: 'site',
    targetId: 'liveRoom',
    targetLabel: 'Live public movie room',
    detail: `${enabled ? 'Scheduled' : 'Off'} · ${title || 'No movie'} · start ${startsAtMs ? new Date(startsAtMs).toISOString() : '—'}`,
  });

  return {
    ...payload,
    endsAtMs: endsAtMs ?? undefined,
    updatedAtMs: Date.now(),
  };
}

// ==========================================
// Live Channels (24/7 rooms & scheduled playlists)
// ==========================================

const LIVE_CHANNEL_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const MAX_LIVE_CHANNEL_ITEMS = 60;

function sanitizeLiveChannelItem(raw: unknown, index: number): LiveChannelItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  const source: LiveRoomSource = data.source === 'custom' ? 'custom' : 'catalog';
  const mediaType: AdminMediaType = data.mediaType === 'tv' ? 'tv' : 'movie';
  const tmdbId = clampInt(data.tmdbId, 0, 10_000_000, 0);
  const customId = clampStr(data.customId, 128);
  const title = clampStr(data.title, 140);
  if (!title) return null;
  if (source === 'catalog' && tmdbId < 1) return null;
  if (source === 'custom' && !LIVE_CHANNEL_ID_REGEX.test(customId)) return null;
  const rawId = clampStr(data.id, 80);
  return {
    id: LIVE_CHANNEL_ID_REGEX.test(rawId) ? rawId : `item_${index + 1}`,
    source,
    mediaType,
    tmdbId: source === 'catalog' ? tmdbId : 0,
    customId: source === 'custom' ? customId : '',
    title,
    year: clampStr(data.year, 10),
    overview: clampStr(data.overview, 800),
    posterUrl: sanitizeCatalogMediaPathOrUrl(
      typeof data.posterUrl === 'string' ? data.posterUrl : ''
    ),
    backdropUrl: sanitizeCatalogMediaPathOrUrl(
      typeof data.backdropUrl === 'string' ? data.backdropUrl : ''
    ),
    seasonNumber: clampInt(data.seasonNumber, 1, 200, 1),
    episodeNumber: clampInt(data.episodeNumber, 1, 2000, 1),
    durationMinutes: clampInt(data.durationMinutes, 1, 1440, mediaType === 'tv' ? 45 : 110),
  };
}

export function mapLiveChannelDoc(
  id: string,
  data: Record<string, unknown> | undefined
): LiveChannel | null {
  if (!data || !LIVE_CHANNEL_ID_REGEX.test(id)) return null;
  const name = clampStr(data.name, 80);
  if (!name) return null;
  const items: LiveChannelItem[] = [];
  if (Array.isArray(data.items)) {
    data.items.slice(0, MAX_LIVE_CHANNEL_ITEMS).forEach((raw, index) => {
      const item = sanitizeLiveChannelItem(raw, index);
      if (item) items.push(item);
    });
  }
  const startsAtMs =
    typeof data.startsAtMs === 'number' && Number.isFinite(data.startsAtMs) && data.startsAtMs > 0
      ? Math.round(data.startsAtMs)
      : 0;
  const endsAtMs =
    typeof data.endsAtMs === 'number' && Number.isFinite(data.endsAtMs) && data.endsAtMs > 0
      ? Math.round(data.endsAtMs)
      : undefined;
  return {
    id,
    name,
    tagline: clampStr(data.tagline, 160),
    kind: data.kind === 'scheduled' ? 'scheduled' : 'alwaysOn',
    enabled: Boolean(data.enabled),
    items,
    startsAtMs,
    endsAtMs,
    sortOrder: clampInt(data.sortOrder, 0, 9999, 0),
    updatedAtMs: toMillis(data.updatedAt, 0),
  };
}

export async function saveLiveChannelInFirestore(
  input: Omit<LiveChannel, 'updatedAtMs' | 'isDefault' | 'bodyCamFilter'>
): Promise<LiveChannel> {
  const rawId = (input.id || '').trim();
  const id =
    rawId.length <= 128 && LIVE_CHANNEL_ID_REGEX.test(rawId)
      ? rawId
      : `channel_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const name = clampStr(input.name, 80);
  if (!name) throw new Error('Give the live channel a name first.');
  const kind: LiveChannel['kind'] = input.kind === 'scheduled' ? 'scheduled' : 'alwaysOn';
  const enabled = Boolean(input.enabled);
  const items: LiveChannelItem[] = [];
  const seenIds = new Set<string>();
  const rawItems = Array.isArray(input.items) ? input.items.slice(0, MAX_LIVE_CHANNEL_ITEMS) : [];
  for (let i = 0; i < rawItems.length; i++) {
    const item = sanitizeLiveChannelItem(rawItems[i], i);
    if (!item) {
      throw new Error('One of the playlist titles is missing a valid TMDB match or custom stream.');
    }
    let itemId = item.id;
    let suffix = i + 1;
    while (seenIds.has(itemId)) {
      itemId = `${item.id}_${suffix}`;
      suffix += 1;
    }
    seenIds.add(itemId);
    items.push({ ...item, id: itemId });
  }
  const startsAtMs =
    typeof input.startsAtMs === 'number' && Number.isFinite(input.startsAtMs) && input.startsAtMs > 0
      ? Math.round(input.startsAtMs)
      : 0;
  const endsAtMs =
    kind === 'scheduled' &&
    typeof input.endsAtMs === 'number' &&
    Number.isFinite(input.endsAtMs) &&
    input.endsAtMs > 0
      ? Math.round(input.endsAtMs)
      : null;

  if (enabled) {
    if (items.length === 0) {
      throw new Error('Add at least one movie or show to the channel playlist first.');
    }
    if (kind === 'scheduled') {
      if (!(startsAtMs > 0)) throw new Error('Set a start date and time for the scheduled channel.');
      if (endsAtMs !== null && endsAtMs <= startsAtMs) {
        throw new Error('End time must be after the start time.');
      }
    }
  }

  const sortOrder = clampInt(input.sortOrder, 0, 9999, 0);
  const tagline = clampStr(input.tagline, 160);
  const payload = {
    id,
    name,
    tagline,
    kind,
    enabled,
    items,
    startsAtMs,
    endsAtMs,
    sortOrder,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'liveChannels', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `liveChannels/${id}`);
  }

  void logAdminAudit('liveChannel.update', {
    targetType: 'site',
    targetId: id,
    targetLabel: `Live channel: ${name}`,
    detail: `${enabled ? 'On air' : 'Off'} · ${kind === 'scheduled' ? 'Scheduled' : '24/7'} · ${items.length} title${items.length === 1 ? '' : 's'}`,
  });

  return {
    id,
    name,
    tagline,
    kind,
    enabled,
    items,
    startsAtMs,
    endsAtMs: endsAtMs ?? undefined,
    sortOrder,
    updatedAtMs: Date.now(),
  };
}

export async function deleteLiveChannelFromFirestore(channelId: string): Promise<void> {
  const id = channelId.trim();
  if (!LIVE_CHANNEL_ID_REGEX.test(id)) throw new Error('Invalid live channel id.');
  try {
    await deleteDoc(doc(db, 'liveChannels', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `liveChannels/${id}`);
  }
  void logAdminAudit('liveChannel.delete', {
    targetType: 'site',
    targetId: id,
    targetLabel: `Live channel ${id}`,
    detail: 'Deleted live channel',
  });
}

// ==========================================
// Movie Marathons (custom film marathons)
// ==========================================

const MARATHON_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const MAX_MARATHON_FILMS = 100;

function sanitizeMarathonFilm(raw: unknown): MarathonFilm | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  const tmdbId = clampInt(data.tmdbId, 1, 10_000_000, 0);
  const title = clampStr(data.title, 140);
  if (tmdbId < 1 || !title) return null;
  return {
    tmdbId,
    title,
    year: clampStr(data.year, 10),
    overview: clampStr(data.overview, 800),
    posterUrl: sanitizeCatalogMediaPathOrUrl(
      typeof data.posterUrl === 'string' ? data.posterUrl : ''
    ),
    backdropUrl: sanitizeCatalogMediaPathOrUrl(
      typeof data.backdropUrl === 'string' ? data.backdropUrl : ''
    ),
    runtimeMinutes: clampInt(data.runtimeMinutes, 0, 600, 0),
    releaseDate: clampStr(data.releaseDate, 20),
  };
}

export function mapMarathonDoc(
  id: string,
  data: Record<string, unknown> | undefined
): MovieMarathon | null {
  if (!data || !MARATHON_ID_REGEX.test(id)) return null;
  const name = clampStr(data.name, 80);
  if (!name) return null;
  const films: MarathonFilm[] = [];
  const seen = new Set<number>();
  if (Array.isArray(data.films)) {
    data.films.slice(0, MAX_MARATHON_FILMS).forEach((raw) => {
      const film = sanitizeMarathonFilm(raw);
      if (film && !seen.has(film.tmdbId)) {
        seen.add(film.tmdbId);
        films.push(film);
      }
    });
  }
  return {
    id,
    name,
    description: clampStr(data.description, 300),
    films,
    enabled: Boolean(data.enabled),
    sortOrder: clampInt(data.sortOrder, 0, 9999, 0),
    updatedAtMs: toMillis(data.updatedAt, 0),
  };
}

export async function saveMarathonInFirestore(
  input: Omit<MovieMarathon, 'updatedAtMs' | 'isDefault'>
): Promise<MovieMarathon> {
  const rawId = (input.id || '').trim();
  const id =
    rawId.length <= 128 && MARATHON_ID_REGEX.test(rawId)
      ? rawId
      : `marathon_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const name = clampStr(input.name, 80);
  if (!name) throw new Error('Give the movie marathon a name first.');
  const enabled = Boolean(input.enabled);
  const films: MarathonFilm[] = [];
  const seen = new Set<number>();
  const rawFilms = Array.isArray(input.films) ? input.films.slice(0, MAX_MARATHON_FILMS) : [];
  for (const raw of rawFilms) {
    const film = sanitizeMarathonFilm(raw);
    if (!film) throw new Error('One of the marathon films is missing a valid TMDB match.');
    if (seen.has(film.tmdbId)) continue;
    seen.add(film.tmdbId);
    films.push(film);
  }
  if (enabled && films.length === 0) {
    throw new Error('Add at least one film to the marathon first.');
  }
  const payload = {
    id,
    name,
    description: clampStr(input.description, 300),
    films,
    enabled,
    sortOrder: clampInt(input.sortOrder, 0, 9999, 0),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'marathons', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `marathons/${id}`);
  }

  void logAdminAudit('marathon.update', {
    targetType: 'site',
    targetId: id,
    targetLabel: `Movie marathon: ${name}`,
    detail: `${enabled ? 'Published' : 'Hidden'} · ${films.length} film${films.length === 1 ? '' : 's'}`,
  });

  return {
    id,
    name,
    description: payload.description,
    films,
    enabled,
    sortOrder: payload.sortOrder,
    updatedAtMs: Date.now(),
  };
}

export async function deleteMarathonFromFirestore(marathonId: string): Promise<void> {
  const id = marathonId.trim();
  if (!MARATHON_ID_REGEX.test(id)) throw new Error('Invalid marathon id.');
  try {
    await deleteDoc(doc(db, 'marathons', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `marathons/${id}`);
  }
  void logAdminAudit('marathon.delete', {
    targetType: 'site',
    targetId: id,
    targetLabel: `Movie marathon ${id}`,
    detail: 'Deleted movie marathon',
  });
}

// ==========================================
// Maintenance Email Signups
// ==========================================

export async function submitMaintenanceSignupToFirestore(
  rawEmail: string
): Promise<{ ok: boolean; id: string; email: string }> {
  const cleanEmail = rawEmail.trim().toLowerCase().slice(0, 120);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  const ref = doc(collection(db, 'maintenanceSignups'));
  const id = ref.id;
  try {
    await setDoc(ref, {
      id,
      email: cleanEmail,
      status: 'pending',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `maintenanceSignups/${id}`);
  }
  return { ok: true, id, email: cleanEmail };
}

export async function fetchMaintenanceSignupsFromFirestore(): Promise<MaintenanceSignupItem[]> {
  let snap;
  try {
    snap = await getDocs(
      query(
        collection(db, 'maintenanceSignups'),
        orderBy('createdAt', 'desc'),
        limit(200)
      )
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'maintenanceSignups');
  }

  return snap.docs.map((d) => {
    const data = d.data() as Record<string, unknown>;
    const status: MaintenanceSignupStatus =
      data.status === 'notified' ? 'notified' : 'pending';
    return {
      id: typeof data.id === 'string' ? data.id : d.id,
      email: clampStr(data.email, 120),
      status,
      createdAtMs: toMillis(data.createdAt),
    };
  });
}

export async function updateMaintenanceSignupStatusInFirestore(
  id: string,
  status: MaintenanceSignupStatus
): Promise<void> {
  try {
    await updateDoc(doc(db, 'maintenanceSignups', id), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `maintenanceSignups/${id}`);
  }
  void logAdminAudit('maintenance.signup_status', {
    targetType: 'maintenance',
    targetId: id,
    detail: `Marked ${status}`,
  });
}

export async function deleteMaintenanceSignupFromFirestore(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'maintenanceSignups', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `maintenanceSignups/${id}`);
  }
  void logAdminAudit('maintenance.signup_delete', {
    targetType: 'maintenance',
    targetId: id,
  });
}

// ==========================================
// Homepage Featured Films
// ==========================================

export async function fetchFeaturedFilmsFromFirestore(): Promise<FeaturedFilmItem[]> {
  let snap;
  try {
    snap = await getDocs(
      query(
        collection(db, 'featuredFilms'),
        where('mediaType', 'in', ['movie', 'tv']),
        limit(50)
      )
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'featuredFilms');
  }

  return snap.docs
    .map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: String(data.id || d.id),
        mediaType: (data.mediaType === 'tv' ? 'tv' : 'movie') as AdminMediaType,
        tmdbId: clampInt(data.tmdbId, 0, 999999999, 0),
        customId: clampStr(data.customId, 128),
        title: clampStr(data.title, 140) || 'Untitled',
        year: clampStr(data.year, 10),
        overview: clampStr(data.overview, 800),
        posterUrl: clampStr(data.posterUrl, 500),
        backdropUrl: clampStr(data.backdropUrl, 500),
        voteAverage: clampNum(data.voteAverage, 0, 10, 0),
        spotlight: Boolean(data.spotlight),
        order: clampInt(data.order, 0, 1000, 0),
        createdAtMs: toMillis(data.createdAt),
      } satisfies FeaturedFilmItem;
    })
    .sort((a, b) => {
      if (a.spotlight !== b.spotlight) return a.spotlight ? -1 : 1;
      if (a.order !== b.order) return a.order - b.order;
      return b.createdAtMs - a.createdAtMs;
    });
}

export async function addFeaturedFilmInFirestore(input: {
  mediaType: AdminMediaType;
  tmdbId: number;
  customId?: string;
  title: string;
  year: string;
  overview: string;
  posterUrl: string;
  backdropUrl: string;
  voteAverage: number;
  spotlight?: boolean;
  order?: number;
}): Promise<FeaturedFilmItem> {
  const safeCustomId = (input.customId || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const safeTmdbId = safeCustomId ? 0 : clampInt(input.tmdbId, 1, 999999999, 1);
  const id = safeCustomId ? `custom_${safeCustomId}` : `${input.mediaType}_${safeTmdbId}`;
  const mediaType: AdminMediaType = input.mediaType === 'tv' ? 'tv' : 'movie';
  const posterUrl = sanitizeCatalogMediaPathOrUrl(input.posterUrl);
  const backdropUrl = sanitizeCatalogMediaPathOrUrl(input.backdropUrl) || posterUrl;
  const title = clampStr(input.title, 140) || 'Untitled';
  const year = clampStr(input.year, 10);
  const overview = clampStr(input.overview, 800);
  const voteAverage = clampNum(input.voteAverage, 0, 10, 0);
  const spotlight = input.spotlight !== undefined ? Boolean(input.spotlight) : true;
  const order = clampInt(input.order, 0, 1000, 0);

  const ref = doc(db, 'featuredFilms', id);
  let isUpdate = false;
  try {
    const existing = await getDoc(ref);
    isUpdate = existing.exists();
    await setDoc(ref, {
      id,
      mediaType,
      tmdbId: safeTmdbId,
      customId: safeCustomId,
      title,
      year,
      overview,
      posterUrl,
      backdropUrl,
      voteAverage,
      spotlight,
      order,
      createdAt: existing.exists() ? existing.data().createdAt : serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `featuredFilms/${id}`);
  }

  void logAdminAudit(isUpdate ? 'featured.update' : 'featured.create', {
    targetType: 'featured',
    targetId: id,
    targetLabel: title,
    detail: spotlight ? 'Spotlight hero item' : 'Featured rail item',
  });

  return {
    id,
    mediaType,
    tmdbId: safeTmdbId,
    customId: safeCustomId,
    title,
    year,
    overview,
    posterUrl,
    backdropUrl,
    voteAverage,
    spotlight,
    order,
    createdAtMs: Date.now(),
  };
}

export async function updateFeaturedFilmInFirestore(
  item: FeaturedFilmItem,
  patch: { spotlight?: boolean; order?: number }
): Promise<FeaturedFilmItem> {
  const ref = doc(db, 'featuredFilms', item.id);
  const nextSpotlight = patch.spotlight !== undefined ? patch.spotlight : item.spotlight;
  const nextOrder = patch.order !== undefined ? clampInt(patch.order, 0, 1000, item.order) : item.order;

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      throw new Error('Featured item not found.');
    }
    const existing = snap.data();
    await setDoc(ref, {
      id: item.id,
      mediaType: item.mediaType,
      tmdbId: item.tmdbId,
      customId: item.customId,
      title: item.title,
      year: item.year,
      overview: item.overview,
      posterUrl: sanitizeCatalogMediaPathOrUrl(item.posterUrl),
      backdropUrl: sanitizeCatalogMediaPathOrUrl(item.backdropUrl),
      voteAverage: item.voteAverage,
      spotlight: nextSpotlight,
      order: nextOrder,
      createdAt: existing.createdAt,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `featuredFilms/${item.id}`);
  }

  void logAdminAudit('featured.update', {
    targetType: 'featured',
    targetId: item.id,
    targetLabel: item.title,
    detail: `spotlight:${nextSpotlight ? 'yes' : 'no'} order:${nextOrder}`,
  });

  return {
    ...item,
    spotlight: nextSpotlight,
    order: nextOrder,
  };
}

export async function deleteFeaturedFilmFromFirestore(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'featuredFilms', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `featuredFilms/${id}`);
  }
  void logAdminAudit('featured.delete', { targetType: 'featured', targetId: id });
}

// ==========================================
// Failed Stream Reports
// ==========================================

export async function submitStreamReportToFirestore(input: {
  mediaType: AdminMediaType;
  tmdbId?: number;
  customId?: string;
  title: string;
  seasonNumber?: number;
  episodeNumber?: number;
  serverId?: string;
  errorSummary: string;
  details: string;
  reporterName?: string;
}): Promise<StreamReportItem> {
  const reportRef = doc(collection(db, 'streamReports'));
  const id = reportRef.id;
  const currentUid = auth.currentUser?.uid || '';
  const cleanCustomId = (input.customId || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const cleanTmdbId = cleanCustomId ? 0 : clampInt(input.tmdbId, 0, 999999999, 0);
  const mediaType: AdminMediaType = input.mediaType === 'tv' ? 'tv' : 'movie';
  const title = clampStr(input.title, 200) || 'Untitled';
  const seasonNumber = mediaType === 'tv' ? clampInt(input.seasonNumber, 0, 200, 0) : 0;
  const episodeNumber = mediaType === 'tv' ? clampInt(input.episodeNumber, 0, 2000, 0) : 0;
  const serverId = clampStr(input.serverId, 60) || 'auto';
  const errorSummary = clampStr(input.errorSummary, 200) || 'Stream failed to load';
  const details = clampStr(input.details, 1000);
  const reporterName =
    clampStr(input.reporterName, 80) ||
    clampStr(auth.currentUser?.displayName, 80) ||
    'Viewer';

  try {
    await setDoc(reportRef, {
      id,
      mediaType,
      tmdbId: cleanTmdbId,
      customId: cleanCustomId,
      title,
      seasonNumber,
      episodeNumber,
      serverId,
      errorSummary,
      details,
      reporterUid: currentUid,
      reporterName,
      status: 'open',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `streamReports/${id}`);
  }

  return {
    id,
    mediaType,
    tmdbId: cleanTmdbId,
    customId: cleanCustomId,
    title,
    seasonNumber,
    episodeNumber,
    serverId,
    errorSummary,
    details,
    reporterUid: currentUid,
    reporterName,
    status: 'open',
    createdAtMs: Date.now(),
  };
}

export async function fetchStreamReportsFromFirestore(): Promise<StreamReportItem[]> {
  let snap;
  try {
    snap = await getDocs(query(collection(db, 'streamReports'), limit(300)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'streamReports');
  }

  return snap.docs
    .map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: String(data.id || d.id),
        mediaType: (data.mediaType === 'tv' ? 'tv' : 'movie') as AdminMediaType,
        tmdbId: clampInt(data.tmdbId, 0, 999999999, 0),
        customId: clampStr(data.customId, 128),
        title: clampStr(data.title, 200) || 'Untitled',
        seasonNumber: clampInt(data.seasonNumber, 0, 200, 0),
        episodeNumber: clampInt(data.episodeNumber, 0, 2000, 0),
        serverId: clampStr(data.serverId, 60) || 'auto',
        errorSummary: clampStr(data.errorSummary, 200) || 'Playback error',
        details: clampStr(data.details, 1000),
        reporterUid: clampStr(data.reporterUid, 128),
        reporterName: clampStr(data.reporterName, 80) || 'Viewer',
        status: (data.status === 'resolved' ? 'resolved' : 'open') as StreamReportStatus,
        createdAtMs: toMillis(data.createdAt),
      } satisfies StreamReportItem;
    })
    .sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export async function updateStreamReportStatusInFirestore(
  id: string,
  status: StreamReportStatus
): Promise<StreamReportStatus> {
  try {
    await updateDoc(doc(db, 'streamReports', id), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `streamReports/${id}`);
  }
  void logAdminAudit('report.status', {
    targetType: 'report',
    targetId: id,
    detail: `Marked ${status}`,
  });
  return status;
}

export async function deleteStreamReportFromFirestore(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'streamReports', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `streamReports/${id}`);
  }
  void logAdminAudit('report.delete', { targetType: 'report', targetId: id });
}

// ==========================================
// Watch Analytics (Most Watched Films & Popular TV Shows)
// ==========================================

export async function recordMediaWatchInFirestore(input: {
  mediaType: AdminMediaType;
  tmdbId?: number;
  customId?: string;
  title: string;
  posterPath?: string | null;
  backdropPath?: string | null;
  releaseYear?: string;
  voteAverage?: number;
}): Promise<void> {
  const cleanCustomId = (input.customId || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const cleanTmdbId = cleanCustomId ? 0 : clampInt(input.tmdbId, 0, 999999999, 0);
  if (!cleanCustomId && cleanTmdbId < 1) return;

  const mediaType: AdminMediaType = input.mediaType === 'tv' ? 'tv' : 'movie';
  const statId = cleanCustomId
    ? (cleanCustomId.startsWith('custom_') ? cleanCustomId : `custom_${cleanCustomId}`)
    : `${mediaType}_${cleanTmdbId}`;
  const ref = doc(db, 'mediaStats', statId);
  const safePoster = sanitizeCatalogMediaPathOrUrl(input.posterPath || '');
  const safeBackdrop = sanitizeCatalogMediaPathOrUrl(input.backdropPath || '');
  const title = clampStr(input.title, 200) || 'Untitled';
  const releaseYear = clampStr(input.releaseYear, 10);
  const voteAverage = clampNum(input.voteAverage, 0, 10, 0);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        tx.set(ref, {
          id: statId,
          mediaType,
          tmdbId: cleanTmdbId,
          customId: cleanCustomId,
          title,
          posterPath: safePoster,
          backdropPath: safeBackdrop,
          releaseYear,
          voteAverage,
          watchCount: 1,
          lastWatchedAt: serverTimestamp(),
        });
      } else {
        tx.update(ref, {
          title,
          posterPath: safePoster || snap.data().posterPath || '',
          backdropPath: safeBackdrop || snap.data().backdropPath || '',
          releaseYear: releaseYear || snap.data().releaseYear || '',
          voteAverage,
          watchCount: increment(1),
          lastWatchedAt: serverTimestamp(),
        });
      }
    });
  } catch {
    // Analytics recording should remain non-blocking for video playback
  }
}

export async function fetchTopWatchedMediaFromFirestore(
  mediaType: AdminMediaType,
  maxItems = 12
): Promise<MediaWatchStatItem[]> {
  let snap;
  try {
    snap = await getDocs(
      query(
        collection(db, 'mediaStats'),
        where('mediaType', '==', mediaType),
        orderBy('watchCount', 'desc'),
        limit(maxItems)
      )
    );
  } catch {
    // Fallback without composite index if still building
    try {
      const fallbackSnap = await getDocs(
        query(collection(db, 'mediaStats'), where('mediaType', '==', mediaType), limit(150))
      );
      return fallbackSnap.docs
        .map((d) => mapMediaStatDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.watchCount - a.watchCount)
        .slice(0, maxItems);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'mediaStats');
    }
  }

  return snap.docs.map((d) => mapMediaStatDoc(d.id, d.data() as Record<string, unknown>));
}

function mapMediaStatDoc(id: string, data: Record<string, unknown>): MediaWatchStatItem {
  return {
    id: String(data.id || id),
    mediaType: (data.mediaType === 'tv' ? 'tv' : 'movie') as AdminMediaType,
    tmdbId: clampInt(data.tmdbId, 0, 999999999, 0),
    customId: clampStr(data.customId, 128),
    title: clampStr(data.title, 200) || 'Untitled',
    posterPath: clampStr(data.posterPath, 500),
    backdropPath: clampStr(data.backdropPath, 500),
    releaseYear: clampStr(data.releaseYear, 10),
    voteAverage: clampNum(data.voteAverage, 0, 10, 0),
    watchCount: clampInt(data.watchCount, 0, 100000000, 0),
    lastWatchedAtMs: toMillis(data.lastWatchedAt),
  };
}

// ==========================================
// Live Telemetry & Watch Together Control (Server API)
// ==========================================

export async function fetchAdminLiveTelemetry(): Promise<AdminLiveTelemetryResponse> {
  const current = auth.currentUser;
  if (!current) {
    throw new Error('Admin sign-in required.');
  }
  const token = await current.getIdToken();
  const base = resolveApiBase();
  const res = await fetch(`${base}/api/admin/live-telemetry`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || `Failed to load live telemetry (${res.status}).`);
  }
  return (await res.json()) as AdminLiveTelemetryResponse;
}

export async function closeWatchPartyRoomAdmin(code: string): Promise<void> {
  const current = auth.currentUser;
  if (!current) {
    throw new Error('Admin sign-in required.');
  }
  const token = await current.getIdToken();
  const base = resolveApiBase();
  const res = await fetch(`${base}/api/admin/watch-party/${encodeURIComponent(code)}/close`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || `Could not close Watch Together room (${res.status}).`);
  }
  void logAdminAudit('party.close', {
    targetType: 'party',
    targetId: code,
    targetLabel: `Watch Together room ${code}`,
  });
}

export function sendPresenceHeartbeat(payload: {
  sessionId: string;
  displayName: string;
  isAuthenticated: boolean;
  view: string;
  watchingTitle?: string;
  mediaType?: '' | 'movie' | 'tv';
  tmdbId?: number;
  customId?: string;
  partyCode?: string;
}): void {
  const base = resolveApiBase();
  void fetch(`${base}/api/presence/heartbeat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => {
    // Non-fatal
  });
}

export function sendPresenceLeave(sessionId: string): void {
  const base = resolveApiBase();
  const body = JSON.stringify({ sessionId });
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' });
      navigator.sendBeacon(`${base}/api/presence/leave`, blob);
      return;
    }
  } catch {
    // Fall back to fetch
  }
  void fetch(`${base}/api/presence/leave`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    keepalive: true,
  }).catch(() => {
    // Non-fatal
  });
}

// ==========================================
// CodeSpecters Backup Player Overrides
// ==========================================

export function mapBackupPlayerOverrideDoc(
  id: string,
  data: Record<string, unknown>
): BackupPlayerOverride {
  const mediaType: AdminMediaType = data.mediaType === 'tv' ? 'tv' : 'movie';
  const tmdbId = clampInt(data.tmdbId, 1, 999999999, 1);
  const seasonNumber = mediaType === 'tv' ? clampInt(data.seasonNumber, 1, 200, 1) : 0;
  const episodeNumber = mediaType === 'tv' ? clampInt(data.episodeNumber, 0, 2000, 0) : 0;
  return {
    id: typeof data.id === 'string' && data.id ? data.id : id,
    mediaType,
    tmdbId,
    seasonNumber,
    episodeNumber,
    title: clampStr(data.title, 200) || 'Untitled',
    posterPath: clampStr(data.posterPath, 500),
    enabled: Boolean(data.enabled),
    note: clampStr(data.note, 240),
    updatedAtMs: toMillis(data.updatedAt, 0),
  };
}

export async function saveBackupPlayerOverrideInFirestore(input: {
  mediaType: AdminMediaType;
  tmdbId: number;
  seasonNumber?: number;
  episodeNumber?: number;
  title: string;
  posterPath?: string;
  enabled: boolean;
  note?: string;
}): Promise<BackupPlayerOverride> {
  const mediaType: AdminMediaType = input.mediaType === 'tv' ? 'tv' : 'movie';
  const tmdbId = clampInt(input.tmdbId, 1, 999999999, 1);
  const seasonNumber = mediaType === 'tv' ? clampInt(input.seasonNumber, 1, 200, 1) : 0;
  const episodeNumber = mediaType === 'tv' ? clampInt(input.episodeNumber, 0, 2000, 0) : 0;
  const id = buildBackupOverrideId(mediaType, tmdbId, seasonNumber, episodeNumber);

  const payload = {
    id,
    mediaType,
    tmdbId,
    seasonNumber,
    episodeNumber,
    title: clampStr(input.title, 200) || 'Untitled',
    posterPath: sanitizeCatalogMediaPathOrUrl(input.posterPath),
    enabled: Boolean(input.enabled),
    note: clampStr(input.note, 240),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'backupPlayerOverrides', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `backupPlayerOverrides/${id}`);
  }
  void logAdminAudit('backup.save', {
    targetType: 'backup',
    targetId: id,
    targetLabel: payload.title,
    detail: payload.enabled ? 'Backup player enabled' : 'Backup player disabled',
  });

  return {
    ...payload,
    updatedAtMs: Date.now(),
  };
}

export async function deleteBackupPlayerOverrideFromFirestore(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'backupPlayerOverrides', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `backupPlayerOverrides/${id}`);
  }
  void logAdminAudit('backup.delete', { targetType: 'backup', targetId: id });
}

export async function fetchBackupPlayerStatus(): Promise<{ configured: boolean }> {
  const base = resolveApiBase();
  const res = await fetch(`${base}/api/backup-player/status`, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!res.ok) {
    return { configured: false };
  }
  const data = (await res.json().catch(() => ({}))) as { configured?: boolean };
  return { configured: Boolean(data.configured) };
}

// ==========================================
// Admin-to-User Direct Messages (DMs)
// ==========================================

function sanitizeMessageCategory(val: unknown): DirectMessageCategory {
  if (val === 'stream_fixed' || val === 'request_added') return val;
  return 'general';
}

export function mapDirectMessageDoc(
  id: string,
  data: Record<string, unknown>
): DirectMessageItem {
  return {
    id: typeof data.id === 'string' && data.id ? data.id : id,
    recipientUid: clampStr(data.recipientUid, 128),
    senderRole: 'admin',
    subject: clampStr(data.subject, 120) || 'Message from Admin',
    body: clampStr(data.body, 1500),
    category: sanitizeMessageCategory(data.category),
    relatedTitle: clampStr(data.relatedTitle, 200),
    read: Boolean(data.read),
    createdAtMs: toMillis(data.createdAt),
  };
}

export function mapAdminSentMessageDoc(
  id: string,
  data: Record<string, unknown>
): AdminSentMessageItem {
  return {
    id: typeof data.id === 'string' && data.id ? data.id : id,
    recipientUid: clampStr(data.recipientUid, 128),
    recipientUsername: clampStr(data.recipientUsername, 24) || 'viewer',
    recipientDisplayName: clampStr(data.recipientDisplayName, 40) || 'Viewer',
    subject: clampStr(data.subject, 120) || 'Message from Admin',
    body: clampStr(data.body, 1500),
    category: sanitizeMessageCategory(data.category),
    relatedTitle: clampStr(data.relatedTitle, 200),
    createdAtMs: toMillis(data.createdAt),
  };
}

export async function sendAdminDirectMessage(input: {
  recipientUid: string;
  recipientUsername: string;
  recipientDisplayName: string;
  subject: string;
  body: string;
  category: DirectMessageCategory;
  relatedTitle?: string;
}): Promise<AdminSentMessageItem> {
  const recipientUid = clampStr(input.recipientUid, 128);
  if (!/^[a-zA-Z0-9_-]+$/.test(recipientUid)) {
    throw new Error('Invalid recipient account.');
  }

  const subject = clampStr(input.subject, 120);
  const body = clampStr(input.body, 1500);
  if (!subject) {
    throw new Error('Please enter a subject.');
  }
  if (!body) {
    throw new Error('Please enter a message.');
  }

  const category = sanitizeMessageCategory(input.category);
  const relatedTitle = clampStr(input.relatedTitle, 200);
  const recipientUsername = clampStr(input.recipientUsername, 24) || 'viewer';
  const recipientDisplayName = clampStr(input.recipientDisplayName, 40) || 'Viewer';

  const msgRef = doc(collection(db, 'users', recipientUid, 'messages'));
  const messageId = msgRef.id;
  const sentRef = doc(db, 'adminSentMessages', messageId);

  const batch = writeBatch(db);
  batch.set(msgRef, {
    id: messageId,
    recipientUid,
    senderRole: 'admin',
    subject,
    body,
    category,
    relatedTitle,
    read: false,
    createdAt: serverTimestamp(),
  });
  batch.set(sentRef, {
    id: messageId,
    recipientUid,
    recipientUsername,
    recipientDisplayName,
    subject,
    body,
    category,
    relatedTitle,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${recipientUid}/messages/${messageId}`);
  }

  void logAdminAudit('dm.send', {
    targetType: 'dm',
    targetId: messageId,
    targetLabel: `@${recipientUsername}`,
    detail: subject,
  });

  return {
    id: messageId,
    recipientUid,
    recipientUsername,
    recipientDisplayName,
    subject,
    body,
    category,
    relatedTitle,
    createdAtMs: Date.now(),
  };
}

export async function fetchAdminSentMessagesFromFirestore(): Promise<AdminSentMessageItem[]> {
  let snap;
  try {
    snap = await getDocs(
      query(
        collection(db, 'adminSentMessages'),
        orderBy('createdAt', 'desc'),
        limit(100)
      )
    );
  } catch {
    try {
      const fallbackSnap = await getDocs(query(collection(db, 'adminSentMessages'), limit(100)));
      return fallbackSnap.docs
        .map((d) => mapAdminSentMessageDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'adminSentMessages');
    }
  }

  return snap.docs.map((d) => mapAdminSentMessageDoc(d.id, d.data() as Record<string, unknown>));
}

export async function deleteAdminSentMessageFromFirestore(
  message: Pick<AdminSentMessageItem, 'id' | 'recipientUid'>
): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'adminSentMessages', message.id));
  if (message.recipientUid && /^[a-zA-Z0-9_-]+$/.test(message.recipientUid)) {
    batch.delete(doc(db, 'users', message.recipientUid, 'messages', message.id));
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `adminSentMessages/${message.id}`);
  }
  void logAdminAudit('dm.delete', {
    targetType: 'dm',
    targetId: message.id,
    targetLabel: message.recipientUid ? `@${message.recipientUid}` : message.id,
  });
}

export async function markDirectMessageReadInFirestore(
  userUid: string,
  messageId: string,
  read = true
): Promise<void> {
  const path = `users/${userUid}/messages/${messageId}`;
  try {
    await updateDoc(doc(db, 'users', userUid, 'messages', messageId), { read });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markAllDirectMessagesReadInFirestore(
  userUid: string,
  messageIds: string[]
): Promise<void> {
  const ids = messageIds.slice(0, 100).filter(Boolean);
  if (ids.length === 0) return;
  const batch = writeBatch(db);
  ids.forEach((id) => {
    batch.update(doc(db, 'users', userUid, 'messages', id), { read: true });
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${userUid}/messages`);
  }
}

export async function deleteDirectMessageInFirestore(
  userUid: string,
  messageId: string
): Promise<void> {
  const path = `users/${userUid}/messages/${messageId}`;
  try {
    await deleteDoc(doc(db, 'users', userUid, 'messages', messageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==========================================
// Website Access Keys & User Passes
// ==========================================

const ACCESS_KEY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ACCESS_KEY_PATTERN = /^LIDL-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

export function normalizeAccessKeyCode(raw: string): string {
  return normalizeKeyCodeInput(raw);
}

export function generateRandomAccessKeyCode(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  let raw = '';
  for (let i = 0; i < bytes.length; i++) {
    raw += ACCESS_KEY_ALPHABET[bytes[i] % ACCESS_KEY_ALPHABET.length];
  }
  return `LIDL-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

export function formatAccessDuration(durationHours: number, isLifetime: boolean): string {
  if (isLifetime) return 'Lifetime';
  const hrs = Math.max(1, Math.round(durationHours));
  if (hrs % (24 * 365) === 0) {
    const years = hrs / (24 * 365);
    return years === 1 ? '1 Year' : `${years} Years`;
  }
  if (hrs % 24 === 0) {
    const days = hrs / 24;
    return days === 1 ? '1 Day' : `${days} Days`;
  }
  return hrs === 1 ? '1 Hour' : `${hrs} Hours`;
}

export function isUserAccessPassActive(
  pass: UserAccessPass | null | undefined,
  nowMs = Date.now()
): boolean {
  if (!pass || pass.revoked) return false;
  if (pass.isLifetime) return true;
  if (pass.expiresAtMs <= 0) return false;
  return pass.expiresAtMs > nowMs;
}

export function isAccessKeyExpired(
  key: Pick<AccessKeyItem, 'status' | 'isLifetime' | 'expiresAtMs'>,
  nowMs = Date.now()
): boolean {
  if (key.status !== 'redeemed' || key.isLifetime) return false;
  return key.expiresAtMs > 0 && key.expiresAtMs <= nowMs;
}

export function formatAccessRemaining(expiresAtMs: number, nowMs = Date.now()): string {
  if (expiresAtMs <= 0) return 'Lifetime';
  const remainingMs = expiresAtMs - nowMs;
  if (remainingMs <= 0) return 'Expired';
  const totalMinutes = Math.ceil(remainingMs / 60000);
  if (totalMinutes < 60) {
    return totalMinutes <= 1 ? '1 min left' : `${totalMinutes} min left`;
  }
  const totalHours = Math.round(remainingMs / 3600000);
  if (totalHours < 48) {
    return totalHours <= 1 ? '1 hour left' : `${totalHours} hours left`;
  }
  const days = Math.floor(remainingMs / 86400000);
  return days <= 1 ? '1 day left' : `${days} days left`;
}

export function mapAccessKeyDoc(id: string, data: Record<string, unknown>): AccessKeyItem {
  const isLifetime = Boolean(data.isLifetime);
  const durationHours = isLifetime ? 0 : clampInt(data.durationHours, 1, 87600, 24);
  const status: AccessKeyStatus =
    data.status === 'redeemed' || data.status === 'revoked' ? data.status : 'unused';
  const redeemedAtMs = data.redeemedAt ? toMillis(data.redeemedAt, 0) : 0;
  const computedExpires =
    status === 'redeemed' && !isLifetime && redeemedAtMs > 0
      ? redeemedAtMs + durationHours * 3600000
      : clampInt(data.expiresAtMs, 0, 9999999999999, 0);

  return {
    id: typeof data.id === 'string' && data.id ? data.id : id,
    status,
    durationHours,
    isLifetime,
    note: clampStr(data.note, 120),
    createdByUid: clampStr(data.createdByUid, 128),
    createdAtMs: toMillis(data.createdAt, 0),
    redeemedByUid: clampStr(data.redeemedByUid, 128),
    redeemedByUsername: clampStr(data.redeemedByUsername, 40),
    redeemedAtMs,
    expiresAtMs: isLifetime ? 0 : computedExpires,
  };
}

export function mapUserAccessPassDoc(uid: string, data: Record<string, unknown>): UserAccessPass {
  const isLifetime = Boolean(data.isLifetime);
  const revoked = Boolean(data.revoked);
  const durationHours = isLifetime ? 0 : clampInt(data.durationHours, 0, 87600, 0);
  const activatedAtMs = toMillis(data.activatedAt, 0);
  const rawExpiresAtMs = clampInt(data.expiresAtMs, 0, 9999999999999, 0);
  const expiresAtMs = isLifetime
    ? 0
    : activatedAtMs > 0 && durationHours >= 1
      ? activatedAtMs + durationHours * 3600000
      : rawExpiresAtMs;

  return {
    uid: typeof data.uid === 'string' && data.uid ? data.uid : uid,
    activeKeyId: clampStr(data.activeKeyId, 64),
    isLifetime,
    durationHours,
    note: clampStr(data.note, 120),
    grantedByAdmin: Boolean(data.grantedByAdmin),
    revoked,
    activatedAtMs,
    expiresAtMs,
    updatedAtMs: toMillis(data.updatedAt, 0),
  };
}

export async function fetchAccessKeysFromFirestore(): Promise<AccessKeyItem[]> {
  let snap;
  try {
    snap = await getDocs(query(collection(db, 'accessKeys'), limit(300)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'accessKeys');
  }

  return snap.docs
    .map((d) => mapAccessKeyDoc(d.id, d.data() as Record<string, unknown>))
    .sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export async function fetchUserAccessPassesFromFirestore(): Promise<UserAccessPass[]> {
  let snap;
  try {
    snap = await getDocs(query(collection(db, 'userAccess'), limit(500)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'userAccess');
  }

  return snap.docs
    .map((d) => mapUserAccessPassDoc(d.id, d.data() as Record<string, unknown>))
    .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
}

export async function createAccessKeysInFirestore(input: {
  count?: number;
  durationHours: number;
  isLifetime: boolean;
  note?: string;
}): Promise<AccessKeyItem[]> {
  const adminUid = auth.currentUser?.uid || '';
  if (!adminUid) {
    throw new Error('Please sign in as an admin first.');
  }

  const count = clampInt(input.count ?? 1, 1, 25, 1);
  const isLifetime = Boolean(input.isLifetime);
  const durationHours = isLifetime ? 0 : clampInt(input.durationHours, 1, 87600, 24);
  const note = clampStr(input.note, 120);

  const generatedIds: string[] = [];
  const usedSet = new Set<string>();
  while (generatedIds.length < count) {
    const code = generateRandomAccessKeyCode();
    if (!usedSet.has(code)) {
      usedSet.add(code);
      generatedIds.push(code);
    }
  }

  const batch = writeBatch(db);
  const createdItems: AccessKeyItem[] = [];
  const nowMs = Date.now();

  for (const keyId of generatedIds) {
    batch.set(doc(db, 'accessKeys', keyId), {
      id: keyId,
      status: 'unused',
      durationHours,
      isLifetime,
      note,
      createdByUid: adminUid,
      createdAt: serverTimestamp(),
      redeemedByUid: '',
      redeemedByUsername: '',
      redeemedAt: null,
      expiresAtMs: 0,
    });

    createdItems.push({
      id: keyId,
      status: 'unused',
      durationHours,
      isLifetime,
      note,
      createdByUid: adminUid,
      createdAtMs: nowMs,
      redeemedByUid: '',
      redeemedByUsername: '',
      redeemedAtMs: 0,
      expiresAtMs: 0,
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'accessKeys');
  }

  void logAdminAudit('key.create', {
    targetType: 'key',
    targetId: createdItems[0]?.id || '',
    targetLabel: `${count} key${count === 1 ? '' : 's'}`,
    detail: `${formatAccessDuration(durationHours, isLifetime)}${note ? ` · ${note}` : ''}`,
  });

  return createdItems;
}

export async function grantAccessKeyToUserInFirestore(input: {
  targetUid: string;
  targetUsername: string;
  existingKeyId?: string;
  durationHours?: number;
  isLifetime?: boolean;
  note?: string;
}): Promise<{ key: AccessKeyItem; pass: UserAccessPass }> {
  const adminUid = auth.currentUser?.uid || '';
  if (!adminUid) {
    throw new Error('Please sign in as an admin first.');
  }

  const targetUid = clampStr(input.targetUid, 128);
  if (!/^[a-zA-Z0-9_-]+$/.test(targetUid)) {
    throw new Error('Invalid user account selected.');
  }
  const targetUsername = clampStr(input.targetUsername, 40) || 'viewer';
  const note = clampStr(input.note, 120);
  const nowMs = Date.now();

  let targetIsKeyAccount = false;
  let targetKeyUsername = normalizeStrictKeyUsername(targetUsername);
  try {
    const targetUserSnap = await getDoc(doc(db, 'users', targetUid));
    if (targetUserSnap.exists()) {
      const targetUserData = targetUserSnap.data() as Record<string, unknown>;
      if (targetUserData.accountType === 'key') {
        targetIsKeyAccount = true;
        targetKeyUsername = normalizeStrictKeyUsername(
          typeof targetUserData.username === 'string' ? targetUserData.username : targetUsername
        );
      }
    }
  } catch {
    // Non-fatal
  }
  const canWriteKeyLookup =
    targetIsKeyAccount && /^[a-z0-9._]{3,24}$/.test(targetKeyUsername);

  if (input.existingKeyId) {
    const keyId = normalizeAccessKeyCode(input.existingKeyId);
    if (!ACCESS_KEY_PATTERN.test(keyId)) {
      throw new Error('Invalid access key format.');
    }

    const result = await runTransaction(db, async (tx) => {
      const keyRef = doc(db, 'accessKeys', keyId);
      const keySnap = await tx.get(keyRef);
      if (!keySnap.exists()) {
        throw new Error('Access key was not found.');
      }
      const existingKey = mapAccessKeyDoc(keySnap.id, keySnap.data() as Record<string, unknown>);
      if (existingKey.status !== 'unused') {
        throw new Error(`This key is already ${existingKey.status}.`);
      }

      const expiresAtMs = existingKey.isLifetime
        ? 0
        : nowMs + existingKey.durationHours * 3600000;
      const finalNote = note || existingKey.note;

      tx.update(keyRef, {
        status: 'redeemed',
        redeemedByUid: targetUid,
        redeemedByUsername: targetUsername,
        redeemedAt: serverTimestamp(),
        expiresAtMs,
      });

      tx.set(doc(db, 'userAccess', targetUid), {
        uid: targetUid,
        activeKeyId: keyId,
        isLifetime: existingKey.isLifetime,
        durationHours: existingKey.durationHours,
        note: finalNote,
        grantedByAdmin: true,
        revoked: false,
        activatedAt: serverTimestamp(),
        expiresAtMs,
        updatedAt: serverTimestamp(),
      });

      if (canWriteKeyLookup) {
        tx.set(doc(db, 'keySignInLookup', keyId), {
          keyId,
          ownerUid: targetUid,
          username: targetKeyUsername,
          updatedAt: serverTimestamp(),
        });
      }

      return {
        key: {
          ...existingKey,
          status: 'redeemed' as const,
          redeemedByUid: targetUid,
          redeemedByUsername: targetUsername,
          redeemedAtMs: nowMs,
          expiresAtMs,
        },
        pass: {
          uid: targetUid,
          activeKeyId: keyId,
          isLifetime: existingKey.isLifetime,
          durationHours: existingKey.durationHours,
          note: finalNote,
          grantedByAdmin: true,
          revoked: false,
          activatedAtMs: nowMs,
          expiresAtMs,
          updatedAtMs: nowMs,
        },
      };
    }).catch((error) => {
      if (
        error instanceof Error &&
        (error.message.includes('not found') || error.message.includes('already'))
      ) {
        throw error;
      }
      handleFirestoreError(error, OperationType.WRITE, `userAccess/${targetUid}`);
    });

    void logAdminAudit('key.grant', {
      targetType: 'key',
      targetId: result.key.id,
      targetLabel: `@${targetUsername}`,
      detail: `Granted existing key (${formatAccessDuration(result.key.durationHours, result.key.isLifetime)})`,
    });
    return result;
  }

  const isLifetime = Boolean(input.isLifetime);
  const durationHours = isLifetime ? 0 : clampInt(input.durationHours, 1, 87600, 24 * 30);
  const keyId = generateRandomAccessKeyCode();
  const expiresAtMs = isLifetime ? 0 : nowMs + durationHours * 3600000;

  const batch = writeBatch(db);
  batch.set(doc(db, 'accessKeys', keyId), {
    id: keyId,
    status: 'redeemed',
    durationHours,
    isLifetime,
    note,
    createdByUid: adminUid,
    createdAt: serverTimestamp(),
    redeemedByUid: targetUid,
    redeemedByUsername: targetUsername,
    redeemedAt: serverTimestamp(),
    expiresAtMs,
  });

  batch.set(doc(db, 'userAccess', targetUid), {
    uid: targetUid,
    activeKeyId: keyId,
    isLifetime,
    durationHours,
    note,
    grantedByAdmin: true,
    revoked: false,
    activatedAt: serverTimestamp(),
    expiresAtMs,
    updatedAt: serverTimestamp(),
  });

  if (canWriteKeyLookup) {
    batch.set(doc(db, 'keySignInLookup', keyId), {
      keyId,
      ownerUid: targetUid,
      username: targetKeyUsername,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `userAccess/${targetUid}`);
  }

  void logAdminAudit('key.grant', {
    targetType: 'key',
    targetId: keyId,
    targetLabel: `@${targetUsername}`,
    detail: `Issued new key (${formatAccessDuration(durationHours, isLifetime)})`,
  });

  return {
    key: {
      id: keyId,
      status: 'redeemed',
      durationHours,
      isLifetime,
      note,
      createdByUid: adminUid,
      createdAtMs: nowMs,
      redeemedByUid: targetUid,
      redeemedByUsername: targetUsername,
      redeemedAtMs: nowMs,
      expiresAtMs,
    },
    pass: {
      uid: targetUid,
      activeKeyId: keyId,
      isLifetime,
      durationHours,
      note,
      grantedByAdmin: true,
      revoked: false,
      activatedAtMs: nowMs,
      expiresAtMs,
      updatedAtMs: nowMs,
    },
  };
}

export async function revokeAccessKeyInFirestore(key: AccessKeyItem): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'accessKeys', key.id), {
    status: 'revoked',
  });

  if (key.redeemedByUid && /^[a-zA-Z0-9_-]+$/.test(key.redeemedByUid)) {
    try {
      const passSnap = await getDoc(doc(db, 'userAccess', key.redeemedByUid));
      if (passSnap.exists()) {
        const passData = passSnap.data() as Record<string, unknown>;
        if (passData.activeKeyId === key.id) {
          batch.update(doc(db, 'userAccess', key.redeemedByUid), {
            revoked: true,
            updatedAt: serverTimestamp(),
          });
        }
      }
    } catch {
      // Non-fatal if pass doc doesn't exist
    }
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `accessKeys/${key.id}`);
  }
  void logAdminAudit('key.revoke', {
    targetType: 'key',
    targetId: key.id,
    targetLabel: key.redeemedByUsername ? `@${key.redeemedByUsername}` : key.id,
  });
}

export async function deleteAccessKeyFromFirestore(keyId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'accessKeys', keyId));
    batch.delete(doc(db, 'keySignInLookup', keyId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `accessKeys/${keyId}`);
  }
  void logAdminAudit('key.delete', { targetType: 'key', targetId: keyId, targetLabel: keyId });
}

export async function revokeUserAccessPassInFirestore(targetUid: string): Promise<void> {
  const safeUid = clampStr(targetUid, 128);
  if (!/^[a-zA-Z0-9_-]+$/.test(safeUid)) {
    throw new Error('Invalid user account.');
  }

  try {
    const passSnap = await getDoc(doc(db, 'userAccess', safeUid));
    if (!passSnap.exists()) {
      await setDoc(doc(db, 'userAccess', safeUid), {
        uid: safeUid,
        activeKeyId: '',
        isLifetime: false,
        durationHours: 0,
        note: 'Revoked by admin',
        grantedByAdmin: true,
        revoked: true,
        activatedAt: serverTimestamp(),
        expiresAtMs: 0,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'userAccess', safeUid), {
        revoked: true,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `userAccess/${safeUid}`);
  }
  void logAdminAudit('pass.revoke', {
    targetType: 'pass',
    targetId: safeUid,
    detail: 'Revoked user access pass',
  });
}

export async function redeemAccessKeyForCurrentUser(
  rawKeyCode: string,
  usernameHint = ''
): Promise<UserAccessPass> {
  const current = auth.currentUser;
  if (!current) {
    throw new Error('Please sign in before redeeming an access key.');
  }
  if (!isVerifiedAuthUser(current)) {
    throw new Error('Please verify your email address before redeeming an access key.');
  }

  const keyId = normalizeAccessKeyCode(rawKeyCode);
  if (!ACCESS_KEY_PATTERN.test(keyId)) {
    throw new Error('Please enter a valid access key (format: LIDL-XXXX-XXXX-XXXX).');
  }

  const uid = current.uid;
  const cleanUsername =
    clampStr(usernameHint, 40) ||
    clampStr(current.displayName, 40) ||
    clampStr(current.email?.split('@')[0], 40) ||
    'viewer';

  const pass = await runTransaction(db, async (tx) => {
    const keyRef = doc(db, 'accessKeys', keyId);
    const passRef = doc(db, 'userAccess', uid);
    const keySnap = await tx.get(keyRef);
    if (!keySnap.exists()) {
      throw new Error('That access key does not exist. Double-check the code and try again.');
    }

    const key = mapAccessKeyDoc(keySnap.id, keySnap.data() as Record<string, unknown>);
    if (key.status === 'redeemed') {
      throw new Error('This access key has already been redeemed by an account.');
    }
    if (key.status === 'revoked') {
      throw new Error('This access key has been revoked by an administrator.');
    }

    const nowMs = Date.now();
    const existingPassSnap = await tx.get(passRef);
    const existingPass = existingPassSnap.exists()
      ? mapUserAccessPassDoc(existingPassSnap.id, existingPassSnap.data() as Record<string, unknown>)
      : null;
    if (existingPass && isUserAccessPassActive(existingPass, nowMs)) {
      if (existingPass.isLifetime && !key.isLifetime) {
        throw new Error(
          'Your account already has lifetime access, so this shorter key was not redeemed or consumed.'
        );
      }
      const newExpiresAtMs = key.isLifetime ? 0 : nowMs + key.durationHours * 3600000;
      if (!key.isLifetime && newExpiresAtMs <= existingPass.expiresAtMs) {
        throw new Error(
          'Your current pass already lasts longer than this key, so it was not redeemed or consumed.'
        );
      }
    }

    const expiresAtMs = key.isLifetime ? 0 : nowMs + key.durationHours * 3600000;

    tx.update(keyRef, {
      status: 'redeemed',
      redeemedByUid: uid,
      redeemedByUsername: cleanUsername,
      redeemedAt: serverTimestamp(),
      expiresAtMs,
    });

    tx.set(doc(db, 'userAccess', uid), {
      uid,
      activeKeyId: keyId,
      isLifetime: key.isLifetime,
      durationHours: key.durationHours,
      note: key.note,
      grantedByAdmin: false,
      revoked: false,
      activatedAt: serverTimestamp(),
      expiresAtMs,
      updatedAt: serverTimestamp(),
    });

    if (isKeyAccountEmail(current.email)) {
      const keyUsername = normalizeStrictKeyUsername(current.email?.split('@')[0] || cleanUsername);
      if (/^[a-z0-9._]{3,24}$/.test(keyUsername)) {
        tx.set(doc(db, 'keySignInLookup', keyId), {
          keyId,
          ownerUid: uid,
          username: keyUsername,
          updatedAt: serverTimestamp(),
        });
      }
    }

    return {
      uid,
      activeKeyId: keyId,
      isLifetime: key.isLifetime,
      durationHours: key.durationHours,
      note: key.note,
      grantedByAdmin: false,
      revoked: false,
      activatedAtMs: nowMs,
      expiresAtMs,
      updatedAtMs: nowMs,
    } satisfies UserAccessPass;
  }).catch((error) => {
    if (
      error instanceof Error &&
      (error.message.includes('does not exist') ||
        error.message.includes('already been redeemed') ||
        error.message.includes('has been revoked') ||
        error.message.includes('not redeemed or consumed'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `accessKeys/${keyId}`);
  });

  return pass;
}

// ==========================================
// Catalog Link Health (best-effort stream reachability probes)
// ==========================================

export function mapCatalogLinkHealthDoc(
  id: string,
  data: Record<string, unknown>
): CatalogLinkHealthItem {
  const status: CatalogLinkStatus =
    data.status === 'reachable' || data.status === 'unreachable' ? data.status : 'unchecked';
  return {
    id: typeof data.id === 'string' && data.id ? data.id : id,
    itemId: clampStr(data.itemId, 128) || id,
    status,
    checkedAtMs: clampInt(data.checkedAtMs, 0, 9999999999999, 0),
  };
}

export async function fetchCatalogLinkHealthFromFirestore(): Promise<CatalogLinkHealthItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'catalogLinkHealth'), limit(500)));
    return snap.docs.map((d) =>
      mapCatalogLinkHealthDoc(d.id, d.data() as Record<string, unknown>)
    );
  } catch {
    // Link health is additive — an unavailable collection must not break the catalog tab.
    return [];
  }
}

export async function saveCatalogLinkHealthInFirestore(
  itemId: string,
  status: CatalogLinkStatus
): Promise<CatalogLinkHealthItem> {
  const safeId = clampStr(itemId, 128);
  if (!/^[a-zA-Z0-9_-]+$/.test(safeId)) {
    throw new Error('Invalid catalogue item.');
  }
  const checkedAtMs = Date.now();
  const payload = { id: safeId, itemId: safeId, status, checkedAtMs };
  try {
    await setDoc(doc(db, 'catalogLinkHealth', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `catalogLinkHealth/${safeId}`);
  }
  return payload;
}

export async function deleteCatalogLinkHealthFromFirestore(itemId: string): Promise<void> {
  const safeId = clampStr(itemId, 128);
  if (!/^[a-zA-Z0-9_-]+$/.test(safeId)) return;
  try {
    await deleteDoc(doc(db, 'catalogLinkHealth', safeId));
  } catch {
    // Non-fatal cleanup
  }
}

export async function probeStreamUrlReachability(
  url: string,
  timeoutMs = 8000
): Promise<'reachable' | 'unreachable'> {
  const clean = (url || '').trim();
  if (!/^https:\/\/.+/.test(clean)) return 'unreachable';
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    await fetch(clean, {
      method: 'GET',
      mode: 'no-cors',
      cache: 'no-store',
      redirect: 'follow',
      signal: controller.signal,
    });
    return 'reachable';
  } catch {
    return 'unreachable';
  } finally {
    window.clearTimeout(timer);
  }
}

// ==========================================
// User 360 (consolidated admin view of a single account)
// ==========================================

export async function fetchUser360FromFirestore(uid: string): Promise<AdminUser360> {
  const safeUid = clampStr(uid, 128);
  if (!/^[a-zA-Z0-9_-]+$/.test(safeUid)) {
    throw new Error('Invalid user account.');
  }

  const [passRes, keysRes, historyRes, messagesRes, referralRes] = await Promise.allSettled([
    getDoc(doc(db, 'userAccess', safeUid)),
    getDocs(query(collection(db, 'accessKeys'), where('redeemedByUid', '==', safeUid), limit(100))),
    getDocs(query(collection(db, 'users', safeUid, 'history'), limit(50))),
    getDocs(query(collection(db, 'users', safeUid, 'messages'), limit(50))),
    getDoc(doc(db, 'referralState', safeUid)),
  ]);

  let pass: UserAccessPass | null = null;
  if (passRes.status === 'fulfilled' && passRes.value.exists()) {
    pass = mapUserAccessPassDoc(safeUid, passRes.value.data() as Record<string, unknown>);
  }

  const linkedKeys: AccessKeyItem[] =
    keysRes.status === 'fulfilled'
      ? keysRes.value.docs
          .map((d) => mapAccessKeyDoc(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => b.redeemedAtMs - a.redeemedAtMs)
      : [];

  const history: UserWatchHistoryItem[] =
    historyRes.status === 'fulfilled'
      ? historyRes.value.docs
          .map((d) => {
            const data = d.data() as Record<string, unknown>;
            return {
              mediaId: String(data.mediaId || d.id),
              tmdbId: clampInt(data.tmdbId, 0, 999999999, 0),
              mediaType: (data.mediaType === 'tv' ? 'tv' : 'movie') as AdminMediaType,
              title: clampStr(data.title, 200) || 'Untitled',
              posterPath: clampStr(data.posterPath, 500),
              seasonNumber: clampInt(data.seasonNumber, 0, 200, 0),
              episodeNumber: clampInt(data.episodeNumber, 0, 2000, 0),
              episodeTitle: clampStr(data.episodeTitle, 200),
              progressSeconds: clampNum(data.progressSeconds, 0, 86400, 0),
              durationSeconds: clampNum(data.durationSeconds, 0, 86400, 0),
              completed: Boolean(data.completed),
              lastWatchedAtMs: toMillis(data.lastWatchedAt, 0),
            } satisfies UserWatchHistoryItem;
          })
          .sort((a, b) => b.lastWatchedAtMs - a.lastWatchedAtMs)
      : [];

  const messages: UserDmItem[] =
    messagesRes.status === 'fulfilled'
      ? messagesRes.value.docs
          .map((d) => {
            const data = d.data() as Record<string, unknown>;
            return {
              id: typeof data.id === 'string' && data.id ? data.id : d.id,
              subject: clampStr(data.subject, 120) || 'Message from Admin',
              body: clampStr(data.body, 1500),
              category: sanitizeMessageCategory(data.category),
              relatedTitle: clampStr(data.relatedTitle, 200),
              read: Boolean(data.read),
              createdAtMs: toMillis(data.createdAt, 0),
            } satisfies UserDmItem;
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs)
      : [];

  let referral: UserReferralSummary | null = null;
  if (referralRes.status === 'fulfilled' && referralRes.value.exists()) {
    const data = referralRes.value.data() as Record<string, unknown>;
    referral = {
      totalWatchSeconds: clampInt(data.totalWatchSeconds, 0, 999999999, 0),
      windowStartedAtMs: toMillis(data.windowStartedAt, 0),
      generatedInWindow: clampInt(data.generatedInWindow, 0, 1000, 0),
      totalGenerated: clampInt(data.totalGenerated, 0, 100000, 0),
      updatedAtMs: toMillis(data.updatedAt, 0),
    };
  }

  return { uid: safeUid, pass, linkedKeys, history, messages, referral };
}

