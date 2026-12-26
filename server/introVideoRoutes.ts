import crypto from 'crypto';
import type { Express, NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const PUBLIC_ASSETS_DIR = path.resolve(ROOT_DIR, 'public', 'assets');
const DIST_ASSETS_DIR = path.resolve(ROOT_DIR, 'dist', 'assets');
const CUSTOM_INTRO_FILENAME = 'custom-intro.mp4';
const CUSTOM_INTRO_META_FILENAME = 'custom-intro.meta.json';
const DEFAULT_INTRO_REL = path.join('aistudio', 'Video_Project_2_18a8f9ba.mp4');
const DEFAULT_INTRO_URL = '/assets/aistudio/Video_Project_2_18a8f9ba.mp4';

const ADMIN_BOOTSTRAP_EMAIL = 'tylertroth2929@gmail.com';
const MAX_INTRO_VIDEO_BYTES = 60 * 1024 * 1024; // 60 MB max MP4 intro
const CLOUD_META_TTL_MS = 60_000;
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

interface FirebaseAppletConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
}

interface CustomIntroMeta {
  originalFilename: string;
  sizeBytes: number;
  updatedAtMs: number;
  version: string;
}

interface CloudIntroManifest extends CustomIntroMeta {
  chunkCount: number;
  chunkSizeBytes: number;
  sha256: string;
}

interface FirestoreFieldValue {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  bytesValue?: string;
}

interface FirestoreRestDoc {
  fields?: Record<string, FirestoreFieldValue>;
}

let cachedFirebaseConfig: FirebaseAppletConfig | null = null;
let cachedCerts: { certs: Record<string, string>; expiresAtMs: number } | null = null;
const uploadIpAttempts = new Map<string, number[]>();

let lastCloudSyncAtMs = 0;
let syncInFlight: Promise<CustomIntroMeta | null> | null = null;

function loadFirebaseConfig(): FirebaseAppletConfig {
  if (cachedFirebaseConfig) return cachedFirebaseConfig;
  try {
    const configPath = path.resolve(ROOT_DIR, 'firebase-applet-config.json');
    const raw = fs.readFileSync(configPath, 'utf8');
    cachedFirebaseConfig = JSON.parse(raw) as FirebaseAppletConfig;
  } catch {
    cachedFirebaseConfig = {};
  }
  return cachedFirebaseConfig;
}

