import React, { useEffect, useMemo, useState } from 'react';
import { Check, MessageSquare, Send, X } from 'lucide-react';
import { DM_TEMPLATES } from '../../types/admin';
import type {
  AdminSentMessageItem,
  AdminUserSummary,
  DirectMessageCategory,
} from '../../types/admin';
import { sendAdminDirectMessage } from '../../services/firebaseAdmin';

export interface DmComposerContext {
  recipientUid?: string;
  recipientDisplayName?: string;
  relatedTitle?: string;
  episodeTag?: string;
  defaultTemplateId?: string;
  reportIdToResolve?: string;
  lockRecipient?: boolean;
}

interface SendDmModalProps {
  isOpen: boolean;
  users: AdminUserSummary[];
  initialContext: DmComposerContext | null;
  onClose: () => void;
  onSent: (message: AdminSentMessageItem, resolvedReportId?: string) => Promise<void> | void;
}

const CATEGORY_OPTIONS: Array<{ id: DirectMessageCategory; label: string }> = [
  { id: 'stream_fixed', label: 'Stream Sorted' },
  { id: 'request_added', label: 'Request Added' },
  { id: 'general', label: 'General' },
];

export function SendDmModal({
  isOpen,
  users,
  initialContext,
  onClose,
  onSent,
}: SendDmModalProps) {
  const [recipientUid, setRecipientUid] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState('custom');
  const [category, setCategory] = useState<DirectMessageCategory>('general');
  const [relatedTitle, setRelatedTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [markReportResolved, setMarkReportResolved] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const ctx = initialContext || {};
    const initialUid = ctx.recipientUid || '';
    const title = (ctx.relatedTitle || '').trim();
    const epTag = (ctx.episodeTag || '').trim();
    const tplId =
      ctx.defaultTemplateId ||
      (ctx.reportIdToResolve ? (epTag ? 'episode_sorted' : 'stream_sorted') : 'custom');
    const tpl = DM_TEMPLATES.find((t) => t.id === tplId) || DM_TEMPLATES[0];

    setRecipientUid(initialUid);
    setUserSearch('');
    setSelectedTemplateId(tpl.id);
    setCategory(tpl.category);
    setRelatedTitle(title);
    setSubject(tpl.buildSubject(title || undefined, epTag || undefined));
    setBody(tpl.buildBody(title || undefined, epTag || undefined));
    setMarkReportResolved(Boolean(ctx.reportIdToResolve));
    setError('');
    setSending(false);
  }, [initialContext, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !sending) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, sending]);

  const selectedUser = useMemo(
    () => users.find((u) => u.id === recipientUid) || null,
    [recipientUid, users]
  );

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users.slice(0, 60);
    return users
      .filter(
        (u) =>
          u.displayName.toLowerCase().includes(q) ||
          u.username.toLowerCase().includes(q)
      )
      .slice(0, 60);
  }, [userSearch, users]);

  if (!isOpen) return null;

  const isRecipientLocked = Boolean(initialContext?.lockRecipient && initialContext?.recipientUid);
  const resolvedDisplayName =
    selectedUser?.displayName || initialContext?.recipientDisplayName || 'Viewer';
  const resolvedUsername = selectedUser?.username || 'viewer';

  const applyTemplate = (templateId: string) => {
    const tpl = DM_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    setSelectedTemplateId(tpl.id);
    setCategory(tpl.category);
    setError('');
    const title = relatedTitle.trim() || initialContext?.relatedTitle || '';
    const epTag = initialContext?.episodeTag || '';
    setSubject(tpl.buildSubject(title || undefined, epTag || undefined));
    setBody(tpl.buildBody(title || undefined, epTag || undefined));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanUid = recipientUid.trim();
    if (!cleanUid) {
      setError('Please select a recipient account.');
      return;
    }
    const cleanSubject = subject.trim();
    const cleanBody = body.trim();
    if (!cleanSubject) {
      setError('Please enter a subject.');
      return;
    }
    if (!cleanBody) {
      setError('Please enter a message.');
      return;
    }

    setSending(true);
    try {
      const sent = await sendAdminDirectMessage({
        recipientUid: cleanUid,
        recipientUsername: resolvedUsername,
        recipientDisplayName: resolvedDisplayName,
        subject: cleanSubject,
        body: cleanBody,
        category,
        relatedTitle: relatedTitle.trim(),
      });
      await onSent(
        sent,
        initialContext?.reportIdToResolve && markReportResolved
          ? initialContext.reportIdToResolve
          : undefined
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="send-dm-modal-title"
      onClick={() => !sending && onClose()}
    >
      <div
        className="w-full max-w-xl glass-elevated rounded-3xl p-6 sm:p-7 space-y-5 max-h-[90vh] overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl glass-cobalt flex items-center justify-center shrink-0">
              <MessageSquare className="w-5 h-5 text-[#FFFFFF]" aria-hidden="true" />
            </div>
            <div>
              <h2 id="send-dm-modal-title" className="font-display text-xl font-bold text-[#FFFFFF]">
                Send Direct Message
              </h2>
              <p className="text-xs text-[#B3B3B3]">
                Delivered straight to the user&apos;s account Messages inbox.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={sending}
            onClick={onClose}
            className="w-8 h-8 rounded-xl glass-control text-[#B3B3B3] hover:text-[#FFFFFF] flex items-center justify-center cursor-pointer shrink-0 disabled:opacity-50"
            aria-label="Close message composer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
          {/* Recipient */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#D2D2D2]">Recipient</label>
            {isRecipientLocked ? (
              <div className="rounded-xl glass-control px-3.5 py-2.5 flex items-center justify-between gap-2 text-sm">
                <div className="min-w-0 truncate">
                  <span className="font-bold text-[#FFFFFF]">{resolvedDisplayName}</span>{' '}
                  <span className="font-mono text-xs text-[#FFFFFF]">@{resolvedUsername}</span>
                </div>
                <span className="text-[11px] font-mono text-emerald-300 shrink-0">Linked</span>
              </div>
            ) : (
              <div className="space-y-2">
                {users.length > 8 && (
                  <input
                    type="search"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Filter users by name or @username..."
                    className="w-full px-3.5 py-2 rounded-xl glass-control focus:border-[#E61E2A] focus:outline-none text-xs text-[#FFFFFF] placeholder:text-[#808080] bg-[#141414]"
                  />
                )}
                <select
                  value={recipientUid}
                  onChange={(e) => setRecipientUid(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl glass-control bg-[#181818] text-sm text-[#FFFFFF] focus:border-[#E61E2A] focus:outline-none"
                >
                  <option value="" className="bg-[#181818] text-[#B3B3B3]">
                    Select a registered user...
                  </option>
                  {filteredUsers.map((u) => (
                    <option key={u.id} value={u.id} className="bg-[#181818] text-[#FFFFFF]">
                      {u.displayName} (@{u.username})
                    </option>
                  ))}
                </select>
                {users.length === 0 && (
                  <p className="text-xs text-[#B3B3B3]">
                    No registered viewer accounts found yet.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Pre-written templates */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-[#D2D2D2]">Quick Template</span>
            <div className="flex flex-wrap gap-1.5">
              {DM_TEMPLATES.map((tpl) => {
                const active = selectedTemplateId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyTemplate(tpl.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                      active
                        ? 'glass-gold text-[#141414] font-bold'
                        : 'glass-control text-[#D2D2D2] hover:text-[#FFFFFF]'
                    }`}
                  >
                    {active && <Check className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />}
                    <span>{tpl.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Category & Related Title */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#D2D2D2]">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as DirectMessageCategory)}
                className="w-full px-3.5 py-2 rounded-xl glass-control bg-[#181818] text-xs text-[#FFFFFF] focus:border-[#E61E2A] focus:outline-none"
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id} className="bg-[#181818] text-[#FFFFFF]">
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#D2D2D2]">
                Related Title (optional)
              </span>
              <input
                type="text"
                maxLength={200}
                value={relatedTitle}
                onChange={(e) => setRelatedTitle(e.target.value)}
                placeholder="e.g. Breaking Bad S01E02"
                className="w-full px-3.5 py-2 rounded-xl glass-control focus:border-[#E61E2A] focus:outline-none text-xs text-[#FFFFFF] placeholder:text-[#808080] bg-[#141414]"
              />
            </label>
          </div>

          {/* Subject */}
          <label className="block space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#D2D2D2]">Subject</span>
              <span className="text-[11px] font-mono text-[#808080] tabular-nums">
                {subject.length}/120
              </span>
            </div>
            <input
              type="text"
              maxLength={120}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Stream sorted — ready to watch!"
              className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#FFFFFF]/70 focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080] bg-[#141414]"
            />
          </label>

          {/* Body */}
          <label className="block space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#D2D2D2]">Message</span>
              <span className="text-[11px] font-mono text-[#808080] tabular-nums">
                {body.length}/1500
              </span>
            </div>
            <textarea
              rows={4}
              maxLength={1500}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write a custom note or edit the pre-written template above..."
              className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#FFFFFF]/70 focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080] bg-[#141414] resize-y"
            />
          </label>

          {/* Resolve linked report checkbox */}
          {initialContext?.reportIdToResolve && (
            <label className="flex items-center gap-2.5 rounded-xl glass-control px-3.5 py-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={markReportResolved}
                onChange={(e) => setMarkReportResolved(e.target.checked)}
                className="w-4 h-4 accent-[#FFFFFF] rounded cursor-pointer"
              />
              <span className="text-xs font-semibold text-[#FFFFFF]">
                Also mark this stream report as Resolved after sending
              </span>
            </label>
          )}

          {error && (
            <p role="alert" className="text-xs font-medium text-[#FCA5A5]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              disabled={sending}
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl glass-control text-xs font-semibold text-[#D2D2D2] hover:text-[#FFFFFF] cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={sending || !recipientUid}
              className="px-5 py-2.5 rounded-xl glass-gold text-xs font-bold text-[#141414] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{sending ? 'Sending...' : 'Send DM'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
