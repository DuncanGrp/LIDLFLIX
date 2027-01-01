import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  deleteUser,
  isSignInWithEmailLink,
  linkWithCredential,
  parseActionCodeURL,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  sendSignInLinkToEmail,
  signInWithEmailAndPassword,
  signInWithEmailLink,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  type ActionCodeSettings,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, googleProvider } from '../firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreErrors';
import type { AccountLibrarySnapshot, AccountThemeId, AccountType, AccountUser } from '../types/account';
import type { UserAccessPass } from '../types/admin';
import type { HistoryRecord, WatchlistRecord } from '../types/tmdb';

const PENDING_PROFILE_PREFIX = 'lidlflix_pending_profile_v1_';
const EMAIL_LINK_STORAGE_KEY = 'lidlflix_email_link_signin_v1';
export const KEY_ACCOUNT_EMAIL_DOMAIN = 'key.lidlflix.local';
const KEY_ACCOUNT_EMAIL_REGEX = /^[a-z0-9._]{3,24}@key\.lidlflix\.local$/;
const STRICT_USERNAME_REGEX = /^[a-z0-9._]{3,24}$/;
const ACCESS_KEY_CODE_REGEX = /^LIDL-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

export function isKeyAccountEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return KEY_ACCOUNT_EMAIL_REGEX.test(email.trim().toLowerCase());
}

export function isVerifiedAuthUser(firebaseUser: User | null | undefined): boolean {
  if (!firebaseUser) return false;
  return Boolean(firebaseUser.emailVerified || isKeyAccountEmail(firebaseUser.email));
}

export function normalizeStrictKeyUsername(raw: string): string {
  return raw.trim().replace(/^@+/, '').toLowerCase();
}

export function isValidStrictKeyUsername(raw: string): boolean {
  return STRICT_USERNAME_REGEX.test(normalizeStrictKeyUsername(raw));
}

export function suggestUsernameFromEmail(email: string): string {
  const prefix = email.trim().split('@')[0]?.toLowerCase() ?? '';
  const cleaned = prefix
    .replace(/[^a-z0-9._]+/g, '.')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 24);
  return STRICT_USERNAME_REGEX.test(cleaned) ? cleaned : '';
}

export function detectFriendlyDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Another Device';
  const ua = navigator.userAgent || '';

  let os = 'Desktop';
  if (/SmartTV|Tizen|Web0S|AppleTV|Roku|FireTV|Android TV|BRAVIA|AFT/i.test(ua)) {
    os = 'Smart TV';
  } else if (
    /iPad|Macintosh/i.test(ua) &&
    typeof navigator.maxTouchPoints === 'number' &&
    navigator.maxTouchPoints > 1
  ) {
    os = 'iPad';
  } else if (/iPhone/i.test(ua)) {
    os = 'iPhone';
  } else if (/Android/i.test(ua)) {
    os = 'Android';
  } else if (/Mac OS X|Macintosh/i.test(ua)) {
    os = 'Mac';
  } else if (/Windows/i.test(ua)) {
    os = 'Windows';
  } else if (/CrOS/i.test(ua)) {
    os = 'Chromebook';
  } else if (/Linux/i.test(ua)) {
    os = 'Linux';
  }

  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Chrome\//i.test(ua) || /CriOS\//i.test(ua)) browser = 'Chrome';
  else if (/Safari\//i.test(ua)) browser = 'Safari';

  return `${os} · ${browser}`.slice(0, 60);
}

export function buildKeyAccountSyntheticEmail(username: string): string {
  const clean = normalizeStrictKeyUsername(username);
  return `${clean}@${KEY_ACCOUNT_EMAIL_DOMAIN}`;
}

export const ACCESS_KEY_PREFIX = 'LIDL-';

export function isFullAccessKeyFormat(raw: string): boolean {
  return ACCESS_KEY_CODE_REGEX.test(normalizeKeyCodeInput(raw));
}

export function normalizeKeyCodeInput(raw: string): string {
  let compact = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!compact) return '';
  if (compact.startsWith('LIDL')) {
    compact = compact.slice(4);
    if (compact.startsWith('LIDL') && compact.length > 12) {
      compact = compact.slice(4);
    }
  }
  const trimmedBody = compact.slice(0, 12);
  if (!trimmedBody) return ACCESS_KEY_PREFIX;
  const chunks: string[] = [];
  for (let i = 0; i < trimmedBody.length; i += 4) {
    chunks.push(trimmedBody.slice(i, i + 4));
  }
  return `${ACCESS_KEY_PREFIX}${chunks.join('-')}`;
}

export function formatAccessKeyInputAuto(
  nextRaw: string,
  prevValue = ACCESS_KEY_PREFIX
): string {
  const upper = nextRaw.toUpperCase();
  const isDeleting = upper.length < prevValue.length;

  let compact = upper.replace(/[^A-Z0-9]/g, '');
  if (compact.startsWith('LIDL')) {
    compact = compact.slice(4);
    if (compact.startsWith('LIDL') && compact.length > 12) {
      compact = compact.slice(4);
    }
  } else if (prevValue.startsWith(ACCESS_KEY_PREFIX) && upper.length < ACCESS_KEY_PREFIX.length) {
    return ACCESS_KEY_PREFIX;
  }

  let body = compact.slice(0, 12);

  if (
    isDeleting &&
    prevValue.endsWith('-') &&
    prevValue.length > ACCESS_KEY_PREFIX.length &&
    upper === prevValue.slice(0, -1) &&
    body.length > 0 &&
    body.length % 4 === 0
  ) {
    body = body.slice(0, -1);
  }

  if (!body) {
    return ACCESS_KEY_PREFIX;
  }

  const chunks: string[] = [];
  for (let i = 0; i < body.length; i += 4) {
    chunks.push(body.slice(i, i + 4));
  }

  let formatted = `${ACCESS_KEY_PREFIX}${chunks.join('-')}`;
  if (!isDeleting && (body.length === 4 || body.length === 8)) {
    formatted += '-';
  }
  return formatted;
}

export type KeySignInLookupResult =
  | { state: 'active'; keyId: string; username: string; ownerUid: string }
  | { state: 'revoked'; keyId: string }
  | { state: 'not_found'; keyId: string };

export async function lookupKeySignInAccount(
  rawKey: string
): Promise<KeySignInLookupResult> {
  const keyId = normalizeKeyCodeInput(rawKey);
  if (!ACCESS_KEY_CODE_REGEX.test(keyId)) {
    return { state: 'not_found', keyId };
  }
  try {
    const [snap, keySnap] = await Promise.all([
      getDoc(doc(db, 'keySignInLookup', keyId)),
      getDoc(doc(db, 'accessKeys', keyId)),
    ]);
    if (!snap.exists()) return { state: 'not_found', keyId };
    const data = snap.data() as Record<string, unknown>;
    const username = normalizeStrictKeyUsername(String(data.username || ''));
    const ownerUid = typeof data.ownerUid === 'string' ? data.ownerUid.trim() : '';
    if (!STRICT_USERNAME_REGEX.test(username) || !ownerUid) {
      return { state: 'not_found', keyId };
    }
    if (!keySnap.exists()) return { state: 'revoked', keyId };
    const keyData = keySnap.data() as Record<string, unknown>;
    const keyStatus = String(keyData.status || 'unused');
    const keyOwner = typeof keyData.redeemedByUid === 'string' ? keyData.redeemedByUid.trim() : '';
    if (keyStatus !== 'redeemed' || keyOwner !== ownerUid) {
      return { state: 'revoked', keyId };
    }
    return { state: 'active', keyId, username, ownerUid };
  } catch {
    return { state: 'not_found', keyId };
  }
}

export type AccessKeyPrecheckResult =
  | {
      state: 'available';
      keyId: string;
      isLifetime: boolean;
      durationHours: number;
    }
  | {
      state: 'owned_key_account';
      keyId: string;
      username: string;
      ownerUid: string;
    }
  | {
      state: 'owned_standard_account';
      keyId: string;
    }
  | {
      state: 'revoked';
      keyId: string;
    }
  | {
      state: 'not_found';
      keyId: string;
    };

