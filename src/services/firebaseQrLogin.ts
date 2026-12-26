import {
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreErrors';
import type { AccountUser } from '../types/account';
import { isFullAccessKeyFormat, isKeyAccountEmail, normalizeKeyCodeInput } from './firebaseAccount';

export type QrLoginAccountType = 'key' | 'google' | 'email';

export interface QrLoginSessionPayload {
  id: string;
  approvedByUid: string;
  accountType: QrLoginAccountType;
  username: string;
  displayName: string;
  loginHint: string;
  expiresAtMs: number;
}

export const QR_SESSION_TTL_MS = 3 * 60 * 1000; // 3 minutes
const QR_SESSION_ID_REGEX = /^qr_[A-Za-z0-9]{24,48}$/;
const SESSION_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

export function isValidQrSessionId(raw: string | null | undefined): boolean {
  if (!raw || typeof raw !== 'string') return false;
  return QR_SESSION_ID_REGEX.test(raw.trim());
}

export function generateQrSessionId(): string {
  const bytes = new Uint8Array(32);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let body = '';
  for (let i = 0; i < bytes.length; i += 1) {
    body += SESSION_ALPHABET[bytes[i] % SESSION_ALPHABET.length];
  }
  return `qr_${body}`;
}

export function detectFriendlyDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Another Device';
  const ua = navigator.userAgent || '';

  let os = 'Desktop';
  if (/SmartTV|Tizen|Web0S|AppleTV|Roku|FireTV|Android TV|BRAVIA|AFT/i.test(ua)) {
    os = 'Smart TV';
  } else if (/iPad|Macintosh/i.test(ua) && typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1) {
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

export function buildQrLoginScanUrl(sessionId: string, deviceLabel: string): string {
  if (typeof window === 'undefined') {
    return `#/qr-login/${sessionId}`;
  }
  const cleanOrigin = window.location.origin;
  const cleanPath = window.location.pathname || '/';
  const qs = new URLSearchParams();
  if (deviceLabel.trim()) {
    qs.set('device', deviceLabel.trim().slice(0, 60));
  }
  const queryStr = qs.toString();
  return `${cleanOrigin}${cleanPath}#/qr-login/${encodeURIComponent(sessionId)}${
    queryStr ? `?${queryStr}` : ''
  }`;
}

export function maskEmailForHint(email: string | null | undefined): string {
  const trimmed = (email || '').trim().toLowerCase();
  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 0 || atIdx === trimmed.length - 1) return '';
  const local = trimmed.slice(0, atIdx);
  const domain = trimmed.slice(atIdx + 1);
  if (local.length <= 2) {
    return `${local[0]}***@${domain}`.slice(0, 80);
  }
  return `${local[0]}***${local[local.length - 1]}@${domain}`.slice(0, 80);
}

export function detectSignedInAccountType(): QrLoginAccountType {
  const current = auth.currentUser;
  if (!current) return 'email';
  if (isKeyAccountEmail(current.email)) return 'key';
  const providers = current.providerData || [];
  if (providers.some((p) => p?.providerId === 'google.com')) {
    return 'google';
  }
  return 'email';
}

export async function approveQrLoginSessionOnPhone(input: {
  sessionId: string;
  user: AccountUser;
  activeKeyId?: string | null;
}): Promise<QrLoginSessionPayload> {
  const sessionId = input.sessionId.trim();
  if (!isValidQrSessionId(sessionId)) {
    throw new Error('This QR code is invalid. Please generate a fresh QR code on the other device.');
  }

  const current = auth.currentUser;
  if (!current || current.uid !== input.user.uid) {
    throw new Error('Please sign in on your phone first.');
  }

  const isKey = isKeyAccountEmail(current.email) || input.user.isKeyAccount;
  if (!isKey && !current.emailVerified) {
    throw new Error('Please verify your email address before using QR Quick Sign-In.');
  }

  const accountType: QrLoginAccountType = isKey ? 'key' : detectSignedInAccountType();
  const cleanUsername = (input.user.username || 'viewer').trim().slice(0, 24);
  const cleanDisplayName = (input.user.displayName || cleanUsername).trim().slice(0, 40) || 'Viewer';

  let loginHint = '';
  if (accountType === 'key') {
    const candidateKey = input.activeKeyId ? normalizeKeyCodeInput(input.activeKeyId) : '';
    loginHint = isFullAccessKeyFormat(candidateKey) ? candidateKey : cleanUsername;
  } else if (accountType === 'email') {
    loginHint = maskEmailForHint(current.email || input.user.email);
  }

  const expiresAtMs = Date.now() + QR_SESSION_TTL_MS;
  const sessionRef = doc(db, 'qrLoginSessions', sessionId);

  try {
    const existingSnap = await getDoc(sessionRef);
    if (existingSnap.exists()) {
      throw new Error('This QR code was already used. Generate a new code on the other device.');
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('already used')) {
      throw err;
    }
    // Non-fatal: proceed to create (rules block overwrite via allow update: if false)
  }

  try {
    await setDoc(sessionRef, {
      id: sessionId,
      approvedByUid: current.uid,
      accountType,
      username: cleanUsername,
      displayName: cleanDisplayName,
      loginHint: loginHint.slice(0, 80),
      expiresAtMs,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `qrLoginSessions/${sessionId}`);
  }

  return {
    id: sessionId,
    approvedByUid: current.uid,
    accountType,
    username: cleanUsername,
    displayName: cleanDisplayName,
    loginHint: loginHint.slice(0, 80),
    expiresAtMs,
  };
}

export function subscribeToQrLoginSession(
  sessionId: string,
  onApproved: (payload: QrLoginSessionPayload) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!isValidQrSessionId(sessionId)) {
    return () => {};
  }

  return onSnapshot(
    doc(db, 'qrLoginSessions', sessionId),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as Record<string, unknown>;
      const expiresAtMs = Number(data.expiresAtMs || 0);
      if (!Number.isFinite(expiresAtMs) || Date.now() > expiresAtMs) {
        return;
      }

      const rawType = data.accountType;
      const accountType: QrLoginAccountType =
        rawType === 'key' || rawType === 'google' ? rawType : 'email';

      onApproved({
        id: String(data.id || sessionId),
        approvedByUid: String(data.approvedByUid || ''),
        accountType,
        username: String(data.username || '').slice(0, 24),
        displayName: String(data.displayName || '').slice(0, 40),
        loginHint: String(data.loginHint || '').slice(0, 80),
        expiresAtMs,
      });
    },
    (err) => {
      onError?.(err instanceof Error ? err : new Error('Lost connection while waiting for phone scan.'));
    }
  );
}

export async function cleanupQrLoginSession(sessionId: string): Promise<void> {
  if (!isValidQrSessionId(sessionId)) return;
  try {
    await deleteDoc(doc(db, 'qrLoginSessions', sessionId));
  } catch {
    // Non-fatal cleanup
  }
}
