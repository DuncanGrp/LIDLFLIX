import { useMemo, useState } from 'react';
import { Download, MessageSquare, ShieldAlert, Trash2 } from 'lucide-react';
import {
  AdminEmptyState,
  AdminPill,
  AdminSearchField,
  AdminSectionHeader,
  AdminSegmented,
  AdminSkeleton,
} from './AdminUI';
import { deleteCommentForModeration } from '../../services/firebaseComments';
import { downloadCsv } from '../../utils/csvExport';
import type { AdminModerationComment } from '../../types/admin';

type ModerationFilter = 'all' | 'episode' | 'title';

interface AdminModerationTabProps {
  comments: AdminModerationComment[];
  titleLookup: Record<string, string>;
  loading: boolean;
  formatDate: (ms: number) => string;
  onCommentDeleted: (commentId: string) => void;
  onBanner: (msg: string) => void;
}

function episodeTag(comment: Pick<AdminModerationComment, 'seasonNumber' | 'episodeNumber'>): string {
  const parts: string[] = [];
  if (comment.seasonNumber >= 1) parts.push(`S${comment.seasonNumber}`);
  if (comment.episodeNumber >= 1) parts.push(`E${comment.episodeNumber}`);
  return parts.join(' ');
}

export function AdminModerationTab({
  comments,
  titleLookup,
  loading,
  formatDate,
  onCommentDeleted,
  onBanner,
}: AdminModerationTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<ModerationFilter>('all');
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [localError, setLocalError] = useState('');

  const episodeCount = useMemo(
    () => comments.filter((c) => c.seasonNumber >= 1).length,
    [comments]
  );
  const titleCount = comments.length - episodeCount;

  const filteredComments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return comments.filter((comment) => {
      if (filter === 'episode' && comment.seasonNumber < 1) return false;
      if (filter === 'title' && comment.seasonNumber >= 1) return false;
      if (!q) return true;
      const resolvedTitle = titleLookup[comment.targetKey] || '';
      return (
        comment.text.toLowerCase().includes(q) ||
        comment.username.toLowerCase().includes(q) ||
        comment.displayName.toLowerCase().includes(q) ||
        comment.targetKey.toLowerCase().includes(q) ||
        resolvedTitle.toLowerCase().includes(q)
      );
    });
  }, [comments, filter, searchQuery, titleLookup]);

  const handleDelete = async (comment: AdminModerationComment) => {
    setDeletingId(comment.id);
    setLocalError('');
    try {
      await deleteCommentForModeration(comment);
      onCommentDeleted(comment.id);
      setConfirmingId(null);
      onBanner(`Deleted comment from @${comment.username}.`);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not delete comment.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleExportCsv = () => {
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    downloadCsv(
      `lidlflix-comments-moderation-${stamp}.csv`,
      [
        'Comment ID',
        'Posted (ms)',
        'Posted (local)',
        'Author',
        'Username',
        'Author UID',
        'Target Key',
        'Resolved Title',
        'Season',
        'Episode',
        'Text',
      ],
      filteredComments.map((comment) => [
        comment.id,
        comment.createdAtMs,
        formatDate(comment.createdAtMs),
        comment.displayName,
        comment.username,
        comment.authorId,
        comment.targetKey,
        titleLookup[comment.targetKey] || '',
        comment.seasonNumber,
        comment.episodeNumber,
        comment.text,
      ])
    );
  };

  return (
    <section className="space-y-5">
      <AdminSectionHeader
        icon={ShieldAlert}
        accent="violet"
        eyebrow="Community"
        title="Comment Moderation"
        description="Review the latest viewer comments across every title and episode, and remove anything abusive or off-topic."
        actions={
          <>
            <AdminPill tone="neutral">Loaded {comments.length}</AdminPill>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredComments.length === 0}
              className="px-3.5 py-2 rounded-xl glass-gold text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
          </>
        }
      />

      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-col md:flex-row md:items-center gap-3 flex-1 min-w-0">
          <AdminSearchField
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search comment text, author or title..."
            ariaLabel="Search comments for moderation"
            className="flex-1 min-w-0 md:max-w-md"
          />
          <AdminSegmented<ModerationFilter>
            ariaLabel="Filter comments"
            value={filter}
            onChange={setFilter}
            options={[
              { id: 'all', label: `All (${comments.length})` },
              { id: 'episode', label: `Episodes (${episodeCount})` },
              { id: 'title', label: `Title-level (${titleCount})` },
            ]}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <AdminPill tone="violet">Showing {filteredComments.length}</AdminPill>
        <AdminPill tone="info">Newest first</AdminPill>
      </div>

      {localError && (
        <div
          role="alert"
          className="px-4 py-3 rounded-xl bg-[#FF3B4E]/15 border border-[#FF3B4E]/40 text-sm text-[#FF9AA6] flex items-center justify-between gap-3"
        >
          <span>{localError}</span>
          <button
            type="button"
            onClick={() => setLocalError('')}
            className="text-xs text-[#F8F7F3] hover:underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {loading && comments.length === 0 ? (
        <AdminSkeleton rows={4} />
      ) : filteredComments.length === 0 ? (
        <AdminEmptyState
          icon={MessageSquare}
          accent="violet"
          title={
            comments.length === 0
              ? 'No viewer comments yet'
              : 'No comments match your filters'
          }
          description="Comments posted on movie, TV and custom watch pages appear here for moderation."
        />
      ) : (
        <ul className="glass-surface rounded-2xl divide-y divide-[#F8F7F3]/10 overflow-hidden">
          {filteredComments.map((comment) => {
            const confirming = confirmingId === comment.id;
            const deleting = deletingId === comment.id;
            const resolvedTitle = titleLookup[comment.targetKey];
            const epTag = episodeTag(comment);
            return (
              <li key={comment.id} className="p-4 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-8 h-8 rounded-full glass-control flex items-center justify-center font-display text-xs font-bold text-[#F8F7F3] shrink-0"
                      aria-hidden="true"
                    >
                      {(comment.displayName || comment.username || '?').slice(0, 1).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#F8F7F3] truncate">
                        {comment.displayName}{' '}
                        <span className="font-mono text-xs text-[#A9B0C4]">
                          @{comment.username}
                        </span>
                      </p>
                      <p className="text-[11px] font-mono text-[#7E8599] truncate">
                        {resolvedTitle || comment.targetKey}
                        {epTag ? ` · ${epTag}` : ''} · {formatDate(comment.createdAtMs)}
                      </p>
                    </div>
                  </div>

                  {confirming ? (
                    <div className="inline-flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleDelete(comment)}
                        disabled={deleting}
                        className="px-3 py-1.5 rounded-lg bg-[#FF3B4E] text-[#07080F] text-xs font-bold cursor-pointer disabled:opacity-60"
                      >
                        {deleting ? 'Deleting...' : 'Confirm Delete'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingId(null)}
                        disabled={deleting}
                        className="px-2.5 py-1.5 rounded-lg glass-control text-xs text-[#CDD2E1] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmingId(comment.id)}
                      className="px-3 py-1.5 rounded-lg glass-control hover:!border-[#FF3B4E]/70 text-xs font-semibold text-[#FF9AA6] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                      aria-label={`Delete comment by @${comment.username}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
                <p className="text-sm text-[#E2E5EF] leading-relaxed whitespace-pre-wrap break-words pl-[42px]">
                  {comment.text}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

