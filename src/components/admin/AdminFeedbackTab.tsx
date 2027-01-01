import React, { useMemo, useState } from 'react';
import { Check, Inbox, MessageSquare, Search, Trash2 } from 'lucide-react';
import {
  AdminEmptyState,
  AdminPill,
  AdminSegmented,
  AdminSkeleton,
} from './AdminUI';
import type { FeedbackSubmission } from '../../types/admin';

type InboxFilter = 'all' | 'pending' | 'added';

interface AdminFeedbackTabProps {
  feedbackList: FeedbackSubmission[];
  loading: boolean;
  confirmDeleteId: string | null;
  onRequestDelete: (id: string | null) => void;
  onFindFromRequest: (entry: FeedbackSubmission) => void;
  onSendDm: (entry: FeedbackSubmission) => void;
  onToggleStatus: (entry: FeedbackSubmission) => void;
  onDelete: (id: string) => void;
  formatDate: (ms: number) => string;
}

export function AdminFeedbackTab({
  feedbackList,
  loading,
  confirmDeleteId,
  onRequestDelete,
  onFindFromRequest,
  onSendDm,
  onToggleStatus,
  onDelete,
  formatDate,
}: AdminFeedbackTabProps) {
  const [inboxFilter, setInboxFilter] = useState<InboxFilter>('all');

  const pendingCount = useMemo(
    () => feedbackList.filter((f) => f.status === 'pending').length,
    [feedbackList]
  );
  const addedCount = feedbackList.length - pendingCount;

  const filteredFeedback = useMemo(() => {
    if (inboxFilter === 'all') return feedbackList;
    return feedbackList.filter((f) => f.status === inboxFilter);
  }, [feedbackList, inboxFilter]);

  return (
    <section className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <AdminSegmented<InboxFilter>
          ariaLabel="Filter feedback entries"
          value={inboxFilter}
          onChange={setInboxFilter}
          options={[
            { id: 'all', label: `All (${feedbackList.length})` },
            { id: 'pending', label: `Pending (${pendingCount})` },
            { id: 'added', label: `Added (${addedCount})` },
          ]}
        />
        <p className="text-xs font-mono text-[#A9B0C4] tabular-nums">
          Showing <span className="text-[#F8F7F3] font-bold">{filteredFeedback.length}</span> of{' '}
          {feedbackList.length}
        </p>
      </div>

      {loading && feedbackList.length === 0 ? (
        <AdminSkeleton rows={3} className="[&>div]:h-28" />
      ) : filteredFeedback.length === 0 ? (
        <AdminEmptyState
          icon={Inbox}
          accent="sky"
          title={
            feedbackList.length === 0
              ? 'No movie requests or feedback yet'
              : 'No entries match this filter'
          }
          description="Messages sent from the Welcome screen Contact form will appear here automatically."
        />
      ) : (
        <div className="space-y-3">
          {filteredFeedback.map((entry) => {
            const isAdded = entry.status === 'added';
            const confirmingDelete = confirmDeleteId === entry.id;

            return (
              <article
                key={entry.id}
                className="glass-surface rounded-2xl p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4"
              >
                <div className="space-y-2.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <AdminPill tone={isAdded ? 'success' : 'warning'} dot>
                      {isAdded ? 'Added' : 'Pending'}
                    </AdminPill>
                    <span className="text-[#CDD2E1] font-semibold">{entry.topic}</span>
                    <span aria-hidden="true" className="text-[#7E8599]">
                      ·
                    </span>
                    <span className="font-semibold text-[#F8F7F3]">{entry.name}</span>
                    <span className="text-[#A9B0C4]">({entry.email})</span>
                    <span className="font-mono text-[#7E8599]">
                      · {formatDate(entry.createdAtMs)}
                    </span>
                  </div>

                  <p className="text-sm text-[#CDD2E1] leading-relaxed whitespace-pre-wrap break-words">
                    {entry.message}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {entry.topic === 'Title Request' && (
                    <button
                      type="button"
                      onClick={() => onFindFromRequest(entry)}
                      className="px-3 py-1.5 rounded-lg glass-cobalt text-[#07080F] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Search className="w-3.5 h-3.5" />
                      <span>Find &amp; Add</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onSendDm(entry)}
                    className="px-3 py-1.5 rounded-lg glass-control hover:!border-[#F8F7F3] text-[#F8F7F3] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-[#F8F7F3]" />
                    <span>Send DM</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleStatus(entry)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                      isAdded ? 'glass-control text-[#CDD2E1]' : 'glass-gold font-bold'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{isAdded ? 'Mark Pending' : 'Mark Added'}</span>
                  </button>

                  {confirmingDelete ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onDelete(entry.id)}
                        className="px-3 py-1.5 rounded-lg bg-[#FF3B4E] text-[#07080F] text-xs font-bold cursor-pointer"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => onRequestDelete(null)}
                        className="px-2.5 py-1.5 rounded-lg glass-control text-xs text-[#CDD2E1] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onRequestDelete(entry.id)}
                      className="px-3 py-1.5 rounded-lg glass-control hover:!border-[#FF3B4E]/70 text-xs font-semibold text-[#FF9AA6] inline-flex items-center gap-1 cursor-pointer"
                      aria-label={`Delete entry from ${entry.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
