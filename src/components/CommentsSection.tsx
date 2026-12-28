import React, { useCallback, useEffect, useState } from 'react';
import { formatUkDate } from '../utils/ukFormat';
import {
  AlertCircle,
  Loader2,
  LogIn,
  Mail,
  MessageSquare,
  Send,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useAccount } from '../context/AccountContext';
import { useAdmin } from '../context/AdminContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import {
  deleteCommentFromFirestore,
  fetchCommentsFromFirestore,
  postCommentToFirestore,
} from '../services/firebaseComments';
import type { MediaComment } from '../types/comment';
import { VerifiedBadge } from './VerifiedBadge';

interface CommentsSectionProps {
  targetKey: string;
  title: string;
  mediaType: 'movie' | 'tv';
  seasonNumber?: number;
  episodeNumber?: number;
}

function formatCommentTime(ms: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatUkDate(ms, '');
}

export function CommentsSection({
  targetKey,
  title,
  mediaType,
  seasonNumber,
  episodeNumber,
}: CommentsSectionProps) {
  const { user, openAuthModal, openAccountModal } = useAccount();
  const { isAdminAuthenticated } = useAdmin();
  const { siteConfig } = useSiteConfig();
  const commentsDisabled = siteConfig.commentsEnabled === false;

  const [comments, setComments] = useState<MediaComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [draftText, setDraftText] = useState('');
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState('');

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadComments = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const items = await fetchCommentsFromFirestore(targetKey);
      setComments(items);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load comments right now.');
    } finally {
      setLoading(false);
    }
  }, [targetKey]);

  useEffect(() => {
    if (commentsDisabled) return;
    void loadComments();
    setDraftText('');
    setPostError('');
    setConfirmDeleteId(null);
  }, [commentsDisabled, loadComments]);

  const submitDraft = async () => {
    if (!user) return;
    const clean = draftText.trim();
    if (!clean) {
      setPostError('Please write a comment before posting.');
      return;
    }

    setPosting(true);
    setPostError('');
    try {
      const created = await postCommentToFirestore(user, targetKey, {
        text: clean,
        seasonNumber: mediaType === 'tv' ? seasonNumber : undefined,
        episodeNumber: mediaType === 'tv' ? episodeNumber : undefined,
      });
      setComments((prev) => [created, ...prev]);
      setDraftText('');
    } catch (err) {
      setPostError(err instanceof Error ? err.message : 'Unable to post comment.');
    } finally {
      setPosting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitDraft();
  };

  const handleDelete = async (comment: MediaComment) => {
    setDeletingId(comment.id);
    setPostError('');
    try {
      const isOwner = Boolean(user && user.uid === comment.userId);
      if (!isOwner && !isAdminAuthenticated) {
        throw new Error('You do not have permission to delete this comment.');
      }
      await deleteCommentFromFirestore(comment.id);
      setComments((prev) => prev.filter((c) => c.id !== comment.id));
      setConfirmDeleteId(null);
    } catch (err) {
      setPostError(err instanceof Error ? err.message : 'Unable to delete comment.');
    } finally {
      setDeletingId(null);
    }
  };

  const episodeTag =
    mediaType === 'tv' && seasonNumber && episodeNumber
      ? `S${String(seasonNumber).padStart(2, '0')}E${String(episodeNumber).padStart(2, '0')}`
      : null;

  if (commentsDisabled) {
    return null;
  }

  return (
    <section
      aria-labelledby="watch-comments-heading"
      className="glass-surface rounded-2xl p-5 sm:p-6 space-y-6"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#FFFFFF]/10 pb-4">
        <div className="flex items-center gap-2.5">
          <MessageSquare className="w-5 h-5 text-[#FFFFFF] shrink-0" aria-hidden="true" />
          <h2 id="watch-comments-heading" className="font-display text-xl font-bold text-[#FFFFFF]">
            Comments
          </h2>
        </div>

        <span className="text-xs font-mono text-[#B3B3B3] tabular-nums">
          {comments.length} {comments.length === 1 ? 'comment' : 'comments'}
        </span>
      </div>

      {/* Composer or Guest / Unverified Prompt */}
      {user ? (
        user.emailVerified ? (
          <form onSubmit={handleSubmit} className="space-y-3" noValidate>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#B3B3B3]">
              <div className="flex items-center gap-1.5 min-w-0">
                <span>Commenting as</span>
                <span className="font-semibold text-[#FFFFFF] truncate max-w-[180px]">
                  {user.displayName}
                </span>
                {user.verified && <VerifiedBadge size="sm" />}
                <span className="font-mono text-[#808080] truncate">@{user.username}</span>
              </div>

              {episodeTag && (
                <span className="font-mono text-[#FFFFFF] tabular-nums">
                  Episode {episodeTag}
                </span>
              )}
            </div>

            <div className="space-y-2">
              <label htmlFor="watch-comment-input" className="sr-only">
                Write a comment
              </label>
              <textarea
                id="watch-comment-input"
                rows={3}
                maxLength={800}
                value={draftText}
                onChange={(e) => {
                  setDraftText(e.target.value);
                  if (postError) setPostError('');
                }}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !posting) {
                    e.preventDefault();
                    void submitDraft();
                  }
                }}
                placeholder={`Share your thoughts on ${title}...`}
                className="w-full px-4 py-3 rounded-xl glass-control focus:!border-[#FFFFFF]/80 focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080] resize-y"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-[11px] font-mono text-[#808080] tabular-nums">
                  {draftText.length} / 800
                </span>

                <button
                  type="submit"
                  disabled={posting || !draftText.trim()}
                  className="px-4 py-2 rounded-xl glass-gold disabled:opacity-50 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-transform active:scale-[0.98]"
                >
                  {posting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      <span>Posting...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Post Comment</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        ) : (
          <div className="glass-control !border-[#FFFFFF]/30 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#FFFFFF] inline-flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#FFFFFF]" aria-hidden="true" />
                <span>Verify your email to post comments</span>
              </p>
              <p className="text-xs text-[#B3B3B3]">
                Click the verification link sent to {user.email}, then refresh in Account Settings.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openAccountModal()}
              className="px-4 py-2 rounded-xl glass-gold text-xs font-bold whitespace-nowrap cursor-pointer shrink-0"
            >
              Open Account Settings
            </button>
          </div>
        )
      ) : (
        <div className="glass-control rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[#FFFFFF]">Join the conversation</p>
            <p className="text-xs text-[#B3B3B3]">
              Sign in or create a free account to post a comment on {title}.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="px-4 py-2 rounded-xl glass-gold text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign In</span>
            </button>
            <button
              type="button"
              onClick={() => openAuthModal('register')}
              className="px-4 py-2 rounded-xl glass-control hover:!border-[#E61E2A] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5 text-[#FFFFFF]" aria-hidden="true" />
              <span>Create Account</span>
            </button>
          </div>
        </div>
      )}

      {postError && (
        <p role="alert" className="flex items-center gap-1.5 text-xs text-red-300">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{postError}</span>
        </p>
      )}

      {/* Comments Feed */}
      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="h-20 rounded-xl glass-control animate-pulse" />
          ))}
        </div>
      ) : loadError ? (
        <div className="glass-control rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[#FCA5A5]">{loadError}</p>
          <button
            type="button"
            onClick={() => void loadComments()}
            className="px-3 py-1.5 rounded-xl glass-control text-xs font-semibold text-[#FFFFFF] cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : comments.length === 0 ? (
        <p className="text-sm text-[#B3B3B3] py-2">
          No comments yet. Be the first to share what you thought!
        </p>
      ) : (
        <div className="divide-y divide-[#FFFFFF]/10">
          {comments.map((comment) => {
            const canDelete =
              Boolean(user && user.uid === comment.userId) || isAdminAuthenticated;
            const confirming = confirmDeleteId === comment.id;
            const isDeleting = deletingId === comment.id;

            return (
              <article key={comment.id} className="py-4 first:pt-1 last:pb-1 flex items-start gap-3.5">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center font-display font-bold text-sm shrink-0 ${
                    comment.verified
                      ? 'glass-cobalt !border-[#0EA5E9] text-[#141414]'
                      : 'glass-control text-[#D2D2D2]'
                  }`}
                  aria-hidden="true"
                >
                  {comment.displayName.slice(0, 1).toUpperCase() || '?'}
                </div>

                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                      <span className="font-display text-sm font-bold text-[#FFFFFF] truncate max-w-[200px]">
                        {comment.displayName}
                      </span>
                      {comment.verified && <VerifiedBadge size="sm" />}
                      <span className="font-mono text-xs text-[#B3B3B3] truncate">
                        @{comment.username}
                      </span>
                      {comment.seasonNumber && comment.episodeNumber && (
                        <span className="font-mono text-[11px] text-[#FFFFFF] tabular-nums">
                          · S{String(comment.seasonNumber).padStart(2, '0')}E
                          {String(comment.episodeNumber).padStart(2, '0')}
                        </span>
                      )}
                      <span className="font-mono text-[11px] text-[#808080] tabular-nums">
                        · {formatCommentTime(comment.createdAtMs)}
                      </span>
                    </div>

                    {canDelete && (
                      <div className="shrink-0">
                        {confirming ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => void handleDelete(comment)}
                              className="px-2.5 py-1 rounded-md bg-[#E61E2A] text-[#141414] text-[11px] font-bold cursor-pointer disabled:opacity-60"
                            >
                              {isDeleting ? 'Deleting...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded-lg glass-control text-[11px] text-[#D2D2D2] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(comment.id)}
                            className="p-1.5 rounded-md text-[#B3B3B3] hover:text-[#FCA5A5] hover:bg-[#FFFFFF]/5 cursor-pointer transition-colors"
                            aria-label="Delete comment"
                            title="Delete comment"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <p className="text-sm text-[#D2D2D2] leading-relaxed whitespace-pre-wrap break-words">
                    {comment.text}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
