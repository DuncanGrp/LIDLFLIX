import crypto from 'crypto';
import type { Express, NextFunction, Request, Response } from 'express';
import type { HistoryRecord, MediaKind, WatchlistRecord } from '../src/types/tmdb.ts';
import {
  createUserAccount,
  findUserById,
  findUserByUsername,
  getUserLibrary,
  mergeUserLibrary,
  removeUserHistoryItem,
  removeUserWatchlistItem,
  toPublicUser,
  updateUserDisplayName,
  updateUserPasswordHash,
  upsertUserHistoryItem,
  upsertUserWatchlistItem,
  type StoredUserAccount,
} from './userStore.ts';

const EPHEMERAL_USER_SESSION_KEY = crypto.randomBytes(32).toString('hex');
const USER_TOKEN_TTL_MS = 14 * 24 * 60 * 60 * 1000;

const authIpAttempts = new Map<string, number[]>();

export interface AuthenticatedRequest extends Request {
  authUser?: StoredUserAccount;
}

function getSessionSecret(): string {
  const configured = (
    process.env.USER_SESSION_SECRET ||
    process.env.ADMIN_SESSION_SECRET ||
    ''
  ).trim();
  return configured || EPHEMERAL_USER_SESSION_KEY;
}

function hashPasswordScrypt(password: string, saltHex: string): string {
  return crypto.scryptSync(password, saltHex, 64).toString('hex');
}

function timingSafeHexEqual(hexA: string, hexB: string): boolean {
  if (!hexA || !hexB || hexA.length !== hexB.length) return false;
  const bufA = Buffer.from(hexA, 'hex');
  const bufB = Buffer.from(hexB, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function timingSafeUtf8Equal(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function signUserToken(userId: string): { token: string; expiresAtMs: number } {
  const now = Date.now();
  const expiresAtMs = now + USER_TOKEN_TTL_MS;
  const payload = Buffer.from(
    JSON.stringify({ role: 'user', sub: userId, iat: now, exp: expiresAtMs }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  return { token: `${payload}.${sig}`, expiresAtMs };
}

function verifyUserToken(token: string): string | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadB64)
    .digest('base64url');

  if (!timingSafeUtf8Equal(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      role?: string;
      sub?: string;
      exp?: number;
    };
    if (parsed.role !== 'user' || typeof parsed.sub !== 'string' || !parsed.sub) {
      return null;
    }
    if (typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return null;
    }
    return parsed.sub;
  } catch {
    return null;
  }
}

function isAllowedOrigin(origin: string | undefined, req: Request): boolean {
  if (!origin) return true;
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }

  const host = parsed.hostname.toLowerCase();
  const reqHost = (req.get('x-forwarded-host') || req.get('host') || '').split(':')[0].toLowerCase();

  if (reqHost && host === reqHost) return true;
  if (host === 'localhost' || host === '127.0.0.1') return true;
  if (host === 'lidlflix.co.uk' || host === 'www.lidlflix.co.uk') return true;
  if (host.endsWith('.github.io') || host.endsWith('.run.app') || host.endsWith('.onrender.com')) {
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  }

  const appUrl = (process.env.APP_URL || '').trim();
  if (appUrl) {
    try {
      const appOrigin = new URL(appUrl).origin;
      if (origin === appOrigin) return true;
    } catch {
      // Ignore malformed APP_URL
    }
  }
  return false;
}

const SESSION_COOKIE_NAME = 'lidlflix_user_session';

function parseCookieHeader(cookieHeader: string | undefined, name: string): string {
  if (!cookieHeader) return '';
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === name) {
      const rawVal = pair.slice(idx + 1).trim();
      try {
        return decodeURIComponent(rawVal);
      } catch {
        return rawVal;
      }
    }
  }
  return '';
}

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = (req.get('x-forwarded-proto') || '').split(',')[0].trim().toLowerCase();
  return proto === 'https';
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const maxAgeSec = Math.floor(USER_TOKEN_TTL_MS / 1000);
  const encoded = encodeURIComponent(token);
  if (isHttpsRequest(req)) {
    res.append(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encoded}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.append(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encoded}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; SameSite=Lax`
    );
  }
}

function clearSessionCookie(req: Request, res: Response): void {
  if (isHttpsRequest(req)) {
    res.append(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.append(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`
    );
  }
}

