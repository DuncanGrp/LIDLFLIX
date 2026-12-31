import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  AdminCatalogItem,
  FeedbackSubmission,
} from '../src/types/admin.ts';

export interface StoredAdminCredential {
  salt: string;
  hash: string;
  updatedAtMs: number;
}

export interface LidlflixAdminStoreData {
  adminCredential: StoredAdminCredential | null;
  sessionSecret: string | null;
  feedback: FeedbackSubmission[];
  customCatalog: AdminCatalogItem[];
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveDataDir(): string {
  const configured = (process.env.LIDLFLIX_DATA_DIR || process.env.DATA_DIR || '').trim();
  if (configured) {
    return path.resolve(configured);
  }
  return path.resolve(__dirname, 'data');
}

const STORE_DIR = resolveDataDir();
const STORE_FILE = path.join(STORE_DIR, 'lidlflix-store.json');

const EMPTY_STORE: LidlflixAdminStoreData = {
  adminCredential: null,
  sessionSecret: null,
  feedback: [],
  customCatalog: [],
};

let cache: LidlflixAdminStoreData | null = null;

function ensureStoreLoaded(): LidlflixAdminStoreData {
  if (cache) return cache;

  try {
    if (!fs.existsSync(STORE_FILE)) {
      cache = { ...EMPTY_STORE };
      return cache;
    }

    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LidlflixAdminStoreData>;
    cache = {
      adminCredential:
        parsed.adminCredential &&
        typeof parsed.adminCredential.salt === 'string' &&
        typeof parsed.adminCredential.hash === 'string'
          ? parsed.adminCredential
          : null,
      sessionSecret:
        typeof parsed.sessionSecret === 'string' && /^[a-f0-9]{32,128}$/.test(parsed.sessionSecret)
          ? parsed.sessionSecret
          : null,
      feedback: Array.isArray(parsed.feedback) ? parsed.feedback : [],
      customCatalog: Array.isArray(parsed.customCatalog) ? parsed.customCatalog : [],
    };
    return cache;
  } catch {
    cache = { ...EMPTY_STORE };
    return cache;
  }
}

function persistStore(next: LidlflixAdminStoreData): void {
  cache = next;
  fs.mkdirSync(STORE_DIR, { recursive: true });
  const tempFile = `${STORE_FILE}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(next, null, 2), 'utf8');
  fs.renameSync(tempFile, STORE_FILE);
}

export function getAdminCredential(): StoredAdminCredential | null {
  return ensureStoreLoaded().adminCredential;
}

export function saveAdminCredential(cred: StoredAdminCredential): void {
  const store = ensureStoreLoaded();
  persistStore({
    ...store,
    adminCredential: cred,
  });
}

// Stable HMAC secret for passcode-admin sessions when ADMIN_SESSION_SECRET is unset,
// persisted next to the store so sessions survive restarts on a persistent disk.
export function getOrCreateSessionSecret(): string {
  const store = ensureStoreLoaded();
  if (store.sessionSecret) return store.sessionSecret;
  const secret = crypto.randomBytes(32).toString('hex');
  persistStore({ ...store, sessionSecret: secret });
  return secret;
}

export function listFeedback(): FeedbackSubmission[] {
  return [...ensureStoreLoaded().feedback].sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export function addFeedback(item: FeedbackSubmission): FeedbackSubmission {
  const store = ensureStoreLoaded();
  const nextFeedback = [item, ...store.feedback].slice(0, 500);
  persistStore({
    ...store,
    feedback: nextFeedback,
  });
  return item;
}

export function updateFeedbackStatus(
  id: string,
  status: 'pending' | 'added'
): FeedbackSubmission | null {
  const store = ensureStoreLoaded();
  const idx = store.feedback.findIndex((f) => f.id === id);
  if (idx === -1) return null;
  const updated: FeedbackSubmission = {
    ...store.feedback[idx],
    status,
  };
  const nextFeedback = [...store.feedback];
  nextFeedback[idx] = updated;
  persistStore({
    ...store,
    feedback: nextFeedback,
  });
  return updated;
}

export function deleteFeedbackById(id: string): boolean {
  const store = ensureStoreLoaded();
  const nextFeedback = store.feedback.filter((f) => f.id !== id);
  if (nextFeedback.length === store.feedback.length) return false;
  persistStore({
    ...store,
    feedback: nextFeedback,
  });
  return true;
}

export function listCustomCatalog(): AdminCatalogItem[] {
  return [...ensureStoreLoaded().customCatalog].sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export function addCustomCatalogItem(item: AdminCatalogItem): AdminCatalogItem {
  const store = ensureStoreLoaded();
  const nextCatalog = [item, ...store.customCatalog].slice(0, 300);
  persistStore({
    ...store,
    customCatalog: nextCatalog,
  });
  return item;
}

export function deleteCustomCatalogItem(id: string): boolean {
  const store = ensureStoreLoaded();
  const nextCatalog = store.customCatalog.filter((c) => c.id !== id);
  if (nextCatalog.length === store.customCatalog.length) return false;
  persistStore({
    ...store,
    customCatalog: nextCatalog,
  });
  return true;
}
