import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { Express, Request, Response } from 'express';
import { closeWatchPartyRoomByAdmin, getActiveWatchPartyRoomsSummary } from './watchParty.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ADMIN_EMAIL = 'tylertroth2929@gmail.com';
const PRESENCE_TTL_MS = 65_000;
const MAX_SESSIONS = 5000;
const FIREBASE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

interface PresenceRecord {
  sessionId: string;
  displayName: string;
  isAuthenticated: boolean;
  view: string;
  watchingTitle: string;
  mediaType: '' | 'movie' | 'tv';
  tmdbId: number;
  customId: string;
  partyCode: string;
  lastSeenMs: number;
}

interface JwkKey {
  kid: string;
  kty: string;
  alg?: string;
  use?: string;
  n: string;
  e: string;
}

let cachedProjectId: string | null = null;
let jwksCache: { keys: Map<string, crypto.KeyObject>; expiresAtMs: number } = {
  keys: new Map(),
  expiresAtMs: 0,
};

const activePresenceMap = new Map<string, PresenceRecord>();

function getFirebaseProjectId(): string {
  if (cachedProjectId) return cachedProjectId;
  try {
    const configPath = path.resolve(__dirname, '../firebase-applet-config.json');
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as { projectId?: string };
    if (parsed.projectId && typeof parsed.projectId === 'string') {
      cachedProjectId = parsed.projectId;
      return cachedProjectId;
    }
  } catch {
    // Fallback below
  }
  return 'cryptic-catalyst-4cf5x';
}

function clampStr(val: unknown, max: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\r\n\t]+/g, ' ').trim().slice(0, max);
}

function pruneStalePresence(): void {
  const cutoff = Date.now() - PRESENCE_TTL_MS;
  for (const [key, record] of activePresenceMap.entries()) {
    if (record.lastSeenMs < cutoff) {
      activePresenceMap.delete(key);
    }
  }
}

async function getFirebasePublicKeys(): Promise<Map<string, crypto.KeyObject>> {
  const now = Date.now();
  if (jwksCache.keys.size > 0 && now < jwksCache.expiresAtMs) {
    return jwksCache.keys;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(FIREBASE_JWKS_URL, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`JWKS fetch failed (${res.status})`);
    }
    const cacheControl = res.headers.get('cache-control') || '';
    const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
    const maxAgeMs = maxAgeMatch ? Math.max(60, Number(maxAgeMatch[1])) * 1000 : 3600 * 1000;

    const data = (await res.json()) as { keys?: JwkKey[] };
    const nextMap = new Map<string, crypto.KeyObject>();
    for (const jwk of data.keys || []) {
      if (!jwk.kid) continue;
      try {
        const keyObj = crypto.createPublicKey({ key: jwk as unknown as crypto.JsonWebKey, format: 'jwk' });
        nextMap.set(jwk.kid, keyObj);
      } catch {
        // Ignore malformed key entries
      }
    }
    if (nextMap.size > 0) {
      jwksCache = { keys: nextMap, expiresAtMs: now + maxAgeMs };
    }
    return nextMap;
  } finally {
    clearTimeout(timer);
  }
}

function decodeBase64UrlJson<T>(segment: string): T | null {
  try {
    const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + '='.repeat(padLen);
    const decoded = Buffer.from(padded, 'base64').toString('utf8');
    return JSON.parse(decoded) as T;
  } catch {
    return null;
  }
}

async function verifyAdminFirebaseToken(authHeader: string | undefined): Promise<{ uid: string; email: string } | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [headerB64, payloadB64, sigB64] = parts;
  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerB64);
  const payload = decodeBase64UrlJson<{
    iss?: string;
    aud?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  }>(payloadB64);

  if (!header || !payload || header.alg !== 'RS256' || !header.kid) {
    return null;
  }

  const projectId = getFirebaseProjectId();
  const nowSec = Math.floor(Date.now() / 1000);
  if (
    payload.aud !== projectId ||
    payload.iss !== `https://securetoken.google.com/${projectId}` ||
    typeof payload.sub !== 'string' ||
    !payload.sub ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec ||
    typeof payload.iat !== 'number' ||
    payload.iat > nowSec + 300
  ) {
    return null;
  }

  if (payload.email_verified !== true || (payload.email || '').toLowerCase() !== ADMIN_EMAIL) {
    return null;
  }

  try {
    const keys = await getFirebasePublicKeys();
    const key = keys.get(header.kid);
    if (!key) return null;

    const sigBuf = Buffer.from(
      sigB64.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (sigB64.length % 4)) % 4),
      'base64'
    );
    const verified = crypto.verify(
      'RSA-SHA256',
      Buffer.from(`${headerB64}.${payloadB64}`, 'utf8'),
      key,
      sigBuf
    );
    if (!verified) return null;
    return { uid: payload.sub, email: payload.email || ADMIN_EMAIL };
  } catch {
    return null;
  }
}