export function applyTrustedCors(req: Request, res: Response, next: NextFunction): void {
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
  if (origin && isAllowedOrigin(origin, req)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Accept, Content-Type, Authorization, X-Requested-With'
  );
  if (req.method === 'OPTIONS') {
    if (origin && !isAllowedOrigin(origin, req)) {
      res.status(403).end();
      return;
    }
    res.status(204).end();
    return;
  }
  next();
}

function resolveUserFromRequest(req: Request): {
  user: StoredUserAccount | null;
  viaCookie: boolean;
} {
  const authHeader = req.get('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const bearerToken = match ? match[1].trim() : '';
  if (bearerToken) {
    const userId = verifyUserToken(bearerToken);
    return { user: userId ? findUserById(userId) : null, viaCookie: false };
  }

  const cookieToken = parseCookieHeader(req.headers.cookie, SESSION_COOKIE_NAME);
  if (cookieToken) {
    const userId = verifyUserToken(cookieToken);
    return { user: userId ? findUserById(userId) : null, viaCookie: true };
  }

  return { user: null, viaCookie: false };
}

function hasValidCookieMutationGuard(req: Request): boolean {
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin : '';
  const xrw = (req.get('x-requested-with') || '').trim();
  if (origin && !isAllowedOrigin(origin, req)) {
    return false;
  }
  if (origin && isAllowedOrigin(origin, req)) {
    return true;
  }
  return xrw === 'LIDLFLIX';
}

export function requireUserAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const { user, viaCookie } = resolveUserFromRequest(req);
  if (!user) {
    res.status(401).json({ error: 'Please sign in to access your account.' });
    return;
  }
  if (
    viaCookie &&
    req.method !== 'GET' &&
    req.method !== 'HEAD' &&
    req.method !== 'OPTIONS' &&
    !hasValidCookieMutationGuard(req)
  ) {
    res.status(403).json({ error: 'Cross-site request validation failed.' });
    return;
  }
  req.authUser = user;
  next();
}

export function isRateLimited(
  map: Map<string, number[]>,
  ip: string,
  windowMs: number,
  maxHits: number
): boolean {
  const now = Date.now();
  const recent = (map.get(ip) || []).filter((t) => now - t < windowMs);
  if (recent.length >= maxHits) {
    map.set(ip, recent);
    return true;
  }
  recent.push(now);
  map.set(ip, recent);
  return false;
}

export function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

function sanitizeTmdbPath(raw: unknown): string {
  const trimmed = sanitizeText(raw, 200);
  if (!trimmed) return '';
  return /^\/[a-zA-Z0-9_\-.]+$/.test(trimmed) ? trimmed : '';
}

function clampNum(raw: unknown, min: number, max: number, fallback = 0): number {
  const val = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

function clampInt(raw: unknown, min: number, max: number, fallback = 0): number {
  return Math.round(clampNum(raw, min, max, fallback));
}

function sanitizeMediaId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^(movie|tv)_-?[1-9]\d{0,10}$/.test(trimmed)) return null;
  return trimmed;
}

function sanitizeWatchlistRecord(raw: unknown): WatchlistRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const mediaType: MediaKind = rec.mediaType === 'tv' ? 'tv' : 'movie';
  const tmdbId = clampInt(rec.tmdbId, -999999999, 999999999, 0);
  if (tmdbId === 0) return null;

  const mediaId = `${mediaType}_${tmdbId}`;
  const title = sanitizeText(rec.title, 200);
  if (!title) return null;

  return {
    mediaId,
    tmdbId,
    mediaType,
    title,
    posterPath: sanitizeTmdbPath(rec.posterPath),
    backdropPath: sanitizeTmdbPath(rec.backdropPath),
    releaseYear: sanitizeText(rec.releaseYear, 10),
    voteAverage: Number(clampNum(rec.voteAverage, 0, 10, 0).toFixed(1)),
    addedAtMs: clampInt(rec.addedAtMs, 0, 9999999999999, Date.now()),
  };
}

