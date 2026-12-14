import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { MediaComment } from '../src/types/comment.ts';
import { findUserById } from './userStore.ts';

export interface StoredComment {
  id: string;
  targetKey: string;
  userId: string;
  username: string;
  displayName: string;
  text: string;
  seasonNumber?: number;
  episodeNumber?: number;
  createdAtMs: number;
}

interface LidlflixCommentsStoreData {
  commentsByTarget: Record<string, StoredComment[]>;
}

const MAX_COMMENTS_PER_TARGET = 300;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveDataDir(): string {
  const configured = (process.env.LIDLFLIX_DATA_DIR || '').trim();
  if (configured) {
    return path.resolve(configured);
  }
  return path.resolve(__dirname, 'data');
}

const STORE_DIR = resolveDataDir();
const STORE_FILE = path.join(STORE_DIR, 'lidlflix-comments.json');

let cache: LidlflixCommentsStoreData | null = null;

function ensureStoreLoaded(): LidlflixCommentsStoreData {
  if (cache) return cache;

  try {
    if (!fs.existsSync(STORE_FILE)) {
      cache = { commentsByTarget: {} };
      return cache;
    }
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LidlflixCommentsStoreData>;
    cache = {
      commentsByTarget:
        parsed.commentsByTarget &&
        typeof parsed.commentsByTarget === 'object' &&
        !Array.isArray(parsed.commentsByTarget)
          ? parsed.commentsByTarget
          : {},
    };
    return cache;
  } catch {
    cache = { commentsByTarget: {} };
    return cache;
  }
}

function persistStore(next: LidlflixCommentsStoreData): void {
  cache = next;
  fs.mkdirSync(STORE_DIR, { recursive: true });
  const tempFile = `${STORE_FILE}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(next, null, 2), 'utf8');
  fs.renameSync(tempFile, STORE_FILE);
}

export function hydrateComment(comment: StoredComment): MediaComment {
  const liveUser = findUserById(comment.userId);
  return {
    id: comment.id,
    targetKey: comment.targetKey,
    userId: comment.userId,
    username: liveUser?.username || comment.username,
    displayName: liveUser?.displayName || comment.displayName,
    verified: Boolean(liveUser?.verified),
    text: comment.text,
    ...(typeof comment.seasonNumber === 'number' ? { seasonNumber: comment.seasonNumber } : {}),
    ...(typeof comment.episodeNumber === 'number' ? { episodeNumber: comment.episodeNumber } : {}),
    createdAtMs: comment.createdAtMs,
  };
}

export function listCommentsForTarget(targetKey: string): MediaComment[] {
  const store = ensureStoreLoaded();
  const list = Array.isArray(store.commentsByTarget[targetKey])
    ? store.commentsByTarget[targetKey]
    : [];
  return [...list]
    .sort((a, b) => b.createdAtMs - a.createdAtMs)
    .map(hydrateComment);
}

export function addCommentForTarget(input: {
  targetKey: string;
  userId: string;
  username: string;
  displayName: string;
  text: string;
  seasonNumber?: number;
  episodeNumber?: number;
}): MediaComment {
  const store = ensureStoreLoaded();
  const existing = Array.isArray(store.commentsByTarget[input.targetKey])
    ? store.commentsByTarget[input.targetKey]
    : [];

  const created: StoredComment = {
    id: `cmt_${crypto.randomUUID()}`,
    targetKey: input.targetKey,
    userId: input.userId,
    username: input.username,
    displayName: input.displayName,
    text: input.text,
    ...(typeof input.seasonNumber === 'number' ? { seasonNumber: input.seasonNumber } : {}),
    ...(typeof input.episodeNumber === 'number' ? { episodeNumber: input.episodeNumber } : {}),
    createdAtMs: Date.now(),
  };

  const nextList = [created, ...existing].slice(0, MAX_COMMENTS_PER_TARGET);
  persistStore({
    commentsByTarget: {
      ...store.commentsByTarget,
      [input.targetKey]: nextList,
    },
  });

  return hydrateComment(created);
}

export function findCommentById(commentId: string): StoredComment | null {
  if (!commentId) return null;
  const store = ensureStoreLoaded();
  for (const list of Object.values(store.commentsByTarget)) {
    if (!Array.isArray(list)) continue;
    const match = list.find((c) => c.id === commentId);
    if (match) return match;
  }
  return null;
}

export function deleteCommentById(commentId: string): boolean {
  if (!commentId) return false;
  const store = ensureStoreLoaded();
  let deleted = false;
  const nextByTarget: Record<string, StoredComment[]> = {};

  for (const [key, list] of Object.entries(store.commentsByTarget)) {
    if (!Array.isArray(list)) continue;
    const filtered = list.filter((c) => c.id !== commentId);
    if (filtered.length !== list.length) {
      deleted = true;
    }
    if (filtered.length > 0) {
      nextByTarget[key] = filtered;
    }
  }

  if (deleted) {
    persistStore({ commentsByTarget: nextByTarget });
  }
  return deleted;
}

export function deleteCommentsByUser(userId: string): number {
  if (!userId) return 0;
  const store = ensureStoreLoaded();
  let removedCount = 0;
  const nextByTarget: Record<string, StoredComment[]> = {};

  for (const [key, list] of Object.entries(store.commentsByTarget)) {
    if (!Array.isArray(list)) continue;
    const filtered = list.filter((c) => c.userId !== userId);
    removedCount += list.length - filtered.length;
    if (filtered.length > 0) {
      nextByTarget[key] = filtered;
    }
  }

  if (removedCount > 0) {
    persistStore({ commentsByTarget: nextByTarget });
  }
  return removedCount;
}
