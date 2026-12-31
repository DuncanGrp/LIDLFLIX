import crypto from 'crypto';
import type { Express, NextFunction, Request, Response } from 'express';
import type {
  AdminCatalogItem,
  AdminCatalogSource,
  AdminMediaType,
  FeedbackStatus,
  FeedbackTopic,
} from '../src/types/admin.ts';
import {
  addCustomCatalogItem,
  addFeedback,
  deleteCustomCatalogItem,
  deleteFeedbackById,
  getAdminCredential,
  getOrCreateSessionSecret,
  listCustomCatalog,
  listFeedback,
  saveAdminCredential,
  updateFeedbackStatus,
} from './adminStore.ts';
import {
  deleteUserAccount,
  findUserById,
  listAllUsersWithCounts,
  toPublicUser,
  updateUserDisplayName,
  updateUserPasswordHash,
  updateUserVerified,
} from './userStore.ts';
import { deleteCommentById, deleteCommentsByUser } from './commentStore.ts';

const TOKEN_TTL_MS = 8 * 60 * 60 * 1000;

const loginIpAttempts = new Map<string, number[]>();
const claimIpAttempts = new Map<string, number[]>();
const feedbackIpAttempts = new Map<string, number[]>();

function getSessionSecret(): string {
  const configured = (process.env.ADMIN_SESSION_SECRET || '').trim();
  return configured || getOrCreateSessionSecret();
}

function getEnvAdminPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