function getFirestoreDocRestUrl(docPath: string): string | null {
  const { projectId, firestoreDatabaseId } = loadFirebaseConfig();
  if (!projectId) return null;
  const dbId = firestoreDatabaseId || '(default)';
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(dbId)}/documents/${docPath}`;
}

function isConfinedPath(targetPath: string, baseDir: string): boolean {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(targetPath);
  return resolvedTarget.startsWith(resolvedBase + path.sep);
}

function getCustomIntroPath(): string {
  return path.resolve(PUBLIC_ASSETS_DIR, CUSTOM_INTRO_FILENAME);
}

function getCustomIntroMetaPath(): string {
  return path.resolve(PUBLIC_ASSETS_DIR, CUSTOM_INTRO_META_FILENAME);
}

function getDistCustomIntroPath(): string {
  return path.resolve(DIST_ASSETS_DIR, CUSTOM_INTRO_FILENAME);
}

function removeLocalCustomIntroFiles(): void {
  const targets = [
    { p: getCustomIntroPath(), base: PUBLIC_ASSETS_DIR },
    { p: getCustomIntroMetaPath(), base: PUBLIC_ASSETS_DIR },
    { p: getDistCustomIntroPath(), base: DIST_ASSETS_DIR },
  ];
  for (const { p, base } of targets) {
    if (isConfinedPath(p, base) && fs.existsSync(p)) {
      try {
        fs.unlinkSync(p);
      } catch {
        // Non-fatal
      }
    }
  }
}

function readCustomIntroMeta(): CustomIntroMeta | null {
  const videoPath = getCustomIntroPath();
  if (!fs.existsSync(videoPath)) return null;

  try {
    const stat = fs.statSync(videoPath);
    if (stat.size < 12) return null;
    const metaPath = getCustomIntroMetaPath();
    if (fs.existsSync(metaPath)) {
      const parsed = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as Partial<CustomIntroMeta>;
      return {
        originalFilename:
          typeof parsed.originalFilename === 'string' && parsed.originalFilename.trim()
            ? parsed.originalFilename.trim().slice(0, 120)
            : CUSTOM_INTRO_FILENAME,
        sizeBytes: stat.size,
        updatedAtMs:
          typeof parsed.updatedAtMs === 'number' && Number.isFinite(parsed.updatedAtMs)
            ? parsed.updatedAtMs
            : Math.round(stat.mtimeMs),
        version:
          typeof parsed.version === 'string' && /^\d{1,20}$/.test(parsed.version)
            ? parsed.version
            : String(Math.round(stat.mtimeMs)),
      };
    }
    const mtime = Math.round(stat.mtimeMs);
    return {
      originalFilename: CUSTOM_INTRO_FILENAME,
      sizeBytes: stat.size,
      updatedAtMs: mtime,
      version: String(mtime),
    };
  } catch {
    return null;
  }
}

function writeLocalCustomIntroFromBuffer(buf: Buffer, meta: CustomIntroMeta): boolean {
  try {
    fs.mkdirSync(PUBLIC_ASSETS_DIR, { recursive: true });
    const tempPath = path.resolve(
      PUBLIC_ASSETS_DIR,
      `.custom-intro-hydrate-${crypto.randomUUID()}.tmp`
    );
    const finalPath = getCustomIntroPath();
    const metaPath = getCustomIntroMetaPath();

    if (
      !isConfinedPath(tempPath, PUBLIC_ASSETS_DIR) ||
      !isConfinedPath(finalPath, PUBLIC_ASSETS_DIR) ||
      !isConfinedPath(metaPath, PUBLIC_ASSETS_DIR)
    ) {
      return false;
    }

    fs.writeFileSync(tempPath, buf, { mode: 0o644 });
    fs.renameSync(tempPath, finalPath);

    if (fs.existsSync(DIST_ASSETS_DIR)) {
      const distTarget = getDistCustomIntroPath();
      if (isConfinedPath(distTarget, DIST_ASSETS_DIR)) {
        try {
          fs.copyFileSync(finalPath, distTarget);
        } catch {
          // Non-fatal
        }
      }
    }

    const tempMetaPath = path.resolve(
      PUBLIC_ASSETS_DIR,
      `.custom-intro-meta-${crypto.randomUUID()}.tmp`
    );
    if (isConfinedPath(tempMetaPath, PUBLIC_ASSETS_DIR)) {
      fs.writeFileSync(tempMetaPath, JSON.stringify(meta, null, 2), 'utf8');
      fs.renameSync(tempMetaPath, metaPath);
    }
    return true;
  } catch {
    return false;
  }
}

function readFsInt(field: FirestoreFieldValue | undefined): number {
  if (!field) return NaN;
  if (typeof field.integerValue === 'string') return Number(field.integerValue);
  if (typeof field.doubleValue === 'number') return field.doubleValue;
  return NaN;
}

async function fetchCloudIntroManifest(): Promise<{
  status: 'found' | 'missing' | 'error';
  manifest?: CloudIntroManifest;
}> {
  const url = getFirestoreDocRestUrl('introMedia/active');
  if (!url) return { status: 'error' };

  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
    if (res.status === 404) {
      return { status: 'missing' };
    }
    if (!res.ok) {
      return { status: 'error' };
    }

    const docData = (await res.json()) as FirestoreRestDoc;
    const f = docData.fields || {};
    const version = f.version?.stringValue || '';
    const originalFilename = sanitizeDisplayFilename(f.originalFilename?.stringValue);
    const sizeBytes = readFsInt(f.sizeBytes);
    const chunkCount = readFsInt(f.chunkCount);
    const chunkSizeBytes = readFsInt(f.chunkSizeBytes);
    const updatedAtMs = readFsInt(f.updatedAtMs);
    const sha256 = f.sha256?.stringValue || '';

    if (
      !/^\d{1,20}$/.test(version) ||
      !Number.isFinite(sizeBytes) ||
      sizeBytes < 12 ||
      sizeBytes > MAX_INTRO_VIDEO_BYTES ||
      !Number.isFinite(chunkCount) ||
      chunkCount < 1 ||
      chunkCount > 86 ||
      !/^[a-f0-9]{64}$/.test(sha256)
    ) {
      return { status: 'error' };
    }

    return {
      status: 'found',
      manifest: {
        version,
        originalFilename,
        sizeBytes,
        chunkCount,
        chunkSizeBytes: Number.isFinite(chunkSizeBytes) ? chunkSizeBytes : 750_000,
        sha256,
        updatedAtMs: Number.isFinite(updatedAtMs) ? updatedAtMs : Date.now(),
      },
    };
  } catch {
    return { status: 'error' };
  }
}

async function hydrateLocalDiskFromCloud(manifest: CloudIntroManifest): Promise<CustomIntroMeta | null> {
  const chunks: Array<Buffer | null> = Array.from({ length: manifest.chunkCount }, () => null);
  let nextIdx = 0;
  let failed = false;

  const worker = async () => {
    while (nextIdx < manifest.chunkCount && !failed) {
      const idx = nextIdx;
      nextIdx += 1;
      const chunkUrl = getFirestoreDocRestUrl(`introMedia/active/chunks/chunk_${idx}`);
      if (!chunkUrl) {
        failed = true;
        return;
      }
      try {
        const res = await fetch(chunkUrl, {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(15000),
        });
        if (!res.ok) {
          failed = true;
          return;
        }
        const docData = (await res.json()) as FirestoreRestDoc;
        const f = docData.fields || {};
        const chunkVersion = f.version?.stringValue || '';
        const b64 = f.data?.bytesValue || '';
        if (chunkVersion !== manifest.version || !b64) {
          failed = true;
          return;
        }
        chunks[idx] = Buffer.from(b64, 'base64');
      } catch {
        failed = true;
        return;
      }
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(6, manifest.chunkCount) }, () => worker())
  );

  if (failed || chunks.some((c) => c === null)) {
    return null;
  }

  const fullBuffer = Buffer.concat(chunks as Buffer[]);
  if (fullBuffer.byteLength !== manifest.sizeBytes || !isValidMp4Header(fullBuffer)) {
    return null;
  }

  const actualSha = crypto.createHash('sha256').update(fullBuffer).digest('hex');
  if (actualSha !== manifest.sha256) {
    return null;
  }

  const meta: CustomIntroMeta = {
    originalFilename: manifest.originalFilename,
    sizeBytes: fullBuffer.byteLength,
    updatedAtMs: manifest.updatedAtMs,
    version: manifest.version,
  };

  const wrote = writeLocalCustomIntroFromBuffer(fullBuffer, meta);
  return wrote ? meta : null;
}

async function syncLocalIntroWithCloud(options?: {
  force?: boolean;
  requestedVersion?: string;
}): Promise<CustomIntroMeta | null> {
  const localMeta = readCustomIntroMeta();
  const reqVer = options?.requestedVersion || '';

  // Fast path: disk already holds the exact requested version -> zero Firestore reads
  if (localMeta && reqVer && localMeta.version === reqVer) {
    return localMeta;
  }

  // Fast path: disk holds a fresh custom file checked within TTL
  if (
    !options?.force &&
    localMeta &&
    Date.now() - lastCloudSyncAtMs < CLOUD_META_TTL_MS
  ) {
    return localMeta;
  }

  // Fast path: we recently checked Firestore and confirmed no custom upload exists
  if (
    !options?.force &&
    !localMeta &&
    !reqVer &&
    lastCloudSyncAtMs > 0 &&
    Date.now() - lastCloudSyncAtMs < CLOUD_META_TTL_MS
  ) {
    return null;
  }

  if (syncInFlight) {
    return syncInFlight;
  }

  syncInFlight = (async () => {
    try {
      const currentLocal = readCustomIntroMeta();
      const cloud = await fetchCloudIntroManifest();

      if (cloud.status === 'missing') {
        lastCloudSyncAtMs = Date.now();
        if (currentLocal) {
          // Admin restored default on another instance; clear stale local cache
          removeLocalCustomIntroFiles();
        }
        return null;
      }

      if (cloud.status === 'error' || !cloud.manifest) {
        return currentLocal;
      }

      const manifest = cloud.manifest;
      if (currentLocal && currentLocal.version === manifest.version) {
        lastCloudSyncAtMs = Date.now();
        return currentLocal;
      }

      const hydrated = await hydrateLocalDiskFromCloud(manifest);
      if (hydrated) {
        lastCloudSyncAtMs = Date.now();
        return hydrated;
      }
      return currentLocal;
    } finally {
      syncInFlight = null;
    }
  })();

  return syncInFlight;
}

function sanitizeDisplayFilename(raw: string | undefined): string {
  if (!raw || typeof raw !== 'string') return CUSTOM_INTRO_FILENAME;
  const base = raw
    .replace(/[/\\]/g, '')
    .replace(/[^a-zA-Z0-9._\- ]+/g, '')
    .trim()
    .slice(0, 100);
  if (!base) return CUSTOM_INTRO_FILENAME;
  return base.toLowerCase().endsWith('.mp4') ? base : `${base}.mp4`;
}

function isRateLimited(ip: string, windowMs: number, maxHits: number): boolean {
  const now = Date.now();
  const recent = (uploadIpAttempts.get(ip) || []).filter((t) => now - t < windowMs);
  if (recent.length >= maxHits) {
    uploadIpAttempts.set(ip, recent);
    return true;
  }
  recent.push(now);
  uploadIpAttempts.set(ip, recent);
  return false;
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
  const reqHost = (req.get('x-forwarded-host') || req.get('host') || '')
    .split(':')[0]
    .toLowerCase();

  if (reqHost && host === reqHost) return true;
  if (host === 'localhost' || host === '127.0.0.1') return true;
  if (host === 'lidlflix.co.uk' || host === 'www.lidlflix.co.uk') return true;
  if (
    host.endsWith('.github.io') ||
    host.endsWith('.run.app') ||
    host.endsWith('.onrender.com')
  ) {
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

function applyTrustedAdminUploadCors(req: Request, res: Response, next: NextFunction): void {
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
  if (origin && isAllowedOrigin(origin, req)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, DELETE, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Accept, Content-Type, Authorization, X-Intro-Filename, X-Intro-Version'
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

async function fetchGooglePublicCerts(): Promise<Record<string, string>> {
  if (cachedCerts && Date.now() < cachedCerts.expiresAtMs) {
    return cachedCerts.certs;
  }

  const res = await fetch(GOOGLE_CERTS_URL, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    throw new Error('Unable to fetch Firebase token signing certificates.');
  }

  const certs = (await res.json()) as Record<string, string>;
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const ttlSec = maxAgeMatch ? Math.min(21600, Math.max(60, Number(maxAgeMatch[1]))) : 3600;
  cachedCerts = {
    certs,
    expiresAtMs: Date.now() + ttlSec * 1000,
  };
  return certs;
}

interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  emailVerified: boolean;
}

async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseToken | null> {
  const { projectId } = loadFirebaseConfig();
  if (!projectId || !idToken || idToken.length > 8192) return null;

  const parts = idToken.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  if (!headerB64 || !payloadB64 || !sigB64) return null;

  let header: { alg?: string; kid?: string };
  let payload: {
    iss?: string;
    aud?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  };
  try {
    header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as typeof payload;
  } catch {
    return null;
  }

  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    return null;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (
    payload.aud !== projectId ||
    payload.iss !== `https://securetoken.google.com/${projectId}` ||
    typeof payload.sub !== 'string' ||
    !/^[a-zA-Z0-9_-]{1,128}$/.test(payload.sub) ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec ||
    typeof payload.iat !== 'number' ||
    payload.iat > nowSec + 300
  ) {
    return null;
  }

  let certs = await fetchGooglePublicCerts();
  let certPem = certs[header.kid];
  if (!certPem) {
    cachedCerts = null;
    certs = await fetchGooglePublicCerts();
    certPem = certs[header.kid];
  }
  if (!certPem) return null;

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const signatureBytes = Buffer.from(sigB64, 'base64url');
  const isValidSig = verifier.verify(certPem, signatureBytes);
  if (!isValidSig) return null;

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '',
    emailVerified: Boolean(payload.email_verified),
  };
}