export async function checkAccessKeyBeforeSetup(
  rawKey: string
): Promise<AccessKeyPrecheckResult> {
  const keyId = normalizeKeyCodeInput(rawKey);
  if (!ACCESS_KEY_CODE_REGEX.test(keyId)) {
    return { state: 'not_found', keyId };
  }

  const [keySnap, lookupSnap] = await Promise.all([
    getDoc(doc(db, 'accessKeys', keyId)),
    getDoc(doc(db, 'keySignInLookup', keyId)).catch(() => null),
  ]);

  if (!keySnap.exists()) {
    return { state: 'not_found', keyId };
  }

  const keyData = keySnap.data() as Record<string, unknown>;
  const status = String(keyData.status || 'unused');

  if (status === 'revoked') {
    return { state: 'revoked', keyId };
  }

  if (status === 'redeemed') {
    if (lookupSnap && lookupSnap.exists()) {
      const lookupData = lookupSnap.data() as Record<string, unknown>;
      const username = normalizeStrictKeyUsername(String(lookupData.username || ''));
      const ownerUid = typeof lookupData.ownerUid === 'string' ? lookupData.ownerUid.trim() : '';
      if (STRICT_USERNAME_REGEX.test(username) && ownerUid) {
        return {
          state: 'owned_key_account',
          keyId,
          username,
          ownerUid,
        };
      }
    }
    return { state: 'owned_standard_account', keyId };
  }

  const isLifetime = Boolean(keyData.isLifetime);
  const durationHours = isLifetime ? 0 : clampInt(Number(keyData.durationHours), 1, 87600, 24);
  return {
    state: 'available',
    keyId,
    isLifetime,
    durationHours,
  };
}

interface PendingProfileMeta {
  username: string;
  displayName: string;
}

export function sanitizeUsername(raw: string, fallbackUid = ''): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._]+/g, '.')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 24);

  if (/^[a-zA-Z0-9._]{3,24}$/.test(cleaned)) {
    return cleaned;
  }
  const suffix = fallbackUid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || 'viewer';
  return `user_${suffix}`.slice(0, 24);
}

export function sanitizeDisplayName(raw: string, fallback: string): string {
  const cleaned = raw.trim().slice(0, 40);
  return cleaned || fallback.slice(0, 40) || 'Viewer';
}

function savePendingProfileMeta(uid: string, meta: PendingProfileMeta): void {
  try {
    localStorage.setItem(`${PENDING_PROFILE_PREFIX}${uid}`, JSON.stringify(meta));
  } catch {
    // Ignore storage errors
  }
}

function readPendingProfileMeta(uid: string): PendingProfileMeta | null {
  try {
    const raw = localStorage.getItem(`${PENDING_PROFILE_PREFIX}${uid}`);
    if (!raw) return null;
    return JSON.parse(raw) as PendingProfileMeta;
  } catch {
    return null;
  }
}

function clearPendingProfileMeta(uid: string): void {
  try {
    localStorage.removeItem(`${PENDING_PROFILE_PREFIX}${uid}`);
  } catch {
    // Ignore storage errors
  }
}

function toMillis(val: unknown, fallback = Date.now()): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  return fallback;
}

function clampStr(val: string | null | undefined, max: number): string {
  return (val || '').trim().slice(0, max);
}

function sanitizeTmdbPath(val: string | null | undefined): string {
  const trimmed = clampStr(val, 200);
  if (!trimmed) return '';
  return /^\/[a-zA-Z0-9_\-.]+$/.test(trimmed) ? trimmed : '';
}

function clampNum(val: number | undefined, min: number, max: number, fallback = 0): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

function clampInt(val: number | undefined, min: number, max: number, fallback = 0): number {
  return Math.round(clampNum(val, min, max, fallback));
}

const AVATAR_DATA_URL_REGEX = /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/;

export function sanitizeAvatarUrl(url: string | null | undefined): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('https://')) {
    return trimmed.slice(0, 500);
  }
  if (trimmed.length <= 120_000 && AVATAR_DATA_URL_REGEX.test(trimmed)) {
    return trimmed;
  }
  return '';
}

function sanitizePhotoUrl(url: string | null | undefined): string {
  return sanitizeAvatarUrl(url);
}

function getFirebaseAuthErrorCode(err: unknown): string {
  return err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : '';
}

export function userHasPasswordProvider(firebaseUser: User | null | undefined): boolean {
  if (!firebaseUser) return false;
  return firebaseUser.providerData.some((provider) => provider.providerId === 'password');
}

export function userHasGoogleProvider(firebaseUser: User | null | undefined): boolean {
  if (!firebaseUser) return false;
  return firebaseUser.providerData.some((provider) => provider.providerId === 'google.com');
}

export function mapFirebaseAuthError(err: unknown): string {
  const code = getFirebaseAuthErrorCode(err);
  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/credential-already-in-use':
      return 'This email already has a password on another account. Sign in with that password (or reset it), or keep using Google.';
    case 'auth/provider-already-linked':
      return 'This account already has a password. Use Change Password instead.';
    case 'auth/invalid-email':
      return 'Please enter a valid username or email address.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect username/email or password.';
    case 'auth/weak-password':
      return 'Password or PIN must be at least 6 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/requires-recent-login':
      return 'Please sign out and sign back in before changing your password.';
    case 'auth/operation-not-allowed':
      return 'Email sign-in or Email Link (passwordless sign-in) is not enabled yet in Firebase Console (Authentication -> Sign-in method -> Email/Password).';
    case 'auth/invalid-action-code':
    case 'auth/expired-action-code':
      return 'This sign-in link has expired or was already used. Request a fresh link to sign in.';
    case 'auth/invalid-continue-uri':
    case 'auth/unauthorized-continue-uri':
    case 'auth/unauthorized-domain': {
      const host =
        typeof window !== 'undefined' && window.location.hostname
          ? window.location.hostname
          : 'lidlflix.co.uk';
      return `Domain "${host}" is not authorized in Firebase yet. Add "${host}" under Firebase Console -> Authentication -> Settings -> Authorized domains.`;
    }
    case 'auth/popup-closed-by-user':
      return 'Sign-in window was closed before completing.';
    default:
      return err instanceof Error ? err.message : 'Unable to complete request. Please try again.';
  }
}

export function buildFallbackAccountUser(
  firebaseUser: User,
  options?: { keyAccessVerified?: boolean }
): AccountUser {
  const isKey = isKeyAccountEmail(firebaseUser.email);
  const pending = readPendingProfileMeta(firebaseUser.uid);
  const emailPrefix = firebaseUser.email?.split('@')[0] || '';
  const username = sanitizeUsername(pending?.username || emailPrefix, firebaseUser.uid);
  const displayName = sanitizeDisplayName(
    pending?.displayName || firebaseUser.displayName || username,
    username
  );
  return {
    id: firebaseUser.uid,
    uid: firebaseUser.uid,
    email: isKey ? '' : firebaseUser.email || '',
    username,
    displayName,
    photoUrl: sanitizePhotoUrl(firebaseUser.photoURL) || undefined,
    accountType: isKey ? 'key' : 'standard',
    isKeyAccount: isKey,
    hasPassword: userHasPasswordProvider(firebaseUser),
    hasGoogleProvider: userHasGoogleProvider(firebaseUser),
    verified: false,
    suspended: false,
    emailVerified: isKey ? Boolean(options?.keyAccessVerified) : firebaseUser.emailVerified,
    createdAtMs: Date.now(),
    updatedAtMs: Date.now(),
  };
}