export function attachPresenceAndTelemetryRoutes(app: Express): void {
  // Heartbeat endpoint for live viewer presence
  app.post('/api/presence/heartbeat', (req: Request, res: Response) => {
    pruneStalePresence();

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const rawSessionId = clampStr(body.sessionId, 80);
    if (!/^[a-zA-Z0-9_-]{8,80}$/.test(rawSessionId)) {
      res.status(400).json({ error: 'Valid sessionId is required.' });
      return;
    }

    if (!activePresenceMap.has(rawSessionId) && activePresenceMap.size >= MAX_SESSIONS) {
      const oldestKey = activePresenceMap.keys().next().value;
      if (oldestKey) activePresenceMap.delete(oldestKey);
    }

    const view = clampStr(body.view, 40) || 'browse';
    const watchingTitle = clampStr(body.watchingTitle, 160);
    const mediaType: '' | 'movie' | 'tv' =
      body.mediaType === 'movie' || body.mediaType === 'tv' ? body.mediaType : '';
    const tmdbIdRaw = Number(body.tmdbId);
    const tmdbId =
      Number.isFinite(tmdbIdRaw) && tmdbIdRaw > 0 && tmdbIdRaw <= 999999999
        ? Math.round(tmdbIdRaw)
        : 0;
    const customId = clampStr(body.customId, 80).replace(/[^a-zA-Z0-9_-]/g, '');
    const partyCode = clampStr(body.partyCode, 10).toUpperCase().replace(/[^A-Z0-9]/g, '');
    const displayName = clampStr(body.displayName, 40) || 'Guest Viewer';
    const isAuthenticated = Boolean(body.isAuthenticated);

    activePresenceMap.set(rawSessionId, {
      sessionId: rawSessionId,
      displayName,
      isAuthenticated,
      view,
      watchingTitle,
      mediaType,
      tmdbId,
      customId,
      partyCode,
      lastSeenMs: Date.now(),
    });

    res.status(204).end();
  });

  // Immediate leave signal on tab close
  app.post('/api/presence/leave', (req: Request, res: Response) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const rawSessionId = clampStr(body.sessionId, 80);
    if (rawSessionId) {
      activePresenceMap.delete(rawSessionId);
    }
    res.status(204).end();
  });

  // Admin-only live telemetry: active viewers + active Watch Together rooms
  app.get('/api/admin/live-telemetry', async (req: Request, res: Response) => {
    const admin = await verifyAdminFirebaseToken(req.headers.authorization);
    if (!admin) {
      res.status(401).json({ error: 'Verified admin authentication required.' });
      return;
    }

    pruneStalePresence();
    const activeViewers = Array.from(activePresenceMap.values()).sort(
      (a, b) => b.lastSeenMs - a.lastSeenMs
    );
    const activeWatchingCount = activeViewers.filter(
      (v) => v.view === 'watch' || v.view === 'watch-custom' || Boolean(v.watchingTitle)
    ).length;
    const activeRooms = getActiveWatchPartyRoomsSummary();

    res.json({
      activeViewersCount: activeViewers.length,
      activeWatchingCount,
      activeViewers,
      activeRooms,
      serverTimeMs: Date.now(),
    });
  });

  // Admin-only Watch Together room closure
  app.post('/api/admin/watch-party/:code/close', async (req: Request, res: Response) => {
    const admin = await verifyAdminFirebaseToken(req.headers.authorization);
    if (!admin) {
      res.status(401).json({ error: 'Verified admin authentication required.' });
      return;
    }

    const closed = closeWatchPartyRoomByAdmin(req.params.code || '');
    if (!closed) {
      res.status(404).json({ error: 'Watch Together room not found or already ended.' });
      return;
    }

    res.json({ ok: true });
  });
}