function getEnvAdminSetupToken(): string {
  return (process.env.ADMIN_SETUP_TOKEN || '').trim();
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

function verifyAdminPassword(candidate: string): boolean {
  if (!candidate || typeof candidate !== 'string') return false;
  const envPass = getEnvAdminPasscode();
  if (envPass) {
    return timingSafeUtf8Equal(candidate, envPass);
  }
  const stored = getAdminCredential();
  if (!stored) return false;
  const derived = hashPasswordScrypt(candidate, stored.salt);
  return timingSafeHexEqual(derived, stored.hash);
}

function signAdminToken(): { token: string; expiresAtMs: number } {
  const now = Date.now();
  const expiresAtMs = now + TOKEN_TTL_MS;
  const payload = Buffer.from(
    JSON.stringify({ role: 'admin', iat: now, exp: expiresAtMs }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  return { token: `${payload}.${sig}`, expiresAtMs };
}

function verifyAdminToken(token: string): boolean {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return false;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadB64)
    .digest('base64url');

  if (!timingSafeUtf8Equal(sig, expectedSig)) return false;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    if (parsed.role !== 'admin') return false;
    if (typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return false;
    return true;
  } catch {
    return false;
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

function applyTrustedCors(req: Request, res: Response, next: NextFunction): void {
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
  if (origin && isAllowedOrigin(origin, req)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Accept, Content-Type, Authorization, X-Intro-Filename'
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

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.get('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match ? match[1].trim() : '';
  if (!verifyAdminToken(token)) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  next();
}

function isRateLimited(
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

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

function sanitizeMultiline(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\r\n/g, '\n').trim().slice(0, maxLen);
}

function sanitizeHttpsOrTmdbPath(raw: unknown, maxLen = 500): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, maxLen);
  if (!trimmed) return '';
  if (/^\/[a-zA-Z0-9_\-.]+$/.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') return parsed.toString();
  } catch {
    return '';
  }
  return '';
}

function sanitizeRequiredHttpsUrl(raw: unknown, maxLen = 800): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, maxLen);
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') return parsed.toString();
  } catch {
    return '';
  }
  return '';
}

export function attachAdminRoutes(app: Express): void {
  // Public CORS for feedback submission & reading published admin catalog items
  app.use('/api/feedback', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Accept, Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use('/api/catalog/custom', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Accept, Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Strict origin-checked CORS for authenticated Admin routes (never wildcard *)
  app.use('/api/admin', applyTrustedCors);

  if (!getEnvAdminPasscode() && !getAdminCredential()) {
    console.warn(
      '[admin] No passcode admin configured: set ADMIN_PASSCODE, or ADMIN_SETUP_TOKEN to allow one-time /api/admin/claim setup.'
    );
  }

  // Public: submit movie request or feedback from Welcome screen
  app.post('/api/feedback', (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(feedbackIpAttempts, ip, 5 * 60_000, 15)) {
      res.status(429).json({ error: 'Too many submissions. Please wait a few minutes.' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const name = sanitizeText(body.name, 80);
    const email = sanitizeText(body.email, 120);
    const uid = sanitizeText(body.uid, 128);
    const topicRaw = sanitizeText(body.topic, 40);
    const message = sanitizeMultiline(body.message, 1000);

    if (!name || !email || !message) {
      res.status(400).json({ error: 'Name, email address, and message are required.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const allowedTopics: FeedbackTopic[] = [
      'Title Request',
      'Playback Feedback',
      'Video Not Playing',
      'General Question',
    ];
    const topic: FeedbackTopic = allowedTopics.includes(topicRaw as FeedbackTopic)
      ? (topicRaw as FeedbackTopic)
      : 'Title Request';

    const saved = addFeedback({
      id: `fb_${crypto.randomUUID()}`,
      uid,
      name,
      email,
      topic,
      message,
      status: 'pending',
      createdAtMs: Date.now(),
    });

    res.status(201).json({ ok: true, id: saved.id, email: saved.email });
  });

  // Public: list published Admin-added movies and TV shows
  app.get('/api/catalog/custom', (_req: Request, res: Response) => {
    res.json({ items: listCustomCatalog() });
  });

  // Admin auth status (never returns hashes or passcodes)
  app.get('/api/admin/status', (_req: Request, res: Response) => {
    const hasEnv = Boolean(getEnvAdminPasscode());
    const hasClaimed = Boolean(getAdminCredential());
    res.json({
      configured: hasEnv || hasClaimed,
      needsSetup: !hasEnv && !hasClaimed,
    });
  });

  // One-time first-run admin password setup.
  // Only enabled when ADMIN_SETUP_TOKEN is configured and the request presents it;
  // otherwise anyone who finds this public endpoint could claim admin.
  app.post('/api/admin/claim', (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(claimIpAttempts, ip, 15 * 60_000, 5)) {
      res.status(429).json({ error: 'Too many setup attempts. Please wait a few minutes.' });
      return;
    }

    if (getEnvAdminPasscode() || getAdminCredential()) {
      res.status(409).json({
        error: 'Admin password is already configured. Please unlock using your password.',
      });
      return;
    }

    const setupToken = getEnvAdminSetupToken();
    if (!setupToken) {
      res.status(403).json({
        error:
          'Initial admin setup is disabled. Set ADMIN_PASSCODE or ADMIN_SETUP_TOKEN in the server environment.',
      });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const providedToken = typeof body.setupToken === 'string' ? body.setupToken.trim() : '';
    if (!providedToken || !timingSafeUtf8Equal(providedToken, setupToken)) {
      res.status(403).json({ error: 'Invalid admin setup token.' });
      return;
    }

    const password = typeof body.password === 'string' ? body.password.trim() : '';
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPasswordScrypt(password, salt);
    saveAdminCredential({ salt, hash, updatedAtMs: Date.now() });

    const session = signAdminToken();
    res.status(201).json(session);
  });

  // Admin login
  app.post('/api/admin/login', (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(loginIpAttempts, ip, 5 * 60_000, 15)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait a few minutes.' });
      return;
    }

    if (!getEnvAdminPasscode() && !getAdminCredential()) {
      res.status(409).json({
        error: 'No admin password has been set yet. Complete initial setup first.',
      });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const password = typeof body.password === 'string' ? body.password : '';
    if (!verifyAdminPassword(password)) {
      res.status(401).json({ error: 'Incorrect admin password.' });
      return;
    }

    const session = signAdminToken();
    res.json(session);
  });

  // Protected: list feedback & requests
  app.get('/api/admin/feedback', requireAdminAuth, (_req: Request, res: Response) => {
    res.json({ items: listFeedback() });
  });

  // Protected: update feedback status (pending <-> added)
  app.patch('/api/admin/feedback/:id', requireAdminAuth, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 100);
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const status = body.status === 'added' ? 'added' : body.status === 'pending' ? 'pending' : null;
    if (!id || !status) {
      res.status(400).json({ error: 'Valid feedback ID and status ("pending" or "added") are required.' });
      return;
    }

    const updated = updateFeedbackStatus(id, status as FeedbackStatus);
    if (!updated) {
      res.status(404).json({ error: 'Request entry not found.' });
      return;
    }
    res.json({ item: updated });
  });

  // Protected: delete feedback entry
  app.delete('/api/admin/feedback/:id', requireAdminAuth, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 100);
    if (!id || !deleteFeedbackById(id)) {
      res.status(404).json({ error: 'Request entry not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // Protected: list custom catalog items
  app.get('/api/admin/catalog', requireAdminAuth, (_req: Request, res: Response) => {
    res.json({ items: listCustomCatalog() });
  });

  // Protected: add movie or TV show (from catalog search or custom stream URL)
  app.post('/api/admin/catalog', requireAdminAuth, (req: Request, res: Response) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const source: AdminCatalogSource = body.source === 'catalog' ? 'catalog' : 'custom';
    const mediaType: AdminMediaType = body.mediaType === 'tv' ? 'tv' : 'movie';
    const title = sanitizeText(body.title, 140);
    const yearRaw = sanitizeText(body.year, 10);
    const year = /^\d{4}$/.test(yearRaw) ? yearRaw : '';
    const genre = sanitizeText(body.genre, 60) || 'Drama';
    const overview = sanitizeMultiline(body.overview, 800);
    const posterUrl = sanitizeHttpsOrTmdbPath(body.posterUrl, 500);
    const backdropUrl = sanitizeHttpsOrTmdbPath(body.backdropUrl, 500);
    const voteRaw = typeof body.voteAverage === 'number' ? body.voteAverage : Number(body.voteAverage);
    const voteAverage = Number.isFinite(voteRaw) ? Math.min(10, Math.max(0, Number(voteRaw.toFixed(1)))) : 0;

    if (!title) {
      res.status(400).json({ error: 'Title is required.' });
      return;
    }

    let tmdbId: number | undefined;
    let streamUrl: string | undefined;

    if (source === 'catalog') {
      const parsedId =
        typeof body.tmdbId === 'number' ? body.tmdbId : Number(body.tmdbId);
      if (!Number.isSafeInteger(parsedId) || parsedId <= 0) {
        res.status(400).json({ error: 'A valid catalog title ID is required.' });
        return;
      }
      tmdbId = parsedId;

      const existing = listCustomCatalog().find(
        (c) => c.source === 'catalog' && c.mediaType === mediaType && c.tmdbId === tmdbId
      );
      if (existing) {
        res.status(409).json({ error: `"${title}" is already in your Admin additions.` });
        return;
      }
    } else {
      streamUrl = sanitizeRequiredHttpsUrl(body.streamUrl, 800);
      if (!streamUrl) {
        res.status(400).json({
          error: 'Custom entries require a valid https:// video or embed URL.',
        });
        return;
      }
    }

    const item: AdminCatalogItem = {
      id: source === 'catalog' ? `cat_${mediaType}_${tmdbId}` : `custom_${crypto.randomUUID()}`,
      source,
      mediaType,
      tmdbId,
      title,
      year,
      genre,
      overview,
      posterUrl,
      backdropUrl,
      streamUrl,
      voteAverage,
      createdAtMs: Date.now(),
    };

    const created = addCustomCatalogItem(item);
    res.status(201).json({ item: created });
  });

  // Protected: remove Admin-added movie or TV show
  app.delete('/api/admin/catalog/:id', requireAdminAuth, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 120);
    if (!id || !deleteCustomCatalogItem(id)) {
      res.status(404).json({ error: 'Catalog addition not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // Protected: list all registered viewer accounts with library counts
  app.get('/api/admin/users', requireAdminAuth, (_req: Request, res: Response) => {
    res.json({ users: listAllUsersWithCounts() });
  });

  // Protected: update viewer account display name or reset password
  app.patch('/api/admin/users/:id', requireAdminAuth, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 120);
    const existingUser = id ? findUserById(id) : null;
    if (!existingUser) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;

    const hasDisplayName = typeof body.displayName === 'string';
    const hasNewPassword = typeof body.newPassword === 'string' && body.newPassword.length > 0;
    const hasVerified = typeof body.verified === 'boolean';

    if (!hasDisplayName && !hasNewPassword && !hasVerified) {
      res
        .status(400)
        .json({ error: 'Provide a display name, new password, or verified status to update.' });
      return;
    }

    let updated = existingUser;
    if (hasDisplayName) {
      const cleanName = sanitizeText(body.displayName, 40);
      if (!cleanName) {
        res.status(400).json({ error: 'Display name must be between 1 and 40 characters.' });
        return;
      }
      const renamed = updateUserDisplayName(id, cleanName);
      if (renamed) updated = renamed;
    }

    if (hasNewPassword) {
      const nextPass = body.newPassword as string;
      if (nextPass.length < 6 || nextPass.length > 128) {
        res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
        return;
      }
      const nextSalt = crypto.randomBytes(16).toString('hex');
      const nextHash = hashPasswordScrypt(nextPass, nextSalt);
      const repassed = updateUserPasswordHash(id, nextSalt, nextHash);
      if (repassed) updated = repassed;
    }

    if (hasVerified) {
      const reverified = updateUserVerified(id, body.verified as boolean);
      if (reverified) updated = reverified;
    }

    res.json({ user: toPublicUser(updated) });
  });

  // Protected: delete a viewer account and its synced library
  app.delete('/api/admin/users/:id', requireAdminAuth, (req: Request, res: Response) => {
    const id = sanitizeText(req.params.id, 120);
    if (!id || !deleteUserAccount(id)) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    deleteCommentsByUser(id);
    res.json({ ok: true });
  });

  // Protected: delete any comment from a watch page
  app.delete(
    '/api/admin/comments/:commentId',
    requireAdminAuth,
    (req: Request, res: Response) => {
      const commentId = sanitizeText(req.params.commentId, 120);
      if (!commentId || !deleteCommentById(commentId)) {
        res.status(404).json({ error: 'Comment not found.' });
        return;
      }
      res.json({ ok: true });
    }
  );
}