export async function ensureAccountUserProfiles(
  firebaseUser: User,
  preferred?: { username?: string; displayName?: string }
): Promise<AccountUser> {
  const isKey = isKeyAccountEmail(firebaseUser.email);
  if (!isKey && !firebaseUser.emailVerified) {
    return buildFallbackAccountUser(firebaseUser);
  }

  const uid = firebaseUser.uid;
  let activeKeyIdForBackfill = '';
  if (isKey) {
    try {
      const accessSnap = await getDoc(doc(db, 'userAccess', uid));
      if (!accessSnap.exists()) {
        return buildFallbackAccountUser(firebaseUser, { keyAccessVerified: false });
      }
      const accessData = accessSnap.data() as Record<string, unknown>;
      const candidateKey = typeof accessData.activeKeyId === 'string' ? accessData.activeKeyId.trim() : '';
      if (ACCESS_KEY_CODE_REGEX.test(candidateKey)) {
        activeKeyIdForBackfill = candidateKey;
      }
    } catch {
      return buildFallbackAccountUser(firebaseUser, { keyAccessVerified: false });
    }
  }
  const userPath = `users/${uid}`;
  const publicPath = `publicProfiles/${uid}`;
  const userRef = doc(db, 'users', uid);
  const publicRef = doc(db, 'publicProfiles', uid);

  let userSnap;
  try {
    userSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  let publicSnap;
  try {
    publicSnap = await getDoc(publicRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, publicPath);
  }

  const pending = readPendingProfileMeta(uid);
  const emailPrefix = firebaseUser.email?.split('@')[0] || '';
  const fallbackUsername = sanitizeUsername(
    preferred?.username || pending?.username || emailPrefix,
    uid
  );
  const fallbackDisplayName = sanitizeDisplayName(
    preferred?.displayName || pending?.displayName || firebaseUser.displayName || fallbackUsername,
    fallbackUsername
  );

  const REQUIRED_USER_KEYS = [
    'uid',
    'username',
    'displayName',
    'photoUrl',
    'verified',
    'watchlistCount',
    'historyCount',
    'createdAt',
    'updatedAt',
  ];

  if (userSnap.exists()) {
    const data = userSnap.data();
    const username = sanitizeUsername(String(data.username || fallbackUsername), uid);
    const displayName = sanitizeDisplayName(String(data.displayName || fallbackDisplayName), username);
    const verified = Boolean(data.verified);
    const suspended = Boolean(data.suspended);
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
    const day1BlessingSeen = Boolean(data.day1BlessingSeen);
    const watchlistCount = clampInt(Number(data.watchlistCount), 0, 5000, 0);
    const historyCount = clampInt(Number(data.historyCount), 0, 5000, 0);
    const photoUrl = sanitizePhotoUrl(typeof data.photoUrl === 'string' ? data.photoUrl : firebaseUser.photoURL);
    const hasCreatedTimestamp =
      data.createdAt &&
      typeof data.createdAt === 'object' &&
      'toMillis' in data.createdAt &&
      typeof (data.createdAt as Timestamp).toMillis === 'function';

    const accountType: AccountType = isKey || data.accountType === 'key' ? 'key' : 'standard';
    const dataKeys = Object.keys(data);
    const allowedUserKeys = [
      ...REQUIRED_USER_KEYS,
      'accountType',
      'suspended',
      'day1Blessed',
      'winterBlessed',
      'lgbtqBlessed',
      'activeTheme',
      'day1BlessingSeen',
    ];
    const isNormalizedUserDoc =
      dataKeys.every((k) => allowedUserKeys.includes(k)) &&
      REQUIRED_USER_KEYS.every((k) => k in data) &&
      data.uid === uid &&
      typeof data.username === 'string' &&
      /^[a-zA-Z0-9._]{3,24}$/.test(data.username) &&
      typeof data.displayName === 'string' &&
      data.displayName.length >= 1 &&
      data.displayName.length <= 40 &&
      typeof data.photoUrl === 'string' &&
      (data.photoUrl === '' ||
        (data.photoUrl.length <= 500 && data.photoUrl.startsWith('https://')) ||
        (data.photoUrl.length <= 120_000 && AVATAR_DATA_URL_REGEX.test(data.photoUrl))) &&
      typeof data.verified === 'boolean' &&
      (!('accountType' in data) || data.accountType === 'standard' || data.accountType === 'key') &&
      (!('suspended' in data) || typeof data.suspended === 'boolean') &&
      (!('day1Blessed' in data) || typeof data.day1Blessed === 'boolean') &&
      (!('winterBlessed' in data) || typeof data.winterBlessed === 'boolean') &&
      (!('lgbtqBlessed' in data) || typeof data.lgbtqBlessed === 'boolean') &&
      (!('activeTheme' in data) ||
        data.activeTheme === 'default' ||
        data.activeTheme === 'day1' ||
        data.activeTheme === 'winter' ||
        data.activeTheme === 'lgbtq') &&
      (!('day1BlessingSeen' in data) || typeof data.day1BlessingSeen === 'boolean') &&
      typeof data.watchlistCount === 'number' &&
      Number.isInteger(data.watchlistCount) &&
      typeof data.historyCount === 'number' &&
      Number.isInteger(data.historyCount) &&
      hasCreatedTimestamp;

    if (!isNormalizedUserDoc) {
      try {
        await setDoc(userRef, {
          uid,
          username,
          displayName,
          photoUrl,
          verified,
          accountType,
          suspended,
          day1Blessed,
          winterBlessed,
          lgbtqBlessed,
          activeTheme,
          day1BlessingSeen,
          watchlistCount,
          historyCount,
          createdAt: hasCreatedTimestamp ? data.createdAt : serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, userPath);
      }
    }

    if (!publicSnap.exists()) {
      try {
        await setDoc(publicRef, {
          uid,
          username,
          displayName,
          verified,
          suspended,
          day1Blessed,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, publicPath);
      }
    }

    clearPendingProfileMeta(uid);
    if (isKey && activeKeyIdForBackfill && STRICT_USERNAME_REGEX.test(username)) {
      void setDoc(doc(db, 'keySignInLookup', activeKeyIdForBackfill), {
        keyId: activeKeyIdForBackfill,
        ownerUid: uid,
        username,
        updatedAt: serverTimestamp(),
      }).catch(() => {
        // Best-effort backfill for accounts created before keySignInLookup existed
      });
    }
    return {
      id: uid,
      uid,
      email: isKey ? '' : firebaseUser.email || '',
      username,
      displayName,
      photoUrl: photoUrl || undefined,
      accountType,
      isKeyAccount: accountType === 'key',
      hasPassword: userHasPasswordProvider(firebaseUser),
      hasGoogleProvider: userHasGoogleProvider(firebaseUser),
      verified,
      suspended,
      day1Blessed,
      winterBlessed,
      lgbtqBlessed,
      activeTheme,
      day1BlessingSeen,
      emailVerified: true,
      createdAtMs: toMillis(data.createdAt),
      updatedAtMs: toMillis(data.updatedAt),
    };
  }

  // Create both private and public profiles in a single atomic batch
  const resolvedAccountType: AccountType = isKey ? 'key' : 'standard';
  const batch = writeBatch(db);
  batch.set(userRef, {
    uid,
    username: fallbackUsername,
    displayName: fallbackDisplayName,
    photoUrl: sanitizePhotoUrl(firebaseUser.photoURL),
    verified: false,
    accountType: resolvedAccountType,
    suspended: false,
    day1Blessed: false,
    winterBlessed: false,
    lgbtqBlessed: false,
    activeTheme: 'default',
    day1BlessingSeen: false,
    watchlistCount: 0,
    historyCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(publicRef, {
    uid,
    username: fallbackUsername,
    displayName: fallbackDisplayName,
    verified: false,
    suspended: false,
    day1Blessed: false,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  clearPendingProfileMeta(uid);
  return {
    id: uid,
    uid,
    email: isKey ? '' : firebaseUser.email || '',
    username: fallbackUsername,
    displayName: fallbackDisplayName,
    photoUrl: sanitizePhotoUrl(firebaseUser.photoURL) || undefined,
    accountType: resolvedAccountType,
    isKeyAccount: isKey,
    hasPassword: userHasPasswordProvider(firebaseUser),
    hasGoogleProvider: userHasGoogleProvider(firebaseUser),
    verified: false,
    suspended: false,
    day1Blessed: false,
    winterBlessed: false,
    lgbtqBlessed: false,
    activeTheme: 'default',
    day1BlessingSeen: false,
    emailVerified: true,
    createdAtMs: Date.now(),
    updatedAtMs: Date.now(),
  };
}

export async function fetchAccountProfileFromServer(uid: string): Promise<{
  displayName?: string;
  photoUrl?: string;
  verified?: boolean;
  suspended?: boolean;
  day1Blessed: boolean;
  winterBlessed: boolean;
  lgbtqBlessed: boolean;
  activeTheme: AccountThemeId;
  day1BlessingSeen: boolean;
} | null> {
  const current = auth.currentUser;
  if (!current || current.uid !== uid || !isVerifiedAuthUser(current)) {
    return null;
  }

  let snap;
  try {
    snap = await getDocFromServer(doc(db, 'users', uid));
  } catch {
    snap = await getDoc(doc(db, 'users', uid));
  }
  if (!snap.exists()) return null;

  const data = snap.data() as Record<string, unknown>;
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
    displayName:
      typeof data.displayName === 'string' && data.displayName.trim()
        ? sanitizeDisplayName(data.displayName, 'Viewer')
        : undefined,
    photoUrl:
      typeof data.photoUrl === 'string'
        ? sanitizeAvatarUrl(data.photoUrl) || ''
        : undefined,
    verified: typeof data.verified === 'boolean' ? data.verified : undefined,
    suspended: typeof data.suspended === 'boolean' ? data.suspended : undefined,
    day1Blessed,
    winterBlessed,
    lgbtqBlessed,
    activeTheme,
    day1BlessingSeen: Boolean(data.day1BlessingSeen),
  };
}

export async function registerWithEmail(input: {
  email: string;
  username: string;
  displayName?: string;
  password: string;
}): Promise<{ user: AccountUser; needsEmailVerification: boolean }> {
  const cleanEmail = input.email.trim();
  const cleanUsername = sanitizeUsername(input.username, 'viewer');
  const cleanDisplayName = sanitizeDisplayName(input.displayName || cleanUsername, cleanUsername);

  const cred = await createUserWithEmailAndPassword(auth, cleanEmail, input.password);
  savePendingProfileMeta(cred.user.uid, {
    username: cleanUsername,
    displayName: cleanDisplayName,
  });

  try {
    await updateProfile(cred.user, { displayName: cleanDisplayName });
  } catch {
    // Non-fatal
  }

  try {
    await sendEmailVerification(cred.user);
  } catch {
    // Non-fatal: user can resend from UI
  }

  const accountUser = await ensureAccountUserProfiles(cred.user, {
    username: cleanUsername,
    displayName: cleanDisplayName,
  });

  return {
    user: accountUser,
    needsEmailVerification: !cred.user.emailVerified,
  };
}

export async function registerWithAccessKeyAccount(input: {
  accessKey: string;
  username: string;
  displayName?: string;
  password: string;
}): Promise<{ user: AccountUser; pass: UserAccessPass }> {
  const keyId = normalizeKeyCodeInput(input.accessKey);
  if (!ACCESS_KEY_CODE_REGEX.test(keyId)) {
    throw new Error('Please enter a valid access key (format: LIDL-XXXX-XXXX-XXXX).');
  }

  const cleanUsername = normalizeStrictKeyUsername(input.username);
  if (!STRICT_USERNAME_REGEX.test(cleanUsername)) {
    throw new Error('Username must be 3–24 characters using letters, numbers, dots, or underscores.');
  }

  if (!input.password || input.password.length < 6 || input.password.length > 128) {
    throw new Error('Password or PIN must be at least 6 characters.');
  }

  const cleanDisplayName = sanitizeDisplayName(input.displayName || cleanUsername, cleanUsername);
  const syntheticEmail = buildKeyAccountSyntheticEmail(cleanUsername);

  // Fail fast before creating an auth user so revoked/claimed keys never leave an orphaned account
  const precheck = await checkAccessKeyBeforeSetup(keyId);
  if (precheck.state === 'not_found') {
    throw new Error('That access key does not exist. Double-check the code and try again.');
  }
  if (precheck.state === 'revoked') {
    throw new Error('This access key has been revoked by an administrator.');
  }
  if (precheck.state === 'owned_key_account') {
    throw new Error(
      `This access key is already linked to @${precheck.username}. Sign in to that account instead of creating a new one.`
    );
  }
  if (precheck.state === 'owned_standard_account') {
    throw new Error('This access key has already been redeemed by an account.');
  }

  let cred;
  try {
    cred = await createUserWithEmailAndPassword(auth, syntheticEmail, input.password);
  } catch (err) {
    const code =
      err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : '';
    if (code === 'auth/email-already-in-use') {
      throw new Error('That username is already taken. Please choose another username.');
    }
    throw new Error(mapFirebaseAuthError(err));
  }

  const uid = cred.user.uid;
  try {
    await updateProfile(cred.user, { displayName: cleanDisplayName });
  } catch {
    // Non-fatal
  }

  try {
    const pass = await runTransaction(db, async (tx) => {
      const keyRef = doc(db, 'accessKeys', keyId);
      const keySnap = await tx.get(keyRef);
      if (!keySnap.exists()) {
        throw new Error('That access key does not exist. Double-check the code and try again.');
      }

      const keyData = keySnap.data() as Record<string, unknown>;
      const status = String(keyData.status || 'unused');
      if (status === 'redeemed') {
        throw new Error('This access key has already been redeemed by an account.');
      }
      if (status === 'revoked') {
        throw new Error('This access key has been revoked by an administrator.');
      }

      const isLifetime = Boolean(keyData.isLifetime);
      const durationHours = isLifetime ? 0 : clampInt(Number(keyData.durationHours), 1, 87600, 24);
      const note = clampStr(typeof keyData.note === 'string' ? keyData.note : '', 120);
      const nowMs = Date.now();
      const expiresAtMs = isLifetime ? 0 : nowMs + durationHours * 3600000;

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
        isLifetime,
        durationHours,
        note,
        grantedByAdmin: false,
        revoked: false,
        activatedAt: serverTimestamp(),
        expiresAtMs,
        updatedAt: serverTimestamp(),
      });

      tx.set(doc(db, 'users', uid), {
        uid,
        username: cleanUsername,
        displayName: cleanDisplayName,
        photoUrl: '',
        verified: false,
        accountType: 'key',
        suspended: false,
        day1Blessed: false,
        winterBlessed: false,
        lgbtqBlessed: false,
        activeTheme: 'default',
        day1BlessingSeen: false,
        watchlistCount: 0,
        historyCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(doc(db, 'publicProfiles', uid), {
        uid,
        username: cleanUsername,
        displayName: cleanDisplayName,
        verified: false,
        suspended: false,
        day1Blessed: false,
        updatedAt: serverTimestamp(),
      });

      tx.set(doc(db, 'keySignInLookup', keyId), {
        keyId,
        ownerUid: uid,
        username: cleanUsername,
        updatedAt: serverTimestamp(),
      });

      return {
        uid,
        activeKeyId: keyId,
        isLifetime,
        durationHours,
        note,
        grantedByAdmin: false,
        revoked: false,
        activatedAtMs: nowMs,
        expiresAtMs,
        updatedAtMs: nowMs,
      } satisfies UserAccessPass;
    });

    clearPendingProfileMeta(uid);
    const nowMs = Date.now();
    const accountUser: AccountUser = {
      id: uid,
      uid,
      email: '',
      username: cleanUsername,
      displayName: cleanDisplayName,
      accountType: 'key',
      isKeyAccount: true,
      hasPassword: true,
      hasGoogleProvider: false,
      verified: false,
      suspended: false,
      day1Blessed: false,
      winterBlessed: false,
      lgbtqBlessed: false,
      activeTheme: 'default',
      day1BlessingSeen: false,
      emailVerified: true,
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
    };

    return { user: accountUser, pass };
  } catch (err) {
    // Roll back the temporary auth user so no orphaned account or burned username remains
    try {
      await deleteUser(cred.user);
    } catch {
      try {
        await signOut(auth);
      } catch {
        // Ignore cleanup failure
      }
    }
    throw err instanceof Error ? err : new Error('Unable to activate access key. Please try again.');
  }
}

export async function loginWithEmail(input: {
  email: string;
  password: string;
}): Promise<AccountUser> {
  const rawIdentifier = input.email.trim();
  let resolvedEmail = rawIdentifier;

  if (!rawIdentifier.includes('@')) {
    const looksLikeKey =
      rawIdentifier.toUpperCase().startsWith(ACCESS_KEY_PREFIX) ||
      isFullAccessKeyFormat(rawIdentifier);

    if (looksLikeKey) {
      const normalizedKey = normalizeKeyCodeInput(rawIdentifier);
      if (!ACCESS_KEY_CODE_REGEX.test(normalizedKey)) {
        throw new Error('Please enter a complete access key (LIDL-XXXX-XXXX-XXXX).');
      }
      const keyMatch = await lookupKeySignInAccount(normalizedKey);
      if (keyMatch.state === 'revoked') {
        throw new Error(
          'This access key was revoked by an administrator. Sign in with your username and password, or redeem a new access key.'
        );
      }
      if (keyMatch.state !== 'active') {
        throw new Error(
          'No Key Account was found for this key. If it is a brand-new key, switch to "Use Access Key" to activate it and create your username.'
        );
      }
      resolvedEmail = buildKeyAccountSyntheticEmail(keyMatch.username);
    } else {
      const cleanUsername = normalizeStrictKeyUsername(rawIdentifier);
      if (!STRICT_USERNAME_REGEX.test(cleanUsername)) {
        throw new Error('Please enter a valid access key, username, or email address.');
      }
      resolvedEmail = buildKeyAccountSyntheticEmail(cleanUsername);
    }
  }

  const cred = await signInWithEmailAndPassword(auth, resolvedEmail, input.password);
  return ensureAccountUserProfiles(cred.user);
}

export async function loginWithGooglePopup(): Promise<AccountUser> {
  const cred = await signInWithPopup(auth, googleProvider);
  return ensureAccountUserProfiles(cred.user);
}

export async function requestPasswordReset(email: string): Promise<void> {
  const clean = email.trim();
  if (!clean.includes('@') || isKeyAccountEmail(clean)) {
    throw new Error(
      'Key accounts do not use email resets. Change your password/PIN in Account Settings, or contact an admin for help.'
    );
  }
  await sendPasswordResetEmail(auth, clean);
}

const EMAIL_LINK_HANDOFF_ID_REGEX = /^el_[A-Za-z0-9]{24,48}$/;
const EMAIL_LINK_OOB_CODE_REGEX = /^[A-Za-z0-9_-]{10,256}$/;
const EMAIL_LINK_HANDOFF_TTL_MS = 3 * 60 * 1000;
const PENDING_EMAIL_LINK_MAX_AGE_MS = 15 * 60 * 1000;

export interface PendingEmailLinkRequest {
  email: string;
  handoffId: string;
  createdAtMs: number;
}

export interface IncomingEmailLinkInfo {
  oobCode: string;
  handoffId: string | null;
  deviceLabel: string;
}

export function isValidEmailLinkHandoffId(id: string | null | undefined): id is string {
  return typeof id === 'string' && EMAIL_LINK_HANDOFF_ID_REGEX.test(id);
}

function generateEmailLinkHandoffId(): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = new Uint8Array(32);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let token = '';
  for (let i = 0; i < bytes.length; i += 1) {
    token += alphabet[bytes[i] % alphabet.length];
  }
  return `el_${token}`;
}

export function readPendingEmailLinkRequest(): PendingEmailLinkRequest | null {
  try {
    const raw = (window.localStorage.getItem(EMAIL_LINK_STORAGE_KEY) || '').trim();
    if (!raw) return null;
    if (raw.startsWith('{')) {
      const parsed = JSON.parse(raw) as Partial<PendingEmailLinkRequest>;
      const email = typeof parsed.email === 'string' ? parsed.email.trim() : '';
      const handoffId = typeof parsed.handoffId === 'string' ? parsed.handoffId.trim() : '';
      const createdAtMs =
        typeof parsed.createdAtMs === 'number' && Number.isFinite(parsed.createdAtMs)
          ? parsed.createdAtMs
          : 0;
      if (!email || !isValidEmailLinkHandoffId(handoffId)) return null;
      if (createdAtMs > 0 && Date.now() - createdAtMs > PENDING_EMAIL_LINK_MAX_AGE_MS) {
        clearStoredEmailLinkAddress();
        return null;
      }
      return { email, handoffId, createdAtMs: createdAtMs || Date.now() };
    }
    // Backward compatibility with legacy plain-email storage
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) {
      return { email: raw, handoffId: '', createdAtMs: Date.now() };
    }
    return null;
  } catch {
    return null;
  }
}

export function readStoredEmailLinkAddress(): string {
  return readPendingEmailLinkRequest()?.email || '';
}

export function clearStoredEmailLinkAddress(): void {
  try {
    window.localStorage.removeItem(EMAIL_LINK_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function isCurrentUrlEmailSignInLink(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return isSignInWithEmailLink(auth, window.location.href);
  } catch {
    return false;
  }
}

export function parseIncomingEmailLinkInfo(): IncomingEmailLinkInfo | null {
  if (!isCurrentUrlEmailSignInLink()) return null;
  try {
    const href = window.location.href;
    const url = new URL(href);
    const parsedAction = parseActionCodeURL(href);
    const oobCode = (parsedAction?.code || url.searchParams.get('oobCode') || '').trim();

    let rawHandoff = (url.searchParams.get('handoff') || '').trim();
    let rawDevice = (url.searchParams.get('device') || '').trim();

    if ((!rawHandoff || !rawDevice) && url.hash.includes('?')) {
      const hashParams = new URLSearchParams(url.hash.slice(url.hash.indexOf('?') + 1));
      if (!rawHandoff) rawHandoff = (hashParams.get('handoff') || '').trim();
      if (!rawDevice) rawDevice = (hashParams.get('device') || '').trim();
    }

    if ((!rawHandoff || !rawDevice) && parsedAction?.continueUrl) {
      try {
        const cont = new URL(parsedAction.continueUrl);
        if (!rawHandoff) rawHandoff = (cont.searchParams.get('handoff') || '').trim();
        if (!rawDevice) rawDevice = (cont.searchParams.get('device') || '').trim();
      } catch {
        // Ignore invalid continueUrl
      }
    }

    return {
      oobCode,
      handoffId: isValidEmailLinkHandoffId(rawHandoff) ? rawHandoff : null,
      deviceLabel: rawDevice.slice(0, 60) || 'Another Device',
    };
  } catch {
    return null;
  }
}

export async function requestEmailSignInLink(email: string): Promise<PendingEmailLinkRequest> {
  const clean = email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean) || isKeyAccountEmail(clean)) {
    throw new Error(
      'Enter a real email address (Key accounts sign in with their key/username and PIN instead).'
    );
  }
  const handoffId = generateEmailLinkHandoffId();
  const deviceLabel = detectFriendlyDeviceLabel();
  const baseUrl = `${window.location.origin}${window.location.pathname || '/'}`;
  const qs = new URLSearchParams({
    handoff: handoffId,
    device: deviceLabel,
  });
  const actionCodeSettings: ActionCodeSettings = {
    url: `${baseUrl}?${qs.toString()}#/browse`,
    handleCodeInApp: true,
  };
  await sendSignInLinkToEmail(auth, clean, actionCodeSettings);
  const record: PendingEmailLinkRequest = {
    email: clean,
    handoffId,
    createdAtMs: Date.now(),
  };
  try {
    window.localStorage.setItem(EMAIL_LINK_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Non-fatal: user can still confirm email when opening the link
  }
  return record;
}

export async function approveEmailLinkHandoffOnPhone(input: {
  handoffId: string;
  oobCode: string;
}): Promise<void> {
  const current = auth.currentUser;
  if (!current || !current.emailVerified) {
    throw new Error('Please sign in with a verified account on this device first to approve.');
  }
  if (!isValidEmailLinkHandoffId(input.handoffId)) {
    throw new Error('This cross-device sign-in link is invalid or expired.');
  }
  const cleanCode = input.oobCode.trim();
  if (!EMAIL_LINK_OOB_CODE_REGEX.test(cleanCode)) {
    throw new Error('This sign-in link code is missing or expired. Request a new link.');
  }

  const path = `emailLinkHandoffs/${input.handoffId}`;
  try {
    await setDoc(doc(db, 'emailLinkHandoffs', input.handoffId), {
      id: input.handoffId,
      approvedByUid: current.uid,
      oobCode: cleanCode,
      expiresAtMs: Date.now() + EMAIL_LINK_HANDOFF_TTL_MS,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  try {
    const cleanUrl = `${window.location.origin}${window.location.pathname || '/'}#/browse`;
    window.history.replaceState(null, '', cleanUrl);
  } catch {
    // Non-fatal
  }
}

export function subscribeToEmailLinkHandoff(
  handoffId: string,
  onOobCode: (oobCode: string) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  if (!isValidEmailLinkHandoffId(handoffId)) {
    return () => {};
  }
  const ref = doc(db, 'emailLinkHandoffs', handoffId);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as Record<string, unknown>;
      const oobCode = typeof data.oobCode === 'string' ? data.oobCode.trim() : '';
      const expiresAtMs = typeof data.expiresAtMs === 'number' ? data.expiresAtMs : 0;
      if (!EMAIL_LINK_OOB_CODE_REGEX.test(oobCode)) return;
      if (expiresAtMs > 0 && expiresAtMs < Date.now()) return;
      onOobCode(oobCode);
    },
    (err) => {
      onError?.(err);
    }
  );
}

export async function completeEmailSignInWithOobCode(
  emailInput: string,
  oobCode: string,
  handoffId?: string
): Promise<AccountUser> {
  const clean = emailInput.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean) || isKeyAccountEmail(clean)) {
    throw new Error('Please enter a valid email address.');
  }
  const cleanCode = oobCode.trim();
  if (!EMAIL_LINK_OOB_CODE_REGEX.test(cleanCode)) {
    throw new Error('This sign-in link has expired or is invalid. Request a fresh link.');
  }
  const apiKey = String(auth.app.options.apiKey || '');
  const reconstructedLink = `${window.location.origin}${window.location.pathname || '/'}?apiKey=${encodeURIComponent(apiKey)}&oobCode=${encodeURIComponent(cleanCode)}&mode=signIn`;

  const cred = await signInWithEmailLink(auth, clean, reconstructedLink);
  clearStoredEmailLinkAddress();

  if (isValidEmailLinkHandoffId(handoffId)) {
    void deleteDoc(doc(db, 'emailLinkHandoffs', handoffId)).catch(() => {
      // Best-effort cleanup
    });
  }
  return ensureAccountUserProfiles(cred.user);
}

export async function completeEmailSignInLink(emailInput: string): Promise<AccountUser> {
  const clean = emailInput.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean) || isKeyAccountEmail(clean)) {
    throw new Error('Please enter the email address where you received the sign-in link.');
  }
  if (!isCurrentUrlEmailSignInLink()) {
    throw new Error('This link is no longer valid. Please request a fresh sign-in link.');
  }
  const cred = await signInWithEmailLink(auth, clean, window.location.href);
  clearStoredEmailLinkAddress();
  try {
    const cleanUrl = `${window.location.origin}${window.location.pathname || '/'}#/browse`;
    window.history.replaceState(null, '', cleanUrl);
  } catch {
    // Non-fatal
  }
  return ensureAccountUserProfiles(cred.user);
}

export async function resendVerificationForCurrentUser(): Promise<void> {
  const current = auth.currentUser;
  if (!current) {
    throw new Error('Please sign in first.');
  }
  if (isKeyAccountEmail(current.email)) {
    return;
  }
  await sendEmailVerification(current);
}

export async function reloadCurrentUserAndEnsureProfiles(): Promise<AccountUser | null> {
  const current = auth.currentUser;
  if (!current) return null;
  await current.reload();
  await current.getIdToken(true);
  return ensureAccountUserProfiles(current);
}

export async function updateFirebaseDisplayName(
  uid: string,
  displayName: string
): Promise<string> {
  const current = auth.currentUser;
  if (!current || current.uid !== uid) {
    throw new Error('Please sign in first.');
  }
  if (!isVerifiedAuthUser(current)) {
    throw new Error('Please verify your email before editing your profile.');
  }

  const clean = sanitizeDisplayName(displayName, current.displayName || 'Viewer');
  try {
    await updateProfile(current, { displayName: clean });
  } catch {
    // Continue to Firestore update
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid), {
    displayName: clean,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'publicProfiles', uid), {
    displayName: clean,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }

  return clean;
}

export async function updateFirebasePhotoUrl(
  uid: string,
  photoUrl: string
): Promise<string> {
  const current = auth.currentUser;
  if (!current || current.uid !== uid) {
    throw new Error('Please sign in first.');
  }

  const clean = sanitizeAvatarUrl(photoUrl);
  if (clean === '' || clean.startsWith('https://')) {
    try {
      await updateProfile(current, { photoURL: clean || null });
    } catch {
      // Continue to Firestore update
    }
  }

  if (isVerifiedAuthUser(current)) {
    try {
      await updateDoc(doc(db, 'users', uid), {
        photoUrl: clean,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
    }
  }

  return clean;
}

export async function updateFirebaseThemePreference(
  uid: string,
  activeTheme: AccountThemeId,
  options?: { markSeen?: boolean }
): Promise<{ activeTheme: AccountThemeId; day1BlessingSeen?: boolean }> {
  const current = auth.currentUser;
  if (!current || current.uid !== uid) {
    throw new Error('Please sign in first.');
  }
  if (!isVerifiedAuthUser(current)) {
    throw new Error('Please verify your email before updating theme preferences.');
  }

  const nextTheme: AccountThemeId =
    activeTheme === 'day1' || activeTheme === 'winter' || activeTheme === 'lgbtq'
      ? activeTheme
      : 'default';
  const payload: Record<string, unknown> = {
    activeTheme: nextTheme,
    updatedAt: serverTimestamp(),
  };
  if (options?.markSeen) {
    payload.day1BlessingSeen = true;
  }

  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }

  return {
    activeTheme: nextTheme,
    day1BlessingSeen: options?.markSeen ? true : undefined,
  };
}

export async function markFirebaseDay1BlessingSeen(uid: string): Promise<void> {
  const current = auth.currentUser;
  if (!current || current.uid !== uid || !isVerifiedAuthUser(current)) {
    return;
  }

  try {
    await updateDoc(doc(db, 'users', uid), {
      day1BlessingSeen: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function changeFirebaseUserPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const current = auth.currentUser;
  if (!current || !current.email) {
    throw new Error('Please sign in with your password first.');
  }
  const credential = EmailAuthProvider.credential(current.email, currentPassword);
  await reauthenticateWithCredential(current, credential);
  await updatePassword(current, newPassword);
}

/**
 * Adds an email + password credential to the signed-in account (e.g. a Google
 * account) so the same user can later sign in with email and password.
 */
export async function setFirebaseUserPassword(newPassword: string): Promise<void> {
  const current = auth.currentUser;
  if (!current || !current.email) {
    throw new Error('Sign in with Google first, then create your password.');
  }
  if (newPassword.length < 6 || newPassword.length > 128) {
    throw new Error('Password must be at least 6 characters.');
  }
  if (userHasPasswordProvider(current) && !userHasGoogleProvider(current)) {
    throw new Error('This account already has a password. Use Change Password instead.');
  }

  if (userHasPasswordProvider(current)) {
    // Google-linked account that already has a password: overwrite it after a
    // fresh Google re-auth (satisfies Firebase's recent-login requirement).
    try {
      try {
        await updatePassword(current, newPassword);
      } catch (err) {
        if (getFirebaseAuthErrorCode(err) !== 'auth/requires-recent-login') {
          throw err;
        }
        await reauthenticateWithPopup(current, googleProvider);
        await updatePassword(current, newPassword);
      }
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
    return;
  }

  const credential = EmailAuthProvider.credential(current.email, newPassword);
  try {
    try {
      await linkWithCredential(current, credential);
    } catch (err) {
      if (getFirebaseAuthErrorCode(err) !== 'auth/requires-recent-login') {
        throw err;
      }
      if (!userHasGoogleProvider(current)) {
        throw err;
      }
      await reauthenticateWithPopup(current, googleProvider);
      await linkWithCredential(current, credential);
    }
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
}

export async function logoutFirebaseUser(): Promise<void> {
  await signOut(auth);
}

export function isMainProfileId(profileId?: string | null): boolean {
  return !profileId || profileId === 'profile_main';
}

export function resolveLibraryCollectionSegments(
  uid: string,
  profileId: string | null | undefined,
  kind: 'watchlist' | 'history'
): [string, ...string[]] {
  if (isMainProfileId(profileId)) {
    return ['users', uid, kind];
  }
  return ['users', uid, 'profiles', sanitizeProfileId(profileId || ''), kind];
}

export function resolveLibraryCollectionPath(
  uid: string,
  profileId: string | null | undefined,
  kind: 'watchlist' | 'history'
): string {
  return resolveLibraryCollectionSegments(uid, profileId, kind).join('/');
}

export function mapWatchlistDoc(id: string, data: Record<string, unknown>): WatchlistRecord {
  return {
    mediaId: String(data.mediaId || id),
    tmdbId: clampInt(Number(data.tmdbId), 1, 999999999, 1),
    mediaType: data.mediaType === 'tv' ? 'tv' : 'movie',
    title: clampStr(String(data.title || 'Untitled'), 200),
    posterPath: sanitizeTmdbPath(String(data.posterPath || '')),
    backdropPath: sanitizeTmdbPath(String(data.backdropPath || '')),
    releaseYear: clampStr(String(data.releaseYear || ''), 10),
    voteAverage: clampNum(Number(data.voteAverage), 0, 10, 0),
    addedAtMs: toMillis(data.addedAt),
  };
}

export function mapHistoryDoc(id: string, data: Record<string, unknown>): HistoryRecord {
  return {
    mediaId: String(data.mediaId || id),
    tmdbId: clampInt(Number(data.tmdbId), 1, 999999999, 1),
    mediaType: data.mediaType === 'tv' ? 'tv' : 'movie',
    title: clampStr(String(data.title || 'Untitled'), 200),
    posterPath: sanitizeTmdbPath(String(data.posterPath || '')),
    backdropPath: sanitizeTmdbPath(String(data.backdropPath || '')),
    releaseYear: clampStr(String(data.releaseYear || ''), 10),
    voteAverage: clampNum(Number(data.voteAverage), 0, 10, 0),
    seasonNumber: clampInt(Number(data.seasonNumber), 0, 200, 0),
    episodeNumber: clampInt(Number(data.episodeNumber), 0, 2000, 0),
    episodeTitle: clampStr(String(data.episodeTitle || ''), 200),
    progressSeconds: clampNum(Number(data.progressSeconds), 0, 86400, 0),
    durationSeconds: clampNum(Number(data.durationSeconds), 0, 86400, 0),
    completed: Boolean(data.completed),
    lastWatchedAtMs: toMillis(data.lastWatchedAt),
  };
}

export async function fetchLibraryFromFirestore(
  uid: string,
  profileId?: string | null
): Promise<AccountLibrarySnapshot> {
  const watchSegs = resolveLibraryCollectionSegments(uid, profileId, 'watchlist');
  const histSegs = resolveLibraryCollectionSegments(uid, profileId, 'history');
  const watchlistPath = watchSegs.join('/');
  const historyPath = histSegs.join('/');

  let watchSnap;
  try {
    watchSnap = await getDocs(
      query(collection(db, ...watchSegs), where('ownerId', '==', uid), limit(500))
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, watchlistPath);
  }

  let histSnap;
  try {
    histSnap = await getDocs(
      query(collection(db, ...histSegs), where('ownerId', '==', uid), limit(500))
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, historyPath);
  }

  const watchlist = watchSnap.docs
    .map((d) => mapWatchlistDoc(d.id, d.data() as Record<string, unknown>))
    .sort((a, b) => b.addedAtMs - a.addedAtMs);

  const history = histSnap.docs
    .map((d) => mapHistoryDoc(d.id, d.data() as Record<string, unknown>))
    .sort((a, b) => b.lastWatchedAtMs - a.lastWatchedAtMs);

  return {
    watchlist,
    history,
    syncedAtMs: Date.now(),
  };
}

async function updateProfileCounts(
  uid: string,
  counts: { watchlistCount?: number; historyCount?: number }
): Promise<void> {
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (typeof counts.watchlistCount === 'number') {
    payload.watchlistCount = clampInt(counts.watchlistCount, 0, 5000, 0);
  }
  if (typeof counts.historyCount === 'number') {
    payload.historyCount = clampInt(counts.historyCount, 0, 5000, 0);
  }
  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch {
    // Non-fatal if profile doc count update cannot run yet
  }
}

export async function mergeLibraryToFirestore(
  uid: string,
  guestWatchlist: WatchlistRecord[],
  guestHistory: HistoryRecord[],
  profileId?: string | null
): Promise<AccountLibrarySnapshot> {
  const isMain = isMainProfileId(profileId);
  const watchSegs = resolveLibraryCollectionSegments(uid, profileId, 'watchlist');
  const histSegs = resolveLibraryCollectionSegments(uid, profileId, 'history');
  const existing = await fetchLibraryFromFirestore(uid, profileId);
  const existingWatchIds = new Set(existing.watchlist.map((w) => w.mediaId));
  const existingHistIds = new Set(existing.history.map((h) => h.mediaId));

  const newWatchlistItems = guestWatchlist.filter(
    (w) => /^[a-zA-Z0-9_-]{1,128}$/.test(w.mediaId) && w.tmdbId >= 1 && !existingWatchIds.has(w.mediaId)
  );
  const newHistoryItems = guestHistory.filter(
    (h) => /^[a-zA-Z0-9_-]{1,128}$/.test(h.mediaId) && h.tmdbId >= 1 && !existingHistIds.has(h.mediaId)
  );

  const ops: Array<() => Promise<void>> = [];
  if (newWatchlistItems.length > 0 || newHistoryItems.length > 0) {
    const batch = writeBatch(db);
    let countInBatch = 0;

    for (const item of newWatchlistItems.slice(0, 200)) {
      batch.set(doc(db, ...watchSegs, item.mediaId), {
        mediaId: item.mediaId,
        ownerId: uid,
        tmdbId: clampInt(item.tmdbId, 1, 999999999, 1),
        mediaType: item.mediaType === 'tv' ? 'tv' : 'movie',
        title: clampStr(item.title, 200) || 'Untitled',
        posterPath: sanitizeTmdbPath(item.posterPath),
        backdropPath: sanitizeTmdbPath(item.backdropPath),
        releaseYear: clampStr(item.releaseYear, 10),
        voteAverage: clampNum(item.voteAverage, 0, 10, 0),
        addedAt: serverTimestamp(),
      });
      countInBatch += 1;
    }

    for (const item of newHistoryItems.slice(0, 200)) {
      batch.set(doc(db, ...histSegs, item.mediaId), {
        mediaId: item.mediaId,
        ownerId: uid,
        tmdbId: clampInt(item.tmdbId, 1, 999999999, 1),
        mediaType: item.mediaType === 'tv' ? 'tv' : 'movie',
        title: clampStr(item.title, 200) || 'Untitled',
        posterPath: sanitizeTmdbPath(item.posterPath),
        backdropPath: sanitizeTmdbPath(item.backdropPath),
        releaseYear: clampStr(item.releaseYear, 10),
        voteAverage: clampNum(item.voteAverage, 0, 10, 0),
        seasonNumber: clampInt(item.seasonNumber, 0, 200, 0),
        episodeNumber: clampInt(item.episodeNumber, 0, 2000, 0),
        episodeTitle: clampStr(item.episodeTitle, 200),
        progressSeconds: clampNum(item.progressSeconds, 0, 86400, 0),
        durationSeconds: clampNum(item.durationSeconds, 0, 86400, 0),
        completed: Boolean(item.completed),
        lastWatchedAt: serverTimestamp(),
      });
      countInBatch += 1;
    }

    if (countInBatch > 0) {
      const writePath = isMain ? `users/${uid}` : `users/${uid}/profiles/${sanitizeProfileId(profileId || '')}`;
      ops.push(async () => {
        try {
          await batch.commit();
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, writePath);
        }
      });
    }
  }

  for (const op of ops) {
    await op();
  }

  const mergedWatchlist = [...newWatchlistItems, ...existing.watchlist].sort(
    (a, b) => b.addedAtMs - a.addedAtMs
  );
  const mergedHistory = [...newHistoryItems, ...existing.history].sort(
    (a, b) => b.lastWatchedAtMs - a.lastWatchedAtMs
  );

  const mergedNewCount = newWatchlistItems.length + newHistoryItems.length;
  if (mergedNewCount > 0 && isMain) {
    await updateProfileCounts(uid, {
      watchlistCount: mergedWatchlist.length,
      historyCount: mergedHistory.length,
    });
  }

  return {
    watchlist: mergedWatchlist,
    history: mergedHistory,
    syncedAtMs: Date.now(),
    mergedNewCount,
  };
}

export async function putWatchlistItemInFirestore(
  uid: string,
  item: WatchlistRecord,
  nextCount: number,
  profileId?: string | null
): Promise<void> {
  const segs = resolveLibraryCollectionSegments(uid, profileId, 'watchlist');
  const path = `${segs.join('/')}/${item.mediaId}`;
  try {
    await setDoc(doc(db, ...segs, item.mediaId), {
      mediaId: item.mediaId,
      ownerId: uid,
      tmdbId: clampInt(item.tmdbId, 1, 999999999, 1),
      mediaType: item.mediaType === 'tv' ? 'tv' : 'movie',
      title: clampStr(item.title, 200) || 'Untitled',
      posterPath: sanitizeTmdbPath(item.posterPath),
      backdropPath: sanitizeTmdbPath(item.backdropPath),
      releaseYear: clampStr(item.releaseYear, 10),
      voteAverage: clampNum(item.voteAverage, 0, 10, 0),
      addedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
  if (isMainProfileId(profileId)) {
    await updateProfileCounts(uid, { watchlistCount: nextCount });
  }
}

export async function deleteWatchlistItemInFirestore(
  uid: string,
  mediaId: string,
  nextCount: number,
  profileId?: string | null
): Promise<void> {
  const segs = resolveLibraryCollectionSegments(uid, profileId, 'watchlist');
  const path = `${segs.join('/')}/${mediaId}`;
  try {
    await deleteDoc(doc(db, ...segs, mediaId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
  if (isMainProfileId(profileId)) {
    await updateProfileCounts(uid, { watchlistCount: nextCount });
  }
}

export async function putHistoryItemInFirestore(
  uid: string,
  item: HistoryRecord,
  nextCount: number,
  profileId?: string | null
): Promise<void> {
  const segs = resolveLibraryCollectionSegments(uid, profileId, 'history');
  const path = `${segs.join('/')}/${item.mediaId}`;
  try {
    await setDoc(doc(db, ...segs, item.mediaId), {
      mediaId: item.mediaId,
      ownerId: uid,
      tmdbId: clampInt(item.tmdbId, 1, 999999999, 1),
      mediaType: item.mediaType === 'tv' ? 'tv' : 'movie',
      title: clampStr(item.title, 200) || 'Untitled',
      posterPath: sanitizeTmdbPath(item.posterPath),
      backdropPath: sanitizeTmdbPath(item.backdropPath),
      releaseYear: clampStr(item.releaseYear, 10),
      voteAverage: clampNum(item.voteAverage, 0, 10, 0),
      seasonNumber: clampInt(item.seasonNumber, 0, 200, 0),
      episodeNumber: clampInt(item.episodeNumber, 0, 2000, 0),
      episodeTitle: clampStr(item.episodeTitle, 200),
      progressSeconds: clampNum(item.progressSeconds, 0, 86400, 0),
      durationSeconds: clampNum(item.durationSeconds, 0, 86400, 0),
      completed: Boolean(item.completed),
      lastWatchedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
  if (isMainProfileId(profileId)) {
    await updateProfileCounts(uid, { historyCount: nextCount });
  }
}

export async function deleteHistoryItemInFirestore(
  uid: string,
  mediaId: string,
  nextCount: number,
  profileId?: string | null
): Promise<void> {
  const segs = resolveLibraryCollectionSegments(uid, profileId, 'history');
  const path = `${segs.join('/')}/${mediaId}`;
  try {
    await deleteDoc(doc(db, ...segs, mediaId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
  if (isMainProfileId(profileId)) {
    await updateProfileCounts(uid, { historyCount: nextCount });
  }
}

// ==========================================
// Cross-Device Family Profile Sync
// ==========================================

export interface SyncableFamilyProfile {
  id: string;
  name: string;
  avatarColor: string;
  avatarIcon: string;
  avatarUrl?: string;
  preferences?: {
    favoriteGenres: number[];
    autoplayNextEpisode: boolean;
    defaultSubtitles: string;
  };
  isMain?: boolean;
  createdAt: number;
}

function sanitizeProfileHexColor(color: string | undefined): string {
  const clean = (color || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(clean) ? clean : '#0050AA';
}

function sanitizeProfileId(raw: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  return clean || 'profile_main';
}

function sanitizeFavoriteGenres(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<number>();
  const out: number[] = [];
  for (const item of raw) {
    const n = Math.round(Number(item));
    if (Number.isFinite(n) && n > 0 && n < 1000000 && !seen.has(n)) {
      seen.add(n);
      out.push(n);
      if (out.length >= 20) break;
    }
  }
  return out;
}

export function mapFamilyProfileDoc(
  docId: string,
  data: Record<string, unknown>
): SyncableFamilyProfile {
  const id = typeof data.id === 'string' && data.id ? data.id : docId;
  const isMain = id === 'profile_main' || Boolean(data.isMain);
  const avatarUrl = sanitizeAvatarUrl(typeof data.avatarUrl === 'string' ? data.avatarUrl : '') || undefined;
  return {
    id,
    name: clampStr(typeof data.name === 'string' ? data.name : '', 24) || (isMain ? 'Main' : 'Viewer'),
    avatarColor: sanitizeProfileHexColor(typeof data.avatarColor === 'string' ? data.avatarColor : undefined),
    avatarIcon: clampStr(typeof data.avatarIcon === 'string' ? data.avatarIcon : '', 24) || 'smile',
    avatarUrl,
    preferences: {
      favoriteGenres: sanitizeFavoriteGenres(data.favoriteGenres),
      autoplayNextEpisode:
        typeof data.autoplayNextEpisode === 'boolean' ? data.autoplayNextEpisode : true,
      defaultSubtitles:
        clampStr(typeof data.defaultSubtitles === 'string' ? data.defaultSubtitles : '', 20) || 'off',
    },
    isMain,
    createdAt:
      typeof data.createdAtMs === 'number' && Number.isFinite(data.createdAtMs)
        ? Math.round(data.createdAtMs)
        : Date.now(),
  };
}

export async function fetchFamilyProfilesFromFirestore(
  uid: string
): Promise<SyncableFamilyProfile[]> {
  const path = `users/${uid}/profiles`;
  let snap;
  try {
    snap = await getDocs(
      query(collection(db, 'users', uid, 'profiles'), where('ownerId', '==', uid), limit(10))
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }

  return snap.docs
    .map((d) => mapFamilyProfileDoc(d.id, d.data() as Record<string, unknown>))
    .sort((a, b) => {
      if (a.isMain && !b.isMain) return -1;
      if (!a.isMain && b.isMain) return 1;
      return a.createdAt - b.createdAt;
    });
}

export async function saveFamilyProfileToFirestore(
  uid: string,
  profile: SyncableFamilyProfile
): Promise<void> {
  const safeId = sanitizeProfileId(profile.id);
  const path = `users/${uid}/profiles/${safeId}`;
  const isMain = safeId === 'profile_main';
  const createdAtMs =
    typeof profile.createdAt === 'number' && Number.isFinite(profile.createdAt) && profile.createdAt >= 0
      ? Math.min(4102444800000, Math.round(profile.createdAt))
      : Date.now();
  const cloudAvatarUrl = sanitizeAvatarUrl(profile.avatarUrl);

  try {
    await setDoc(doc(db, 'users', uid, 'profiles', safeId), {
      id: safeId,
      ownerId: uid,
      name: clampStr(profile.name, 24) || (isMain ? 'Main' : 'Viewer'),
      avatarColor: sanitizeProfileHexColor(profile.avatarColor),
      avatarIcon: clampStr(profile.avatarIcon, 24) || 'smile',
      avatarUrl: cloudAvatarUrl,
      favoriteGenres: sanitizeFavoriteGenres(profile.preferences?.favoriteGenres),
      autoplayNextEpisode:
        typeof profile.preferences?.autoplayNextEpisode === 'boolean'
          ? profile.preferences.autoplayNextEpisode
          : true,
      defaultSubtitles: clampStr(profile.preferences?.defaultSubtitles, 20) || 'off',
      isMain,
      createdAtMs,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteFamilyProfileFromFirestore(
  uid: string,
  profileId: string
): Promise<void> {
  const safeId = sanitizeProfileId(profileId);
  if (safeId === 'profile_main') return;
  const path = `users/${uid}/profiles/${safeId}`;
  try {
    const [watchSnap, histSnap] = await Promise.all([
      getDocs(query(collection(db, 'users', uid, 'profiles', safeId, 'watchlist'), where('ownerId', '==', uid), limit(200))),
      getDocs(query(collection(db, 'users', uid, 'profiles', safeId, 'history'), where('ownerId', '==', uid), limit(200))),
    ]);
    const batch = writeBatch(db);
    watchSnap.docs.forEach((d) => batch.delete(d.ref));
    histSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'users', uid, 'profiles', safeId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

