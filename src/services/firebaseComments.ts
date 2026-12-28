import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { db } from '../firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreErrors';
import type { AccountUser } from '../types/account';
import type { AdminModerationComment } from '../types/admin';
import type { MediaComment } from '../types/comment';
import { logAdminAudit } from './firebaseAdmin';

function toMillis(val: unknown, fallback = Date.now()): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  return fallback;
}

function clampInt(val: number | undefined, min: number, max: number, fallback = 0): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, Math.round(val)));
}

interface PublicProfileMeta {
  displayName: string;
  username: string;
  verified: boolean;
}

export async function fetchCommentsFromFirestore(targetKey: string): Promise<MediaComment[]> {
  const cleanKey = targetKey.trim();
  if (!/^((movie|tv)_[1-9][0-9]{0,9}|custom_[a-zA-Z0-9_-]{1,80})$/.test(cleanKey)) {
    return [];
  }

  let snap;
  try {
    snap = await getDocs(
      query(collection(db, 'comments'), where('targetKey', '==', cleanKey), limit(100))
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'comments');
  }

  const rawItems = snap.docs.map((d) => {
    const data = d.data() as Record<string, unknown>;
    const season = Number(data.seasonNumber) || 0;
    const episode = Number(data.episodeNumber) || 0;
    return {
      id: String(data.id || d.id),
      targetKey: String(data.targetKey || cleanKey),
      userId: String(data.authorId || ''),
      username: String(data.username || 'viewer'),
      displayName: String(data.displayName || 'Viewer'),
      verified: false,
      text: String(data.text || ''),
      seasonNumber: season > 0 ? season : undefined,
      episodeNumber: episode > 0 ? episode : undefined,
      createdAtMs: toMillis(data.createdAt),
    } satisfies MediaComment;
  });

  // Hydrate live displayName + verified badge from publicProfiles/{authorId}
  const uniqueAuthorIds = Array.from(
    new Set(rawItems.map((c) => c.userId).filter((uid) => /^[a-zA-Z0-9_-]{1,128}$/.test(uid)))
  );

  const profileMap = new Map<string, PublicProfileMeta>();
  await Promise.allSettled(
    uniqueAuthorIds.map(async (uid) => {
      try {
        const profSnap = await getDoc(doc(db, 'publicProfiles', uid));
        if (profSnap.exists()) {
          const pData = profSnap.data() as Record<string, unknown>;
          profileMap.set(uid, {
            displayName: String(pData.displayName || ''),
            username: String(pData.username || ''),
            verified: Boolean(pData.verified),
          });
        }
      } catch {
        // Fallback to snapshot stored on the comment itself
      }
    })
  );

  return rawItems
    .map((item) => {
      const prof = profileMap.get(item.userId);
      if (!prof) return item;
      return {
        ...item,
        displayName: prof.displayName || item.displayName,
        username: prof.username || item.username,
        verified: prof.verified,
      };
    })
    .sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export async function postCommentToFirestore(
  user: AccountUser,
  targetKey: string,
  input: {
    text: string;
    seasonNumber?: number;
    episodeNumber?: number;
  }
): Promise<MediaComment> {
  if (!user.emailVerified) {
    throw new Error('Please verify your email in Account settings before posting a comment.');
  }

  const cleanKey = targetKey.trim();
  const cleanText = input.text.trim().slice(0, 800);
  if (!cleanText) {
    throw new Error('Please write a comment before posting.');
  }

  const seasonNumber = clampInt(input.seasonNumber, 0, 200, 0);
  const episodeNumber = clampInt(input.episodeNumber, 0, 2000, 0);

  const commentRef = doc(collection(db, 'comments'));
  const id = commentRef.id;

  try {
    await setDoc(commentRef, {
      id,
      targetKey: cleanKey,
      authorId: user.uid,
      username: user.username,
      displayName: user.displayName,
      text: cleanText,
      seasonNumber,
      episodeNumber,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `comments/${id}`);
  }

  return {
    id,
    targetKey: cleanKey,
    userId: user.uid,
    username: user.username,
    displayName: user.displayName,
    verified: user.verified,
    text: cleanText,
    seasonNumber: seasonNumber > 0 ? seasonNumber : undefined,
    episodeNumber: episodeNumber > 0 ? episodeNumber : undefined,
    createdAtMs: Date.now(),
  };
}

export async function deleteCommentFromFirestore(commentId: string): Promise<void> {
  const path = `comments/${commentId}`;
  try {
    await deleteDoc(doc(db, 'comments', commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAllCommentsForModeration(): Promise<AdminModerationComment[]> {
  let snap;
  try {
    snap = await getDocs(query(collection(db, 'comments'), limit(300)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'comments');
  }

  return snap.docs
    .map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: String(data.id || d.id),
        targetKey: String(data.targetKey || ''),
        authorId: String(data.authorId || ''),
        username: String(data.username || 'viewer'),
        displayName: String(data.displayName || 'Viewer'),
        text: String(data.text || ''),
        seasonNumber: Number(data.seasonNumber) || 0,
        episodeNumber: Number(data.episodeNumber) || 0,
        createdAtMs: toMillis(data.createdAt, 0),
      } satisfies AdminModerationComment;
    })
    .sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export async function deleteCommentForModeration(
  comment: Pick<AdminModerationComment, 'id' | 'authorId' | 'username' | 'text' | 'targetKey'>
): Promise<void> {
  await deleteCommentFromFirestore(comment.id);
  void logAdminAudit('comment.delete', {
    targetType: 'comment',
    targetId: comment.id,
    targetLabel: `@${comment.username} · ${comment.targetKey}`,
    detail: comment.text.slice(0, 160),
  });
}