function sanitizeHistoryRecord(raw: unknown): HistoryRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const mediaType: MediaKind = rec.mediaType === 'tv' ? 'tv' : 'movie';
  const tmdbId = clampInt(rec.tmdbId, -999999999, 999999999, 0);
  if (tmdbId === 0) return null;

  const mediaId = `${mediaType}_${tmdbId}`;
  const title = sanitizeText(rec.title, 200);
  if (!title) return null;

  return {
    mediaId,
    tmdbId,
    mediaType,
    title,
    posterPath: sanitizeTmdbPath(rec.posterPath),
    backdropPath: sanitizeTmdbPath(rec.backdropPath),
    releaseYear: sanitizeText(rec.releaseYear, 10),
    voteAverage: Number(clampNum(rec.voteAverage, 0, 10, 0).toFixed(1)),
    seasonNumber: clampInt(rec.seasonNumber, 0, 200, 0),
    episodeNumber: clampInt(rec.episodeNumber, 0, 2000, 0),
    episodeTitle: sanitizeText(rec.episodeTitle, 200),
    progressSeconds: clampNum(rec.progressSeconds, 0, 86400, 0),
    durationSeconds: clampNum(rec.durationSeconds, 0, 86400, 0),
    completed: Boolean(rec.completed),
    lastWatchedAtMs: clampInt(rec.lastWatchedAtMs, 0, 9999999999999, Date.now()),
  };
}

function validateUsername(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^[a-zA-Z0-9._]{3,24}$/.test(trimmed)) return null;
  return trimmed;
}

