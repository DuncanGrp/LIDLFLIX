import type { Express, Request, Response } from 'express';
import {
  addCommentForTarget,
  deleteCommentById,
  findCommentById,
  listCommentsForTarget,
} from './commentStore.ts';
import {
  applyTrustedCors,
  isRateLimited,
  requireUserAuth,
  sanitizeText,
  type AuthenticatedRequest,
} from './userRoutes.ts';

const commentPostAttempts = new Map<string, number[]>();

function validateTargetKey(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (/^(movie|tv)_[1-9]\d{0,9}$/.test(trimmed)) return trimmed;
  if (/^custom_[a-zA-Z0-9_-]{1,80}$/.test(trimmed)) return trimmed;
  return null;
}

function sanitizeCommentBody(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 800);
}

function parseOptionalInt(raw: unknown, min: number, max: number): number | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  const val = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(val)) return undefined;
  const intVal = Math.round(val);
  if (intVal < min || intVal > max) return undefined;
  return intVal;
}

export function attachCommentRoutes(app: Express): void {
  app.use('/api/comments', applyTrustedCors);

  // Public: list comments for a movie, TV show, or custom watch item
  app.get('/api/comments/:targetKey', (req: Request, res: Response) => {
    const targetKey = validateTargetKey(req.params.targetKey);
    if (!targetKey) {
      res.status(400).json({ error: 'Invalid title identifier for comments.' });
      return;
    }
    const comments = listCommentsForTarget(targetKey);
    res.json({ targetKey, comments });
  });

  // Signed-in users: post a comment on a watch page
  app.post(
    '/api/comments/:targetKey',
    requireUserAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const targetKey = validateTargetKey(req.params.targetKey);
      if (!targetKey) {
        res.status(400).json({ error: 'Invalid title identifier for comments.' });
        return;
      }

      const rateKey = `${req.authUser!.id}:${req.ip || 'unknown'}`;
      if (isRateLimited(commentPostAttempts, rateKey, 2 * 60_000, 15)) {
        res.status(429).json({ error: 'You are commenting too quickly. Please wait a moment.' });
        return;
      }

      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
        string,
        unknown
      >;
      const text = sanitizeCommentBody(body.text);
      if (!text) {
        res.status(400).json({ error: 'Please write a comment before posting.' });
        return;
      }

      const isTv = targetKey.startsWith('tv_');
      const seasonNumber = isTv ? parseOptionalInt(body.seasonNumber, 1, 200) : undefined;
      const episodeNumber = isTv ? parseOptionalInt(body.episodeNumber, 1, 2000) : undefined;

      const comment = addCommentForTarget({
        targetKey,
        userId: req.authUser!.id,
        username: req.authUser!.username,
        displayName: req.authUser!.displayName,
        text,
        seasonNumber,
        episodeNumber,
      });

      res.status(201).json({ comment });
    }
  );

  // Signed-in users: delete their own comment
  app.delete(
    '/api/comments/:commentId',
    requireUserAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const commentId = sanitizeText(req.params.commentId, 120);
      const existing = findCommentById(commentId);
      if (!existing) {
        res.status(404).json({ error: 'Comment not found.' });
        return;
      }
      if (existing.userId !== req.authUser!.id) {
        res.status(403).json({ error: 'You can only delete your own comments.' });
        return;
      }
      deleteCommentById(commentId);
      res.json({ ok: true });
    }
  );
}
