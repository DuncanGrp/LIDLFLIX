import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Flag, X } from 'lucide-react';
import { useAccount } from '../context/AccountContext';
import { submitStreamReportToFirestore } from '../services/firebaseAdmin';
import type { AdminMediaType } from '../types/admin';

interface ReportStreamModalProps {
  isOpen: boolean;
  onClose: () => void;
  mediaType: AdminMediaType;
  tmdbId?: number;
  customId?: string;
  title: string;
  seasonNumber?: number;
  episodeNumber?: number;
  serverId?: string;
}

const PRESET_ISSUES = [
  'Stream failed to load / black screen',
  'Infinite buffering or stream keeps freezing',
  'Audio or subtitles out of sync',
  'Wrong movie or episode playing',
  'Playback error code shown',
];

export function ReportStreamModal({
  isOpen,
  onClose,
  mediaType,
  tmdbId,
  customId,
  title,
  seasonNumber,
  episodeNumber,
  serverId = 'auto',
}: ReportStreamModalProps) {
  const { user } = useAccount();
  const [errorSummary, setErrorSummary] = useState(PRESET_ISSUES[0]);
  const [details, setDetails] = useState('');
  const [reporterName, setReporterName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorSummary(PRESET_ISSUES[0]);
    setDetails('');
    setSubmitted(false);
    setErrorMsg('');
    setReporterName(user?.displayName || (user?.username ? `@${user.username}` : ''));
  }, [isOpen, user]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      await submitStreamReportToFirestore({
        mediaType,
        tmdbId,
        customId,
        title,
        seasonNumber,
        episodeNumber,
        serverId,
        errorSummary,
        details,
        reporterName: reporterName.trim() || 'Guest Viewer',
      });
      setSubmitted(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send stream report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-stream-heading"
    >
      <div className="w-full max-w-lg rounded-3xl glass-elevated p-6 sm:p-7 space-y-5 relative">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#E60A14]/20 border border-[#E60A14]/45 flex items-center justify-center shrink-0">
              <Flag className="w-4 h-4 text-[#FCA5A5]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 id="report-stream-heading" className="font-display text-lg font-bold text-white truncate">
                Report Broken Stream
              </h2>
              <p className="text-xs text-[#94A3B8] truncate">
                {title}
                {mediaType === 'tv' && seasonNumber && episodeNumber
                  ? ` · S${String(seasonNumber).padStart(2, '0')}E${String(episodeNumber).padStart(2, '0')}`
                  : ''}
                {serverId ? ` · Server: ${serverId}` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close report modal"
            className="w-8 h-8 rounded-full glass-control text-[#CBD5E1] hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {submitted ? (
          <div className="py-6 text-center space-y-4">
            <CheckCircle2 className="w-11 h-11 text-emerald-400 mx-auto" />
            <div className="space-y-1">
              <p className="font-display text-lg font-bold text-white">Report Sent to Admin</p>
              <p className="text-sm text-[#CBD5E1]">
                Thanks for flagging this stream. In the meantime, try switching servers from the selector below the player.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2.5 rounded-xl glass-gold font-bold text-sm cursor-pointer"
            >
              Back to Player
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#CBD5E1]">What went wrong?</span>
              <select
                value={errorSummary}
                onChange={(e) => setErrorSummary(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl glass-control bg-[#0F1420] text-sm text-white focus:border-[#FFF000] focus:outline-none"
              >
                {PRESET_ISSUES.map((issue) => (
                  <option key={issue} value={issue} className="bg-[#0F1420] text-white">
                    {issue}
                  </option>
                ))}
              </select>
            </label>

            {!user && (
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#CBD5E1]">Your Name (optional)</span>
                <input
                  type="text"
                  maxLength={80}
                  value={reporterName}
                  onChange={(e) => setReporterName(e.target.value)}
                  placeholder="Guest Viewer"
                  className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#FFF000] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
                />
              </label>
            )}

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#CBD5E1]">
                Additional Details (optional)
              </span>
              <textarea
                rows={3}
                maxLength={1000}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="e.g. Keeps stopping at 14:20 on Nebula server..."
                className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#FFF000] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
              />
            </label>

            {errorMsg && (
              <div role="alert" className="flex items-center gap-2 text-xs text-[#FCA5A5]">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl glass-control text-xs font-semibold text-[#CBD5E1] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 rounded-xl glass-gold font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{submitting ? 'Submitting...' : 'Submit Report'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
