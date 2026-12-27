import React, { useMemo, useState } from 'react';
import { MessageSquare, Plus, Search, Trash2 } from 'lucide-react';
import type { AdminSentMessageItem, DirectMessageCategory } from '../../types/admin';

interface AdminMessagesTabProps {
  sentMessages: AdminSentMessageItem[];
  loading: boolean;
  onOpenComposer: () => void;
  onDeleteSentMessage: (message: AdminSentMessageItem) => Promise<void>;
  formatDate: (ms: number) => string;
}

type CategoryFilter = 'all' | DirectMessageCategory;

function getCategoryLabel(category: DirectMessageCategory): string {
  if (category === 'stream_fixed') return 'Stream Sorted';
  if (category === 'request_added') return 'Request Added';
  return 'General';
}

function getCategoryToneClass(category: DirectMessageCategory): string {
  if (category === 'stream_fixed') return 'text-emerald-300';
  if (category === 'request_added') return 'text-[#FFFFFF]';
  return 'text-[#FFD100]';
}

export function AdminMessagesTab({
  sentMessages,
  loading,
  onOpenComposer,
  onDeleteSentMessage,
  formatDate,
}: AdminMessagesTabProps) {
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sentMessages.filter((m) => {
      if (filter !== 'all' && m.category !== filter) return false;
      if (!q) return true;
      return (
        m.recipientDisplayName.toLowerCase().includes(q) ||
        m.recipientUsername.toLowerCase().includes(q) ||
        m.subject.toLowerCase().includes(q) ||
        m.body.toLowerCase().includes(q) ||
        m.relatedTitle.toLowerCase().includes(q)
      );
    });
  }, [filter, searchQuery, sentMessages]);

  const handleDelete = async (msg: AdminSentMessageItem) => {
    setDeletingId(msg.id);
    try {
      await onDeleteSentMessage(msg);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <p className="text-sm text-[#D2D2D2]">
            Send custom or pre-written updates directly to any user&apos;s LIDLFLIX inbox.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenComposer}
          className="px-4 py-2.5 rounded-xl glass-gold text-xs font-bold text-[#141414] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>New Direct Message</span>
        </button>
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'all', label: `All (${sentMessages.length})` },
              {
                id: 'stream_fixed',
                label: `Stream Sorted (${sentMessages.filter((m) => m.category === 'stream_fixed').length})`,
              },
              {
                id: 'request_added',
                label: `Request Added (${sentMessages.filter((m) => m.category === 'request_added').length})`,
              },
              {
                id: 'general',
                label: `General (${sentMessages.filter((m) => m.category === 'general').length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-all tabular-nums ${
                filter === tab.id
                  ? 'glass-cobalt text-[#FFFFFF]'
                  : 'glass-control text-[#D2D2D2] hover:text-[#FFFFFF]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search
            className="w-4 h-4 text-[#B3B3B3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search sent messages..."
            className="w-full pl-9 pr-3 py-2 rounded-xl glass-control focus:border-[#E61E2A] focus:outline-none text-xs text-[#FFFFFF] placeholder:text-[#808080]"
          />
        </div>
      </div>

      {loading && sentMessages.length === 0 ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-24 rounded-2xl glass-surface animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="glass-surface rounded-2xl p-10 text-center space-y-2">
          <MessageSquare className="w-7 h-7 text-[#FFFFFF] mx-auto" aria-hidden="true" />
          <p className="font-display text-lg font-semibold text-[#FFFFFF]">
            {sentMessages.length === 0
              ? 'No direct messages sent yet'
              : 'No messages match this filter'}
          </p>
          <p className="text-sm text-[#B3B3B3]">
            Use New Direct Message above, or click DM Reporter from Stream Reports to let a user know their issue is sorted.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((msg) => {
            const confirmingDelete = confirmDeleteId === msg.id;
            const isDeleting = deletingId === msg.id;

            return (
              <article
                key={msg.id}
                className="glass-surface rounded-2xl p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4"
              >
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`font-mono font-semibold uppercase ${getCategoryToneClass(
                        msg.category
                      )}`}
                    >
                      {getCategoryLabel(msg.category)}
                    </span>
                    <span aria-hidden="true" className="text-[#808080]">
                      ·
                    </span>
                    <span className="text-[#D2D2D2]">
                      To <span className="font-semibold text-[#FFFFFF]">{msg.recipientDisplayName}</span>{' '}
                      <span className="font-mono text-[#FFFFFF]">@{msg.recipientUsername}</span>
                    </span>
                    {msg.relatedTitle && (
                      <>
                        <span aria-hidden="true" className="text-[#808080]">
                          ·
                        </span>
                        <span className="text-[#D2D2D2] font-medium truncate max-w-[260px]">
                          {msg.relatedTitle}
                        </span>
                      </>
                    )}
                    <span className="font-mono text-[#808080]">
                      · {formatDate(msg.createdAtMs)}
                    </span>
                  </div>

                  <p className="font-display text-sm font-bold text-[#FFFFFF]">{msg.subject}</p>
                  <p className="text-xs text-[#D2D2D2] leading-relaxed whitespace-pre-wrap break-words">
                    {msg.body}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {confirmingDelete ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => void handleDelete(msg)}
                        className="px-3 py-1.5 rounded-lg bg-[#E61E2A] text-[#FFFFFF] text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        {isDeleting ? 'Deleting...' : 'Confirm Delete'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1.5 rounded-lg glass-control text-xs text-[#D2D2D2] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(msg.id)}
                      className="px-3 py-1.5 rounded-lg glass-control hover:!border-[#E61E2A]/70 text-xs font-semibold text-[#FCA5A5] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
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
