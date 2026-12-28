import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Film,
  History,
  Inbox,
  KeyRound,
  Mail,
  MessageSquare,
  RefreshCw,
  Snowflake,
  X,
} from 'lucide-react';
import { Day1Badge } from '../Day1Badge';
import { PrideBadge } from '../PrideBadge';
import { VerifiedBadge } from '../VerifiedBadge';
import {
  AdminIconTile,
  AdminPill,
  AdminSkeleton,
  type AdminAccent,
  type AdminIconComponent,
  type AdminPillTone,
} from './AdminUI';
import type { DmComposerContext } from './SendDmModal';
import {
  fetchUser360FromFirestore,
  formatAccessDuration,
  formatAccessRemaining,
  isUserAccessPassActive,
} from '../../services/firebaseAdmin';
import { getTmdbPosterUrl } from '../../services/tmdb';
import type {
  AdminUser360,
  AdminUserSummary,
  FeedbackSubmission,
  StreamReportItem,
} from '../../types/admin';

interface AdminUserDrawerProps {
  user: AdminUserSummary | null;
  isSiteOwner: boolean;
  currentOwnerUid?: string;
  adminUids: Set<string>;
  reports: StreamReportItem[];
  feedback: FeedbackSubmission[];
  formatDate: (ms: number) => string;
  onOpenDm: (ctx: DmComposerContext) => void;
  onOpenKeysConsole: (targetUid?: string) => void;
  onClose: () => void;
}

function formatWatchHours(seconds: number): string {
  if (seconds <= 0) return '0h';
  const hours = seconds / 3600;
  if (hours >= 100) return `${Math.round(hours)}h`;
  if (hours >= 1) return `${hours.toFixed(1)}h`;
  return `${Math.max(1, Math.round(seconds / 60))}m`;
}

function categoryLabel(category: string): string {
  if (category === 'stream_fixed') return 'Stream Fixed';
  if (category === 'request_added') return 'Request Added';
  return 'General';
}

