import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, MessageSquare, Play, RotateCcw, Server, Trash2 } from 'lucide-react';
import { buildBackupOverrideId } from '../../types/admin';
import type {
  BackupPlayerOverride,
  StreamReportItem,
  StreamReportStatus,
} from '../../types/admin';
import type { MediaKind } from '../../types/tmdb';

interface AdminStreamReportsTabProps {
  reports: StreamReportItem[];
  loading: boolean;
  backupOverridesMap: Record<string, BackupPlayerOverride>;
  onToggleBackupOverride: (
    report: StreamReportItem,
    nextEnabled: boolean,
    fullSeason?: boolean
  ) => Promise<void>;
  onUpdateStatus: (id: string, status: StreamReportStatus) => Promise<void>;
  onDeleteReport: (id: string) => Promise<void>;
  onWatchCatalog: (mediaType: MediaKind, tmdbId: number, season?: number, episode?: number) => void;
  onWatchCustom: (customId: string) => void;
  onMessageReporter?: (report: StreamReportItem) => void;
  formatDate: (ms: number) => string;
}

type ReportFilter = 'all' | 'open' | 'resolved';

export function AdminStreamReportsTab({
  reports,
  loading,
  backupOverridesMap,
  onToggleBackupOverride,
  onUpdateStatus,
  onDeleteReport,
  onWatchCatalog,
  onWatchCustom,
  onMessageReporter,
  formatDate,
}: AdminStreamReportsTabProps) {
  const [filter, setFilter] = useState<ReportFilter>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [togglingBackupId, setTogglingBackupId] = useState<string | null>(null);

  const openCount = useMemo(
    () => reports.filter((r) => r.status === 'open').length,
    [reports]
  );

  const filtered = useMemo(() => {
    if (filter === 'all') return reports;
    return reports.filter((r) => r.status === filter);
  }, [filter, reports]);

  const handleToggleStatus = async (report: StreamReportItem) => {
    setBusyId(report.id);
    try {
      const next: StreamReportStatus = report.status === 'resolved' ? 'open' : 'resolved';
      await onUpdateStatus(report.id, next);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await onDeleteReport(id);
      setConfirmDeleteId(null);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {(
            [
              { id: 'all', label: `All (${reports.length})` },
              { id: 'open', label: `Open (${openCount})` },
              { id: 'resolved', label: `Resolved (${reports.length - openCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-all tabular-nums ${
                filter === tab.id
                  ? 'glass-cobalt text-[#FFFFFF]'
                  : 'glass-control text-[#D2D2D2] hover:text-[#FFFFFF]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <p className="text-xs font-mono text-[#B3B3B3] tabular-nums">
          {openCount} open {openCount === 1 ? 'report' : 'reports'}
        </p>
      </div>

      {loading && reports.length === 0 ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl glass-surface animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="glass-surface rounded-2xl p-10 text-center space-y-2">
          <AlertTriangle className="w-7 h-7 text-[#FFFFFF] mx-auto" aria-hidden="true" />
          <p className="font-display text-lg font-semibold text-[#FFFFFF]">
            {reports.length === 0
              ? 'No failed stream reports yet'
              : 'No stream reports match this filter'}
          </p>
          <p className="text-sm text-[#B3B3B3]">
            When viewers click Report Issue inside the video player, broken stream alerts arrive here with server and episode details.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((report) => {
            const isResolved = report.status === 'resolved';
            const confirmingDelete = confirmDeleteId === report.id;
            const isBusy = busyId === report.id;

            return (
              <article
                key={report.id}
                className="glass-surface rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`font-mono font-semibold uppercase ${
                        isResolved ? 'text-emerald-300' : 'text-[#FFFFFF]'
                      }`}
                    >
                      {isResolved ? 'Resolved' : 'Open'}
                    </span>
                    <span aria-hidden="true" className="text-[#808080]">
                      ·
                    </span>
                    <span className="font-semibold text-[#FFFFFF]">
                      {report.title}
                      {report.mediaType === 'tv' && report.seasonNumber > 0
                        ? report.episodeNumber > 0
                          ? ` · S${report.seasonNumber} E${report.episodeNumber}`
                          : ` · Full Season ${report.seasonNumber}`
                        : ''}
                    </span>
                    <span aria-hidden="true" className="text-[#808080]">
                      ·
                    </span>
                    <span className="font-mono text-[#D2D2D2]">Server: {report.serverId}</span>
                    <span aria-hidden="true" className="text-[#808080]">
                      ·
                    </span>
                    <span className="text-[#B3B3B3]">by {report.reporterName}</span>
                    <span className="font-mono text-[#808080]">
                      · {formatDate(report.createdAtMs)}
                    </span>
                  </div>

                  <p className="text-sm font-semibold text-[#FCA5A5]">{report.errorSummary}</p>
                  {report.details && (
                    <p className="text-xs text-[#D2D2D2] leading-relaxed whitespace-pre-wrap break-words">
                      {report.details}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {!report.customId && report.tmdbId > 0 && (
                    (() => {
                      const canTargetEpisode =
                        report.mediaType === 'movie' ||
                        (report.seasonNumber >= 1 && report.episodeNumber >= 1);
                      const canTargetSeason =
                        report.mediaType === 'tv' && report.seasonNumber >= 1;
                      if (!canTargetEpisode && !canTargetSeason) return null;

                      const seasonOverrideId = canTargetSeason
                        ? buildBackupOverrideId('tv', report.tmdbId, report.seasonNumber, 0)
                        : null;
                      const isSeasonOn = Boolean(
                        seasonOverrideId && backupOverridesMap[seasonOverrideId]?.enabled
                      );
                      const epOverrideId = canTargetEpisode
                        ? buildBackupOverrideId(
                            report.mediaType,
                            report.tmdbId,
                            report.mediaType === 'tv' ? report.seasonNumber : 0,
                            report.mediaType === 'tv' ? report.episodeNumber : 0
                          )
                        : null;
                      const epOverride = epOverrideId
                        ? backupOverridesMap[epOverrideId]
                        : undefined;
                      const isEpBackupOn = epOverride ? epOverride.enabled : isSeasonOn;
                      const isToggling = togglingBackupId === report.id;
                      const isTogglingSeason = togglingBackupId === `${report.id}_season`;
                      const seasonLabel = `S${String(report.seasonNumber).padStart(2, '0')}`;

                      return (
                        <>
                          {canTargetEpisode && (
                            <button
                              type="button"
                              disabled={isToggling}
                              onClick={async () => {
                                setTogglingBackupId(report.id);
                                try {
                                  await onToggleBackupOverride(report, !isEpBackupOn, false);
                                } finally {
                                  setTogglingBackupId(null);
                                }
                              }}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all disabled:opacity-50 ${
                                isEpBackupOn
                                  ? 'glass-gold text-[#141414]'
                                  : 'glass-control text-[#FFFFFF] hover:border-[#FFFFFF]'
                              }`}
                            >
                              <Server className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>
                                {isEpBackupOn
                                  ? !epOverride && isSeasonOn
                                    ? `Backup ON (${seasonLabel})`
                                    : 'Backup ON'
                                  : 'Enable Backup'}
                              </span>
                            </button>
                          )}

                          {canTargetSeason && (
                            <button
                              type="button"
                              disabled={isTogglingSeason}
                              onClick={async () => {
                                setTogglingBackupId(`${report.id}_season`);
                                try {
                                  await onToggleBackupOverride(report, !isSeasonOn, true);
                                } finally {
                                  setTogglingBackupId(null);
                                }
                              }}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all disabled:opacity-50 ${
                                isSeasonOn
                                  ? 'glass-gold text-[#141414]'
                                  : 'glass-control text-[#FFFFFF] hover:border-[#FFFFFF]'
                              }`}
                            >
                              <Server className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{isSeasonOn ? `${seasonLabel} Backup ON` : `Backup Full ${seasonLabel}`}</span>
                            </button>
                          )}
                        </>
                      );
                    })()
                  )}

                  {(report.customId || report.tmdbId > 0) && (
                    <button
                      type="button"
                      onClick={() => {
                        if (report.customId) {
                          onWatchCustom(report.customId);
                        } else {
                          onWatchCatalog(
                            report.mediaType,
                            report.tmdbId,
                            report.mediaType === 'tv' && report.seasonNumber >= 1
                              ? report.seasonNumber
                              : undefined,
                            report.mediaType === 'tv' && report.seasonNumber >= 1
                              ? report.episodeNumber >= 1
                                ? report.episodeNumber
                                : 1
                              : undefined
                          );
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg glass-cobalt text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      <span>Test Stream</span>
                    </button>
                  )}

                  {onMessageReporter && report.reporterUid && (
                    <button
                      type="button"
                      onClick={() => onMessageReporter(report)}
                      className="px-3 py-1.5 rounded-lg glass-control hover:!border-[#FFFFFF] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-[#FFFFFF]" aria-hidden="true" />
                      <span>DM Reporter</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleToggleStatus(report)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all disabled:opacity-50 ${
                      isResolved
                        ? 'glass-control text-[#D2D2D2]'
                        : 'glass-gold font-bold'
                    }`}
                  >
                    {isResolved ? (
                      <>
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Reopen</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Mark Resolved</span>
                      </>
                    )}
                  </button>

                  {confirmingDelete ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDelete(report.id)}
                        className="px-3 py-1.5 rounded-lg bg-[#E61E2A] text-[#FFFFFF] text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        Confirm Delete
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
                      onClick={() => setConfirmDeleteId(report.id)}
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
