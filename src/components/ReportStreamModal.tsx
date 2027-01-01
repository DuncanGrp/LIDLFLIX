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
  initialSeasonNumber?: number;
  availableSeasons?: number[];
  defaultScope?: 'episode' | 'season';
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
  initialSeasonNumber,
  availableSeasons,
  defaultScope = 'episode',
  serverId = 'auto',
}: ReportStreamModalProps) {
  const { user } = useAccount();
  const [errorSummary, setErrorSummary] = useState(PRESET_ISSUES[0]);
  const [details, setDetails] = useState('');
  const [reporterName, setReporterName] = useState('');
  const [reportScope, setReportScope] = useState<'episode' | 'season'>(defaultScope);
  const [selectedSeason, setSelectedSeason] = useState<number>(
    initialSeasonNumber && initialSeasonNumber >= 1
      ? initialSeasonNumber
      : seasonNumber && seasonNumber >= 1
        ? seasonNumber
        : 1
  );
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const canChooseSeasonScope =
    mediaType === 'tv' && !customId && ((seasonNumber && seasonNumber >= 1) || (availableSeasons && availableSeasons.length > 0));
  const seasonOptions =
    availableSeasons && availableSeasons.length > 0
      ? availableSeasons
      : seasonNumber && seasonNumber >= 1
        ? [seasonNumber]
        : [];
  const isWholeSeason = canChooseSeasonScope && reportScope === 'season';
  const effectiveSeason = mediaType === 'tv' ? (isWholeSeason ? selectedSeason : seasonNumber || selectedSeason) : 0;
  const effectiveEpisode = mediaType === 'tv' ? (isWholeSeason ? 0 : episodeNumber || 0) : 0;

  useEffect(() => {
    if (!isOpen) return;
    setErrorSummary(PRESET_ISSUES[0]);
    setDetails('');
    setSubmitted(false);
    setErrorMsg('');
    setReportScope(
      mediaType === 'tv' && (defaultScope === 'season' || !episodeNumber || episodeNumber < 1)
        ? 'season'
        : 'episode'
    );
    setSelectedSeason(
      initialSeasonNumber && initialSeasonNumber >= 1
        ? initialSeasonNumber
        : seasonNumber && seasonNumber >= 1
          ? seasonNumber
          : availableSeasons && availableSeasons.length > 0
            ? availableSeasons[0]
            : 1
    );
    setReporterName(user?.displayName || (user?.username ? `@${user.username}` : ''));
  }, [isOpen, user, mediaType, defaultScope, initialSeasonNumber, seasonNumber, episodeNumber, availableSeasons]);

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
        seasonNumber: effectiveSeason,
        episodeNumber: effectiveEpisode,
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
        <div className="flex items-start justify-between gap-4 border-b border-[#F8F7F3]/10 pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#FF3B4E]/20 border border-[#FF3B4E]/45 flex items-center justify-center shrink-0">
              <Flag className="w-4 h-4 text-[#FF9AA6]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 id="report-stream-heading" className="font-display text-lg font-bold text-[#F8F7F3] truncate">
                {isWholeSeason ? 'Report Broken Season' : 'Report Broken Stream'}
              </h2>
              <p className="text-xs text-[#A9B0C4] truncate">
                {title}
                {mediaType === 'tv' && effectiveSeason >= 1
                  ? isWholeSeason
                    ? ` · Full Season ${effectiveSeason}`
                    : effectiveEpisode >= 1
                      ? ` · S${String(effectiveSeason).padStart(2, '0')}E${String(effectiveEpisode).padStart(2, '0')}`
                      : ''
                  : ''}
                {serverId ? ` · Server: ${serverId}` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close report modal"
            className="w-8 h-8 rounded-full glass-control text-[#CDD2E1] hover:text-[#F8F7F3] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {submitted ? (
          <div className="py-6 text-center space-y-4">
            <CheckCircle2 className="w-11 h-11 text-emerald-400 mx-auto" />
            <div className="space-y-1">
              <p className="font-display text-lg font-bold text-[#F8F7F3]">Report Sent to Admin</p>
              <p className="text-sm text-[#CDD2E1]">
                {isWholeSeason
                  ? `Thanks for flagging Season ${effectiveSeason}. An admin will check the season and switch players if needed.`
                  : 'Thanks for flagging this stream. In the meantime, try switching servers from the selector below the player.'}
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
            {canChooseSeasonScope && (
              <div className="space-y-2">
                <span className="text-xs font-semibold text-[#CDD2E1]">What are you reporting?</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setReportScope('episode')}
                    disabled={!episodeNumber || episodeNumber < 1}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      !isWholeSeason
                        ? 'glass-cobalt text-[#07080F]'
                        : 'glass-control text-[#CDD2E1] hover:text-[#F8F7F3]'
                    }`}
                  >
                    {seasonNumber && episodeNumber
                      ? `This Episode (S${String(seasonNumber).padStart(2, '0')}E${String(episodeNumber).padStart(2, '0')})`
                      : 'This Episode'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setReportScope('season')}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      isWholeSeason
                        ? 'glass-gold text-[#07080F] font-bold'
                        : 'glass-control text-[#CDD2E1] hover:text-[#F8F7F3]'
                    }`}
                  >
                    Whole Season
                  </button>
                </div>

                {isWholeSeason && seasonOptions.length > 1 && (
                  <label className="block space-y-1.5 pt-1">
                    <span className="text-xs font-semibold text-[#CDD2E1]">Select Season</span>
                    <select
                      value={selectedSeason}
                      onChange={(e) => setSelectedSeason(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 rounded-xl glass-control bg-[#111320] text-sm text-[#F8F7F3] focus:border-[#F8F7F3] focus:outline-none"
                    >
                      {seasonOptions.map((num) => (
                        <option key={num} value={num} className="bg-[#111320] text-[#F8F7F3]">
                          Season {num}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            )}

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#CDD2E1]">What went wrong?</span>
              <select
                value={errorSummary}
                onChange={(e) => setErrorSummary(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl glass-control bg-[#111320] text-sm text-[#F8F7F3] focus:border-[#F8F7F3] focus:outline-none"
              >
                {PRESET_ISSUES.map((issue) => (
                  <option key={issue} value={issue} className="bg-[#111320] text-[#F8F7F3]">
                    {issue}
                  </option>
                ))}
              </select>
            </label>

            {!user && (
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#CDD2E1]">Your Name (optional)</span>
                <input
                  type="text"
                  maxLength={80}
                  value={reporterName}
                  onChange={(e) => setReporterName(e.target.value)}
                  placeholder="Guest Viewer"
                  className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#F8F7F3] focus:outline-none text-sm text-[#F8F7F3] placeholder:text-[#7E8599]"
                />
              </label>
            )}

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#CDD2E1]">
                Additional Details (optional)
              </span>
              <textarea
                rows={3}
                maxLength={1000}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder={
                  isWholeSeason
                    ? `e.g. Multiple episodes in Season ${effectiveSeason} fail to load or keep buffering...`
                    : 'e.g. Keeps stopping at 14:20 on Nebula server...'
                }
                className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#F8F7F3] focus:outline-none text-sm text-[#F8F7F3] placeholder:text-[#7E8599]"
              />
            </label>

            {errorMsg && (
              <div role="alert" className="flex items-center gap-2 text-xs text-[#FF9AA6]">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl glass-control text-xs font-semibold text-[#CDD2E1] hover:text-[#F8F7F3] cursor-pointer"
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