function DrawerSection({
  icon,
  accent,
  title,
  count,
  children,
}: {
  icon: AdminIconComponent;
  accent?: AdminAccent;
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <section className="glass-surface rounded-2xl overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#FFFFFF]/10">
        <div className="flex items-center gap-2.5 min-w-0">
          <AdminIconTile icon={icon} accent={accent || 'neutral'} size="sm" />
          <h3 className="font-display text-sm font-bold text-[#FFFFFF] truncate">{title}</h3>
        </div>
        <AdminPill tone="neutral">{count}</AdminPill>
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

export function AdminUserDrawer({
  user,
  isSiteOwner,
  currentOwnerUid,
  adminUids,
  reports,
  feedback,
  formatDate,
  onOpenDm,
  onOpenKeysConsole,
  onClose,
}: AdminUserDrawerProps) {
  const [data, setData] = useState<AdminUser360 | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const userId = user?.id || '';

  const loadUser = useCallback(async (uid: string, silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const result = await fetchUser360FromFirestore(uid);
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load account details.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    setData(null);
    setError('');
    if (!userId) return;
    void loadUser(userId);
  }, [loadUser, userId]);

  useEffect(() => {
    if (!userId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, userId]);

  const userReports = useMemo(
    () => (user ? reports.filter((r) => r.reporterUid === user.id) : []),
    [reports, user]
  );
  const userFeedback = useMemo(
    () => (user ? feedback.filter((f) => f.uid === user.id) : []),
    [feedback, user]
  );

  if (!user) return null;

  const pass = data?.pass || null;
  const passActive = isUserAccessPassActive(pass);
  const passStatusLabel = !pass
    ? 'No Pass'
    : pass.revoked
      ? 'Revoked'
      : pass.isLifetime
        ? 'Lifetime Pass'
        : passActive
          ? 'Active'
          : 'Expired';
  const passTone: AdminPillTone = !pass
    ? 'neutral'
    : pass.revoked
      ? 'danger'
      : pass.isLifetime
        ? 'gold'
        : passActive
          ? 'success'
          : 'warning';
  const linkedKeys = data?.linkedKeys || [];
  const history = data?.history || [];
  const messages = data?.messages || [];
  const referral = data?.referral || null;

  return (
    <div
      className="fixed inset-0 z-[90] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Account 360 for ${user.displayName}`}
    >
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative h-full w-full max-w-xl glass-elevated overflow-y-auto admin-scroll admin-rise">
        <div className="sticky top-0 z-10 glass-bar px-5 pt-4 pb-3 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div
                className="w-12 h-12 rounded-full glass-control flex items-center justify-center font-display text-lg font-bold text-[#FFFFFF] shrink-0"
                aria-hidden="true"
              >
                {(user.displayName || user.username || '?').slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 space-y-1">
                <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#B3B3B3]">
                  Account 360
                </p>
                <h2 className="font-display text-xl font-bold text-[#FFFFFF] truncate leading-tight">
                  {user.displayName}
                </h2>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-xs text-[#D2D2D2]">@{user.username}</span>
                  {user.verified && <VerifiedBadge />}
                  {isSiteOwner && currentOwnerUid === user.id && (
                    <AdminPill tone="gold">Site Owner</AdminPill>
                  )}
                  {isSiteOwner &&
                    currentOwnerUid !== user.id &&
                    adminUids.has(user.id) && <AdminPill tone="gold">Admin</AdminPill>}
                  {user.day1Blessed && <Day1Badge size="sm" showLabel />}
                  {user.winterBlessed && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-[#FBCFE8]">
                      <Snowflake className="w-3 h-3 text-[#F9A8D4]" aria-hidden="true" />
                      <span>Winter</span>
                    </span>
                  )}
                  {user.lgbtqBlessed && <PrideBadge size="xs" showLabel />}
                  {user.accountType === 'key' && (
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#FFD100]">
                      <KeyRound className="w-3 h-3 text-[#FFFFFF]" aria-hidden="true" />
                      <span>Key Account</span>
                    </span>
                  )}
                  {user.suspended && <AdminPill tone="danger">Suspended</AdminPill>}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg glass-control flex items-center justify-center text-[#B3B3B3] hover:text-[#FFFFFF] cursor-pointer shrink-0"
              aria-label="Close account details"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onOpenDm({
                  recipientUid: user.id,
                  recipientDisplayName: user.displayName,
                  defaultTemplateId: 'custom',
                  lockRecipient: true,
                })
              }
              className="px-3 py-1.5 rounded-lg glass-gold text-xs font-bold text-[#141414] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Message</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenKeysConsole(user.id)}
              className="px-3 py-1.5 rounded-lg glass-control text-xs font-semibold text-[#FFFFFF] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Key</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setRefreshing(true);
                void loadUser(user.id, true);
              }}
              disabled={refreshing || loading}
              className="px-3 py-1.5 rounded-lg glass-control text-xs font-semibold text-[#D2D2D2] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
            <span className="ml-auto font-mono text-[10px] text-[#808080] truncate max-w-[140px]">
              UID {user.id}
            </span>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {error && (
            <div
              role="alert"
              className="px-4 py-3 rounded-xl bg-[#E61E2A]/15 border border-[#E61E2A]/40 text-sm text-[#FCA5A5]"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div className="glass-surface rounded-xl p-3 space-y-1">
              <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#808080]">
                Watchlist
              </p>
              <p className="font-display text-xl font-extrabold text-[#FFFFFF] tabular-nums leading-none">
                {user.watchlistCount}
              </p>
            </div>
            <div className="glass-surface rounded-xl p-3 space-y-1">
              <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#808080]">
                History
              </p>
              <p className="font-display text-xl font-extrabold text-[#FFFFFF] tabular-nums leading-none">
                {user.historyCount}
              </p>
            </div>
            <div className="glass-surface rounded-xl p-3 space-y-1">
              <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#808080]">
                Watch Time
              </p>
              <p className="font-display text-xl font-extrabold text-[#FFFFFF] tabular-nums leading-none">
                {referral ? formatWatchHours(referral.totalWatchSeconds) : '—'}
              </p>
            </div>
          </div>

          <p className="text-[11px] font-mono text-[#808080] tabular-nums">
            Joined {formatDate(user.createdAtMs)} · Updated {formatDate(user.updatedAtMs)} ·{' '}
            {user.accountType === 'key' ? 'Key account' : 'Standard account'}
          </p>

          <DrawerSection
            icon={KeyRound}
            accent="gold"
            title="Access & Pass"
            count={linkedKeys.length + (pass ? 1 : 0)}
          >
            {loading && !data ? (
              <AdminSkeleton rows={1} />
            ) : (
              <div className="space-y-4">
                {pass ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <AdminPill
                        tone={passTone}
                        dot
                        pulse={passActive && !pass.isLifetime}
                      >
                        {passStatusLabel}
                      </AdminPill>
                      {pass.isLifetime ? (
                        <AdminPill tone="gold">Lifetime</AdminPill>
                      ) : (
                        <AdminPill tone="neutral">
                          {formatAccessDuration(pass.durationHours, false)}
                        </AdminPill>
                      )}
                      {pass.grantedByAdmin && <AdminPill tone="info">Granted by admin</AdminPill>}
                    </div>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      <div className="min-w-0">
                        <dt className="font-mono uppercase text-[10px] tracking-[0.14em] text-[#808080]">
                          Active Key
                        </dt>
                        <dd className="font-mono text-[#FFFFFF] break-all">
                          {pass.activeKeyId || '—'}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="font-mono uppercase text-[10px] tracking-[0.14em] text-[#808080]">
                          Expires
                        </dt>
                        <dd className="text-[#D2D2D2]">
                          {pass.isLifetime
                            ? 'Never (Lifetime)'
                            : pass.expiresAtMs > 0
                              ? `${formatDate(pass.expiresAtMs)} · ${formatAccessRemaining(pass.expiresAtMs)}`
                              : '—'}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="font-mono uppercase text-[10px] tracking-[0.14em] text-[#808080]">
                          Activated
                        </dt>
                        <dd className="text-[#D2D2D2]">
                          {pass.activatedAtMs > 0 ? formatDate(pass.activatedAtMs) : '—'}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="font-mono uppercase text-[10px] tracking-[0.14em] text-[#808080]">
                          Note
                        </dt>
                        <dd className="text-[#D2D2D2] break-words">{pass.note || '—'}</dd>
                      </div>
                    </dl>
                  </div>
                ) : (
                  <p className="text-xs text-[#B3B3B3]">
                    No access pass on file for this account. Use Add Key to grant one.
                  </p>
                )}

                {linkedKeys.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#808080]">
                      Linked keys ({linkedKeys.length})
                    </p>
                    <ul className="space-y-2">
                      {linkedKeys.map((key) => (
                        <li
                          key={key.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl glass-control px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="font-mono text-xs text-[#FFFFFF] break-all">{key.id}</p>
                            <p className="text-[11px] font-mono text-[#808080]">
                              {formatAccessDuration(key.durationHours, key.isLifetime)} · redeemed{' '}
                              {key.redeemedAtMs > 0 ? formatDate(key.redeemedAtMs) : '—'}
                            </p>
                          </div>
                          <AdminPill
                            tone={
                              key.status === 'revoked'
                                ? 'danger'
                                : key.status === 'redeemed'
                                  ? 'success'
                                  : 'neutral'
                            }
                          >
                            {key.status}
                          </AdminPill>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </DrawerSection>

          <DrawerSection
            icon={History}
            accent="emerald"
            title="Referral & Watch Time"
            count={referral ? referral.totalGenerated : 0}
          >
            {loading && !data ? (
              <AdminSkeleton rows={1} />
            ) : referral ? (
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div>
                  <dt className="font-mono uppercase text-[10px] tracking-[0.14em] text-[#808080]">
                    Total watched
                  </dt>
                  <dd className="text-[#FFFFFF] font-semibold tabular-nums">
                    {formatWatchHours(referral.totalWatchSeconds)}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono uppercase text-[10px] tracking-[0.14em] text-[#808080]">
                    Keys this window
                  </dt>
                  <dd className="text-[#FFFFFF] font-semibold tabular-nums">
                    {referral.generatedInWindow}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono uppercase text-[10px] tracking-[0.14em] text-[#808080]">
                    Total referral keys
                  </dt>
                  <dd className="text-[#FFFFFF] font-semibold tabular-nums">
                    {referral.totalGenerated}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono uppercase text-[10px] tracking-[0.14em] text-[#808080]">
                    28-day window started
                  </dt>
                  <dd className="text-[#D2D2D2]">
                    {referral.windowStartedAtMs > 0
                      ? formatDate(referral.windowStartedAtMs)
                      : '—'}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="text-xs text-[#B3B3B3]">
                No watch time or referral activity has been recorded for this account yet.
              </p>
            )}
          </DrawerSection>

          <DrawerSection icon={Film} accent="sky" title="Watch History" count={history.length}>
            {loading && !data ? (
              <AdminSkeleton rows={2} />
            ) : history.length === 0 ? (
              <p className="text-xs text-[#B3B3B3]">No watch history recorded.</p>
            ) : (
              <ul className="space-y-3">
                {history.map((item) => {
                  const poster = getTmdbPosterUrl(item.posterPath, 'w185');
                  const pct = item.completed
                    ? 100
                    : item.durationSeconds > 0
                      ? Math.min(
                          100,
                          Math.round((item.progressSeconds / item.durationSeconds) * 100)
                        )
                      : 0;
                  const episode =
                    item.seasonNumber >= 1
                      ? `S${item.seasonNumber}${item.episodeNumber >= 1 ? ` E${item.episodeNumber}` : ''}${item.episodeTitle ? ` · ${item.episodeTitle}` : ''}`
                      : item.episodeTitle;
                  return (
                    <li key={item.mediaId} className="flex items-center gap-3">
                      <div className="w-10 h-14 rounded-lg overflow-hidden glass-control shrink-0 flex items-center justify-center">
                        {poster ? (
                          <img
                            src={poster}
                            alt=""
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Film className="w-4 h-4 text-[#808080]" aria-hidden="true" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[#FFFFFF] truncate">
                            {item.title}
                          </span>
                          <AdminPill tone="neutral">
                            {item.mediaType === 'tv' ? 'TV' : 'Movie'}
                          </AdminPill>
                          {item.completed ? (
                            <AdminPill tone="success">Completed</AdminPill>
                          ) : pct > 0 ? (
                            <AdminPill tone="info">{pct}%</AdminPill>
                          ) : null}
                        </div>
                        <p className="text-[11px] font-mono text-[#808080] truncate">
                          {episode ? `${episode} · ` : ''}
                          {item.lastWatchedAtMs > 0
                            ? formatDate(item.lastWatchedAtMs)
                            : 'Unknown date'}
                        </p>
                        {pct > 0 && !item.completed && (
                          <div className="h-1 rounded-full bg-[#FFFFFF]/10 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#E61E2A]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </DrawerSection>

          <DrawerSection
            icon={Inbox}
            accent="gold"
            title="Feedback & Requests"
            count={userFeedback.length}
          >
            {userFeedback.length === 0 ? (
              <p className="text-xs text-[#B3B3B3]">
                No feedback or title requests submitted from this signed-in account.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {userFeedback.map((entry) => (
                  <li key={entry.id} className="rounded-xl glass-control p-3 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <AdminPill tone={entry.status === 'added' ? 'success' : 'warning'}>
                        {entry.status === 'added' ? 'Added' : 'Pending'}
                      </AdminPill>
                      <span className="text-xs font-semibold text-[#FFFFFF]">{entry.topic}</span>
                      <span className="text-[11px] font-mono text-[#808080] ml-auto tabular-nums">
                        {formatDate(entry.createdAtMs)}
                      </span>
                    </div>
                    <p className="text-xs text-[#D2D2D2] leading-relaxed break-words">
                      {entry.message}
                    </p>
                    <p className="text-[11px] font-mono text-[#808080]">
                      {entry.name} · {entry.email}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </DrawerSection>

          <DrawerSection
            icon={AlertTriangle}
            accent="red"
            title="Stream Reports"
            count={userReports.length}
          >
            {userReports.length === 0 ? (
              <p className="text-xs text-[#B3B3B3]">No stream issues reported by this account.</p>
            ) : (
              <ul className="space-y-2.5">
                {userReports.map((report) => (
                  <li key={report.id} className="rounded-xl glass-control p-3 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <AdminPill tone={report.status === 'open' ? 'warning' : 'success'}>
                        {report.status === 'open' ? 'Open' : 'Resolved'}
                      </AdminPill>
                      <span className="text-xs font-semibold text-[#FFFFFF] truncate">
                        {report.title}
                      </span>
                      {report.seasonNumber >= 1 && (
                        <span className="font-mono text-[11px] text-[#B3B3B3]">
                          S{report.seasonNumber}
                          {report.episodeNumber >= 1 ? ` E${report.episodeNumber}` : ''}
                        </span>
                      )}
                      <span className="text-[11px] font-mono text-[#808080] ml-auto tabular-nums">
                        {formatDate(report.createdAtMs)}
                      </span>
                    </div>
                    <p className="text-xs text-[#D2D2D2] leading-relaxed break-words">
                      {report.errorSummary}
                    </p>
                    {report.details && (
                      <p className="text-[11px] text-[#B3B3B3] leading-relaxed break-words">
                        {report.details}
                      </p>
                    )}
                    <p className="text-[11px] font-mono text-[#808080]">
                      Server {report.serverId}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </DrawerSection>

          <DrawerSection
            icon={Mail}
            accent="violet"
            title="Direct Messages"
            count={messages.length}
          >
            {loading && !data ? (
              <AdminSkeleton rows={1} />
            ) : messages.length === 0 ? (
              <p className="text-xs text-[#B3B3B3]">
                No admin messages have been sent to this account yet.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {messages.map((message) => (
                  <li key={message.id} className="rounded-xl glass-control p-3 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <AdminPill tone="violet">{categoryLabel(message.category)}</AdminPill>
                      <span className="text-xs font-semibold text-[#FFFFFF] truncate">
                        {message.subject}
                      </span>
                      <AdminPill tone={message.read ? 'success' : 'warning'} className="ml-auto">
                        {message.read ? 'Read' : 'Unread'}
                      </AdminPill>
                    </div>
                    <p className="text-xs text-[#D2D2D2] leading-relaxed whitespace-pre-wrap break-words">
                      {message.body}
                    </p>
                    <p className="text-[11px] font-mono text-[#808080] tabular-nums">
                      {message.relatedTitle ? `${message.relatedTitle} · ` : ''}
                      {message.createdAtMs > 0 ? formatDate(message.createdAtMs) : '—'}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </DrawerSection>
        </div>
      </aside>
    </div>
  );
}