export function attachUserRoutes(app: Express): void {
  app.use('/api/auth', applyTrustedCors);
  app.use('/api/account', applyTrustedCors);

  // Create a new username + password account
  app.post('/api/auth/register', (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(authIpAttempts, ip, 5 * 60_000, 25)) {
      res.status(429).json({ error: 'Too many attempts. Please wait a few minutes and try again.' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const username = validateUsername(body.username);
    if (!username) {
      res.status(400).json({
        error: 'Username must be 3–24 characters using only letters, numbers, dots, or underscores.',
      });
      return;
    }

    const password = typeof body.password === 'string' ? body.password : '';
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }

    if (findUserByUsername(username)) {
      res.status(409).json({
        error: 'That username is already taken. Try a different username or sign in.',
      });
      return;
    }

    const displayNameInput = sanitizeText(body.displayName, 40);
    const displayName = displayNameInput || username;
    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPasswordScrypt(password, salt);

    const created = createUserAccount({
      username,
      displayName,
      salt,
      passwordHash,
    });
    const session = signUserToken(created.id);
    setSessionCookie(req, res, session.token);
    res.status(201).json({
      ...session,
      user: toPublicUser(created),
    });
  });

  // Sign in with username + password
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(authIpAttempts, ip, 5 * 60_000, 30)) {
      res.status(429).json({ error: 'Too many sign-in attempts. Please wait a few minutes.' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const usernameRaw = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!usernameRaw || !password) {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }

    const user = findUserByUsername(usernameRaw);
    if (!user) {
      res.status(401).json({ error: 'Incorrect username or password.' });
      return;
    }

    const candidateHash = hashPasswordScrypt(password, user.salt);
    if (!timingSafeHexEqual(candidateHash, user.passwordHash)) {
      res.status(401).json({ error: 'Incorrect username or password.' });
      return;
    }

    const session = signUserToken(user.id);
    setSessionCookie(req, res, session.token);
    res.json({
      ...session,
      user: toPublicUser(user),
    });
  });

  // Restore session cleanly on page load without console 401 noise
  app.get('/api/auth/session', (req: Request, res: Response) => {
    const { user } = resolveUserFromRequest(req);
    if (!user) {
      res.json({ authenticated: false, user: null });
      return;
    }
    res.json({ authenticated: true, user: toPublicUser(user) });
  });

  // Sign out and clear HttpOnly session cookie
  app.post('/api/auth/logout', (req: Request, res: Response) => {
    if (!hasValidCookieMutationGuard(req)) {
      res.status(403).json({ error: 'Cross-site request validation failed.' });
      return;
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  // Get current authenticated user profile
  app.get('/api/auth/me', requireUserAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ user: toPublicUser(req.authUser!) });
  });

  // Update display name
  app.patch('/api/auth/profile', requireUserAuth, (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const displayName = sanitizeText(body.displayName, 40);
    if (!displayName) {
      res.status(400).json({ error: 'Display name must be between 1 and 40 characters.' });
      return;
    }

    const updated = updateUserDisplayName(req.authUser!.id, displayName);
    if (!updated) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    res.json({ user: toPublicUser(updated) });
  });

  // Change password
  app.post('/api/auth/password', requireUserAuth, (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

    if (!currentPassword || newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be between 6 and 128 characters.' });
      return;
    }

    const user = req.authUser!;
    const currentHash = hashPasswordScrypt(currentPassword, user.salt);
    if (!timingSafeHexEqual(currentHash, user.passwordHash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }

    const nextSalt = crypto.randomBytes(16).toString('hex');
    const nextHash = hashPasswordScrypt(newPassword, nextSalt);
    updateUserPasswordHash(user.id, nextSalt, nextHash);
    res.json({ ok: true });
  });

  // Read full synced My List & Continue Watching
  app.get('/api/account/library', requireUserAuth, (req: AuthenticatedRequest, res: Response) => {
    const lib = getUserLibrary(req.authUser!.id);
    res.json({
      watchlist: lib.watchlist,
      history: lib.history,
      syncedAtMs: lib.updatedAtMs,
    });
  });

  // Merge local guest saves into user's synced library on sign-in / sign-up
  app.post(
    '/api/account/library/merge',
    requireUserAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
        string,
        unknown
      >;
      const rawWatchlist = Array.isArray(body.watchlist) ? body.watchlist.slice(0, 200) : [];
      const rawHistory = Array.isArray(body.history) ? body.history.slice(0, 200) : [];

      const guestWatchlist: WatchlistRecord[] = [];
      for (const item of rawWatchlist) {
        const clean = sanitizeWatchlistRecord(item);
        if (clean) guestWatchlist.push(clean);
      }

      const guestHistory: HistoryRecord[] = [];
      for (const item of rawHistory) {
        const clean = sanitizeHistoryRecord(item);
        if (clean) guestHistory.push(clean);
      }

      const { library, mergedNewCount } = mergeUserLibrary(
        req.authUser!.id,
        guestWatchlist,
        guestHistory
      );
      res.json({
        watchlist: library.watchlist,
        history: library.history,
        syncedAtMs: library.updatedAtMs,
        mergedNewCount,
      });
    }
  );

  // Add or update a My List item
  app.put(
    '/api/account/library/watchlist',
    requireUserAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const clean = sanitizeWatchlistRecord(req.body);
      if (!clean) {
        res.status(400).json({ error: 'Invalid watchlist item.' });
        return;
      }
      const lib = upsertUserWatchlistItem(req.authUser!.id, clean);
      res.json({
        watchlist: lib.watchlist,
        history: lib.history,
        syncedAtMs: lib.updatedAtMs,
      });
    }
  );

  // Remove a My List item
  app.delete(
    '/api/account/library/watchlist/:mediaId',
    requireUserAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const mediaId = sanitizeMediaId(req.params.mediaId);
      if (!mediaId) {
        res.status(400).json({ error: 'Invalid media ID.' });
        return;
      }
      const lib = removeUserWatchlistItem(req.authUser!.id, mediaId);
      res.json({
        watchlist: lib.watchlist,
        history: lib.history,
        syncedAtMs: lib.updatedAtMs,
      });
    }
  );

  // Save Continue Watching progress
  app.put(
    '/api/account/library/history',
    requireUserAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const clean = sanitizeHistoryRecord(req.body);
      if (!clean) {
        res.status(400).json({ error: 'Invalid watch history item.' });
        return;
      }
      const lib = upsertUserHistoryItem(req.authUser!.id, clean);
      res.json({
        watchlist: lib.watchlist,
        history: lib.history,
        syncedAtMs: lib.updatedAtMs,
      });
    }
  );

  // Remove Continue Watching entry
  app.delete(
    '/api/account/library/history/:mediaId',
    requireUserAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const mediaId = sanitizeMediaId(req.params.mediaId);
      if (!mediaId) {
        res.status(400).json({ error: 'Invalid media ID.' });
        return;
      }
      const lib = removeUserHistoryItem(req.authUser!.id, mediaId);
      res.json({
        watchlist: lib.watchlist,
        history: lib.history,
        syncedAtMs: lib.updatedAtMs,
      });
    }
  );
}