async function verifyIsFirebaseAdmin(
  idToken: string,
  claims: VerifiedFirebaseToken
): Promise<boolean> {
  if (!claims.emailVerified || !claims.email || claims.email.endsWith('@key.lidlflix.local')) {
    return false;
  }
  if (claims.email === ADMIN_BOOTSTRAP_EMAIL) {
    return true;
  }

  const docUrl = getFirestoreDocRestUrl(`admins/${encodeURIComponent(claims.uid)}`);
  if (!docUrl) return false;

  try {
    const res = await fetch(docUrl, {
      headers: {
        Authorization: `Bearer ${idToken}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(6000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function requireFirebaseAdmin(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.get('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const idToken = match ? match[1].trim() : '';
  if (!idToken) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }

  try {
    const claims = await verifyFirebaseIdToken(idToken);
    if (!claims) {
      res.status(401).json({ error: 'Invalid or expired admin session. Please sign in again.' });
      return;
    }
    const isAdmin = await verifyIsFirebaseAdmin(idToken, claims);
    if (!isAdmin) {
      res.status(403).json({ error: 'Admin privileges are required to update the intro video.' });
      return;
    }
    next();
  } catch {
    res.status(503).json({ error: 'Could not verify admin session right now. Please try again.' });
  }
}

function isValidMp4Header(header: Buffer): boolean {
  if (header.length < 12) return false;
  const boxType = header.subarray(4, 8).toString('ascii');
  if (
    boxType === 'ftyp' ||
    boxType === 'free' ||
    boxType === 'skip' ||
    boxType === 'wide' ||
    boxType === 'moov' ||
    boxType === 'mdat'
  ) {
    return true;
  }
  return header.includes(Buffer.from('ftyp', 'ascii'));
}

function resolvePlayableIntroFile(): string | null {
  const candidates = [
    getCustomIntroPath(),
    getDistCustomIntroPath(),
    path.resolve(PUBLIC_ASSETS_DIR, DEFAULT_INTRO_REL),
    path.resolve(DIST_ASSETS_DIR, DEFAULT_INTRO_REL),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

export function attachIntroVideoRoutes(app: Express): void {
  // Proactively restore any persisted custom intro MP4 from Firestore right after server boot/rebuild
  void syncLocalIntroWithCloud({ force: true });

  // Public read-only CORS for streaming the active intro MP4 & reading its non-sensitive metadata
  app.use('/api/media/intro-video', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Accept, Range');
    res.setHeader('Access-Control-Expose-Headers', 'X-Intro-Source');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Strict origin-checked CORS for authenticated Admin intro upload/delete endpoints
  app.use('/api/admin/intro-video', applyTrustedAdminUploadCors);

  // Public: metadata for currently uploaded custom intro (auto-hydrates from Firestore after restarts)
  app.get('/api/media/intro-video/meta', async (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const meta = await syncLocalIntroWithCloud();
    if (!meta) {
      res.json({
        hasCustomUpload: false,
        defaultIntroVideoUrl: DEFAULT_INTRO_URL,
      });
      return;
    }
    res.json({
      hasCustomUpload: true,
      introVideoUrl: `/api/media/intro-video?v=${meta.version}`,
      originalFilename: meta.originalFilename,
      sizeBytes: meta.sizeBytes,
      updatedAtMs: meta.updatedAtMs,
      version: meta.version,
    });
  });

  // Public: stream active intro MP4 with full HTTP Range / 206 Partial Content support (iPhone/Safari compatible)
  app.get('/api/media/intro-video', async (req: Request, res: Response) => {
    const versionParam = typeof req.query.v === 'string' ? req.query.v.trim() : '';
    const hasVersion = /^\d{1,20}$/.test(versionParam);

    let customMeta = readCustomIntroMeta();
    const needsSync =
      !customMeta ||
      (hasVersion && customMeta.version !== versionParam) ||
      Date.now() - lastCloudSyncAtMs >= CLOUD_META_TTL_MS;

    if (needsSync) {
      customMeta = await syncLocalIntroWithCloud({
        force: !customMeta || (hasVersion && customMeta.version !== versionParam),
        requestedVersion: hasVersion ? versionParam : undefined,
      });
    }

    const filePath = resolvePlayableIntroFile();
    if (!filePath) {
      res.status(404).json({ error: 'Intro video file not found.' });
      return;
    }

    const resolvedPath = path.resolve(filePath);
    const isCustomPath =
      resolvedPath === path.resolve(getCustomIntroPath()) ||
      resolvedPath === path.resolve(getDistCustomIntroPath());
    const isMatchingCustom = Boolean(
      isCustomPath && (!hasVersion || (customMeta && customMeta.version === versionParam))
    );

    res.sendFile(filePath, {
      acceptRanges: true,
      headers: {
        'Content-Type': 'video/mp4',
        'X-Content-Type-Options': 'nosniff',
        'X-Intro-Source': isMatchingCustom ? 'custom' : 'default',
        'Cache-Control':
          hasVersion && isMatchingCustom ? 'public, max-age=31536000, immutable' : 'no-store',
      },
    });
  });

  // Protected: upload a new MP4 and atomically replace any existing uploaded intro video on local disk cache
  app.post(
    '/api/admin/intro-video',
    (req, res, next) => {
      // Pause incoming binary stream BEFORE async Firebase token verification so no MP4 chunks are dropped
      req.pause();
      void requireFirebaseAdmin(req, res, next);
    },
    (req: Request, res: Response) => {
      const ip = req.ip || 'unknown';
      if (isRateLimited(ip, 10 * 60_000, 15)) {
        res.status(429).json({ error: 'Too many upload attempts. Please wait a few minutes.' });
        return;
      }

      const contentType = (req.get('content-type') || '').toLowerCase();
      if (
        contentType &&
        !contentType.includes('video/mp4') &&
        !contentType.includes('application/octet-stream')
      ) {
        res.status(415).json({ error: 'Only MP4 video uploads (video/mp4) are supported.' });
        return;
      }

      const contentLengthHeader = Number(req.get('content-length') || 0);
      if (Number.isFinite(contentLengthHeader) && contentLengthHeader > MAX_INTRO_VIDEO_BYTES) {
        res.status(413).json({
          error: 'MP4 file is too large. Please keep the intro video under 60 MB.',
        });
        return;
      }

      if (req.aborted || req.readableEnded) {
        res
          .status(400)
          .json({ error: 'Upload stream closed before data could be saved. Please try again.' });
        return;
      }

      fs.mkdirSync(PUBLIC_ASSETS_DIR, { recursive: true });
      const tempPath = path.resolve(
        PUBLIC_ASSETS_DIR,
        `.custom-intro-${crypto.randomUUID()}.tmp`
      );
      const finalPath = getCustomIntroPath();
      const metaPath = getCustomIntroMetaPath();

      if (
        !isConfinedPath(tempPath, PUBLIC_ASSETS_DIR) ||
        !isConfinedPath(finalPath, PUBLIC_ASSETS_DIR) ||
        !isConfinedPath(metaPath, PUBLIC_ASSETS_DIR)
      ) {
        res.status(500).json({ error: 'Invalid upload destination.' });
        return;
      }

      const writeStream = fs.createWriteStream(tempPath, { mode: 0o644 });
      let totalBytes = 0;
      let headerBuf = Buffer.alloc(0);
      let aborted = false;

      const cleanupTemp = () => {
        try {
          if (fs.existsSync(tempPath)) {
            fs.unlinkSync(tempPath);
          }
        } catch {
          // Ignore temp cleanup failure
        }
      };

      const failUpload = (status: number, message: string) => {
        if (aborted) return;
        aborted = true;
        req.pause();
        writeStream.destroy();
        cleanupTemp();
        if (!res.headersSent) {
          res.status(status).json({ error: message });
        }
      };

      req.on('data', (chunk: Buffer) => {
        if (aborted) return;
        totalBytes += chunk.length;

        if (headerBuf.length < 64) {
          headerBuf = Buffer.concat([headerBuf, chunk]).subarray(0, 64);
          if (headerBuf.length >= 64 && !isValidMp4Header(headerBuf)) {
            failUpload(
              400,
              'That file does not appear to be a valid MP4 video. Please select an .mp4 file.'
            );
            return;
          }
        }

        if (totalBytes > MAX_INTRO_VIDEO_BYTES) {
          failUpload(
            413,
            'MP4 file exceeds the 60 MB limit. Please compress the intro clip and try again.'
          );
          return;
        }

        const canContinue = writeStream.write(chunk);
        if (!canContinue) {
          req.pause();
        }
      });

      writeStream.on('drain', () => {
        if (!aborted) {
          req.resume();
        }
      });

      req.on('end', () => {
        if (aborted) return;
        writeStream.end();
      });

      req.on('aborted', () => {
        failUpload(499, 'Upload was cancelled.');
      });

      req.on('error', () => {
        failUpload(400, 'Connection interrupted during MP4 upload.');
      });

      writeStream.on('error', () => {
        failUpload(500, 'Failed to save uploaded MP4 on the server.');
      });

      writeStream.on('finish', () => {
        if (aborted) return;

        if (totalBytes < 12 || !isValidMp4Header(headerBuf)) {
          cleanupTemp();
          res.status(400).json({
            error: 'That file does not appear to be a valid MP4 video. Please select an .mp4 file.',
          });
          return;
        }

        try {
          fs.renameSync(tempPath, finalPath);

          if (!fs.existsSync(finalPath) || fs.statSync(finalPath).size < 12) {
            res.status(500).json({ error: 'Uploaded MP4 file could not be verified on disk.' });
            return;
          }

          if (fs.existsSync(DIST_ASSETS_DIR)) {
            const distTarget = getDistCustomIntroPath();
            if (isConfinedPath(distTarget, DIST_ASSETS_DIR)) {
              try {
                fs.copyFileSync(finalPath, distTarget);
              } catch {
                // Non-fatal
              }
            }
          }

          const updatedAtMs = Date.now();
          const requestedVersionHeader = (req.get('x-intro-version') || '').trim();
          const version = /^\d{1,20}$/.test(requestedVersionHeader)
            ? requestedVersionHeader
            : String(updatedAtMs);
          const originalFilename = sanitizeDisplayFilename(req.get('x-intro-filename'));
          const meta: CustomIntroMeta = {
            originalFilename,
            sizeBytes: totalBytes,
            updatedAtMs,
            version,
          };

          const tempMetaPath = path.resolve(
            PUBLIC_ASSETS_DIR,
            `.custom-intro-meta-${crypto.randomUUID()}.tmp`
          );
          if (isConfinedPath(tempMetaPath, PUBLIC_ASSETS_DIR)) {
            fs.writeFileSync(tempMetaPath, JSON.stringify(meta, null, 2), 'utf8');
            fs.renameSync(tempMetaPath, metaPath);
          }

          lastCloudSyncAtMs = Date.now();

          res.status(201).json({
            ok: true,
            introVideoUrl: `/api/media/intro-video?v=${version}`,
            originalFilename,
            sizeBytes: totalBytes,
            updatedAtMs,
            version,
          });
        } catch {
          cleanupTemp();
          res.status(500).json({ error: 'Unable to finalize the uploaded intro video.' });
        }
      });

      // Resume request stream now that all listeners are attached
      req.resume();
    }
  );

  // Protected: delete uploaded custom intro MP4 cache so site reverts cleanly to the built-in default
  app.delete(
    '/api/admin/intro-video',
    (req, res, next) => {
      void requireFirebaseAdmin(req, res, next);
    },
    (_req: Request, res: Response) => {
      removeLocalCustomIntroFiles();
      lastCloudSyncAtMs = Date.now();

      res.json({
        ok: true,
        defaultIntroVideoUrl: DEFAULT_INTRO_URL,
      });
    }
  );
}
